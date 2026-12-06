'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';

import { LocalContentStore, type StorageLike } from '@/lib/content/local-store';

const StoreContext = createContext<LocalContentStore | null>(null);

/** Used while rendering on the server. Screens wait for the browser before reading. */
const serverStorage: StorageLike = {
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {},
};

/**
 * Gives every screen the content store. The prototype uses localStorage;
 * swap in the Google Sheets store here when it exists.
 */
export function StoreProvider({ children }: { children: ReactNode }) {
    const [store] = useState(
        () =>
            new LocalContentStore(
                typeof window === 'undefined'
                    ? serverStorage
                    : window.localStorage
            )
    );
    return (
        <StoreContext.Provider value={store}>{children}</StoreContext.Provider>
    );
}

export function useStore(): LocalContentStore {
    const store = useContext(StoreContext);
    if (!store) throw new Error('useStore needs StoreProvider');
    return store;
}
