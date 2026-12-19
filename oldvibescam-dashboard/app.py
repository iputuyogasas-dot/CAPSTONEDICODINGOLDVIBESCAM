"""
Dasbor OldVibesCam — Capstone A26-CS224 (DS1)

Menampilkan hasil analisis (BQ1–BQ7) dan prediksi permintaan dari DS2.
Data dibaca langsung dari repo GitHub publik, jadi update di GitHub muncul
otomatis paling lambat 10 menit (atau seketika lewat tombol "Muat ulang data").

Tanpa filter: angka diambil apa adanya dari file analisis DS2.
Dengan filter: angka dihitung ulang dari data booking dengan definisi yang sama
dengan DS2 (jumlah sewa per unit kamera, utilisasi = hari terpakai / (stok × hari periode), dst.).

Query parameter (untuk embed di web FS):
  ?tab=ringkasan | performa | tren | customer | prediksi   → tampilkan satu bagian saja
  ?view=ringkas                                           → KPI + kartu risiko stok
  ?tab=prediksi&view=ringkas                              → kartu risiko stok saja
  ?tipe=digicam,instan  ?kamera=CAM-01,CAM-04             → pilihan awal filter
  ?dari=2026-05&sampai=2026-11                            → pilihan awal rentang bulan
Tambahkan embed=true (khusus Streamlit Cloud) supaya header/menu Streamlit disembunyikan.
"""
from __future__ import annotations

import datetime as dt
from zoneinfo import ZoneInfo

import pandas as pd
import plotly.graph_objects as go
import streamlit as st

# ─────────────────────────── Konfigurasi ───────────────────────────
GITHUB_REPO = "azrylarionound-droid/oldvibescam-ds"
BRANCH = "main"
DATA_DIR = "oldvibescam-ds/data"
RAW_BASE = f"https://raw.githubusercontent.com/{GITHUB_REPO}/{BRANCH}/{DATA_DIR}"
REPO_URL = f"https://github.com/{GITHUB_REPO}/tree/{BRANCH}/{DATA_DIR}"
CACHE_TTL = 600  # detik (10 menit)
WIB = ZoneInfo("Asia/Jakarta")

FILES = {
    "bq1": "analysis/bq1_performa_kamera.csv",
    "bq2_bulan": "analysis/bq2_tren_bulanan.csv",
    "bq2_hari": "analysis/bq2_pola_hari.csv",
    "bq3": "analysis/bq3_overbooking.csv",
    "bq4": "analysis/bq4_paket.csv",
    "bq5": "analysis/bq5_lead_time.csv",
    "bq6": "analysis/bq6_repeat.csv",
    "bq7": "analysis/bq7_perbandingan_model.csv",
    "forecast": "forecast/prediksi_permintaan_mingguan.csv",
}
BOOKING_FILES = {"bookings": "processed/bookings_clean.csv", "items": "processed/booking_items_clean.csv"}

# Warna: kategori tetap per tipe (tidak berganti saat difilter), status untuk risiko stok
WARNA_TIPE = {"mirrorless": "#257de0", "digicam": "#f47230", "instan": "#00b894"}
BIRU, ORANYE = "#257de0", "#f47230"
RISIKO = {  # warna, ikon, warna teks badge
    "rendah": ("#0aac23", "✓", "#ffffff"),
    "sedang": ("#fbb315", "!", "#0b0b0b"),
    "tinggi": ("#dc3c3d", "▲", "#ffffff"),
}
TINTA, TINTA_2, GRID, SUMBU = "#191919", "#666666", "#e7e7e7", "#c2c2c2"
URUT_TIPE = ["mirrorless", "digicam", "instan"]
HARI = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"]
BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"]
LEAD_BINS = [(-0.5, 0.5, "hari yang sama"), (0.5, 1.5, "H-1"), (1.5, 3.5, "H-2 s.d. H-3"),
             (3.5, 7.5, "H-4 s.d. H-7"), (7.5, 14.5, "H-8 s.d. H-14"), (14.5, 1e9, "> 2 minggu")]

# ─────────────────────────── Query parameter & halaman ───────────────────────────
qp = st.query_params
TAB = qp.get("tab", "").strip().lower()
VIEW = qp.get("view", "").strip().lower()
ALIAS_TAB = {"kpi": "ringkasan", "performa_kamera": "performa", "tren_pola": "tren", "pola": "tren",
             "pelanggan": "customer", "forecast": "prediksi", "prediksi_permintaan": "prediksi"}
TAB = ALIAS_TAB.get(TAB, TAB)
TAMPILAN_SEBAGIAN = TAB in {"ringkasan", "performa", "tren", "customer", "prediksi"} or VIEW == "ringkas"

st.set_page_config(
    page_title="Dasbor OldVibesCam",
    page_icon="📷",
    layout="wide",
    initial_sidebar_state="collapsed" if TAMPILAN_SEBAGIAN else "auto",  # auto: terbuka di desktop, tertutup di HP
)

st.markdown(
    """
    <style>
      .block-container {padding-top: 2.6rem; padding-bottom: 1rem;}
      [data-testid="stMetricValue"] {font-size: 1.4rem;}
      [data-testid="stMetricValue"], [data-testid="stMetricValue"] *,
      [data-testid="stMetricLabel"], [data-testid="stMetricLabel"] * {
          white-space: normal !important; overflow: visible !important; text-overflow: clip !important;
          overflow-wrap: normal; word-break: normal; line-height: 1.2;}
      .kartu {border-radius: 10px; padding: 14px 16px; height: 100%;
              border: 1px solid #e7e7e7; border-left-width: 6px; background: #ffffff; margin-bottom: 12px;}
      .kartu-judul {font-size: .95rem; font-weight: 600; color: #191919; text-transform: capitalize;}
      .kartu-angka {font-size: 1.7rem; font-weight: 700; color: #191919; margin: 2px 0 2px;}
      .kartu-sub {font-size: .85rem; color: #666666; line-height: 1.35;}
      .badge {display: inline-block; margin-top: 8px; padding: 2px 10px; border-radius: 999px;
              font-size: .8rem; font-weight: 600;}
      .footer {font-size: .78rem; color: #666666; margin-top: 1.5rem; border-top: 1px solid #e7e7e7;
               padding-top: .6rem;}
    </style>
    """,
    unsafe_allow_html=True,
)


