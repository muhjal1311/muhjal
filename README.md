# Muhjal — Hospital Assistant

Demo antarmuka web responsif berbahasa Indonesia untuk asisten operasional rumah sakit. Dibuat dengan HTML, CSS, dan JavaScript tanpa proses build atau server aplikasi.

## Menjalankan

Buka `index.html` di browser modern, atau jalankan server statis dari folder proyek, misalnya:

```powershell
python -m http.server 8000
```

Kemudian buka `http://localhost:8000`.

## Akun demo

| Peran | Email | Kata sandi |
|---|---|---|
| Admin | `admin@muhjal.local` | `admin123` |
| Staf | `staf@muhjal.local` | `staf123` |

Akun ini hanya untuk demonstrasi. Pengelolaan pengguna demo hanya mengubah daftar lokal, tidak membuat kredensial yang dapat digunakan untuk masuk.

## Fitur demo

- Dashboard dengan indikator dan aktivitas operasional **sintetis**.
- Chat berisi respons contoh berbasis aturan lokal; tidak memanggil model AI atau sistem rumah sakit.
- Analisis PDF, DOCX, TXT, MD, dan CSV di browser. PDF memakai PDF.js dari cdnjs dan DOCX memakai Mammoth dari esm.sh. Untuk PDF/DOCX diperlukan koneksi internet agar pustaka dapat dimuat. Berkas yang dipilih tidak diunggah atau disimpan; parsing berlangsung di perangkat. Teks, PDF hasil pindai, atau dokumen yang tidak dapat diekstrak menghasilkan pesan kesalahan, bukan ringkasan rekaan.
- Draf laporan operasional dari indikator contoh, dapat disimpan di browser dan diunduh sebagai teks.
- Data sesi demo, chat, pengguna, dan laporan disimpan di `localStorage` browser pada perangkat ini. Berkas analisis tidak disimpan.

## Privasi, keselamatan, dan batasan

- **Jangan masukkan atau memilih informasi pasien, rekam medis, kredensial, atau data sensitif.** Data lokal dapat terlihat oleh pengguna lain yang memakai profil/perangkat browser yang sama.
- Dashboard dan laporan memakai data contoh, bukan data rumah sakit yang sebenarnya.
- Chat dan ringkasan dokumen adalah simulasi lokal, bukan keluaran AI dan bukan nasihat klinis. Semua informasi klinis wajib diverifikasi tenaga kesehatan; jangan gunakan aplikasi demo untuk diagnosis atau keputusan perawatan.
- Autentikasi demo tidak aman: akun, peran, dan penyimpanan berada di sisi klien serta dapat diubah lewat browser. Ini **bukan** kontrol akses, audit trail, atau database produksi.
- Untuk keadaan darurat, hubungi layanan darurat setempat atau tenaga kesehatan.

## Yang diperlukan untuk produksi

Belum ada backend, database, autentikasi aman, API AI, atau integrasi sistem rumah sakit yang dikonfigurasi. Untuk penggunaan nyata, tambahkan backend terautentikasi dan kontrol akses berbasis peran, database dengan kebijakan keamanan/retensi yang sesuai, audit log, pengelolaan rahasia di server, serta endpoint AI yang disetujui. Jangan menaruh kunci API di JavaScript browser. Tinjau privasi, keamanan, regulasi, dan alur verifikasi klinis sebelum menghubungkan dokumen atau data nyata.

Workflow GitHub Pages yang sudah tersedia menerbitkan situs statis ini saat ada push ke branch `main`.
