import { fetchSheet, type FetchSheetOptions, type Row } from 'gdoc';

/**
 * The gdoc.dev homepage runs on gdoc: its words live in a Google Sheet that
 * Jade edits in the dashboard, and are read here at build time with the
 * library's own `fetchSheet()`. See documentation/gdoc.dev Runs on gdoc.md.
 */

export const HOMEPAGE_SHEET = '1nmBkUZvBYN49xp3SUXD07doNed230EKXSsacnpgxV4w';
/** A single-entry type: one row with `headline` and `intro`. */
export const HOMEPAGE_TAB = 'homepage';
/** A list type: one row per card, each with `title` and `description`. */
export const FEATURES_TAB = 'features';

export interface HomepageFeature {
    title: string;
    description: string;
}

export interface HomepageContent {
    headline: string;
    intro: string;
    features: HomepageFeature[];
}

/** The hard-coded copy: used whenever the sheet can't be read. */
export const FALLBACK_HOMEPAGE: HomepageContent = {
    headline: 'Your content, your Google account.',
    intro: 'A free, open-source place to write your site’s words and pick its pictures. Everything saves to a Google Sheet in your own Drive, so we never hold your content and it’s always yours.',
    features: [
        {
            title: 'Make a place for your content',
            description:
                'Add the things your site needs, like a homepage headline or a list of blog posts. You fill them in with simple forms.',
        },
        {
            title: 'It saves to a Google Sheet you own',
            description:
                'Every project is a Google Sheet in your Drive. We don’t keep a copy. If you stop using gdoc.js, it stays there and you keep editing it in Google Sheets.',
        },
        {
            title: 'Your site reads it',
            description:
                'Paste one script tag, or read it at build time with Astro or Next.js. Press Publish to rebuild.',
        },
    ],
};

type Fetcher = (sheet: string, options: FetchSheetOptions) => Promise<Row[]>;

/** Turns the two tabs into content. Empty cells keep the fallback copy. */
export function toHomepage(
    page: Row[],
    features: Row[],
    fallback: HomepageContent = FALLBACK_HOMEPAGE
): HomepageContent {
    const first = page[0] ?? {};
    const cards = features
        .map((row) => ({
            title: (row.title ?? '').trim(),
            description: (row.description ?? '').trim(),
        }))
        .filter((card) => card.title !== '');
    return {
        headline: (first.headline ?? '').trim() || fallback.headline,
        intro: (first.intro ?? '').trim() || fallback.intro,
        features: cards.length > 0 ? cards : fallback.features,
    };
}

/**
 * Reads the homepage from the sheet. Never throws: if either tab can't be
 * read, it logs a warning and returns the hard-coded copy, so a sheet
 * problem can't break the build.
 */
export async function loadHomepage(
    fetcher: Fetcher = fetchSheet,
    warn: (message: string) => void = console.warn
): Promise<HomepageContent> {
    try {
        const [page, features] = await Promise.all([
            fetcher(HOMEPAGE_SHEET, { tab: HOMEPAGE_TAB, timeout: 8000 }),
            fetcher(HOMEPAGE_SHEET, { tab: FEATURES_TAB, timeout: 8000 }),
        ]);
        return toHomepage(page, features);
    } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        warn(
            `[gdoc.dev] Couldn't read the homepage sheet, using the built-in copy. ${reason}`
        );
        return FALLBACK_HOMEPAGE;
    }
}