# ─────────────────────────── Format angka ───────────────────────────
def rupiah(x: float) -> str:
    return "Rp" + f"{x:,.0f}".replace(",", ".") if pd.notna(x) else "–"


def rupiah_ringkas(x: float) -> str:
    """Rp22,15 jt · Rp850 rb — untuk KPI & label grafik yang sempit (nilai lengkap di tooltip)."""
    if pd.isna(x):
        return "–"
    for batas, satuan, desimal in ((1e9, "M", 2), (1e6, "jt", 2), (1e3, "rb", 0)):
        if abs(x) >= batas:
            s = angka(x / batas, desimal)
            if "," in s:
                s = s.rstrip("0").rstrip(",")
            return f"Rp{s} {satuan}"
    return rupiah(x)


def angka(x: float, desimal: int = 0) -> str:
    if pd.isna(x):
        return "–"
    s = f"{x:,.{desimal}f}"
    return s.replace(",", "_").replace(".", ",").replace("_", ".")


def persen(x: float, desimal: int = 1) -> str:
    return angka(x * 100, desimal) + "%" if pd.notna(x) else "–"


def label_bulan(p: pd.Period) -> str:
    return f"{BULAN[p.month - 1]} {p.year}"


# ─────────────────────────── Memuat data ───────────────────────────
@st.cache_data(ttl=CACHE_TTL, show_spinner="Memuat data dari GitHub…")
def load_analysis() -> tuple[dict[str, pd.DataFrame | None], dict[str, str], dt.datetime]:
    """Baca semua file analisis & prediksi DS2. File yang gagal dicatat, yang lain tetap dimuat."""
    data, gagal = {}, {}
    for key, path in FILES.items():
        try:
            data[key] = pd.read_csv(f"{RAW_BASE}/{path}")
        except Exception as e:  # noqa: BLE001 — tampilkan ke pengguna, jangan hentikan app
            data[key], gagal[path] = None, str(e)
    return data, gagal, dt.datetime.now(WIB)


def sumber_booking() -> str:
    """'csv' (default) atau 'database'. Diatur lewat st.secrets: BOOKING_SOURCE = "database"."""
    try:
        return str(st.secrets.get("BOOKING_SOURCE", "csv")).lower()
    except Exception:  # noqa: BLE001 — tidak ada secrets.toml → pakai CSV
        return "csv"


@st.cache_data(ttl=CACHE_TTL, show_spinner=False)
def _load_bookings_csv() -> tuple[pd.DataFrame, pd.DataFrame]:
    b = pd.read_csv(f"{RAW_BASE}/{BOOKING_FILES['bookings']}")
    i = pd.read_csv(f"{RAW_BASE}/{BOOKING_FILES['items']}")
    return b, i


@st.cache_data(ttl=60, show_spinner=False)
def _load_bookings_db() -> tuple[pd.DataFrame, pd.DataFrame]:
    """BELUM DIPAKAI — kerangka untuk real-time penuh dari database FS.

    Cara mengaktifkan nanti:
      1. Tambahkan ke requirements.txt: sqlalchemy dan psycopg2-binary
      2. Di Streamlit Cloud → App settings → Secrets, isi:
           BOOKING_SOURCE = "database"
           [connections.booking_db]
           url = "postgresql://USER:PASSWORD@HOST:5432/postgres"
      3. Tabel bookings & booking_items harus punya kolom yang sama dengan bookings_clean.csv
         dan booking_items_clean.csv (lihat docs/kamus_data.md).
    """
    conn = st.connection("booking_db", type="sql")
    b = conn.query("select * from bookings", ttl=60)
    i = conn.query("select * from booking_items", ttl=60)
    return b, i


def load_bookings() -> tuple[pd.DataFrame, pd.DataFrame]:
    """Satu pintu untuk data booking: CSV sekarang, database nanti (tanpa mengubah kode lain)."""
    if sumber_booking() == "database":
        return _load_bookings_db()
    return _load_bookings_csv()


# ─────────────────────────── Tombol muat ulang ───────────────────────────
if st.sidebar.button("🔄 Muat ulang data", width="stretch",
                     help="Ambil ulang semua file dari GitHub sekarang (normalnya otomatis tiap 10 menit)."):
    st.cache_data.clear()
    st.rerun()

data, gagal, waktu_muat = load_analysis()
try:
    bookings_raw, items_raw = load_bookings()
    gagal_booking = None
except Exception as e:  # noqa: BLE001
    bookings_raw, items_raw, gagal_booking = None, None, str(e)

if gagal or gagal_booking:
    daftar = list(gagal) + (["data booking"] if gagal_booking else [])
    st.error("Sebagian data gagal dimuat dari GitHub: " + ", ".join(daftar)
             + ". Coba tombol **Muat ulang data**; bagian yang datanya gagal tidak ditampilkan.")

bq1, bq2_bulan, bq2_hari, bq3 = data["bq1"], data["bq2_bulan"], data["bq2_hari"], data["bq3"]
bq4, bq5, bq6, bq7, fc = data["bq4"], data["bq5"], data["bq6"], data["bq7"], data["forecast"]

if bq1 is None:
    st.error("Katalog kamera (bq1_performa_kamera.csv) tidak bisa dimuat, dasbor tidak dapat ditampilkan.")
    st.stop()

katalog = bq1[["camera_id", "model", "tipe", "stok_unit"]].copy()
katalog["tipe"] = pd.Categorical(katalog["tipe"], URUT_TIPE + sorted(set(katalog["tipe"]) - set(URUT_TIPE)), ordered=True)
katalog = katalog.sort_values(["tipe", "camera_id"]).reset_index(drop=True)
nama_kamera = dict(zip(katalog["camera_id"], katalog["model"]))
stok_kamera = dict(zip(katalog["camera_id"], katalog["stok_unit"]))
tipe_kamera = dict(zip(katalog["camera_id"], katalog["tipe"].astype(str)))

