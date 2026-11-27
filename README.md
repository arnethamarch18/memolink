# Link Collector — Python + Flet prototype

Prototype Android-first untuk menyimpan URL dengan keyword dan mencarinya kembali. Data tersimpan lokal di SQLite; tidak perlu API key atau backend.

## Fitur
- Tambah URL manual (valid: http/https; tanpa scheme otomatis diberi `https://`)
- Keyword wajib
- Deteksi URL duplikat
- Simpan lokal menggunakan SQLite (di application data directory saat jalan sebagai app Flet; fallback folder project untuk script/test)
- Ambil judul dan gambar Open Graph secara best-effort — metadata gagal tidak menggagalkan penyimpanan
- Thumbnail dengan fallback bila gagal dimuat
- Pencarian keyword case-insensitive dan partial match
- Grid/List view (SegmentedButton)
- Edit keyword dan hapus link
- Paste URL dari clipboard (mengekstrak URL pertama dari teks)
- Buka URL via UrlLauncher

## Jalankan di komputer
Python 3.10+. Dikembangkan dan diuji dengan Python 3.14 + flet 1.1.4.

```bash
python -m venv .venv
# Windows:
.venv\Scripts\activate

pip install -r requirements.txt
python main.py
```

## Test

```bash
.venv\Scripts\python -m pytest tests/ -q
```

## Build APK Android

```bash
flet build apk
```

Prasyarat: JDK 17 + Android SDK (flet CLI akan menginstal otomatis bila belum ada).
Kebutuhan wheel Android untuk paket binary: requests/bs4 murni Python, aman.

### Android Share Intent (SIAP DI MANIFEST, HANDLER BELUM DIUJI DI HP)

`pyproject.toml` sudah mendeklarasikan intent filter SEND `text/plain`, jadi app akan muncul di share sheet Android. **Menerima** teks yang dibagikan membutuhkan native bridge; scaffolding `handle_shared_route()` di `main.py` sudah menunggu route dari deep link. Ini belum diuji di perangkat — jangan anggap berfungsi sebelum dites di HP.

## Catatan MVP / keterbatasan
1. Share intent: manifest terpasang, mekanisme terima datanya perlu bridge + uji perangkat nyata.
2. Metadata best-effort: banyak situs membatasi scraping atau tidak menyediakan Open Graph.
3. Belum ada akun, cloud sync, atau enkripsi.

## Struktur
- `main.py`: UI dan navigasi
- `database/db.py`: SQLite CRUD dan pencarian (lokasi DB app-scoped)
- `services/metadata.py`: pengambilan Open Graph
- `services/urls.py`: normalisasi/validasi URL dan ekstraksi URL dari teks
- `tests/test_db.py`: test CRUD, search, validasi URL
- `pyproject.toml`: konfigurasi build Android (intent filter, permission)
- `AGENT_HANDOFF.md`: instruksi lanjutan untuk coding agent

## Kompatibilitas flet 1.x (penting)
- `ft.View(route="/", controls=[...])` — **wajib keyword**; gaya lama `ft.View("/", [...])` menghasilkan layar abu-abu tanpa error.
- `ft.run(main)` (bukan `ft.app`), `page.show_dialog(...)`/`page.pop_dialog()` (bukan `page.open/close`).
- `page.push_route()` async — panggil via `page.run_task(...)`.
- `page.window.width/height`, `page.launch_url` → `UrlLauncher().launch_url(...)`, clipboard → `Clipboard().get()`.
- `ft.Button`/`ft.TextButton` (bukan ElevatedButton), `ft.PopupMenuItem(content=...)`, `ft.Border.all(...)`, `ft.Alignment.CENTER`.
