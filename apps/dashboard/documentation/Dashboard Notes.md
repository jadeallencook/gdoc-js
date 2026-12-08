# Dashboard notes

Last updated: 2026-12-06.

The product spec lives in Jade's second-brain: `documentation/gdoc.js/gdoc.js Dashboard Spec.md`.
This file covers how the app works today.

## What works

- Real "Sign in with Google" through Firebase Auth (see "Sign-in" below), sign out,
  light/dark/system theme. The header shows the Google name, photo and email.
- **Content lives in Google Drive** (Jade, 2026-12-06: "Let's also connect the Drive"). Each
  project is a Google Sheet called "<Name> (gdoc.js)" in the signed-in person's own Drive. See
  "Google Drive and Sheets" below.
- Projects list, new project (simple site or empty).
- Content home, content type builder (add, rename, reorder with arrow buttons, required, hint,
  choices, key editing with a warning, one vs list, delete).
- Entries list (reorder, delete), entry form with live preview (side by side on wide screens,
  Edit/Preview toggle on phones), validation with an error summary.
- Connect your site: step 1 checks sharing and offers a "Turn on the view-only link" button;
  script tag and HTML generated from the fields, Astro and Next.js examples.
- Settings: project details, deploy hook, Publish, the sheet's sharing and a real "Open in Google
  Sheets" link, remove project.

## Not real yet

- The Astro loader in the snippets doesn't exist yet (library Phase 3).
- The script `src` points at jsDelivr's `gh/jadeallencook/gdoc-js@v2.0.0/packages/gdoc/dist/gdoc.min.js`, with `integrity` (sha384) and `crossorigin="anonymous"`. A new library build means a new tag and hash (`SCRIPT_VERSION` / `SCRIPT_INTEGRITY` in `snippets.ts`).
  Switch to a version tag or npm at the library's Phase 2 release.
- Publish sends a `POST` to the deploy hook from the browser with `mode: 'no-cors'`. Hosts don't
  allow a browser to read their answer, so we can say "we asked your host", not "it worked".
  Publish history is kept in this browser only.
- "Fields we don't recognize" (adopting columns added in Sheets) and import of an existing sheet
  (Picker) are still to do.
- Real Drive calls haven't been tested end to end in a browser yet: the assistant can't sign in as
  Jade. The tests run the store against an in-memory fake of Drive, Sheets and gviz.

## Google Drive and Sheets

`src/lib/content/sheets-store.ts` (`SheetsContentStore`) implements `ContentStore` against Drive
v3 and Sheets v4 with plain `fetch`, from the browser, with only the `drive.file` scope. Every
request is built in `src/lib/google/requests.ts`; `src/lib/google/api.ts` adds the token, retries
once with a fresh token on a 401, and maps errors to a `problem`.

- **Project id = spreadsheet id.** URLs are `/projects/<spreadsheet id>`.
- **Listing:** Drive `files.list` for spreadsheets with the private app property `gdoc=project`,
  not in the trash. `drive.file` only ever shows files gdoc.js made. Counts come from reading each
  sheet (cached); if one can't be read the card says so.
- **New project:** Drive `files.create` makes an empty, already-tagged spreadsheet (so it shows up
  even if the next step fails), then one Sheets `batchUpdate` turns it into the layout: content
  tabs first, `_gdoc` last, header row frozen, every tab formatted as plain text, warning-only
  protection on header rows and `_gdoc`. Nothing is shared yet.
- **Name and site address:** the name is the file name minus " (gdoc.js)"; the site address is the
  `site` app property. Drive caps a property at 124 bytes (key plus value), so very long addresses
  are refused with a plain message.
- **Writes:** each one reads the sheet fresh (`spreadsheets.get` with grid data, one call), then
  sends one `batchUpdate` (`updateCells` with string values, so nothing is parsed as a number,
  date or formula). New list entries are inserted under the header (newest first); edits rewrite
  their row only; deletes remove the row; moves swap two rows. Columns someone added by hand in
  Sheets are kept. If one of our columns went missing, the tab is rebuilt from `_gdoc` first.
- **Rows typed in Sheets with no `_id`** get the id `row-<n>` and keep it once saved.
- **`_gdoc` is hidden only while there's a content tab**, because Sheets needs one visible tab. A
  blank project shows `_gdoc`; adding the first type hides it; deleting the last shows it again.
