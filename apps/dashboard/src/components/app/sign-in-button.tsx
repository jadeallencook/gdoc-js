'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

import { useSession } from '@/hooks/use-session';
import { completeRedirectSignIn, isCancelled, signIn } from '@/lib/session';

import { GoogleIcon } from './google-icon';

/**
 * "Sign in with Google": Firebase Auth's Google popup, asking for profile,
 * email and `drive.file`. Falls back to a full-page redirect when the
 * browser blocks the popup, and finishes that redirect when it comes back.
 */
export function SignInButton() {
    const router = useRouter();
    const session = useSession();
    const [busy, setBusy] = useState(false);
    const attempt = useRef(0);

    useEffect(() => {
        if (session) router.prefetch('/projects');
    }, [session, router]);

    useEffect(() => {
        let live = true;
        completeRedirectSignIn().then(
            (returned) => {
                if (live && returned) router.replace('/projects');
            },
            (error: unknown) => {
                if (live) showError(error);
            }
        );
        return () => {
            live = false;
        };
    }, [router]);

    // If someone closes Google's window without signing in, Firebase takes
    // about 8 seconds to notice (Google's page cuts the link back to us). So
    // once this window has focus again, let them try again sooner.
    useEffect(() => {
        if (!busy) return;
        let timer: number | undefined;
        const onFocus = () => {
            window.clearTimeout(timer);
            timer = window.setTimeout(() => setBusy(false), 1000);
        };
        window.addEventListener('focus', onFocus);
        return () => {
            window.removeEventListener('focus', onFocus);
            window.clearTimeout(timer);
        };
    }, [busy]);

    async function start() {
        if (session) {
            router.push('/projects');
            return;
        }
        const mine = ++attempt.current;
        setBusy(true);
        try {
            // Stays busy while the page changes. null means the popup was
            // blocked and the browser is on its way to Google's own page.
            if (await signIn()) router.push('/projects');
            return;
        } catch (error) {
            // A newer click replaced this attempt; that one reports instead.
            if (mine !== attempt.current) return;
            showError(error);
        }
        setBusy(false);
    }

    return (
        <button
            type="button"
            disabled={busy}
            aria-busy={busy || undefined}
            onClick={start}
            className="inline-flex min-h-12 items-center gap-3 rounded-full border border-control bg-card px-5 text-[0.9375rem] font-medium text-foreground shadow-xs transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-70"
        >
            <GoogleIcon className="size-5" />
            {session
                ? `Continue as ${session.name}`
                : busy
                  ? 'Signing in…'
                  : 'Sign in with Google'}
        </button>
    );
}

function showError(error: unknown) {
    if (isCancelled(error)) return;
    console.error(error);
    toast.error('We couldn’t sign you in with Google. Please try again.');
}
