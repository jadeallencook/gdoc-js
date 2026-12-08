import { ATTR, safeUrl } from 'gdoc';
import { describe, expect, it } from 'vitest';

import { keyProblem, toKey, uniqueKey } from './keys';
import { LocalContentStore, type StorageLike } from './local-store';
import { BLOG_POSTS, HOMEPAGE, seedProject } from './seed';
import { entryFromRow, headerFor, rowFor, toSheetLayout } from './sheet-layout';
import { htmlSnippet, scriptTag } from './snippets';
import { urlProblem, validateEntry } from './validate';

class MemoryStorage implements StorageLike {
    data = new Map<string, string>();
    getItem(key: string) {
        return this.data.get(key) ?? null;
    }
    setItem(key: string, value: string) {
        this.data.set(key, value);
    }
    removeItem(key: string) {
        this.data.delete(key);
    }
}

describe('keys', () => {
    it('turns labels into column names', () => {
        expect(toKey('Hero image')).toBe('hero_image');
        expect(toKey('  Café & Bar!! ')).toBe('cafe_bar');
        expect(toKey('2024 Recap')).toBe('recap');
        expect(toKey('***')).toBe('field');
    });

    it('avoids taken keys', () => {
        expect(uniqueKey('title', ['title', 'title_2'])).toBe('title_3');
    });

    it('refuses reserved and invalid keys', () => {
        expect(keyProblem('_id', [])).toMatch(/kept for gdoc/);
        expect(keyProblem('Title', [])).toMatch(/lowercase/);
        expect(keyProblem('title', ['title'])).toMatch(/already/);
        expect(keyProblem('title', [])).toBeNull();
    });
});

describe('sheet layout', () => {
    const { project, entries } = seedProject();

    it('writes companion columns for images and links, and _id last', () => {
        expect(headerFor(HOMEPAGE)).toEqual([
            'headline',
            'intro',
            'hero_image',
            'hero_image_alt',
            'cta',
            'cta_url',
            '_id',
        ]);
    });

    it('puts content tabs first and the hidden _gdoc tab last', () => {
        const tabs = toSheetLayout(project, entries);
        expect(tabs.map((t) => t.name)).toEqual([
            'homepage',
            'blog_posts',
            '_gdoc',
        ]);
        expect(tabs.at(-1)?.hidden).toBe(true);
        expect(tabs[1]?.rows).toHaveLength(3);
    });

    it('describes every field in _gdoc', () => {
        const meta = toSheetLayout(project, entries).at(-1)!;
        const fieldRows = meta.rows.filter((r) => r[5]);
        expect(fieldRows).toHaveLength(
            HOMEPAGE.fields.length + BLOG_POSTS.fields.length
        );
    });

    it('round-trips a row, even when columns move', () => {
        const entry = entries[BLOG_POSTS.id]![0]!;
        const header = headerFor(BLOG_POSTS);
        const row = rowFor(BLOG_POSTS, entry);
        const back = entryFromRow(
            BLOG_POSTS,
            [...header].reverse(),
            [...row].reverse()
        );
        expect(back.id).toBe(entry.id);
        expect(back.values.f_title).toBe(entry.values.f_title);
        expect(back.values.f_cover).toMatchObject(
            entry.values.f_cover as object
        );
    });

    it('keeps data when a field key is renamed', () => {
        const renamed = {
            ...BLOG_POSTS,
            fields: BLOG_POSTS.fields.map((f) =>
                f.id === 'f_title' ? { ...f, key: 'headline' } : f
            ),
        };
        const entry = entries[BLOG_POSTS.id]![0]!;
        expect(headerFor(renamed)[0]).toBe('headline');
        expect(rowFor(renamed, entry)[0]).toBe(entry.values.f_title);
    });
});

