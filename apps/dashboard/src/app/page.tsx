import type { Metadata } from 'next';

import { Logo } from '@/components/app/logo';
import { SignInButton } from '@/components/app/sign-in-button';
import { HowItWorksArt } from '@/components/app/how-it-works-art';

export const metadata: Metadata = {
    title: 'Sign in',
};

const STEPS = [
    {
        title: 'Make a place for your content',
        body: 'Add the things your site needs, like a homepage headline or a list of blog posts. You fill them in with simple forms.',
    },
    {
        title: 'It saves to a Google Sheet you own',
        body: 'Every project is a Google Sheet in your Drive. We don’t keep a copy. If you stop using gdoc.js, it stays there and you keep editing it in Google Sheets.',
    },
    {
        title: 'Your site reads it',
        body: 'Paste one script tag, or read it at build time with Astro or Next.js. Press Publish to rebuild.',
    },
];

export default function SignInPage() {
    return (
        <main id="main" className="flex-1">
            <div className="mx-auto grid min-h-full max-w-6xl gap-12 px-4 py-10 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:items-center lg:gap-16 lg:py-20">
                <div>
                    <Logo />
                    <h1 className="mt-10 text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
                        Your content, your Google account.
                    </h1>
                    <p className="mt-5 max-w-xl text-lg text-pretty text-muted-foreground">
                        A free, open-source place to write your site’s words and
                        pick its pictures. Everything saves to a Google Sheet in
                        your own Drive, so we never hold your content and it’s
                        always yours.
                    </p>
                    <div className="mt-8">
                        <SignInButton />
                        <p className="mt-3 max-w-md text-sm text-muted-foreground">
                            Free and open source. We only ask to see the files
                            gdoc.js makes for you, nothing else in your Drive.
                        </p>
                    </div>
                    <ol className="mt-12 grid gap-6 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
                        {STEPS.map((step, i) => (
                            <li
                                key={step.title}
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
                                    <p className="mt-1 text-sm text-muted-foreground">
                                        {step.body}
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