# ─────────────────────────── Siapkan data booking ───────────────────────────
if bookings_raw is not None:
    bk = bookings_raw.copy()
    for k in ("created_at", "tgl_mulai", "tgl_selesai"):
        if k in bk:
            bk[k] = pd.to_datetime(bk[k], errors="coerce")
    bk = bk[bk["status"].ne("data_tidak_lengkap") & bk["tgl_mulai"].notna()]
    if "skenario_uji" in bk:  # jaga-jaga bila nanti membaca tabel yang berisi skenario uji
        bk = bk[bk["skenario_uji"].isna()]
    if "tanggal_diragukan" in bk:
        bk["tanggal_diragukan"] = bk["tanggal_diragukan"].astype(str).str.lower().eq("true")
    it = items_raw.merge(
        bk[["booking_id", "customer_id", "tgl_mulai", "paket", "hari_pakai_stok"]], on="booking_id", how="inner")
    it["bulan"] = it["tgl_mulai"].dt.to_period("M")
    it["tipe"] = it["camera_id"].map(tipe_kamera)
    TGL_AWAL, TGL_AKHIR = bk["tgl_mulai"].min().normalize(), bk["tgl_mulai"].max().normalize()
    # Bulan setelah bulan pengisian form terakhir hanya berisi pesanan jauh-jauh hari → data belum lengkap
    BULAN_ISI_TERAKHIR = bk["created_at"].max().to_period("M") if "created_at" in bk else None
else:
    bk, it = None, None
    TGL_AWAL = TGL_AKHIR = BULAN_ISI_TERAKHIR = None

# Daftar bulan untuk filter: dari tren DS2 (lengkap termasuk bulan celah), fallback ke data booking
if bq2_bulan is not None:
    semua_bulan = list(pd.PeriodIndex(bq2_bulan["bulan"], freq="M"))
    bulan_celah = set(pd.PeriodIndex(bq2_bulan.loc[bq2_bulan["jumlah_sewa"].eq(0), "bulan"], freq="M"))
elif it is not None:
    semua_bulan = list(pd.period_range(it["bulan"].min(), it["bulan"].max(), freq="M"))
    bulan_celah = set()
else:
    semua_bulan, bulan_celah = [], set()

# ─────────────────────────── Filter (sidebar) ───────────────────────────
def _qp_list(key: str) -> list[str]:
    return [v.strip() for v in qp.get(key, "").split(",") if v.strip()]


st.sidebar.header("Filter")
opsi_tipe = [t for t in katalog["tipe"].astype(str).unique()]
pilih_tipe = st.sidebar.multiselect(
    "Tipe kamera", opsi_tipe, default=[t for t in _qp_list("tipe") if t in opsi_tipe],
    placeholder="Semua tipe", format_func=str.capitalize)
kandidat = katalog[katalog["tipe"].astype(str).isin(pilih_tipe)] if pilih_tipe else katalog
pilih_kamera = st.sidebar.multiselect(
    "Kamera", list(kandidat["camera_id"]),
    default=[c for c in _qp_list("kamera") if c in set(kandidat["camera_id"])],
    format_func=lambda c: nama_kamera.get(c, c), placeholder="Semua kamera")

if semua_bulan:
    def _qp_bulan(key: str, default: pd.Period) -> pd.Period:
        try:
            p = pd.Period(qp.get(key, ""), freq="M")
            return p if p in semua_bulan else default
        except Exception:  # noqa: BLE001
            return default

    b0, b1 = st.sidebar.select_slider(
        "Rentang bulan", options=semua_bulan,
        value=(_qp_bulan("dari", semua_bulan[0]), _qp_bulan("sampai", semua_bulan[-1])),
        format_func=label_bulan)
else:
    b0 = b1 = None

kamera_terpilih = list(pilih_kamera) if pilih_kamera else list(kandidat["camera_id"])
tipe_terpilih = sorted({tipe_kamera[c] for c in kamera_terpilih}, key=lambda t: URUT_TIPE.index(t) if t in URUT_TIPE else 99)
FILTER_KAMERA = len(kamera_terpilih) < len(katalog)
FILTER_BULAN = bool(semua_bulan) and (b0, b1) != (semua_bulan[0], semua_bulan[-1])
ADA_FILTER = FILTER_KAMERA or FILTER_BULAN

st.sidebar.caption("Kosongkan pilihan untuk menampilkan semua. Filter berlaku di semua grafik yang relevan; "
                   "grafik prediksi hanya terpengaruh filter tipe/kamera.")

# Data booking terfilter (dasar KPI dan semua grafik yang dihitung ulang)
if it is not None:
    fi = it[it["camera_id"].isin(kamera_terpilih)]
    if FILTER_BULAN:
        fi = fi[(fi["bulan"] >= b0) & (fi["bulan"] <= b1)]
    fb = bk[bk["booking_id"].isin(fi["booking_id"])]
else:
    fi = fb = None


def jendela_tanggal() -> tuple[pd.Timestamp, pd.Timestamp]:
    """Rentang hari untuk utilisasi & overbooking. Tanpa filter bulan = periode data DS2."""
    if not FILTER_BULAN:
        return TGL_AWAL, TGL_AKHIR
    return max(TGL_AWAL, b0.start_time.normalize()), min(TGL_AKHIR, b1.end_time.normalize())


def pemakaian_harian(items: pd.DataFrame, batasi_jendela: bool) -> pd.DataFrame:
    """Unit terpakai per kamera per hari (hari pakai stok = tgl_mulai s.d. tgl_mulai + hari_pakai_stok − 1)."""
    rows = [(c, t + pd.Timedelta(days=k))
            for c, t, n in zip(items["camera_id"], items["tgl_mulai"], items["hari_pakai_stok"].fillna(1).clip(lower=1))
            for k in range(int(n))]
    d = pd.DataFrame(rows, columns=["camera_id", "tanggal"])
    if batasi_jendela:
        a, z = jendela_tanggal()
        d = d[(d["tanggal"] >= a) & (d["tanggal"] <= z)]
    return d.value_counts().rename("unit").reset_index()


