#!/usr/bin/env python3
"""
Membuat sampul 4:3 penuh dari ikon aplikasi (PNG) untuk kartu Topup, Pulsa & Game.

    python3 dev/sampul_ikon.py <folder_ikon>      # <folder_ikon>/<id kartu>.png (ikon) atau .svg (logo Simple Icons) → img/produk/<id kartu>.svg

- Latar = warna rata-rata tepi ikon, ikon besar di tengah (dibulatkan bila tepinya bergradien).
- Ikon diperkecil ke 192px WebP lalu ditanam di SVG, supaya ringan (± 10 KB per sampul).
- dev/topup_katalog.py otomatis memakai img/produk/<id kartu>.svg bila file itu ada.
- Butuh Pillow (pip install pillow).
"""
import base64
import io
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "img" / "produk"


def edge(img):
    im = img.convert("RGB")
    w, h = im.size
    px = [im.getpixel((x, y)) for x in range(0, w, 4) for y in (1, h - 2)] + \
         [im.getpixel((x, y)) for y in range(0, h, 4) for x in (1, w - 2)]
    avg = tuple(sum(p[i] for p in px) // len(px) for i in range(3))
    spread = max(max(abs(p[i] - avg[i]) for i in range(3)) for p in px)
    return "#%02X%02X%02X" % avg, spread


def logo_image_cover(img, title):
    """Logo gambar dari situs resmi (sering memanjang dan/atau transparan): proporsi asli dipertahankan,
    diletakkan di tengah area 560x360; latar gelap untuk logo terang, putih untuk logo gelap."""
    bbox = img.getchannel("A").getbbox()
    if bbox:
        img = img.crop(bbox)
    w, h = img.size
    scale = min(560 / w, 360 / h)
    tw, th = max(1, round(w * scale)), max(1, round(h * scale))
    small = img.resize((min(tw, 640), min(th, 420)), Image.LANCZOS)
    sw, sh = small.size
    opaque = [p for p in (small.getpixel((x, y)) for x in range(0, sw, 2) for y in range(0, sh, 2)) if p[3] > 128]
    light = opaque and sum(0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2] for p in opaque) / len(opaque) > 150
    bg = "#1B2633" if light else "#FFFFFF"
    buf = io.BytesIO()
    small.save(buf, "WEBP", quality=85, method=6)
    b64 = base64.b64encode(buf.getvalue()).decode()
    esc = title.replace("&", "&amp;").replace("<", "&lt;").replace('"', "&quot;")
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600" role="img" aria-label="{esc}">\n'
            f'<rect width="800" height="600" fill="{bg}"/>\n'
            f'<image href="data:image/webp;base64,{b64}" x="{(800 - tw) / 2:.0f}" y="{(600 - th) / 2:.0f}" width="{tw}" height="{th}"/>\n</svg>\n')


def cover(png, title):
    img = Image.open(png).convert("RGBA")
    w, h = img.size
    transparent = img.getchannel("A").getextrema()[0] < 250
    # Bukan ikon aplikasi kotak (logo memanjang atau berlatar transparan): pertahankan proporsinya
    if transparent or not 0.85 <= w / h <= 1.18:
        return logo_image_cover(img, title)
    bg, spread = edge(img)
    small = img.resize((192, 192), Image.LANCZOS)
    buf = io.BytesIO()
    small.save(buf, "WEBP", quality=82, method=6)
    b64 = base64.b64encode(buf.getvalue()).decode()
    size, x0, y0 = 360, 220, 120
    esc = title.replace("&", "&amp;").replace("<", "&lt;").replace('"', "&quot;")
    img_tag = f'<image href="data:image/webp;base64,{b64}" x="{x0}" y="{y0}" width="{size}" height="{size}"'
    mark = (f'{img_tag}/>' if spread <= 24 else
            f'<clipPath id="r"><rect x="{x0}" y="{y0}" width="{size}" height="{size}" rx="80"/></clipPath>{img_tag} clip-path="url(#r)"/>')
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600" role="img" aria-label="{esc}">\n'
            f'<rect width="800" height="600" fill="{bg}"/>\n{mark}\n</svg>\n')


def lum(hexc):
    c = [int(hexc[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    c = [v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4 for v in c]
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]


def logo_cover(svg_file, title):
    """Logo Simple Icons (satu path, viewBox 24): latar warna merek, logo putih (gelap bila merek terlalu terang).
    Logo hitam (#000000) memakai latar gelap dengan logo putih."""
    import re
    x = svg_file.read_text(encoding="utf-8")
    brand = (re.search(r'<svg[^>]*fill="(#[0-9A-Fa-f]{6})"', x) or [None, "#1B2633"])[1].upper()
    d = re.search(r'<path d="([^"]+)"', x).group(1)
    if re.search(r'[<>"]', d):
        raise ValueError("path tidak wajar")
    if brand == "#000000":
        brand = "#1B2633"
    fg = "#FFFFFF" if (1.05 / (lum(brand) + 0.05)) >= 3 else "#1B2633"
    esc = title.replace("&", "&amp;").replace("<", "&lt;").replace('"', "&quot;")
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600" role="img" aria-label="{esc}">\n'
            f'<rect width="800" height="600" fill="{brand}"/>\n'
            f'<g transform="translate(268 168) scale(11)"><path d="{d}" fill="{fg}"/></g>\n</svg>\n')


def main():
    import json
    src = Path(sys.argv[1])
    names = {}
    for f in ("hasil.json", "hasil2.json"):
        if (src / f).exists():
            names.update({k: v.get("nama", k) for k, v in json.loads((src / f).read_text(encoding="utf-8")).items()})
    n = 0
    for png in sorted(src.glob("*.png")):
        (OUT / f"{png.stem}.svg").write_text(cover(png, names.get(png.stem, png.stem)), encoding="utf-8")
        n += 1
    for logo in sorted(src.glob("*.svg")):  # logo Simple Icons
        (OUT / f"{logo.stem}.svg").write_text(logo_cover(logo, names.get(logo.stem, logo.stem)), encoding="utf-8")
        n += 1
    print(f"{n} sampul → {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
