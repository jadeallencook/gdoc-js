/**
 * URL safety for values that come from a sheet.
 *
 * Allowed: http:, https:, mailto:, tel:, and relative URLs (`/a`, `a/b`,
 * `#x`, `?q`, `//host/x`). For `src` only, `data:image/...` is also allowed,
 * except `data:image/svg+xml`, which can carry script.
 *
 * Everything else (`javascript:`, `vbscript:`, `data:text/html`, `file:`,
 * unknown schemes) is refused and the element keeps its current value.
 */
export type UrlKind = 'href' | 'src';

const SAFE_SCHEMES = new Set(['http:', 'https:', 'mailto:', 'tel:']);
// ASCII control characters and whitespace, which browsers strip or ignore
// when they parse a scheme ("java\tscript:" is still javascript:).
// eslint-disable-next-line no-control-regex
const IGNORED_CHARS = /[\u0000- \u007f]/g;
const SCHEME = /^([a-z][a-z0-9+.-]*):/i;
const SAFE_DATA_IMAGE =
    /^data:image\/(png|jpe?g|gif|webp|avif|bmp|x-icon|vnd\.microsoft\.icon)[;,]/i;

/** Returns the trimmed URL if it is safe for `kind`, otherwise `null`. */
export function safeUrl(value: string, kind: UrlKind): string | null {
    const trimmed = value.trim();
    if (trimmed === '') return null;
    const compact = trimmed.replace(IGNORED_CHARS, '');
    const scheme = SCHEME.exec(compact)?.[1];
    if (!scheme) {
        // No scheme: a relative URL. A colon before any / ? # would make the
        // browser read a scheme, which the regex above already caught.
        return trimmed;
    }
    const lower = scheme.toLowerCase() + ':';
    if (SAFE_SCHEMES.has(lower)) return trimmed;
    if (kind === 'src' && lower === 'data:' && SAFE_DATA_IMAGE.test(compact))
        return trimmed;
    return null;
}

/*
 * Elements a sheet value must never reach, because there it would run as
 * code or change how the rest of the page loads. A site's own HTML could put
 * a binding on one by mistake (or in a `gdoc-each` template, where a cloned
 * `<script>` runs when it's inserted), so the binder checks the element too,
 * not only the value.
 */

/** `<link rel>` values that load something that styles or runs in the page. */
const ACTIVE_LINK_RELS = new Set(['stylesheet', 'import', 'manifest']);

const lowerName = (el: Element) => el.localName.toLowerCase();

/** True when sheet text must not be written into `el` (as text or `<meta content>`). */
export function refusesText(el: Element): boolean {
    const name = lowerName(el);
    if (name === 'script' || name === 'style') return true;
    // <meta http-equiv="refresh" content="0;url=..."> and friends.
    return name === 'meta' && el.hasAttribute('http-equiv');
}

/** True when a URL from the sheet must not be set on `el`, however safe it looks. */
export function refusesUrl(el: Element): boolean {
    const name = lowerName(el);
    // <script src> runs it; <base href> moves every relative URL on the page.
    if (name === 'script' || name === 'base') return true;
    if (name === 'link') {
        const rels = (el.getAttribute('rel') ?? '').toLowerCase().split(/\s+/);
        return rels.some((rel) => ACTIVE_LINK_RELS.has(rel));
    }
    return false;
}
