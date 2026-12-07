/**
 * The Drive v3 and Sheets v4 requests the Sheets store makes, as plain
 * data, plus the reader for a spreadsheet response. Pure functions, so the
 * tests can check every URL and body without a network.
 *
 * Only the `drive.file` scope is needed: every file here was made by
 * gdoc.js, and Drive only ever shows us those.
 */

import type { Tab } from '../content/sheet-layout';
import type { GoogleRequest } from './api';

export const DRIVE_API = 'https://www.googleapis.com/drive/v3';
export const SHEETS_API = 'https://sheets.googleapis.com/v4/spreadsheets';
export const SPREADSHEET_MIME = 'application/vnd.google-apps.spreadsheet';

/** The private Drive tag that marks a file as a gdoc.js project. */
export const PROJECT_TAG = { key: 'gdoc', value: 'project' } as const;
/** Drive app property keys. Only gdoc.js can read them. */
export const PROP_SITE = 'site';
export const PROP_HOOK = 'hook';
/** Drive's limit for one app property: key plus value, in UTF-8 bytes. */
export const APP_PROPERTY_LIMIT = 124;

export const SHEET_SUFFIX = ' (gdoc.js)';

/** Grid size for new tabs. Sheets' own default. */
export const DEFAULT_ROWS = 1000;
export const DEFAULT_COLUMNS = 26;

/* ---------- Names ---------- */

/** "Sunrise Bakery" → "Sunrise Bakery (gdoc.js)", the file name in Drive. */
export function sheetTitle(name: string): string {
    return `${name.trim()}${SHEET_SUFFIX}`;
}

/** The project name from the file name. Renamed files keep their whole name. */
export function projectName(title: string): string {
    const name = title.endsWith(SHEET_SUFFIX)
        ? title.slice(0, -SHEET_SUFFIX.length)
        : title;
    return name.trim() || title;
}

/** True when the property fits in Drive's 124-byte limit. */
export function fitsAppProperty(key: string, value: string): boolean {
    return new TextEncoder().encode(key + value).length <= APP_PROPERTY_LIMIT;
}

/* ---------- Drive ---------- */

export interface DriveFile {
    id: string;
    name: string;
    createdTime?: string;
    modifiedTime?: string;
    trashed?: boolean;
    appProperties?: Record<string, string>;
}

const FILE_FIELDS = 'id,name,createdTime,modifiedTime,trashed,appProperties';

/** Our projects: tagged spreadsheets that aren't in the trash, newest first. */
export function listProjectsRequest(pageToken?: string): GoogleRequest {
    const q = [
        `appProperties has { key='${PROJECT_TAG.key}' and value='${PROJECT_TAG.value}' }`,
        `mimeType='${SPREADSHEET_MIME}'`,
        'trashed=false',
    ].join(' and ');
    const params = new URLSearchParams({
        q,
        spaces: 'drive',
        orderBy: 'modifiedTime desc',
        pageSize: '100',
        fields: `nextPageToken,files(${FILE_FIELDS})`,
    });
    if (pageToken) params.set('pageToken', pageToken);
    return { method: 'GET', url: `${DRIVE_API}/files?${params}` };
}

export function getFileRequest(fileId: string): GoogleRequest {
    return {
        method: 'GET',
        url: `${DRIVE_API}/files/${encodeURIComponent(fileId)}?fields=${FILE_FIELDS}`,
    };
}

/**
 * Makes an empty spreadsheet in the person's Drive, already tagged as a
 * project, so it shows in their list even if setting up its tabs fails.
 */
export function createFileRequest(
    name: string,
    appProperties: Record<string, string>
): GoogleRequest {
    return {
        method: 'POST',
        url: `${DRIVE_API}/files?fields=${FILE_FIELDS}`,
        body: {
            name: sheetTitle(name),
            mimeType: SPREADSHEET_MIME,
            appProperties: {
                [PROJECT_TAG.key]: PROJECT_TAG.value,
                ...appProperties,
            },
        },
    };
}

