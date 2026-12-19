#!/usr/bin/env python3
"""
Membuat katalog produk digital milik owner (paket "750+ Produk Digital", lisensi jual kembali) untuk situs.

    python3 dev/produk_saya.py

Masukan : data/produk-saya/daftar-750-produk-digital.md (catatan owner, diabaikan git; TANPA link akses).
Keluaran: data/produk-saya.json (dimuat situs lewat site.produkSaya.dataUrl): judul, subkategori, harga. Tanpa link akses:
          link dikirim ke pembeli setelah bayar.

- Harga awal Rp49.000 (harga minimal dari penjual paket); bisa diubah di sini atau nanti di panel owner.
- Produk yang TIDAK dijual (hak cipta / menyesatkan) ada di EXCLUDE dengan alasannya.
"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "data" / "produk-saya" / "daftar-750-produk-digital.md"
OUT = ROOT / "data" / "produk-saya.json"
PRICE = 49000

# Nomor dari PDF 2026 (1–546) yang tidak dijual, dan alasannya
EXCLUDE_PDF = {
    **{n: "video kreator lain diunggah ulang" for n in (2, 25, 93, 94, *range(100, 104), *range(105, 112))},
    17: "hanya link ke videezy.com (lisensi melarang dijual ulang)",
    20: "hanya link ke mixkit.co (lisensi melarang dijual ulang)",
    **{n: "isinya video YouTube publik" for n in (33, 34, 38, 98, 118, 120, 121, 134)},
}
EXCLUDE_XL = {**{n: "video kreator lain diunggah ulang" for n in (711, 712, 713)},
              **{n: "isinya video YouTube publik" for n in (735, 736)}}
CHECK = {448: "cek lisensi tema WordPress premium sebelum dijual", 15: "cek lisensi font komersial",
         16: "cek lisensi preset", 18: "cek lisensi preset/After Effects", 22: "cek lisensi file After Effects"}

SUBS = [  # (id, label, pola kata) — dicek berurutan, yang pertama cocok dipakai
    ("anak-edukasi", "Anak & edukasi", r"anak|worksheet|mewarnai|cerita|alfabet|natal|beginning sounds|teacher|hari cinta|lampu|aktivitas"),
    ("planner", "Planner & printable", r"planner|journal|tracker|budget|printable"),
    ("prompt-ai", "Prompt & AI", r"prompt|chatgpt|\bveo\b|\bai\b"),
    ("aset-desain", "Aset desain & editing", r"font|preset|icon|vector|sound|effect|after effect|transition|cinematic|people transparent|character|karakter|kaos|t-shirt|percetakan|graphic|asset|shape|reel cover"),
    ("template", "Template siap pakai", r"template|ppt|canva|elementor|excel|notion|json|mockup|wordpress|tema |resume|\bcv\b|banner|badge|cover|desain sosmed|desain promosi|konten planner|google sheet|instagram stories|social media (posts|bundle)|inkscape"),
    ("ebook-kursus", "E-book & kursus", r"e-?book|e-course|kelas|mahir|panduan|video belajar|modul|edukasi|strategi|cara |hook|copywriting|ide |video prinsip|video tips|video editing|hypnoselling|lifestyle bisnis|work from home|konten motivasi|konten edukasi|program"),
]
SUB_LABEL = {s[0]: s[1] for s in SUBS} | {"lainnya-digital": "Data & tools bisnis"}


def sub_of(title):
    t = title.lower()
    for sid, _, pat in SUBS:
        if re.search(pat, t):
            return sid
    return "lainnya-digital"


def parse(section_text, prefix):
    items = []
    for part in re.split(r"\s+·\s+|\n", section_text):
        part = part.strip().strip("*").strip()
        m = re.match(r"^(\d+)(?:[–-](\d+))?\s+(.+?)\s*\**$", part)
        if not m:
            continue
        a, b, title = int(m.group(1)), int(m.group(2) or m.group(1)), m.group(3).strip("* ")
        items.append((prefix, a, b, re.sub(r"\s+", " ", title)))
    return items


def main():
    md = SRC.read_text(encoding="utf-8")
    sec = lambda start, end: md[md.index(start): md.index(end)]
    rows = (parse(sec("## Daftar produk (PDF 2026", "## Daftar produk (Excel 511"), "pdf")
            + parse(sec("## Daftar produk (Excel 511", "## Daftar produk (Excel 737"), "xl")
            + parse(sec("## Daftar produk (Excel 737", "## File terpisah"), "xl"))
    items, skipped = [], []
    for prefix, a, b, title in rows:
        ex = (EXCLUDE_PDF if prefix == "pdf" else EXCLUDE_XL)
        if any(n in ex for n in range(a, b + 1)) or re.search(r"kumpulan video konten", title, re.I):
            skipped.append(f"{prefix} {a}-{b} {title}")
            continue
        title = re.sub(r"\s*\((?:link ke|YouTube)[^)]*\)", "", title).strip()
        num = f"{a}" if a == b else f"{a}-{b}"
        sid = sub_of(title)
        items.append({
            "id": f"ps-{prefix}-{num}", "sub": sid, "subLabel": SUB_LABEL[sid], "title": title[:1].upper() + title[1:],
            "price": PRICE, **({"check": CHECK[a]} if prefix == "pdf" and a in CHECK else {}),
        })
    seen, uniq = set(), []
    for it in items:  # judul kembar (mis. ada di PDF dan Excel) cukup sekali
        k = re.sub(r"[^a-z0-9]+", " ", it["title"].lower()).strip()
        if k in seen:
            continue
        seen.add(k)
        uniq.append(it)
    order = [s[0] for s in SUBS] + ["lainnya-digital"]
    subs = [{"id": s, "label": SUB_LABEL[s]} for s in order if any(i["sub"] == s for i in uniq)]
    OUT.write_text(json.dumps({"source": "Paket 750+ Produk Digital (lisensi jual kembali)", "subs": subs, "items": uniq},
                              ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    counts = {s["label"]: sum(1 for i in uniq if i["sub"] == s["id"]) for s in subs}
    print(f"{len(uniq)} produk ({len(items) - len(uniq)} judul kembar digabung, {len(skipped)} tidak dijual) → {OUT.relative_to(ROOT)}")
    print(counts)


if __name__ == "__main__":
    main()
