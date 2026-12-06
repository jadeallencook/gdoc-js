import type { LoadOptions } from './load';

/**
 * Reads load options from a `<script data-sheet>` tag:
 *
 * - `data-sheet`    sheet ID or URL (required)
 * - `data-tab`      tab for bindings outside `gdoc-each`
 * - `data-cache`    `"false"` turns the localStorage cache off
 * - `data-max-age`  seconds before a cached copy is ignored
 * - `data-timeout`  request timeout in milliseconds
 * - `data-announce` announce updates in a polite live region; the value is
 *                   the message (empty means "Content updated.")
 * - `data-compat`   `"false"` turns the v1 `key:attr` columns off (IIFE only)
 *
 * Returns null when there's no `data-sheet`.
 */
export function optionsFromScript(
    script: Element | null | undefined
): LoadOptions | null {
    const sheet = script?.getAttribute('data-sheet')?.trim();
    if (!script || !sheet) return null;
    const options: LoadOptions = { sheet };
    const get = (name: string) => script.getAttribute(`data-${name}`);
    const number = (name: string) => {
        const value = Number.parseFloat(get(name) ?? '');
        return Number.isFinite(value) ? value : undefined;
    };

    const tab = get('tab');
    if (tab) options.tab = tab;
    if (get('cache') === 'false') options.cache = false;
    const maxAge = number('max-age');
    if (maxAge !== undefined) options.maxAge = maxAge;
    const timeout = number('timeout');
    if (timeout !== undefined) options.timeout = timeout;
    const announce = get('announce');
    if (announce !== null && announce !== 'false')
        options.announce = announce.trim() || 'Content updated.';
    return options;
}
