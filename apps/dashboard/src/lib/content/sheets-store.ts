import {
    createGoogleClient,
    GoogleApiError,
    type GoogleClient,
    type GoogleClientOptions,
} from '../google/api';
import {
    addSheetRequest,
    batchUpdateRequest,
    cellsRequest,
    createFileRequest,
    deleteRowRequest,
    deleteSheetRequest,
    fitsAppProperty,
    getFileRequest,
    getSpreadsheetRequest,
    growRequest,
    insertRowRequest,
    listPermissionsRequest,
    listProjectsRequest,
    newSheetId,
    padRows,
    parseSpreadsheet,
    plainTextRequest,
    projectName,
    PROJECT_TAG,
    PROP_HOOK,
    PROP_SITE,
    protectRequest,
    shareByLinkRequest,
    sheetTitle,
    tabProperties,
    updateFileRequest,
    updateSheetRequest,
    type DriveFile,
    type DrivePermission,
    type SheetsRequest,
    type SheetTab,
    type Spreadsheet,
} from '../google/requests';
import { ID_COLUMN, META_TAB, newId } from './keys';
import type {
    ContentType,
    Entry,
    FieldValue,
    Project,
    ProjectSettings,
    ProjectSummary,
    PublishRecord,
    SharingState,
} from './model';
import { BLOG_POSTS, HOMEPAGE } from './seed';
import {
    entryFromRow,
    headerFor,
    META_HEADER,
    metaRows,
    rebuildTab,
    rowId,
    rowOntoHeader,
    toSheetLayout,
    typesFromMeta,
} from './sheet-layout';
import type { ContentStore, NewProjectInput } from './store';
import type { StorageLike } from './local-store';
import { deployHookProblem } from './validate';

/**
 * The real store: each project is a Google Sheet in the signed-in person's
 * own Drive, read and written straight from the browser with Drive v3 and
 * Sheets v4 and the `drive.file` scope. The layout is `sheet-layout.ts`,
 * the same one the library reads through gviz.
 *
 * - The project id is the spreadsheet id.
 * - The project name is the file name minus " (gdoc.js)". The site
 *   address and the deploy hook are Drive app properties: private to
 *   gdoc.js, never in the sheet (which anyone with the link can read).
 * - Every write reads the sheet fresh first, so edits made in Google
 *   Sheets in the meantime are kept, then sends one `batchUpdate`.
 * - Reads are cached for a few seconds so a screen that asks for a
 *   project and its entries makes one request, not five.
 * - Publish history is kept in this browser (`storage`).
 */

const CACHE_MS = 15_000;
const PUBLISHES_KEY = 'gdoc-dashboard:publishes:';

export interface SheetsStoreOptions extends GoogleClientOptions {
    /** For publish history. localStorage in the browser. */
    storage: StorageLike;
    now?: () => Date;
}

interface Snapshot {
    sheet: Spreadsheet;
    types: ContentType[];
    meta: SheetTab | undefined;
}

function tooLong(what: string): GoogleApiError {
    return new GoogleApiError('invalid', `${what} is too long`, {
        userMessage: `That ${what} is too long for us to save. Google limits it to about 110 characters.`,
    });
}

function freshType(type: ContentType): ContentType {
    return {
        ...structuredClone(type),
        id: newId('type'),
        fields: type.fields.map((f) => ({
            ...structuredClone(f),
            id: newId('field'),
        })),
    };
}

function snapshotOf(sheet: Spreadsheet): Snapshot {
    const meta = sheet.tabs.find((t) => t.title === META_TAB);
    const [header = [], ...rows] = meta?.values ?? [];
    return { sheet, meta, types: typesFromMeta(header, rows) };
}

function tabFor(snap: Snapshot, key: string): SheetTab | undefined {
    return snap.sheet.tabs.find((t) => t.title === key && t.title !== META_TAB);
}

function width(rows: string[][]): number {
    return rows.reduce((max, row) => Math.max(max, row.length), 0);
}

function isBlank(row: string[]): boolean {
    return row.every((cell) => cell.trim() === '');
}

