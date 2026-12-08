import Link from 'next/link';

import { Logo } from '@/components/app/logo';

export const LEGAL_LINK =
    'underline underline-offset-4 decoration-muted-foreground/50 hover:decoration-foreground focus-visible:rounded-sm';

export const CONTACT_EMAIL = 'jadeallencook@protonmail.com';
export const EFFECTIVE_DATE = '2026-12-08';

/** A titled section of a plain-text legal page. Same look as /history. */
export function LegalSection({
    id,
    title,
    children,
}: {
    id: string;
    title: string;
    children: React.ReactNode;
}) {
    return (
        <section aria-labelledby={id} className="mt-12">
            <h2
                id={id}
                className="text-2xl font-semibold tracking-tight text-balance"
            >
                {title}
            </h2>
            <div className="mt-4 space-y-4 text-lg leading-relaxed text-pretty">
                {children}
            </div>
        </section>
    );
}

/** Shared frame for /privacy and /terms: logo, eyebrow, title, intro. */
export function LegalPage({
    eyebrow,
    title,
    intro,
    children,
}: {
    eyebrow: string;
    title: string;
    intro: string;
    children: React.ReactNode;
}) {
    return (
        <main id="main" className="flex-1">
            <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6 lg:py-20">
                <Link
                    href="/"
                    aria-label="gdoc.js home"
                    className="inline-flex rounded-md"
                >
                    <Logo />
                </Link>
                <p className="mt-10 text-sm font-medium text-brand-strong">
                    {eyebrow}
                </p>
                <h1 className="mt-2 text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
                    {title}
                </h1>
                <p className="mt-5 text-lg leading-relaxed text-pretty text-muted-foreground">
                    {intro}
                </p>
                <p className="mt-3 text-sm text-muted-foreground">
                    Effective{' '}
                    <time dateTime={EFFECTIVE_DATE}>{EFFECTIVE_DATE}</time>
                </p>
                {children}
                <p className="mt-14 border-t pt-6 text-muted-foreground">
                    Questions? Email{' '}
                    <a
                        href={`mailto:${CONTACT_EMAIL}`}
                        className={`${LEGAL_LINK} font-medium text-foreground`}
                    >
                        {CONTACT_EMAIL}
                    </a>
                    . Built by{' '}
                    <a
                        href="https://www.jadeallencook.com"
                        className={`${LEGAL_LINK} font-medium text-foreground`}
                    >
                        Jade Allen Cook
                    </a>
                </p>
            </div>
        </main>
    );
}
