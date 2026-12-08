# AGENTS.md

Guidance for AI coding agents working in the gdoc.js dashboard.
`CLAUDE.md` is a symlink to this file. Edit `AGENTS.md` only.

## Project

A free, open-source alternative to Prismic (Jade: "like free version of Prismic that uses Google
data space"). People sign in with Google, and the dashboard makes Google Sheets in **their** Drive
and gives them friendly forms over them. We store no content, so it costs almost nothing to run. The free, open-source
library (`packages/gdoc` in this repo) reads those sheets on their site. Pitch: "Your content,
your Google account." Competitor: Prismic.

**Content now lives in the person's own Google Drive** (Jade, 2026-12-06: "Let's also connect the
Drive"). Sign-in is Firebase Auth with the `drive.file` scope; each project is a Google Sheet in
their Drive, read and written straight from the browser by `SheetsContentStore` (Drive v3 and
Sheets v4 over plain `fetch`). There is still no server and no database. The product spec is in
Jade's second-brain: `documentation/gdoc.js/gdoc.js Dashboard Spec.md`. Read it first. Notes for
this repo are in `documentation/`.

## Rules

- **It must never look like a spreadsheet.** No grids, cells or column letters in the UI. Content
  types, fields and entries are forms and cards.
- **What it writes must be what the library reads.** Tab per content type, header row = field
  keys, one row per entry, `_alt`/`_url` companion columns, `_id` last, hidden `_gdoc` tab last.
  The mapping lives in `src/lib/content/sheet-layout.ts`; the snippets in `snippets.ts` must match
  the library's attributes (`gdoc`, `gdoc-href`, `gdoc-src`, `gdoc-alt`, `gdoc-each`,
  `gdoc-limit`, `gdoc-fallback`, `data-sheet`, `data-tab`). Change both with the library.
- **Keys never change when labels do.** A field's `key` is its column name and the name sites use.
- **Accessibility is the product's edge** (Jade's specialty): WCAG 2.2 AA, every control
  labelled, keyboard reorder (arrow buttons, never drag-only), visible focus, error summaries that
  link to fields, live-region announcements, light and dark contrast.
- **Copy in Jade's voice:** plain words, sentence case, no emojis, honest about what happens to
  their data.
- Auth is Firebase Auth with Google (Jade, 2026-12-06), Firebase project `gdoc-72a00`. Its web
  config is public by design and committed in `src/lib/firebase-config.ts`; authorized domains
  in the Firebase console protect it. The Google access token lives in `sessionStorage`
  (`src/lib/token-store.ts`): this tab only, with its uid and expiry, cleared on sign-out.
- Security headers (CSP, no framing, HSTS) are set in `next.config.ts` from
  `src/lib/security-headers.ts`. The full CSP is report-only until a preview shows a clean
  console through sign-in; a new Google host or third-party script must be added there.
- Deploy hooks must pass `deployHookProblem()` (`https://`, no user info) on save and again
  before Publish sends to them, with no cookies and no referrer.
- Only the `drive.file` scope. Never share a sheet without a clear button that says what it does
  (`shareByLink`, on Connect your site). Never put a secret in the sheet: the deploy hook is a
  Drive app property.
- Every store error goes through `describeProblem()` (`src/lib/google/api.ts`) and the
  `GoogleProblem` component or `toastProblem()`. Forms keep what was typed when a save fails.
- No new Google Cloud projects, OAuth clients, Google APIs, or secrets without Jade's go-ahead.

## Stack

The pins and commands are in the root `AGENTS.md` (same as the community projects: Node
`v24.22.3`, `pnpm@12.21.0`, Next 16.4.6, React 19.3.0, Tailwind 4.3.3). This app adds shadcn/ui
atoms copied from Communalists (`src/components/atoms/`) and Fedbook's ESLint config. It imports
the library as `gdoc` (`workspace:*`). Next 16 is newer than most training data: read
`node_modules/next/dist/docs/` when unsure.

## Layout

| Path                                    | What                                                                                                                                     |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/content/model.ts`              | Projects, content types, fields, entries                                                                                                 |
| `src/lib/content/store.ts`              | `ContentStore`, the interface every screen uses                                                                                          |
| `src/lib/content/sheets-store.ts`       | The real store: Google Sheets in the person's Drive                                                                                      |
| `src/lib/content/local-store.ts`        | The old prototype store (localStorage), kept for tests                                                                                   |
| `src/lib/google/api.ts`                 | `fetch` client, 401 retry, `GoogleApiError`, plain copy                                                                                  |
| `src/lib/google/requests.ts`            | Every Drive and Sheets request as data, and the reader                                                                                   |
| `src/lib/google/fake-google.ts`         | In-memory Drive, Sheets and gviz, for tests only                                                                                         |
| `src/lib/content/sheet-layout.ts`       | How a project becomes tabs, columns, rows and `_gdoc`                                                                                    |
| `src/lib/content/snippets.ts`           | "Connect your site" code                                                                                                                 |
| `src/lib/content/validate.ts`           | Entry checks; URL rules match the library's `safeUrl()`                                                                                  |
| `src/lib/content/seed.ts`               | The starter types, and the demo project for tests                                                                                        |
| `src/lib/firebase-config.ts`            | Firebase web config (public) and the `drive.file` scope                                                                                  |
| `src/lib/security-headers.ts`           | CSP (report-only), frame, referrer, HSTS and permissions headers for `next.config.ts`                                                    |
| `src/lib/build-info.ts`                 | Short commit hash + GitHub link for the footer                                                                                           |
| `src/lib/session.ts`                    | Firebase Google sign-in, session, `getDriveToken()`                                                                                      |
| `src/components/app/site-footer.tsx`    | Footer: `gdoc.js · Build <hash>`; `next.config.ts` sets `NEXT_PUBLIC_COMMIT_SHA` from `VERCEL_GIT_COMMIT_SHA`, else `git rev-parse HEAD` |
| `src/components/screens/`               | One client component per screen                                                                                                          |
| `src/components/app/`                   | Shell, shared pieces (preview, field inputs, code blocks)                                                                                |
| `src/components/app/google-problem.tsx` | Error panel, "Reconnect to Google", `toastProblem()`                                                                                     |
| `src/app/`                              | Routes; pages are thin and pass params to screens                                                                                        |

`src/lib/` has no React or Next imports, so the store and its tests run without a browser.

## Commands

From the repo root: `pnpm dev` (builds the library, then serves this app on :3000), and `pnpm lint`,
`pnpm typecheck`, `pnpm test`, `pnpm format:check` before calling a change done. In this folder,
`pnpm build` then `pnpm start` runs a production build (build the library first).

## Repo

Lives at `apps/dashboard` in the public `jadeallencook/gdoc-js` monorepo (Jade, 2026-12-05: "Can
we release everything in the main repo?"). Its history from the local prototype repo was kept
with `git subtree`.

- **The code is public** and the hosted service is free. Secrets live only in the
  deployment's env; this folder has `.env.example` with placeholders. Never commit a real value.
- The license (MIT like the library, or source-available) is an open question for Jade; see the
  spec. Don't add a LICENSE file here until he decides.
- Work on a branch, open a PR with `jadeallencook` as reviewer, never merge.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
