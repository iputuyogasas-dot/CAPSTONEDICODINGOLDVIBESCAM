# Evaluasi Relevansi Rekomendasi (T-113)

> Dibuat otomatis oleh `backend/scripts/eval-recommendations.js` pada 2026-12-05 (engine v1).
> Target PRD 4.3: **≥ 8 dari 10** skenario dinilai relevan oleh owner.
> Kolom "Penilaian owner" diisi saat uji bersama UMKM (minggu 4).

**Cek otomatis terhadap harapan tim: 10/10**

| # | Skenario | Top-3 hasil (skor) | Harapan tim | Cek otomatis | Penilaian owner (Relevan / Tidak) | Catatan owner |
|---|---|---|---|---|---|---|
| 1 | Foto instan, Rp50rb, 24 jam (PRD 15) | 1. Fujifilm Instax Mini Evo (0.93) | #1 ∈ {Fujifilm Instax Mini Evo} | ✅ |  |  |
| 2 | Wisuda, Rp60rb, 6 jam, pemula (contoh PRD) | 1. Canon EOS M10 (0.92)<br>2. Fujifilm X-A3 (0.92) | #1 ∈ {Canon EOS M10, Fujifilm X-A3} | ✅ |  |  |
| 3 | Wisuda, Rp100rb, 24 jam | 1. Canon EOS M10 (0.91)<br>2. Fujifilm X-A3 (0.91)<br>3. Fujifilm Instax Mini Evo (0.72) | #1 ∈ {Canon EOS M10, Fujifilm X-A3} | ✅ |  |  |
| 4 | Daily / vintage, Rp45rb, 24 jam | 1. Canon IXUS 125 HS (0.93)<br>2. Canon IXUS 230 HS (0.93)<br>3. Sony Cyber-shot DSC-W810 (0.91) | #1 ∈ {Canon IXUS 125 HS, Canon IXUS 230 HS, Sony Cyber-shot DSC-W810, Nikon Coolpix S6400} | ✅ |  |  |
| 5 | Konser, Rp50rb, 24 jam | 1. Nikon Coolpix S6400 (0.91)<br>2. Canon IXUS 230 HS (0.76)<br>3. Canon IXUS 125 HS (0.62) | #1 ∈ {Nikon Coolpix S6400} | ✅ |  |  |
| 6 | Konten / vlog, Rp90rb, 24 jam, butuh video | 1. Canon EOS M10 (1)<br>2. Fujifilm X-A3 (0.85)<br>3. Canon IXUS 125 HS (0.5) | #1 ∈ {Canon EOS M10, Fujifilm X-A3} | ✅ |  |  |
| 7 | Acara sekolah, Rp45rb, 24 jam, pemula | 1. Canon IXUS 125 HS (0.85)<br>2. Canon IXUS 230 HS (0.85)<br>3. Nikon Coolpix S6400 (0.85) | #1 ∈ {Canon IXUS 125 HS, Canon IXUS 230 HS, Sony Cyber-shot DSC-W810, Nikon Coolpix S6400} | ✅ |  |  |
| 8 | Travel, Rp100rb, 2 × 24 jam | 1. Canon IXUS 125 HS (0.76)<br>2. Canon IXUS 230 HS (0.76)<br>3. Nikon Coolpix S6400 (0.76) | top-3 memuat Nikon Coolpix S6400 | ✅ |  |  |
| 9 | Kegiatan kampus, Rp40rb, 24 jam (budget minim) | 1. Sony Cyber-shot DSC-W810 (0.63) | top-3 memuat Sony Cyber-shot DSC-W810 | ✅ |  |  |
| 10 | Wisuda, Rp140rb, 24 + 6 jam (kombinasi) | 1. Canon EOS M10 (0.93)<br>2. Fujifilm X-A3 (0.93) | #1 ∈ {Canon EOS M10, Fujifilm X-A3} | ✅ |  |  |

Total dinilai relevan oleh owner: ___ / 10
