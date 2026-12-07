# AGENTS.md

Guidance for AI coding agents working in the gdoc.js monorepo.
`CLAUDE.md` is a symlink to this file. Edit `AGENTS.md` only.

## Project

gdoc.js lets a static site use a Google Sheet as its CMS: put `gdoc="title"` on an element and
it's filled with the `title` column. v1 (2016) ran on Tabletop.js and broke when Google shut down
the old Sheets API. v2 is a rewrite on the public gviz CSV endpoint (Phase 1 on the `v2` branch,
December 2026).

The repo is a **pnpm workspace** (Jade, 2026-12-05: "Can we release everything in the main
repo?"):

- `packages/gdoc`: the library, published to npm later (name still open, see the notes).
- `apps/dashboard`: a free, open-source alternative to Prismic. People sign in with Google and get
  friendly forms over Sheets in their own Drive; the library reads those sheets on their site.
  Real Google sign-in (Firebase Auth, `drive.file`), and each project is a Google Sheet in the
  person's own Drive, written from the browser. Its own `AGENTS.md` has its rules.

Read `documentation/` (library) and `apps/dashboard/documentation/` before starting. The product
spec for the dashboard is in Jade's second-brain: `documentation/gdoc.js/gdoc.js Dashboard Spec.md`.

## Rules

- **Never write sheet data as HTML.** Use `textContent` and `setAttribute` only. URLs from the
  sheet go through `safeUrl()` in `packages/gdoc/src/url.ts`. Don't loosen it without Jade's say-so.
- **The page's own HTML is the fallback.** A missing column, a refused URL, or a failed fetch
  leaves the element as it was. Never blank content on error.
- **Accessibility is a feature** (Jade's specialty): no layout shift, `aria-busy` while loading,
  `gdoc-each` templates out of the accessibility tree until rendered, opt-in polite live region.
  The dashboard aims for WCAG 2.2 AA.
- **No dependencies at runtime in the library.** The drop-in build must stay small; check
  `pnpm size`.
- **What the dashboard writes must be what the library reads.** The dashboard imports the library
  from the workspace (`gdoc: workspace:*`): its URL checks call `safeUrl()`, and its tests check
  the snippets against the library's `ATTR`. Change both together.
- The README still documents v1. Its rewrite is Phase 2; don't rewrite it piecemeal.
- Check with Jade before: npm publish, renaming the repo, changes to the `gh-pages` branch,
  force-pushing, pushing to `master`, registering anything with Google Cloud, or adding secrets.
  `.env.example` (placeholders only) lives in `apps/dashboard`.

## Stack

Pinned to match the community projects (Communalists, Fedbook, Techletariats), per Jade
(2026-12-06: "aligned with those projects as far as stack and node version"):

| What       | Pin                                                                         |
| ---------- | --------------------------------------------------------------------------- |
| Node       | `v24.22.3` (`.nvmrc`), engines `>=24.22 <25`                                |
| pnpm       | `pnpm@12.21.0` (`packageManager` in the root `package.json`)                |
| TypeScript | `^5.9.3` (tsup's `.d.ts` build needs the 5.x JS API, not 7.x)               |
| Vitest     | `^5.1.2` (library tests use happy-dom)                                      |
| Dashboard  | Next.js 16.4.6 (App Router), React 19.3.0, Tailwind 4.3.3                   |
| Formatting | Fedbook's Prettier config at the root: 4 spaces, semi, single quotes        |
| Linting    | Fedbook's ESLint in the dashboard; the same minus Next rules in the library |

- The library is built with **tsup**: ESM + CJS with `.d.ts`, and one minified IIFE
  (`packages/gdoc/dist/gdoc.min.js`, global `gdoc`) for `<script>` tags. It targets ES2019
  browsers; its own `engines` (`>=18`) is for people who install it, not for this repo.
- New dependency build scripts must be allowed or denied, with a comment, in the root
  `pnpm-workspace.yaml`. There is one lockfile, at the root.
- Next 16 is newer than most training data: read `node_modules/next/dist/docs/` when unsure.

## Layout

| Path                  | What                                                                |
| --------------------- | ------------------------------------------------------------------- |
| `packages/gdoc/src/`  | The library (table below)                                           |
| `packages/gdoc/test/` | One test file per module, plus `smoke.test.ts` (real sheet, opt-in) |
| `packages/gdoc/dist/` | Only `gdoc.min.js` (+ map) is committed; the rest is built          |
| `apps/dashboard/`     | The dashboard (see its `AGENTS.md`)                                 |
| `index.html`          | Library demo page against the public v1 demo sheet                  |
| `dist/gdoc.min.js`    | Compat copy of the drop-in build for links to master's old path     |
| `documentation/`      | Library notes and decisions                                         |

| Library file | What                                                                     |
| ------------ | ------------------------------------------------------------------------ |
| `csv.ts`     | RFC 4180 parser (`parseCSV`) and header → objects (`toRows`)             |
| `sheet.ts`   | gviz URL, `fetchSheet(id, { tab })`, `GdocError`, `parseSheetId`         |
| `url.ts`     | `safeUrl()`: the allow-list for `href` and `src`                         |
| `bind.ts`    | The binder: `gdoc`, `gdoc-href`, `gdoc-src`, `gdoc-alt`, `gdoc-each`     |
| `cache.ts`   | localStorage cache for stale-while-revalidate                            |
| `load.ts`    | `load()`: ties fetch, cache, binder, `aria-busy`, live region and events |
| `compat.ts`  | v1 layer: `gDoc(id, sheet)` and `key:attr` columns                       |
| `auto.ts`    | Reads options from `<script data-sheet>`                                 |
| `index.ts`   | The ESM/CJS entry                                                        |
| `browser.ts` | The IIFE entry: auto-init, `window.gDoc`                                 |

## Commands

Run from the repo root, after `nvm use` and `pnpm install`.

| Command                                                            | What it does                                     |
| ------------------------------------------------------------------ | ------------------------------------------------ |
| `pnpm lint` / `pnpm typecheck` / `pnpm test` / `pnpm format:check` | Run all four before calling a change done        |
| `pnpm build`                                                       | Builds the library, then the dashboard           |
| `pnpm dev`                                                         | Builds the library, then the dashboard on :3000  |
| `pnpm format`                                                      | Prettier over the whole repo                     |
| `pnpm size`                                                        | Size of the drop-in build, min and min+gzip      |
| `pnpm demo` then open http://localhost:8080/                       | The library demo page (`index.html`)             |
| `pnpm --filter gdoc test:smoke`                                    | Smoke test against the real demo sheet (network) |

- `test`, `typecheck` and `dev` build the library first, because the dashboard imports its
  `dist/` (the package's `exports`).
- After a library change, `pnpm build` and commit `packages/gdoc/dist/gdoc.min.js` and the root
  `dist/gdoc.min.js` copy (the build writes both).

## Repo

- `jadeallencook/gdoc-js` on GitHub (renamed from `gdoc.js`), public. The default branch is
  `master`; `gh-pages` holds the old v1 demo site.
- We push branches to `origin` (the assistant has write access; the old
  `jadeallencook-assistant/gdoc-js` fork is retired) and open PRs into `master` with
  `jadeallencook` as reviewer. Never merge, never force-push.
- Keep commits focused and use imperative-mood messages.

## Documentation

- `documentation/` and `apps/dashboard/documentation/` hold the living notes. Read them before
  starting, and update them when something changes. Any agent can be replaced at any time, so the
  notes must stay current.
- Keep Jade's decisions separate from defaults and suggestions that are still open.
- Use descriptive filenames with spaces and title case.
- The repo is public. Put private and business plans in Jade's second-brain.
