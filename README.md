# Link Collector — versi Web (H5)

Versi web murni dari Link Collector: **tanpa build Android/iOS**, dibuka lewat browser (HP, laptop, apa saja). Backend Node.js + SQLite lokal; frontend HTML/CSS/JS murni + PWA.

Server jalan **di VPS/PC**, jadi app tetap bisa diakses walaupun HP mati/ganti perangkat. (Beda dengan versi Flet, yang datanya dulu terikat ke device/server tempat app dibuka.)

## Jalankan

```bash
npm install
npm start
```

- Buka `http://localhost:3000` di browser.
- Ganti port dengan `PORT=8080 npm start` atau `.env` (lihat `.env.example`).
- Lokasi DB bisa diarahkan dengan `LINK_COLLECTOR_DB_DIR` (default: `./data`).

## Deploy biar bisa diakses di mana saja

Jalankan di VPS/hosting Node:

```bash
git clone <repo> && cd link-collector-web
npm ci --omit=dev
PORT=3000 node server.js
```

Lalu expose lewat reverse proxy (Caddy/Nginx) + HTTPS. Catatan penting:

- **HTTPS wajib** untuk fitur PWA "Install ke home screen" dan Web Share Target (share sheet Android). HTTP LAN biasa masih jalan sebagai web biasa, tapi tombol install/manifestnya nonaktif (manifest dikirim, tapi browser menolak install + SW tidak terdaftar di non-HTTPS).
- **Tanpa HTTPS, `manifest.json` di-404-kan** oleh `server.js` (lihat `noManifest`), supaya browser tidak menampilkan banner "install" yang tidak berfungsi.

## Fitur

- Tambah URL manual (validasi scheme/host; tanpa scheme otomatis diberi `https://`)
- Keyword wajib; duplikat ditolak (HTTP 409)
- Judul + gambar Open Graph diambil best-effort (gagal metadata tidak menggagalkan penyimpanan)
- Thumbnail dengan fallback bila gagal dimuat
- Pencarian keyword/url, partial match + case-insensitive
- Grid/List view (tersimpan di `localStorage`)
- Edit keyword & hapus link (dialog native `<dialog>`)
- PWA installable; app shell cached (`sw.js`) supaya buka ulang lebih cepat
- **Web Share Target**: app bisa muncul di share sheet Android; link dari app lain (WhatsApp/YouTube/Chrome) langsung disimpan

## API

| Method | Path             | Fungsi                                  |
| ------ | ---------------- | --------------------------------------- |
| GET    | `/api/links?q=`  | Daftar/cari link (search LIKE, NOCASE)  |
| GET    | `/api/links/:id` | Detail 1 link                           |
| POST   | `/api/links`     | Simpan link (`{url, keywords}`)         |
| PATCH  | `/api/links/:id` | Ubah keyword (`{keywords}`)             |
| DELETE | `/api/links/:id` | Hapus link                              |
| POST   | `/share`         | Share Target (form-encoded `url/text`)  |

## Struktur

```
server.js            Express + route API + share target
database/db.js       node:sqlite (schema & CRUD, port dari database/db.py)
services/urls.js     normalisasi/validasi URL (port services/urls.py)
services/metadata.js fetch Open Graph (port services/metadata.py)
public/              UI (index.html, styles.css, app.js, manifest, icons, sw)
data/                links.db (dibuat otomatis)
```

## Migrasi data dari versi Python/Flet

File SQLite-nya kompatibel (schema sama). Salin `links.db` lama ke folder `data/`:

```bash
cp /path/to/versi-lama/links.db data/links.db
```

## Catatan MVP / keterbatasan

1. Belum ada akun/auth — data server bisa diakses siapa pun yang tahu URL. Untuk publik, tambahkan basic auth/reverse-proxy auth.
2. Metadata OG best-effort; banyak situs membatasi scraping.
3. Share target butuh HTTPS + install PWA di Android (Chrome). Di iOS, share-sheet target tidak tersedia (keterbatasan Safari), tapi app tetap bisa dibuka via Safari dan disimpan ke home screen.
4. Node 22.5+ dibutuhkan untuk modul `node:sqlite`.
