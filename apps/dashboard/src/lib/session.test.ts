import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/* Firebase is mocked: these tests cover our session logic, not Google's. */

const fb = vi.hoisted(() => {
    const state = {
        currentUser: null as null | Record<string, unknown>,
        authListener: null as null | ((user: unknown) => void),
    };
    const auth = {
        get currentUser() {
            return state.currentUser;
        },
    };
    return {
        state,
        auth,
        initializeApp: vi.fn(() => ({ name: '[DEFAULT]' })),
        getApps: vi.fn(() => []),
        getApp: vi.fn(),
        getAuth: vi.fn(() => auth),
        onAuthStateChanged: vi.fn(
            (_auth: unknown, listener: (user: unknown) => void) => {
                state.authListener = listener;
                return () => {
                    state.authListener = null;
                };
            }
        ),
        signInWithPopup: vi.fn(),
        signInWithRedirect: vi.fn(),
        getRedirectResult: vi.fn(),
        reauthenticateWithPopup: vi.fn(),
        signOut: vi.fn(async () => {
            state.currentUser = null;
        }),
        providers: [] as Array<{
            scopes: string[];
            params: Record<string, string>;
        }>,
    };
});

vi.mock('firebase/app', () => ({
    initializeApp: fb.initializeApp,
    getApps: fb.getApps,
    getApp: fb.getApp,
}));

vi.mock('firebase/auth', () => {
    class GoogleAuthProvider {
        scopes: string[] = [];
        params: Record<string, string> = {};
        constructor() {
            fb.providers.push(this);
        }
        addScope(scope: string) {
            this.scopes.push(scope);
            return this;
        }
        setCustomParameters(params: Record<string, string>) {
            this.params = params;
            return this;
        }
        static credentialFromResult(result: { accessToken?: string }) {
            return result.accessToken
                ? { accessToken: result.accessToken }
                : null;
        }
    }
    return {
        GoogleAuthProvider,
        getAuth: fb.getAuth,
        onAuthStateChanged: fb.onAuthStateChanged,
        signInWithPopup: fb.signInWithPopup,
        signInWithRedirect: fb.signInWithRedirect,
        getRedirectResult: fb.getRedirectResult,
        reauthenticateWithPopup: fb.reauthenticateWithPopup,
        signOut: fb.signOut,
    };
});

/** Node has no sessionStorage (or only a flagged one), so give the code a plain fake. */
const sessionData = new Map<string, string>();
vi.stubGlobal('sessionStorage', {
    getItem: (key: string) => sessionData.get(key) ?? null,
    setItem: (key: string, value: string) => void sessionData.set(key, value),
    removeItem: (key: string) => void sessionData.delete(key),
    clear: () => sessionData.clear(),
});

const DRIVE_TOKEN_LIFETIME_MS = 55 * 60 * 1000;
const DRIVE = 'https://www.googleapis.com/auth/drive.file';

const ada = {
    uid: 'u1',
    displayName: 'Ada Lovelace',
    email: 'ada@example.com',
    photoURL: 'https://lh3.googleusercontent.com/a/ada',
};

function credential(user: Record<string, unknown>, accessToken?: string) {
    return { user, accessToken };
}

function authError(code: string) {
    return Object.assign(new Error(code), { code });
}

/** A fresh copy of the module, so its in-memory state starts empty. */
async function load() {
    vi.resetModules();
    const tokens = await import('./token-store');
    tokens.resetMemoryForTests();
    return import('./session');
}

beforeEach(() => {
    vi.clearAllMocks();
    fb.state.currentUser = null;
    fb.state.authListener = null;
    fb.providers.length = 0;
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-06T12:00:00Z'));
    sessionStorage.clear();
});

afterEach(() => {
    vi.useRealTimers();
});