# ─────────────────────────── Agregasi (DS2 apa adanya / dihitung ulang) ───────────────────────────
def tabel_performa() -> pd.DataFrame | None:
    if not FILTER_BULAN:
        return bq1[bq1["camera_id"].isin(kamera_terpilih)].copy()
    if fi is None:
        return None
    a, z = jendela_tanggal()
    hari_periode = max((z - a).days + 1, 1)
    pakai = pemakaian_harian(it[it["camera_id"].isin(kamera_terpilih)], batasi_jendela=True)
    hari_pakai = pakai.groupby("camera_id")["unit"].sum()
    g = fi.groupby("camera_id").agg(jumlah_sewa=("item_id", "size"), pendapatan=("subtotal", "sum"))
    out = katalog[katalog["camera_id"].isin(kamera_terpilih)].merge(g, on="camera_id", how="left").fillna(
        {"jumlah_sewa": 0, "pendapatan": 0})
    out["tipe"] = out["tipe"].astype(str)
    out["sewa_per_unit"] = out["jumlah_sewa"] / out["stok_unit"]
    out["pendapatan_per_unit"] = out["pendapatan"] / out["stok_unit"]
    out["utilisasi"] = out["camera_id"].map(hari_pakai).fillna(0) / (out["stok_unit"] * hari_periode)
    total = out["pendapatan"].sum()
    out["porsi_pendapatan"] = out["pendapatan"] / total if total else 0
    return out


def tabel_overbooking() -> pd.DataFrame | None:
    if not FILTER_BULAN:
        return bq3[bq3["camera_id"].isin(kamera_terpilih)].copy() if bq3 is not None else None
    if it is None:
        return None
    pakai = pemakaian_harian(it[it["camera_id"].isin(kamera_terpilih)], batasi_jendela=True)
    pakai["stok"] = pakai["camera_id"].map(stok_kamera)
    lebih = pakai[pakai["unit"] > pakai["stok"]].assign(kurang=lambda d: d["unit"] - d["stok"])
    g = lebih.groupby("camera_id").agg(hari_melebihi_stok=("tanggal", "size"), unit_kurang_total=("kurang", "sum"))
    out = katalog[katalog["camera_id"].isin(kamera_terpilih)][["camera_id", "model"]].merge(g, on="camera_id", how="left")
    return out.fillna({"hari_melebihi_stok": 0, "unit_kurang_total": 0}).astype(
        {"hari_melebihi_stok": int, "unit_kurang_total": int}).sort_values("hari_melebihi_stok", ascending=False)


def tabel_tren() -> pd.DataFrame | None:
    if not FILTER_KAMERA and bq2_bulan is not None:
        d = bq2_bulan.copy()
        d["bulan"] = pd.PeriodIndex(d["bulan"], freq="M")
        return d[(d["bulan"] >= b0) & (d["bulan"] <= b1)] if FILTER_BULAN else d
    if fi is None:
        return None
    g = fi.groupby("bulan").agg(jumlah_sewa=("item_id", "size"), pendapatan=("subtotal", "sum"))
    rentang = pd.period_range(b0, b1, freq="M") if b0 is not None else g.index
    return g.reindex(rentang, fill_value=0).rename_axis("bulan").reset_index()


def tabel_hari() -> pd.DataFrame | None:
    if not ADA_FILTER and bq2_hari is not None:
        return bq2_hari
    if fi is None:
        return None
    n = fi["tgl_mulai"].dt.dayofweek.value_counts().reindex(range(7), fill_value=0)
    return pd.DataFrame({"hari": HARI, "jumlah_sewa": n.values, "porsi": n.values / max(n.sum(), 1)})


def tabel_paket() -> pd.DataFrame | None:
    if not ADA_FILTER and bq4 is not None:
        return bq4
    if fi is None:
        return None
    g = fi.groupby("paket").agg(jumlah_sewa=("item_id", "size"), pendapatan=("subtotal", "sum")).reset_index()
    g["porsi_sewa"] = g["jumlah_sewa"] / max(g["jumlah_sewa"].sum(), 1)
    g["porsi_pendapatan"] = g["pendapatan"] / g["pendapatan"].sum() if g["pendapatan"].sum() else 0
    g["rata_rata_per_sewa"] = g["pendapatan"] / g["jumlah_sewa"]
    return g.sort_values("jumlah_sewa", ascending=False)


def tabel_lead() -> pd.DataFrame | None:
    if not ADA_FILTER and bq5 is not None:
        return bq5
    if fb is None:
        return None
    ragu = fb["tanggal_diragukan"] if "tanggal_diragukan" in fb else pd.Series(False, index=fb.index)
    lt = fb.loc[~ragu & fb["lead_time_hari"].ge(0), "lead_time_hari"]
    n = [int(((lt > a) & (lt <= z)).sum()) for a, z, _ in LEAD_BINS]
    return pd.DataFrame({"kelompok": [k for _, _, k in LEAD_BINS], "jumlah_booking": n,
                         "porsi": [x / max(sum(n), 1) for x in n]})


def tabel_repeat() -> pd.DataFrame | None:
    if not ADA_FILTER and bq6 is not None:
        return bq6
    if fb is None:
        return None
    per_cust = fb["customer_id"].value_counts()
    kel = per_cust.clip(upper=4).map(lambda k: "4+" if k >= 4 else str(k))
    n = kel.value_counts().reindex(["1", "2", "3", "4+"], fill_value=0)
    return pd.DataFrame({"jumlah_booking": n.index, "jumlah_customer": n.values})


perf = tabel_performa()
over = tabel_overbooking()
rep = tabel_repeat()


# ─────────────────────────── Grafik ───────────────────────────
def gaya(fig: go.Figure, tinggi: int = 340, judul: str | None = None) -> go.Figure:
    fig.update_layout(
        height=tinggi, margin=dict(l=8, r=16, t=48 if judul else 16, b=8),
        title=dict(text=judul, x=0, xanchor="left", font=dict(size=15, color=TINTA)) if judul else None,
        plot_bgcolor="#ffffff", paper_bgcolor="#ffffff", separators=",.",
        font=dict(family="Source Sans Pro, Arial, sans-serif", size=13, color=TINTA_2),
        hoverlabel=dict(bgcolor="#ffffff", bordercolor=SUMBU, font_color=TINTA),
        legend=dict(orientation="h", yanchor="bottom", y=1.0, xanchor="right", x=1, title=None),
        barcornerradius=4, bargap=0.35,
    )
    fig.update_xaxes(showgrid=False, linecolor=SUMBU, ticks="", fixedrange=True)
    fig.update_yaxes(gridcolor=GRID, gridwidth=1, zeroline=False, linecolor=SUMBU, fixedrange=True)
    return fig


