import { ID_COLUMN, META_TAB } from './keys';
import {
    emptyValue,
    FIELD_KINDS,
    isImageValue,
    isLinkValue,
    type ContentType,
    type Entry,
    type Field,
    type FieldKind,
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

/* ---------- Reading `_gdoc` back, and rewriting a tab ---------- */

function isFieldKind(kind: string): kind is FieldKind {
    return (FIELD_KINDS as readonly string[]).includes(kind);
}

/**
 * Turns the `_gdoc` tab back into content types: the inverse of
 * `metaRows()`. Columns are found by name, so it still works if someone
 * moves them. Types keep the order of their rows; fields are sorted by
 * `order`. Rows for an unknown type id, and blank rows, are skipped.
 */
export function typesFromMeta(
    header: string[],
    rows: string[][]
): ContentType[] {
    const col = (name: (typeof META_HEADER)[number]) => header.indexOf(name);
    const at = (row: string[], name: (typeof META_HEADER)[number]) => {
        const i = col(name);
        return i === -1 ? '' : (row[i] ?? '').trim();
    };
    const types: ContentType[] = [];
    const byId = new Map<string, ContentType>();
    const order = new Map<Field, number>();
    for (const row of rows) {
        const typeId = at(row, 'type_id');
        if (!typeId) continue;
        const fieldId = at(row, 'field_id');
        if (!fieldId) {
            if (byId.has(typeId)) continue;
            const type: ContentType = {
                id: typeId,
                key: at(row, 'type_key'),
                label: at(row, 'type_label') || at(row, 'type_key'),
                mode: at(row, 'mode') === 'single' ? 'single' : 'collection',
                fields: [],
            };
            byId.set(typeId, type);
            types.push(type);
        }
    }
    for (const row of rows) {
        const fieldId = at(row, 'field_id');
        const type = byId.get(at(row, 'type_id'));
        if (!fieldId || !type) continue;
        const kindText = at(row, 'kind');
        const kind: FieldKind = isFieldKind(kindText) ? kindText : 'text';
        const options = at(row, 'options');
        const help = at(row, 'help');
        const field: Field = {
            id: fieldId,
            key: at(row, 'field_key'),
            label: at(row, 'label') || at(row, 'field_key'),
            kind,
            required: at(row, 'required').toUpperCase() === 'TRUE',
        };
        if (help) field.help = help;
        if (kind === 'select')
            field.options = options ? options.split('|') : [];
        order.set(field, Number(at(row, 'order')) || Number.MAX_SAFE_INTEGER);
        type.fields.push(field);
    }
    for (const type of types)
        type.fields.sort((a, b) => order.get(a)! - order.get(b)!);
    return types;
}

/**
 * Rewrites a content tab for a type: its columns first, then any columns
 * someone added by hand in Google Sheets (kept, so their data stays), then
 * `_id`. Values move with their field, so key renames, new fields and
 * reordered fields all keep the content. Columns of fields that were
 * removed from the type are dropped.
 *
 * `before` is the type as the sheet has it now (null for a new tab).
 * Returns the header and the rows. Rows that had no `_id` get one made
 * from their row number, so they can still be found later.
 */
export function rebuildTab(
    before: ContentType | null,
    after: ContentType,
    header: string[],
    rows: string[][]
): { header: string[]; rows: string[][] } {
    const known = new Set([
        ...(before ? headerFor(before) : []),
        ...headerFor(after),
    ]);
    const extra = header.filter((name) => name && !known.has(name));
    const ours = headerFor(after).slice(0, -1);
    const nextHeader = [...ours, ...extra, ID_COLUMN];
    const nextRows = rows.map((row, i) => {
        const entry = entryFromRow(before ?? after, header, row);
        const id = entry.id || rowId(i);
        const cells = rowFor(after, { ...entry, id }).slice(0, -1);
        const extras = extra.map((name) => row[header.indexOf(name)] ?? '');
        return [...cells, ...extras, id];
    });
    return { header: nextHeader, rows: nextRows };
}

/**
 * The id for a row typed into the sheet by hand, with no `_id`: from its
 * position among the entries (0 is the first row under the header).
 */
export function rowId(index: number): string {
    return `row-${index + 2}`;
}

/**
 * One entry's row, laid onto the header the tab really has. Our columns
 * get the entry's values; columns we don't know keep what `existing` had.
 */
export function rowOntoHeader(
    type: ContentType,
    header: string[],
    entry: Entry,
    existing: string[] = []
): string[] {
    const names = headerFor(type);
    const cells = rowFor(type, entry);
    const ours = new Map(names.map((name, i) => [name, cells[i] ?? '']));
    return header.map((name, i) => ours.get(name) ?? existing[i] ?? '');
}
