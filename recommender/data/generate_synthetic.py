"""
T-112 - Data sintetis kebutuhan customer Oldvibescam.

Cara pembuatan (agar bisa direproduksi & dijelaskan saat demo):
1. Profil customer diambil dari PRD: pelajar SMA & mahasiswa, acara sekolah/kampus/wisuda,
   konten, vintage. Distribusi acara (PURPOSE_WEIGHTS) adalah asumsi tim dan bisa diubah
   setelah ada data pesanan asli.
2. Anggaran diambil acak di kisaran Rp35rb-Rp150rb (lognormal, condong ke anggaran kecil
   karena target pelajar). Durasi: 6 jam (35%), 24 jam (50%), kombinasi (15%).
3. Label = kamera yang "dipilih" customer simulasi, memakai kebijakan mirip owner:
     utilitas = skor_kebutuhan (1-5, dari catalog.json)
              - penalti harga bila melebihi anggaran
              + bonus preferensi (pemula -> digicam/instan, video -> kamera ber-video)
              + noise Gumbel (pilihan manusia tidak selalu optimal)
   Kamera yang tidak punya paket untuk durasi diminta tidak pernah dipilih.
4. Output: synthetic_requests.csv (seed tetap = 42 sehingga hasil selalu sama).

Jalankan:  python generate_synthetic.py [jumlah_baris]
"""
import csv
import json
import math
import random
import sys
from pathlib import Path

HERE = Path(__file__).parent
CATALOG = json.loads((HERE / "catalog.json").read_text(encoding="utf-8"))
OUT = HERE / "synthetic_requests.csv"

PURPOSE_WEIGHTS = {
    "wisuda": 0.20,
    "acara-sekolah": 0.18,
    "kegiatan-kampus": 0.15,
    "konser": 0.08,
    "travel": 0.09,
    "konten-vlog": 0.10,
    "vintage": 0.14,
    "foto-instan": 0.06,
}
TYPES = ["any", "any", "any", "mirrorless", "digicam", "instant"]


def price_for(model, qty24, qty6):
    pk = model["packages"]
    if qty6 and "6h" not in pk:
        return None
    if qty24 and "24h" not in pk:
        return None
    return qty24 * pk.get("24h", 0) + qty6 * pk.get("6h", 0)


def sample_duration(rng):
    r = rng.random()
    if r < 0.35:
        return 0, 1
    if r < 0.85:
        return 1, 0
    return rng.choice([(1, 1), (2, 0), (0, 2), (2, 1)])


def choose(rng, models, purpose, budget, qty24, qty6, prefs):
    best, best_u = None, -math.inf
    for m in models:
        price = price_for(m, qty24, qty6)
        if price is None:
            continue
        if prefs["type"] != "any" and m["type"] != prefs["type"]:
            continue
        if prefs["needs_video"] and not m["video_capability"]:
            continue
        u = m["scores"].get(purpose, 3)
        over = price / budget - 1
        if over > 0:
            u -= over * 12  # sangat sensitif harga (pelajar)
        else:
            u += 0.3 * (1 + over)  # sedikit suka yang memanfaatkan anggaran
        if prefs["beginner_friendly"] and m["type"] != "mirrorless":
            u += 0.5
        if prefs["needs_video"] and m["video_capability"] and "1080" in m["video_capability"]:
            u += 0.4
        u += -math.log(-math.log(rng.random())) * 0.6  # noise Gumbel
        if u > best_u:
            best, best_u = m, u
    return best


def main(n=600):
    rng = random.Random(42)
    models = CATALOG["models"]
    purposes = list(PURPOSE_WEIGHTS)
    weights = list(PURPOSE_WEIGHTS.values())
    rows = []
    while len(rows) < n:
        purpose = rng.choices(purposes, weights)[0]
        budget = int(round(min(150_000, max(35_000, rng.lognormvariate(math.log(60_000), 0.35))) / 5000) * 5000)
        qty24, qty6 = sample_duration(rng)
        prefs = {
            "type": rng.choice(TYPES),
            "needs_video": purpose == "konten-vlog" or rng.random() < 0.15,
            "beginner_friendly": rng.random() < 0.45,
        }
        chosen = choose(rng, models, purpose, budget, qty24, qty6, prefs)
        if not chosen:
            continue  # kombinasi tanpa kamera yang memungkinkan -> customer batal
        rows.append(
            {
                "purpose": purpose,
                "budget": budget,
                "qty_24h": qty24,
                "qty_6h": qty6,
                "type_pref": prefs["type"],
                "needs_video": int(prefs["needs_video"]),
                "beginner_friendly": int(prefs["beginner_friendly"]),
                "chosen_model_id": chosen["id"],
                "chosen_model_name": chosen["name"],
            }
        )
    with OUT.open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)
    counts = {}
    for r in rows:
        counts[r["chosen_model_name"]] = counts.get(r["chosen_model_name"], 0) + 1
    print(f"[sintetis] {len(rows)} baris -> {OUT}")
    for name, c in sorted(counts.items(), key=lambda x: -x[1]):
        print(f"  {name:28s} {c}")


if __name__ == "__main__":
    main(int(sys.argv[1]) if len(sys.argv) > 1 else 600)
