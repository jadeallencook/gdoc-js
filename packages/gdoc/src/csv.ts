/**
 * A small RFC 4180 CSV parser, written for the CSV that Google's gviz
 * endpoint returns (every value quoted, `\n` line breaks), but correct for
 * any RFC 4180 input:
 *
 * - fields may be quoted; a doubled quote (`""`) inside quotes is one `"`
 * - quoted fields may contain commas, `\n`, `\r\n` and `\r`
 * - records end at `\r\n`, `\n` or `\r`
 * - one trailing line break does not create an empty record
 * - a leading UTF-8 byte order mark is ignored
 *
 * It is lenient with malformed input instead of throwing: a stray quote in
 * an unquoted field is kept as text, text after a closing quote is appended,
 * and an unterminated quoted field runs to the end of the input.
 */
export function parseCSV(text: string): string[][] {
    const rows: string[][] = [];
    let row: string[] = [];
    let field = '';
    let inQuotes = false;
    // True once the current record has any content, so a trailing line
    // break (or an empty input) doesn't produce a phantom empty record.
    let rowStarted = false;
    let i = text.charCodeAt(0) === 0xfeff ? 1 : 0;
    const n = text.length;

    while (i < n) {
        const ch = text[i];

        if (inQuotes) {
            if (ch === '"') {
                if (text[i + 1] === '"') {
                    field += '"';
                    i += 2;
                    continue;
                }
                inQuotes = false;
                i++;
                continue;
            }
            field += ch;
            i++;
            continue;
        }

        if (ch === '"' && field === '') {
            inQuotes = true;
            rowStarted = true;
            i++;
        } else if (ch === ',') {
            row.push(field);
            field = '';
            rowStarted = true;
            i++;
        } else if (ch === '\r' || ch === '\n') {
            row.push(field);
            rows.push(row);
            row = [];
            field = '';
            rowStarted = false;
            i += ch === '\r' && text[i + 1] === '\n' ? 2 : 1;
        } else {
            field += ch;
            rowStarted = true;
            i++;
        }
    }

    if (rowStarted) {
        row.push(field);
        rows.push(row);
    }
    return rows;
}

/** One row of a sheet, keyed by its column header. */
export type Row = Record<string, string>;

/**
 * Turns parsed CSV into objects keyed by the header row.
 *
 * Headers are trimmed. Columns with an empty header are skipped, and if a
 * header repeats, the first column with that name wins. Short rows get `''`
 * for missing cells. Rows where every cell is empty are dropped (Sheets
 * exports trailing blank rows when a range was once used).
 */
export function toRows(table: string[][]): Row[] {
    const [header, ...body] = table;
    if (!header) return [];
    const keys = header.map((h) => h.trim());
    const out: Row[] = [];
    for (const cells of body) {
        if (cells.every((c) => c === '')) continue;
        // A null prototype, so headers like `__proto__` or `constructor`
        // are ordinary keys.
        const row: Row = Object.create(null);
        keys.forEach((key, index) => {
            if (key === '' || Object.prototype.hasOwnProperty.call(row, key))
                return;
            row[key] = cells[index] ?? '';
        });
        out.push(row);
    }
    return out;
}
