import { ID_COLUMN, META_TAB } from './keys';
import {
    emptyValue,
    isImageValue,
    isLinkValue,
    type ContentType,
    type Entry,
    type Field,
    type Project,
} from './model';

/**
 * How a project becomes a Google Sheet that gdoc.js can read.
 *
 * - One tab per content type, named by its key (`blog_posts`).
 * - Row 1 is the header: one column per field key. The library matches
 *   these names exactly (`gdoc="title"`).
 * - Image fields add an `<key>_alt` column and link fields a `<key>_url`
 *   column, read with `gdoc-alt` and `gdoc-href`. No v1 `key:attr`
 *   columns are written, so sites work with the compat layer off.
 * - Each entry is a row, in display order (`gdoc-each` renders rows in
 *   order). A single type has exactly one row.
 * - An `_id` column at the end keeps entries matched when someone edits
 *   or sorts the sheet in Google Sheets.
 * - The `_gdoc` tab, last and hidden, describes the fields: labels,
 *   kinds, order, required, help, options. It must never be the first
 *   tab, because the library reads the first tab by default.
 *
 * The real store writes this with the Sheets API; tests cover it so the
 * mock and the real store agree.
 */

export interface Column {
    /** The header cell. */
    name: string;
    field: Field;
    part: 'value' | 'alt' | 'url' | 'text';
}

export interface Tab {
    name: string;
    hidden: boolean;
    header: string[];
    rows: string[][];
}

export const META_HEADER = [
    'schema',
    'type_id',
    'type_key',
    'type_label',
    'mode',
    'field_id',
    'field_key',
    'label',
    'kind',
    'required',
    'help',
    'options',
    'order',
] as const;

export const SCHEMA_VERSION = '1';

/** The sheet columns a field writes, in order. */
export function columnsFor(field: Field): Column[] {
    switch (field.kind) {
        case 'image':
            return [
                { name: field.key, field, part: 'url' },
                { name: `${field.key}_alt`, field, part: 'alt' },
            ];
        case 'link':
            return [
                { name: field.key, field, part: 'text' },
                { name: `${field.key}_url`, field, part: 'url' },
            ];
        default:
            return [{ name: field.key, field, part: 'value' }];
    }
}

export function headerFor(type: ContentType): string[] {
    return [...type.fields.flatMap(columnsFor).map((c) => c.name), ID_COLUMN];
}

function cell(column: Column, entry: Entry): string {
    const value = entry.values[column.field.id] ?? emptyValue(column.field);
    if (column.part === 'value') return typeof value === 'string' ? value : '';
    if (isImageValue(value))
        return column.part === 'alt' ? value.alt : value.url;
    if (isLinkValue(value))
        return column.part === 'url' ? value.url : value.text;
    return '';
}

export function rowFor(type: ContentType, entry: Entry): string[] {
    const columns = type.fields.flatMap(columnsFor);
    return [...columns.map((c) => cell(c, entry)), entry.id];
}

export function metaRows(types: ContentType[]): string[][] {
    const rows: string[][] = [];
    for (const type of types) {
        rows.push([
            SCHEMA_VERSION,
            type.id,
            type.key,
            type.label,
            type.mode,
            '',
            '',
            '',
            '',
            '',
            '',
            '',
            '',
        ]);
        type.fields.forEach((field, index) => {
            rows.push([
                SCHEMA_VERSION,
                type.id,
                type.key,
                '',
                '',
                field.id,
                field.key,
                field.label,
                field.kind,
                field.required ? 'TRUE' : 'FALSE',
                field.help ?? '',
                (field.options ?? []).join('|'),
                String(index + 1),
            ]);
        });
    }
    return rows;
}

/** The whole spreadsheet for a project: content tabs first, `_gdoc` last. */
export function toSheetLayout(
    project: Project,
    entries: Record<string, Entry[]>
): Tab[] {
    const tabs: Tab[] = project.types.map((type) => {
        const list = entries[type.id] ?? [];
        const rows = (type.mode === 'single' ? list.slice(0, 1) : list).map(
            (entry) => rowFor(type, entry)
        );
        return { name: type.key, hidden: false, header: headerFor(type), rows };
    });
    tabs.push({
        name: META_TAB,
        hidden: true,
        header: [...META_HEADER],
        rows: metaRows(project.types),
    });
    return tabs;
}

/** Reads a row back into entry values. Missing columns come back empty. */
export function entryFromRow(
    type: ContentType,
    header: string[],
    row: string[]
): Entry {
    const at = (name: string) => {
        const i = header.indexOf(name);
        return i === -1 ? '' : (row[i] ?? '');
    };
    const values: Entry['values'] = {};
    for (const field of type.fields) {
        if (field.kind === 'image') {
            const url = at(field.key);
            const alt = at(`${field.key}_alt`);
            values[field.id] = { url, alt, decorative: Boolean(url) && !alt };
        } else if (field.kind === 'link')
            values[field.id] = {
                text: at(field.key),
                url: at(`${field.key}_url`),
            };
        else values[field.id] = at(field.key);
    }
    return { id: at(ID_COLUMN), values, updatedAt: '' };
}