/** The row's index among the tab's rows under the header, or -1. */
function findRow(header: string[], rows: string[][], entryId: string): number {
    const idCol = header.indexOf(ID_COLUMN);
    if (idCol !== -1) {
        const i = rows.findIndex((row) => row[idCol] === entryId);
        if (i !== -1) return i;
    }
    const byPosition = /^row-(\d+)$/.exec(entryId);
    if (byPosition) {
        const i = Number(byPosition[1]) - 2;
        const row = rows[i];
        if (row && (idCol === -1 || !row[idCol])) return i;
    }
    return -1;
}

/** Writes `_gdoc` for these types: rewrites it, or adds it last if it's gone. */
function metaRequests(
    snap: Snapshot,
    types: ContentType[],
    extraTabs: number
): SheetsRequest[] {
    const table = [[...META_HEADER], ...metaRows(types)];
    const hidden = types.length > 0;
    if (!snap.meta) {
        const sheetId = newSheetId(snap.sheet.tabs.map((t) => t.sheetId));
        return [
            addSheetRequest(
                tabProperties(
                    sheetId,
                    { name: META_TAB, hidden },
                    snap.sheet.tabs.length + extraTabs,
                    META_HEADER.length
                )
            ),
            plainTextRequest(sheetId),
            protectRequest(
                sheetId,
                'gdoc.js keeps your field settings here.',
                false
            ),
            cellsRequest(sheetId, 0, table),
        ];
    }
    const { meta } = snap;
    const oldRows = meta.values.length;
    const w = Math.max(width(meta.values), META_HEADER.length);
    const padded = padRows(table, w);
    while (padded.length < oldRows) padded.push(Array<string>(w).fill(''));
    const out: SheetsRequest[] = [...growRequest(meta, padded.length, w)];
    out.push(cellsRequest(meta.sheetId, 0, padded));
    if (meta.hidden !== hidden)
        out.push(
            updateSheetRequest({ sheetId: meta.sheetId, hidden }, 'hidden')
        );
    return out;
}

export class SheetsContentStore implements ContentStore {
    private readonly google: GoogleClient;
    private readonly listeners = new Set<() => void>();
    private readonly cache = new Map<
        string,
        { at: number; value: Promise<unknown> }
    >();

    constructor(private readonly options: SheetsStoreOptions) {
        this.google = createGoogleClient(options);
    }

    private now(): Date {
        return this.options.now?.() ?? new Date();
    }

    /* ---------- Cache and change events ---------- */

    private cached<T>(
        key: string,
        read: () => Promise<T>,
        fresh = false
    ): Promise<T> {
        const hit = this.cache.get(key);
        const at = this.now().getTime();
        if (!fresh && hit && at - hit.at < CACHE_MS)
            return hit.value as Promise<T>;
        const value = read();
        this.cache.set(key, { at, value });
        // Don't keep failures: the next read should try again.
        value.catch(() => {
            if (this.cache.get(key)?.value === value) this.cache.delete(key);
        });
        return value;
    }

    private changed(projectId?: string): void {
        for (const key of [...this.cache.keys()])
            if (!projectId || key === 'list' || key.endsWith(`:${projectId}`))
                this.cache.delete(key);
        for (const listener of this.listeners) listener();
    }

    subscribe(listener: () => void): () => void {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    }

    refresh(): void {
        this.changed();
    }

    /* ---------- Reads ---------- */

    private snapshot(projectId: string, fresh = false): Promise<Snapshot> {
        return this.cached(
            `sheet:${projectId}`,
            async () =>
                snapshotOf(
                    parseSpreadsheet(
                        await this.google(getSpreadsheetRequest(projectId))
                    )
                ),
            fresh
        );
    }

    private file(projectId: string, fresh = false): Promise<DriveFile> {
        return this.cached(
            `file:${projectId}`,
            () => this.google<DriveFile>(getFileRequest(projectId)),
            fresh
        );
    }

    private toProject(file: DriveFile, snap: Snapshot): Project {
        return {
            id: file.id,
            name: projectName(file.name),
            siteUrl: file.appProperties?.[PROP_SITE] ?? '',
            sheetId: file.id,
            types: snap.types,
            createdAt: file.createdTime ?? '',
            updatedAt: file.modifiedTime ?? '',
        };
    }

