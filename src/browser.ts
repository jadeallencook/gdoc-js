/**
 * The drop-in <script> build (dist/gdoc.min.js). Everything from the
 * library is on `window.gdoc`; the v1 `gDoc(id, sheet)` call is on
 * `window.gDoc`.
 *
 *   <script src="gdoc.min.js" data-sheet="SHEET_ID" defer></script>
 *
 * With `data-sheet`, it loads the sheet as soon as the DOM is ready, and
 * `gdoc.ready` resolves with the result. Without it, `gdoc.ready` resolves
 * to null and nothing runs until you call `gdoc.load({ sheet })`.
 */
import { optionsFromScript } from './auto';
import { gDoc, v1Columns } from './compat';
import { load, type LoadResult } from './load';

export * from './index';
export { gDoc, v1Columns, setV1Attribute } from './compat';

declare global {
    interface Window {
        gDoc?: typeof gDoc;
    }
}

// Must be read now: currentScript is only set while this file first runs.
const script = typeof document !== 'undefined' ? document.currentScript : null;

if (typeof window !== 'undefined' && !window.gDoc) window.gDoc = gDoc;

export const ready: Promise<LoadResult | null> = new Promise((resolve) => {
    const options = optionsFromScript(script);
    if (!options) return resolve(null);
    if (script?.getAttribute('data-compat') !== 'false')
        options.extensions = [v1Columns];
    const run = () => resolve(load(options));
    if (document.readyState === 'loading')
        document.addEventListener('DOMContentLoaded', run, { once: true });
    else run();
});
