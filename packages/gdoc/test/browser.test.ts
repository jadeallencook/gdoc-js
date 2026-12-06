import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeSheets } from './helpers';

// The drop-in build reads document.currentScript when it first runs, so
// each test fakes it and imports a fresh copy of the module.
async function boot(scriptAttrs: Record<string, string>, body: string) {
    vi.resetModules();
    document.body.innerHTML = body;
    const script = document.createElement('script');
    for (const [name, value] of Object.entries(scriptAttrs))
        script.setAttribute(name, value);
    Object.defineProperty(document, 'currentScript', {
        value: script,
        configurable: true,
    });
    delete window.gDoc;
    return import('../src/browser');
}

afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
    Object.defineProperty(document, 'currentScript', {
        value: null,
        configurable: true,
    });
});

describe('drop-in script build', () => {
    it('auto-initialises from <script data-sheet>, with v1 columns on', async () => {
        vi.stubGlobal(
            'fetch',
            fakeSheets({ '': '"title","title:title"\n"Hello","Tip"' })
        );
        const mod = await boot(
            { 'data-sheet': 'abc' },
            '<h1 gdoc="title">Fallback</h1>'
        );
        const result = await mod.ready;
        expect(result?.errors).toEqual([]);
        expect(document.querySelector('h1')?.textContent).toBe('Hello');
        expect(document.querySelector('h1')?.getAttribute('title')).toBe('Tip');
        expect(typeof window.gDoc).toBe('function');
    });

    it('can turn v1 columns off with data-compat="false"', async () => {
        vi.stubGlobal(
            'fetch',
            fakeSheets({ '': '"title","title:title"\n"Hello","Tip"' })
        );
        const mod = await boot(
            { 'data-sheet': 'abc', 'data-compat': 'false' },
            '<h1 gdoc="title">Fallback</h1>'
        );
        await mod.ready;
        expect(document.querySelector('h1')?.hasAttribute('title')).toBe(false);
    });

    it('does nothing without data-sheet', async () => {
        const fetch = fakeSheets({});
        vi.stubGlobal('fetch', fetch);
        const mod = await boot({}, '<h1 gdoc="title">Fallback</h1>');
        await expect(mod.ready).resolves.toBeNull();
        expect(fetch).not.toHaveBeenCalled();
        expect(typeof mod.load).toBe('function');
    });
});