    private entriesIn(snap: Snapshot, type: ContentType): Entry[] {
        const tab = tabFor(snap, type.key);
        if (!tab) return [];
        const [header = [], ...rows] = tab.values;
        const entries: Entry[] = [];
        rows.forEach((row, i) => {
            if (isBlank(row)) return;
            const entry = entryFromRow(type, header, row);
            entries.push({ ...entry, id: entry.id || rowId(i) });
        });
        return type.mode === 'single' ? entries.slice(0, 1) : entries;
    }

    async listProjects(): Promise<ProjectSummary[]> {
        const files = await this.cached('list', async () => {
            const all: DriveFile[] = [];
            let pageToken: string | undefined;
            do {
                const page = await this.google<{
                    files?: DriveFile[];
                    nextPageToken?: string;
                }>(listProjectsRequest(pageToken));
                all.push(...(page.files ?? []));
                pageToken = page.nextPageToken;
            } while (pageToken);
            return all;
        });
        const snaps = await Promise.allSettled(
            files.map((f) => this.snapshot(f.id))
        );
        return files.map((file, i) => {
            const result = snaps[i];
            const snap = result?.status === 'fulfilled' ? result.value : null;
            return {
                id: file.id,
                name: projectName(file.name),
                siteUrl: file.appProperties?.[PROP_SITE] ?? '',
                typeCount: snap ? snap.types.length : null,
                entryCount: snap
                    ? snap.types.reduce(
                          (sum, t) => sum + this.entriesIn(snap, t).length,
                          0
                      )
                    : null,
                updatedAt: file.modifiedTime ?? '',
            };
        });
    }

    async getProject(projectId: string): Promise<Project | null> {
        try {
            const [file, snap] = await Promise.all([
                this.file(projectId),
                this.snapshot(projectId),
            ]);
            if (
                file.trashed ||
                file.appProperties?.[PROJECT_TAG.key] !== PROJECT_TAG.value
            )
                return null;
            return this.toProject(file, snap);
        } catch (error) {
            if (
                error instanceof GoogleApiError &&
                error.problem === 'not-found'
            )
                return null;
            throw error;
        }
    }

    async listEntries(projectId: string, typeId: string): Promise<Entry[]> {
        const snap = await this.snapshot(projectId);
        const type = snap.types.find((t) => t.id === typeId);
        return type ? this.entriesIn(snap, type) : [];
    }

    /* ---------- Projects ---------- */

    async createProject(input: NewProjectInput): Promise<Project> {
        const siteUrl = input.siteUrl.trim();
        if (siteUrl && !fitsAppProperty(PROP_SITE, siteUrl))
            throw tooLong('site address');
        const file = await this.google<DriveFile>(
            createFileRequest(
                input.name,
                siteUrl ? { [PROP_SITE]: siteUrl } : {}
            )
        );
        const types =
            input.template === 'starter'
                ? [freshType(HOMEPAGE), freshType(BLOG_POSTS)]
                : [];
        const now = this.now().toISOString();
        const draft: Project = {
            id: file.id,
            name: input.name.trim(),
            siteUrl,
            sheetId: file.id,
            types,
            createdAt: file.createdTime ?? now,
            updatedAt: file.modifiedTime ?? now,
        };
        // A new spreadsheet has one empty tab. Turn it into the first tab
        // of the layout, then add the rest.
        const blank = parseSpreadsheet(
            await this.google(getSpreadsheetRequest(file.id))
        );
        const first = blank.tabs[0];
        const tabs = toSheetLayout(draft, {});
        // Sheets needs one visible tab, so `_gdoc` only hides once there's content.
        const meta = tabs.at(-1)!;
        meta.hidden = types.length > 0;
        const taken = blank.tabs.map((t) => t.sheetId);
        const requests: SheetsRequest[] = [];
        tabs.forEach((tab, index) => {
            const isMeta = tab.name === META_TAB;
            const table = [tab.header, ...tab.rows];
            let sheetId: number;
            if (index === 0 && first) {
                sheetId = first.sheetId;
                requests.push(
                    updateSheetRequest(
                        tabProperties(sheetId, tab, 0, tab.header.length),
                        'title,index,hidden,gridProperties(rowCount,columnCount,frozenRowCount)'
                    )
                );
            } else {
                sheetId = newSheetId(taken);
                requests.push(
                    addSheetRequest(
                        tabProperties(sheetId, tab, index, tab.header.length)
                    )
                );
            }
            taken.push(sheetId);
            requests.push(
                plainTextRequest(sheetId),
                isMeta
                    ? protectRequest(
                          sheetId,
                          'gdoc.js keeps your field settings here.',
                          false
                      )
                    : protectRequest(
                          sheetId,
                          'Your site uses these column names.',
                          true
                      ),
                cellsRequest(sheetId, 0, table)
            );
        });
        await this.google(batchUpdateRequest(file.id, requests));
        this.changed(file.id);
        return draft;
    }

