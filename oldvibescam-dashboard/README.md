# Dasbor OldVibesCam (Streamlit)

Dasbor analisis & prediksi permintaan untuk capstone **A26-CS224**. Data dibaca langsung dari repo publik
[`azrylarionound-droid/oldvibescam-ds`](https://github.com/azrylarionound-droid/oldvibescam-ds/tree/main/oldvibescam-ds/data),
jadi setiap update di repo itu muncul di dasbor paling lambat 10 menit (atau langsung lewat tombol **Muat ulang data**).

## Struktur

```
oldvibescam-dashboard/
├── app.py                 # seluruh dasbor
├── requirements.txt       # streamlit, pandas, plotly
├── .streamlit/
│   └── config.toml        # tema (warna aksen biru, latar terang)
└── README.md
```

## Menjalankan di komputer

```bash
pip install -r requirements.txt
streamlit run app.py
```

## Deploy ke Streamlit Community Cloud

1. Upload folder ini ke repo GitHub (boleh repo baru, misalnya `oldvibescam-dashboard`, atau sebagai folder di repo tim).
2. Buka **share.streamlit.io**, lalu login dengan akun GitHub.
3. Klik **Create app → Deploy a public app from GitHub**.
4. Isi formnya:
   - **Repository:** repo tadi
   - **Branch:** `main`
   - **Main file path:** `app.py` (atau `nama-folder/app.py` kalau berada di dalam subfolder)
   - **App URL:** `oldvibescamdashboard` → menjadi `https://oldvibescamdashboard.streamlit.app` (yang dipakai sekarang)
5. Klik **Deploy**. Build pertama butuh 1–3 menit.
6. Pastikan aplikasinya **public**. Streamlit tidak mendukung embed untuk app privat.

Kalau ada perubahan pada `app.py`, cukup push ke GitHub dan app akan di-update otomatis. Perubahan data di repo DS tidak perlu di-deploy ulang.

## Embed di website (untuk FS)

Seluruh dasbor:
```html
<iframe src="https://oldvibescamdashboard.streamlit.app/?embed=true"
        width="100%" height="900" style="border:none"></iframe>
```

Satu bagian saja:
```html
<!-- tab Prediksi permintaan -->
<iframe src="https://oldvibescamdashboard.streamlit.app/?embed=true&tab=prediksi" width="100%" height="1100" style="border:none"></iframe>

<!-- hanya kartu risiko stok (cocok untuk halaman admin) -->
<iframe src="https://oldvibescamdashboard.streamlit.app/?embed=true&tab=prediksi&view=ringkas" width="100%" height="300" style="border:none"></iframe>

<!-- KPI + kartu risiko stok -->
<iframe src="https://oldvibescamdashboard.streamlit.app/?embed=true&view=ringkas" width="100%" height="460" style="border:none"></iframe>
```

| Parameter | Nilai | Hasil |
|---|---|---|
| `tab` | `ringkasan`, `performa`, `tren`, `customer`, `prediksi` | Hanya bagian itu yang tampil |
| `view` | `ringkas` | KPI + kartu risiko stok (dengan `tab=prediksi`: kartu saja) |
| `tipe` | `mirrorless`, `digicam`, `instan` (pisahkan dengan koma) | Pilihan awal filter tipe |
| `kamera` | `CAM-01` … `CAM-07` (pisahkan dengan koma) | Pilihan awal filter kamera |
| `dari`, `sampai` | `YYYY-MM`, misalnya `2026-05` | Pilihan awal rentang bulan |

Contoh: `?embed=true&tab=performa&tipe=digicam&dari=2026-05&sampai=2026-11`

`embed=true` menyembunyikan menu Streamlit. Opsi tambahan Streamlit (misalnya `&embed_options=light_theme`) bisa digabung.

## App "tidur"

App gratis di Streamlit Community Cloud akan **tidur kalau 12 jam tidak dikunjungi**. Pengunjung berikutnya melihat layar "This app has gone to sleep" dan harus klik tombol untuk membangunkannya, lalu menunggu beberapa saat. Di dalam iframe, layar itu juga muncul. **Sebelum demo atau presentasi, buka link app-nya langsung beberapa menit sebelumnya**, supaya sudah bangun saat ditampilkan.

## Cara dasbor menghitung angka

- **Tanpa filter:** angka diambil apa adanya dari file analisis DS2 (`analysis/bq*.csv`, `forecast/*.csv`).
- **Dengan filter:** angka dihitung ulang dari `processed/bookings_clean.csv` + `booking_items_clean.csv` dengan definisi yang sama dengan DS2. Tanpa filter, hasil hitung ulang itu sudah dicocokkan sama persis dengan file DS2:
  - **Total sewa** = jumlah unit kamera yang disewa (316 unit dari 311 booking valid).
  - **Utilisasi** = hari terpakai ÷ (stok × jumlah hari periode).
  - **Overbooking** = hari-kamera ketika pesanan melebihi stok (hari pakai stok = `tgl_mulai` s.d. `tgl_mulai + hari_pakai_stok − 1`).
- **Prediksi** hanya terpengaruh filter tipe/kamera, tidak oleh filter bulan.
- **Bulan dengan 0 sewa** (Jan–Mar 2026) ditandai sebagai *celah data*. Bulan setelah pengisian form terakhir ditandai *belum lengkap*.

## Real-time penuh (nanti)

`load_bookings()` di `app.py` sudah disiapkan untuk berganti sumber dari CSV ke database FS tanpa mengubah bagian lain:

1. Tambahkan `sqlalchemy` dan `psycopg2-binary` ke `requirements.txt`.
2. Di Streamlit Cloud → app → **Settings → Secrets**, isi:
   ```toml
   BOOKING_SOURCE = "database"

   [connections.booking_db]
   url = "postgresql://USER:PASSWORD@HOST:5432/postgres"
   ```
3. Tabel `bookings` dan `booking_items` harus punya kolom yang sama dengan `bookings_clean.csv` dan `booking_items_clean.csv`.

Bagian ini **belum diuji**, karena database FS belum ada. File analisis DS2 tetap dibaca dari GitHub.
