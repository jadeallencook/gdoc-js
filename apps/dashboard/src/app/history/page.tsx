import type { Metadata } from 'next';
import Link from 'next/link';

import { Logo } from '@/components/app/logo';

const DESCRIPTION =
    'How gdoc.js started in 2016 as a way to let freelance clients edit their own sites in a Google Sheet, and how it became the editor at gdoc.dev.';

export const metadata: Metadata = {
    title: 'History',
    description: DESCRIPTION,
    alternates: { canonical: '/history' },
    openGraph: {
        type: 'article',
        siteName: 'gdoc.js',
        title: 'The history of gdoc.js',
        description: DESCRIPTION,
        url: '/history',
    },
    twitter: { card: 'summary_large_image' },
};

const REPO = 'https://github.com/jadeallencook/gdoc-js';

const LINK =
    'underline underline-offset-4 decoration-muted-foreground/50 hover:decoration-foreground focus-visible:rounded-sm';

interface Mention {
    quote: string;
    source: string;
    href: string;
}

// Every quote here was read at the linked page. Don't add one that wasn't.
const MENTIONS: Mention[] = [
    {
        quote: 'Pull data from a Google spreadsheet into a page on the fly.',
        source: 'JavaScript Weekly, issue 286 (June 2016)',
        href: 'https://javascriptweekly.com/issues/286',
    },
    {
        quote: 'gDoc.js is a JavaScript library which parses your public Google Spreadsheet',
        source: 'CSS Script, June 2016',
        href: 'https://www.cssscript.com/embed-google-spreadsheet-information-webpage-gdoc-js/',
    },
    {
        quote: 'It’s a quick way to a CMS.',
        source: 'Denis Bouquet, August 2016',
        href: 'https://www.denisbouquet.com/gdoc-js-using-google-spreadsheets-website-cms/',
    },
];

function Section({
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

export default function HistoryPage() {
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
                    History
                </p>
                <h1 className="mt-2 text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
                    How gdoc.js got here
                </h1>
                <p className="mt-5 text-lg leading-relaxed text-pretty text-muted-foreground">
                    A small library I wrote in a weekend in 2016, and what it
                    turned into. This is the short version, in my words.
                </p>

                <Section id="start" title="The start, in 2016">
                    <p>
                        I was building websites for freelance clients. Free
                        content management systems weren’t common yet. My
                        clients still wanted to change their own words and
                        numbers without calling me.
                    </p>
                    <p>
                        Every one of them already knew how to use a spreadsheet.
                        So I wrote{' '}
                        <a href={REPO} className={LINK}>
                            gDoc.js
                        </a>
                        : publish a Google Sheet, add an attribute to an element
                        on the page, and the sheet fills it in. The first
                        version was built on Tabletop.js and the sheet’s
                        published feed. It gave my clients more control over
                        their own content.
                    </p>
                    <p>
                        The first commit is dated May 28, 2016, and v1.0.1 was
                        done the next day.
                    </p>
                </Section>

                <Section id="reception" title="What people said">
                    <p>
                        I put it on GitHub and some people noticed. It was
                        listed in JavaScript Weekly in June 2016, and it has
                        since passed 400 stars on GitHub. A few of the things
                        people wrote:
                    </p>
                    <ul className="not-prose mt-2 space-y-4">
                        {MENTIONS.map((m) => (
                            <li key={m.href}>
                                <figure className="rounded-xl border bg-muted/50 p-5">
                                    <blockquote className="text-pretty">
                                        <p>“{m.quote}”</p>
                                    </blockquote>
                                    <figcaption className="mt-2 text-sm text-muted-foreground">
                                        <a href={m.href} className={LINK}>
                                            {m.source}
                                        </a>
                                    </figcaption>
                                </figure>
                            </li>
                        ))}
                    </ul>
                </Section>

                <Section id="between" title="The years between">
                    <p>
                        People opened issues and sent pull requests. One of
                        them, a fix for the templates plus Bower support, was
                        merged in June 2016. In October 2016 I added a way to
                        send data back into a spreadsheet, so a site could write
                        to a Sheet as well as read from one.
                    </p>
                    <p>
                        Later, Google shut down the old Sheets feed that v1
                        relied on, and it stopped working. In October 2021 I
                        tidied the repository and removed the original v1 files.
                        For a while it sat quietly, still getting the occasional
                        star.
                    </p>
                </Section>

                <Section id="today" title="gdoc.js today">
                    <p>
                        In December 2026 I rewrote it. The library is new, and
                        it reads a sheet directly with no extra dependencies.
                        Around it is the dashboard you’re looking at: sign in
                        with Google, make a project, and fill in your content
                        with simple forms.
                    </p>
                    <p>
                        Each project is a Google Sheet in your own Drive, so
                        your content is always yours and it’s still just a
                        spreadsheet if you ever leave. When you’re ready, press
                        Publish and your site rebuilds with the new words. This
                        site runs on gdoc too: the homepage text comes from a
                        sheet I edit in the dashboard.
                    </p>
                    <p>
                        It’s free and open source. You can read the code on{' '}
                        <a href={REPO} className={LINK}>
                            GitHub
                        </a>
                        .
                    </p>
                </Section>

                <p className="mt-14 border-t pt-6 text-muted-foreground">
                    Built by{' '}
                    <a
                        href="https://www.jadeallencook.com"
                        className={`${LINK} font-medium text-foreground`}
                    >
                        Jade Allen Cook
                    </a>
                </p>
            </div>
        </main>
    );
}
