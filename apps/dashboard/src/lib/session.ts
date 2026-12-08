/**
 * Google sign-in through Firebase Auth, and the Google access token the
 * dashboard uses for Drive and Sheets.
 *
 * - Firebase keeps who's signed in (its own ID token, in IndexedDB). We keep
 *   no database and no server session.
 * - Sign-in asks for `drive.file` on top of profile and email. The Google
 *   access token from that sign-in is kept in `sessionStorage` (see
 *   `token-store.ts`) with its expiry and uid, so a reload keeps it until
 *   it expires, the tab closes, or the person signs out. Firebase can't refresh it (it doesn't hand out
 *   Google refresh tokens), and it lasts about an hour. `getDriveToken()`
 *   asks Google again with a popup when it's gone or old. With the account
 *   already chosen and consent already given, that popup closes on its own.
 *
 * The Sheets store (`content/sheets-store.ts`) calls `getDriveToken()`
 * right before each Drive or Sheets request (quietly unless the person just
 * clicked), and calls `forgetDriveToken()` then retries once on a 401.
 *
 * No React or Next imports here, so tests and the store can use it directly.
 */

import { getApp, getApps, initializeApp } from 'firebase/app';
import {
    getAuth,
    getRedirectResult,
    GoogleAuthProvider,
    onAuthStateChanged,
    reauthenticateWithPopup,
    signInWithPopup,
    signInWithRedirect,
    signOut as firebaseSignOut,
    type Auth,
    type User,
    type UserCredential,
} from 'firebase/auth';

import { DRIVE_FILE_SCOPE, firebaseConfig } from './firebase-config';
import {
    DRIVE_TOKEN_LIFETIME_MS,
    clearToken,
    expiryFor,
    loadToken,
    saveToken,
} from './token-store';

export { DRIVE_TOKEN_LIFETIME_MS };

export interface Session {
    uid: string;
    name: string;
    email: string;
    /** Google profile photo, or null to show an initial. */
    photoUrl: string | null;
}

export type DriveTokenProblem =
    | 'signed-out'
    | 'popup-blocked'
    | 'cancelled'
    | 'wrong-account'
    | 'no-token'
    /** No fresh token, and `quiet` said not to open a popup. */
    | 'expired';

/** Why `getDriveToken()` couldn't get a token. `problem` says what to tell the person. */
export class DriveTokenError extends Error {
    readonly problem: DriveTokenProblem;

    constructor(problem: DriveTokenProblem, options?: { cause?: unknown }) {
        super(`Couldn't get Google access: ${problem}`, options);
        this.name = 'DriveTokenError';
        this.problem = problem;
    }
}

let auth: Auth | null = null;
let session: Session | null | undefined = undefined;
let stopListening: (() => void) | null = null;
let redirectResult: Promise<Session | null> | null = null;
let pendingToken: Promise<string> | null = null;
const listeners = new Set<() => void>();

function firebaseAuth(): Auth {
    if (!auth) {
        const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
        auth = getAuth(app);
    }
    return auth;
}

function googleProvider(
    loginHint?: string | null,
    consent = false
): GoogleAuthProvider {
    const provider = new GoogleAuthProvider();
    provider.addScope(DRIVE_FILE_SCOPE);
    const params: Record<string, string> = {};
    if (loginHint) params.login_hint = loginHint;
    // Makes Google show the permission box again, so a ticked-off Drive
    // permission can be given back.
    if (consent) params.prompt = 'consent';
    if (Object.keys(params).length) provider.setCustomParameters(params);
    return provider;
}

export function toSession(user: User): Session {
    const email = user.email ?? '';
    return {
        uid: user.uid,
        name: user.displayName?.trim() || email.split('@')[0] || 'You',
        email,
        photoUrl: user.photoURL || null,
    };
}

function emit(next: Session | null): void {
    session = next;
    for (const listener of listeners) listener();
}

/** Keeps the Google access token from a sign-in, if there is one, and returns it. */
function keepToken(result: UserCredential): string | null {
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) return null;
    // Firebase doesn't document the expiry, but its token response carries
    // Google's `oauthExpireIn` (seconds). Without it, expiryFor() counts 55 minutes.
    const response = (
        result as { _tokenResponse?: { oauthExpireIn?: unknown } }
    )._tokenResponse;
    const expiresIn = Number(response?.oauthExpireIn);
    saveToken({
        value: credential.accessToken,
        uid: result.user.uid,
        expiresAt: expiryFor(Number.isNaN(expiresIn) ? null : expiresIn),
    });
    return credential.accessToken;
}

