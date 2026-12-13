KWITANSIKU - PAKET BUILD APK ANDROID

Isi folder:
- www/                 File aplikasi web (HTML, CSS, JavaScript, aset)
- package.json         Dependensi Capacitor
- capacitor.config.json Konfigurasi aplikasi Android
- .github/workflows/   Build APK otomatis di GitHub Actions

CARA MEMBUAT APK TANPA ANDROID STUDIO
1. Ekstrak ZIP ini.
2. Buat repository baru di https://github.com/new (akun GitHub diperlukan).
3. Upload seluruh ISI folder KWITANSIKU_ANDROID ke repository tersebut.
   Pastikan folder .github ikut terunggah.
4. Buka tab Actions di repository.
5. Pilih workflow "Build KWITANSIKU APK" lalu klik Run workflow.
   Workflow juga otomatis berjalan setelah file di-push ke branch main.
6. Tunggu sampai proses selesai dengan status hijau.
7. Buka hasil run workflow, bagian Artifacts, lalu unduh KWITANSIKU-APK.
8. Ekstrak hasil unduhan dan ambil app-debug.apk.
9. Kirim APK ke HP Android, buka file tersebut, lalu izinkan instalasi dari sumber ini jika diminta.

CATATAN PENTING
- APK ini adalah build debug untuk instalasi pribadi/pengujian, bukan rilis Play Store.
- Aplikasi web dibundel di dalam APK dan dirancang berjalan offline.
- Data disimpan di penyimpanan lokal aplikasi. Jangan hapus data aplikasi atau uninstall sebelum membuat cadangan, karena data lokal bisa ikut terhapus.
- Tombol cetak/simpan PDF menggunakan window.print(). Dukungan dialog cetak pada Android WebView perlu diuji di HP; jika tidak muncul, fungsi PDF perlu kita sesuaikan dengan modul cetak Android.
- Versi komputer asli tidak diubah oleh paket ini.
