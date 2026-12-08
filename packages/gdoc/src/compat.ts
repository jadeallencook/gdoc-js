import type { Row } from './csv';
import { ATTR, type BindExtension } from './bind';
import { load, type LoadOptions, type LoadResult } from './load';
import { refusesText, refusesUrl, safeUrl, type UrlKind } from './url';

/**
 * v1 compatibility layer (gDoc.js 1.x, the Tabletop.js era, 2016).
 *
 * What v1 had, and what this layer does with it:
 *
 * 1. `<h1 gDoc="title">`: nothing to do. HTML attribute names are
 *    case-insensitive, so v2's `gdoc` binding already matches `gDoc`.
 * 2. `key:attr` columns. A column named `my-link:href` set the `href` of
 *    `[gDoc="my-link"]`; `header:style` set its `style`. `v1Columns` does
 *    the same, with safety rules v1 didn't have (below).
 * 3. `gDoc(sheetId, sheetName)`: the v1 "layout mode" call. `gDoc` here
 *    runs v2's `load()` with `v1Columns`.
 * 4. `gDoc({ public, sheet, gDoc, columns, loop, html })` "block mode" and
 *    `gDoc({ connect: true, ... })` form mode are not supported: block mode
 *    built HTML strings from sheet data (an XSS risk) and form mode relied on
 *    Yahoo's YQL, which is gone. They log an error that points to the v2
 *    replacement (`gdoc-each`).
 *
 * Differences from v1, on purpose: values are set as text, never HTML;
 * every matching element is bound, not only the first; headers must match
 * exactly (Tabletop lowercased them).
 */

const URL_ATTRS: Record<string, UrlKind> = {
    href: 'href',
    'xlink:href': 'href',
    action: 'href',
    formaction: 'href',
    cite: 'href',
    ping: 'href',
    src: 'src',
    poster: 'src',
    data: 'src',
    background: 'src',
};
const VALID_NAME = /^[a-z][a-z0-9_.:-]*$/;
// Event handlers, attributes that take HTML or a URL list, and attributes
// that change what an element does (`http-equiv` turns a <meta> into a
// redirect, `attributename` points an SVG animation at `href`, `is`
// upgrades to a custom element, `rel` can turn a <link> into a stylesheet).
const BLOCKED =
    /^(on|srcdoc$|srcset$|imagesrcset$|gdoc|http-equiv$|attributename$|is$|rel$|xmlns)/;
// SVG animation elements can rewrite any attribute, `href` included.
const ANIMATION = new Set([
    'animate',
    'set',
    'animatemotion',
    'animatetransform',
]);

const lowerName = (el: Element) => el.localName.toLowerCase();

/**
 * Sets an attribute from a v1 `key:attr` column, if it's allowed.
 * Returns false (and leaves the element alone) when it isn't.
 *
 * Refused: `on*` handlers, `srcdoc`, `srcset`, `gdoc*`, `http-equiv`,
 * `attributename`, `is`, `rel`, `xmlns*`, invalid names, unsafe URLs in URL
 * attributes, and any attribute on `<script>`, `<style>`, `<base>`, `<meta
 * http-equiv>`, stylesheet `<link>` or SVG animation elements. `style` is
 * allowed, as in v1 (it can restyle the page, but not run script); turn the
 * compat layer off with `data-compat="false"` if sheet editors shouldn't.
 */
export function setV1Attribute(
    el: Element,
    name: string,
    value: string
): boolean {
    const attr = name.trim().toLowerCase();
    if (!VALID_NAME.test(attr) || BLOCKED.test(attr)) return false;
    if (refusesText(el) || refusesUrl(el) || ANIMATION.has(lowerName(el)))
        return false;
    const kind = URL_ATTRS[attr];
    if (kind) {
        const url = safeUrl(value, kind);
        if (url === null) return false;
        el.setAttribute(attr, url);
        return true;
    }
    el.setAttribute(attr, value);
    return true;
}

/** The `key:attr` column binding, as a v2 bind extension. */
export const v1Columns: BindExtension = (elements: Element[], row: Row) => {
    for (const column of Object.keys(row)) {
        const colon = column.indexOf(':');
        if (colon <= 0) continue;
        const key = column.slice(0, colon);
        const attr = column.slice(colon + 1);
        for (const el of elements) {
            if (el.getAttribute(ATTR.text) !== key) continue;
            if (!setV1Attribute(el, attr, row[column] ?? ''))
                console.warn(`gdoc: refused v1 column "${column}"`);
        }
    }
};

/**
 * The v1 entry point. `gDoc(sheetId, sheetName)` loads the sheet and binds
 * it, like v1's layout mode. Returns the v2 `load()` promise.
 */
export function gDoc(
    sheet: unknown,
    tab?: string,
    options: Partial<LoadOptions> = {}
): Promise<LoadResult> | undefined {
    if (typeof sheet !== 'string') {
        console.error(
            'gdoc: v1 block mode and form mode (gDoc({...})) were removed in v2. ' +
                'Use <template gdoc-each="tab"> for repeated content. ' +
                'See https://github.com/jadeallencook/gdoc-js'
        );
        return undefined;
    }
    return load({
        ...options,
        sheet,
        tab,
        extensions: [v1Columns, ...(options.extensions ?? [])],
    });
}
