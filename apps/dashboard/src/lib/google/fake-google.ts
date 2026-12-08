/**
 * An in-memory stand-in for Drive v3, Sheets v4 and the gviz CSV endpoint,
 * for tests only. It understands just the requests the Sheets store sends,
 * applies a `batchUpdate` all or nothing like Google does, and refuses the
 * same things Google refuses (hiding every tab, writing past the grid,
 * deleting the last row under a frozen header). The gviz endpoint answers
 * only when the file is shared by link, so tests can read what the
 * dashboard wrote with the library's own `fetchSheet`.
 */

export interface FakeTab {
    sheetId: number;
    title: string;
    index: number;
    hidden: boolean;
    rowCount: number;
    columnCount: number;
    frozenRowCount: number;
    cells: string[][];
    plainText: boolean;
    protections: number;
}

export interface FakeFile {
    id: string;
    name: string;
    mimeType: string;
    createdTime: string;
    modifiedTime: string;
    trashed: boolean;
    appProperties: Record<string, string>;
    permissions: { id: string; type: string; role: string }[];
    tabs: FakeTab[];
}

export interface FakeCall {
    method: string;
    url: string;
    body: unknown;
}

class BadRequest extends Error {}

function json(status: number, body: unknown): Response {
    return new Response(JSON.stringify(body), {
        status,
        headers: { 'content-type': 'application/json' },
    });
}

function csvCell(value: string): string {
    return `"${value.replace(/"/g, '""')}"`;
}

export class FakeGoogle {
    files = new Map<string, FakeFile>();
    calls: FakeCall[] = [];
    hooks: string[] = [];
    /** The token Google accepts. Others get a 401. */
    validToken = 'good';
    /** Answers the next Google call with this error instead. */
    failNext: { status: number; reason?: string } | null = null;
    private nextId = 1;

    fetch = async (
        input: RequestInfo | URL,
        init: RequestInit = {}
    ): Promise<Response> => {
        const url = new URL(String(input));
        const method = (init.method ?? 'GET').toUpperCase();
        const body =
            typeof init.body === 'string' ? JSON.parse(init.body) : undefined;
        this.calls.push({ method, url: url.toString(), body });

        if (url.hostname === 'docs.google.com') return this.gviz(url);
        if (
            url.hostname !== 'www.googleapis.com' &&
            url.hostname !== 'sheets.googleapis.com'
        ) {
            // A deploy hook.
            this.hooks.push(url.toString());
            return new Response('');
        }

        const auth = new Headers(init.headers).get('authorization');
        if (auth !== `Bearer ${this.validToken}`)
            return json(401, { error: { code: 401, message: 'Invalid' } });
        if (this.failNext) {
            const { status, reason } = this.failNext;
            this.failNext = null;
            return json(status, {
                error: {
                    code: status,
                    message: 'Failed on purpose',
                    errors: reason ? [{ reason }] : [],
                },
            });
        }
        try {
            return this.route(method, url, body);
        } catch (error) {
            if (error instanceof BadRequest)
                return json(400, {
                    error: { code: 400, message: error.message },
                });
            throw error;
        }
    };

    file(id: string): FakeFile {
        const file = this.files.get(id);
        if (!file) throw new Error(`No file ${id}`);
        return file;
    }

    tab(fileId: string, title: string): FakeTab | undefined {
        return this.file(fileId).tabs.find((t) => t.title === title);
    }

    private route(method: string, url: URL, body: unknown): Response {
        const path = url.pathname;
        let m: RegExpExecArray | null;

        if (url.hostname === 'www.googleapis.com') {
            if (path === '/drive/v3/files' && method === 'GET')
                return json(200, { files: this.list(url) });
            if (path === '/drive/v3/files' && method === 'POST')
                return json(200, this.create(body as Partial<FakeFile>));
            if ((m = /^\/drive\/v3\/files\/([^/]+)$/.exec(path))) {
                const file = this.files.get(decodeURIComponent(m[1]!));
                if (!file) return json(404, { error: { code: 404 } });
                if (method === 'PATCH') this.patch(file, body);
                return json(200, this.driveView(file));
            }
            if ((m = /^\/drive\/v3\/files\/([^/]+)\/permissions$/.exec(path))) {
                const file = this.files.get(decodeURIComponent(m[1]!));
                if (!file) return json(404, { error: { code: 404 } });
                if (method === 'POST') {
                    const p = body as { type: string; role: string };
                    const permission = {
                        id: `perm${this.nextId++}`,
                        type: p.type,
                        role: p.role,
                    };
                    file.permissions.push(permission);
                    return json(200, { id: permission.id });
                }
                return json(200, { permissions: file.permissions });
            }
        }

        if (url.hostname === 'sheets.googleapis.com') {
            if ((m = /^\/v4\/spreadsheets\/([^/:]+):batchUpdate$/.exec(path))) {
                const file = this.files.get(decodeURIComponent(m[1]!));
                if (!file) return json(404, { error: { code: 404 } });
                this.batchUpdate(file, body as { requests: object[] });
                return json(200, { spreadsheetId: file.id, replies: [] });
            }
            if ((m = /^\/v4\/spreadsheets\/([^/:]+)$/.exec(path))) {
                const file = this.files.get(decodeURIComponent(m[1]!));
                if (!file) return json(404, { error: { code: 404 } });
                return json(200, this.sheetsView(file));
            }
        }
        return json(404, { error: { code: 404, message: `No route ${path}` } });
    }

