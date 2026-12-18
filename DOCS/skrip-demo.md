# Skrip Demo ke UMKM (T-135)

Durasi ±15 menit. Tujuan: membuktikan 4 indikator PRD 4.2: (1) rekomendasi relevan, (2) cek ketersediaan sesuai jadwal, (3) **menolak pemesanan bentrok**, (4) dashboard ter-update **tanpa refresh**.

## Persiapan (H-1 / 30 menit sebelum)

1. Reset data demo (booking dummy dibuat relatif terhadap hari demo):
   ```bash
   cd backend && npm run demo:reset          # lokal
   # server demo: ALLOW_DEMO_RESET=true npm run demo:reset
   ```
2. Jalankan smoke test ke URL demo: `BASE_URL=<url> npm run smoke` → harus 12/12 lulus.
3. Siapkan 3 layar:
   - **Layar A (proyektor/laptop)**: website customer, mode HP (DevTools → 390 px) atau HP yang di-mirror.
   - **Layar B (laptop owner)**: login owner → **Ringkasan**.
   - **Layar C (HP karyawan)**: login karyawan → **Ringkasan**. Pastikan titik hijau (real-time aktif) dan bunyi notifikasi nyala.
4. Catat 1 kamera + jam yang **sudah terisi** di data demo untuk adegan bentrok: buka Timeline, mis. Fujifilm X-A3 hari ini 15.00–21.00.

## Alur

| # | Siapa / layar | Langkah | Yang ditunjukkan ke owner |
|---|---|---|---|
| 1 | Presenter · A | Buka beranda → **Bantu pilihkan kamera**. Pilih **Wisuda**, Rp60rb, 6 jam, "mudah dipakai". | Top-3 + alasan ("Sangat cocok untuk wisuda", "Ada paket 6 jam Rp50rb"). **Indikator 1** |
| 2 | Presenter · A | Ganti ke **Foto instan / cetak langsung**, Rp50rb, 24 jam. | Instax Mini Evo di peringkat 1 (skenario uji PRD). |
| 3 | Presenter · A | Klik **Sewa sekarang** pada hasil teratas. | Form pesan sudah terisi paket; jadwal per 30 menit; slot terisi dicoret. **Indikator 2** |
| 4 | Presenter · A | Buka **X-A3**, pilih hari ini, paket 6 jam → jam di sekitar booking yang ada tampil tercoret (termasuk jeda 1 jam). Jelaskan aturan jeda. | Customer tahu jadwal kosong < 1 menit tanpa chat owner. |
| 5 | Presenter · A | Pilih jam kosong, isi nama & WA dummy → **Ajukan pesanan**. | Kode booking, instruksi transfer, batas bayar 23.59, pengingat jaminan. |
| 6 | Owner · B & Karyawan · C | Lihat dashboard **tanpa menyentuh apa pun**. | Notifikasi "Booking baru …" + bunyi muncul di 2 perangkat < 3 detik; angka ringkasan berubah. **Indikator 4** |
| 7 | Presenter · A (tab baru) | Coba pesan **kamera & jam yang sama** lagi. | Ditolak dengan pesan jelas + saran jam terdekat & kamera lain. **Indikator 3** |
| 8 | Presenter · A | (Opsional) Canon M10 jam yang sama 2× → dapat unit putih & hitam; ke-3 ditolak. | Unit dipilih otomatis; customer tidak memilih warna. |
| 9 | Karyawan · C | Buka booking baru → **Konfirmasi bayar**. | Status di halaman **Cek status** customer (layar A) ikut berubah tanpa refresh. |
| 10 | Karyawan · C | **Tandai diambil** → pilih **Kartu pelajar**. | Jaminan hanya jenis, tanpa nomor/foto. |
| 11 | Owner · B | Buka **Ringkasan**: tunjukkan peringatan **Terlambat kembali** & **Belum bayar lewat jam ambil** dari data demo. Buka salah satunya → **Perpanjang** yang menabrak booking berikutnya. | Ditolak dengan menyebut booking yang tertabrak. |
| 12 | Owner · B | **Timeline** harian & mingguan: blok per unit, jeda bergaris, garis merah = terlambat. | Semua unit dalam satu layar. |
| 13 | Owner · B | **Kamera & harga** → ubah harga W810 → buka katalog di layar A. | Harga baru langsung tampil; pesanan lama tetap harga lama. |
| 14 | Owner · B | **Booking manual** (pesanan dari WA) untuk jam yang bentrok. | Aturan bentrok sama dengan website. |

## Penutup

- Tunjukkan bahwa semua yang di luar scope (QRIS, chatbot, laporan keuangan) memang belum ada.
- Minta owner & karyawan mencoba sendiri dengan [`uji-pengguna.md`](uji-pengguna.md), lalu mengisi form penilaian.
- Isi kolom **Penilaian owner** di [`evaluasi-rekomendasi.md`](evaluasi-rekomendasi.md) (10 skenario, target ≥ 8 relevan).

## Bila ada kendala saat demo

| Gejala | Tindakan |
|---|---|
| Titik merah di dashboard | Data tetap ter-update tiap 5 detik (fallback). Cek koneksi internet. |
| "Jam ambil sudah lewat" | Data demo relatif terhadap hari reset; jalankan ulang `demo:reset` di hari demo. |
| Tidak bisa login | Cek akun di `.env` server (`SEED_*`); password bisa direset owner di menu Akun. |