/** Renames the file or changes app properties. A property set to null is removed. */
export function updateFileRequest(
    fileId: string,
    patch: { name?: string; appProperties?: Record<string, string | null> }
): GoogleRequest {
    return {
        method: 'PATCH',
        url: `${DRIVE_API}/files/${encodeURIComponent(fileId)}?fields=${FILE_FIELDS}`,
        body: patch,
    };
}

export interface DrivePermission {
    id: string;
    type: string;
    role: string;
}

export function listPermissionsRequest(fileId: string): GoogleRequest {
    return {
        method: 'GET',
        url: `${DRIVE_API}/files/${encodeURIComponent(fileId)}/permissions?fields=permissions(id,type,role)`,
    };
}

/** "Anyone with the link can view", not findable in search. What the library needs. */
export function shareByLinkRequest(fileId: string): GoogleRequest {
    return {
        method: 'POST',
        url: `${DRIVE_API}/files/${encodeURIComponent(fileId)}/permissions?fields=id`,
        body: { type: 'anyone', role: 'reader', allowFileDiscovery: false },
    };
}

/* ---------- Sheets: reading ---------- */

export interface SheetTab {
    sheetId: number;
    title: string;
    index: number;
    hidden: boolean;
    rowCount: number;
    columnCount: number;
    /** Every row with something in it, header first. Trailing blank rows are cut. */
    values: string[][];
}

export interface Spreadsheet {
    id: string;
    title: string;
    tabs: SheetTab[];
}

/** One call for every tab's properties and cells. */
export function getSpreadsheetRequest(spreadsheetId: string): GoogleRequest {
    const fields =
        'spreadsheetId,properties.title,sheets(properties(sheetId,title,index,hidden,gridProperties(rowCount,columnCount)),data(rowData(values(formattedValue))))';
    const params = new URLSearchParams({ includeGridData: 'true', fields });
    return {
        method: 'GET',
        url: `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}?${params}`,
    };
}

interface SpreadsheetResponse {
    spreadsheetId: string;
    properties?: { title?: string };
    sheets?: {
        properties?: {
            sheetId?: number;
            title?: string;
            index?: number;
            hidden?: boolean;
            gridProperties?: { rowCount?: number; columnCount?: number };
        };
        data?: {
            rowData?: ({
                values?: ({ formattedValue?: string } | null)[];
            } | null)[];
        }[];
    }[];
}

/** Reads `spreadsheets.get` into tabs of plain strings, in tab order. */
export function parseSpreadsheet(json: unknown): Spreadsheet {
    const data = json as SpreadsheetResponse;
    const tabs: SheetTab[] = (data.sheets ?? []).map((sheet) => {
        const p = sheet.properties ?? {};
        const values = (sheet.data?.[0]?.rowData ?? []).map((row) =>
            (row?.values ?? []).map((cell) => cell?.formattedValue ?? '')
        );
        while (values.length && values.at(-1)!.every((v) => v === ''))
            values.pop();
        return {
            sheetId: p.sheetId ?? 0,
            title: p.title ?? '',
            index: p.index ?? 0,
            hidden: p.hidden ?? false,
            rowCount: p.gridProperties?.rowCount ?? DEFAULT_ROWS,
            columnCount: p.gridProperties?.columnCount ?? DEFAULT_COLUMNS,
            values,
        };
    });
    tabs.sort((a, b) => a.index - b.index);
    return {
        id: data.spreadsheetId,
        title: data.properties?.title ?? '',
        tabs,
    };
}

/* ---------- Sheets: writing (pieces of one batchUpdate) ---------- */

export type SheetsRequest = Record<string, unknown>;