def tampil(fig: go.Figure) -> None:
    st.plotly_chart(fig, width="stretch", config={"displayModeBar": False, "responsive": True})


def kosong(pesan: str = "Tidak ada data untuk filter ini.") -> None:
    st.info(pesan)


def catatan_sumber(dihitung_ulang: bool) -> None:
    st.caption("Dihitung ulang dari data booking sesuai filter (definisi sama dengan analisis DS2)."
               if dihitung_ulang else "Sumber: hasil analisis DS2.")


# ─────────────────────────── Bagian: KPI ───────────────────────────
def bagian_kpi() -> None:
    k = st.columns(5)
    if fi is not None:
        total_sewa, total_rp, n_booking = len(fi), fi["subtotal"].sum(), fi["booking_id"].nunique()
    elif perf is not None:
        total_sewa, total_rp, n_booking = perf["jumlah_sewa"].sum(), perf["pendapatan"].sum(), None
    else:
        total_sewa = total_rp = n_booking = None
    k[0].metric("Total sewa", angka(total_sewa) + " unit" if total_sewa is not None else "–",
                help="Dihitung per unit kamera yang disewa (satu booking bisa berisi lebih dari satu kamera)."
                + (f" Berasal dari {angka(n_booking)} booking." if n_booking else ""))
    k[1].metric("Total pendapatan", rupiah_ringkas(total_rp) if total_rp is not None else "–",
                help=f"Tepatnya {rupiah(total_rp)}." if total_rp is not None else None)
    if perf is not None and len(perf) and perf["sewa_per_unit"].max() > 0:
        top = perf.loc[perf["sewa_per_unit"].idxmax()]
        k[2].metric("Kamera terlaris (per unit)", top["model"],
                    help=f"{angka(top['sewa_per_unit'], 1)} sewa per unit · stok {int(top['stok_unit'])} unit. "
                         "Dibagi stok supaya kamera dengan 2 unit tidak otomatis menang.")
        k[2].caption(f"{angka(top['sewa_per_unit'], 1)} sewa/unit")
    else:
        k[2].metric("Kamera terlaris (per unit)", "–")
    k[3].metric("Hari overbooking", angka(over["hari_melebihi_stok"].sum()) + " hari" if over is not None else "–",
                help="Jumlah hari-kamera ketika unit yang dipesan melebihi stok.")
    if rep is not None and rep["jumlah_customer"].sum() > 0:
        r = rep.loc[rep["jumlah_booking"].astype(str) != "1", "jumlah_customer"].sum() / rep["jumlah_customer"].sum()
        k[4].metric("Customer repeat", persen(r),
                    help=f"{angka(rep.loc[rep['jumlah_booking'].astype(str) != '1', 'jumlah_customer'].sum())} dari "
                         f"{angka(rep['jumlah_customer'].sum())} customer menyewa lebih dari sekali.")
    else:
        k[4].metric("Customer repeat", "–")


# ─────────────────────────── Bagian: Performa kamera ───────────────────────────
def bagian_performa() -> None:
    if perf is None or perf.empty:
        return kosong()
    d = perf.sort_values("pendapatan_per_unit")
    c1, c2 = st.columns(2)
    with c1:
        fig = go.Figure(go.Bar(
            x=d["pendapatan_per_unit"] / 1e6, y=d["model"], orientation="h", marker_color=BIRU,
            text=[rupiah_ringkas(v) for v in d["pendapatan_per_unit"]], textposition="outside", cliponaxis=False,
            customdata=[[rupiah(v), rupiah(p), int(s)] for v, p, s in zip(d["pendapatan_per_unit"], d["pendapatan"], d["stok_unit"])],
            hovertemplate="<b>%{y}</b><br>Pendapatan per unit: %{customdata[0]}<br>Total: %{customdata[1]} · stok %{customdata[2]}<extra></extra>"))
        # sumbu dalam juta rupiah, supaya label tidak berdesakan di kolom setengah lebar
        fig.update_xaxes(tickprefix="Rp", ticksuffix=" jt", tickformat=",.1~f", showgrid=True, gridcolor=GRID,
                         range=[0, d["pendapatan_per_unit"].max() / 1e6 * 1.35])
        fig.update_yaxes(showgrid=False)
        tampil(gaya(fig, 60 + 46 * len(d), "Pendapatan per unit"))
    with c2:
        d2 = perf.sort_values("utilisasi")
        fig = go.Figure(go.Bar(
            x=d2["utilisasi"], y=d2["model"], orientation="h", marker_color=BIRU,
            text=[persen(v) for v in d2["utilisasi"]], textposition="outside", cliponaxis=False,
            customdata=d2["jumlah_sewa"],
            hovertemplate="<b>%{y}</b><br>Utilisasi: %{text}<br>Jumlah sewa: %{customdata}<extra></extra>"))
        fig.update_xaxes(tickformat=".0%", showgrid=True, gridcolor=GRID, range=[0, max(d2["utilisasi"].max() * 1.3, 0.05)])
        fig.update_yaxes(showgrid=False)
        tampil(gaya(fig, 60 + 46 * len(d2), "Utilisasi unit"))
    st.caption("Utilisasi = hari kamera terpakai ÷ (stok × jumlah hari periode). Pendapatan per unit membagi "
               "pendapatan dengan stok, supaya Canon M10 (2 unit) sebanding dengan kamera 1 unit.")
    catatan_sumber(FILTER_BULAN)

    st.markdown("##### Overbooking (pesanan melebihi stok)")
    if over is None or over.empty:
        return kosong()
    t = over.rename(columns={"model": "Kamera", "hari_melebihi_stok": "Hari melebihi stok",
                             "unit_kurang_total": "Total unit kurang"}).drop(columns="camera_id")
    st.dataframe(t, hide_index=True, width="stretch")
    st.caption("Overbooking di data form bisa berarti stok sebenarnya lebih banyak, atau sebagian isian form "
               "tidak jadi menyewa. Perlu dikonfirmasi ke pemilik.")
    catatan_sumber(FILTER_BULAN)


