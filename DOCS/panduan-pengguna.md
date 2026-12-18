# Panduan Dashboard Oldvibescam

Untuk **owner** dan **karyawan**. Dashboard bisa dibuka di HP maupun laptop.

Semua jam di dashboard memakai **WIB**. Data booking ter-update sendiri tanpa perlu refresh: kalau ada pesanan baru, muncul notifikasi dan bunyi "ting".

---

## 1. Masuk

Buka alamat website, tambahkan **/admin** di belakangnya (atau klik **Admin** di bagian bawah website), lalu masuk dengan email dan password.

<img src="panduan/01-login.png" width="260" alt="Halaman login">

- Titik **hijau** di pojok kanan atas = data ter-update otomatis. Titik **merah** = koneksi putus; data tetap dicek ulang tiap 5 detik.
- Ikon 🔔 untuk menyalakan/mematikan bunyi notifikasi.

## 2. Ringkasan hari ini

Halaman pertama setelah masuk. Kotak berwarna di atas adalah hal yang **perlu ditindaklanjuti**:

<img src="panduan/02-ringkasan.png" width="260" alt="Ringkasan hari ini">

| Peringatan | Artinya | Yang perlu dilakukan |
|---|---|---|
| 🔴 **Terlambat kembali** | Kamera belum dikembalikan padahal jam kembali sudah lewat. Ditampilkan juga siapa penyewa berikutnya di unit itu. | Hubungi penyewa. Bila perlu, **perpanjang jam kembali** atau **pindah unit** booking berikutnya (khusus Canon M10). |
| 🟡 **Belum dibayar, lewat jam ambil** | Customer belum transfer padahal jam ambilnya sudah lewat. | Tanyakan ke customer. **Tolak** untuk membuka jadwal itu untuk orang lain, atau **Konfirmasi** bila ternyata sudah bayar. |

Di bawahnya ada angka hari ini: booking baru, menunggu pembayaran, jadwal ambil & kembali hari ini, unit yang tersedia sekarang.

> Pesanan yang belum dibayar sampai **pukul 23.59 WIB di hari pengambilan** otomatis berubah menjadi **Kedaluwarsa**, dan jadwalnya dibuka lagi.

## 3. Memproses pesanan

Menu **Booking** berisi semua pesanan. Bisa dicari dengan kode booking, nama, atau nomor WA, dan disaring per status atau tanggal.

<img src="panduan/03-daftar-booking.png" width="260" alt="Daftar booking">

Ketuk salah satu pesanan untuk membuka detailnya. Tombol yang muncul selalu sesuai tahap pesanan:

<img src="panduan/04-detail-booking.png" width="260" alt="Detail booking">

| Tahap | Tombol | Kapan dipakai |
|---|---|---|
| Menunggu pembayaran | **Konfirmasi bayar** | Transfer sudah masuk ke rekening |
| | **Tolak** | Tidak jadi / tidak bayar (jadwal dibuka lagi) |
| Dikonfirmasi | **Tandai diambil** | Customer datang mengambil kamera |
| Sedang disewa | **Tandai selesai** | Kamera sudah kembali dan sudah dicek |
| Kapan pun sebelum diambil | **Batalkan** | Pesanan dibatalkan (jadwal dibuka lagi) |

Tombol **Chat WhatsApp** langsung membuka chat ke customer dengan kode bookingnya.

### Saat customer mengambil kamera

Tekan **Tandai diambil**, lalu pilih **jenis jaminan** yang diterima (KTP / kartu pelajar / KTM / lainnya). Nomor dan foto identitas **tidak perlu** dicatat.

<img src="panduan/05-tandai-diambil.png" width="260" alt="Pilih jenis jaminan">

### Perpanjang jam kembali

Di detail pesanan → **Perpanjang jam kembali** → pilih tambahan jam (+1 jam, +2 jam, …) atau jam tertentu. Sistem menolak bila perpanjangan menabrak penyewa berikutnya dan menyebutkan pesanan mana yang tertabrak. Tidak ada denda yang dihitung.

### Pindah unit (Canon EOS M10)

Canon M10 punya 2 unit (putih & hitam). Di detail pesanan → **Pindah unit** → pilih unit lain. Sistem menolak bila unit tujuan sedang dipakai di jam itu.

Setiap perubahan tercatat di bagian **Riwayat** (siapa mengubah dan kapan).

## 4. Mencatat pesanan dari WhatsApp / Instagram

Menu **Tambah** (di HP) atau **Booking manual** (di laptop).

<img src="panduan/06-booking-manual.png" width="260" alt="Booking manual">

1. Pilih kamera. Untuk Canon M10, unit boleh dibiarkan **Otomatis**.
2. Pilih durasi (paket 24 jam / 6 jam, boleh digabung).
3. Pilih tanggal dan jam ambil dari kotak jam yang tersedia. Jam yang dicoret berarti sudah terisi atau masih dalam jeda 1 jam.
   Pelanggan yang datang langsung: centang **Isi jam manual**.
