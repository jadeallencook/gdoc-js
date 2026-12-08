import type { ContentType, Field, Project } from './model';

/**
 * The "Connect your site" code: a script tag plus HTML with `gdoc`
 * attributes made from the project's fields. Everything here must match
 * what gdoc.js v2 reads (see the library's V2 notes):
 *
 * - `gdoc` text, `gdoc-href`, `gdoc-src`, `gdoc-alt`
 * - `gdoc-each="tab"` on a `<template>`, one clone per row
 * - `gdoc-fallback` on a sibling, removed once rows render
 * - page-level bindings read the script tag's `data-tab`
 *   (or the first tab when there's none)
 */

/**
 * The drop-in build, served by jsDelivr from the committed file in the
 * monorepo (packages/gdoc/dist), pinned to a release tag. Tags never move:
 * a new build is a new tag and a new SRI hash, so sites keep running the
 * exact file they installed (release steps in the library's V2 notes).
 */
export const SCRIPT_VERSION = 'v2.0.0';
export const SCRIPT_SRC = `https://cdn.jsdelivr.net/gh/jadeallencook/gdoc-js@${SCRIPT_VERSION}/packages/gdoc/dist/gdoc.min.js`;
/** sha384 of packages/gdoc/dist/gdoc.min.js at the tag. */
export const SCRIPT_INTEGRITY =
    'sha384-uN4MyY6O3nMsfzEzYSZUMRfAmy7Hq0XWgYnBRbDF7rtLbdSJ4OKDEvgbSEFMV4js';

const escapeAttr = (value: string) =>
    value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

export function scriptTag(project: Project, pageType?: ContentType): string {
    const tab = pageType ? ` data-tab="${escapeAttr(pageType.key)}"` : '';
    return `<script src="${SCRIPT_SRC}" integrity="${SCRIPT_INTEGRITY}" crossorigin="anonymous" data-sheet="${escapeAttr(project.sheetId)}"${tab} defer></script>`;
}

function fieldMarkup(
    field: Field,
    heading: string,
    isFirstText: boolean
): string[] {
    const k = escapeAttr(field.key);
    const label = escapeAttr(field.label);
    switch (field.kind) {
        case 'text':
            return isFirstText
                ? [`<${heading} gdoc="${k}">${label}</${heading}>`]
                : [`<p gdoc="${k}">${label}</p>`];
        case 'longText':
            return [
                `<!-- Line breaks show with CSS: white-space: pre-line -->`,
                `<p gdoc="${k}">${label}</p>`,
            ];
        case 'image':
            return [`<img gdoc-src="${k}" gdoc-alt="${k}_alt" src="" alt="">`];
        case 'link':
            return [
                `<a gdoc="${k}" gdoc-href="${k}_url" href="#">${label}</a>`,
            ];
        case 'date':
            return [`<time gdoc="${k}">${label}</time>`];
        case 'boolean':
            return [`<!-- ${label}: TRUE or FALSE, for your own code -->`];
        default:
            return [`<span gdoc="${k}">${label}</span>`];
    }
}

function indent(lines: string[], depth: number): string[] {
    const pad = '    '.repeat(depth);
    return lines.map((line) => pad + line);
}

/** Markup for one content type, with the field labels as fallback text. */
export function htmlSnippet(type: ContentType, onPage: boolean): string {
    const firstText = type.fields.find((f) => f.kind === 'text');
    const fieldLines = (heading: string) =>
        type.fields.flatMap((field) =>
            fieldMarkup(field, heading, field === firstText)
        );

    if (type.mode === 'single' && onPage) {
        return [`<section>`, ...indent(fieldLines('h1'), 1), `</section>`].join(
            '\n'
        );
    }

    const key = escapeAttr(type.key);
    if (type.mode === 'single') {
        // Not this page's main content: read it as a one-row list.
        return [
            `<section>`,
            `    <template gdoc-each="${key}" gdoc-limit="1">`,
            ...indent(fieldLines('h2'), 2),
            `    </template>`,
            `</section>`,
        ].join('\n');
    }

    return [
        `<ul>`,
        `    <li gdoc-fallback>${escapeAttr(type.label)} will show here.</li>`,
        `    <template gdoc-each="${key}">`,
        `        <li>`,
        `            <article>`,
        ...indent(fieldLines('h2'), 4),
        `            </article>`,
        `        </li>`,
        `    </template>`,
        `</ul>`,
    ].join('\n');
}

function camel(key: string): string {
    return key.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase());
}

export function astroSnippet(project: Project): string {
    const lines = [
        `// src/content.config.ts`,
        `import { defineCollection } from 'astro:content';`,
        `import { gdocLoader } from 'gdoc/astro';`,
        ``,
        `const sheet = '${project.sheetId}';`,
        ``,
        `export const collections = {`,
        ...project.types.map(
            (type) =>
                `    ${camel(type.key)}: defineCollection({ loader: gdocLoader({ sheet, tab: '${type.key}' }) }),`
        ),
        `};`,
    ];
    return lines.join('\n');
}

export function nextSnippet(project: Project): string {
    const collection =
        project.types.find((t) => t.mode === 'collection') ?? project.types[0];
    const tab = collection?.key ?? 'posts';
    return [
        `// app/page.tsx (read once at build, then rebuilt by Publish)`,
        `import { fetchSheet } from 'gdoc';`,
        ``,
        `export default async function Page() {`,
        `    const rows = await fetchSheet('${project.sheetId}', { tab: '${tab}' });`,
        `    return <pre>{JSON.stringify(rows, null, 4)}</pre>;`,
        `}`,
    ].join('\n');
}