# ─────────────────────────── Bagian: Tren & pola ───────────────────────────
def bagian_tren() -> None:
    tren = tabel_tren()
    if tren is None or tren.empty:
        return kosong()
    metrik = st.radio("Tampilkan", ["Jumlah sewa", "Pendapatan"], horizontal=True, label_visibility="collapsed")
    kol = "jumlah_sewa" if metrik == "Jumlah sewa" else "pendapatan"
    tren = tren.copy()
    tren["label"] = [label_bulan(p) for p in tren["bulan"]]
    tren["celah"] = tren["bulan"].isin(bulan_celah)
    tren["parsial"] = pd.Series([BULAN_ISI_TERAKHIR is not None and p > BULAN_ISI_TERAKHIR for p in tren["bulan"]],
                                index=tren.index, dtype=bool) & ~tren["celah"]
    y = tren[kol].where(~tren["celah"] & ~tren["parsial"])  # putus garis di bulan celah & bulan belum lengkap
    teks = [rupiah(v) if kol == "pendapatan" else angka(v) for v in tren[kol]]
    fig = go.Figure(go.Scatter(
        x=tren["label"], y=y, mode="lines+markers", line=dict(color=BIRU, width=2), marker=dict(size=8),
        connectgaps=False, text=teks, showlegend=False,
        hovertemplate="<b>%{x}</b><br>" + metrik + ": %{text}<extra></extra>"))
    idx = [i for i, c in enumerate(tren["celah"]) if c]
    blok = []
    for i in idx:  # gabungkan bulan celah yang berurutan
        if blok and i == blok[-1][1] + 1:
            blok[-1][1] = i
        else:
            blok.append([i, i])
    for a, z in blok:
        fig.add_vrect(x0=a - 0.5, x1=z + 0.5, fillcolor="#efefef", opacity=1, line_width=0, layer="below")
        fig.add_annotation(x=(a + z) / 2, y=1, yref="paper", text="celah data", showarrow=False,
                           font=dict(size=11, color=TINTA_2), yanchor="bottom")
    if kol == "pendapatan":
        fig.update_yaxes(tickprefix="Rp", tickformat=",.0f")
    fig.update_yaxes(rangemode="tozero")
    parsial = [i for i, v in enumerate(tren["parsial"]) if v]
    if parsial:
        fig.add_trace(go.Scatter(
            x=tren["label"].iloc[parsial], y=tren[kol].iloc[parsial], mode="markers", showlegend=False,
            marker=dict(size=10, color="#ffffff", line=dict(color=BIRU, width=2)),
            text=[teks[i] for i in parsial],
            hovertemplate="<b>%{x}</b> (belum lengkap)<br>" + metrik + ": %{text}<extra></extra>"))
        for i in parsial:
            fig.add_annotation(x=i, y=float(tren[kol].iloc[i]), text="belum<br>lengkap", showarrow=False,
                               yshift=26, font=dict(size=11, color=TINTA_2))
    tampil(gaya(fig, 360, f"Tren bulanan · {metrik.lower()}"))
    if parsial:
        st.caption(f"Titik kosong = bulan setelah pengisian form terakhir ({label_bulan(BULAN_ISI_TERAKHIR)}); "
                   "isinya hanya pesanan yang dibuat jauh hari, jadi belum menggambarkan permintaan sebenarnya.")
    if blok:
        st.caption("Area abu-abu = **celah data**: tidak ada isian form pada bulan tersebut. Ini kekosongan pencatatan, "
                   "bukan berarti tidak ada permintaan, jadi garis sengaja diputus.")
    catatan_sumber(FILTER_KAMERA)

    hari = tabel_hari()
    if hari is not None and hari["jumlah_sewa"].sum() > 0:
        h = hari.set_index("hari").reindex(HARI).reset_index()
        fig = go.Figure(go.Bar(
            x=h["hari"], y=h["jumlah_sewa"], marker_color=BIRU, text=[persen(p) for p in h["porsi"]],
            textposition="outside", cliponaxis=False,
            hovertemplate="<b>%{x}</b><br>Jumlah sewa: %{y}<br>Porsi: %{text}<extra></extra>"))
        fig.update_yaxes(range=[0, h["jumlah_sewa"].max() * 1.2])
        tampil(gaya(fig, 320, "Sewa menurut hari mulai"))
        catatan_sumber(ADA_FILTER)

    if fb is not None:
        with st.expander(f"Detail booking sesuai filter ({angka(len(fb))} booking)"):
            unit = fi.groupby("booking_id")["camera_id"].apply(lambda s: ", ".join(nama_kamera.get(c, c) for c in s))
            rp = fi.groupby("booking_id")["subtotal"].sum()
            det = fb.assign(kamera=fb["booking_id"].map(unit), nilai=fb["booking_id"].map(rp)).sort_values("tgl_mulai", ascending=False)
            det = pd.DataFrame({
                "Booking": det["booking_id"], "Customer": det["customer_id"],
                "Tgl mulai": det["tgl_mulai"].dt.strftime("%Y-%m-%d"), "Paket": det["paket"],
                "Kamera": det["kamera"], "Nilai (kamera terpilih)": [rupiah(v) for v in det["nilai"]],
                "Status": det["status"]})
            st.dataframe(det, hide_index=True, width="stretch", height=320)
            st.caption("Customer sudah dianonimkan. Nilai hanya menghitung kamera yang lolos filter.")


