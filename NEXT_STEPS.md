# MemoLink — Status terakhir (2026-11-28, ±01:15 WIB)

## Udah jadi
- APK build sukses (fix OOM: `-Xmx2048M` di `pyproject.toml`)
- APK ada di **Desktop (OneDrive)** dan `build/apk/link-collector.apk` — 140 MB, **belum** diinstall di HP
- Fix SafeArea udah di-commit + push (`2bab6ec`): status bar Android gak nimpa lagi — **belum** di-build ke APK
- Commit & push GitHub aman semua (`arnethamarch18/memolink`)
- Preview desktop masih jalan (window "Link Collector") — boleh ditutup

## Step berikutnya pas balik
1. `flet build apk` (biar SafeArea masuk ke APK) — ±10–15 menit
2. Copy APK baru ke Desktop buat diinstall ulang di HP
3. Install & tes: status bar kebaca bersih, tes simpan link
4. (Opsional) arnetha upload APK ke GitHub Releases — kamu kirim filenya via WA/Drive

## Cara lanjut
Buka omp di folder project ini, bilang "lanjut MemoLink" — konteks langsung di-load.
