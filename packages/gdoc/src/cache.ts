import type { Row } from './csv';

/**
 * A localStorage cache for stale-while-revalidate: show the last copy at
 * once, then fetch a fresh one in the background.
 *
 * Every call is wrapped in try/catch: storage can be disabled, full, or
 * throw in private browsing, and the library must keep working without it.
 */

const PREFIX = 'gdoc:v2:';

interface Entry {
    /** When it was saved, in ms since the epoch. */
    t: number;
    rows: Row[];
}

export function cacheKey(sheet: string, tab?: string): string {
    return `${PREFIX}${sheet}:${tab ?? ''}`;
}

function storage(): Storage | null {
    try {
        return globalThis.localStorage ?? null;
    } catch {
        return null;
    }
}

/** The cached rows, or null if there are none, they're unreadable, or older than maxAge ms. */
export function readCache(key: string, maxAge: number): Row[] | null {
    try {
        const raw = storage()?.getItem(key);
        if (!raw) return null;
        const entry = JSON.parse(raw) as Entry;
        if (!entry || !Array.isArray(entry.rows) || typeof entry.t !== 'number')
            return null;
        if (Date.now() - entry.t > maxAge) return null;
        return entry.rows;
    } catch {
        return null;
    }
}

export function writeCache(key: string, rows: Row[]): void {
    try {
        const entry: Entry = { t: Date.now(), rows };
        storage()?.setItem(key, JSON.stringify(entry));
    } catch {
        // Quota exceeded or storage disabled: carry on uncached.
    }
}

/** Removes every gdoc entry, or only those for one sheet. */
export function clearCache(sheet?: string): void {
    const store = storage();
    if (!store) return;
    try {
        const prefix = sheet ? `${PREFIX}${sheet}:` : PREFIX;
        const keys: string[] = [];
        for (let i = 0; i < store.length; i++) {
            const key = store.key(i);
            if (key?.startsWith(prefix)) keys.push(key);
        }
        keys.forEach((key) => store.removeItem(key));
    } catch {
        // ignore
    }
}
