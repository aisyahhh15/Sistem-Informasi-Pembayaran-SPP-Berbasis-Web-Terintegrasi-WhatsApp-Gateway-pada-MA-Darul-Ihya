# Sistem Informasi Keuangan SPP — MA Darul Ihya

Aplikasi administrasi pembayaran SPP dengan frontend React/Vite dan backend Express/MySQL. Data operasional diambil melalui API dari database server; sesi login frontend menggunakan token akses.

## Menjalankan aplikasi

Persyaratan: Node.js 20 atau lebih baru, npm, dan MySQL.

1. Siapkan database `spp_db` dan konfigurasi backend berdasarkan `sot_backend/.env.example`. Simpan rahasia hanya di file `.env` lokal backend.
2. Jalankan backend dari direktori `sot_backend`:

   ```bash
   npm install
   npm start
   ```

3. Jalankan frontend dari direktori proyek ini:

   ```bash
   npm install
   npm run dev
   ```

Untuk build frontend: `npm run build`. Pemeriksaan backend: `npm run check`; pengujian backend: `npm test` dari direktori backend.

## Arsitektur dan fitur

- Frontend React menggunakan API backend untuk login, dashboard, siswa, kelas, tarif, tagihan, transaksi, laporan, akun, template dan riwayat pesan.
- Backend Express memakai MySQL, autentikasi JWT, hash kata sandi, pemeriksaan role, validasi request, serta integrasi gateway WhatsApp yang dikonfigurasi di server.
- Pembayaran rapel dialokasikan per tagihan dan kuitansi dicetak melalui dialog cetak browser.
- Laporan dapat dicetak/disimpan sebagai PDF melalui browser atau diunduh sebagai CSV.
- Status WhatsApp “Terkirim” ditampilkan untuk penerimaan request yang terkonfirmasi atau bukti pengiriman lanjutan; status belum pasti tidak dihitung sebagai terkirim.
- Pengiriman WhatsApp memerlukan konfirmasi operator. Jangan gunakan suite test untuk mengirim pesan nyata.

## Database dan rahasia

Jangan memasukkan token API, kata sandi database, atau kredensial akun ke source control. Jangan menjalankan migration atau perubahan data produksi sebelum membuat dan memverifikasi backup yang sesuai. Migration berada di `sot_backend/database/migrations`.

## Pemeriksaan

Jalankan test frontend dengan `npm test`. Jalankan `npm run check` dan `npm test` di backend, lalu `npm run build` di frontend. Verifikasi visual/browser perlu dilakukan terhadap server lokal yang terhubung ke database pengujian.
