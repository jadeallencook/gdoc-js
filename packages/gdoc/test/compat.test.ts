import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { gDoc, setV1Attribute, v1Columns } from '../src/compat';
import { fakeSheets } from './helpers';

// The real v1 demo sheet's layout (1cfW7dwJkwJq7rqTsftNy3wjCJR3-yDylc5MRmsc0Yw8).
const V1_SHEET = {
    '':
        '"title","header","header:style","subtitle","dl-link","dl-link:href","links:style"\n' +
        '"gDoc.js - Google Spreadsheet CMS","Welcome,","font-weight: 100;","Thanks for using gDoc.js!","Download V1.0.1 Here!","https://github.com/jadeallencook/gDoc.js","display: block;"',
};
const $ = (s: string) => document.querySelector(s)!;

beforeEach(() => {
    localStorage.clear();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe('v1 compat', () => {
    it('runs a v1 page unchanged: gDoc(id, sheet) with gDoc="key" attributes', async () => {
        // Markup from the v1 README / gh-pages demo.
        document.body.innerHTML = `
            <h2 gDoc="header">loading...</h2>
            <h3 gDoc="subtitle">loading...</h3>
            <a gDoc="dl-link" href="#">loading...</a>`;
        const fetch = fakeSheets(V1_SHEET);
        await gDoc('1cfW7dwJkwJq7rqTsftNy3wjCJR3-yDylc5MRmsc0Yw8', 'layout', {
            fetch,
        });
        expect(String(fetch.mock.calls[0]?.[0])).toContain('&sheet=layout');
        expect($('h2').textContent).toBe('Welcome,');
        expect($('h2').getAttribute('style')).toBe('font-weight: 100;');
        expect($('h3').textContent).toBe('Thanks for using gDoc.js!');
        expect($('a').textContent).toBe('Download V1.0.1 Here!');
        expect($('a').getAttribute('href')).toBe(
            'https://github.com/jadeallencook/gDoc.js'
        );
    });

    it('binds every matching element, not only the first', () => {
        document.body.innerHTML = '<b gdoc="x"></b><i gdoc="x"></i>';
        const els = Array.from(document.querySelectorAll('[gdoc]'));
        v1Columns(els, { x: 'v', 'x:title': 'tip' });
        expect($('b').getAttribute('title')).toBe('tip');
        expect($('i').getAttribute('title')).toBe('tip');
    });

    it('ignores key:attr columns whose element is absent', () => {
        document.body.innerHTML = '<b gdoc="x"></b>';
        expect(() =>
            v1Columns([$('b')], { 'links:style': 'display: block;' })
        ).not.toThrow();
        expect($('b').hasAttribute('style')).toBe(false);
    });

    it('logs a migration hint for block and form mode', () => {
        expect(
            gDoc({ public: 'id', sheet: 'blog', html: () => '' })
        ).toBeUndefined();
        expect(gDoc({ connect: true, id: 'form' })).toBeUndefined();
        expect(console.error).toHaveBeenCalledTimes(2);
        expect(vi.mocked(console.error).mock.calls[0]?.[0]).toContain(
            'gdoc-each'
        );
    });

    describe('setV1Attribute safety', () => {
        let el: Element;
        beforeEach(() => {
            document.body.innerHTML = '<a href="/safe"></a>';
            el = $('a');
        });

        it.each([
            'onclick',
            'ONMOUSEOVER',
            'onerror',
            'srcdoc',
            'srcset',
            'gdoc',
            'gdoc-href',
            'bad name',
            '1x',
            '',
            'http-equiv',
            'attributeName',
            'is',
            'rel',
            'xmlns:xlink',
        ])('refuses %j', (name) => {
            expect(setV1Attribute(el, name, 'alert(1)')).toBe(false);
            expect(el.getAttributeNames()).toEqual(['href']);
        });

        it('refuses unsafe URLs in URL attributes', () => {
            expect(setV1Attribute(el, 'href', 'javascript:alert(1)')).toBe(
                false
            );
            expect(setV1Attribute(el, 'formaction', 'javascript:x')).toBe(
                false
            );
            expect(setV1Attribute(el, 'xlink:href', 'javascript:x')).toBe(
                false
            );
            expect(el.getAttribute('href')).toBe('/safe');
        });

        it.each([
            ['<script></script>', 'script', 'src'],
            ['<script></script>', 'script', 'type'],
            ['<style></style>', 'style', 'media'],
            ['<base>', 'base', 'href'],
            ['<link rel="stylesheet">', 'link', 'href'],
            ['<meta http-equiv="refresh">', 'meta', 'content'],
            ['<svg><animate></animate></svg>', 'animate', 'to'],
        ])('refuses any attribute on %s', (markup, selector, attr) => {
            document.body.innerHTML = markup;
            const target = $(selector);
            expect(setV1Attribute(target, attr, 'https://x.example/a')).toBe(
                false
            );
            expect(target.hasAttribute(attr)).toBe(false);
        });

        it('allows safe URLs, style, and ordinary attributes', () => {
            expect(setV1Attribute(el, 'href', 'https://ok.example')).toBe(true);
            expect(setV1Attribute(el, 'style', 'color: red')).toBe(true);
            expect(setV1Attribute(el, 'title', 'Tip')).toBe(true);
            expect(setV1Attribute(el, 'aria-label', 'Label')).toBe(true);
            expect(el.getAttribute('href')).toBe('https://ok.example');
            expect(el.getAttribute('style')).toBe('color: red');
        });
    });
});
