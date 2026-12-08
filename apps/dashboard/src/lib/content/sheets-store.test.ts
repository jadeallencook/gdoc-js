import { fetchSheet, GdocError } from 'gdoc';
import { describe, expect, it, vi } from 'vitest';

import {
    createGoogleClient,
    describeProblem,
    GoogleApiError,
    toGoogleError,
} from '../google/api';
import { FakeGoogle } from '../google/fake-google';
import {
    fitsAppProperty,
    listProjectsRequest,
    parseSpreadsheet,
    projectName,
    shareByLinkRequest,
    sheetTitle,
} from '../google/requests';
import { DriveTokenError } from '../session';
import type { StorageLike } from './local-store';
import type { ContentType, ImageValue } from './model';
import { BLOG_POSTS, HOMEPAGE, seedProject } from './seed';
import {
    headerFor,
    META_HEADER,
    metaRows,
    rebuildTab,
    rowFor,
    typesFromMeta,
} from './sheet-layout';
import { SheetsContentStore } from './sheets-store';

class MemoryStorage implements StorageLike {
    data = new Map<string, string>();
    getItem(key: string) {
        return this.data.get(key) ?? null;
    }
    setItem(key: string, value: string) {
        this.data.set(key, value);
    }
    removeItem(key: string) {
        this.data.delete(key);
    }
}

function setup() {
    const google = new FakeGoogle();
    const forgetToken = vi.fn();
    const store = new SheetsContentStore({
        getToken: async () => 'good',
        forgetToken,
        fetch: google.fetch,
        storage: new MemoryStorage(),
    });
    return { google, store, forgetToken };
}

/** What a site gets from the library for one tab. */
function readWithLibrary(google: FakeGoogle, sheetId: string, tab?: string) {
    return fetchSheet(sheetId, {
        ...(tab ? { tab } : {}),
        fetch: google.fetch as typeof fetch,
        timeout: 0,
    });
}

function withoutIds(type: ContentType) {
    return {
        key: type.key,
        label: type.label,
        mode: type.mode,
        fields: type.fields.map((field) => ({ ...field, id: undefined })),
    };
}

describe('requests', () => {
    it('lists only tagged spreadsheets that are not in the trash', () => {
        const url = new URL(listProjectsRequest().url);
        const q = url.searchParams.get('q');
        expect(q).toContain(
            "appProperties has { key='gdoc' and value='project' }"
        );
        expect(q).toContain('trashed=false');
        expect(q).toContain(
            "mimeType='application/vnd.google-apps.spreadsheet'"
        );
        expect(
            new URL(listProjectsRequest('next').url).searchParams.get(
                'pageToken'
            )
        ).toBe('next');
    });

    it('shares by link as view only, not findable in search', () => {
        expect(shareByLinkRequest('abc')).toEqual({
            method: 'POST',
            url: 'https://www.googleapis.com/drive/v3/files/abc/permissions?fields=id',
            body: { type: 'anyone', role: 'reader', allowFileDiscovery: false },
        });
    });

    it('names the file after the project and reads the name back', () => {
        expect(sheetTitle(' Sunrise Bakery ')).toBe('Sunrise Bakery (gdoc.js)');
        expect(projectName('Sunrise Bakery (gdoc.js)')).toBe('Sunrise Bakery');
        expect(projectName('Renamed in Drive')).toBe('Renamed in Drive');
    });

    it('checks Drive’s 124-byte limit for app properties', () => {
        expect(fitsAppProperty('hook', 'x'.repeat(120))).toBe(true);
        expect(fitsAppProperty('hook', 'x'.repeat(121))).toBe(false);
    });

    it('reads a spreadsheet response into tabs, cutting blank rows', () => {
        const sheet = parseSpreadsheet({
            spreadsheetId: 's1',
            properties: { title: 'A (gdoc.js)' },
            sheets: [
                {
                    properties: {
                        sheetId: 9,
                        title: '_gdoc',
                        index: 1,
                        hidden: true,
                    },
                    data: [{}],
                },
                {
                    properties: { sheetId: 0, title: 'home', index: 0 },
                    data: [
                        {
                            rowData: [
                                { values: [{ formattedValue: 'title' }] },
                                { values: [{}, { formattedValue: 'x' }] },
                                { values: [{}] },
                                {},
                            ],
                        },
                    ],
                },
            ],
        });
        expect(sheet.tabs.map((t) => t.title)).toEqual(['home', '_gdoc']);
        expect(sheet.tabs[0]!.values).toEqual([['title'], ['', 'x']]);
        expect(sheet.tabs[1]!.hidden).toBe(true);
    });
});

