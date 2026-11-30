# Deploy Link Collector (web) — biar bisa diakses di mana saja

Pilih salah satu. **Pilihan A paling cepat**, tidak perlu beli apa-apa.

---

## A. Cloudflare Tunnel (pakai PC/VPS yang sudah jalan ini)

Aplikasi tetap jalan di PC ini, tapi punya URL publik lewat Cloudflare. Gratis, tanpa buka port router.

1. Install cloudflared (Windows):
   ```
   winget install Cloudflare.cloudflared
   ```
2. Login & buat tunnel:
   ```
   cloudflared tunnel login
   cloudflared tunnel create link-collector
   cloudflared tunnel route dns link-collector linkcollector.<subdomain-kamu>.cloudflare.dev
   cloudflared tunnel run --url http://localhost:3002 link-collector
   ```
3. App live di `https://linkcollector.<subdomain>.cloudflare.dev` — bisa dibuka dari HP di mana saja.

Notes:
- PC harus tetap nyala (app ada di PC). Kalau mati, URL down.
- HTTPS otomatis, jadi PWA install + share sheet Android langsung jalan.
- Biar auto-start, buat Windows service: `cloudflared service install` (atau jadikan startup script).

## B. VPS / hosting Node (nggak tergantung laptop)

Beli/gunakan VPS (Yang sudah pernah dipakai: 116.204.x.x dst). Steps:

1. Upload project ini (git clone dari repo, atau scp folder).
2. Di server:
   ```
   cd link-collector-web
   npm ci --omit=dev
   PORT=3000 node server.js
   ```
3. Pakai PM2 biar jalan terus:
   ```
   npm i -g pm2
   pm2 start server.js --name linkcollector
   pm2 save && pm2 startup
   ```
4. HTTPS: pakai Caddy (paling gampang, auto Let's Encrypt):
   ```
   Caddyfile:
   linkcollector.domainkamu.com {
     reverse_proxy localhost:3000
   }
   caddy start
   ```
   Atau Nginx + certbot. Set `TRUST_PROXY=1` di .env kalau pakai proxy.

## C. Railway / Render / Fly.io (PaaS, tanpa server sendiri)

- Push project ini ke GitHub repo.
- Buat service baru di Railway/Render, set:
  - Build command: `npm ci --omit=dev`
  - Start command: `node server.js`
- Dapat HTTPS domain gratis dari platform. DB SQLite disimpan di volume yang di-mount ke folder `data/`.

---

## Catatan penting

- **Database**: SQLite disimpan di file `data/links.db`. Di VPS/PaaS, pastikan folder `data/` persistent (volume mount di Railway/Render/Fly, atau disk di VPS). Kalau di container ephemeral tanpa volume, data hilang tiap restart.
- **Auth**: App ini belum punya login. Kalau URL publik, siapa pun yang tahu URL bisa lihat/tambah/hapus link. Tambahkan basic auth di reverse proxy (Caddy/Nginx), atau minta saya tambah PIN/password kecil di server.
- **HTTPS**: Wajib untuk PWA "install to home screen" + Android share sheet. Pakai A/B/C di atas, semua sudah HTTPS kecuali LAN.
- **Backup DB**: `data/links.db` bisa di-copy kapan saja (SQLite file tunggal).

## Migrasi data lama dari versi Flet/Python

File DB kompatibel. Salin `links.db` dari folder app lama ke `data/`:

```
# dari versi Flet web di laptop ini:
copy "%USERPROFILE%\Downloads\link-collector-python-flet\.flet\storage\data\links.db" "%USERPROFILE%\Downloads\link-collector-web\data\links.db"
```
