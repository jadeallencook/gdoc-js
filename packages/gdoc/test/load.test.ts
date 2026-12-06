import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cacheKey, clearCache, readCache, writeCache } from '../src/cache';
import { load } from '../src/load';
import { failingFetch, fakeSheets } from './helpers';

const ID = 'sheet-id';
const PAGE = `
    <h1 gdoc="title">Fallback title</h1>
    <a gdoc="cta" gdoc-href="cta_url" href="/fallback">Fallback link</a>
    <ul id="list">
        <li gdoc-fallback>Loading…</li>
        <li gdoc-each="products" hidden><span gdoc="name"></span></li>
    </ul>
`;
const SHEETS = {
    '': '"title","cta","cta_url"\n"Hello, world","Shop","https://shop.example.com"\n',
    products: '"name"\n"Tea"\n"Cake"\n',
};
const $ = (s: string) => document.querySelector(s)!;
const names = () =>
    Array.from(document.querySelectorAll('li[data-gdoc-item]')).map(
        (li) => li.textContent
    );

beforeEach(() => {
    document.body.innerHTML = PAGE;
    localStorage.clear();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
});

describe('load', () => {
    it('fetches the default tab and each gdoc-each tab, and binds them', async () => {
        const fetch = fakeSheets(SHEETS);
        const result = await load({ sheet: ID, fetch });
        expect(fetch).toHaveBeenCalledTimes(2);
        expect($('h1').textContent).toBe('Hello, world');
        expect($('a').getAttribute('href')).toBe('https://shop.example.com');
        expect(names()).toEqual(['Tea', 'Cake']);
        expect(document.querySelector('[gdoc-fallback]')).toBeNull();
        expect(result.errors).toEqual([]);
        expect(result.rows).toEqual([
            {
                title: 'Hello, world',
                cta: 'Shop',
                cta_url: 'https://shop.example.com',
            },
        ]);
        expect(result.tabs.products).toHaveLength(2);
    });

    it('uses options.tab for page bindings', async () => {
        const fetch = fakeSheets({ ...SHEETS, home: '"title"\n"From home"' });
        await load({ sheet: ID, tab: 'home', fetch });
        expect($('h1').textContent).toBe('From home');
    });

    it('accepts a full Sheets URL', async () => {
        const fetch = fakeSheets(SHEETS);
        await load({
            sheet: `https://docs.google.com/spreadsheets/d/${ID}/edit#gid=0`,
            fetch,
        });
        expect(String(fetch.mock.calls[0]?.[0])).toContain(`/d/${ID}/gviz`);
    });

    it('sets aria-busy on bound regions while loading, then removes it', async () => {
        const fetch = fakeSheets(SHEETS);
        const pending = load({ sheet: ID, fetch });
        expect($('h1').getAttribute('aria-busy')).toBe('true');
        expect($('#list').getAttribute('aria-busy')).toBe('true');
        // The fallback content is still there while loading: no layout shift.
        expect($('h1').textContent).toBe('Fallback title');
        await pending;
        expect($('h1').hasAttribute('aria-busy')).toBe(false);
        expect($('#list').hasAttribute('aria-busy')).toBe(false);
    });

    it('keeps the original HTML when the sheet is unreachable', async () => {
        const errors: unknown[] = [];
        document.addEventListener('gdoc:error', (e) => errors.push(e), {
            once: true,
        });
        const result = await load({ sheet: ID, fetch: failingFetch() });
        expect($('h1').textContent).toBe('Fallback title');
        expect($('a').getAttribute('href')).toBe('/fallback');
        expect($('[gdoc-fallback]').textContent).toBe('Loading…');
        expect($('h1').hasAttribute('aria-busy')).toBe(false);
        expect(result.errors).toHaveLength(2);
        expect(result.errors[0]?.reason).toBe('network');
        expect(errors).toHaveLength(1);
    });

    it('keeps the original HTML when the sheet is not public', async () => {
        const fetch = fakeSheets(
            { '': '<!DOCTYPE html><title>Sign in</title>' },
            { contentType: 'text/html' }
        );
        const result = await load({ sheet: ID, fetch });
        expect($('h1').textContent).toBe('Fallback title');
        expect(result.errors[0]?.reason).toBe('not-public');
    });

    it('fires gdoc:render and gdoc:load events', async () => {
        const renders: string[] = [];
        const onRender = (e: Event) =>
            renders.push((e as CustomEvent).detail.tab);
        const onLoad = vi.fn();
        document.addEventListener('gdoc:render', onRender);
        document.addEventListener('gdoc:load', onLoad, { once: true });
        await load({ sheet: ID, fetch: fakeSheets(SHEETS) });
        document.removeEventListener('gdoc:render', onRender);
        expect(renders.sort()).toEqual(['', 'products']);
        expect(onLoad).toHaveBeenCalledTimes(1);
    });

    it('fetches just the default tab when the page has no bindings', async () => {
        document.body.innerHTML = '';
        const fetch = fakeSheets(SHEETS);
        const result = await load({ sheet: ID, fetch });
        expect(fetch).toHaveBeenCalledTimes(1);
        expect(result.rows).toHaveLength(1);
    });

    it('treats an empty gdoc-each as the default tab', async () => {
        document.body.innerHTML =
            '<ul><li gdoc-each="" gdoc="title" hidden></li></ul>';
        const fetch = fakeSheets(SHEETS);
        await load({ sheet: ID, fetch });
        expect(fetch).toHaveBeenCalledTimes(1);
        expect(names()).toEqual(['Hello, world']);
    });

    it('binds within options.root only', async () => {
        document.body.innerHTML =
            '<div id="a"><b gdoc="title">A</b></div><div id="b"><b gdoc="title">B</b></div>';
        await load({ sheet: ID, root: $('#a'), fetch: fakeSheets(SHEETS) });
        expect($('#a b').textContent).toBe('Hello, world');
        expect($('#b b').textContent).toBe('B');
    });

    it('warns once per missing column, and can be silenced', async () => {
        document.body.innerHTML = '<b gdoc="nope"></b><i gdoc="nope"></i>';
        await load({ sheet: ID, fetch: fakeSheets(SHEETS), cache: false });
        expect(console.warn).toHaveBeenCalledTimes(1);
        vi.mocked(console.warn).mockClear();
        await load({
            sheet: ID,
            fetch: fakeSheets(SHEETS),
            cache: false,
            warnings: false,
        });
        expect(console.warn).not.toHaveBeenCalled();
    });

    describe('stale-while-revalidate cache', () => {
        it('saves fresh rows to localStorage', async () => {
            await load({ sheet: ID, fetch: fakeSheets(SHEETS) });
            expect(readCache(cacheKey(ID, ''), Infinity)).toHaveLength(1);
            expect(readCache(cacheKey(ID, 'products'), Infinity)).toHaveLength(
                2
            );
        });

        it('renders the cached copy at once, without aria-busy, then the fresh one', async () => {
            writeCache(cacheKey(ID, ''), [
                { title: 'Cached title', cta: 'c', cta_url: '/c' },
            ]);
            writeCache(cacheKey(ID, 'products'), [{ name: 'Old' }]);
            const fetch = fakeSheets(SHEETS);
            const pending = load({ sheet: ID, fetch });
            expect($('h1').textContent).toBe('Cached title');
            expect(names()).toEqual(['Old']);
            expect($('h1').hasAttribute('aria-busy')).toBe(false);
            await pending;
            expect($('h1').textContent).toBe('Hello, world');
            expect(names()).toEqual(['Tea', 'Cake']);
        });

        it('keeps the cached copy when the network fails', async () => {
            writeCache(cacheKey(ID, ''), [{ title: 'Cached title' }]);
            await load({ sheet: ID, fetch: failingFetch() });
            expect($('h1').textContent).toBe('Cached title');
        });

        it('does not re-render when the fresh copy matches the cache', async () => {
            await load({ sheet: ID, fetch: fakeSheets(SHEETS) });
            document.body.innerHTML = PAGE;
            const sources: string[] = [];
            const onRender = (e: Event) =>
                sources.push((e as CustomEvent).detail.source);
            document.addEventListener('gdoc:render', onRender);
            await load({ sheet: ID, fetch: fakeSheets(SHEETS) });
            document.removeEventListener('gdoc:render', onRender);
            expect(sources).toEqual(['cache', 'cache']);
        });

        it('ignores a cached copy older than maxAge', async () => {
            vi.useFakeTimers({ toFake: ['Date'] });
            vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
            writeCache(cacheKey(ID, ''), [{ title: 'Ancient' }]);
            vi.setSystemTime(new Date('2026-01-03T00:00:00Z'));
            const pending = load({
                sheet: ID,
                fetch: failingFetch(),
                maxAge: 60 * 60 * 24,
            });
            expect($('h1').textContent).toBe('Fallback title');
            await pending;
            expect($('h1').textContent).toBe('Fallback title');
        });

        it('can be turned off', async () => {
            await load({ sheet: ID, fetch: fakeSheets(SHEETS), cache: false });
            expect(localStorage.length).toBe(0);
        });

        it('survives localStorage throwing', async () => {
            const spy = vi
                .spyOn(Storage.prototype, 'getItem')
                .mockImplementation(() => {
                    throw new Error('SecurityError');
                });
            vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
                throw new Error('QuotaExceededError');
            });
            await load({ sheet: ID, fetch: fakeSheets(SHEETS) });
            expect($('h1').textContent).toBe('Hello, world');
            spy.mockRestore();
        });

        it('ignores corrupt cache entries', async () => {
            localStorage.setItem(cacheKey(ID, ''), '{not json');
            expect(readCache(cacheKey(ID, ''), Infinity)).toBeNull();
            localStorage.setItem(cacheKey(ID, ''), '{"t":1}');
            expect(readCache(cacheKey(ID, ''), Infinity)).toBeNull();
        });

        it('clearCache removes one sheet or all', () => {
            writeCache(cacheKey('a', ''), []);
            writeCache(cacheKey('b', ''), []);
            localStorage.setItem('unrelated', '1');
            clearCache('a');
            expect(localStorage.getItem(cacheKey('a', ''))).toBeNull();
            expect(localStorage.getItem(cacheKey('b', ''))).not.toBeNull();
            clearCache();
            expect(localStorage.getItem(cacheKey('b', ''))).toBeNull();
            expect(localStorage.getItem('unrelated')).toBe('1');
        });
    });

    describe('announce (polite live region)', () => {
        it('is off by default', async () => {
            await load({ sheet: ID, fetch: fakeSheets(SHEETS) });
            expect(document.querySelector('[data-gdoc-live]')).toBeNull();
        });

        it('adds one visually hidden status region and announces updates', async () => {
            vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
            const pending = load({
                sheet: ID,
                fetch: fakeSheets(SHEETS),
                announce: 'Content updated.',
            });
            const region = $('[data-gdoc-live]');
            expect(region.getAttribute('role')).toBe('status');
            expect(region.getAttribute('aria-live')).toBe('polite');
            // It exists, empty, before the content changes.
            expect(region.textContent).toBe('');
            await pending;
            await vi.advanceTimersByTimeAsync(150);
            expect(region.textContent).toBe('Content updated.');
            expect(document.querySelectorAll('[data-gdoc-live]')).toHaveLength(
                1
            );
        });
    });
});