- **Deploy hook:** the `hook` app property on the Drive file. Private to gdoc.js and never in the
  sheet. (The spec's plan was server-side encryption into `_gdoc`; there's no server yet.)
- **Remove from gdoc.js** removes the `gdoc` tag. The sheet stays in Drive untouched.
- **Sharing:** `permissions.list` tells us if there's an `anyone` permission. The Connect screen's
  button calls `permissions.create` with `type=anyone, role=reader, allowFileDiscovery=false`. We
  never share without that click. Workspace admins can block it (`sharing-blocked`): the screen
  then shows the manual steps.
- **Caching:** reads are cached for 15 seconds and shared between screens; any write clears that
  project's cache and tells open screens to reload. A failed reload keeps the last good data, so a
  form with unsaved edits is never replaced by an error.
- **Errors:** `describeProblem()` turns every error into a title, a sentence and whether to show
  "Reconnect to Google". Query errors show `GoogleProblem` (with Try again); failed saves show it
  inline and keep what was typed; quick actions use `toastProblem()`.
- **Concurrency:** a write reads fresh first, but two edits to the same row in the same second
  (dashboard and Sheets) can still race. Fine for one editor; revisit with teams.

## Google Cloud (project `gdoc-72a00`)

- Google Sheets API: enabled 2026-12-06 (by the assistant, approved by Jade).
- Google Drive API: **not enabled yet.** Enabling it needs someone to accept the "Google Workspace
  API user data and developer policy" terms in the Cloud console first
  (https://console.developers.google.com/terms/workspace-api-user-data-developer-policy), which
  is Jade's call. Until then, listing, creating and sharing projects fail.

## In the monorepo

- Lives at `apps/dashboard` with the library at `packages/gdoc` (moved 2026-12-06, history kept
  with `git subtree`). Pins and commands: the root `AGENTS.md`.
- Uses the library from the workspace: `urlProblem()` also runs the library's `safeUrl()`, the
  tests check the snippets against the library's `ATTR`, and the store tests read what the store
  wrote with the library's own `fetchSheet`.
- `LocalContentStore` (localStorage) is no longer used by the app. It's kept for tests and as a
  reference for what screens expect from a store.

## Sign-in

Jade's decision (2026-12-06): Firebase Auth, Google provider, `drive.file` scope, no database.
Firebase project `gdoc-72a00`; authorized domains localhost, gdoc.dev, www.gdoc.dev,
gdoc-js.vercel.app. A Vercel preview host has to be added there for sign-in to work on it.

- `src/lib/firebase-config.ts`: the web config. Public by design (every browser gets it); the
  authorized domains protect it. `NEXT_PUBLIC_FIREBASE_*` env vars override each value.
- `src/lib/session.ts`: `signInWithPopup`, falling back to `signInWithRedirect` when the popup is
  blocked (`completeRedirectSignIn()` on the sign-in page finishes it). `onAuthStateChanged`
  drives `useSession()`. Signed-out visits to `/projects/*` go back to `/`.
- The Google access token from sign-in is kept in `sessionStorage` (`src/lib/token-store.ts`) as
  `{ value, uid, expiresAt }`, so a reload keeps working without a popup. The expiry is Google's
  own (`oauthExpireIn` from Firebase's token response, less a minute) or, if that's missing,
  issue time + 55 minutes. It is cleared on sign-out, when the uid changes, once expired, and when
  Google answers 401 (the store forgets it and retries once). Firebase can't refresh Google
  tokens. Tradeoff (Jade asked for it, 2026-12-07): any script running on the page can read
  `sessionStorage`, but the token only carries `drive.file`, lasts about an hour, and dies with the
  tab. Not `localStorage`: that would outlive the tab. It falls back to memory if storage is
  blocked. `getDriveToken()` returns the stored token, or asks Google again with a popup for the
  same account (`login_hint`, no `prompt`, so the popup usually closes by itself).
  `prompt=consent` is only for a missing scope (`consent: true`, from `missing-scope` and
  `no-token`), not for plain reconnects. `getDriveToken({ quiet: true })` never opens a popup and
  rejects with `expired` instead: the store asks quietly unless the person just clicked
  (`navigator.userActivation`).
- When there's no valid token but they're signed in, `GoogleProblem` shows a calm "Reconnect
  Google Drive" card (`copy.calm`, `role="status"`, one button that runs the popup) instead of the
  red alert card. Real errors (blocked popup, wrong account, missing scope, API disabled, and so
  on) keep the PR #12 mapping in `describeProblem`. `DriveTokenError` has a `problem`
  (`popup-blocked`, `cancelled`, `wrong-account`, `signed-out`, `no-token`, `expired`).
- Redirect caveat: browsers that partition third-party storage (Chrome, Safari, Firefox) can lose
  a redirect sign-in when the app's host differs from `authDomain`. The popup is the main path. To
  make redirects solid, proxy `/__/auth/*` to `gdoc-72a00.firebaseapp.com` and set `authDomain`
  to our own domain (needs the OAuth client's redirect URI updated: Jade's call).

## Google error mapping (2026-12-08)

`toGoogleError()` reads every reason in `errors[]` and `details[]`. `accessNotConfigured` / `SERVICE_DISABLED`
means Drive or Sheets is off in GCP project `gdoc-72a00` (number 28551376238): shown as "isn't switched on",
no button (Jade enables the APIs in the console). `insufficientPermissions` / `ACCESS_TOKEN_SCOPE_INSUFFICIENT`
(the Drive box was unticked on Google's consent screen) and 401 show "Sign in again", which re-runs the popup
with `prompt=consent`. The "only open sheets it made" copy is only for a 403 on one specific file.

## Security hardening (2026-12-08)

From a security review (full findings in Jade's second-brain).

- **Headers** (`src/lib/security-headers.ts`, applied in `next.config.ts`): enforced
  `frame-ancestors 'none'` + `X-Frame-Options: DENY`, `object-src 'none'`, `base-uri 'self'`,
  `nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, HSTS, and a Permissions-Policy.
  The full CSP is sent as **`Content-Security-Policy-Report-Only`**: it allows Firebase's auth
  domain and `apis.google.com` (sign-in popup and iframe), Identity Toolkit, Secure Token, Drive,
  Sheets and gviz, any `https:` for `connect-src` (deploy hooks live on any host) and `img-src`
  (entry pictures). **To enforce it:** on a preview, sign in, reload, reconnect, open a project,
  preview an image entry and Publish, with the console open. No "Content-Security-Policy-Report-Only"
  warnings means it's safe to rename the header to `Content-Security-Policy`.
- **Deploy hooks:** `deployHookProblem()` in `validate.ts` requires `https://` and no user name or
  password. Checked in Settings, in `saveSettings()`, and again in `publish()` (the value comes
  back from Drive). The POST goes with `credentials: 'omit'` and `referrerPolicy: 'no-referrer'`.
  Hooks are Drive **appProperties** (private to the gdoc.js OAuth client, not visible to other
  apps, and not in the sheet), but anyone who can open the file through gdoc.dev, and any script
  on gdoc.dev, can read them. A hook only triggers a rebuild, so the worst case is unwanted
  rebuilds; rotate it in the host's settings if it leaks.
- **Dependencies:** a `pnpm-workspace.yaml` override moves `@grpc/grpc-js` (pulled in by Firestore,
  never loaded) past GHSA-m9gg-hp2v-232j. Remove it once `firebase` pins a fixed version.

## Privacy policy and terms (2026-12-08)

- `/privacy` and `/terms` (`src/app/privacy`, `src/app/terms`, shared frame in
  `src/components/app/legal.tsx`). Linked from the footer and under the sign-in button. They set
  `robots: index` because Google's OAuth consent screen review needs public pages; the rest of the
  app stays `noindex`. There is no sitemap in the app.
- Contact email `jadeallencook@protonmail.com`, the same one the /games/*/privacy pages on
  jadeallencook.com use (`src/components/nav-links.ts` there). Operator is Jade Allen Cook, no
  company entity. Effective date 2026-12-08 (`EFFECTIVE_DATE` in `legal.tsx`).
- Every claim in the policy matches code: `drive.file` only (`firebase-config.ts`), app properties
  (`sheets-store.ts`), token in `sessionStorage` (`token-store.ts`), Publish POST with no cookies or
  referrer, no analytics anywhere. "Remove project" only drops the tag; the sheet stays in Drive.
  Change the policy whenever one of these changes.
- **Console step for Jade:** Google Cloud console > Google Auth Platform > Branding (OAuth consent
  screen), project `gdoc-72a00`. Home page `https://www.gdoc.dev`, Privacy policy
  `https://www.gdoc.dev/privacy`, Terms of service `https://www.gdoc.dev/terms`, authorized domain
  `gdoc.dev` (may need verifying in Search Console). Needed before leaving Testing mode.
