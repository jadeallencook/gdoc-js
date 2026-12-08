import { beforeEach, describe, expect, it, vi } from 'vitest';
import { bindAll, bindElement, findBindings, renderEach } from '../src/bind';

const html = (markup: string) => {
    document.body.innerHTML = markup;
    return document.body;
};
const $ = (selector: string) => document.querySelector(selector)!;

beforeEach(() => {
    document.body.innerHTML = '';
});

describe('bindElement', () => {
    it('sets text with textContent, never as HTML', () => {
        html('<h1 gdoc="title">Fallback</h1>');
        bindElement($('h1'), { title: '<img src=x onerror=alert(1)>' });
        expect($('h1').textContent).toBe('<img src=x onerror=alert(1)>');
        expect($('h1').querySelector('img')).toBeNull();
    });

    it('keeps the fallback when the column is missing, and warns', () => {
        html('<h1 gdoc="title">Fallback</h1>');
        const warn = vi.fn();
        bindElement($('h1'), { other: 'x' }, warn);
        expect($('h1').textContent).toBe('Fallback');
        expect(warn).toHaveBeenCalledWith(expect.stringContaining('"title"'));
    });

    it('does not treat Object.prototype names as columns', () => {
        html('<p gdoc="constructor">Fallback</p>');
        bindElement($('p'), JSON.parse('{"a":"1"}'));
        expect($('p').textContent).toBe('Fallback');
    });

    it('applies an empty cell as empty text', () => {
        html('<p gdoc="note">Fallback</p>');
        bindElement($('p'), { note: '' });
        expect($('p').textContent).toBe('');
    });

    it('sets the content attribute of <meta>', () => {
        html('<meta name="description" gdoc="desc" content="old">');
        bindElement($('meta'), { desc: 'New description' });
        expect($('meta').getAttribute('content')).toBe('New description');
    });

    it('sets safe href, src and alt', () => {
        html(
            '<a gdoc="cta" gdoc-href="cta_url" href="/fallback">Go</a>' +
                '<img gdoc-src="hero" gdoc-alt="hero_alt" src="old.png" alt="old">'
        );
        const row = {
            cta: 'Buy now',
            cta_url: 'https://shop.example.com',
            hero: '/img/hero.jpg',
            hero_alt: 'A sunny beach',
        };
        bindElement($('a'), row);
        bindElement($('img'), row);
        expect($('a').textContent).toBe('Buy now');
        expect($('a').getAttribute('href')).toBe('https://shop.example.com');
        expect($('img').getAttribute('src')).toBe('/img/hero.jpg');
        expect($('img').getAttribute('alt')).toBe('A sunny beach');
    });

    it('refuses javascript: and data: URLs and keeps the old value', () => {
        html(
            '<a gdoc-href="u" href="/safe">x</a><img gdoc-src="s" src="ok.png">'
        );
        const warn = vi.fn();
        bindElement($('a'), { u: 'javascript:alert(1)' }, warn);
        bindElement(
            $('img'),
            { s: 'data:image/svg+xml,<svg onload=alert(1)>' },
            warn
        );
        expect($('a').getAttribute('href')).toBe('/safe');
        expect($('img').getAttribute('src')).toBe('ok.png');
        expect(warn).toHaveBeenCalledTimes(2);
    });

    it('allows a raster data:image src', () => {
        html('<img gdoc-src="s">');
        bindElement($('img'), { s: 'data:image/png;base64,AAAA' });
        expect($('img').getAttribute('src')).toBe('data:image/png;base64,AAAA');
    });

    it('allows an empty alt (decorative image)', () => {
        html('<img gdoc-alt="a" alt="old">');
        bindElement($('img'), { a: '' });
        expect($('img').getAttribute('alt')).toBe('');
    });
});

describe('findBindings', () => {
    it('finds page bindings but not those inside templates or clones', () => {
        html(`
            <h1 gdoc="title"></h1>
            <a gdoc-href="u"></a>
            <ul><li gdoc-each="products" hidden><span gdoc="name"></span></li></ul>
            <template gdoc-each="posts"><p gdoc="body"></p></template>
            <div data-gdoc-item><span gdoc="name"></span></div>
        `);
        const { elements, templates } = findBindings(document);
        expect(elements.map((e) => e.tagName)).toEqual(['H1', 'A']);
        expect(templates.map((t) => t.getAttribute('gdoc-each'))).toEqual([
            'products',
            'posts',
        ]);
    });

    it('matches the v1 gDoc attribute spelling (HTML attributes ignore case)', () => {
        html('<h1 gDoc="title"></h1>');
        expect(findBindings(document).elements).toHaveLength(1);
    });
});

describe('bindAll', () => {
    it('binds every element and runs extensions', () => {
        html('<b gdoc="x"></b><i gdoc="x"></i>');
        const extension = vi.fn();
        const els = Array.from(document.querySelectorAll('[gdoc]'));
        bindAll(els, { x: 'hi' }, { extensions: [extension] });
        expect($('b').textContent).toBe('hi');
        expect($('i').textContent).toBe('hi');
        expect(extension).toHaveBeenCalledWith(els, { x: 'hi' });
    });
});

