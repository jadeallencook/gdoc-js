import type { ContentType, Entry, Project, ProjectSettings } from './model';

/**
 * The demo project every new prototype session starts with. Image URLs
 * point at local files in `public/demo/` so the prototype never loads
 * anything from outside.
 */

export const HOMEPAGE: ContentType = {
    id: 'type_home',
    key: 'homepage',
    label: 'Homepage',
    mode: 'single',
    fields: [
        {
            id: 'f_headline',
            key: 'headline',
            label: 'Headline',
            kind: 'text',
            required: true,
        },
        {
            id: 'f_intro',
            key: 'intro',
            label: 'Intro',
            kind: 'longText',
            required: false,
            help: 'A few sentences under the headline.',
        },
        {
            id: 'f_hero',
            key: 'hero_image',
            label: 'Hero image',
            kind: 'image',
            required: false,
        },
        {
            id: 'f_cta',
            key: 'cta',
            label: 'Button',
            kind: 'link',
            required: false,
            help: 'The one thing you want visitors to do.',
        },
    ],
};

export const BLOG_POSTS: ContentType = {
    id: 'type_posts',
    key: 'blog_posts',
    label: 'Blog posts',
    mode: 'collection',
    fields: [
        {
            id: 'f_title',
            key: 'title',
            label: 'Title',
            kind: 'text',
            required: true,
        },
        {
            id: 'f_date',
            key: 'published',
            label: 'Published',
            kind: 'date',
            required: true,
        },
        {
            id: 'f_cover',
            key: 'cover',
            label: 'Cover image',
            kind: 'image',
            required: false,
        },
        {
            id: 'f_summary',
            key: 'summary',
            label: 'Summary',
            kind: 'longText',
            required: false,
            help: 'Shows in the list of posts.',
        },
        {
            id: 'f_topic',
            key: 'topic',
            label: 'Topic',
            kind: 'select',
            required: false,
            options: ['Accessibility', 'Design', 'Engineering', 'Photography'],
        },
        {
            id: 'f_featured',
            key: 'featured',
            label: 'Featured',
            kind: 'boolean',
            required: false,
        },
    ],
};

const DAY = 86_400_000;
const at = (daysAgo: number) =>
    new Date(Date.UTC(2026, 11, 5) - daysAgo * DAY).toISOString();

export function seedProject(): {
    project: Project;
    entries: Record<string, Entry[]>;
    settings: ProjectSettings;
} {
    const project: Project = {
        id: 'jades-site',
        name: "Jade's site",
        siteUrl: 'https://jadeallencook.com',
        sheetId: '1DemoSheetIdForThePrototypeOnly_gdocjs0000',
        types: [HOMEPAGE, BLOG_POSTS],
        createdAt: at(30),
        updatedAt: at(1),
    };

    const entries: Record<string, Entry[]> = {
        [HOMEPAGE.id]: [
            {
                id: 'e_home',
                updatedAt: at(1),
                values: {
                    f_headline: 'Good design is accessible design.',
                    f_intro:
                        "I'm Jade, a software engineer who builds agentic workflows. I've spent 15 years on the frontend, and accessibility runs through all of it.",
                    f_hero: {
                        url: '/demo/hero.svg',
                        alt: 'Late afternoon light over hills, with a winding trail.',
                    },
                    f_cta: {
                        text: 'Book a call',
                        url: 'https://jadeallencook.com/contact',
                    },
                },
            },
        ],
        [BLOG_POSTS.id]: [
            {
                id: 'e_post_1',
                updatedAt: at(2),
                values: {
                    f_title: 'Your content, your Google account',
                    f_date: '2026-12-05',
                    f_cover: {
                        url: '/demo/post-1.svg',
                        alt: 'A notebook open next to a laptop.',
                    },
                    f_summary:
                        'Why I brought gdoc.js back, and why your words should live somewhere you already own.',
                    f_topic: 'Engineering',
                    f_featured: 'TRUE',
                },
            },
            {
                id: 'e_post_2',
                updatedAt: at(9),
                values: {
                    f_title: 'Alt text is writing, not a checkbox',
                    f_date: '2026-11-26',
                    f_cover: {
                        url: '/demo/post-2.svg',
                        alt: 'A camera resting on a wooden table.',
                    },
                    f_summary:
                        'How I describe photos so the people who hear them get the same story as the people who see them.',
                    f_topic: 'Accessibility',
                    f_featured: 'FALSE',
                },
            },
            {
                id: 'e_post_3',
                updatedAt: at(20),
                values: {
                    f_title: 'Shooting unstaged moments',
                    f_date: '2026-11-15',
                    f_cover: {
                        url: '/demo/post-3.svg',
                        alt: 'A dog running along a beach at sunset.',
                    },
                    f_summary:
                        'What years of lifestyle photography taught me about building products.',
                    f_topic: 'Photography',
                    f_featured: 'FALSE',
                },
            },
        ],
    };

    return {
        project,
        entries,
        settings: { deployHookUrl: '', publishes: [] },
    };
}
