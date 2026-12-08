import type { Row } from './csv';
import { refusesText, refusesUrl, safeUrl } from './url';

/**
 * The attribute binder. It only ever writes sheet values with
 * `textContent` and `setAttribute`, never as HTML.
 *
 * - `gdoc="col"`      text content (the `content` attribute on `<meta>`)
 * - `gdoc-href="col"` the `href`, if it's a safe URL (see url.ts)
 * - `gdoc-src="col"`  the `src`, if it's a safe URL
 * - `gdoc-alt="col"`  the `alt` text
 * - `gdoc-each="tab"` a template, cloned once per row of that tab;
 *                     bindings inside it read from that row
 * - `gdoc-limit="n"`  on a `gdoc-each` template: at most n rows
 * - `gdoc-fallback`   on a sibling of a `gdoc-each` template: removed once
 *                     the rows render (for "Loading…" or static items)
 *
 * If a column is missing, or a URL is refused, the element is left as it
 * was, so the page's own HTML is the fallback. Bindings on elements where a
 * value would run as code (`<script>`, `<style>`, `<base>`, `<meta
 * http-equiv>`, stylesheet `<link>`) are refused the same way; see url.ts.
 */

export const ATTR = {
    text: 'gdoc',
    href: 'gdoc-href',
    src: 'gdoc-src',
    alt: 'gdoc-alt',
    each: 'gdoc-each',
    limit: 'gdoc-limit',
    fallback: 'gdoc-fallback',
    item: 'data-gdoc-item',
} as const;

const BOUND = `[${ATTR.text}],[${ATTR.href}],[${ATTR.src}],[${ATTR.alt}]`;

/**
 * Runs after the built-in bindings for each scope (the page, or one
 * `gdoc-each` clone) with the elements bound in that scope and its row.
 * The v1 compat layer uses this for `key:attr` columns.
 */
export type BindExtension = (elements: Element[], row: Row) => void;

export interface BindOptions {
    extensions?: BindExtension[];
    /** Called with a message when a column is missing or a URL is refused. */
    warn?: (message: string) => void;
}

const has = (row: Row, key: string) =>
    Object.prototype.hasOwnProperty.call(row, key);

/** Bindings on the page itself, outside any `gdoc-each` template or clone. */
export function findBindings(root: ParentNode): {
    elements: Element[];
    templates: Element[];
} {
    const scoped = `[${ATTR.each}],[${ATTR.item}]`;
    const elements = Array.from(root.querySelectorAll(BOUND)).filter(
        (el) => !el.closest(scoped)
    );
    const templates = Array.from(
        root.querySelectorAll(`[${ATTR.each}]`)
    ).filter(
        // Nested templates aren't supported: only the outermost one counts.
        (el) => !el.parentElement?.closest(scoped)
    );
    return { elements, templates };
}

/** Applies one row to one element's `gdoc*` attributes. */
export function bindElement(
    el: Element,
    row: Row,
    warn?: (message: string) => void
): void {
    const read = (attr: string): string | undefined => {
        const key = el.getAttribute(attr);
        if (key === null) return undefined;
        if (has(row, key)) return row[key];
        warn?.(`gdoc: no column named "${key}" (from ${attr}="${key}")`);
        return undefined;
    };

    const text = read(ATTR.text);
    if (text !== undefined && refusesText(el)) {
        warn?.(`gdoc: refused ${ATTR.text} on <${el.localName}>`);
    } else if (text !== undefined) {
        if (el.tagName === 'META') el.setAttribute('content', text);
        else if (el.textContent !== text) el.textContent = text;
    }

    for (const [attr, target] of [
        [ATTR.href, 'href'],
        [ATTR.src, 'src'],
    ] as const) {
        const value = read(attr);
        if (value === undefined) continue;
        if (refusesUrl(el)) {
            warn?.(`gdoc: refused ${attr} on <${el.localName}>`);
            continue;
        }
        const url = safeUrl(value, target);
        if (url === null) {
            if (value.trim() !== '')
                warn?.(`gdoc: refused unsafe ${target} "${value}"`);
            continue;
        }
        el.setAttribute(target, url);
    }

    const alt = read(ATTR.alt);
    if (alt !== undefined) el.setAttribute('alt', alt);
}

/** Binds a row to a set of elements, then runs the extensions. */
export function bindAll(
    elements: Element[],
    row: Row,
    options: BindOptions = {}
): void {
    for (const el of elements) bindElement(el, row, options.warn);
    for (const extension of options.extensions ?? []) extension(elements, row);
}

const rendered = new WeakMap<Element, Node[]>();

/**
 * Renders a `gdoc-each` template once per row, inserting the clones just
 * before it. Calling it again replaces the earlier clones. Returns the
 * top-level nodes it inserted.
 *
 * The template is either a `<template gdoc-each>` (its content is cloned)
 * or any element, ideally with `hidden` (the element itself is cloned, minus
 * `hidden`, `gdoc-each` and `gdoc-limit`, and the original stays hidden).
 */
export function renderEach(
    template: Element,
    rows: Row[],
    options: BindOptions = {}
): Node[] {
    const parent = template.parentNode;
    if (!parent) return [];

    for (const node of rendered.get(template) ?? [])
        node.parentNode?.removeChild(node);
    for (const child of Array.from(parent.children)) {
        if (child.hasAttribute(ATTR.fallback)) child.remove();
    }

    const limit = Number.parseInt(template.getAttribute(ATTR.limit) ?? '', 10);
    const list = limit >= 0 ? rows.slice(0, limit) : rows;
    const isTemplateTag = template.tagName === 'TEMPLATE';
    const inserted: Node[] = [];

    for (const row of list) {
        let nodes: Node[];
        if (isTemplateTag) {
            const fragment = (
                template as HTMLTemplateElement
            ).content.cloneNode(true) as DocumentFragment;
            nodes = Array.from(fragment.childNodes);
        } else {
            const clone = template.cloneNode(true) as Element;
            for (const attr of [ATTR.each, ATTR.limit, 'hidden', 'aria-hidden'])
                clone.removeAttribute(attr);
            nodes = [clone];
        }

        const bound: Element[] = [];
        for (const node of nodes) {
            if (node.nodeType !== 1) continue;
            const el = node as Element;
            el.setAttribute(ATTR.item, '');
            if (el.matches(BOUND)) bound.push(el);
            bound.push(...Array.from(el.querySelectorAll(BOUND)));
        }
        bindAll(bound, row, options);

        for (const node of nodes) parent.insertBefore(node, template);
        inserted.push(...nodes);
    }

    if (!isTemplateTag) template.setAttribute('hidden', '');
    rendered.set(template, inserted);
    return inserted;
}