describe('elements a value must never reach', () => {
    it.each([
        ['<script gdoc="x"></script>', 'script'],
        ['<style gdoc="x"></style>', 'style'],
        [
            '<meta http-equiv="refresh" gdoc="x" content="600">',
            'meta[http-equiv]',
        ],
    ])('refuses text in %s and warns', (markup, selector) => {
        html(markup);
        const warn = vi.fn();
        const before = $(selector).outerHTML;
        bindElement($(selector), { x: 'alert(1)' }, warn);
        expect($(selector).outerHTML).toBe(before);
        expect(warn).toHaveBeenCalledWith(expect.stringContaining('refused'));
    });

    it.each([
        ['<script gdoc-src="u"></script>', 'script', 'src'],
        ['<base gdoc-href="u">', 'base', 'href'],
        ['<link rel="stylesheet" gdoc-href="u">', 'link', 'href'],
        ['<link rel="preload stylesheet" gdoc-href="u">', 'link', 'href'],
        ['<link rel="import" gdoc-href="u">', 'link', 'href'],
    ])('refuses a URL on %s, even an https one', (markup, selector, attr) => {
        html(markup);
        const warn = vi.fn();
        bindElement($(selector), { u: 'https://cdn.example/x' }, warn);
        expect($(selector).hasAttribute(attr)).toBe(false);
        expect(warn).toHaveBeenCalledWith(expect.stringContaining('refused'));
    });

    it('still sets the href of an icon <link> and text of an ordinary <meta>', () => {
        html(
            '<link rel="icon" gdoc-href="u" href="/old.png">' +
                '<meta name="description" gdoc="d" content="old">'
        );
        const row = { u: '/new.png', d: 'New' };
        bindElement($('link'), row);
        bindElement($('meta'), row);
        expect($('link').getAttribute('href')).toBe('/new.png');
        expect($('meta').getAttribute('content')).toBe('New');
    });

    it('never fills a <script> inside a gdoc-each template', () => {
        html(
            '<ul><template gdoc-each="t"><li><span gdoc="x"></span>' +
                '<script gdoc="x"></script></li></template></ul>'
        );
        renderEach($('template'), [{ x: 'window.__pwned = 1' }]);
        const script = document.querySelector('li script')!;
        expect(script.textContent).toBe('');
        expect($('li span').textContent).toBe('window.__pwned = 1');
    });
});

describe('renderEach', () => {
    const rows = [
        { name: 'Tea', price: '$3', url: '/tea' },
        { name: 'Cake', price: '$5', url: 'javascript:alert(1)' },
    ];

    it('clones a hidden element template once per row', () => {
        html(
            '<ul><li gdoc-each="products" hidden><a gdoc="name" gdoc-href="url" href="#"></a> <span gdoc="price"></span></li></ul>'
        );
        const template = $('[gdoc-each]');
        renderEach(template, rows);
        const items = Array.from(
            document.querySelectorAll('li[data-gdoc-item]')
        );
        expect(items).toHaveLength(2);
        expect(items.map((li) => li.textContent)).toEqual([
            'Tea $3',
            'Cake $5',
        ]);
        expect(items[0]?.hasAttribute('hidden')).toBe(false);
        expect(items[0]?.hasAttribute('gdoc-each')).toBe(false);
        expect(items[0]?.querySelector('a')?.getAttribute('href')).toBe('/tea');
        // The unsafe URL was refused; the template's href stays.
        expect(items[1]?.querySelector('a')?.getAttribute('href')).toBe('#');
        // Clones come before the template, which stays hidden and last.
        expect(template.hasAttribute('hidden')).toBe(true);
        expect($('ul').lastElementChild).toBe(template);
    });

    it('hides a visible element template once rows render', () => {
        html(
            '<ul><li gdoc-each="p"><span gdoc="name">Loading…</span></li></ul>'
        );
        renderEach($('[gdoc-each]'), rows);
        expect($('[gdoc-each]').hasAttribute('hidden')).toBe(true);
    });

    it('clones <template> content, including several top-level nodes', () => {
        html(
            '<dl><template gdoc-each="p"><dt gdoc="name"></dt><dd gdoc="price"></dd></template></dl>'
        );
        renderEach($('template'), rows);
        expect(
            Array.from(document.querySelectorAll('dl > [data-gdoc-item]')).map(
                (el) => `${el.tagName}:${el.textContent}`
            )
        ).toEqual(['DT:Tea', 'DD:$3', 'DT:Cake', 'DD:$5']);
    });

    it('binds a gdoc attribute on the template root itself', () => {
        html('<ul><li gdoc-each="p" gdoc="name" hidden></li></ul>');
        renderEach($('[gdoc-each]'), rows);
        expect(
            Array.from(document.querySelectorAll('li[data-gdoc-item]')).map(
                (li) => li.textContent
            )
        ).toEqual(['Tea', 'Cake']);
    });

    it('replaces earlier clones when rendered again', () => {
        html('<ul><li gdoc-each="p" gdoc="name" hidden></li></ul>');
        const template = $('[gdoc-each]');
        renderEach(template, rows);
        renderEach(template, [{ name: 'Pie', price: '', url: '' }]);
        expect(document.querySelectorAll('li[data-gdoc-item]')).toHaveLength(1);
        expect($('li[data-gdoc-item]').textContent).toBe('Pie');
    });

    it('removes gdoc-fallback siblings when rows render', () => {
        html(
            '<ul><li gdoc-fallback>Loading products…</li><li gdoc-each="p" gdoc="name" hidden></li></ul>'
        );
        renderEach($('[gdoc-each]'), rows);
        expect(document.querySelector('[gdoc-fallback]')).toBeNull();
    });

    it('honours gdoc-limit', () => {
        html(
            '<ul><li gdoc-each="p" gdoc-limit="1" gdoc="name" hidden></li></ul>'
        );
        renderEach($('[gdoc-each]'), rows);
        expect(document.querySelectorAll('li[data-gdoc-item]')).toHaveLength(1);
        expect($('li[data-gdoc-item]').hasAttribute('gdoc-limit')).toBe(false);
    });

    it('renders nothing for no rows', () => {
        html('<ul><li gdoc-each="p" gdoc="name" hidden></li></ul>');
        expect(renderEach($('[gdoc-each]'), [])).toEqual([]);
        expect(document.querySelectorAll('li')).toHaveLength(1);
    });
});
