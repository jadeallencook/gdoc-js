/**
 * Opt-in smoke test against a real, public Google Sheet: the v1 demo sheet
 * that the original gh-pages demo used. Skipped unless GDOC_SMOKE=1:
 *
 *   pnpm test:smoke
 *
 * Override the sheet with GDOC_SMOKE_SHEET=<id> (and GDOC_SMOKE_TAB).
 */
import { describe, expect, it } from 'vitest';
import { fetchSheet } from '../src/sheet';
import { load } from '../src/load';
import { v1Columns } from '../src/compat';

const enabled = process.env.GDOC_SMOKE === '1';
const SHEET =
    process.env.GDOC_SMOKE_SHEET ??
    '1cfW7dwJkwJq7rqTsftNy3wjCJR3-yDylc5MRmsc0Yw8';
const TAB = process.env.GDOC_SMOKE_TAB ?? 'layout';
const custom = Boolean(process.env.GDOC_SMOKE_SHEET);

describe.skipIf(!enabled)('smoke: real Google Sheet', () => {
    it('fetches and parses the published sheet', async () => {
        const rows = await fetchSheet(SHEET, { tab: TAB, timeout: 20000 });
        expect(rows.length).toBeGreaterThan(0);
        expect(Object.keys(rows[0]!).length).toBeGreaterThan(0);
        for (const key of Object.keys(rows[0]!)) {
            expect(key).not.toMatch(/^"|"$|\r/);
        }
        if (!custom) {
            expect(rows[0]).toMatchObject({
                title: 'gDoc.js - Google Spreadsheet CMS',
                header: 'Welcome,',
                'dl-link:href': 'https://github.com/jadeallencook/gDoc.js',
            });
        }
    }, 30000);

    it.skipIf(custom)(
        'binds the demo sheet into a page',
        async () => {
            document.body.innerHTML =
                '<h1 gdoc="title">x</h1><h2 gdoc="header">x</h2><a gdoc="dl-link" href="#">x</a>';
            const result = await load({
                sheet: SHEET,
                tab: TAB,
                cache: false,
                timeout: 20000,
                extensions: [v1Columns],
            });
            expect(result.errors).toEqual([]);
            expect(document.querySelector('h1')?.textContent).toBe(
                'gDoc.js - Google Spreadsheet CMS'
            );
            expect(document.querySelector('a')?.getAttribute('href')).toBe(
                'https://github.com/jadeallencook/gDoc.js'
            );
        },
        30000
    );
});
