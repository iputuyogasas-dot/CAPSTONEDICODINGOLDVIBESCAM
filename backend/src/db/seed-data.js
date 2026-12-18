/**
 * Data seed awal (PRD 3.2, ERD 7).
 *
 * Spesifikasi (T-023): diambil dari spesifikasi resmi produsen.
 * STATUS: draf — tim DS wajib memverifikasi ulang dengan situs resmi & IG Oldvibescam.
 *
 * Skor kecocokan (T-025): DRAF USULAN TIM, wajib divalidasi bersama owner.
 * Foto (T-024): ilustrasi placeholder; ganti dengan foto asli dari owner lewat
 * dashboard (Kelola Kamera).
 *
 * Sinkron dengan data tim DS (data-science/data/processed/cameras.csv, CAM-01..CAM-07
 * berurutan sama dengan id 1..7) dan katalog tim AE (ai-service/data/catalog_kamera.csv,
 * kolom ml_camera_id). Harga & jumlah unit sama di ketiganya.
 */

export const CAMERA_MODELS = [
  {
    id: 1,
    name: 'Canon EOS M10',
    brand: 'Canon',
    type: 'mirrorless',
    resolution_mp: 18.0,
    sensor: 'APS-C CMOS 22.3 x 14.9 mm',
    video_capability: 'Full HD 1080p 30fps',
    description:
      'Mirrorless ringan dengan sensor APS-C dan layar sentuh yang bisa dilipat 180° untuk selfie. ' +
      'Hasil foto tajam dengan latar belakang blur, cocok untuk wisuda, acara, dan konten.',
    slug: 'canon-eos-m10',
    photo: 'webp', // foto produk asli (frontend/scripts/camera-photos.py)
    ml_camera_id: 'cam-m10',
  },
  {
    id: 2,
    name: 'Fujifilm X-A3',
    brand: 'Fujifilm',
    type: 'mirrorless',
    resolution_mp: 24.2,
    sensor: 'APS-C CMOS 23.5 x 15.7 mm',
    video_capability: 'Full HD 1080p 30fps',
    description:
      'Mirrorless 24 MP dengan film simulation khas Fujifilm untuk warna ala film. ' +
      'Layar sentuh bisa dilipat 180° untuk selfie dan vlog.',
    slug: 'fujifilm-x-a3',
    photo: 'webp', // foto produk asli (frontend/scripts/camera-photos.py)
    ml_camera_id: 'cam-xa3',
  },
  {
    id: 3,
    name: 'Canon IXUS 125 HS',
    brand: 'Canon',
    type: 'digicam',
    resolution_mp: 16.1,
    sensor: '1/2.3" CMOS',
    video_capability: 'Full HD 1080p 24fps',
    description: 'Digicam saku dengan zoom optik 5x. Ringkas, mudah dipakai, dan memberi nuansa foto vintage.',
    slug: 'canon-ixus-125-hs',
    photo: 'webp', // foto produk asli (frontend/scripts/camera-photos.py)
    ml_camera_id: 'cam-ixus125',
  },
  {
    id: 4,
    name: 'Canon IXUS 230 HS',
    brand: 'Canon',
    type: 'digicam',
    resolution_mp: 12.1,
    sensor: '1/2.3" CMOS',
    video_capability: 'Full HD 1080p 24fps',
    description: 'Digicam saku dengan zoom optik 8x, cocok untuk momen sehari-hari dan acara dengan nuansa retro.',
    slug: 'canon-ixus-230-hs',
    photo: 'webp', // foto produk asli (frontend/scripts/camera-photos.py)
    ml_camera_id: 'cam-ixus230',
  },
  {
    id: 5,
    name: 'Sony Cyber-shot DSC-W810',
    brand: 'Sony',
    type: 'digicam',
    resolution_mp: 20.1,
    sensor: '1/2.3" Super HAD CCD',
    video_capability: 'HD 720p 30fps',
    description: 'Digicam CCD dengan karakter warna khas era 2010-an. Pilihan paling hemat untuk vibes vintage.',
    slug: 'sony-cyber-shot-dsc-w810',
    photo: 'webp', // foto produk asli (frontend/scripts/camera-photos.py)
    ml_camera_id: 'cam-w810',
  },
  {
    id: 6,
    name: 'Fujifilm Instax Mini Evo',
    brand: 'Fujifilm',
    type: 'instant',
    resolution_mp: 4.9,
    sensor: '1/5" CMOS',
    video_capability: null,
    description:
      'Kamera instan hybrid: foto langsung dicetak di film Instax Mini dan bisa dipilih dulu sebelum dicetak. ' +
      'Film dibeli terpisah.',
    slug: 'fujifilm-instax-mini-evo',
    photo: 'webp', // foto produk asli (frontend/scripts/camera-photos.py)
    ml_camera_id: 'cam-instaxevo',
  },
  {
    id: 7,
    name: 'Nikon Coolpix S6400',
    brand: 'Nikon',
    type: 'digicam',
    resolution_mp: 16.0,
    sensor: '1/2.3" BSI CMOS',
    video_capability: 'Full HD 1080p 30fps',
    description: 'Digicam dengan zoom optik 12x dan layar sentuh 3 inci. Enak untuk konser dan objek jauh.',
    slug: 'nikon-coolpix-s6400',
    photo: 'webp', // foto produk asli (frontend/scripts/camera-photos.py)
    ml_camera_id: 'cam-coolpix',
  },
];

