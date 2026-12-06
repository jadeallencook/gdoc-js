# AGENTS.md

Guidance for AI coding agents working in gdoc.js.
`CLAUDE.md` is a symlink to this file. Edit `AGENTS.md` only.

## Project

gdoc.js lets a static site use a Google Sheet as its CMS: put `gdoc="title"` on an element and
it's filled with the `title` column. v1 (2016) ran on Tabletop.js and broke when Google shut down
the old Sheets API. v2 is a rewrite on the public gviz CSV endpoint, started in 2021 and revived
in December 2026 (Phase 1 on the `v2` branch).
Read `documentation/` before starting. The plan and decisions are in
`documentation/V2 Notes - Decisions and How It Fits Together.md`.

## Rules

- **Never write sheet data as HTML.** Use `textContent` and `setAttribute` only. URLs from the
  sheet go through `safeUrl()` in `src/url.ts`. Don't loosen it without Jade's say-so.
- **The page's own HTML is the fallback.** A missing column, a refused URL, or a failed fetch
  leaves the element as it was. Never blank content on error.
- **Accessibility is a feature** (Jade's specialty): no layout shift, `aria-busy` while loading,
  `gdoc-each` templates out of the accessibility tree until rendered, opt-in polite live region.
- **No dependencies at runtime.** The drop-in build must stay small; check `pnpm size`.
- The README still documents v1. Its rewrite is Phase 2; don't rewrite it piecemeal.
- Check with Jade before: npm publish, renaming the repo, changes to the `gh-pages` branch,
  force-pushing, pushing to `master`, or registering anything with Google Cloud.

## Stack

- **TypeScript** (strict), built with **tsup**: ESM + CJS with `.d.ts` for bundlers, and one
  minified IIFE (`dist/gdoc.min.js`, global `gdoc`) for `<script>` tags.
- **Vitest** with **happy-dom**. Tests live in `test/`.
- **pnpm 12**, Node `v24.22.3` (`.nvmrc`) for development. The library itself targets ES2019
  browsers. New dependency build scripts must be allowed or denied in `pnpm-workspace.yaml`.
- **Prettier** with 4 spaces, like Jade's other repos.
- TypeScript is pinned to 5.x: tsup's `.d.ts` build needs the TypeScript JS API, which 7.x
  doesn't have.

## Layout

| Path               | What                                                                     |
| ------------------ | ------------------------------------------------------------------------ |
| `src/csv.ts`       | RFC 4180 parser (`parseCSV`) and header → objects (`toRows`)             |
| `src/sheet.ts`     | gviz URL, `fetchSheet(id, { tab })`, `GdocError`, `parseSheetId`         |
| `src/url.ts`       | `safeUrl()`: the allow-list for `href` and `src`                         |
| `src/bind.ts`      | The binder: `gdoc`, `gdoc-href`, `gdoc-src`, `gdoc-alt`, `gdoc-each`     |
| `src/cache.ts`     | localStorage cache for stale-while-revalidate                            |
| `src/load.ts`      | `load()`: ties fetch, cache, binder, `aria-busy`, live region and events |
| `src/compat.ts`    | v1 layer: `gDoc(id, sheet)` and `key:attr` columns                       |
| `src/auto.ts`      | Reads options from `<script data-sheet>`                                 |
| `src/index.ts`     | The ESM/CJS entry                                                        |
| `src/browser.ts`   | The IIFE entry: auto-init, `window.gDoc`                                 |
| `test/`            | One test file per module, plus `smoke.test.ts` (real sheet, opt-in)      |
| `index.html`       | Demo page against the public v1 demo sheet                               |
| `dist/gdoc.min.js` | Committed drop-in build. Everything else in `dist/` is ignored           |

## Commands

| Command                                              | What it does                                     |
| ---------------------------------------------------- | ------------------------------------------------ |
| `pnpm typecheck` / `pnpm test` / `pnpm format:check` | Run all three before calling a change done       |
| `pnpm build`                                         | Builds `dist/`. Commit `dist/gdoc.min.js` after  |
| `pnpm size`                                          | Size of the drop-in build, min and min+gzip      |
| `pnpm test:smoke`                                    | Smoke test against the real demo sheet (network) |
| `python3 -m http.server` then open `/index.html`     | Run the demo page locally                        |

## Repo

- `jadeallencook/gdoc.js` on GitHub, public. The default branch is `master`; `gh-pages` holds the
  old v1 demo site.
- Work on a branch and open a PR with `jadeallencook` as reviewer. Never merge.
- Keep commits focused and use imperative-mood messages.

## Documentation

- `documentation/` holds this project's living notes. Read them before starting, and update them
  when something changes. Any agent can be replaced at any time, so the notes must stay current.
- Keep Jade's decisions separate from defaults and suggestions that are still open.
- Use descriptive filenames with spaces and title case.
- The repo is public. Put private and business plans in Jade's second-brain.
