/**
 * Where the Google access token lives between page loads.
 *
 * The token goes in `sessionStorage` (this tab only, gone when the tab
 * closes), never `localStorage`. It's short-lived and only carries
 * `drive.file`, so what a script on the page could take is small and
 * expires within the hour. It's stored with the Firebase uid it was issued
 * for and the time it stops being good, and it's dropped on sign-out, when
 * the uid changes, once it expires, and when Google answers 401.
 *
 * Falls back to memory when `sessionStorage` isn't there (private modes,
 * server render). No Firebase or React imports, so tests pass in a fake.
 */

export const TOKEN_KEY = 'gdoc.driveToken';

/** Google's tokens last an hour; without the real expiry, stop five minutes early. */
export const DRIVE_TOKEN_LIFETIME_MS = 55 * 60 * 1000;

export interface StoredToken {
    value: string;
    uid: string;
    /** Epoch milliseconds. */
    expiresAt: number;
}

export type TokenStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

let memory: StoredToken | null = null;

function defaultStorage(): TokenStorage | null {
    try {
        return typeof sessionStorage === 'undefined' ? null : sessionStorage;
    } catch {
        return null;
    }
}

function isStoredToken(value: unknown): value is StoredToken {
    if (!value || typeof value !== 'object') return false;
    const v = value as Record<string, unknown>;
    return (
        typeof v.value === 'string' &&
        v.value !== '' &&
        typeof v.uid === 'string' &&
        typeof v.expiresAt === 'number' &&
        Number.isFinite(v.expiresAt)
    );
}

/**
 * When a token stops being good: the credential's own `expiresInSeconds`
 * (less a minute's margin) if Google gave one, otherwise now + 55 minutes.
 */
export function expiryFor(
    expiresInSeconds: number | null | undefined,
    now = Date.now()
): number {
    if (
        typeof expiresInSeconds === 'number' &&
        Number.isFinite(expiresInSeconds) &&
        expiresInSeconds > 60
    ) {
        return now + (expiresInSeconds - 60) * 1000;
    }
    return now + DRIVE_TOKEN_LIFETIME_MS;
}

export function saveToken(
    token: StoredToken,
    storage: TokenStorage | null = defaultStorage()
): void {
    memory = token;
    try {
        storage?.setItem(TOKEN_KEY, JSON.stringify(token));
    } catch {
        // Storage full or blocked: memory still has it for this load.
    }
}

/**
 * The token for this person, if there is one and it's still good.
 * Anything expired, for someone else, or unreadable is cleared.
 */
export function loadToken(
    uid: string,
    now = Date.now(),
    storage: TokenStorage | null = defaultStorage()
): string | null {
    let token = memory;
    if (!token && storage) {
        try {
            const raw = storage.getItem(TOKEN_KEY);
            const parsed: unknown = raw ? JSON.parse(raw) : null;
            token = isStoredToken(parsed) ? parsed : null;
            if (raw && !token) clearToken(storage);
        } catch {
            clearToken(storage);
        }
    }
    if (!token) return null;
    if (token.uid !== uid || now >= token.expiresAt) {
        clearToken(storage);
        return null;
    }
    memory = token;
    return token.value;
}

export function clearToken(
    storage: TokenStorage | null = defaultStorage()
): void {
    memory = null;
    try {
        storage?.removeItem(TOKEN_KEY);
    } catch {
        // Nothing more to do.
    }
}

/** Test helper: forgets the in-memory copy only, like a fresh page load. */
export function resetMemoryForTests(): void {
    memory = null;
}
