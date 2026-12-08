# gdoc.dev runs on gdoc

The gdoc.dev homepage (`apps/dashboard/src/app/page.tsx`, Vercel project `gdoc-js`) takes its
words from a Google Sheet that Jade edits in the dashboard. We use our own library to do it.

## The sheet

| What  | Value                                                                            |
| ----- | -------------------------------------------------------------------------------- |
| Sheet | `1nmBkUZvBYN49xp3SUXD07doNed230EKXSsacnpgxV4w`                                   |
| Share | "Anyone with the link can view" (needed: the gviz endpoint reads it unsigned in) |

| Tab        | Kind          | Columns                       | Used for                              |
| ---------- | ------------- | ----------------------------- | ------------------------------------- |
| `homepage` | single entry  | `headline`, `intro`, `_id`    | The `<h1>` and the paragraph under it |
| `features` | list of cards | `title`, `description`, `_id` | The three numbered step cards         |

The dashboard writes one tab per content type, so the "features" list is its own tab, not a column
of `homepage`. `intro` and `description` render with `white-space: pre-line`, so line breaks typed
in the sheet show up.

## How the build reads it

- `apps/dashboard/src/lib/homepage.ts` calls the library's `fetchSheet()` (`packages/gdoc/src/sheet.ts`,
  plain `fetch`, works in Node) for both tabs, and the page bakes the result into static HTML.
- The hard-coded copy (`FALLBACK_HOMEPAGE`) is the fallback. If a fetch fails (not shared, offline,
  timeout after 8 s) the build logs `[gdoc.dev] Couldn't read the homepage sheet...` and uses it. The
  build never fails because of the sheet. An empty cell or empty `features` tab also keeps the
  fallback text.
- Rows with no `title` in `features` are skipped.
- Tab names are the content type keys. If someone renames a type in the dashboard the key stays, but
  check `HOMEPAGE_TAB` and `FEATURES_TAB` if the build starts logging fallbacks.

## Getting edits live

The page is static, so edits show after the next build. Three triggers:

1. Any push to `master` (Vercel does this already).
2. `.github/workflows/rebuild-gdoc-dev.yml`: calls a Vercel Deploy Hook daily (06:17 UTC) and on
   "Run workflow". If the secret below is missing it does nothing and prints a notice.
3. Later: a dashboard Publish button (not built yet, see below).

### Jade's setup (one time)

1. Share the sheet: Share > General access > "Anyone with the link" > Viewer (already done). Without
   it the build falls back to the built-in copy.
2. Vercel: project `gdoc-js` > Settings > Git > Deploy Hooks. Name `sheet-rebuild`, branch `master`,
   Create hook, copy the URL.
3. Dashboard: open the gdoc.dev project > Settings > Publishing > paste it in "Deploy hook" > Save.
   The Publish button now works from the project page.
4. Optional backup: GitHub repo `jadeallencook/gdoc-js` > Settings > Secrets and variables > Actions >
   New repository secret. Name `VERCEL_DEPLOY_HOOK_GDOC_DEV`, value the hook URL. Then Actions >
   "Rebuild gdoc.dev" > Run workflow to test.

The hook URL is a secret (anyone with it can trigger builds). Never paste it in Discord, the repo or
the sheet.

## Decisions and open items

- The dashboard's Publish button and per-project deploy hook already exist (Settings > Publishing).
  The hook is stored as a private app property on the project's sheet file in the person's own Drive
  (not in the sheet, not in any server env). The browser POSTs with `mode: 'no-cors'` and treats an
  opaque response as sent; the last publishes are listed in Settings. This PR only reworded the hint
  and toast.
- Not done: hydrating with the `gdoc` client script for live edits. React owns this page's DOM, and the
  script would rewrite text React rendered, which risks hydration warnings and layout shift. The
  Publish button plus the daily rebuild covers it more cleanly.
- No secrets are created by the PR.