describe('google client', () => {
    it('retries once with a fresh token after a 401', async () => {
        const google = new FakeGoogle();
        let token = 'stale';
        const forgetToken = vi.fn(() => {
            token = 'good';
        });
        const request = createGoogleClient({
            getToken: async () => token,
            forgetToken,
            fetch: google.fetch,
        });
        await expect(request(listProjectsRequest())).resolves.toEqual({
            files: [],
        });
        expect(forgetToken).toHaveBeenCalledOnce();
        expect(google.calls).toHaveLength(2);
    });

    it('asks to reconnect when the fresh token is refused too', async () => {
        const google = new FakeGoogle();
        const request = createGoogleClient({
            getToken: async () => 'stale',
            forgetToken: () => {},
            fetch: google.fetch,
        });
        const error = (await request(listProjectsRequest()).catch(
            (e: unknown) => e
        )) as GoogleApiError;
        expect(error).toBeInstanceOf(GoogleApiError);
        expect(error.problem).toBe('reconnect');
        expect(describeProblem(error).reconnect).toBe(true);
    });

    it('passes token problems through untouched', async () => {
        const request = createGoogleClient({
            getToken: async () => {
                throw new DriveTokenError('expired');
            },
            forgetToken: () => {},
            fetch: vi.fn(),
        });
        const error = await request(listProjectsRequest()).catch((e) => e);
        expect(error).toBeInstanceOf(DriveTokenError);
        expect(describeProblem(error)).toMatchObject({ reconnect: true });
    });

    it('says when it couldn’t reach Google', async () => {
        const request = createGoogleClient({
            getToken: async () => 'good',
            forgetToken: () => {},
            fetch: () => Promise.reject(new TypeError('Failed to fetch')),
        });
        await expect(request(listProjectsRequest())).rejects.toMatchObject({
            problem: 'offline',
        });
    });

    it('maps Google’s errors to problems people can act on', () => {
        const err = (status: number, reason?: string) =>
            toGoogleError(status, {
                error: { errors: reason ? [{ reason }] : [] },
            }).problem;
        expect(err(403, 'publishOutNotPermitted')).toBe('sharing-blocked');
        expect(err(403, 'insufficientFilePermissions')).toBe('forbidden');
        expect(err(403, 'userRateLimitExceeded')).toBe('rate-limit');
        expect(err(429)).toBe('rate-limit');
        expect(err(404)).toBe('not-found');
        expect(err(503)).toBe('server');
        expect(err(400)).toBe('invalid');
        expect(toGoogleError(500, null).message).toContain('500');
    });

    const LIST = listProjectsRequest().url;
    const FILE = 'https://www.googleapis.com/drive/v3/files/abc?fields=id';

    it('says the API is off when Google says SERVICE_DISABLED', () => {
        const error = toGoogleError(
            403,
            {
                error: {
                    code: 403,
                    message: 'Google Drive API has not been used in project 1',
                    errors: [{ reason: 'accessNotConfigured' }],
                    status: 'PERMISSION_DENIED',
                    details: [{ reason: 'SERVICE_DISABLED' }],
                },
            },
            LIST
        );
        expect(error.problem).toBe('api-disabled');
        const copy = describeProblem(error);
        expect(copy.title).toMatch(/isn’t switched on/);
        expect(copy.reconnect).toBe(false);
        expect(copy.body).not.toMatch(/only open sheets/);
    });

    it('asks to sign in again, with consent, when the scope is missing', () => {
        for (const body of [
            { error: { errors: [{ reason: 'insufficientPermissions' }] } },
            {
                error: {
                    details: [{ reason: 'ACCESS_TOKEN_SCOPE_INSUFFICIENT' }],
                },
            },
            {
                error: {
                    message: 'Request had insufficient authentication scopes.',
                },
            },
        ]) {
            const error = toGoogleError(403, body, LIST);
            expect(error.problem).toBe('missing-scope');
            expect(describeProblem(error)).toMatchObject({
                reconnect: true,
                consent: true,
            });
        }
    });

    it('keeps the "only sheets it made" message for one file', () => {
        const body = { error: { errors: [{ reason: 'forbidden' }] } };
        const one = describeProblem(toGoogleError(403, body, FILE));
        expect(one.body).toMatch(/only open sheets it made/);
        const list = describeProblem(toGoogleError(403, body, LIST));
        expect(list.body).not.toMatch(/only open sheets/);
        expect(list.reconnect).toBe(true);
    });

    it('asks to reconnect calmly, without consent, on an expired token', () => {
        const copy = describeProblem(toGoogleError(401, null, LIST));
        expect(copy).toMatchObject({ reconnect: true, calm: true });
        expect(copy.consent).toBeUndefined();
    });
});

