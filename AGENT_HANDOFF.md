# Agent handoff — Memolink (Link Collector H5/PWA v3)

## Memolink safe update (2 Des 2026)
Rebrand + redesign + folder feature sesuai `Downloads/Memolink-Developer-Handover/` dan
SAFE UPDATE INSTRUCTIONS user. Semua fungsi v2 dipertahankan; verifikasi headless PASS
(lihat daftar di bawah). SW `lc-v6`. Backup pra-update: `link-collector/link_collector_h5_backup_20261202_104219.tar.gz`.

### Yang berubah
- **Desain**: design-tokens.json → CSS variables (`--md-*`, `--m3-*`) di `src/style.css`;
  Roboto; lavender/purple M3; Home = search `Type what you have on mind` + tombol Sort
  (⇅) + View (▦/☰) + chip platform + section Folder/Latest/All collapsible (satu terbuka)
  + folder strip horizontal + FAB (+) dengan pilihan Folder/Link.
- **Folder**: store baru `folders` (IndexedDB v2, nama DB tetap `link-collector-local`), field
  opsional `folder_id` di link record (1 link maks 1 folder; link lama tanpa field = untagged).
  CRUD folder (create/rename/delete), move link via card menu → Pindah folder, dropdown folder
  di form link dengan `Add New…`, folder strip menampilkan nama + jumlah link + menu
  (rename/hapus). Hapus folder melepas link-nya (tidak menghapus link).
- **Sort**: Latest/Oldest Date Added, Title, Keyword (menu ⇅, persist di localStorage `lc-sort`).
- **View**: Grid/List (persist `lc-view`); List = row horizontal, tanpa chip folder.
- **Onboarding**: carousel 3 slide pertama kali (`lc-onboarded`), page indicator, tombol
  + ADD LINK (langsung buka form), Skip.
- **Export/Import v2**: backup JSON baru menyertakan `folders` + field `folder` per link
  (nama). Import menerima file v1 maupun v2; folder dari backup dibuat jika belum ada.
- **Branding**: nama Memolink, manifest + theme_color `#6f4db3`, offline page, index.html.

### Yang TIDAK berubah
- Data fields existing `id,url,keywords,title,image_url,domain,saved_at` tetap; `folder_id`
  hanya field tambahan nullable.
- Semua mekanisme share queue, SW lc-v6 (hanya VERSION bump), offline, safe-area, keyboard
  sheet, hook `window.__LC_TEST__` (sheetMode kini "add"/"edit"/"folder").

### Verifikasi headless (PASS semua) 2 Des 2026
- Onboarding: tampil, 3 slide + dots, skip, tidak muncul ulang, ADD LINK buka form. PASS
- Add/edit/delete link, duplikat ditolak ("Link sudah ada di koleksi."). PASS
- Search ("rickroll"→1 kartu), filter chip Shopee (+checkmark, toggle ke All). PASS
- Sort 4 opsi + arah benar (oldest → TikTok 1 Jan paling atas; keyword → alfabetis). PASS
- Grid/List switch + persist reload; section accordion (buka satu menutup lain) + persist. PASS
- Folder: create (FAB→Folder, tombol Simpan disabled saat kosong), rename, hapus
  (link selamat jadi untagged), move via card menu, dropdown Add New, duplikat nama ditolak. PASS
- Import v1: `3 baru, 0 duplikat, 1 tidak valid`; re-import: `0 baru, 3 duplikat, 1 invalid`;
  v2 dengan folder → folder `Resep` dibuat + link ter-tag. PASS
- Share queue: draft di `meta/pendingShare` → `?shared=1` membuka form prefilled, tidak
  auto-save, close membuang draft. PASS
- Offline (network blocked): app shell + React boot dari cache SW lc-v6, brand Memolink. PASS
- Mobile 390px & desktop 1280px: tanpa horizontal overflow; sheet FAB + pilihan Folder/Link. PASS

### Catatan pengujian fisik (belum dilakukan, butuh HP)
- Install PWA + share dari aplikasi Android (cold/warm start).
- Safe-area & keyboard di perangkat iOS/Android nyata.

---

# Riwayat v2 — Link Collector H5/PWA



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
