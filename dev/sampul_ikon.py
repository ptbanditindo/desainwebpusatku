#!/usr/bin/env python3
"""
Membuat sampul 4:3 penuh dari ikon aplikasi (PNG) untuk kartu Topup, Pulsa & Game.

    python3 dev/sampul_ikon.py <folder_ikon>      # <folder_ikon>/<id kartu>.png → img/produk/<id kartu>.svg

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


def cover(png, title):
    img = Image.open(png).convert("RGBA")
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


def main():
    src = Path(sys.argv[1])
    names = {}
    hasil = src / "hasil.json"
    if hasil.exists():
        import json
        names = {k: v.get("nama", k) for k, v in json.loads(hasil.read_text(encoding="utf-8")).items()}
    n = 0
    for png in sorted(src.glob("*.png")):
        (OUT / f"{png.stem}.svg").write_text(cover(png, names.get(png.stem, png.stem)), encoding="utf-8")
        n += 1
    print(f"{n} sampul → {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