describe('_gdoc and tab rebuilds', () => {
    it('reads _gdoc back into the same types', () => {
        const types = [HOMEPAGE, BLOG_POSTS];
        const back = typesFromMeta([...META_HEADER], metaRows(types));
        expect(back).toEqual(types);
    });

    it('finds _gdoc columns by name, even when moved', () => {
        const header = [...META_HEADER].reverse();
        const rows = metaRows([BLOG_POSTS]).map((r) => [...r].reverse());
        expect(typesFromMeta(header, rows)).toEqual([BLOG_POSTS]);
    });

    it('keeps hand-added columns and drops removed fields', () => {
        const { entries } = seedProject();
        const entry = entries[BLOG_POSTS.id]![0]!;
        const header = [...headerFor(BLOG_POSTS), 'notes'];
        const row = [...rowFor(BLOG_POSTS, entry), 'keep me'];
        const after: ContentType = {
            ...BLOG_POSTS,
            fields: BLOG_POSTS.fields
                .filter((f) => f.key !== 'summary')
                .map((f) =>
                    f.key === 'title' ? { ...f, key: 'headline' } : f
                ),
        };
        const next = rebuildTab(BLOG_POSTS, after, header, [row]);
        expect(next.header).not.toContain('summary');
        expect(next.header).not.toContain('title');
        expect(next.header[0]).toBe('headline');
        expect(next.header.slice(-2)).toEqual(['notes', '_id']);
        expect(next.rows[0]![0]).toBe(entry.values.f_title);
        expect(next.rows[0]!.slice(-2)).toEqual(['keep me', entry.id]);
    });
});

