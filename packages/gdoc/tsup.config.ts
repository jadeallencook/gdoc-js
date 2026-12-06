import { defineConfig } from 'tsup';
import pkg from './package.json' with { type: 'json' };

const banner = `/*! gdoc.js v${pkg.version} | MIT License | https://github.com/jadeallencook/gdoc.js */`;

export default defineConfig([
    // Library build for bundlers and Node: ESM + CJS, with type declarations.
    {
        entry: { index: 'src/index.ts', compat: 'src/compat.ts' },
        format: ['esm', 'cjs'],
        dts: true,
        clean: true,
        target: 'es2019',
        sourcemap: true,
        banner: { js: banner },
    },
    // Drop-in <script> build: one minified IIFE that exposes `window.gdoc`
    // and auto-initialises from <script data-sheet="...">.
    {
        entry: { gdoc: 'src/browser.ts' },
        format: ['iife'],
        globalName: 'gdoc',
        minify: true,
        target: 'es2019',
        sourcemap: true,
        outExtension: () => ({ js: '.min.js' }),
        banner: { js: banner },
    },
]);
