# Deploy Link Collector — Rp0 (GitHub + Cloudflare Pages)

Aplikasi ini 100% statis: tidak ada backend, database cloud, atau biaya.

## 1. Push ke GitHub (Free)

1. Buat akun di github.com kalau belum punya.
2. Buat repository baru, misal `link-collector` (Public, tanpa README karena repo ini sudah punya).
3. Dari folder project:

```bash
git init
git add .
git commit -m "Link Collector PWA v2"
git branch -M main
git remote add origin https://github.com/USERNAME/link-collector.git
git push -u origin main
```

## 2. Cloudflare Pages (Free)

1. Daftar/login di dash.cloudflare.com (tanpa kartu kredit).
2. Workers & Pages → Create → Pages → Connect to Git → pilih repo `link-collector`.
3. Build settings (pilih sesuai struktur repo):
   - **Repo berisi folder `link_collector_h5/`** (repo root = induk project):
     - Framework preset: **Vite**
     - Build command: `npm run build`
     - Build output directory: `link_collector_h5/dist`
     - Root directory: (kosong / `/`)
   - **Repo berakar langsung di project Vite** (isi repo = isi `link_collector_h5`):
     - Framework preset: **Vite**
     - Build command: `npm run build`
     - Build output directory: `dist`
     - Root directory: (kosong / `/`)

   Catatan: repositori hasil komit di `Temp/link-collector/link_collector_h5` adalah varian kedua (output `dist`).
4. Save and Deploy. URL gratis otomatis: `https://link-collector.pages.dev` (atau nama lain).

Update berikutnya: `git push` → Cloudflare build & deploy otomatis.

## 3. Install ke Home Screen

URL harus HTTPS (otomatis dari Cloudflare Pages).

**Android (Chrome):**
1. Buka URL aplikasi.
2. Menu ⋮ → "Install app" / "Add to Home screen".
3. Setelah terpasang, tombol Share di aplikasi lain akan menampilkan **Link Collector** — pilih itu untuk langsung membuka form Tambah Link dengan URL terisi.

**iPhone (Safari):**
1. Buka URL aplikasi.
2. Share → "Add to Home Screen".
3. iPhone tidak menerima share dari aplikasi lain ke PWA (keterbatasan iOS). Alur: **Copy Link → buka Link Collector → paste → isi keyword → Simpan.**

## 4. Catatan

- Data disimpan di IndexedDB browser per perangkat; tidak ada sinkronisasi antar perangkat.
- Update service worker otomatis: kunjungi ulang aplikasi sekali saat online, lalu offline pun tetap jalan.
- Export backup JSON secara berkala dari tombol ↥ di header.
