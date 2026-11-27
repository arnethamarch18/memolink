# Link Collector — Python + Flet prototype

Prototype Android-first untuk menyimpan URL dengan keyword dan mencarinya kembali. Data tersimpan lokal di SQLite; tidak perlu API key atau backend.

## Fitur saat ini
- Tambah URL manual
- Validasi URL dan keyword wajib
- Deteksi URL duplikat
- Simpan lokal menggunakan SQLite
- Ambil judul dan gambar Open Graph secara best-effort
- Tetap menyimpan link jika metadata gagal
- Pencarian keyword case-insensitive dan partial match
- Grid/List view
- Edit keyword dan hapus link
- Buka URL asli

## Jalankan di komputer
Disarankan Python 3.10+.

```bash
python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS/Linux:
source .venv/bin/activate

pip install -r requirements.txt
python main.py
```

## Build APK Android
Flet menyediakan tooling build Android. Pastikan Android SDK/JDK sesuai dokumentasi Flet yang digunakan.

```bash
pip install -r requirements.txt
flet build apk
```

Jika perintah build belum tersedia, install/upgrade Flet CLI:
```bash
pip install --upgrade flet
```

## Catatan MVP / keterbatasan
1. Integrasi Android Share Intent belum dipasang pada scaffold ini. Fitur input manual sudah tersedia. Share Intent perlu konfigurasi Android manifest/intent handling sesuai versi Flet, lalu diuji di perangkat nyata.
2. Database SQLite berada di folder project untuk memudahkan prototype desktop. Untuk APK produksi, pindahkan DB ke direktori aplikasi menggunakan path aplikasi Flet/platform agar writable dan persisten.
3. Metadata hanya best-effort. Banyak situs membatasi scraping atau tidak menyediakan Open Graph.
4. Preview image URL dapat gagal dimuat; kartu tetap menampilkan fallback.
5. Belum ada akun, cloud sync, atau enkripsi.

## Struktur
- `main.py`: UI dan navigasi
- `database/db.py`: SQLite CRUD dan pencarian
- `services/metadata.py`: pengambilan Open Graph
- `AGENT_HANDOFF.md`: instruksi lanjutan untuk coding agent
