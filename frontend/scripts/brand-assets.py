"""
Bangun aset logo web dari file asli di DOCS/gambar/logo/:
  - oldvibescam-wordmark.png -> logo-wordmark.webp (coklat, untuk latar terang)
                               logo-wordmark-dark.webp (krem, untuk latar gelap & dark mode)
  - oldvibescam-badge.png    -> logo-badge.webp (halaman login)
                               favicon-192.png, apple-touch-icon.png
  - ikon kamera dari wordmark  -> favicon-32.png, favicon-64.png (tab browser)
Hasil: frontend/public/images/brand/ (favicon & apple-touch-icon di frontend/public/)

Jalankan dari root repo:  python frontend/scripts/brand-assets.py   (butuh Pillow)
"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'DOCS' / 'gambar' / 'logo'
PUBLIC = ROOT / 'frontend' / 'public'
OUT = PUBLIC / 'images' / 'brand'

CREAM = (245, 239, 224)  # --color-cream
TAN = (214, 201, 156)    # olive logo yang dicerahkan agar terbaca di latar gelap
PAPER = (243, 238, 227)  # --color-paper (latar ikon aplikasi)


def trim(im):
    return im.crop(im.getchannel('A').getbbox())


def fit_height(im, h):
    return im.resize((round(im.width * h / im.height), h), Image.LANCZOS)


def fit_box(im, size):
    scale = min(size / im.width, size / im.height)
    return im.resize((max(1, round(im.width * scale)), max(1, round(im.height * scale))), Image.LANCZOS)


def mix(a, b, t):
    return tuple(round(x + (y - x) * t) for x, y in zip(a, b))


def for_dark(im):
    """Coklat -> krem, olive -> tan terang; pupil lensa gelap & highlight dibiarkan."""
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            lum = 0.299 * r + 0.587 * g + 0.114 * b
            brown = min(1.0, max(0.0, (r - g - 12) / 26))  # coklat logo: r-g ~46, olive: r-g ~11
            if brown > 0:
                r, g, b = mix((r, g, b), CREAM, brown)
            elif lum > 90 and r - b > 30:  # olive (garis, "DIGICAM RENT", iris)
                r, g, b = mix((r, g, b), TAN, 0.75)
            px[x, y] = (r, g, b, a)
    return im


GLYPH_BOX = (0, 250, 1065, 1460)  # ikon kamera di huruf "O" pada wordmark asli (px)


def rounded_tile(size, color):
    from PIL import ImageDraw
    big = Image.new('L', (size * 4, size * 4), 0)
    ImageDraw.Draw(big).rounded_rectangle((0, 0, size * 4 - 1, size * 4 - 1), radius=size, fill=255)
    tile = Image.new('RGBA', (size, size), color + (255,))
    tile.putalpha(big.resize((size, size), Image.LANCZOS))
    return tile


def on_square(icon, size, pad, bg=None):
    canvas = Image.new('RGBA', (size, size), bg + (255,) if bg else (0, 0, 0, 0))
    inner = fit_box(icon, size - 2 * pad)
    canvas.alpha_composite(inner, ((size - inner.width) // 2, (size - inner.height) // 2))
    return canvas


def main():
    OUT.mkdir(parents=True, exist_ok=True)

    word = trim(Image.open(SRC / 'oldvibescam-wordmark.png').convert('RGBA'))
    light = fit_height(word, 200)
    light.save(OUT / 'logo-wordmark.webp', 'WEBP', quality=90, method=6)
    for_dark(light.copy()).save(OUT / 'logo-wordmark-dark.webp', 'WEBP', quality=90, method=6)

    badge = trim(Image.open(SRC / 'oldvibescam-badge.png').convert('RGBA'))
    fit_box(badge, 480).save(OUT / 'logo-badge.webp', 'WEBP', quality=88, method=6)
    on_square(badge, 192, 4).save(PUBLIC / 'favicon-192.png', optimize=True)
    on_square(badge, 180, 14, PAPER).convert('RGB').save(PUBLIC / 'apple-touch-icon.png', optimize=True)

    # Badge terlalu detail untuk tab 16-32px: pakai ikon kamera "O" dari wordmark di atas kotak krem.
    glyph = trim(Image.open(SRC / 'oldvibescam-wordmark.png').convert('RGBA').crop(GLYPH_BOX))
    for size in (32, 64):
        tile = rounded_tile(size, PAPER)
        tile.alpha_composite(on_square(glyph, size, round(size * 0.1)))
        tile.save(PUBLIC / f'favicon-{size}.png', optimize=True)

    print('ok', light.size)


if __name__ == '__main__':
    main()
