# Link Collector H5 / PWA — LATEST

> ⭐ **BRANCH INI VERSI TERBARU** (`web-h5-latest`). Aplikasi sudah live di:
> **https://serene-trifle-e3ccb8.netlify.app**
> Lihat [DEPLOY.md](DEPLOY.md) untuk detail deployment. Branch `main` = prototype Python+Flet lama, branch `web-h5` = percobaan H5+Node lama. Gunakan yang di branch ini.

Satu aplikasi responsive untuk Android dan iPhone. Frontend React + Vite, penyimpanan lokal IndexedDB, tanpa backend, akun, atau cloud.

Tagline: **Save it. Tag it. Find it.**

## Jalankan lokal
1. Install Node.js LTS.
2. Buka folder project di terminal.
3. Jalankan `npm install`.
4. Jalankan `npm run dev`.
5. Buka alamat localhost yang ditampilkan Vite.

## Build dan hosting
- `npm run build` menghasilkan folder `dist/`.
- Panduan deploy gratis lengkap: lihat [DEPLOY.md](DEPLOY.md) (GitHub + Cloudflare Pages, Rp0).
- PWA install dan Share Target membutuhkan HTTPS (localhost untuk pengembangan).

## Fitur
- CRUD link lengkap: tambah, edit, hapus, buka; judul opsional, keyword, domain, tanggal.
- Pencarian di URL, judul, keyword, dan domain.
- Filter platform: All, TikTok, Shopee, Instagram, YouTube, Website (deteksi dari domain).
- URL duplikat ditolak saat tambah manual dan dilewati saat import, dengan laporan jumlah hasil.
- Export/import backup JSON dengan validasi.
- Offline: app shell + aset di-cache service worker; buka sekali saat online lalu aplikasi tetap jalan offline.
- Android: Share dari aplikasi lain → Link Collector → form Tambah Link terisi otomatis (draft tidak pernah tersimpan tanpa tombol Simpan).
- iPhone: iOS tidak mendukung share target masuk ke PWA; pakai Copy Link → paste.

## Install
- Android: buka URL HTTPS di Chrome → menu browser → Install app / Add to Home Screen.
- iPhone: buka URL HTTPS di Safari → Share → Add to Home Screen.

## Data dan backup
- Data link disimpan di IndexedDB browser pada perangkat tersebut.
- Clear site data, menghapus browser data, atau uninstall PWA dapat menghapus data. Gunakan Export Backup JSON secara berkala.
- Import JSON menghindari duplikasi berdasarkan URL dan menampilkan laporan: `Import N baru, N duplikat dilewati, N data tidak valid`.
- Data tidak otomatis tersinkron antar Android dan iPhone karena penyimpanan memang lokal per perangkat.

## Migrasi dari SQLite lama
Jangan hapus atau timpa database SQLite lama.
1. Salin file `links.db` ke folder kerja atau gunakan path aslinya.
2. Jalankan `python scripts/export_sqlite_to_json.py path/ke/links.db link-collector-migration.json`.
3. Buka PWA → ikon Import → pilih `link-collector-migration.json`.
4. Pastikan jumlah data benar sebelum memutuskan menyimpan arsip SQLite lama.

## Batasan
- Metadata/thumbnail otomatis belum diambil; kartu memakai visual kategori dan judul/keyword/domain.
- Belum ada sinkronisasi cloud.
- Share Target perlu dites pada Android fisik setelah deploy HTTPS dan install PWA.
