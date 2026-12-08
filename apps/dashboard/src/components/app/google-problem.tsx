'use client';

import { AlertCircleIcon } from 'lucide-react';
import { useState, type Ref } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/atoms/button';
import { describeProblem } from '@/lib/google/api';
import type { ContentStore } from '@/lib/content/store';
import { getDriveToken, isCancelled } from '@/lib/session';
import { cn } from '@/lib/utils';

import { GoogleIcon } from './google-icon';
import { useStore } from './store-provider';

/**
 * Asks Google for access again (a popup, so only from a click), then
 * reloads every open screen. Resolves to an error message, or null when it
 * worked or the person closed the window.
 */
export async function reconnect(
    store: ContentStore,
    consent = false
): Promise<string | null> {
    try {
        await getDriveToken({ consent });
        store.refresh();
        return null;
    } catch (error) {
        if (isCancelled(error)) return null;
        return describeProblem(error).body;
    }
}

function ReconnectButton({
    consent,
    label = 'Sign in again',
}: {
    consent: boolean;
    label?: string;
}) {
    const store = useStore();
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState<string | null>(null);
    return (
        <>
            <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={async () => {
                    setBusy(true);
                    setMessage(await reconnect(store, consent));
                    setBusy(false);
                }}
            >
                <GoogleIcon className="size-4" />
                {busy ? 'Waiting for Google…' : label}
            </Button>
            {message ? (
                <p className="basis-full text-sm" role="status">
                    {message}
                </p>
            ) : null}
        </>
    );
}

/**
 * What went wrong talking to Google, in plain words, with the one button
 * that fixes it: "Sign in again" or "Try again". Use `note` to say
 * what's safe, like "Your changes are still here."
 */
export function GoogleProblem({
    error,
    note,
    retry = true,
    className,
    ref,
}: {
    error: unknown;
    note?: string;
    /** Show "Try again", which reloads the screen's data. */
    retry?: boolean;
    className?: string;
    ref?: Ref<HTMLDivElement>;
}) {
    const store = useStore();
    const copy = describeProblem(error);
    if (copy.calm) {
        // Not an error: the Google access just timed out. A popup needs a
        // click, so ask with one button, quietly.
        return (
            <div
                ref={ref}
                role="status"
                tabIndex={-1}
                className={cn(
                    'rounded-xl border bg-card p-4 focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none sm:p-5',
                    className
                )}
            >
                <p className="font-semibold">{copy.title}</p>
                <p className="mt-1.5 text-sm text-muted-foreground">
                    {copy.body}
                    {note ? ` ${note}` : ''}
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-3">
                    <ReconnectButton
                        consent={false}
                        label="Reconnect Google Drive"
                    />
                </div>
            </div>
        );
    }
    return (
        <div
            ref={ref}
            role="alert"
            tabIndex={-1}
            className={cn(
                'rounded-xl border border-destructive/40 bg-destructive/5 p-4 focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none sm:p-5',
                className
            )}
        >
            <p className="flex items-start gap-2 font-semibold">
                <AlertCircleIcon
                    aria-hidden="true"
                    className="mt-0.5 size-5 shrink-0 text-destructive"
                />
                {copy.title}
            </p>
            <p className="mt-1.5 text-sm text-muted-foreground">
                {copy.body}
                {note ? ` ${note}` : ''}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
                {copy.reconnect ? (
                    <ReconnectButton consent={copy.consent ?? false} />
                ) : retry ? (
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => store.refresh()}
                    >
                        Try again
                    </Button>
                ) : null}
            </div>
        </div>
    );
}

/** For quick actions (delete, move, publish): a toast with the fix. */
export function toastProblem(error: unknown, store: ContentStore): void {
    const copy = describeProblem(error);
    toast.error(copy.title, {
        description: copy.body,
        ...(copy.reconnect
            ? {
                  action: {
                      label: copy.calm ? 'Reconnect' : 'Sign in again',
                      onClick: () => {
                          void reconnect(store, copy.consent).then(
                              (message) => {
                                  if (message) toast.error(message);
                              }
                          );
                      },
                  },
              }
            : {}),
    });
}
