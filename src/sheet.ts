import { parseCSV, toRows, type Row } from './csv';

/** Why a sheet couldn't be loaded. */
export type GdocErrorReason =
    /** The request failed: offline, blocked, or timed out. */
    | 'network'
    /** Google answered with an error status. */
    | 'http'
    /** Google answered with a web page instead of CSV: the sheet isn't shared publicly, or the ID is wrong. */
    | 'not-public';

export class GdocError extends Error {
    readonly reason: GdocErrorReason;
    readonly status?: number;
    constructor(
        reason: GdocErrorReason,
        message: string,
        options?: { status?: number; cause?: unknown }
    ) {
        super(message);
        this.name = 'GdocError';
        this.reason = reason;
        if (options?.status !== undefined) this.status = options.status;
        if (options?.cause !== undefined)
            (this as { cause?: unknown }).cause = options.cause;
    }
}

const ID_IN_URL = /\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/;

/**
 * Accepts a bare sheet ID or any Google Sheets URL that contains one
 * (`https://docs.google.com/spreadsheets/d/<id>/edit#gid=0`) and returns
 * the ID.
 *
 * "Publish to the web" links (`/d/e/2PACX-...`) are a different kind of ID
 * that the gviz endpoint doesn't accept, so they are returned unchanged and
 * the request will fail with `not-public`.
 */
export function parseSheetId(input: string): string {
    const trimmed = input.trim();
    const match = ID_IN_URL.exec(trimmed);
    return match?.[1] && match[1] !== 'e' ? match[1] : trimmed;
}

/**
 * The gviz CSV URL for a sheet, optionally for one tab.
 *
 * `headers=1` tells gviz the first row is the header. Without it, gviz
 * guesses, and on all-text sheets it can merge several rows into the header.
 */
export function sheetUrl(sheet: string, tab?: string): string {
    const id = encodeURIComponent(parseSheetId(sheet));
    let url = `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:csv&headers=1`;
    if (tab) url += `&sheet=${encodeURIComponent(tab)}`;
    return url;
}

export interface FetchSheetOptions {
    /** The tab name. Leave it out for the first tab. */
    tab?: string;
    /** Abort the request after this many milliseconds. Default 10000; 0 means never. */
    timeout?: number;
    /** An outside signal that also aborts the request. */
    signal?: AbortSignal;
    /** A `fetch` implementation, for tests or older runtimes. */
    fetch?: typeof fetch;
}

/**
 * Fetches one tab of a sheet that is shared as "Anyone with the link can
 * view" (or published to the web), and returns every row as an object
 * keyed by the header row. All values are strings.
 *
 * Note: if `tab` doesn't exist, Google silently returns the first tab.
 */
export async function fetchSheet(
    sheet: string,
    options: FetchSheetOptions = {}
): Promise<Row[]> {
    const doFetch = options.fetch ?? globalThis.fetch;
    const timeout = options.timeout ?? 10000;
    const controller = new AbortController();
    const timer =
        timeout > 0 ? setTimeout(() => controller.abort(), timeout) : undefined;
    const onAbort = () => controller.abort();
    options.signal?.addEventListener('abort', onAbort);
    if (options.signal?.aborted) controller.abort();

    const url = sheetUrl(sheet, options.tab);
    let response: Response;
    let text: string;
    try {
        response = await doFetch(url, {
            signal: controller.signal,
            credentials: 'omit',
        });
        text = await response.text();
    } catch (cause) {
        throw new GdocError(
            'network',
            controller.signal.aborted
                ? `gdoc: request for sheet ${sheet} timed out or was aborted`
                : `gdoc: couldn't reach sheet ${sheet}`,
            { cause }
        );
    } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener('abort', onAbort);
    }

    if (!response.ok) {
        throw new GdocError(
            'http',
            `gdoc: sheet ${sheet} returned HTTP ${response.status}`,
            { status: response.status }
        );
    }
    const type = response.headers.get('content-type') ?? '';
    if (/text\/html/i.test(type) || /^\s*<(!doctype|html)/i.test(text)) {
        throw new GdocError(
            'not-public',
            `gdoc: sheet ${sheet} isn't readable. Share it as "Anyone with the link can view" and check the ID.`,
            { status: response.status }
        );
    }
    return toRows(parseCSV(text));
}
