'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { useSession } from '@/hooks/use-session';
import { signIn } from '@/lib/session';

import { GoogleIcon } from './google-icon';

/**
 * Pretend "Sign in with Google". In the real app this starts Google's
 * OAuth flow (openid, email, profile, drive.file).
 */
export function SignInButton() {
    const router = useRouter();
    const session = useSession();
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        if (session) router.prefetch('/projects');
    }, [session, router]);

    return (
        <button
            type="button"
            disabled={busy}
            onClick={() => {
                setBusy(true);
                signIn();
                router.push('/projects');
            }}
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
