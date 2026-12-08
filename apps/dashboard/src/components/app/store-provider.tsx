'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';

import { useSession } from '@/hooks/use-session';
import type { StorageLike } from '@/lib/content/local-store';
import { SheetsContentStore } from '@/lib/content/sheets-store';
import type { ContentStore } from '@/lib/content/store';
import { forgetDriveToken, getDriveToken } from '@/lib/session';

const StoreContext = createContext<ContentStore | null>(null);

/** Used while rendering on the server. Screens wait for the browser before reading. */
const serverStorage: StorageLike = {
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {},
};

/**
 * True right after a click or key press, when the browser allows a popup.
 * Outside that, asking Google again would be blocked, so the store asks
 * quietly and the screen shows a "Reconnect to Google" button instead.
 */
function justClicked(): boolean {
    return (
        typeof navigator !== 'undefined' &&
        navigator.userActivation?.isActive === true
    );
}

/**
 * Gives every screen the content store: the person's own Google Drive,
 * through `SheetsContentStore`. A new store (and an empty cache) for each
 * signed-in account.
 */
export function StoreProvider({ children }: { children: ReactNode }) {
    const session = useSession();
    // A fresh store (and an empty cache) for each account, so one person
    // never sees another's cached sheets.
    return (
        <AccountStore key={session?.uid ?? 'signed-out'}>
            {children}
        </AccountStore>
    );
}

function AccountStore({ children }: { children: ReactNode }) {
    const [store] = useState(
        () =>
            new SheetsContentStore({
                getToken: () => getDriveToken({ quiet: !justClicked() }),
                forgetToken: forgetDriveToken,
                storage:
                    typeof window === 'undefined'
                        ? serverStorage
                        : window.localStorage,
            })
    );
    return (
        <StoreContext.Provider value={store}>{children}</StoreContext.Provider>
    );
}

export function useStore(): ContentStore {
    const store = useContext(StoreContext);
    if (!store) throw new Error('useStore needs StoreProvider');
    return store;
}
