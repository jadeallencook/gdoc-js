/**
 * The prototype's pretend Google sign-in. It saves a fake profile in
 * localStorage and never talks to Google. The real app replaces this with
 * Google OAuth on the server and an encrypted, httpOnly session cookie
 * (see the spec in second-brain).
 */

export interface Session {
    name: string;
    email: string;
}

const KEY = 'gdoc-dashboard:session';
const EVENT = 'gdoc-dashboard:session';

export const DEMO_SESSION: Session = {
    name: 'Jade',
    email: 'jade@example.com',
};

export function readSession(): Session | null {
    if (typeof window === 'undefined') return null;
    try {
        const raw = window.localStorage.getItem(KEY);
        return raw ? (JSON.parse(raw) as Session) : null;
    } catch {
        return null;
    }
}

let cached: { raw: string | null; session: Session | null } = {
    raw: null,
    session: null,
};

/** Stable snapshot for useSyncExternalStore. */
export function sessionSnapshot(): Session | null {
    const raw = window.localStorage.getItem(KEY);
    if (raw !== cached.raw) cached = { raw, session: readSession() };
    return cached.session;
}

export function signIn(): void {
    window.localStorage.setItem(KEY, JSON.stringify(DEMO_SESSION));
    window.dispatchEvent(new Event(EVENT));
}

export function signOut(): void {
    window.localStorage.removeItem(KEY);
    window.dispatchEvent(new Event(EVENT));
}

export function subscribeSession(listener: () => void): () => void {
    window.addEventListener(EVENT, listener);
    window.addEventListener('storage', listener);
    return () => {
        window.removeEventListener(EVENT, listener);
        window.removeEventListener('storage', listener);
    };
}
