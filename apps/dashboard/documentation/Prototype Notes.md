# Prototype notes

Last updated: 2026-12-06.

The product spec lives in Jade's second-brain: `documentation/gdoc.js/gdoc.js Dashboard Spec.md`.
This file covers only the prototype.

## What works

- Fake "Sign in with Google" (localStorage), sign out, light/dark/system theme.
- Projects list, new project (simple site or empty).
- Content home, content type builder (add, rename, reorder with arrow buttons, required, hint,
  choices, key editing with a warning, one vs list, delete).
- Entries list (reorder, delete), entry form with live preview (side by side on wide screens,
  Edit/Preview toggle on phones), validation with an error summary.
- Connect your site: script tag and HTML generated from the fields, Astro and Next.js examples.
- Settings: project details, deploy hook, Publish (fake success), remove project.
- "Reset the demo" in the top banner restores the seeded "Jade's site".

## Not real yet

- No Google calls. "Open in Google Sheets" shows a toast. Sheet IDs are made up.
- The Astro loader in the snippets doesn't exist yet (library Phase 3).
- The script `src` points at jsDelivr's `gh/jadeallencook/gdoc-js@master/packages/gdoc/dist/gdoc.min.js`,
  which resolves once the v2 PR merges (the fork's `v2` branch serves the same path until then).
  Switch to a version tag or npm at the library's Phase 2 release.

## In the monorepo

- Lives at `apps/dashboard` with the library at `packages/gdoc` (moved 2026-12-06, history kept
  with `git subtree`). Pins and commands: the root `AGENTS.md`.
- Uses the library from the workspace: `urlProblem()` also runs the library's `safeUrl()`, and the
  tests check the snippets against the library's `ATTR`.

## Swapping in Google

Implement `ContentStore` (`src/lib/content/store.ts`) as a Sheets store and provide it in
`src/components/app/store-provider.tsx`. Use `sheet-layout.ts` for every read and write so the
mock and the real store agree; its tests describe the format.