    private list(url: URL) {
        const q = url.searchParams.get('q') ?? '';
        const tagged =
            /appProperties has \{ key='gdoc' and value='project' \}/.test(q);
        return [...this.files.values()]
            .filter(
                (f) =>
                    !f.trashed &&
                    (!tagged || f.appProperties.gdoc === 'project')
            )
            .map((f) => this.driveView(f));
    }

    private driveView(file: FakeFile) {
        return {
            id: file.id,
            name: file.name,
            createdTime: file.createdTime,
            modifiedTime: file.modifiedTime,
            trashed: file.trashed,
            appProperties: { ...file.appProperties },
        };
    }

    private create(body: Partial<FakeFile>) {
        const id = `sheet${this.nextId++}`;
        const now = new Date().toISOString();
        const file: FakeFile = {
            id,
            name: body.name ?? 'Untitled',
            mimeType: body.mimeType ?? '',
            createdTime: now,
            modifiedTime: now,
            trashed: false,
            appProperties: { ...(body.appProperties ?? {}) },
            permissions: [{ id: 'owner', type: 'user', role: 'owner' }],
            tabs: [
                {
                    sheetId: 0,
                    title: 'Sheet1',
                    index: 0,
                    hidden: false,
                    rowCount: 1000,
                    columnCount: 26,
                    frozenRowCount: 0,
                    cells: [],
                    plainText: false,
                    protections: 0,
                },
            ],
        };
        this.files.set(id, file);
        return this.driveView(file);
    }

    private patch(file: FakeFile, body: unknown) {
        const patch = body as {
            name?: string;
            appProperties?: Record<string, string | null>;
        };
        if (patch.name !== undefined) file.name = patch.name;
        for (const [key, value] of Object.entries(patch.appProperties ?? {})) {
            if (value === null) delete file.appProperties[key];
            else {
                if (new TextEncoder().encode(key + value).length > 124)
                    throw new BadRequest('Property too long');
                file.appProperties[key] = value;
            }
        }
        file.modifiedTime = new Date().toISOString();
    }

    private sheetsView(file: FakeFile) {
        return {
            spreadsheetId: file.id,
            properties: { title: file.name },
            sheets: file.tabs.map((tab) => ({
                properties: {
                    sheetId: tab.sheetId,
                    title: tab.title,
                    index: tab.index,
                    hidden: tab.hidden || undefined,
                    gridProperties: {
                        rowCount: tab.rowCount,
                        columnCount: tab.columnCount,
                    },
                },
                data: [
                    {
                        rowData: tab.cells.map((row) => ({
                            values: row.map((v) =>
                                v === '' ? {} : { formattedValue: v }
                            ),
                        })),
                    },
                ],
            })),
        };
    }

