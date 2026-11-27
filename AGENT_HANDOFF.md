# Brief untuk OMP Agent

Kembangkan project Link Collector ini dengan tetap memakai Python + Flet. Jangan migrasi ke Kotlin kecuali diminta.

## Prioritas pengerjaan
1. Jalankan project, perbaiki error kompatibilitas API Flet sesuai versi terpasang.
2. Pastikan database disimpan pada application data directory yang writable di Android (gunakan API path Flet/platform yang sesuai).
3. Implementasikan Android Share Intent agar URL dari browser, Instagram, YouTube, WhatsApp, dan aplikasi lain bisa diterima. Periksa dokumentasi Flet versi yang digunakan; lakukan konfigurasi Android manifest dan native bridge/plugin bila dibutuhkan. Jangan mengklaim fitur share berfungsi sebelum diuji pada perangkat Android.
4. Perbaiki kartu koleksi: tampilkan thumbnail jika tersedia, fallback jika tidak.
5. Tambahkan detail screen yang menampilkan keyword, domain, URL, tombol buka, edit, delete.
6. Tambahkan paste-from-clipboard button.
7. Buat validasi URL, keyword wajib, duplicate handling, dan search partial/case-insensitive tetap berjalan.
8. Tambahkan test untuk database CRUD dan pencarian.

## Acceptance criteria
- Tidak bisa menyimpan URL invalid.
- Tidak bisa menyimpan tanpa keyword.
- Metadata gagal tidak menggagalkan penyimpanan.
- URL duplikat diberi pesan.
- Search `kopi` menemukan keyword `resep kopi susu`.
- Edit dan delete berfungsi.
- Grid/List berfungsi.
- Link dibuka melalui browser/app asal.
- Share intent benar-benar menerima URL di perangkat Android.

## Aturan
- Tidak perlu API key.
- Tidak perlu AI.
- Jangan menambahkan backend/login untuk MVP.
- Pertahankan struktur sederhana dan dokumentasikan setiap dependensi native.
