import type { Metadata } from 'next';
import { GeistMono } from 'geist/font/mono';
import { GeistSans } from 'geist/font/sans';

import { SiteFooter } from '@/components/app/site-footer';
import { StoreProvider } from '@/components/app/store-provider';
import { ThemeProvider } from '@/components/theme-provider';
import { Toaster } from '@/components/atoms/sonner';

import './globals.css';

export const metadata: Metadata = {
    // Makes the link-preview image (app/opengraph-image.png) an absolute URL.
    metadataBase: new URL('https://www.gdoc.dev'),
    title: { default: 'gdoc.js', template: '%s | gdoc.js' },
    openGraph: {
        type: 'website',
        siteName: 'gdoc.js',
        title: 'gdoc.js: your spreadsheet is your CMS',
        description:
            'A free, open-source editor for your site’s content. Everything is saved in a Google Sheet in your own Drive.',
        url: '/',
    },
    twitter: { card: 'summary_large_image' },
    description:
        'A free, open-source editor for your site’s content. Everything is saved in a Google Sheet in your own Drive.',
    robots: { index: false },
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
    return (
        <html
            lang="en"
            className={`${GeistSans.variable} ${GeistMono.variable} h-full antialiased`}
            suppressHydrationWarning
        >
            <body className="flex min-h-full flex-col">
                <ThemeProvider
                    attribute="class"
                    defaultTheme="system"
                    enableSystem
                    disableTransitionOnChange
                >
                    <StoreProvider>
                        <a
                            href="#main"
                            className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:ring-3 focus:ring-ring"
                        >
                            Skip to content
                        </a>
                        {children}
                        <SiteFooter />
                        <Toaster position="bottom-center" />
                    </StoreProvider>
                </ThemeProvider>
            </body>
        </html>
    );
}