describe('session from Firebase', () => {
    it('is undefined until Firebase reports, then follows it', async () => {
        const session = await load();
        const listener = vi.fn();
        expect(session.sessionSnapshot()).toBeUndefined();

        const stop = session.subscribeSession(listener);
        expect(fb.initializeApp).toHaveBeenCalledTimes(1);
        expect(fb.initializeApp.mock.calls[0]).toEqual([
            expect.objectContaining({
                projectId: 'gdoc-72a00',
                authDomain: 'gdoc-72a00.firebaseapp.com',
            }),
        ]);

        fb.state.authListener?.(ada);
        expect(listener).toHaveBeenCalledTimes(1);
        expect(session.sessionSnapshot()).toEqual({
            uid: 'u1',
            name: 'Ada Lovelace',
            email: 'ada@example.com',
            photoUrl: 'https://lh3.googleusercontent.com/a/ada',
        });

        fb.state.authListener?.(null);
        expect(session.sessionSnapshot()).toBeNull();
        stop();
    });

    it('listens to Firebase once however many subscribe', async () => {
        const session = await load();
        session.subscribeSession(() => {});
        session.subscribeSession(() => {});
        expect(fb.onAuthStateChanged).toHaveBeenCalledTimes(1);
    });

    it('keeps the snapshot stable between changes', async () => {
        const session = await load();
        session.subscribeSession(() => {});
        fb.state.authListener?.(ada);
        expect(session.sessionSnapshot()).toBe(session.sessionSnapshot());
    });

    it('falls back to the email, then a plain word, for the name', async () => {
        const { toSession } = await load();
        const noName = { uid: 'u2', displayName: ' ', email: 'bo@x.dev' };
        expect(toSession(noName as never)).toMatchObject({
            name: 'bo',
            photoUrl: null,
        });
        expect(toSession({ uid: 'u3' } as never)).toMatchObject({
            name: 'You',
            email: '',
        });
    });
});

describe('signIn', () => {
    it('opens the Google popup with drive.file and keeps the token in memory', async () => {
        const session = await load();
        fb.signInWithPopup.mockImplementation(async () => {
            fb.state.currentUser = ada;
            return credential(ada, 'token-1');
        });

        await expect(session.signIn()).resolves.toMatchObject({
            name: 'Ada Lovelace',
        });
        expect(fb.providers[0]?.scopes).toEqual([DRIVE]);

        // The sign-in token is reused, no second popup.
        await expect(session.getDriveToken()).resolves.toBe('token-1');
        expect(fb.reauthenticateWithPopup).not.toHaveBeenCalled();
    });

    it('falls back to a redirect when the popup is blocked', async () => {
        const session = await load();
        fb.signInWithPopup.mockRejectedValue(authError('auth/popup-blocked'));

        await expect(session.signIn()).resolves.toBeNull();
        expect(fb.signInWithRedirect).toHaveBeenCalledTimes(1);
        expect(fb.providers[1]?.scopes).toEqual([DRIVE]);
    });

    it('passes other errors on, and knows a closed popup is a cancel', async () => {
        const session = await load();
        const closed = authError('auth/popup-closed-by-user');
        fb.signInWithPopup.mockRejectedValue(closed);

        await expect(session.signIn()).rejects.toBe(closed);
        expect(session.isCancelled(closed)).toBe(true);
        expect(
            session.isCancelled(authError('auth/network-request-failed'))
        ).toBe(false);
        expect(fb.signInWithRedirect).not.toHaveBeenCalled();
    });

    it('picks up the token when a redirect sign-in comes back, once', async () => {
        const session = await load();
        fb.getRedirectResult.mockImplementation(async () => {
            fb.state.currentUser = ada;
            return credential(ada, 'token-r');
        });

        await expect(session.completeRedirectSignIn()).resolves.toMatchObject({
            uid: 'u1',
        });
        await session.completeRedirectSignIn();
        expect(fb.getRedirectResult).toHaveBeenCalledTimes(1);
        await expect(session.getDriveToken()).resolves.toBe('token-r');
    });

    it('resolves null when this visit is not a redirect return', async () => {
        const session = await load();
        fb.getRedirectResult.mockResolvedValue(null);
        await expect(session.completeRedirectSignIn()).resolves.toBeNull();
    });
});