export function batchUpdateRequest(
    spreadsheetId: string,
    requests: SheetsRequest[]
): GoogleRequest {
    return {
        method: 'POST',
        url: `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
        body: { requests },
    };
}

/** Pads every row to the same width with blanks, so leftover cells are cleared. */
export function padRows(rows: string[][], width: number): string[][] {
    return rows.map((row) => [
        ...row,
        ...Array<string>(Math.max(0, width - row.length)).fill(''),
    ]);
}

/**
 * Writes rows of text starting at a row, from column A. Values are stored
 * as plain strings (never parsed as numbers, dates or formulas), which is
 * what gviz reads back.
 */
export function cellsRequest(
    sheetId: number,
    rowIndex: number,
    rows: string[][]
): SheetsRequest {
    return {
        updateCells: {
            start: { sheetId, rowIndex, columnIndex: 0 },
            rows: rows.map((row) => ({
                values: row.map((value) => ({
                    userEnteredValue: { stringValue: value },
                })),
            })),
            fields: 'userEnteredValue',
        },
    };
}

/**
 * Formats the whole tab as plain text, so gviz doesn't guess types and
 * blank out cells, and typing "2026-12-05" in Sheets stays text.
 */
export function plainTextRequest(sheetId: number): SheetsRequest {
    return {
        repeatCell: {
            range: { sheetId },
            cell: { userEnteredFormat: { numberFormat: { type: 'TEXT' } } },
            fields: 'userEnteredFormat.numberFormat',
        },
    };
}

/** A warning-only guard: Sheets asks "Are you sure?" before anyone edits it. */
export function protectRequest(
    sheetId: number,
    description: string,
    headerOnly: boolean
): SheetsRequest {
    return {
        addProtectedRange: {
            protectedRange: {
                range: headerOnly
                    ? { sheetId, startRowIndex: 0, endRowIndex: 1 }
                    : { sheetId },
                description,
                warningOnly: true,
            },
        },
    };
}

export function tabProperties(
    sheetId: number,
    tab: Pick<Tab, 'name' | 'hidden'>,
    index: number,
    columns: number
) {
    return {
        sheetId,
        title: tab.name,
        index,
        hidden: tab.hidden,
        gridProperties: {
            rowCount: DEFAULT_ROWS,
            columnCount: Math.max(DEFAULT_COLUMNS, columns),
            frozenRowCount: 1,
        },
    };
}

export function addSheetRequest(
    properties: ReturnType<typeof tabProperties>
): SheetsRequest {
    return { addSheet: { properties } };
}

export function updateSheetRequest(
    properties: { sheetId: number } & Record<string, unknown>,
    fields: string
): SheetsRequest {
    return { updateSheetProperties: { properties, fields } };
}

/** Adds rows or columns at the end when the grid is too small for what we write. */
export function growRequest(
    tab: Pick<SheetTab, 'sheetId' | 'rowCount' | 'columnCount'>,
    rows: number,
    columns: number
): SheetsRequest[] {
    const out: SheetsRequest[] = [];
    if (columns > tab.columnCount)
        out.push({
            appendDimension: {
                sheetId: tab.sheetId,
                dimension: 'COLUMNS',
                length: columns - tab.columnCount,
            },
        });
    if (rows > tab.rowCount)
        out.push({
            appendDimension: {
                sheetId: tab.sheetId,
                dimension: 'ROWS',
                length: rows - tab.rowCount,
            },
        });
    return out;
}

export function insertRowRequest(
    sheetId: number,
    rowIndex: number
): SheetsRequest {
    return {
        insertDimension: {
            range: {
                sheetId,
                dimension: 'ROWS',
                startIndex: rowIndex,
                endIndex: rowIndex + 1,
            },
            inheritFromBefore: false,
        },
    };
}

export function deleteRowRequest(
    sheetId: number,
    rowIndex: number
): SheetsRequest {
    return {
        deleteDimension: {
            range: {
                sheetId,
                dimension: 'ROWS',
                startIndex: rowIndex,
                endIndex: rowIndex + 1,
            },
        },
    };
}

export function deleteSheetRequest(sheetId: number): SheetsRequest {
    return { deleteSheet: { sheetId } };
}

/** A sheet id for a new tab. Any positive 31-bit number Sheets isn't using. */
export function newSheetId(taken: Iterable<number>): number {
    const used = new Set(taken);
    let id = 0;
    while (id === 0 || used.has(id))
        id = 1 + Math.floor(Math.random() * 2_000_000_000);
    return id;
}
