import { describe, expect, it, vi } from 'vitest';
import { GdocError } from 'gdoc';

import { FALLBACK_HOMEPAGE, loadHomepage, toHomepage } from './homepage';

describe('toHomepage', () => {
    it('uses the sheet text', () => {
        const content = toHomepage(
            [{ headline: ' Hi ', intro: 'Line one\nLine two' }],
            [
                { title: 'A', description: 'a' },
                { title: '', description: 'ignored' },
            ]
        );
        expect(content).toEqual({
            headline: 'Hi',
            intro: 'Line one\nLine two',
            features: [{ title: 'A', description: 'a' }],
        });
    });

    it('keeps the fallback for empty cells and tabs', () => {
        expect(toHomepage([{ headline: '', intro: '' }], [])).toEqual(
            FALLBACK_HOMEPAGE
        );
        expect(toHomepage([], [])).toEqual(FALLBACK_HOMEPAGE);
    });
});

describe('loadHomepage', () => {
    it('reads both tabs', async () => {
        const fetcher = vi.fn(async (_sheet: string, o: { tab?: string }) =>
            o.tab === 'homepage'
                ? [{ headline: 'From sheet', intro: 'Intro' }]
                : [{ title: 'T', description: 'D' }]
        );
        const content = await loadHomepage(fetcher, vi.fn());
        expect(content.headline).toBe('From sheet');
        expect(content.features).toEqual([{ title: 'T', description: 'D' }]);
    });

    it('warns and falls back when the fetch fails', async () => {
        const warn = vi.fn();
        const fetcher = vi.fn(async () => {
            throw new GdocError('not-public', 'not shared');
        });
        expect(await loadHomepage(fetcher, warn)).toEqual(FALLBACK_HOMEPAGE);
        expect(warn).toHaveBeenCalledOnce();
        expect(warn.mock.calls[0]?.[0]).toContain('not shared');
    });
});
