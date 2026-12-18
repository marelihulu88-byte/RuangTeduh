# Panduan Pemasangan RuangTeduh (versi aman)

Panduan ini untuk memasang backend RuangTeduh ke Cloudflare. Website utama di GitHub Pages tidak diubah oleh panduan ini.

## Sebelum mulai

Pastikan:
- Worker Cloudflare bernama `ruangteduh-api`.
- Database D1 bernama `ruangteduh-db`.
- Binding database di Worker bernama persis `DB` dan menunjuk ke `ruangteduh-db`.
- Tabel D1 yang sudah dibuat tersedia: `users`, `sessions`, `posts`, `comments`, `favorites`, `reports`, dan `app_state`.

**Penting:** kode backend baru belum aktif sampai langkah Deploy dilakukan. Jangan menghapus database atau tabel yang sudah ada.

## Langkah tambahan — Buat tabel pembatas percobaan login

Sebelum Deploy kode Worker terbaru, buka **D1 → ruangteduh-db → Console** lalu jalankan SQL ini satu kali:

```sql
CREATE TABLE IF NOT EXISTS auth_rate_limits (
  bucket TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL DEFAULT 0,
  window_started_at INTEGER NOT NULL
);
```

Tabel ini menyimpan penghitung percobaan login/setup yang sudah di-hash, bukan alamat IP mentah atau kata sandi. Worker membatasi percobaan berulang dan memberi jeda sekitar 15 menit setelah lebih dari 10 percobaan dalam satu kombinasi alamat jaringan dan akun.

## Langkah 1 — Buka kode Worker

1. Masuk ke Cloudflare.
2. Buka **Workers & Pages**.
3. Pilih Worker **ruangteduh-api**.
4. Pilih **Edit code**.
5. Biarkan tab editor terbuka.

## Langkah 2 — Salin kode backend baru dari GitHub

1. Buka file ini di GitHub:
   https://github.com/marelihulu88-byte/RuangTeduh/blob/ruangteduh-secure-admin/secure-worker.js
2. Pastikan alamat GitHub menunjukkan branch **ruangteduh-secure-admin**, bukan `main`.
3. Buka tampilan kode, lalu pilih dan salin seluruh isi file `secure-worker.js`.
4. Kembali ke editor Cloudflare.
5. Buka file `worker.js` di editor.
6. Ganti seluruh isi `worker.js` dengan kode yang baru disalin.
7. Jangan mengubah nama binding database: harus tetap `DB`.

## Langkah 3 — Pasang kunci setup Admin secara rahasia

Sebelum Deploy, Worker perlu mempunyai secret bernama persis:

`ADMIN_SETUP_KEY`

1. Buka pengaturan Worker **ruangteduh-api**.
2. Cari bagian **Variables and Secrets** atau **Settings → Variables**.
3. Tambahkan sebuah **Secret** (bukan Plaintext variable).
4. Nama secret: `ADMIN_SETUP_KEY`.
5. Isi nilainya dengan kunci rahasia baru yang panjang dan sulit ditebak.
6. Simpan.

Jangan menaruh kunci ini di GitHub, di file JavaScript, atau mengirimkannya melalui chat. Simpan sendiri dengan aman.

## Langkah 4 — Deploy backend baru

1. Kembali ke editor kode.
2. Pastikan kode baru sudah ditempel seluruhnya.
3. Pastikan binding `DB` masih menunjuk ke database `ruangteduh-db`.
4. Klik **Deploy**.
5. Tunggu sampai Cloudflare menyatakan deployment berhasil.

Deploy mengganti backend lama dengan backend yang memakai autentikasi dan pembatasan akses. Jangan lakukan langkah ini sebelum kode dan binding diperiksa.

## Langkah 5 — Tes sambungan database

Buka alamat berikut di tab browser:

https://ruangteduh-api.marelihulu88.workers.dev/?action=health

Hasil yang diharapkan:

```json
{"ok":true,"service":"RuangTeduh API","database":"connected"}
```

Jika hasilnya berbeda:
- `Binding D1 DB belum tersedia`: periksa binding bernama `DB`.
- Error database atau tabel tidak ditemukan: periksa apakah tabel D1 yang disebut pada bagian awal sudah dibuat.
- Jangan menghapus database. Perbaiki binding atau tabel yang kurang terlebih dahulu.

## Langkah 6 — Periksa status Admin

Buka:

https://ruangteduh-api.marelihulu88.workers.dev/?action=admin_status

Jika belum pernah membuat Admin, hasilnya akan menunjukkan `adminExists: false`. Jika sudah ada, hasilnya `adminExists: true`.

## Langkah 7 — Buat akun Admin pertama

1. Buka website RuangTeduh dari GitHub Pages.
2. Gunakan menu/form setup Admin pertama jika ditampilkan.
3. Username Admin sudah ditetapkan: `ptrtgtrp`.
4. Masukkan kunci `ADMIN_SETUP_KEY` yang tadi Anda buat di Cloudflare.
5. Buat kata sandi Admin minimal **12 karakter**.
6. Simpan kata sandi dengan aman.

Pembuatan Admin hanya bisa dilakukan satu kali. Setelah Admin dibuat, gunakan halaman Login Admin biasa. Jangan membagikan kunci setup atau kata sandi kepada siapa pun.

## Setelah Admin berhasil masuk

- Kata sandi Admin dapat diganti dari menu pengaturan Admin. Masukkan kata sandi lama dan kata sandi baru minimal 12 karakter.
- Setelah kata sandi diganti, sesi Admin di perangkat lain akan dikeluarkan.
- Tautan audio HTTPS yang dipasang dari menu Admin disimpan ke database dan dapat dimuat kembali.
- File audio yang dipilih dari komputer hanya berlaku di perangkat/browser tersebut. File itu belum diunggah ke penyimpanan bersama, sehingga pengunjung lain tidak otomatis mendengarnya.

## Catatan penting tentang fitur akun

- Login dan pendaftaran email + kata sandi sudah disiapkan.
- Kata sandi disimpan sebagai hash PBKDF2, bukan teks biasa.
- **Email pengguna belum diverifikasi melalui kode email/OTP.** Jadi jangan menganggap alamat email sudah terbukti milik pendaftar.
- Login Google masih dinonaktifkan karena verifikasi Google di backend belum dipasang.
- OTP email asli dan pembatasan percobaan login masih perlu ditambahkan sebelum aplikasi dipakai secara luas.

## Kondisi website utama

Perubahan ini berada di branch `ruangteduh-secure-admin`. Branch `main` belum digabung atau diubah oleh panduan ini. Jangan melakukan Merge/Pull Request ke `main` sebelum backend berhasil diuji.
