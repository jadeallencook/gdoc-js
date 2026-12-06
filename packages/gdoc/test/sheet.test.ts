import { describe, expect, it, vi } from 'vitest';
import { fetchSheet, GdocError, parseSheetId, sheetUrl } from '../src/sheet';
import { failingFetch, fakeSheets } from './helpers';

const ID = '1cfW7dwJkwJq7rqTsftNy3wjCJR3-yDylc5MRmsc0Yw8';

describe('parseSheetId', () => {
    it('returns a bare ID unchanged', () => {
        expect(parseSheetId(ID)).toBe(ID);
        expect(parseSheetId(`  ${ID} `)).toBe(ID);
    });

    it('pulls the ID out of a Sheets URL', () => {
        expect(
            parseSheetId(
                `https://docs.google.com/spreadsheets/d/${ID}/edit#gid=0`
            )
        ).toBe(ID);
        expect(
            parseSheetId(`https://docs.google.com/spreadsheets/d/${ID}/pubhtml`)
        ).toBe(ID);
    });

    it('leaves "publish to the web" (/d/e/) links alone', () => {
        const url =
            'https://docs.google.com/spreadsheets/d/e/2PACX-abc/pubhtml';
        expect(parseSheetId(url)).toBe(url);
    });
});

describe('sheetUrl', () => {
    it('builds the gviz CSV URL with a fixed header row', () => {
        expect(sheetUrl(ID)).toBe(
            `https://docs.google.com/spreadsheets/d/${ID}/gviz/tq?tqx=out:csv&headers=1`
        );
    });

    it('adds and encodes the tab name', () => {
        expect(sheetUrl(ID, 'Blog posts & news')).toBe(
            `https://docs.google.com/spreadsheets/d/${ID}/gviz/tq?tqx=out:csv&headers=1&sheet=Blog%20posts%20%26%20news`
        );
    });
});

describe('fetchSheet', () => {
    it('returns every row, keyed by the header', async () => {
        const fetch = fakeSheets({
            '': '"name","price"\n"Tea","3"\n"Cake, lemon","5"\n"Pie","7"',
        });
        await expect(fetchSheet(ID, { fetch })).resolves.toEqual([
            { name: 'Tea', price: '3' },
            { name: 'Cake, lemon', price: '5' },
            { name: 'Pie', price: '7' },
        ]);
    });

    it('requests the chosen tab', async () => {
        const fetch = fakeSheets({
            '': '"a"\n"first tab"',
            products: '"name"\n"Tea"',
        });
        await expect(
            fetchSheet(ID, { tab: 'products', fetch })
        ).resolves.toEqual([{ name: 'Tea' }]);
        expect(String(fetch.mock.calls[0]?.[0])).toContain('&sheet=products');
    });

    it('does not send cookies, so every visitor sees the public sheet', async () => {
        const fetch = fakeSheets({ '': '"a"\n"1"' });
        await fetchSheet(ID, { fetch });
        expect(fetch.mock.calls[0]?.[1]).toMatchObject({ credentials: 'omit' });
    });

    it('throws a network GdocError when the request fails', async () => {
        const error = await fetchSheet(ID, { fetch: failingFetch() }).catch(
            (e: unknown) => e
        );
        expect(error).toBeInstanceOf(GdocError);
        expect((error as GdocError).reason).toBe('network');
    });

    it('throws an http GdocError on an error status', async () => {
        const fetch = fakeSheets({ '': 'nope' }, { status: 404 });
        await expect(fetchSheet(ID, { fetch })).rejects.toMatchObject({
            reason: 'http',
            status: 404,
        });
    });

    it('throws not-public when Google sends a web page instead of CSV', async () => {
        const fetch = fakeSheets(
            { '': '<!DOCTYPE html><html>Sign in</html>' },
            { contentType: 'text/html; charset=utf-8' }
        );
        await expect(fetchSheet(ID, { fetch })).rejects.toMatchObject({
            reason: 'not-public',
        });
    });

    it('times out', async () => {
        vi.useFakeTimers();
        const fetch = vi.fn(
            (_url: string | URL | Request, init?: RequestInit) =>
                new Promise<Response>((_resolve, reject) => {
                    init?.signal?.addEventListener('abort', () =>
                        reject(new DOMException('aborted', 'AbortError'))
                    );
                })
        );
        const pending = fetchSheet(ID, { fetch, timeout: 50 }).catch(
            (e: unknown) => e
        );
        await vi.advanceTimersByTimeAsync(60);
        const error = await pending;
        vi.useRealTimers();
        expect(error).toMatchObject({ reason: 'network' });
        expect((error as Error).message).toMatch(/timed out/);
    });
});