# ─────────────────────────── Bagian: Customer ───────────────────────────
def bagian_customer() -> None:
    c1, c2 = st.columns(2)
    with c1:
        pk = tabel_paket()
        if pk is None or pk.empty:
            kosong()
        else:
            pk = pk.sort_values("porsi_sewa")
            fig = go.Figure()
            fig.add_bar(y=pk["paket"], x=pk["porsi_sewa"], name="Porsi sewa", orientation="h", marker_color=BIRU,
                        text=[persen(v) for v in pk["porsi_sewa"]], textposition="outside", cliponaxis=False,
                        hovertemplate="<b>%{y}</b><br>Porsi sewa: %{text}<extra></extra>")
            fig.add_bar(y=pk["paket"], x=pk["porsi_pendapatan"], name="Porsi pendapatan", orientation="h",
                        marker_color=ORANYE, text=[persen(v) for v in pk["porsi_pendapatan"]], textposition="outside",
                        cliponaxis=False, hovertemplate="<b>%{y}</b><br>Porsi pendapatan: %{text}<extra></extra>")
            fig.update_layout(barmode="group", bargroupgap=0.08)
            fig.update_xaxes(tickformat=".0%", showgrid=True, gridcolor=GRID, range=[0, 1.12])
            fig.update_yaxes(showgrid=False)
            tampil(gaya(fig, 300, "Komposisi paket sewa"))
            t = pk.sort_values("jumlah_sewa", ascending=False)
            st.dataframe(pd.DataFrame({
                "Paket": t["paket"], "Jumlah sewa": t["jumlah_sewa"].astype(int),
                "Pendapatan": [rupiah(v) for v in t["pendapatan"]],
                "Rata-rata per sewa": [rupiah(v) for v in t["rata_rata_per_sewa"]]}), hide_index=True, width="stretch")
            catatan_sumber(ADA_FILTER)
    with c2:
        ld = tabel_lead()
        if ld is None or ld["jumlah_booking"].sum() == 0:
            kosong()
        else:
            ld = ld.set_index("kelompok").reindex([k for _, _, k in LEAD_BINS]).fillna(0).reset_index()
            fig = go.Figure(go.Bar(
                x=ld["kelompok"], y=ld["jumlah_booking"], marker_color=BIRU,
                text=[persen(p) for p in ld["porsi"]], textposition="outside", cliponaxis=False,
                hovertemplate="<b>%{x}</b><br>Booking: %{y}<br>Porsi: %{text}<extra></extra>"))
            fig.update_yaxes(range=[0, ld["jumlah_booking"].max() * 1.2])
            tampil(gaya(fig, 300, "Jarak pemesanan sebelum hari sewa"))
            st.caption("Dihitung per booking. Booking dengan tanggal yang diragukan tidak ikut dihitung.")
            catatan_sumber(ADA_FILTER)

    if rep is None or rep["jumlah_customer"].sum() == 0:
        return kosong()
    r = rep.copy()
    r["jumlah_booking"] = r["jumlah_booking"].astype(str)
    total = r["jumlah_customer"].sum()
    fig = go.Figure(go.Bar(
        x=[f"{k}× sewa" for k in r["jumlah_booking"]], y=r["jumlah_customer"], marker_color=BIRU,
        text=[f"{angka(v)} ({persen(v / total)})" for v in r["jumlah_customer"]], textposition="outside", cliponaxis=False,
        hovertemplate="<b>%{x}</b><br>Customer: %{y}<extra></extra>"))
    fig.update_xaxes(type="category")
    fig.update_yaxes(range=[0, r["jumlah_customer"].max() * 1.2])
    tampil(gaya(fig, 300, "Sebaran customer menurut jumlah booking"))
    catatan_sumber(ADA_FILTER)


# ─────────────────────────── Bagian: Prediksi permintaan ───────────────────────────
def _fc_terfilter() -> pd.DataFrame | None:
    if fc is None:
        return None
    d = fc.copy()
    d["minggu_mulai"] = pd.to_datetime(d["minggu_mulai"])
    return d[d["tipe"].isin(tipe_terpilih)] if FILTER_KAMERA else d


def _minggu_default(d: pd.DataFrame) -> pd.Timestamp:
    hari_ini = pd.Timestamp(dt.datetime.now(WIB).date())
    minggu = [pd.Timestamp(x) for x in sorted(d["minggu_mulai"].unique())]
    berjalan = [m for m in minggu if m + pd.Timedelta(days=6) >= hari_ini]
    return pd.Timestamp(berjalan[0] if berjalan else minggu[-1])


def label_minggu(m: pd.Timestamp) -> str:
    akhir = m + pd.Timedelta(days=6)
    return f"{m.day} {BULAN[m.month - 1]} – {akhir.day} {BULAN[akhir.month - 1]} {akhir.year}"


def kartu_risiko(pilih_minggu: bool = True) -> None:
    d = _fc_terfilter()
    if d is None or d.empty:
        return kosong("Data prediksi tidak tersedia untuk filter ini.")
    minggu = [pd.Timestamp(x) for x in sorted(d["minggu_mulai"].unique())]
    default = _minggu_default(d)
    if pilih_minggu and len(minggu) > 1:
        m = st.selectbox("Minggu", minggu, index=minggu.index(default), format_func=label_minggu)
    else:
        m = default
        st.markdown(f"**Perkiraan risiko stok · {label_minggu(m)}**")
    baris = d[d["minggu_mulai"] == m].copy()
    baris["urut"] = baris["tipe"].map(lambda t: URUT_TIPE.index(t) if t in URUT_TIPE else 99)
    baris = baris.sort_values("urut")
    cols = st.columns(len(baris))
    for col, (_, r) in zip(cols, baris.iterrows()):
        warna, ikon, teks_badge = RISIKO.get(str(r["risiko_stok"]).lower(), ("#666666", "?", "#ffffff"))
        col.markdown(
            f"""<div class="kartu" style="border-left-color:{warna}; background:{warna}14;">
                  <div class="kartu-judul">{r['tipe']}</div>
                  <div class="kartu-angka">{angka(r['prediksi_unit'], 1)} sewa</div>
                  <div class="kartu-sub">rentang {angka(r['batas_bawah'], 1)}–{angka(r['batas_atas'], 1)} · stok {int(r['stok_unit'])} unit</div>
                  <div class="kartu-sub">perkiraan utilisasi {persen(r['perkiraan_utilisasi'], 0)}</div>
                  <span class="badge" style="background:{warna}; color:{teks_badge};">{ikon} Risiko {r['risiko_stok']}</span>
                </div>""",
            unsafe_allow_html=True)


