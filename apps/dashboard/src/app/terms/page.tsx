import type { Metadata } from 'next';
import Link from 'next/link';

import {
    LEGAL_LINK as LINK,
    LegalPage,
    LegalSection as Section,
} from '@/components/app/legal';

const DESCRIPTION =
    'The short terms for using gdoc.js: free, open source, provided as is, and your content stays yours.';

export const metadata: Metadata = {
    title: 'Terms of service',
    description: DESCRIPTION,
    alternates: { canonical: '/terms' },
    robots: { index: true, follow: true },
    openGraph: {
        type: 'article',
        siteName: 'gdoc.js',
        title: 'gdoc.js terms of service',
        description: DESCRIPTION,
        url: '/terms',
    },
    twitter: { card: 'summary_large_image' },
};

export default function TermsPage() {
    return (
        <LegalPage
            eyebrow="Terms of service"
            title="Terms for using gdoc.js"
            intro="gdoc.js is a free tool I make and run, Jade Allen Cook. By signing in or using it, you agree to these terms."
        >
            <Section id="service" title="What this is">
                <p>
                    gdoc.js is a free, open-source editor for content kept in
                    Google Sheets, plus a small script that reads those sheets
                    on your site. The code is under the{' '}
                    <a
                        href="https://github.com/jadeallencook/gdoc-js/blob/master/LICENSE"
                        className={LINK}
                    >
                        MIT license
                    </a>
                    . What happens to your data is in the{' '}
                    <Link href="/privacy" className={LINK}>
                        privacy policy
                    </Link>
                    .
                </p>
            </Section>

            <Section id="content" title="Your content is yours">
                <p>
                    Your projects are Google Sheets in your own Drive, and you
                    own them. You&rsquo;re responsible for what you put in them,
                    for who you share them with, and for keeping your own
                    backups. A sheet shared with &ldquo;anyone with the
                    link&rdquo; is public.
                </p>
            </Section>

            <Section id="use" title="Acceptable use">
                <p>
                    Please don&rsquo;t use gdoc.js to break the law, to harm
                    others, to spread malware, or to attack, overload or probe
                    gdoc.dev or anyone else&rsquo;s service. Don&rsquo;t try to
                    get at other people&rsquo;s data.
                </p>
                <p>
                    I can block access to gdoc.dev for anyone who does, and I
                    may change or shut the service down. Because your content is
                    in your own Drive, you keep it either way.
                </p>
            </Section>

            <Section id="google" title="Google's terms also apply">
                <p>
                    gdoc.js works through your Google account, so{' '}
                    <a
                        href="https://policies.google.com/terms"
                        className={LINK}
                    >
                        Google&rsquo;s terms
                    </a>{' '}
                    apply to your use of Google sign-in, Drive and Sheets too.
                </p>
            </Section>

            <Section id="warranty" title="No warranty">
                <p>
                    gdoc.js is provided &ldquo;as is&rdquo;, without warranty of
                    any kind, express or implied. It may have bugs, go down, or
                    change. I don&rsquo;t promise it will fit your needs or
                    always be available.
                </p>
            </Section>

            <Section id="liability" title="Limit of liability">
                <p>
                    To the extent the law allows, I&rsquo;m not liable for any
                    lost data, lost income, or other damages that come from
                    using gdoc.js, even if I was told it could happen. Since
                    it&rsquo;s free, if I&rsquo;m found liable anyway,
                    it&rsquo;s capped at what you paid me, which is zero.
                </p>
            </Section>

            <Section id="changes" title="Changes">
                <p>
                    I may update these terms. The date at the top says when, and
                    the history is public in the{' '}
                    <a
                        href="https://github.com/jadeallencook/gdoc-js"
                        className={LINK}
                    >
                        GitHub repository
                    </a>
                    . Continuing to use gdoc.js after a change means you accept
                    it.
                </p>
            </Section>
        </LegalPage>
    );
}
