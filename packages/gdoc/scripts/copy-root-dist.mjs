// Copies the drop-in build to the repo root's dist/ after `tsup`.
//
// Before the monorepo, the committed build lived at dist/gdoc.min.js in the
// repo root, so links like jsDelivr's gh/jadeallencook/gdoc-js@master/dist/gdoc.min.js
// pointed there. The root copy keeps that path working. Commit both copies.
import { copyFileSync, mkdirSync } from 'node:fs';

const from = new URL('../dist/', import.meta.url);
const to = new URL('../../../dist/', import.meta.url);
mkdirSync(to, { recursive: true });
for (const file of ['gdoc.min.js', 'gdoc.min.js.map']) {
    copyFileSync(new URL(file, from), new URL(file, to));
}
console.log('Copied dist/gdoc.min.js to the repo root dist/ (compat path).');
