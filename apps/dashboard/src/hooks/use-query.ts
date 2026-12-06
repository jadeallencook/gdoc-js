'use client';

import { useEffect, useRef, useState } from 'react';

import { useStore } from '@/components/app/store-provider';
import type { LocalContentStore } from '@/lib/content/local-store';

type State<T> =
    | { status: 'loading'; data?: undefined }
    | { status: 'ready'; data: T }
    | { status: 'error'; error: Error; data?: undefined };

/**
 * Runs a store read, and runs it again when `deps` change or the store
 * changes. Keeps showing the last result while it reloads, so lists don't
 * flash.
 */
export function useQuery<T>(
    read: (store: LocalContentStore) => Promise<T>,
    deps: unknown[]
): State<T> {
    const store = useStore();
    const [state, setState] = useState<State<T>>({ status: 'loading' });
    const [version, setVersion] = useState(0);
    const readRef = useRef(read);
    const depsKey = JSON.stringify(deps);

    useEffect(() => {
        readRef.current = read;
    });

    useEffect(() => store.subscribe(() => setVersion((v) => v + 1)), [store]);

    useEffect(() => {
        let live = true;
        readRef
            .current(store)
            .then((data) => {
                if (live) setState({ status: 'ready', data });
            })
            .catch((error: unknown) => {
                if (live)
                    setState({
                        status: 'error',
                        error:
                            error instanceof Error
                                ? error
                                : new Error(String(error)),
                    });
            });
        return () => {
            live = false;
        };
    }, [store, version, depsKey]);

    return state;
}