4. Isi nama dan nomor WA, lalu pilih **Sudah bayar** atau **Belum bayar**.
5. **Simpan booking**. Kalau jadwal ternyata bentrok, sistem langsung menolak dan menawarkan jam lain.

## 5. Timeline unit

Menu **Timeline**: jadwal setiap unit kamera dalam satu layar (harian atau mingguan). Geser ke samping untuk melihat jam lain. Ketuk blok untuk membuka pesanannya.

<img src="panduan/07-timeline.png" width="260" alt="Timeline unit">

- Warna blok = status (kuning menunggu bayar, biru dikonfirmasi, oranye sedang disewa, hijau selesai, hitam blokir).
- Blok **bergaris abu-abu** = jeda 1 jam setelah kamera kembali (unit belum bisa disewa lagi).
- Garis tepi **merah tebal** = terlambat kembali.

## 6. Blokir unit (servis / dipakai sendiri)

Menu **Menu → Blokir unit**: pilih unit, waktu mulai & selesai, dan alasan. Selama diblokir, unit tidak bisa dipesan. Blokir bisa dihapus kapan saja dari daftar **Blokir aktif**.

---

## Khusus owner

### Kamera & harga

Menu **Kamera & harga** → pilih kamera:

<img src="panduan/08-harga-paket.png" width="260" alt="Harga paket">

- **Info kamera**: nama, tipe, spesifikasi, deskripsi, dan **Tampil di katalog** (matikan untuk menyembunyikan kamera).
- **Harga paket**: ubah harga 24 jam / 6 jam, atau aktif/nonaktifkan paket. Harga baru hanya berlaku untuk pesanan baru; pesanan lama tetap memakai harga saat dipesan.
- **Foto produk**: **+ Tambah foto** dari HP/laptop (foto besar otomatis dikecilkan) atau tempel tautan foto. Di tiap foto ada tombol:
  - **Ganti**: pilih foto baru untuk menggantikan foto itu (posisi dan status foto utama tetap).
  - **← →**: geser urutan foto di galeri.
  - **Jadikan utama**: foto yang dipakai di kartu katalog.
  - **Hapus**.
- **Hasil foto dari customer**: contoh jepretan customer dengan kamera ini, tampil di halaman detail kamera dan di menu **Hasil foto** di website.
  1. **+ Pilih foto** (bisa sampai 10 sekaligus).
  2. Isi caption (mis. "Wisuda UNUD") dan kredit (mis. @akun IG customer) bila ada.
  3. Centang **Customer sudah setuju** — wajib, karena foto dan nama customer akan tampil publik.
  4. **Unggah**. Setelah itu tiap foto bisa **Ubah** (caption/kredit), **Sembunyikan/Tampilkan**, digeser urutannya, atau **Hapus**.
- **Cocok untuk**: nilai 1–5 untuk tiap acara (wisuda, konser, dll.). Nilai ini dipakai fitur rekomendasi di website.
- **+ Tambah kamera** di halaman daftar kamera untuk menambah model baru (isi harga 24 jam dan kode unit pertama).

### Unit

Menu **Unit**: tambah unit baru (mis. Canon M10 ketiga), ubah warna/catatan kondisi, atau ubah status:
- **Aktif**: bisa disewa.
- **Servis**: tidak dipilih sistem sampai diaktifkan lagi. Jika unit masih punya pesanan ke depan, dashboard menampilkan daftarnya supaya bisa dipindah.
- **Nonaktif**: unit tidak dipakai lagi. Unit yang pernah disewa tidak bisa dihapus, cukup dinonaktifkan.

### Pengaturan

Jam buka & tutup, jeda antar sewa (default 60 menit), interval pilihan jam ambil (30 menit), batas pesanan belum dibayar per nomor WA (3), batas durasi sewa, dan **info rekening** yang ditampilkan ke customer setelah memesan.

### Akun

Tambah akun karyawan, reset password, atau nonaktifkan akun (orang tersebut langsung keluar dan tidak bisa masuk lagi).

> Setelah login pertama, **ganti password** akun owner dan karyawan dari menu Akun.

---

## Pertanyaan yang sering muncul

**Kenapa jam tertentu tidak bisa dipilih padahal kamera sudah kembali?**
Ada jeda 1 jam setelah kamera kembali untuk pengecekan. Misalnya kamera kembali 14.00, pesanan berikutnya paling cepat 15.00.

**Kenapa paket 6 jam mulai 19.00 tidak bisa?**
Jam kembalinya 01.00, di luar jam operasional 06.00–24.00. Paket 6 jam paling malam dimulai 18.00 (kembali 24.00).

**Dua customer memesan unit terakhir di detik yang sama?**
Sistem hanya menerima satu; yang lain langsung mendapat pesan bahwa jadwal sudah terisi beserta saran jam lain.

**Customer lupa kode booking?**
Cari nama atau nomor WA-nya di menu **Booking**.
