import { beforeEach, describe, expect, it } from 'vitest';

import {
    DRIVE_TOKEN_LIFETIME_MS,
    TOKEN_KEY,
    clearToken,
    expiryFor,
    loadToken,
    resetMemoryForTests,
    saveToken,
    type TokenStorage,
} from './token-store';

function fakeStorage(): TokenStorage & { data: Map<string, string> } {
    const data = new Map<string, string>();
    return {
        data,
        getItem: (key) => data.get(key) ?? null,
        setItem: (key, value) => void data.set(key, value),
        removeItem: (key) => void data.delete(key),
    };
}

const NOW = Date.parse('2026-12-07T12:00:00Z');
const token = { value: 'tok', uid: 'u1', expiresAt: NOW + 1000 };

let storage: ReturnType<typeof fakeStorage>;
beforeEach(() => {
    storage = fakeStorage();
    resetMemoryForTests();
});

describe('token store', () => {
    it('survives a reload (memory gone, storage kept)', () => {
        saveToken(token, storage);
        resetMemoryForTests();
        expect(loadToken('u1', NOW, storage)).toBe('tok');
    });

    it('rejects an expired token and clears it', () => {
        saveToken(token, storage);
        resetMemoryForTests();
        expect(loadToken('u1', token.expiresAt - 1, storage)).toBe('tok');
        expect(loadToken('u1', token.expiresAt, storage)).toBeNull();
        expect(storage.data.has(TOKEN_KEY)).toBe(false);
    });

    it('rejects a token issued for another uid and clears it', () => {
        saveToken(token, storage);
        resetMemoryForTests();
        expect(loadToken('u2', NOW, storage)).toBeNull();
        expect(storage.data.has(TOKEN_KEY)).toBe(false);
        expect(loadToken('u1', NOW, storage)).toBeNull();
    });

    it('clears on sign-out', () => {
        saveToken(token, storage);
        clearToken(storage);
        expect(storage.data.has(TOKEN_KEY)).toBe(false);
        expect(loadToken('u1', NOW, storage)).toBeNull();
    });

    it('ignores and clears junk in storage', () => {
        for (const junk of ['nope', '{}', '{"value":"x","uid":1}']) {
            storage.data.set(TOKEN_KEY, junk);
            expect(loadToken('u1', NOW, storage)).toBeNull();
            expect(storage.data.has(TOKEN_KEY)).toBe(false);
        }
    });

    it('works from memory when storage is unavailable', () => {
        saveToken(token, null);
        expect(loadToken('u1', NOW, null)).toBe('tok');
        clearToken(null);
        expect(loadToken('u1', NOW, null)).toBeNull();
    });

    it('survives storage that throws', () => {
        const broken: TokenStorage = {
            getItem: () => {
                throw new Error('denied');
            },
            setItem: () => {
                throw new Error('full');
            },
            removeItem: () => {
                throw new Error('denied');
            },
        };
        saveToken(token, broken);
        expect(loadToken('u1', NOW, broken)).toBe('tok');
        resetMemoryForTests();
        expect(loadToken('u1', NOW, broken)).toBeNull();
    });
});

describe('expiryFor', () => {
    it('uses the credential expiry, less a minute', () => {
        expect(expiryFor(3600, NOW)).toBe(NOW + 3540 * 1000);
    });

    it('falls back to 55 minutes', () => {
        for (const bad of [undefined, null, NaN, 0, 30]) {
            expect(expiryFor(bad, NOW)).toBe(NOW + DRIVE_TOKEN_LIFETIME_MS);
        }
    });
});