/** Firebase's error code, like `auth/popup-blocked`, or null. */
export function authErrorCode(error: unknown): string | null {
    if (error && typeof error === 'object' && 'code' in error) {
        const { code } = error as { code: unknown };
        return typeof code === 'string' ? code : null;
    }
    return null;
}

/** True when the person closed the Google window themselves. Not worth an error message. */
export function isCancelled(error: unknown): boolean {
    const code = authErrorCode(error);
    return (
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request' ||
        (error instanceof DriveTokenError && error.problem === 'cancelled')
    );
}

/* ---------- Session, for useSyncExternalStore ---------- */

/** Starts listening to Firebase on first use. */
export function subscribeSession(listener: () => void): () => void {
    listeners.add(listener);
    if (!stopListening) {
        stopListening = onAuthStateChanged(firebaseAuth(), (user) => {
            // A stored token for someone else (or nobody) is dropped; one for
            // this person survives the reload.
            if (!user) clearToken();
            else loadToken(user.uid);
            emit(user ? toSession(user) : null);
        });
    }
    return () => {
        listeners.delete(listener);
    };
}

/** `undefined` until Firebase says who's signed in, then the session or null. */
export function sessionSnapshot(): Session | null | undefined {
    return session;
}

/* ---------- Sign in and out ---------- */

/**
 * Opens Google's sign-in popup. If the browser blocks it, falls back to a
 * full-page redirect (and resolves null as the page leaves); the token is
 * picked up by `completeRedirectSignIn()` when it comes back.
 */
export async function signIn(): Promise<Session | null> {
    const firebase = firebaseAuth();
    try {
        const result = await signInWithPopup(firebase, googleProvider());
        keepToken(result);
        return toSession(result.user);
    } catch (error) {
        if (authErrorCode(error) === 'auth/popup-blocked') {
            await signInWithRedirect(firebase, googleProvider());
            return null;
        }
        throw error;
    }
}

/**
 * Finishes a redirect sign-in, if this page load is the return from one.
 * Safe to call on every visit to the sign-in page; it only runs once.
 */
export function completeRedirectSignIn(): Promise<Session | null> {
    redirectResult ??= getRedirectResult(firebaseAuth()).then((result) => {
        if (!result) return null;
        keepToken(result);
        return toSession(result.user);
    });
    return redirectResult;
}

export async function signOut(): Promise<void> {
    clearToken();
    pendingToken = null;
    await firebaseSignOut(firebaseAuth());
}

/* ---------- Google access token for Drive and Sheets ---------- */

/**
 * A Google access token with `drive.file`, for Drive and Sheets requests.
 * Uses the one from sign-in while it's fresh; otherwise opens a popup for
 * the same account. Calls made at the same time share one popup.
 *
 * With `quiet`, it never opens a popup: it rejects with `expired` instead,
 * so the UI can ask with a button (browsers block popups that don't come
 * from a click).
 *
 * @throws DriveTokenError
 */
export function getDriveToken(
    options: { quiet?: boolean; consent?: boolean } = {}
): Promise<string> {
    const user = firebaseAuth().currentUser;
    if (!user) return Promise.reject(new DriveTokenError('signed-out'));
    if (options.consent) clearToken();
    const stored = loadToken(user.uid);
    if (stored) return Promise.resolve(stored);
    if (options.quiet && !pendingToken)
        return Promise.reject(new DriveTokenError('expired'));
    pendingToken ??= askAgain(user, options.consent).finally(() => {
        pendingToken = null;
    });
    return pendingToken;
}

async function askAgain(user: User, consent = false): Promise<string> {
    let result: UserCredential;
    try {
        result = await reauthenticateWithPopup(
            user,
            googleProvider(user.email, consent)
        );
    } catch (error) {
        const code = authErrorCode(error);
        if (code === 'auth/popup-blocked')
            throw new DriveTokenError('popup-blocked', { cause: error });
        if (isCancelled(error))
            throw new DriveTokenError('cancelled', { cause: error });
        if (code === 'auth/user-mismatch')
            throw new DriveTokenError('wrong-account', { cause: error });
        throw error;
    }
    const token = keepToken(result);
    if (!token) throw new DriveTokenError('no-token');
    return token;
}

/** Drops the token, for when Google says it's no longer good (a 401). */
export function forgetDriveToken(): void {
    clearToken();
}
