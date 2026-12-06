# Prototype notes

Last updated: 2026-12-06.

The product spec lives in Jade's second-brain: `documentation/gdoc.js/gdoc.js Dashboard Spec.md`.
This file covers only the prototype.

## What works

- Real "Sign in with Google" through Firebase Auth (see "Sign-in" below), sign out,
  light/dark/system theme. The header shows the Google name, photo and email.
- Projects list, new project (simple site or empty).
- Content home, content type builder (add, rename, reorder with arrow buttons, required, hint,
  choices, key editing with a warning, one vs list, delete).
- Entries list (reorder, delete), entry form with live preview (side by side on wide screens,
  Edit/Preview toggle on phones), validation with an error summary.
- Connect your site: script tag and HTML generated from the fields, Astro and Next.js examples.
- Settings: project details, deploy hook, Publish (fake success), remove project.
- "Reset the demo" in the top banner restores the seeded "Jade's site".

## Not real yet

- No Drive or Sheets calls yet. "Open in Google Sheets" shows a toast. Sheet IDs are made up.
  Content lives in localStorage per browser, not per Google account.
- The Astro loader in the snippets doesn't exist yet (library Phase 3).
- The script `src` points at jsDelivr's `gh/jadeallencook/gdoc-js@master/packages/gdoc/dist/gdoc.min.js`,
  which resolves once the v2 PR merges (the fork's `v2` branch serves the same path until then).
  Switch to a version tag or npm at the library's Phase 2 release.

## In the monorepo

- Lives at `apps/dashboard` with the library at `packages/gdoc` (moved 2026-12-06, history kept
  with `git subtree`). Pins and commands: the root `AGENTS.md`.
- Uses the library from the workspace: `urlProblem()` also runs the library's `safeUrl()`, and the
  tests check the snippets against the library's `ATTR`.

## Sign-in

Jade's decision (2026-12-06): Firebase Auth, Google provider, `drive.file` scope, no database.
Firebase project `gdoc-72a00`; authorized domains localhost, gdoc.dev, www.gdoc.dev,
gdoc-js.vercel.app. A Vercel preview host has to be added there for sign-in to work on it.

- `src/lib/firebase-config.ts`: the web config. Public by design (every browser gets it); the
  authorized domains protect it. `NEXT_PUBLIC_FIREBASE_*` env vars override each value.
- `src/lib/session.ts`: `signInWithPopup`, falling back to `signInWithRedirect` when the popup is
  blocked (`completeRedirectSignIn()` on the sign-in page finishes it). `onAuthStateChanged`
  drives `useSession()`. Signed-out visits to `/projects/*` go back to `/`.
- The Google access token from sign-in is kept in memory only, for 55 minutes (Google's last an
  hour; Firebase can't refresh them). A reload forgets it. `getDriveToken()` returns it, or asks
  Google again with a popup for the same account (`login_hint`); with consent already given the
  popup closes by itself. It throws `DriveTokenError` with a `problem` (`popup-blocked`,
  `cancelled`, `wrong-account`, `signed-out`, `no-token`) the UI can explain.
- Redirect caveat: browsers that partition third-party storage (Chrome, Safari, Firefox) can lose
  a redirect sign-in when the app's host differs from `authDomain`. The popup is the main path. To
  make redirects solid, proxy `/__/auth/*` to `gdoc-72a00.firebaseapp.com` and set `authDomain`
  to our own domain (needs the OAuth client's redirect URI updated: Jade's call).

## Swapping in Google

Implement `ContentStore` (`src/lib/content/store.ts`) as a Sheets store and provide it in
`src/components/app/store-provider.tsx`. Get the token with `getDriveToken()` before each call;
on a 401, call `forgetDriveToken()` and retry once. Use `sheet-layout.ts` for every read and write so the
mock and the real store agree; its tests describe the format.
