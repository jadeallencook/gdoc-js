'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';

import { useSession } from '@/hooks/use-session';

import { AccountMenu } from './account-menu';
import { Logo } from './logo';
import { PrototypeBanner } from './prototype-banner';
import { LoadingBlock } from './states';

/** The signed-in frame: banner, header, and a guard that sends signed-out visitors to sign in. */
export function AppFrame({ children }: { children: ReactNode }) {
    const session = useSession();
    const router = useRouter();

    useEffect(() => {
        if (session === null) router.replace('/');
    }, [session, router]);

    return (
        <>
            <PrototypeBanner />
            <header className="border-b bg-background/85 backdrop-blur supports-backdrop-filter:bg-background/70">
                <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
                    <Link
                        href="/projects"
                        className="rounded-md focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
                        aria-label="gdoc.js, your projects"
                    >
                        <Logo />
                    </Link>
                    {session ? <AccountMenu session={session} /> : null}
                </div>
            </header>
            <main id="main" className="flex-1">
                {session ? (
                    children
                ) : (
                    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
                        <LoadingBlock />
                    </div>
                )}
            </main>
        </>
    );
}