describe('sheets store', () => {
    it('makes the sheet in the person’s Drive with the library’s layout', async () => {
        const { google, store } = setup();
        const project = await store.createProject({
            name: 'Sunrise Bakery',
            siteUrl: 'https://sunrise.example',
            template: 'starter',
        });
        const file = google.file(project.id);
        expect(file.name).toBe('Sunrise Bakery (gdoc.js)');
        expect(file.mimeType).toBe('application/vnd.google-apps.spreadsheet');
        expect(file.appProperties).toEqual({
            gdoc: 'project',
            site: 'https://sunrise.example',
        });
        expect(file.tabs.map((t) => [t.title, t.hidden])).toEqual([
            ['homepage', false],
            ['blog_posts', false],
            ['_gdoc', true],
        ]);
        for (const tab of file.tabs) {
            expect(tab.plainText).toBe(true);
            expect(tab.protections).toBe(1);
        }
        expect(google.tab(project.id, 'homepage')!.cells[0]).toEqual(
            headerFor(HOMEPAGE)
        );
        expect(google.tab(project.id, 'homepage')!.frozenRowCount).toBe(1);

        // Not shared until they say so.
        expect(file.permissions.some((p) => p.type === 'anyone')).toBe(false);
        expect(await store.getSharing(project.id)).toBe('private');

        const back = await store.getProject(project.id);
        expect(back).toMatchObject({
            id: project.id,
            sheetId: project.id,
            name: 'Sunrise Bakery',
            siteUrl: 'https://sunrise.example',
        });
        expect(back!.types.map(withoutIds)).toEqual(
            [HOMEPAGE, BLOG_POSTS].map(withoutIds)
        );

        const list = await store.listProjects();
        expect(list).toEqual([
            expect.objectContaining({
                id: project.id,
                name: 'Sunrise Bakery',
                typeCount: 2,
                entryCount: 0,
            }),
        ]);
    });

    it('writes entries the library can read once the sheet is shared', async () => {
        const { google, store } = setup();
        const project = await store.createProject({
            name: 'Blog',
            siteUrl: '',
            template: 'starter',
        });
        const [home, posts] = project.types as [ContentType, ContentType];
        const f = (type: ContentType, key: string) =>
            type.fields.find((x) => x.key === key)!.id;

        await store.saveEntry(project.id, posts.id, {
            values: {
                [f(posts, 'title')]: 'First',
                [f(posts, 'cover')]: {
                    url: 'https://x.test/a.jpg',
                    alt: 'A cake',
                },
                [f(posts, 'published')]: '2026-12-01',
            },
        });
        const second = await store.saveEntry(project.id, posts.id, {
            values: { [f(posts, 'title')]: 'Second' },
        });
        await store.saveEntry(project.id, home.id, {
            values: {
                [f(home, 'headline')]: 'Fresh bread',
                [f(home, 'cta')]: { text: 'Order', url: '/order' },
            },
        });

        await expect(
            readWithLibrary(google, project.sheetId, 'blog_posts')
        ).rejects.toBeInstanceOf(GdocError);

        await store.shareByLink(project.id);
        expect(await store.getSharing(project.id)).toBe('link');
        expect(google.file(project.id).permissions.at(-1)).toMatchObject({
            type: 'anyone',
            role: 'reader',
        });

        const rows = await readWithLibrary(
            google,
            project.sheetId,
            'blog_posts'
        );
        expect(rows.map((r) => r.title)).toEqual(['Second', 'First']);
        expect(rows[1]).toMatchObject({
            cover: 'https://x.test/a.jpg',
            cover_alt: 'A cake',
            published: '2026-12-01',
            featured: 'FALSE',
        });
        expect(rows[0]!._id).toBe(second.id);

        // No data-tab: the library reads the first tab, the homepage.
        const page = await readWithLibrary(google, project.sheetId);
        expect(page).toHaveLength(1);
        expect(page[0]).toMatchObject({
            headline: 'Fresh bread',
            cta: 'Order',
            cta_url: '/order',
        });
    });

    it('edits, moves and deletes entries, keeping columns added in Sheets', async () => {
        const { google, store } = setup();
        const project = await store.createProject({
            name: 'P',
            siteUrl: '',
            template: 'starter',
        });
        const posts = project.types[1]!;
        const title = posts.fields[0]!.id;
        const a = await store.saveEntry(project.id, posts.id, {
            values: { [title]: 'A' },
        });
        const b = await store.saveEntry(project.id, posts.id, {
            values: { [title]: 'B' },
        });
        const c = await store.saveEntry(project.id, posts.id, {
            values: { [title]: 'C' },
        });

        // Someone adds a column by hand in Google Sheets.
        const tab = google.tab(project.id, 'blog_posts')!;
        const at = tab.cells[0]!.length;
        tab.cells[0]![at] = 'notes';
        tab.cells[3]![at] = 'from Sheets';

        await store.saveEntry(project.id, posts.id, {
            id: a.id,
            values: { [title]: 'A2' },
        });
        let rows = google.tab(project.id, 'blog_posts')!.cells;
        expect(rows[3]![0]).toBe('A2');
        expect(rows[3]![at]).toBe('from Sheets');

        await store.moveEntry(project.id, posts.id, c.id, 1);
        let list = await store.listEntries(project.id, posts.id);
        expect(list.map((e) => e.id)).toEqual([b.id, c.id, a.id]);

        await store.deleteEntry(project.id, posts.id, b.id);
        list = await store.listEntries(project.id, posts.id);
        expect(list.map((e) => e.values[title])).toEqual(['C', 'A2']);
        rows = google.tab(project.id, 'blog_posts')!.cells;
        expect(rows.filter((r) => r.some(Boolean))).toHaveLength(3);
    });

    it('finds rows typed into the sheet by hand, with no _id', async () => {
        const { google, store } = setup();
        const project = await store.createProject({
            name: 'P',
            siteUrl: '',
            template: 'starter',
        });
        const posts = project.types[1]!;
        const tab = google.tab(project.id, 'blog_posts')!;
        tab.cells[1] = ['Typed in Sheets'];
        const [entry] = await store.listEntries(project.id, posts.id);
        expect(entry!.id).toBe('row-2');
        await store.saveEntry(project.id, posts.id, {
            id: entry!.id,
            values: { ...entry!.values, [posts.fields[0]!.id]: 'Edited' },
        });
        const cells = google.tab(project.id, 'blog_posts')!.cells;
        expect(cells[1]![0]).toBe('Edited');
        expect(cells[1]!.at(-1)).toBe('row-2');
        expect(cells).toHaveLength(2);
    });

    it('keeps one row for a single type', async () => {
        const { google, store } = setup();
        const project = await store.createProject({
            name: 'P',
            siteUrl: '',
            template: 'starter',
        });
        const home = project.types[0]!;
        const headline = home.fields[0]!.id;
        const first = await store.saveEntry(project.id, home.id, {
            values: { [headline]: 'One' },
        });
        const again = await store.saveEntry(project.id, home.id, {
            values: { [headline]: 'Two' },
        });
        expect(again.id).toBe(first.id);
        const cells = google.tab(project.id, 'homepage')!.cells;
        expect(cells).toHaveLength(2);
        expect(cells[1]![0]).toBe('Two');
    });

    it('renames a key without losing content, and renames the tab', async () => {
        const { google, store } = setup();
        const project = await store.createProject({
            name: 'P',
            siteUrl: '',
            template: 'starter',
        });
        const posts = project.types[1]!;
        const title = posts.fields[0]!;
        await store.saveEntry(project.id, posts.id, {
            values: { [title.id]: 'Kept' },
        });
        const renamed: ContentType = {
            ...posts,
            key: 'articles',
            label: 'Articles',
            fields: [
                { ...title, key: 'headline' },
                ...posts.fields.slice(1),
                {
                    id: 'field_new',
                    key: 'author',
                    label: 'Author',
                    kind: 'text',
                    required: false,
                },
            ],
        };
        await store.saveContentType(project.id, renamed);
        expect(google.tab(project.id, 'blog_posts')).toBeUndefined();
        const cells = google.tab(project.id, 'articles')!.cells;
        expect(cells[0]![0]).toBe('headline');
        expect(cells[0]!).toContain('author');
        expect(cells[0]!.at(-1)).toBe('_id');
        expect(cells[1]![0]).toBe('Kept');
        const back = await store.getProject(project.id);
        expect(back!.types[1]).toEqual(renamed);
    });

    it('hides _gdoc only while there is a content tab', async () => {
        const { google, store } = setup();
        const project = await store.createProject({
            name: 'Empty',
            siteUrl: '',
            template: 'blank',
        });
        expect(
            google.file(project.id).tabs.map((t) => [t.title, t.hidden])
        ).toEqual([['_gdoc', false]]);
        const type: ContentType = {
            id: 'type_x',
            key: 'pages',
            label: 'Pages',
            mode: 'collection',
            fields: [
                {
                    id: 'field_t',
                    key: 'title',
                    label: 'Title',
                    kind: 'text',
                    required: true,
                },
            ],
        };
        await store.saveContentType(project.id, type);
        expect(
            google.file(project.id).tabs.map((t) => [t.title, t.hidden])
        ).toEqual([
            ['pages', false],
            ['_gdoc', true],
        ]);
        await store.deleteContentType(project.id, type.id);
        expect(
            google.file(project.id).tabs.map((t) => [t.title, t.hidden])
        ).toEqual([['_gdoc', false]]);
        expect((await store.getProject(project.id))!.types).toEqual([]);
    });

    it('refuses a key that clashes with a tab made in Sheets', async () => {
        const { google, store } = setup();
        const project = await store.createProject({
            name: 'P',
            siteUrl: '',
            template: 'blank',
        });
        google.file(project.id).tabs.unshift({
            ...google.file(project.id).tabs[0]!,
            sheetId: 77,
            title: 'pages',
        });
        const error = await store
            .saveContentType(project.id, {
                id: 't',
                key: 'pages',
                label: 'Pages',
                mode: 'collection',
                fields: [],
            })
            .catch((e) => e);
        expect(describeProblem(error).body).toContain('already has a tab');
    });

    it('updates and removes projects, leaving the sheet in Drive', async () => {
        const { google, store } = setup();
        const project = await store.createProject({
            name: 'Old',
            siteUrl: '',
            template: 'blank',
        });
        const updated = await store.updateProject(project.id, {
            name: 'New',
            siteUrl: 'https://new.example',
        });
        expect(updated).toMatchObject({
            name: 'New',
            siteUrl: 'https://new.example',
        });
        expect(google.file(project.id).name).toBe('New (gdoc.js)');

        await store.removeProject(project.id);
        expect(await store.listProjects()).toEqual([]);
        expect(await store.getProject(project.id)).toBeNull();
        expect(google.files.has(project.id)).toBe(true);
    });

    it('says a project is gone when the file is', async () => {
        const { store } = setup();
        expect(await store.getProject('missing')).toBeNull();
    });

    it('keeps the deploy hook out of the sheet and publishes to it', async () => {
        const { google, store } = setup();
        const project = await store.createProject({
            name: 'P',
            siteUrl: '',
            template: 'blank',
        });
        expect((await store.publish(project.id)).ok).toBe(false);

        const hook =
            'https://api.vercel.com/v1/integrations/deploy/prj_abc/xyz';
        await store.saveSettings(project.id, { deployHookUrl: hook });
        expect(google.file(project.id).appProperties.hook).toBe(hook);
        const sheetText = JSON.stringify(google.file(project.id).tabs);
        expect(sheetText).not.toContain('vercel');

        const record = await store.publish(project.id);
        expect(record.ok).toBe(true);
        expect(google.hooks).toEqual([hook]);
        const call = google.calls.find((c) => c.url === hook);
        expect(call?.method).toBe('POST');
        expect((await store.getSettings(project.id)).publishes).toHaveLength(2);

        await expect(
            store.saveSettings(project.id, {
                deployHookUrl: `https://${'x'.repeat(130)}`,
            })
        ).rejects.toMatchObject({ problem: 'invalid' });
        for (const bad of [
            'http://api.vercel.com/hook',
            'javascript:alert(1)',
            'https://user:pass@example.com/hook',
            'not a url',
        ]) {
            await expect(
                store.saveSettings(project.id, { deployHookUrl: bad })
            ).rejects.toMatchObject({ problem: 'invalid' });
        }
        expect(google.file(project.id).appProperties.hook).toBe(hook);
    });

    it('sends no cookies or referrer to the deploy hook, and skips a bad one', async () => {
        const google = new FakeGoogle();
        const sent: RequestInit[] = [];
        const store = new SheetsContentStore({
            getToken: async () => 'good',
            forgetToken: vi.fn(),
            fetch: (input, init) => {
                if (!String(input).includes('googleapis.com'))
                    sent.push(init ?? {});
                return google.fetch(input, init);
            },
            storage: new MemoryStorage(),
        });
        const project = await store.createProject({
            name: 'P',
            siteUrl: '',
            template: 'blank',
        });
        await store.saveSettings(project.id, {
            deployHookUrl:
                'https://api.vercel.com/v1/integrations/deploy/prj_abc/xyz',
        });
        expect((await store.publish(project.id)).ok).toBe(true);
        expect(sent).toHaveLength(1);
        expect(sent[0]).toMatchObject({
            method: 'POST',
            credentials: 'omit',
            referrerPolicy: 'no-referrer',
        });

        // A value saved some other way is checked again before sending.
        google.file(project.id).appProperties.hook = 'http://insecure.example';
        const record = await store.publish(project.id);
        expect(record.ok).toBe(false);
        expect(google.hooks).not.toContain('http://insecure.example/');
    });

    it('keeps cached reads briefly and tells screens about changes', async () => {
        const { google, store } = setup();
        const project = await store.createProject({
            name: 'P',
            siteUrl: '',
            template: 'starter',
        });
        const listener = vi.fn();
        store.subscribe(listener);
        google.calls = [];
        await store.getProject(project.id);
        await Promise.all(
            project.types.map((t) => store.listEntries(project.id, t.id))
        );
        expect(google.calls).toHaveLength(2); // one Drive file, one spreadsheet
        store.refresh();
        expect(listener).toHaveBeenCalledOnce();
        await store.getProject(project.id);
        expect(google.calls).toHaveLength(4);
    });

    it('turns a blocked share into plain words', async () => {
        const { google, store } = setup();
        const project = await store.createProject({
            name: 'P',
            siteUrl: '',
            template: 'blank',
        });
        google.failNext = { status: 403, reason: 'publishOutNotPermitted' };
        const error = await store.shareByLink(project.id).catch((e) => e);
        expect(describeProblem(error).title).toMatch(/link sharing/);
    });
});

describe('image values from the sheet', () => {
    it('reads an image with no alt text as decorative', async () => {
        const { google, store } = setup();
        const project = await store.createProject({
            name: 'P',
            siteUrl: '',
            template: 'starter',
        });
        const posts = project.types[1]!;
        const cover = posts.fields.find((f) => f.kind === 'image')!;
        const tab = google.tab(project.id, 'blog_posts')!;
        const header = tab.cells[0]!;
        const row = header.map(() => '');
        row[header.indexOf('title')] = 'Pic';
        row[header.indexOf(cover.key)] = 'https://x.test/p.png';
        tab.cells[1] = row;
        const [entry] = await store.listEntries(project.id, posts.id);
        expect(entry!.values[cover.id] as ImageValue).toMatchObject({
            decorative: true,
        });
    });
});
