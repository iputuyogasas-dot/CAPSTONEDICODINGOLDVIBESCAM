# OldVibesCam — Data (DS1) · Capstone A26-CS224

Data bersih dan sintetis untuk website penyewaan kamera OldVibesCam: dashboard real-time dan sistem rekomendasi kamera.

## Struktur

```
notebooks/
  01_data_collection_cleaning.ipynb   data asli → bersih & anonim
  02_synthetic_data_generation.ipynb  data sintetis yang meniru pola asli + label rekomendasi
data/
  raw/          ⚠️ jawaban Google Form (ADA DATA PRIBADI) — tidak di-commit
  processed/    cameras.csv, bookings_clean.csv, booking_items_clean.csv, cleaning_log.csv
  synthetic/    customers_dummy.csv, bookings.csv, booking_items.csv, customer_needs.csv,
                customer_needs_validasi_pemilik.xlsx
docs/
  kamus_data.md
```

## Cara menjalankan

**Lokal:** `pip install -r requirements.txt`, taruh `OldVibesCam_Booking_Form_Jawaban.xlsx` di `data/raw/`, lalu jalankan notebook 01 kemudian 02 (*Run all*).

**Google Colab:** upload folder ini ke Drive (atau clone repo), buka notebook 01, *Run all*. Kalau file mentah belum ada, notebook akan meminta upload. Lanjut notebook 02.

Seed tetap (`SEED = 42`), jadi hasilnya selalu sama.

## Ringkasan hasil

| Data | Jumlah |
|---|---|
| Booking asli bersih | 313 (dari 340 baris form; 18 kosong, 9 duplikat) · 268 customer anonim |
| Booking sintetis | 1.069 + 10 skenario uji · Des 2025 – Des 2026 · 450 customer |
| Kebutuhan berlabel | 800 (+ 30 sampel validasi pemilik) |

Pola sintetis dikalibrasi dari data asli: pangsa kamera, hari ramai (Jumat–Sabtu), durasi (±80% harian, ±20% paket 6 jam), dan jarak pemesanan (median 2–3 hari). Tidak ada booking yang melebihi stok, kecuali yang ditandai `skenario_uji`.

## Perlu dikonfirmasi ke pemilik

1. **Stok:** data form asli menunjukkan 24 hari-kamera yang melebihi stok (terutama IXUS 125/230). Apakah unitnya lebih dari 1, atau sebagian isian form tidak jadi menyewa?
2. **Harga:** sewa beberapa hari tanpa diskon? Digicam/Instax yang disewa 6 jam tetap dikenai harga 24 jam?
3. **Model Nikon Coolpix** yang disewakan (spesifikasinya sementara masih nilai tipikal).
4. **Kota operasional** (untuk kolom `kota`).
5. **Aturan rekomendasi:** isi `customer_needs_validasi_pemilik.xlsx`.
6. Tiga pasang baris form dengan timestamp identik (baris 234/295, 291/324, 294/325). Apakah itu tanda manual untuk hari ke-2 sewa 2 hari?

## Catatan untuk tim

- **DS2:** pakai `customer_needs.csv` tanpa baris `skenario_uji` untuk melatih model. Label berasal dari aturan, jadi baseline rule-based akan terlihat kuat. Laporkan juga Hit@1/NDCG@3 terhadap `label_kamera_utama` dan hasil uji pemilik.
- **FS/AE:** skema memakai `bookings` + `booking_items`, karena satu pesanan bisa berisi beberapa kamera. Aturan hari pemakaian stok ada di `docs/kamus_data.md` dan harus sama di cek ketersediaan API.

## Dipakai di website (catatan tim FS)

- `data/synthetic/bookings.csv` + `booking_items.csv` + `customers_dummy.csv` → riwayat booking demo untuk dashboard **Analitik** (`cd backend && npm run demo:import-ds`). Aturan impor: `DOCS/integrasi-ai-ds.md` bagian 6.
- `data/processed/cameras.csv` → dicek silang dengan katalog website (`backend/src/db/seed-data.js`, CAM-01…07 = id 1…7).
- `data/synthetic/customer_needs.csv` → data latih model rekomendasi di `ai-service/` (`ai-service/data/ds/`).
