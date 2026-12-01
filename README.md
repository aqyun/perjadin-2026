# PerdinKu 2026

## Struktur halaman

- `index.html` berisi kerangka aplikasi, navigasi, dan elemen bersama.
- `partials/pages/` berisi markup untuk setiap halaman/modul.
- `partials/shared/modals.html` berisi modal yang digunakan bersama.
- `js/00-load-pages.js` memuat partial sebelum memuat modul aplikasi. Urutan script aplikasi tetap dikelola di file ini.
- `js/00-page-templates.js` adalah bundle fallback untuk membuka aplikasi langsung melalui `file://`.

Untuk memperbarui bundle setelah mengubah file di `partials/`, jalankan `powershell -ExecutionPolicy Bypass -File scripts\build-page-templates.ps1`. Saat dibuka melalui HTTP atau GitHub Pages, aplikasi tetap memuat partial langsung dari file sumber.
