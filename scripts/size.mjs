// Prints the size of the drop-in build, minified and min+gzip.
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const file = new URL('../dist/gdoc.min.js', import.meta.url);
const code = readFileSync(file);
const kb = (n) => `${(n / 1024).toFixed(2)} KB`;
console.log(
    `dist/gdoc.min.js: ${kb(code.length)} min, ${kb(gzipSync(code, { level: 9 }).length)} min+gzip`
);
