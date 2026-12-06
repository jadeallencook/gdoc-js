# AGENTS.md

Guidance for AI coding agents working in the gdoc.js dashboard.
`CLAUDE.md` is a symlink to this file. Edit `AGENTS.md` only.

## Project

A free, open-source alternative to Prismic (Jade: "like free version of Prismic that uses Google
data space"). People sign in with Google, and the dashboard makes Google Sheets in **their** Drive
and gives them friendly forms over them. We store no content, so it costs almost nothing to run. The free, open-source
library (`~/developer/gdoc.js`, branch `v2`) reads those sheets on their site. Pitch: "Your content,
your Google account." Competitor: Prismic.

**Right now this is a clickable prototype.** It makes no Google calls: sign-in is fake and content
lives in localStorage. The product spec is in Jade's second-brain:
`documentation/gdoc.js/gdoc.js Dashboard Spec.md`. Read it first. Notes for this repo are in
`documentation/`.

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
- No Google Cloud project, OAuth client, real Google API calls, or secrets without Jade's go-ahead.

## Stack

Pinned to match the community projects (Communalists, Fedbook, Techletariats), per Jade: same Node
(`v24.22.3`, engines `>=24.22 <25`), `pnpm@12.21.0`, next 16.4.6, react 19.3.0, tailwindcss
4.3.3, TypeScript ^5.9.3, vitest ^5.1.2, Fedbook's ESLint and Prettier config. The gdoc.js
monorepo root will use the same pins.

Next.js 16 (App Router), React 19, TypeScript strict, Tailwind v4, shadcn/ui (atoms copied from
Communalists, in `src/components/atoms/`), Vitest, Prettier (4 spaces), pnpm 12, Node `v24.22.3`.
Next 16 is newer than most training data: read `node_modules/next/dist/docs/` when unsure.

## Layout

| Path                              | What                                                      |
| --------------------------------- | --------------------------------------------------------- |
| `src/lib/content/model.ts`        | Projects, content types, fields, entries                  |
| `src/lib/content/store.ts`        | `ContentStore`, the interface every screen uses           |
| `src/lib/content/local-store.ts`  | The prototype store (localStorage, fake latency)          |
| `src/lib/content/sheet-layout.ts` | How a project becomes tabs, columns, rows and `_gdoc`     |
| `src/lib/content/snippets.ts`     | "Connect your site" code                                  |
| `src/lib/content/validate.ts`     | Entry checks; URL rules match the library's `safeUrl()`   |
| `src/lib/content/seed.ts`         | The demo project, "Jade's site"                           |
| `src/lib/session.ts`              | Fake Google sign-in                                       |
| `src/components/screens/`         | One client component per screen                           |
| `src/components/app/`             | Shell, shared pieces (preview, field inputs, code blocks) |
| `src/app/`                        | Routes; pages are thin and pass params to screens         |

`src/lib/` has no React or Next imports, so the real Sheets store can reuse it.

## Commands

| Command                                                            | What it does                     |
| ------------------------------------------------------------------ | -------------------------------- |
| `pnpm dev`                                                         | Dev server on :3000              |
| `pnpm lint` / `pnpm typecheck` / `pnpm test` / `pnpm format:check` | Run all four before calling done |
| `pnpm build` then `pnpm start`                                     | Production build                 |

## Repo

**Future home: `apps/dashboard` in the public `jadeallencook/gdoc.js` repo** (Jade, 2026-12-05:
"Can we release everything in the main repo?"). It becomes a pnpm workspace with the library at
`packages/gdoc`. Until that move it's a local folder (`git init`, no remote).

- Keep it drop-in: no absolute paths, config self-contained in this folder.
- When it moves: merge `allowBuilds` from `pnpm-workspace.yaml` into the root one and delete this
  folder's copy and lockfile; the root lockfile takes over. The snippets can then import the
  library from the workspace (`gdoc: workspace:*`) instead of describing it.
- **The code is public** and the hosted service is free. Secrets live only in the
  deployment's env; the repo has `.env.example` with placeholders. Never commit a real value.
- The license (MIT like the library, or source-available) is an open question for Jade; see the
  spec. Don't add a LICENSE file until he decides.
- Work on a branch, open a PR with `jadeallencook` as reviewer, never merge.
