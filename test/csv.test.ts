import { describe, expect, it } from 'vitest';
import { parseCSV, toRows } from '../src/csv';

describe('parseCSV', () => {
    it('parses plain unquoted fields', () => {
        expect(parseCSV('a,b,c\n1,2,3')).toEqual([
            ['a', 'b', 'c'],
            ['1', '2', '3'],
        ]);
    });

    it('strips quotes from quoted fields (the gviz format)', () => {
        expect(parseCSV('"title","body"\n"Hello","World"')).toEqual([
            ['title', 'body'],
            ['Hello', 'World'],
        ]);
    });

    it('unescapes doubled quotes inside quoted fields', () => {
        expect(parseCSV('"She said ""hi""","""",""""""')).toEqual([
            ['She said "hi"', '"', '""'],
        ]);
    });

    it('keeps commas inside quoted fields', () => {
        expect(parseCSV('"a, b",c')).toEqual([['a, b', 'c']]);
    });

    it('keeps line breaks inside quoted fields', () => {
        expect(parseCSV('"line 1\nline 2","x\r\ny","p\rq"\n1,2,3')).toEqual([
            ['line 1\nline 2', 'x\r\ny', 'p\rq'],
            ['1', '2', '3'],
        ]);
    });

    it('handles \\r\\n, \\n and lone \\r record separators', () => {
        expect(parseCSV('a,b\r\n1,2\n3,4\r5,6')).toEqual([
            ['a', 'b'],
            ['1', '2'],
            ['3', '4'],
            ['5', '6'],
        ]);
    });

    it('does not leave a trailing \\r on the last field', () => {
        const rows = parseCSV('"a","b"\r\n"1","2"\r\n');
        expect(rows).toEqual([
            ['a', 'b'],
            ['1', '2'],
        ]);
    });

    it('ignores one trailing newline', () => {
        expect(parseCSV('a,b\n1,2\n')).toEqual([
            ['a', 'b'],
            ['1', '2'],
        ]);
        expect(parseCSV('a,b\r\n')).toEqual([['a', 'b']]);
    });

    it('keeps a blank line in the middle as a record with one empty field', () => {
        expect(parseCSV('a\n\nb')).toEqual([['a'], [''], ['b']]);
    });

    it('keeps empty cells, quoted or not', () => {
        expect(parseCSV('a,,c\n"",,""\n,')).toEqual([
            ['a', '', 'c'],
            ['', '', ''],
            ['', ''],
        ]);
    });

    it('returns no records for empty input', () => {
        expect(parseCSV('')).toEqual([]);
        expect(parseCSV('\n')).toEqual([['']]);
    });

    it('treats a lone "" as one empty field', () => {
        expect(parseCSV('""')).toEqual([['']]);
    });

    it('ignores a UTF-8 byte order mark', () => {
        expect(parseCSV('﻿"title"\n"x"')).toEqual([['title'], ['x']]);
    });

    it('keeps unicode and emoji intact', () => {
        expect(parseCSV('"café","🎉 party"')).toEqual([['café', '🎉 party']]);
    });

    it('keeps leading and trailing spaces in cells', () => {
        expect(parseCSV(' a ,"b "')).toEqual([[' a ', 'b ']]);
    });

    describe('malformed input (lenient, never throws)', () => {
        it('keeps a stray quote inside an unquoted field', () => {
            expect(parseCSV('5" screen,x')).toEqual([['5" screen', 'x']]);
        });

        it('appends text after a closing quote', () => {
            expect(parseCSV('"a"b,c')).toEqual([['ab', 'c']]);
        });

        it('runs an unterminated quoted field to the end', () => {
            expect(parseCSV('"open,\nstill open')).toEqual([
                ['open,\nstill open'],
            ]);
        });
    });

    it('parses a realistic gviz response', () => {
        const csv =
            '"title","header","header:style","dl-link:href"\n' +
            '"gDoc.js - Google Spreadsheet CMS","Welcome,","font-weight: 100;","https://github.com/jadeallencook/gDoc.js"';
        expect(parseCSV(csv)).toEqual([
            ['title', 'header', 'header:style', 'dl-link:href'],
            [
                'gDoc.js - Google Spreadsheet CMS',
                'Welcome,',
                'font-weight: 100;',
                'https://github.com/jadeallencook/gDoc.js',
            ],
        ]);
    });
});

describe('toRows', () => {
    it('turns every data row into an object keyed by the header', () => {
        expect(
            toRows([
                ['name', 'price'],
                ['Tea', '3'],
                ['Cake', '5'],
            ])
        ).toEqual([
            { name: 'Tea', price: '3' },
            { name: 'Cake', price: '5' },
        ]);
    });

    it('returns [] for no input or a header with no rows', () => {
        expect(toRows([])).toEqual([]);
        expect(toRows([['a', 'b']])).toEqual([]);
    });

    it('trims header names', () => {
        expect(toRows([[' name '], ['x']])).toEqual([{ name: 'x' }]);
    });

    it('fills missing cells with empty strings and ignores extras', () => {
        expect(toRows([['a', 'b'], ['1'], ['1', '2', '3']])).toEqual([
            { a: '1', b: '' },
            { a: '1', b: '2' },
        ]);
    });

    it('skips columns with an empty header', () => {
        expect(
            toRows([
                ['a', '', 'c'],
                ['1', '2', '3'],
            ])
        ).toEqual([{ a: '1', c: '3' }]);
    });

    it('lets the first of two duplicate headers win', () => {
        expect(
            toRows([
                ['a', 'a'],
                ['first', 'second'],
            ])
        ).toEqual([{ a: 'first' }]);
    });

    it('drops rows where every cell is empty', () => {
        expect(toRows([['a', 'b'], ['', ''], ['1', ''], ['']])).toEqual([
            { a: '1', b: '' },
        ]);
    });

    it('treats __proto__ and constructor as ordinary column names', () => {
        const [row] = toRows([
            ['__proto__', 'constructor'],
            ['x', 'y'],
        ]);
        expect(row?.['__proto__']).toBe('x');
        expect(row?.['constructor']).toBe('y');
        expect(Object.keys(row ?? {})).toEqual(['__proto__', 'constructor']);
    });
});