    async updateProject(
        projectId: string,
        patch: Partial<Pick<Project, 'name' | 'siteUrl'>>
    ): Promise<Project> {
        const body: {
            name?: string;
            appProperties?: Record<string, string | null>;
        } = {};
        if (patch.name !== undefined) body.name = sheetTitle(patch.name);
        if (patch.siteUrl !== undefined) {
            const site = patch.siteUrl.trim();
            if (site && !fitsAppProperty(PROP_SITE, site))
                throw tooLong('site address');
            body.appProperties = { [PROP_SITE]: site || null };
        }
        await this.google(updateFileRequest(projectId, body));
        this.changed(projectId);
        const project = await this.getProject(projectId);
        if (!project) throw new GoogleApiError('not-found', 'Project is gone');
        return project;
    }

    async removeProject(projectId: string): Promise<void> {
        // Drops the tag, so it leaves the list. The sheet stays as it is.
        await this.google(
            updateFileRequest(projectId, {
                appProperties: { [PROJECT_TAG.key]: null },
            })
        );
        this.changed(projectId);
    }

    /* ---------- Content types ---------- */

    async saveContentType(
        projectId: string,
        type: ContentType
    ): Promise<ContentType> {
        const snap = await this.snapshot(projectId, true);
        const before = snap.types.find((t) => t.id === type.id) ?? null;
        const types = before
            ? snap.types.map((t) => (t.id === type.id ? type : t))
            : [...snap.types, type];
        const tab = before ? tabFor(snap, before.key) : undefined;
        const clash = tabFor(snap, type.key);
        if (clash && clash !== tab)
            throw new GoogleApiError('invalid', `Tab ${type.key} exists`, {
                userMessage: `Your sheet already has a tab called “${type.key}”. Change the name in your site’s code under More options, or rename that tab in Google Sheets.`,
            });

        const requests: SheetsRequest[] = [];
        let added = 0;
        if (tab) {
            const [header = [], ...rows] = tab.values;
            const next = rebuildTab(before, type, header, rows);
            const table = [next.header, ...next.rows];
            const w = Math.max(width(tab.values), next.header.length);
            requests.push(...growRequest(tab, table.length, w));
            if (tab.title !== type.key)
                requests.push(
                    updateSheetRequest(
                        { sheetId: tab.sheetId, title: type.key },
                        'title'
                    )
                );
            requests.push(cellsRequest(tab.sheetId, 0, padRows(table, w)));
        } else {
            // New type, or its tab went missing: add it just before `_gdoc`.
            const sheetId = newSheetId(snap.sheet.tabs.map((t) => t.sheetId));
            const header = headerFor(type);
            const index = snap.meta ? snap.meta.index : snap.sheet.tabs.length;
            requests.push(
                addSheetRequest(
                    tabProperties(
                        sheetId,
                        { name: type.key, hidden: false },
                        index,
                        header.length
                    )
                ),
                plainTextRequest(sheetId),
                protectRequest(
                    sheetId,
                    'Your site uses these column names.',
                    true
                ),
                cellsRequest(sheetId, 0, [header])
            );
            added = 1;
        }
        requests.push(...metaRequests(snap, types, added));
        await this.google(batchUpdateRequest(projectId, requests));
        this.changed(projectId);
        return structuredClone(type);
    }

    async deleteContentType(projectId: string, typeId: string): Promise<void> {
        const snap = await this.snapshot(projectId, true);
        const type = snap.types.find((t) => t.id === typeId);
        if (!type) return;
        const types = snap.types.filter((t) => t.id !== typeId);
        // `_gdoc` comes first: it's shown again when this was the last
        // type, because Sheets needs one visible tab.
        const requests = metaRequests(snap, types, 0);
        const tab = tabFor(snap, type.key);
        if (tab) requests.push(deleteSheetRequest(tab.sheetId));
        await this.google(batchUpdateRequest(projectId, requests));
        this.changed(projectId);
    }

