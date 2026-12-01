# Agent handoff — Link Collector H5/PWA (v2)

## Product decisions (locked)
- H5/PWA, compatible responsive with Android and iPhone.
- React + Vite; no Flet, no APK/native app.
- Local-first per-device storage via IndexedDB; no account/backend/cloud.
- Android Web Share Target when supported; iOS fallback Copy Link → Paste.
- Share opens Add Link form with URL prefilled; NEVER auto-save.
- Keep existing data fields: id, url, keywords, title, image_url, domain, saved_at.
- Do not delete or overwrite the legacy SQLite database.

## Current implementation (v2)
- Responsive two-column mobile / three-column desktop collection UI; no horizontal overflow at 320–1280px (verified).
- Search, source filters, add/edit/delete, JSON import/export.
- Duplicate URLs rejected on manual add (toast) and skipped on import, which now reports `Import N baru, N duplikat dilewati, N data tidak valid`.
- PWA manifest with Android `share_target` POST `/share`; maskable icons + 180px apple-touch-icon + iOS meta tags.
- Service worker (`public/sw.js`, cache version `lc-v3`):
  - App-shell cache-first (`app-shell-lc-v3`): precache `/`, index.html, manifest, icons; network-first navigation update.
  - Runtime cache (`runtime-lc-v3`) for hashed assets, cache-first.
  - Stale cache cleanup on activate.
- Incoming Android share payloads are queued in IndexedDB `meta/pendingShare` as an array of `{payload, at}` (not a single slot), so consecutive shares never overwrite each other. v1 single-string drafts are migrated on read.
- Card thumbnails: `image_url` > YouTube thumb (`i.ytimg.com`, derived from the video id) > Google s2 favicon > legacy glyph. Titles/thumbnails are enriched at save time (YouTube official oEmbed; noembed.com for other hosts; 6s timeout) and backfilled on load for links saved before this feature — hosts that return nothing are skipped for the session (`lc-meta-skip` in sessionStorage). TikTok/Instagram/Shopee stay favicon/glyph: they block anonymous scraping, and no third-party proxy is allowed (product rule).
- The page drains the queue on `?shared=1` (SW redirect target), on `LC_SHARE_QUEUED` message from the SW, after saving a draft when more remain queued, and on visibilitychange while `?shared=1` is still present.
- Closing the form without saving keeps the draft dropped by user intent; saving presents the next queued draft.
- Mobile UX: 16px inputs (no iOS focus zoom), safe-area-inset top/bottom, keyboard-open keeps the sheet in the visual viewport, 44px+ touch targets, no tap highlight delay.

## Verified (headless Chromium against `npm run build` output)
- Manual add, duplicate add rejected, edit (URL + title), delete via confirm dialog.
- Share queue: two consecutive drafts — first presented, second presented right after first save, empty queue after.
- Draft never auto-saved; closing the sheet stores nothing.
- Import: 1 valid + 1 duplicate + 1 malformed → `Import 1 baru, 1 duplikat dilewati, 1 data tidak valid`.
- Offline: with all network blocked, app shell loads from cache and renders the collection.
- Cache contents after load: `app-shell-lc-v2` = 5 shell files, `runtime-lc-v2` = hashed assets.

## Required verification on real devices (cannot be simulated here)
1. `npm install`, `npm run build`, deploy `dist` over HTTPS (see DEPLOY.md).
2. Android Chrome: install PWA, share a URL from Chrome/YouTube/TikTok → form opens prefilled → keyword → Save.
3. iPhone Safari: Add to Home Screen; Copy Link → paste flow.
4. Data persists across PWA updates (IndexedDB untouched by SW version change).

## Important
- Share Target support depends on browser/platform. Do not claim iOS PWA supports incoming share target.
- Static hosting must use HTTPS for PWA install and share target.
- Do not introduce a backend unless the product decision changes.
- Bump `VERSION` in `public/sw.js` on every deploy that changes assets, so stale caches are purged.
