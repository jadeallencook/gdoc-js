'use client';

import { useSyncExternalStore } from 'react';

import { sessionSnapshot, subscribeSession, type Session } from '@/lib/session';

/** `undefined` while the page hydrates, then the session or null. */
export function useSession(): Session | null | undefined {
    return useSyncExternalStore(
        subscribeSession,
        sessionSnapshot,
        () => undefined
    );
}