    /* ---------- Entries ---------- */

    /** The type and its tab, fresh, with every column the type needs. */
    private async entryTab(projectId: string, typeId: string) {
        const snap = await this.snapshot(projectId, true);
        const type = snap.types.find((t) => t.id === typeId);
        if (!type)
            throw new GoogleApiError('not-found', `No type ${typeId}`, {
                userMessage:
                    'This content type isn’t in your sheet anymore. It may have been removed in Google Sheets.',
            });
        const tab = tabFor(snap, type.key);
        if (!tab)
            throw new GoogleApiError('not-found', `No tab ${type.key}`, {
                userMessage: `We couldn’t find the “${type.key}” tab in your sheet. Open this type’s Fields and save them to add it back.`,
            });
        let [header = [], ...rows] = tab.values;
        const requests: SheetsRequest[] = [];
        // Someone removed or renamed one of our columns in Google Sheets:
        // put the layout back before writing, keeping every value we can.
        if (headerFor(type).some((name) => !header.includes(name))) {
            const next = rebuildTab(type, type, header, rows);
            const w = Math.max(width(tab.values), next.header.length);
            const table = [next.header, ...next.rows];
            requests.push(
                ...growRequest(tab, table.length, w),
                cellsRequest(tab.sheetId, 0, padRows(table, w))
            );
            header = next.header;
            rows = next.rows;
        }
        return { type, tab, header, rows, requests };
    }

    async saveEntry(
        projectId: string,
        typeId: string,
        input: { id?: string; values: Record<string, FieldValue> }
    ): Promise<Entry> {
        const { type, tab, header, rows, requests } = await this.entryTab(
            projectId,
            typeId
        );
        let index: number;
        let id: string;
        if (type.mode === 'single') {
            index = rows.findIndex((row) => !isBlank(row));
            const idCol = header.indexOf(ID_COLUMN);
            id =
                (index !== -1 && rows[index]?.[idCol]) ||
                input.id ||
                newId('entry');
        } else {
            id = input.id ?? newId('entry');
            index = input.id ? findRow(header, rows, input.id) : -1;
        }
        const entry: Entry = {
            id,
            values: structuredClone(input.values),
            updatedAt: this.now().toISOString(),
        };
        if (index === -1) {
            // New entries go first: newest first is what most lists want.
            // (An entry that vanished from the sheet is saved as new, so
            // nothing typed is lost.)
            const row = rowOntoHeader(type, header, entry);
            requests.push(...growRequest(tab, rows.length + 2, header.length));
            if (type.mode === 'collection')
                requests.push(insertRowRequest(tab.sheetId, 1));
            requests.push(cellsRequest(tab.sheetId, 1, [row]));
        } else {
            const row = rowOntoHeader(type, header, entry, rows[index]);
            requests.push(cellsRequest(tab.sheetId, index + 1, [row]));
        }
        await this.google(batchUpdateRequest(projectId, requests));
        this.changed(projectId);
        return entry;
    }

    async deleteEntry(
        projectId: string,
        typeId: string,
        entryId: string
    ): Promise<void> {
        const { tab, header, rows, requests } = await this.entryTab(
            projectId,
            typeId
        );
        const index = findRow(header, rows, entryId);
        if (index === -1) return;
        // Sheets won't delete the last row under a frozen header; blank it instead.
        if (tab.rowCount <= 2)
            requests.push(
                cellsRequest(tab.sheetId, index + 1, [
                    Array<string>(header.length).fill(''),
                ])
            );
        else requests.push(deleteRowRequest(tab.sheetId, index + 1));
        await this.google(batchUpdateRequest(projectId, requests));
        this.changed(projectId);
    }

