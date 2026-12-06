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
- The script `src` points at jsDelivr's `gh/` path on the `v2` branch until the npm/CDN release.

## Swapping in Google

Implement `ContentStore` (`src/lib/content/store.ts`) as a Sheets store and provide it in
`src/components/app/store-provider.tsx`. Use `sheet-layout.ts` for every read and write so the
mock and the real store agree; its tests describe the format.
