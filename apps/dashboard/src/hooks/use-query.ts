'use client';

import { useEffect, useRef, useState } from 'react';

import { useStore } from '@/components/app/store-provider';
import type { ContentStore } from '@/lib/content/store';

type State<T> =
    | { status: 'loading'; data?: undefined }
    | { status: 'ready'; data: T }
    | { status: 'error'; error: Error; data?: undefined };

/**
 * Runs a store read, and runs it again when `deps` change or the store
 * changes. Keeps showing the last result while it reloads, so lists don't
 * flash, and if a reload fails.
 */
export function useQuery<T>(
    read: (store: ContentStore) => Promise<T>,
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
                // A failed reload keeps the last good result, so a screen
                // with unsaved edits is never swapped for an error. The next
                // save says what's wrong instead.
                if (live)
                    setState((previous) =>
                        previous.status === 'ready'
                            ? previous
                            : {
                                  status: 'error',
                                  error:
                                      error instanceof Error
                                          ? error
                                          : new Error(String(error)),
                              }
                    );
            });
        return () => {
            live = false;
        };
    }, [store, version, depsKey]);

    return state;
}
