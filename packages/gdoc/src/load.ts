import type { Row } from './csv';
import {
    ATTR,
    bindAll,
    findBindings,
    renderEach,
    type BindExtension,
} from './bind';
import { cacheKey, readCache, writeCache } from './cache';
import { fetchSheet, GdocError, parseSheetId } from './sheet';

export interface LoadOptions {
    /** The sheet ID, or a Google Sheets URL that contains it. */
    sheet: string;
    /** The tab for bindings outside `gdoc-each`. Default: the first tab. */
    tab?: string;
    /** Where to look for bindings. Default: `document`. */
    root?: ParentNode;
    /** Use the localStorage cache (stale-while-revalidate). Default true. */
    cache?: boolean;
    /** Ignore a cached copy older than this many seconds. Default 7 days. */
    maxAge?: number;
    /** Give up on a request after this many milliseconds. Default 10000. */
    timeout?: number;
    /**
     * Announce this message in a polite live region when fresh content
     * replaces what was on screen. Off by default.
     */
    announce?: string;
    /** Extra binding steps, like the v1 compat layer. */
    extensions?: BindExtension[];
    /** Log missing columns and refused URLs with console.warn. Default true. */
    warnings?: boolean;
    /** A `fetch` implementation, for tests or older runtimes. */
    fetch?: typeof fetch;
}

export interface LoadResult {
    /** Rows by tab name. The default tab is under `''`. */
    tabs: Record<string, Row[]>;
    /** Rows of the default tab (or `options.tab`). */
    rows: Row[];
    /** One per tab that couldn't be fetched. That tab kept its fallback or cached content. */
    errors: GdocError[];
}

export interface RenderDetail {
    sheet: string;
    tab: string;
    rows: Row[];
    source: 'cache' | 'network';
}

const DEFAULT_MAX_AGE = 7 * 24 * 60 * 60;

/**
 * Loads a sheet and binds it to the page.
 *
 * For each tab the page uses: if there's a cached copy, render it at once;
 * fetch a fresh copy; render it if it changed, and cache it. Elements waiting
 * for their first content get `aria-busy="true"` until then. If a fetch
 * fails, the page keeps whatever it had (its own HTML or the cached copy).
 *
 * Never rejects: failures are in `result.errors`, and also fire a
 * `gdoc:error` event. Each render fires `gdoc:render`, and the end fires
 * `gdoc:load`. Events bubble from `root` (the document by default).
 */
export async function load(options: LoadOptions): Promise<LoadResult> {
    const sheet = parseSheetId(options.sheet);
    const root: ParentNode = options.root ?? document;
    const pageTab = options.tab ?? '';
    const useCache = options.cache !== false;
    const maxAge = (options.maxAge ?? DEFAULT_MAX_AGE) * 1000;

    const warned = new Set<string>();
    const warn =
        options.warnings === false
            ? undefined
            : (message: string) => {
                  if (warned.has(message)) return;
                  warned.add(message);
                  console.warn(message);
              };
    const bindOptions = { extensions: options.extensions, warn };

    const { elements, templates } = findBindings(root);
    const eachTab = (t: Element) => t.getAttribute(ATTR.each)?.trim() ?? '';
    const tabs = new Set<string>(templates.map(eachTab));
    if (elements.length > 0 || templates.length === 0) tabs.add(pageTab);

    const live = options.announce ? liveRegion(root) : null;
    const emit = (type: string, detail: unknown) => {
        const target = (root as Node).dispatchEvent ? (root as Node) : document;
        target.dispatchEvent(new CustomEvent(type, { detail, bubbles: true }));
    };

    const render = (
        tab: string,
        rows: Row[],
        source: RenderDetail['source']
    ) => {
        if (tab === pageTab && rows[0]) bindAll(elements, rows[0], bindOptions);
        for (const template of templates) {
            if (eachTab(template) === tab)
                renderEach(template, rows, bindOptions);
        }
        emit('gdoc:render', {
            sheet,
            tab,
            rows,
            source,
        } satisfies RenderDetail);
    };

    const busyTargets = (tab: string): Element[] => {
        const targets = tab === pageTab ? [...elements] : [];
        for (const template of templates) {
            if (eachTab(template) === tab && template.parentElement)
                targets.push(template.parentElement);
        }
        return targets;
    };

    const result: LoadResult = { tabs: {}, rows: [], errors: [] };

    await Promise.all(
        Array.from(tabs).map(async (tab) => {
            const key = cacheKey(sheet, tab);
            const cached = useCache ? readCache(key, maxAge) : null;
            const busy = cached ? [] : busyTargets(tab);
            if (cached) {
                render(tab, cached, 'cache');
                result.tabs[tab] = cached;
            }
            busy.forEach((el) => el.setAttribute('aria-busy', 'true'));

            try {
                const rows = await fetchSheet(sheet, {
                    tab: tab || undefined,
                    timeout: options.timeout,
                    fetch: options.fetch,
                });
                result.tabs[tab] = rows;
                const changed =
                    !cached || JSON.stringify(cached) !== JSON.stringify(rows);
                if (changed) {
                    render(tab, rows, 'network');
                    if (live && options.announce)
                        announce(live, options.announce);
                }
                if (useCache) writeCache(key, rows);
            } catch (error) {
                const err =
                    error instanceof GdocError
                        ? error
                        : new GdocError('network', String(error), {
                              cause: error,
                          });
                result.errors.push(err);
                warn?.(err.message);
                emit('gdoc:error', { sheet, tab, error: err });
            } finally {
                busy.forEach((el) => el.removeAttribute('aria-busy'));
            }
        })
    );

    result.rows = result.tabs[pageTab] ?? [];
    emit('gdoc:load', result);
    return result;
}

const VISUALLY_HIDDEN =
    'position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap;border:0';

/** One shared, visually hidden polite status region, added before content changes so screen readers pick it up. */
function liveRegion(root: ParentNode): HTMLElement | null {
    const doc = (root as Node).ownerDocument ?? (root as Document);
    if (!doc?.body) return null;
    let region = doc.querySelector<HTMLElement>('[data-gdoc-live]');
    if (!region) {
        region = doc.createElement('div');
        region.setAttribute('data-gdoc-live', '');
        region.setAttribute('role', 'status');
        region.setAttribute('aria-live', 'polite');
        region.setAttribute('aria-atomic', 'true');
        region.style.cssText = VISUALLY_HIDDEN;
        doc.body.appendChild(region);
    }
    return region;
}

let announceTimer: ReturnType<typeof setTimeout> | undefined;

function announce(region: HTMLElement, message: string): void {
    // Several tabs can finish together: announce once. Clearing first makes
    // a repeated message count as a change.
    clearTimeout(announceTimer);
    region.textContent = '';
    announceTimer = setTimeout(() => {
        region.textContent = message;
    }, 100);
}