    private batchUpdate(file: FakeFile, body: { requests: object[] }) {
        const tabs: FakeTab[] = structuredClone(file.tabs);
        const find = (sheetId: number) => {
            const tab = tabs.find((t) => t.sheetId === sheetId);
            if (!tab) throw new BadRequest(`No sheet ${sheetId}`);
            return tab;
        };
        const reindex = () => tabs.forEach((t, i) => (t.index = i));
        const visibleCheck = () => {
            if (!tabs.some((t) => !t.hidden))
                throw new BadRequest(
                    'You can’t hide all the sheets in a document.'
                );
        };
        for (const request of body.requests as Record<string, never>[]) {
            const [kind] = Object.keys(request);
            const r = request[kind!] as Record<string, never>;
            switch (kind) {
                case 'updateSheetProperties': {
                    const p = r.properties as unknown as Partial<FakeTab> & {
                        sheetId: number;
                        gridProperties?: Partial<FakeTab>;
                    };
                    const tab = find(p.sheetId);
                    if (p.title !== undefined) {
                        if (tabs.some((t) => t !== tab && t.title === p.title))
                            throw new BadRequest('Title taken');
                        tab.title = p.title;
                    }
                    if (p.hidden !== undefined) tab.hidden = p.hidden;
                    if (p.gridProperties) Object.assign(tab, p.gridProperties);
                    if (p.index !== undefined) {
                        tabs.splice(tabs.indexOf(tab), 1);
                        tabs.splice(p.index, 0, tab);
                        reindex();
                    }
                    visibleCheck();
                    break;
                }
                case 'addSheet': {
                    const p = r.properties as unknown as FakeTab & {
                        gridProperties: Partial<FakeTab>;
                    };
                    if (tabs.some((t) => t.title === p.title))
                        throw new BadRequest('Title taken');
                    const tab: FakeTab = {
                        sheetId: p.sheetId,
                        title: p.title,
                        index: p.index,
                        hidden: p.hidden ?? false,
                        rowCount: p.gridProperties.rowCount ?? 1000,
                        columnCount: p.gridProperties.columnCount ?? 26,
                        frozenRowCount: p.gridProperties.frozenRowCount ?? 0,
                        cells: [],
                        plainText: false,
                        protections: 0,
                    };
                    tabs.splice(p.index ?? tabs.length, 0, tab);
                    reindex();
                    visibleCheck();
                    break;
                }
                case 'deleteSheet': {
                    const tab = find(r.sheetId as unknown as number);
                    tabs.splice(tabs.indexOf(tab), 1);
                    reindex();
                    visibleCheck();
                    break;
                }
                case 'updateCells': {
                    const start = r.start as unknown as {
                        sheetId: number;
                        rowIndex: number;
                        columnIndex: number;
                    };
                    const rows = r.rows as unknown as {
                        values: { userEnteredValue: { stringValue: string } }[];
                    }[];
                    const tab = find(start.sheetId);
                    rows.forEach((row, i) => {
                        const at = start.rowIndex + i;
                        if (
                            at >= tab.rowCount ||
                            row.values.length > tab.columnCount
                        )
                            throw new BadRequest('exceeds grid limits');
                        while (tab.cells.length <= at) tab.cells.push([]);
                        const target = tab.cells[at]!;
                        row.values.forEach((cell, c) => {
                            target[start.columnIndex + c] =
                                cell.userEnteredValue.stringValue;
                        });
                    });
                    break;
                }
                case 'insertDimension': {
                    const range = r.range as unknown as {
                        sheetId: number;
                        startIndex: number;
                        endIndex: number;
                    };
                    const tab = find(range.sheetId);
                    const n = range.endIndex - range.startIndex;
                    while (tab.cells.length < range.startIndex)
                        tab.cells.push([]);
                    tab.cells.splice(
                        range.startIndex,
                        0,
                        ...Array.from({ length: n }, () => [])
                    );
                    tab.rowCount += n;
                    break;
                }
                case 'deleteDimension': {
                    const range = r.range as unknown as {
                        sheetId: number;
                        startIndex: number;
                        endIndex: number;
                    };
                    const tab = find(range.sheetId);
                    const n = range.endIndex - range.startIndex;
                    if (tab.rowCount - n <= tab.frozenRowCount)
                        throw new BadRequest(
                            'can’t delete all non-frozen rows'
                        );
                    tab.cells.splice(range.startIndex, n);
                    tab.rowCount -= n;
                    break;
                }
                case 'appendDimension': {
                    const tab = find(r.sheetId as unknown as number);
                    const length = r.length as unknown as number;
                    if ((r.dimension as unknown as string) === 'ROWS')
                        tab.rowCount += length;
                    else tab.columnCount += length;
                    break;
                }
                case 'repeatCell':
                    find(
                        (r.range as unknown as { sheetId: number }).sheetId
                    ).plainText = true;
                    break;
                case 'addProtectedRange':
                    find(
                        (
                            r.protectedRange as unknown as {
                                range: { sheetId: number };
                            }
                        ).range.sheetId
                    ).protections += 1;
                    break;
                default:
                    throw new BadRequest(`Unknown request ${kind}`);
            }
        }
        file.tabs = tabs;
        file.modifiedTime = new Date().toISOString();
    }

    /** gviz CSV: the named tab, or the first tab when there's no `sheet`. */
    private gviz(url: URL): Response {
        const m = /\/spreadsheets\/d\/([^/]+)\/gviz\/tq$/.exec(url.pathname);
        const file = m ? this.files.get(decodeURIComponent(m[1]!)) : undefined;
        if (!file || !file.permissions.some((p) => p.type === 'anyone'))
            return new Response('<!doctype html><title>Sign in</title>', {
                status: 200,
                headers: { 'content-type': 'text/html' },
            });
        const name = url.searchParams.get('sheet');
        const tab = file.tabs.find((t) => t.title === name) ?? file.tabs[0]!;
        const width = tab.cells.reduce((w, row) => Math.max(w, row.length), 0);
        const csv = tab.cells
            .map((row) =>
                Array.from({ length: width }, (_, i) =>
                    csvCell(row[i] ?? '')
                ).join(',')
            )
            .join('\n');
        return new Response(csv, {
            status: 200,
            headers: { 'content-type': 'text/csv' },
        });
    }
}
