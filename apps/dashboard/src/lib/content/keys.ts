/**
 * Keys are the names sites use: column names (`gdoc="hero_image"`) and tab
 * names (`gdoc-each="blog_posts"`). They're made from labels once, then
 * stay put when the label changes.
 */

/** Tab and column names the dashboard keeps for itself. */
export const META_TAB = '_gdoc';
export const ID_COLUMN = '_id';

/** Extra columns some field kinds add: `hero_image_alt`, `cta_url`. */
export const COMPANION_SUFFIXES = ['_alt', '_url'] as const;

const KEY_PATTERN = /^[a-z][a-z0-9_]*$/;

/** "Hero image" → "hero_image". Falls back to "field" for labels with no letters. */
export function toKey(label: string, fallback = 'field'): string {
    const key = label
        .normalize('NFKD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^[^a-z]+/, '')
        .replace(/_+$/, '')
        .slice(0, 40)
        .replace(/_+$/, '');
    return key || fallback;
}

/** Adds `_2`, `_3`… until the key isn't taken. */
export function uniqueKey(base: string, taken: Iterable<string>): string {
    const used = new Set(taken);
    if (!used.has(base)) return base;
    let n = 2;
    while (used.has(`${base}_${n}`)) n += 1;
    return `${base}_${n}`;
}

/** Returns a message if the key can't be used, or null if it's fine. */
export function keyProblem(
    key: string,
    taken: Iterable<string>
): string | null {
    if (!key) return 'Give it a name.';
    if (key.startsWith('_'))
        return 'Names starting with _ are kept for gdoc.js.';
    if (!KEY_PATTERN.test(key))
        return 'Use lowercase letters, numbers and _, starting with a letter.';
    if (new Set(taken).has(key)) return 'Another field already uses this name.';
    return null;
}

/** A random id like `field_3f9c0a1b2c4d`. Used for types, fields and entries. */
export function newId(prefix: string): string {
    const random =
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
            ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
            : Math.random().toString(36).slice(2, 14);
    return `${prefix}_${random}`;
}
