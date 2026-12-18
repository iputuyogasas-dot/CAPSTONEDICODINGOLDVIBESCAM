"""
Ubah foto produk kamera (PNG latar transparan) di DOCS/gambar/ menjadi foto katalog seragam:
latar krem 4:3 + lingkaran warna tipe kamera + bayangan lembut, gaya yang sama dengan ilustrasi SVG.
Hasil: frontend/public/images/cameras/<slug>.webp

Jalankan dari root repo:  python frontend/scripts/camera-photos.py   (butuh Pillow)
Tambah foto kamera baru: taruh PNG transparan di DOCS/gambar/ lalu tambahkan barisnya ke PHOTOS.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'DOCS' / 'gambar'
OUT = ROOT / 'frontend' / 'public' / 'images' / 'cameras'

MIRRORLESS = (200, 85, 42)  # #c8552a, sama dengan ilustrasi SVG
DIGICAM = (217, 164, 65)    # #d9a441
INSTANT = (106, 166, 160)   # #6aa6a0

# (file sumber, slug model, warna lingkaran[, batas tinggi relatif untuk foto tegak])
PHOTOS = [
    ('canon m10.png', 'canon-eos-m10', MIRRORLESS),
    ('Fujifilm xa3 (1) (1) (1).png', 'fujifilm-x-a3', MIRRORLESS),
    ('Instax Mini EVO Instant Camera and Printer (1).png', 'fujifilm-instax-mini-evo', INSTANT, 0.8),
    ('ixus 125hs.png', 'canon-ixus-125-hs', DIGICAM),
    ('Canon IXUS 230HS (1).png', 'canon-ixus-230-hs', DIGICAM),
    ('SONY Cyber-Shot DSC-W810 Zilver _ MediaMarkt (1).png', 'sony-cyber-shot-dsc-w810', DIGICAM),
    ('images (2) (1).png', 'nikon-coolpix-s6400', DIGICAM),
]

W, H = 1200, 900
BG = (247, 243, 236)          # #f7f3ec
MAX_W = 0.64 * W


def render(src: Path, tint, max_h: float = 0.62) -> Image.Image:
    cam = Image.open(src).convert('RGBA')
    cam = cam.crop(cam.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox())
    scale = min(MAX_W / cam.width, max_h * H / cam.height)
    cam = cam.resize((round(cam.width * scale), round(cam.height * scale)), Image.LANCZOS)

    canvas = Image.new('RGBA', (W, H), BG + (255,))
    # lingkaran warna tipe (opacity 12%, posisi sama dengan SVG: cx 50%, cy 51%, r 39% lebar)
    ring = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    r, cx, cy = 0.39 * H * 1.0, W / 2, 0.51 * H
    ImageDraw.Draw(ring).ellipse((cx - r, cy - r, cx + r, cy + r), fill=tint + (31,))
    canvas = Image.alpha_composite(canvas, ring)

    x, y = round((W - cam.width) / 2), round(cy - cam.height / 2)
    # bayangan kontak lembut di bawah kamera
    shadow = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    sw = cam.width * 0.8
    ImageDraw.Draw(shadow).ellipse(
        (cx - sw / 2, y + cam.height - 18, cx + sw / 2, y + cam.height + 22), fill=(40, 30, 20, 70)
    )
    canvas = Image.alpha_composite(canvas, shadow.filter(ImageFilter.GaussianBlur(18)))
    canvas.alpha_composite(cam, (x, y))
    return canvas.convert('RGB')


if __name__ == '__main__':
    for name, slug, tint, *opt in PHOTOS:
        out = OUT / f'{slug}.webp'
        render(SRC / name, tint, *opt).save(out, 'WEBP', quality=86, method=6)
        print(f'{slug}.webp  {out.stat().st_size // 1024} KB')