    async moveEntry(
        projectId: string,
        typeId: string,
        entryId: string,
        by: -1 | 1
    ): Promise<void> {
        const { tab, header, rows, requests } = await this.entryTab(
            projectId,
            typeId
        );
        const from = findRow(header, rows, entryId);
        if (from === -1) return;
        // Swap with the next entry up or down, skipping blank rows.
        let to = from + by;
        while (to >= 0 && to < rows.length && isBlank(rows[to]!)) to += by;
        if (to < 0 || to >= rows.length) return;
        const w = header.length;
        const [a, b] = padRows([rows[from]!, rows[to]!], w);
        requests.push(
            cellsRequest(tab.sheetId, from + 1, [b!]),
            cellsRequest(tab.sheetId, to + 1, [a!])
        );
        await this.google(batchUpdateRequest(projectId, requests));
        this.changed(projectId);
    }

    /* ---------- Settings and publishing ---------- */

    private publishes(projectId: string): PublishRecord[] {
        try {
            const raw = this.options.storage.getItem(PUBLISHES_KEY + projectId);
            const list = raw ? (JSON.parse(raw) as PublishRecord[]) : [];
            return Array.isArray(list) ? list : [];
        } catch {
            return [];
        }
    }

    async getSettings(projectId: string): Promise<ProjectSettings> {
        const file = await this.file(projectId);
        return {
            deployHookUrl: file.appProperties?.[PROP_HOOK] ?? '',
            publishes: this.publishes(projectId),
        };
    }

    async saveSettings(
        projectId: string,
        patch: Pick<ProjectSettings, 'deployHookUrl'>
    ): Promise<ProjectSettings> {
        const hook = patch.deployHookUrl.trim();
        const problem = deployHookProblem(hook);
        if (problem)
            throw new GoogleApiError('invalid', 'deploy hook is not https', {
                userMessage: problem,
            });
        if (hook && !fitsAppProperty(PROP_HOOK, hook))
            throw tooLong('deploy hook');
        await this.google(
            updateFileRequest(projectId, {
                appProperties: { [PROP_HOOK]: hook || null },
            })
        );
        this.changed(projectId);
        return { deployHookUrl: hook, publishes: this.publishes(projectId) };
    }

    async publish(projectId: string): Promise<PublishRecord> {
        const { deployHookUrl } = await this.getSettings(projectId);
        const at = this.now().toISOString();
        let record: PublishRecord;
        if (!deployHookUrl) {
            record = { at, ok: false, message: 'Add a deploy hook first.' };
        } else if (deployHookProblem(deployHookUrl)) {
            record = {
                at,
                ok: false,
                message:
                    'Your deploy hook isn’t an https:// address. Check it in Settings.',
            };
        } else {
            const doFetch =
                this.options.fetch ?? ((...args) => globalThis.fetch(...args));
            try {
                // Hosts don't allow reading the answer from a browser
                // (CORS), so we can send the request but not see the reply.
                // No cookies and no Referer: the host only needs the POST.
                await doFetch(deployHookUrl, {
                    method: 'POST',
                    mode: 'no-cors',
                    credentials: 'omit',
                    referrerPolicy: 'no-referrer',
                });
                record = {
                    at,
                    ok: true,
                    message: 'We asked your host to start a new build.',
                };
            } catch {
                record = {
                    at,
                    ok: false,
                    message:
                        'We couldn’t reach your deploy hook. Check the address in Settings.',
                };
            }
        }
        const list = [record, ...this.publishes(projectId)].slice(0, 10);
        try {
            this.options.storage.setItem(
                PUBLISHES_KEY + projectId,
                JSON.stringify(list)
            );
        } catch {
            // Storage full or blocked: the publish still happened.
        }
        this.changed(projectId);
        return record;
    }

    /* ---------- Sharing ---------- */

    async getSharing(projectId: string): Promise<SharingState> {
        try {
            const { permissions = [] } = await this.cached(
                `share:${projectId}`,
                () =>
                    this.google<{ permissions?: DrivePermission[] }>(
                        listPermissionsRequest(projectId)
                    )
            );
            return permissions.some((p) => p.type === 'anyone')
                ? 'link'
                : 'private';
        } catch (error) {
            if (
                error instanceof GoogleApiError &&
                error.problem === 'forbidden'
            )
                return 'unknown';
            throw error;
        }
    }

    async shareByLink(projectId: string): Promise<void> {
        await this.google(shareByLinkRequest(projectId));
        this.changed(projectId);
    }
}
