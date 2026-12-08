# V2 Notes: Decisions and How It Fits Together

Living notes for the gdoc.js v2 rewrite. Update this file when something changes.
Last updated: 2026-12-06 (Phase 1 and the monorepo move, `v2` branch).
Paths below are relative to `packages/gdoc/` unless they start at the repo root.

## Where things stand

- **Phase 1 (make the library work): done on `v2`, waiting for review.** Parser, all rows, tabs,
  binder, auto-init, cache and fallback, tests, tsup build, metadata.
- **Monorepo: done on `v2`, in the same PR (#7).** Jade asked to "release everything in the main
  repo", so the library moved to `packages/gdoc` and the dashboard prototype to `apps/dashboard`
  (pnpm workspace, one lockfile, community-project pins). See "Monorepo and paths" below.
- **Phase 2 (docs and relaunch):** README rewrite with a v1 migration note, refresh the demo page
  on GitHub Pages, publish to npm and a CDN. Needs Jade's go-ahead for npm and `gh-pages`.
- **Phase 3 (build-time adapters):** `fetchSheet` is already framework-agnostic (it takes a
  `fetch` and has no DOM code), so the Astro loader and Next.js helper can sit on top of it.

## How the parts fit

```
<script data-sheet>  ──► auto.ts (options) ──► load.ts
                                                 │
     findBindings (bind.ts) ◄────────────────────┤  which tabs does the page use?
     readCache (cache.ts)   ◄────────────────────┤  render the cached copy at once
     fetchSheet (sheet.ts)  ◄────────────────────┤  fetch each tab in parallel
        └─ parseCSV + toRows (csv.ts)            │
     bindAll / renderEach (bind.ts) ◄────────────┤  write values (text only, safe URLs)
        └─ extensions, e.g. v1Columns (compat.ts)│
     writeCache, events, aria-busy, live region ◄┘
```

1. `load()` finds every binding under `root`. Bindings outside `gdoc-each` use the default tab
   (the first tab, or `tab`). Each `gdoc-each="name"` adds that tab. One request per tab.
2. For each tab: if localStorage has a copy younger than `maxAge`, render it now. Otherwise set
   `aria-busy="true"` on the elements (or the template's parent) until the tab settles.
3. Fetch. On success: render if the rows changed, save to the cache, announce if `announce` is
   set. On failure: leave the page as it is (its own HTML, or the cached copy).
4. Events bubble from `root`: `gdoc:render` (each render, with `source: 'cache' | 'network'`),
   `gdoc:error` (each failed tab), and `gdoc:load` once at the end with the result.
   `load()` never rejects.

## Attributes

| Attribute         | Effect                                                              |
| ----------------- | ------------------------------------------------------------------- |
| `gdoc="col"`      | Text content (`content` on `<meta>`)                                |
| `gdoc-href="col"` | `href`, if `safeUrl` allows it                                      |
| `gdoc-src="col"`  | `src`, if `safeUrl` allows it                                       |
| `gdoc-alt="col"`  | `alt`                                                               |
| `gdoc-each="tab"` | Template cloned per row. Empty value means the default tab          |
| `gdoc-limit="n"`  | On a template: at most n rows (v1's `loop`)                         |
| `gdoc-fallback`   | On a template's sibling: removed when rows render (e.g. "Loading…") |

Script tag options: `data-sheet` (ID or URL), `data-tab`, `data-cache="false"`, `data-max-age`
(seconds), `data-timeout` (ms), `data-announce` (message), `data-compat="false"`.

## Decisions

### Jade's decisions

- Product direction and roadmap: see the handoff (Dec 5 2026), kept in Jade's
  second-brain.
- Check with Jade before: npm publish, repo rename, `gh-pages` changes, force-push, pushing to
  `master`, Google Cloud registration.

### Defaults chosen for Phase 1 (Jade can still change these)

- **TypeScript**, matching Jade's other repos; `.d.ts` emitted.
- **Keep the name gdoc.js.** The npm name in `package.json` is still `gdoc`, but that name is
  already taken on npm (someone else's 0.0.1, checked 2026-12-05). Pick a name before publishing.
- **v1 compat shim** in `src/compat.ts`, on by default in the drop-in build (opt out with
  `data-compat="false"`), opt-in for ESM (`import { gDoc, v1Columns } from 'gdoc/compat'`).
- **tsup** over Vite library mode: it's one small config for ESM + CJS + IIFE + `.d.ts`, and
  there's no dev server or app to build, which is what Vite adds.
- **Hand-written CSV parser** (`src/csv.ts`, about 60 lines) over a dependency. Papa Parse is
  ~7 KB gzipped, larger than all of gdoc.js; the tiny packages are either unmaintained or skip
  edge cases. The input is one well-defined format, and the tests cover the RFC 4180 cases.
- **`data:image` allowed for `src`**, but only raster types (png, jpeg, gif, webp, avif, bmp,
  ico). `data:image/svg+xml` is refused because SVG can carry script. No `data:` for `href`.
- **Cache:** localStorage, key `gdoc:v2:<sheet>:<tab>`, default `maxAge` 7 days, always
  revalidated. `clearCache()` is exported.
- **Only `packages/gdoc/dist/gdoc.min.js` (+ map) is committed**, so the demo page and git-based
  CDN links (jsDelivr `gh/`) work without a build. The build also writes a copy to the root
  `dist/` (see below). The npm build is made by `prepublishOnly`.
- **`headers=1` on every request**, so gviz never merges several rows into the header.
- **Cookies are omitted** (`credentials: 'omit'`), so a signed-in editor sees what visitors see.
- The live region is opt-in (`announce`): most pages don't need an announcement, and an
  unexpected one can be noise. The demo page uses its own `role="status"` line instead.

### Open questions for Jade

- Confirm the defaults above, especially TypeScript, the compat shim being on by default in
  the drop-in build, and the `data:image` rule.
- The npm package name (`gdoc` is taken; options include `gdoc.js` or a scoped name) and the
  final name of the project.

## Monorepo and paths

- Layout: `packages/gdoc` (library), `apps/dashboard` (dashboard), `index.html` (demo) at the root.
  Pins, scripts and commands are in the root `AGENTS.md`.
- The dashboard imports the library from the workspace (`gdoc: workspace:*`). The package's
  `exports` point at `dist/`, so the root `test`, `typecheck` and `dev` scripts build the library
  first.
- The drop-in build's jsDelivr URL is
  `https://cdn.jsdelivr.net/gh/jadeallencook/gdoc-js@master/packages/gdoc/dist/gdoc.min.js`. It
  works once v2 merges into `master`. Until then the same path works from the fork:
  `gh/jadeallencook-assistant/gdoc-js@v2/packages/gdoc/dist/gdoc.min.js`. Switch to a version tag
  or the npm build at the Phase 2 release.
- **`@master` is mutable** (security review, 2026-12-08): every site on that URL runs whatever is
  on `master` next, so one bad push reaches all of them. jsDelivr also caches `@master` for up to
  a week, so a fix is slow to land. **v2.0.0 released 2026-12-08** (Jade approved): the dashboard snippet is pinned to `@v2.0.0` with SRI. **Release step** (needs Jade's
  go-ahead, since tags are permanent and public):
  1. `pnpm build`, then tag the commit: `git tag v2.0.0 && git push origin v2.0.0`.
  2. Hash the file jsDelivr serves for that tag:
     `curl -s https://cdn.jsdelivr.net/gh/jadeallencook/gdoc-js@v2.0.0/packages/gdoc/dist/gdoc.min.js | openssl dgst -sha384 -binary | openssl base64 -A`
  3. Change `SCRIPT_SRC` in `apps/dashboard/src/lib/content/snippets.ts` to the `@v2.0.0` URL, and
     add `integrity="sha384-..."` and `crossorigin="anonymous"` to `scriptTag()`, and to the README
     snippets in the Phase 2 rewrite.
  4. Never move a tag: a new build is a new tag (and a new hash).
- **Root `dist/gdoc.min.js` is a compat copy** of the v2 build, written by
  `scripts/copy-root-dist.mjs` after `tsup`. What `master` has there today is a 446-byte 2021
  work-in-progress webpack build: a `gDoc` class whose constructor only logs a fetch of the demo
  sheet. It never touched the page, so nobody can depend on it working. The real v1 files
  (`gDoc.min.js`, `tabletop.js` at the root) were deleted from `master` in October 2021 and still
  live on `gh-pages`, which this PR doesn't touch. Anyone hot-linking master's `dist/` gets v2
  instead, whose compat layer answers v1's `gDoc(id, sheet)` call. The repo was renamed to
  `gdoc-js`; GitHub redirects the old name, but jsDelivr `gh/` links may need the new name.

## v1 compatibility (from the v1 source, commit 3b27a83)

- `gDoc="key"` set `innerHTML` of the first `[gDoc="key"]`. v2 sets text on every match. HTML
  attribute names are case-insensitive, so `gDoc` and `gdoc` are the same attribute.
- A column `key:attr` called `setAttribute(attr, value)` on `[gDoc="key"]`. The demo sheet uses
  `header:style` and `dl-link:href`. v2 keeps this, but refuses `on*`, `srcdoc`, `srcset`,
  `gdoc*`, `http-equiv`, `attributename`, `is`, `rel`, `xmlns*` and unsafe URLs in URL attributes,
  and any attribute on `<script>`, `<style>`, `<base>`, `<meta http-equiv>`, stylesheet `<link>`
  and SVG animation elements. `style` is allowed, as before (CSS, not script); pages whose sheet
  editors shouldn't restyle the page can use `data-compat="false"`.
- **Elements a value never reaches** (`refusesText()` / `refusesUrl()` in `url.ts`, 2026-12-08):
  no text into `<script>`, `<style>` or `<meta http-equiv>` (a cloned `<script>` in a `gdoc-each`
  template would run), and no URL on `<script>`, `<base>` or `<link rel="stylesheet|import|manifest">`,
  even an `https:` one. The element keeps its HTML and a warning is logged.
- `gDoc(id, sheetName)` was the "layout mode" call (first row of a tab). Supported.
- `gDoc({ public, sheet, gDoc, columns, loop, html })` "block mode" built HTML strings with
  `{{column}}` placeholders. Not supported (XSS); use `gdoc-each` and `gdoc-limit`.
- `gDoc({ connect: true, id, appendTo })` sent form inputs to Google Forms through Yahoo YQL,
  which no longer exists. Not supported.
- Tabletop lowercased and cleaned header names. v2 matches headers exactly.

## Known limits and gotchas

- **An unknown tab name silently returns the first tab.** That's how gviz behaves; there's no
  error to catch. Check spelling when a list shows the wrong data.
- **gviz guesses a type per column.** In a column that's mostly numbers, text cells can come back
  empty (and the reverse). Fix: format the column as Plain text in Sheets.
- **Values arrive as displayed** (formatted numbers and dates), all as strings.
- **The sheet must be shared as "Anyone with the link can view"** (or published). "Publish to the
  web" links (`/d/e/2PACX-...`) are a different ID that gviz doesn't accept.
- Nested `gdoc-each` isn't supported. Clones copy any `id` inside the template, so avoid ids there.
- The smoke test depends on the 2016 demo sheet staying public. If it goes away, set
  `GDOC_SMOKE_SHEET` to another public sheet.