// [camera_model_id, code, duration_hours, price]
export const CAMERA_PACKAGES = [
  [1, '6h', 6, 50000],
  [1, '24h', 24, 90000],
  [2, '6h', 6, 50000],
  [2, '24h', 24, 90000],
  [3, '24h', 24, 45000],
  [4, '24h', 24, 45000],
  [5, '24h', 24, 40000],
  [6, '24h', 24, 50000],
  [7, '24h', 24, 45000],
];

// [camera_model_id, unit_code, color]
export const CAMERA_UNITS = [
  [1, 'M10-PUTIH', 'putih'],
  [1, 'M10-HITAM', 'hitam'],
  [2, 'XA3-01', null],
  [3, 'IXUS125-01', null],
  [4, 'IXUS230-01', null],
  [5, 'W810-01', null],
  [6, 'INSTAXEVO-01', null],
  [7, 'COOLPIXS6400-01', null],
];

export const PURPOSE_TAGS = [
  { name: 'Wisuda', slug: 'wisuda' },
  { name: 'Acara sekolah', slug: 'acara-sekolah' },
  { name: 'Kegiatan kampus', slug: 'kegiatan-kampus' },
  { name: 'Konser', slug: 'konser' },
  { name: 'Travel', slug: 'travel' },
  { name: 'Konten / vlog', slug: 'konten-vlog' },
  { name: 'Daily / vintage vibes', slug: 'vintage' },
  { name: 'Foto instan / cetak langsung', slug: 'foto-instan' },
];

// DRAF skor 1-5 per model untuk tiap tag (urutan sama dengan PURPOSE_TAGS).
//                 wisuda sekolah kampus konser travel vlog vintage instan
export const PURPOSE_SCORES = {
  1: [5, 4, 4, 3, 4, 5, 3, 1], // Canon EOS M10 — flip screen, APS-C
  2: [5, 4, 4, 3, 4, 4, 4, 1], // Fujifilm X-A3 — film simulation
  3: [3, 4, 4, 3, 4, 2, 5, 1], // IXUS 125 HS
  4: [3, 4, 4, 4, 4, 2, 5, 1], // IXUS 230 HS — zoom 8x
  5: [2, 4, 3, 2, 3, 1, 5, 1], // Sony W810 — CCD, termurah
  6: [4, 4, 3, 2, 3, 1, 4, 5], // Instax Mini Evo — cetak langsung
  7: [3, 4, 4, 5, 4, 2, 4, 1], // Coolpix S6400 — zoom 12x
};

export const DEFAULT_SETTINGS = {
  buffer_minutes: '60',
  open_time: '06:00',
  close_time: '24:00',
  slot_interval_minutes: '30',
  max_unpaid_per_phone: '3',
  max_duration_hours: '168',
  timezone: 'Asia/Jakarta',
  bank_info: 'Transfer ke BCA 0000000000 a.n. Oldvibescam (contoh — ubah di Pengaturan)',
  // Lokasi ambil & kembali kamera. Kosong = bagian lokasi disembunyikan di website (isi di Pengaturan).
  location_name: 'Oldvibescam',
  location_address: '',
  location_note: '',
  location_maps_url: '',
  location_coords: '', // diisi otomatis dari link Google Maps saat disimpan
};
