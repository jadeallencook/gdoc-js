import type { Metadata } from 'next';
import Link from 'next/link';

import {
    CONTACT_EMAIL,
    LEGAL_LINK as LINK,
    LegalPage,
    LegalSection as Section,
} from '@/components/app/legal';

const DESCRIPTION =
    'What gdoc.js can see, where your content lives, and how to take access back. Your content stays in a Google Sheet in your own Drive.';

export const metadata: Metadata = {
    title: 'Privacy policy',
    description: DESCRIPTION,
    alternates: { canonical: '/privacy' },
    // The root layout hides the app from search; Google's consent screen
    // review needs this page to be public and crawlable.
    robots: { index: true, follow: true },
    openGraph: {
        type: 'article',
        siteName: 'gdoc.js',
        title: 'gdoc.js privacy policy',
        description: DESCRIPTION,
        url: '/privacy',
    },
    twitter: { card: 'summary_large_image' },
};

export default function PrivacyPage() {
    return (
        <LegalPage
            eyebrow="Privacy policy"
            title="What gdoc.js does with your data"
            intro="Short version: your content lives in your own Google Drive, not on my servers. gdoc.js is run by me, Jade Allen Cook, and this is the long version, in plain words."
        >
            <Section id="access" title="What gdoc.js can see">
                <p>
                    When you sign in with Google, gdoc.js gets your name, email
                    address and profile photo. That&rsquo;s how the app shows
                    who&rsquo;s signed in.
                </p>
                <p>
                    It also asks for one Google Drive permission, called{' '}
                    <code>drive.file</code>. That means gdoc.js can only see
                    files it created, or files you open with it. It can&rsquo;t
                    see the rest of your Drive.
                </p>
            </Section>

            <Section id="storage" title="Where your data lives">
                <p>
                    gdoc.js has no database, and no gdoc server stores your
                    content. Each project is a Google Sheet in your own Drive,
                    and the app reads and writes it straight from your browser.
                </p>
                <p>
                    A few settings are saved on that file as private app
                    properties: the project&rsquo;s tag, your site address and
                    your deploy hook address. Only the gdoc.js app can read
                    them, and only while you&rsquo;re signed in as you. They
                    aren&rsquo;t in the sheet&rsquo;s cells, so they don&rsquo;t
                    show up if the sheet is shared.
                </p>
                <p>
                    Your browser also keeps a few things on your device: your
                    theme choice, your last few Publish results, and
                    Firebase&rsquo;s sign-in session. They never leave your
                    device through gdoc.js.
                </p>
            </Section>

            <Section id="tokens" title="Your Google access token">
                <p>
                    After you sign in, Google gives your browser a short-lived
                    access token. gdoc.js keeps it in your browser&rsquo;s
                    session storage for about an hour. It&rsquo;s cleared when
                    you sign out or close the tab, and it&rsquo;s dropped when
                    it expires.
                </p>
                <p>
                    The token is only ever sent to Google, to read and write
                    your sheets. It isn&rsquo;t sent to gdoc servers and
                    isn&rsquo;t logged.
                </p>
            </Section>

            <Section id="hook" title="Your deploy hook">
                <p>
                    A deploy hook is a private web address from your hosting
                    provider, such as Vercel or Netlify. When Publish is
                    pressed, your browser sends a POST request straight to that
                    address, and it doesn&rsquo;t go through any gdoc server.
                    The request carries no cookies and no referrer.
                </p>
                <p>
                    All a hook can do is ask your host to rebuild your site. It
                    can&rsquo;t read or change your content. But anyone who has
                    the address can trigger rebuilds, so treat it like a
                    password. If it leaks, delete it in your hosting
                    provider&rsquo;s settings, make a new one, and paste the new
                    one into your project&rsquo;s settings in gdoc.js.
                </p>
            </Section>

            <Section id="public" title="Public sheets">
                <p>
                    A website that uses the gdoc script reads your sheet
                    directly from Google, so the sheet has to be shared as
                    &ldquo;anyone with the link&rdquo;. gdoc.js has a button
                    that does this, and it says so before you press it. Anything
                    in a shared sheet is public. Don&rsquo;t put secrets in it.
                    If you stop sharing it, your site stops reading it.
                </p>
            </Section>

            <Section id="third-parties" title="Other companies involved">
                <ul className="list-disc space-y-2 pl-6">
                    <li>
                        <strong>Google</strong>: sign-in, Drive and Sheets. Your
                        use of them is covered by{' '}
                        <a
                            href="https://policies.google.com/privacy"
                            className={LINK}
                        >
                            Google&rsquo;s privacy policy
                        </a>
                        .
                    </li>
                    <li>
                        <strong>Firebase</strong> (a Google service): handles
                        the sign-in itself.
                    </li>
                    <li>
                        <strong>Vercel</strong>: hosts gdoc.dev, so it sees the
                        usual web request details, like your IP address, when
                        you load a page.
                    </li>
                    <li>
                        <strong>jsDelivr</strong>: serves the gdoc script to the
                        visitors of sites that use it, from a public copy on
                        GitHub.
                    </li>
                </ul>
                <p>
                    gdoc.dev has no analytics, no advertising and no tracking
                    scripts. I don&rsquo;t sell your data or share it with
                    anyone else.
                </p>
            </Section>

            <Section id="limited-use" title="Google user data">
                <p>
                    gdoc.js&rsquo;s use and transfer to any other app of
                    information received from Google APIs will adhere to the{' '}
                    <a
                        href="https://developers.google.com/terms/api-services-user-data-policy"
                        className={LINK}
                    >
                        Google API Services User Data Policy
                    </a>
                    , including the Limited Use requirements.
                </p>
                <p>
                    In practice: the Drive and Sheets data is used only to show
                    and edit your projects for you. It isn&rsquo;t used for ads,
                    isn&rsquo;t sold, and isn&rsquo;t used to train anything. No
                    person at gdoc.js reads your content, because it never
                    reaches me.
                </p>
            </Section>

            <Section id="revoke" title="Taking access back">
                <p>
                    You can remove gdoc.js&rsquo;s access any time at{' '}
                    <a
                        href="https://myaccount.google.com/permissions"
                        className={LINK}
                    >
                        myaccount.google.com/permissions
                    </a>
                    .
                </p>
                <p>
                    &ldquo;Remove project&rdquo; in a project&rsquo;s settings
                    takes it off your list, but the sheet stays in your Drive
                    exactly as it was. To delete everything, delete the Google
                    Sheet in Drive. That removes the content and the settings
                    saved on it, and there&rsquo;s nothing left of it anywhere
                    else.
                </p>
            </Section>

            <Section id="children" title="Children">
                <p>
                    gdoc.js isn&rsquo;t for children under 13, and I don&rsquo;t
                    knowingly collect anything from them.
                </p>
            </Section>

            <Section id="changes" title="Changes and contact">
                <p>
                    If this changes, I&rsquo;ll update this page and the date at
                    the top. The page history is public in the{' '}
                    <a
                        href="https://github.com/jadeallencook/gdoc-js"
                        className={LINK}
                    >
                        GitHub repository
                    </a>
                    . Questions, or a request about your data? Email{' '}
                    <a href={`mailto:${CONTACT_EMAIL}`} className={LINK}>
                        {CONTACT_EMAIL}
                    </a>
                    .
                </p>
                <p>
                    The rules for using gdoc.js are in the{' '}
                    <Link href="/terms" className={LINK}>
                        terms
                    </Link>
                    .
                </p>
            </Section>
        </LegalPage>
    );
}
