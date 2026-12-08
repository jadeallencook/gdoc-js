import type { Metadata } from 'next';

import Link from 'next/link';

import { Logo } from '@/components/app/logo';
import { SignInButton } from '@/components/app/sign-in-button';
import { HowItWorksArt } from '@/components/app/how-it-works-art';
import { loadHomepage } from '@/lib/homepage';

export const metadata: Metadata = {
    title: 'Sign in',
};

// Static: the sheet is read once, at build time. A daily deploy hook rebuilds it.
export default async function SignInPage() {
    const { headline, intro, features } = await loadHomepage();
    return (
        <main id="main" className="flex-1">
            <div className="mx-auto grid min-h-full max-w-6xl gap-12 px-4 py-10 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:items-center lg:gap-16 lg:py-20">
                <div>
                    <Logo />
                    <h1 className="mt-10 text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
                        {headline}
                    </h1>
                    <p className="mt-5 max-w-xl text-lg text-pretty whitespace-pre-line text-muted-foreground">
                        {intro}
                    </p>
                    <div className="mt-8">
                        <SignInButton />
                        <p className="mt-3 max-w-md text-sm text-muted-foreground">
                            Free and open source. We only ask to see the files
                            gdoc.js makes for you, nothing else in your Drive.
                        </p>
                        <p className="mt-3 max-w-md text-sm text-muted-foreground">
                            By signing in you agree to the{' '}
                            <Link
                                href="/terms"
                                className="underline underline-offset-4 hover:text-foreground"
                            >
                                Terms
                            </Link>{' '}
                            and{' '}
                            <Link
                                href="/privacy"
                                className="underline underline-offset-4 hover:text-foreground"
                            >
                                Privacy Policy
                            </Link>
                            .
                        </p>
                        <p className="mt-3 text-sm">
                            <Link
                                href="/history"
                                className="underline underline-offset-4 hover:text-foreground"
                            >
                                How gdoc.js started in 2016
                            </Link>
                        </p>
                    </div>
                    <ol className="mt-12 grid gap-6 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
                        {features.map((step, i) => (
                            <li
                                key={`${i}-${step.title}`}
                                className="flex gap-3 xl:block"
                            >
                                <span
                                    aria-hidden="true"
                                    className="grid size-7 shrink-0 place-items-center rounded-full bg-brand-soft text-sm font-semibold text-brand-strong xl:mb-3"
                                >
                                    {i + 1}
                                </span>
                                <div>
                                    <h2 className="font-medium">
                                        {step.title}
                                    </h2>
                                    <p className="mt-1 text-sm whitespace-pre-line text-muted-foreground">
                                        {step.description}
                                    </p>
                                </div>
                            </li>
                        ))}
                    </ol>
                </div>
                <HowItWorksArt />
            </div>
        </main>
    );
}
