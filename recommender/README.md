# Recommender v2 (opsional)

Service rekomendasi v2 (FastAPI + KNN) untuk tim DS/AE. Backend tetap memakai **v1** (content-based scoring di `backend/src/services/recommendation.service.js`) secara default. v2 hanya mengurutkan ulang kandidat yang sudah lolos filter keras di backend (anggaran, paket, ketersediaan), jadi kamera yang tidak tersedia tidak mungkin direkomendasikan.

## Isi

| File | Fungsi |
|---|---|
| `data/catalog.json` | Snapshot katalog dari DB (`cd backend && npm run export:catalog`) |
| `data/generate_synthetic.py` | Pembuat data sintetis kebutuhan customer (T-112), seed tetap 42 |
| `data/synthetic_requests.csv` | 600 baris data sintetis (hasil script di atas) |
| `app.py` | Service FastAPI v2 (T-114) |

## Menjalankan

```bash
cd recommender
pip install -r requirements.txt
python data/generate_synthetic.py      # opsional: buat ulang data sintetis
uvicorn app:app --port 8000
```

Aktifkan di backend (`backend/.env`):

```
RECOMMENDER=v2
RECOMMENDER_V2_URL=http://127.0.0.1:8000
RECOMMENDER_V2_TIMEOUT_MS=3000
```

Bila service v2 mati atau lambat, backend otomatis kembali ke v1 (T-115).

## Kontrak

`POST /recommend`

```json
{
  "request": { "purpose": "wisuda", "budget": 60000, "duration": { "qty_24h": 0, "qty_6h": 1 },
               "start_at": null, "preferences": { "type": "any", "needs_video": false, "beginner_friendly": true } },
  "candidates": [{ "camera_model_id": 1, "name": "Canon EOS M10", "score": 0.92, "reasons": ["..."] }]
}
```

Respons: `{ "results": [{ "camera_model_id": 1, "score": 0.87, "reasons": ["..."] }] }`

Skor v2 = 0,5 × skor v1 + 0,5 × popularitas KNN (k = 25) di antara kandidat.

## Evaluasi

`cd backend && npm run eval:reco` menjalankan 10 skenario uji dan menulis `DOCS/evaluasi-rekomendasi.md` untuk dinilai owner.

## Status (14 Des 2026)

Contoh v2 ini **digantikan** layanan AI tim AE di [`ai-service/`](../ai-service) (Random Forest yang dilatih dari data DS + AE, alasan oleh Gemini, plus asisten chat). Pakai `RECOMMENDER=ai` dan `AI_SERVICE_URL` di backend. Lihat [`DOCS/integrasi-ai-ds.md`](../DOCS/integrasi-ai-ds.md). Folder ini disimpan sebagai pembanding.