describe('getDriveToken', () => {
    async function signedIn() {
        const session = await load();
        fb.signInWithPopup.mockImplementation(async () => {
            fb.state.currentUser = ada;
            return credential(ada, 'token-1');
        });
        await session.signIn();
        return session;
    }

    it('refuses when nobody is signed in', async () => {
        const session = await load();
        await expect(session.getDriveToken()).rejects.toMatchObject({
            name: 'DriveTokenError',
            problem: 'signed-out',
        });
    });

    it('asks again, for the same account, once the token is old', async () => {
        const session = await signedIn();
        fb.reauthenticateWithPopup.mockResolvedValue(
            credential(ada, 'token-2')
        );

        vi.advanceTimersByTime(session.DRIVE_TOKEN_LIFETIME_MS - 1);
        await expect(session.getDriveToken()).resolves.toBe('token-1');

        vi.advanceTimersByTime(1);
        await expect(session.getDriveToken()).resolves.toBe('token-2');
        expect(fb.reauthenticateWithPopup).toHaveBeenCalledTimes(1);
        expect(fb.reauthenticateWithPopup.mock.calls[0]?.[0]).toBe(ada);
        const provider = fb.providers.at(-1);
        expect(provider?.scopes).toEqual([DRIVE]);
        expect(provider?.params).toEqual({ login_hint: 'ada@example.com' });

        // The new one is kept.
        await expect(session.getDriveToken()).resolves.toBe('token-2');
        expect(fb.reauthenticateWithPopup).toHaveBeenCalledTimes(1);
    });

    it('asks for consent again, even with a fresh token, when told to', async () => {
        const session = await signedIn();
        fb.reauthenticateWithPopup.mockResolvedValue(
            credential(ada, 'token-2')
        );
        await expect(session.getDriveToken({ consent: true })).resolves.toBe(
            'token-2'
        );
        expect(fb.providers.at(-1)?.params).toEqual({
            login_hint: 'ada@example.com',
            prompt: 'consent',
        });
    });

    it('uses the stored token silently after a reload', async () => {
        const first = await signedIn();
        expect(first).toBeDefined();

        // Reload: fresh module, same sessionStorage, Firebase still signed in.
        const session = await load();
        session.subscribeSession(() => {});
        fb.state.authListener?.(ada);

        await expect(session.getDriveToken({ quiet: true })).resolves.toBe(
            'token-1'
        );
        expect(fb.reauthenticateWithPopup).not.toHaveBeenCalled();
    });

    it('asks after a reload once the stored token has expired', async () => {
        await signedIn();
        vi.advanceTimersByTime(DRIVE_TOKEN_LIFETIME_MS + 1);
        const session = await load();
        session.subscribeSession(() => {});
        fb.state.authListener?.(ada);

        await expect(
            session.getDriveToken({ quiet: true })
        ).rejects.toMatchObject({ problem: 'expired' });
        expect(fb.reauthenticateWithPopup).not.toHaveBeenCalled();
    });

    it('asks after a reload when nothing was stored', async () => {
        const session = await load();
        fb.state.currentUser = ada;
        session.subscribeSession(() => {});
        fb.state.authListener?.(ada);
        fb.reauthenticateWithPopup.mockResolvedValue(credential(ada, 'fresh'));

        await expect(session.getDriveToken()).resolves.toBe('fresh');
    });

    it('uses the expiry from the credential when Google gives one', async () => {
        const session = await load();
        fb.signInWithPopup.mockImplementation(async () => {
            fb.state.currentUser = ada;
            return {
                ...credential(ada, 'short'),
                _tokenResponse: { oauthExpireIn: 600 },
            };
        });
        await session.signIn();
        vi.advanceTimersByTime(539_000);
        await expect(session.getDriveToken({ quiet: true })).resolves.toBe(
            'short'
        );
        vi.advanceTimersByTime(1_000);
        await expect(
            session.getDriveToken({ quiet: true })
        ).rejects.toMatchObject({ problem: 'expired' });
    });

    it('wipes a stored token that belongs to someone else on load', async () => {
        await signedIn();
        const session = await load();
        session.subscribeSession(() => {});
        const bo = { uid: 'u2', displayName: 'Bo', email: 'bo@x.dev' };
        fb.state.currentUser = bo;
        fb.state.authListener?.(bo);
        expect(sessionStorage.getItem('gdoc.driveToken')).toBeNull();
    });

    it('uses plain account selection, no consent, to reconnect', async () => {
        const session = await signedIn();
        session.forgetDriveToken();
        fb.reauthenticateWithPopup.mockResolvedValue(
            credential(ada, 'token-2')
        );
        await session.getDriveToken();
        expect(fb.providers.at(-1)?.params).toEqual({
            login_hint: 'ada@example.com',
        });
    });

    it('never opens a popup when asked to be quiet', async () => {
        const session = await signedIn();
        await expect(session.getDriveToken({ quiet: true })).resolves.toBe(
            'token-1'
        );
        session.forgetDriveToken();
        await expect(
            session.getDriveToken({ quiet: true })
        ).rejects.toMatchObject({ problem: 'expired' });
        expect(fb.reauthenticateWithPopup).not.toHaveBeenCalled();
    });

    it('shares one popup between calls made together', async () => {
        const session = await signedIn();
        session.forgetDriveToken();
        let finish: (value: unknown) => void = () => {};
        fb.reauthenticateWithPopup.mockReturnValue(
            new Promise((resolve) => {
                finish = resolve;
            })
        );

        const both = Promise.all([
            session.getDriveToken(),
            session.getDriveToken(),
        ]);
        finish(credential(ada, 'token-3'));
        await expect(both).resolves.toEqual(['token-3', 'token-3']);
        expect(fb.reauthenticateWithPopup).toHaveBeenCalledTimes(1);
    });

    it.each([
        ['auth/popup-blocked', 'popup-blocked'],
        ['auth/popup-closed-by-user', 'cancelled'],
        ['auth/cancelled-popup-request', 'cancelled'],
        ['auth/user-mismatch', 'wrong-account'],
    ])('turns %s into a %s problem', async (code, problem) => {
        const session = await signedIn();
        session.forgetDriveToken();
        fb.reauthenticateWithPopup.mockRejectedValue(authError(code));

        await expect(session.getDriveToken()).rejects.toMatchObject({
            name: 'DriveTokenError',
            problem,
        });
    });

    it('says so when Google sends no token', async () => {
        const session = await signedIn();
        session.forgetDriveToken();
        fb.reauthenticateWithPopup.mockResolvedValue(credential(ada));

        await expect(session.getDriveToken()).rejects.toMatchObject({
            problem: 'no-token',
        });
    });

    it('drops the token when someone else signs in', async () => {
        const session = await signedIn();
        session.subscribeSession(() => {});
        const bo = { uid: 'u2', displayName: 'Bo', email: 'bo@x.dev' };
        fb.state.currentUser = bo;
        fb.state.authListener?.(bo);
        fb.reauthenticateWithPopup.mockResolvedValue(
            credential(bo, 'bo-token')
        );

        await expect(session.getDriveToken()).resolves.toBe('bo-token');
    });
});

describe('signOut', () => {
    it('signs out of Firebase and forgets the token', async () => {
        const session = await load();
        fb.signInWithPopup.mockImplementation(async () => {
            fb.state.currentUser = ada;
            return credential(ada, 'token-1');
        });
        await session.signIn();

        await session.signOut();
        expect(fb.signOut).toHaveBeenCalledTimes(1);

        expect(sessionStorage.getItem('gdoc.driveToken')).toBeNull();
        // Even if Firebase still had a user, the old token is gone.
        fb.state.currentUser = ada;
        fb.reauthenticateWithPopup.mockResolvedValue(credential(ada, 'new'));
        await expect(session.getDriveToken()).resolves.toBe('new');
    });
});
