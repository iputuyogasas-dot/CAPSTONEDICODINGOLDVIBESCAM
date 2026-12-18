"""
T-114 - Rekomendasi v2 (opsional): FastAPI + KNN pada data sintetis.

Kontrak (dipanggil backend lewat adapter T-115, lihat backend/src/services/recommendation.service.js):
  POST /recommend
    { "request": {purpose, budget, duration:{qty_24h,qty_6h}, start_at, preferences:{type,needs_video,beginner_friendly}},
      "candidates": [{camera_model_id, name, type, total_price, score, reasons[], components{...}}] }
  -> { "results": [{camera_model_id, score, reasons[]}] }

Backend SUDAH menerapkan filter keras (anggaran, paket, ketersediaan). Service ini hanya
mengurutkan ulang kandidat, sehingga kamera yang tidak tersedia tidak mungkin direkomendasikan.

Skor v2 = 0,5 x skor v1 + 0,5 x popularitas KNN (dinormalisasi di antara kandidat).
  KNN: k=25 tetangga terdekat dari synthetic_requests.csv, bobot 1/(jarak+eps).

Jalankan:  uvicorn app:app --port 8000
"""
import csv
import math
from pathlib import Path

import numpy as np
from fastapi import FastAPI
from pydantic import BaseModel, Field
from sklearn.neighbors import NearestNeighbors

HERE = Path(__file__).parent
DATA = HERE / "data" / "synthetic_requests.csv"

PURPOSES = ["wisuda", "acara-sekolah", "kegiatan-kampus", "konser", "travel", "konten-vlog", "vintage", "foto-instan"]
TYPES = ["any", "mirrorless", "digicam", "instant"]
K = 25
BLEND_V1 = 0.5


def featurize(purpose, budget, qty24, qty6, type_pref, needs_video, beginner):
    v = [2.0 if purpose == p else 0.0 for p in PURPOSES]  # kebutuhan paling berpengaruh
    v.append(math.log(max(budget, 1000) / 60_000))
    v.append((qty24 * 24 + qty6 * 6) / 24)
    v.append(1.0 if qty6 > 0 else 0.0)
    v.extend(1.0 if type_pref == t else 0.0 for t in TYPES)
    v.append(float(needs_video))
    v.append(float(beginner))
    return v


def load_model():
    rows = list(csv.DictReader(DATA.open(encoding="utf-8")))
    X = np.array(
        [
            featurize(
                r["purpose"],
                int(r["budget"]),
                int(r["qty_24h"]),
                int(r["qty_6h"]),
                r["type_pref"],
                int(r["needs_video"]),
                int(r["beginner_friendly"]),
            )
            for r in rows
        ]
    )
    y = np.array([int(r["chosen_model_id"]) for r in rows])
    nn = NearestNeighbors(n_neighbors=min(K, len(rows))).fit(X)
    return nn, y


NN, LABELS = load_model()
app = FastAPI(title="Oldvibescam Recommender v2", version="2.0")


class Duration(BaseModel):
    qty_24h: int = 0
    qty_6h: int = 0


class Preferences(BaseModel):
    type: str = "any"
    needs_video: bool = False
    beginner_friendly: bool = False


class RecRequest(BaseModel):
    purpose: str
    budget: int
    duration: Duration
    start_at: str | None = None
    preferences: Preferences = Field(default_factory=Preferences)


class Candidate(BaseModel):
    camera_model_id: int
    name: str
    score: float
    reasons: list[str] = []


class Body(BaseModel):
    request: RecRequest
    candidates: list[Candidate]


@app.get("/health")
def health():
    return {"status": "ok", "engine": "v2-knn", "training_rows": int(len(LABELS))}


@app.post("/recommend")
def recommend(body: Body):
    r = body.request
    q = np.array(
        [
            featurize(
                r.purpose,
                r.budget,
                r.duration.qty_24h,
                r.duration.qty_6h,
                r.preferences.type,
                r.preferences.needs_video,
                r.preferences.beginner_friendly,
            )
        ]
    )
    dist, idx = NN.kneighbors(q)
    votes: dict[int, float] = {}
    for d, i in zip(dist[0], idx[0]):
        label = int(LABELS[i])
        votes[label] = votes.get(label, 0.0) + 1.0 / (d + 0.1)

    cand_votes = {c.camera_model_id: votes.get(c.camera_model_id, 0.0) for c in body.candidates}
    top = max(cand_votes.values(), default=0.0) or 1.0

    results = []
    for c in body.candidates:
        pop = cand_votes[c.camera_model_id] / top
        score = BLEND_V1 * c.score + (1 - BLEND_V1) * pop
        reasons = list(c.reasons)
        if pop >= 0.6:
            reasons.insert(1, "Sering dipilih customer dengan kebutuhan serupa")
        results.append({"camera_model_id": c.camera_model_id, "score": round(score, 3), "reasons": reasons})
    results.sort(key=lambda x: -x["score"])
    return {"results": results}