def bagian_prediksi() -> None:
    d = _fc_terfilter()
    if d is None or d.empty:
        return kosong("Data prediksi tidak tersedia untuk filter ini.")
    st.markdown("##### Kartu risiko stok")
    kartu_risiko()
    st.caption("Risiko dibaca dari perkiraan utilisasi stok per tipe pada minggu itu: hijau = rendah, kuning = sedang, "
               "merah = tinggi. Warna selalu disertai label.")

    fig = go.Figure()
    for t in [x for x in URUT_TIPE if x in set(d["tipe"])] + sorted(set(d["tipe"]) - set(URUT_TIPE)):
        s = d[d["tipe"] == t].sort_values("minggu_mulai")
        w = WARNA_TIPE.get(t, "#666666")
        x = [label_minggu(m) for m in s["minggu_mulai"]]
        fig.add_trace(go.Scatter(x=x + x[::-1], y=list(s["batas_atas"]) + list(s["batas_bawah"])[::-1],
                                 fill="toself", fillcolor=w + "1f", line=dict(width=0), mode="lines", hoverinfo="skip",
                                 showlegend=False, legendgroup=t))
        fig.add_trace(go.Scatter(
            x=x, y=s["prediksi_unit"], name=t.capitalize(), mode="lines+markers", legendgroup=t,
            line=dict(color=w, width=2), marker=dict(size=8),
            customdata=list(zip([angka(v, 1) for v in s["batas_bawah"]], [angka(v, 1) for v in s["batas_atas"]],
                                s["risiko_stok"])),
            hovertemplate=f"<b>{t.capitalize()}</b> · %{{x}}<br>Prediksi: %{{y:.1f}} sewa"
                          "<br>Rentang: %{customdata[0]}–%{customdata[1]}<br>Risiko: %{customdata[2]}<extra></extra>"))
    fig.update_yaxes(rangemode="tozero", title=dict(text="unit sewa / minggu", font=dict(size=12)))
    tampil(gaya(fig, 380, "Prediksi permintaan mingguan per tipe (pita = batas bawah–atas)"))
    model_dipakai = ", ".join(sorted(d["model"].astype(str).unique()))
    st.caption(f"Model yang dipakai: **{model_dipakai}**. Prediksi tidak terpengaruh filter bulan.")

    st.markdown("##### Perbandingan model (BQ7)")
    if bq7 is None or bq7.empty:
        return kosong("Tabel perbandingan model tidak tersedia.")
    terbaik = bq7.loc[bq7["MAE_tipe"].idxmin(), "model"]
    t = bq7.sort_values("MAE_tipe").copy()
    t.insert(0, "Dipakai", ["✓" if m == terbaik else "" for m in t["model"]])
    for c in [c for c in t.columns if c.startswith(("MAE", "RMSE", "bias"))]:
        t[c] = [angka(v, 2) for v in t[c]]
    for c in [c for c in t.columns if c.startswith("WAPE")]:
        t[c] = [persen(v) for v in t[c]]
    st.dataframe(t, hide_index=True, width="stretch")
    pesan = (f"Model dengan **MAE terkecil** pada level tipe kamera dipakai untuk prediksi: **{terbaik}** "
             f"(MAE {angka(bq7['MAE_tipe'].min(), 2)} unit/minggu).")
    if terbaik not in set(d["model"].astype(str)):
        pesan += f" ⚠️ File prediksi saat ini memakai model lain ({model_dipakai}); cek ulang dengan DS2."
    st.caption(pesan)
    with st.expander("Arti metrik"):
        st.markdown(
            "- **MAE**: rata-rata selisih absolut prediksi vs aktual (unit sewa per minggu). Makin kecil makin baik.\n"
            "- **RMSE**: mirip MAE, tetapi lebih menghukum kesalahan besar.\n"
            "- **WAPE**: total selisih absolut ÷ total aktual (dalam persen).\n"
            "- **Bias**: rata-rata (prediksi − aktual). Negatif = model cenderung memprediksi terlalu rendah.\n"
            "- Akhiran **_tipe** = dievaluasi per tipe kamera; **_total** = semua kamera digabung.")


# ─────────────────────────── Footer ───────────────────────────
def footer() -> None:
    sumber = "database (real-time)" if sumber_booking() == "database" else "CSV di GitHub"
    st.markdown(
        f"""<div class="footer">Sumber data: <a href="{REPO_URL}" target="_blank">{GITHUB_REPO}</a>
        (analisis &amp; prediksi DS2, data booking DS1 · booking dari {sumber}) ·
        Data dimuat {waktu_muat.strftime('%d-%m-%Y %H:%M')} WIB · diperbarui otomatis tiap {CACHE_TTL // 60} menit</div>""",
        unsafe_allow_html=True)


# ─────────────────────────── Tata letak ───────────────────────────
if VIEW == "ringkas" and TAB == "prediksi":
    kartu_risiko(pilih_minggu=False)
elif VIEW == "ringkas":
    bagian_kpi()
    st.write("")
    kartu_risiko(pilih_minggu=False)
    footer()
elif TAB == "ringkasan":
    bagian_kpi()
elif TAB == "performa":
    bagian_performa()
elif TAB == "tren":
    bagian_tren()
elif TAB == "customer":
    bagian_customer()
elif TAB == "prediksi":
    bagian_prediksi()
else:
    st.title("📷 Dasbor OldVibesCam")
    st.caption("Analisis penyewaan kamera & prediksi permintaan · Capstone A26-CS224")
    if ADA_FILTER:
        ringkas = []
        if FILTER_KAMERA:
            ringkas.append(", ".join(nama_kamera[c] for c in kamera_terpilih))
        if FILTER_BULAN:
            ringkas.append(f"{label_bulan(b0)} – {label_bulan(b1)}")
        st.info("Filter aktif: " + " · ".join(ringkas))
    bagian_kpi()
    t1, t2, t3, t4 = st.tabs(["Performa kamera", "Tren & pola", "Customer", "Prediksi permintaan"])
    with t1:
        bagian_performa()
    with t2:
        bagian_tren()
    with t3:
        bagian_customer()
    with t4:
        bagian_prediksi()
    footer()
