/**
 * The dashboard's content model, as people see it: projects hold content
 * types, content types hold fields, and entries fill those fields in.
 *
 * How this maps onto the Google Sheet (one tab per content type, one
 * column per field, one row per entry, plus the hidden `_gdoc` tab) lives
 * in `sheet-layout.ts`. Nothing in this folder imports React or Next, so
 * the real Google Sheets store can reuse all of it.
 */

export const FIELD_KINDS = [
    'text',
    'longText',
    'image',
    'link',
    'date',
    'boolean',
    'number',
    'select',
] as const;

export type FieldKind = (typeof FIELD_KINDS)[number];

export interface Field {
    /** Stable id. Never shown, never changes, survives renames. */
    id: string;
    /**
     * The column name in the sheet and the name sites use
     * (`gdoc="title"`). Set from the label when the field is created and
     * kept when the label changes, so renaming never breaks a site.
     */
    key: string;
    /** What people see in the form, e.g. "Hero image". */
    label: string;
    kind: FieldKind;
    required: boolean;
    /** Optional hint under the input. */
    help?: string;
    /** Choices for `select` fields. */
    options?: string[];
}

/** `single`: exactly one entry (a homepage). `collection`: a list (blog posts). */
export type TypeMode = 'single' | 'collection';

export interface ContentType {
    id: string;
    /** The tab name in the sheet and in `gdoc-each="..."`. */
    key: string;
    label: string;
    mode: TypeMode;
    fields: Field[];
}

/** Image fields store a URL and alt text; link fields store text and a URL. */
export interface ImageValue {
    url: string;
    alt: string;
    /**
     * Decorative images get an empty alt on purpose. Not stored in the
     * sheet: an image with a URL and an empty `_alt` cell reads back as
     * decorative.
     */
    decorative?: boolean;
}
export interface LinkValue {
    text: string;
    url: string;
}
export type FieldValue = string | ImageValue | LinkValue;

export interface Entry {
    id: string;
    /** Keyed by field id, not key, so renaming a key never loses data. */
    values: Record<string, FieldValue>;
    updatedAt: string;
}

export interface Project {
    id: string;
    name: string;
    /** The site's address, if they have one yet. */
    siteUrl: string;
    /** The Google Sheet behind the project. */
    sheetId: string;
    types: ContentType[];
    createdAt: string;
    updatedAt: string;
}

export interface ProjectSummary {
    id: string;
    name: string;
    siteUrl: string;
    /** Null when the sheet couldn't be read just now. */
    typeCount: number | null;
    entryCount: number | null;
    updatedAt: string;
}

/** The Google Sheet's address in Google Sheets. */
export function sheetEditUrl(sheetId: string): string {
    return `https://docs.google.com/spreadsheets/d/${encodeURIComponent(sheetId)}/edit`;
}

/**
 * Whether sites can read the sheet. The library reads it through Google's
 * public gviz endpoint, which needs "Anyone with the link can view".
 * `unknown` when Google wouldn't tell us.
 */
export type SharingState = 'link' | 'private' | 'unknown';

/**
 * Never in the sheet: the sheet is readable by anyone with the link, and a
 * deploy hook URL is a secret. The Sheets store keeps the hook in the Drive
 * file's private app properties (only gdoc.js can read them) and the
 * publish history in this browser.
 */
export interface ProjectSettings {
    deployHookUrl: string;
    publishes: PublishRecord[];
}

export interface PublishRecord {
    at: string;
    ok: boolean;
    message: string;
}

export const KIND_LABELS: Record<FieldKind, string> = {
    text: 'Text',
    longText: 'Long text',
    image: 'Image',
    link: 'Link',
    date: 'Date',
    boolean: 'Yes or no',
    number: 'Number',
    select: 'Choice',
};

export const KIND_DESCRIPTIONS: Record<FieldKind, string> = {
    text: 'A short line, like a title or a name.',
    longText: 'Paragraphs, like a post or a bio.',
    image: 'A picture from a web address, with alt text.',
    link: 'Link text and where it goes.',
    date: 'A day, like when a post went up.',
    boolean: 'A switch, like "Show on homepage".',
    number: 'A number, like a price.',
    select: 'One option from a list you set.',
};

export function emptyValue(field: Field): FieldValue {
    if (field.kind === 'image') return { url: '', alt: '' };
    if (field.kind === 'link') return { text: '', url: '' };
    if (field.kind === 'boolean') return 'FALSE';
    return '';
}

export function isImageValue(
    value: FieldValue | undefined
): value is ImageValue {
    return typeof value === 'object' && value !== null && 'alt' in value;
}

export function isLinkValue(value: FieldValue | undefined): value is LinkValue {
    return typeof value === 'object' && value !== null && 'text' in value;
}

/** The text that names an entry in lists: its first filled-in text field. */
export function entryTitle(type: ContentType, entry: Entry): string {
    for (const field of type.fields) {
        if (field.kind !== 'text') continue;
        const value = entry.values[field.id];
        if (typeof value === 'string' && value.trim()) return value.trim();
    }
    return 'Untitled';
}