describe('snippets', () => {
    const { project } = seedProject();

    it('builds a script tag with the sheet and page tab', () => {
        expect(scriptTag(project, HOMEPAGE)).toContain(
            `data-sheet="${project.sheetId}" data-tab="homepage"`
        );
    });

    it('pins the script to a release tag with SRI', () => {
        const tag = scriptTag(project, HOMEPAGE);
        expect(tag).toContain('@v2.0.0/packages/gdoc/dist/gdoc.min.js');
        expect(tag).not.toContain('@master');
        expect(tag).toMatch(
            /integrity="sha384-[A-Za-z0-9+/=]+" crossorigin="anonymous"/
        );
    });

    it('binds single types directly and lists with gdoc-each', () => {
        const home = htmlSnippet(HOMEPAGE, true);
        expect(home).toContain('<h1 gdoc="headline">');
        expect(home).toContain(
            'gdoc-src="hero_image" gdoc-alt="hero_image_alt"'
        );
        expect(home).toContain('gdoc="cta" gdoc-href="cta_url"');
        const posts = htmlSnippet(BLOG_POSTS, false);
        expect(posts).toContain('<template gdoc-each="blog_posts">');
        expect(posts).toContain('gdoc-fallback');
    });

    it('only uses attributes the library reads', () => {
        const known = new Set<string>(Object.values(ATTR));
        const html = project.types
            .flatMap((type) => [
                htmlSnippet(type, true),
                htmlSnippet(type, false),
            ])
            .join('\n');
        const used = html.match(/\bgdoc(-[a-z]+)?(?==|[\s>])/g) ?? [];
        expect(used.length).toBeGreaterThan(0);
        for (const attr of used) expect(known).toContain(attr);
    });

    it('reads a single type that is not the page tab as a one-row list', () => {
        expect(htmlSnippet(HOMEPAGE, false)).toContain(
            'gdoc-each="homepage" gdoc-limit="1"'
        );
    });
});

describe('validation', () => {
    it('matches the library URL rules', () => {
        expect(urlProblem('javascript:alert(1)', 'href')).not.toBeNull();
        expect(urlProblem('mailto:hi@example.com', 'href')).toBeNull();
        expect(urlProblem('mailto:hi@example.com', 'src')).not.toBeNull();
        expect(urlProblem('/img/a.jpg', 'src')).toBeNull();
    });

    it('never accepts a URL the library would refuse', () => {
        const urls = [
            'https://example.com/a',
            '/a',
            '#top',
            'mailto:hi@example.com',
            'tel:+15555550100',
            'javascript:alert(1)',
            'data:text/html,hi',
            'vbscript:x',
            'java\tscript:alert(1)',
        ];
        for (const kind of ['href', 'src'] as const)
            for (const url of urls)
                if (urlProblem(url, kind) === null)
                    expect(safeUrl(url, kind)).not.toBeNull();
    });

    it('asks for alt text unless the image is decorative', () => {
        const field = HOMEPAGE.fields[2]!;
        expect(
            validateEntry([field], { [field.id]: { url: '/a.png', alt: '' } })
        ).toHaveProperty(`${field.id}.alt`);
        expect(
            validateEntry([field], {
                [field.id]: { url: '/a.png', alt: '', decorative: true },
            })
        ).toEqual({});
    });
});

describe('local store', () => {
    it('seeds the demo project and keeps changes', async () => {
        const storage = new MemoryStorage();
        const store = new LocalContentStore(storage, 0);
        const [demo] = await store.listProjects();
        expect(demo?.name).toBe("Jade's site");

        const created = await store.createProject({
            name: 'Bakery',
            siteUrl: '',
            template: 'starter',
        });
        expect(created.types).toHaveLength(2);

        const again = new LocalContentStore(storage, 0);
        expect(await again.listProjects()).toHaveLength(2);
    });

    it('reorders entries', async () => {
        const store = new LocalContentStore(new MemoryStorage(), 0);
        await store.moveEntry('jades-site', BLOG_POSTS.id, 'e_post_1', 1);
        const list = await store.listEntries('jades-site', BLOG_POSTS.id);
        expect(list.map((e) => e.id)).toEqual([
            'e_post_2',
            'e_post_1',
            'e_post_3',
        ]);
    });
});
