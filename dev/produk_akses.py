#!/usr/bin/env python3
"""
Membaca link akses produk dari file daftar akses (paket 750+) dan mencocokkannya dengan kode produk di situs.

    python3 dev/produk_akses.py

Masukan : data/produk-saya/Akses Produk No.1 - 510 (2026).pdf, ...No. 511 - 736.xlsx, ...No.737 - 755.xlsx
          (diunduh dari Google Drive owner; folder diabaikan git).
Keluaran: data/produk-saya/akses.json  { "<id produk>": ["link", ...] }  — RAHASIA: hanya dibaca server
          (dev/preview.py, nanti server asli) dan dikirim ke pembeli setelah pesanan lunas. Tidak pernah di situs/repo.
Butuh: pdftohtml (poppler-utils) dan openpyxl.
"""
import json
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIR = ROOT / "data" / "produk-saya"
OUT = DIR / "akses.json"
# Link toko / halaman bio, bukan file: dikirim manual oleh admin setelah dicek
MANUAL = {"ps-pdf-6": "halaman toko (myscalev), bukan file", "ps-pdf-141": "halaman bio (smartbio), bukan file"}
URL = re.compile(r"https?://[^\s<>\"')]+")


def pdf_links():
    """Link yang bisa diklik di PDF (anotasi). Teks yang terlihat kadang hanya link video tutorial,
    sedangkan link Drive-nya ada di balik teks, jadi anotasinya yang dibaca (pdftohtml -xml)."""
    import html
    import tempfile
    pdf = next(DIR.glob("Akses Produk No.1 - 510 (2026).pdf"))
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(["pdftohtml", "-xml", "-i", "-q", str(pdf), f"{tmp}/a"], check=True)
        xml = Path(f"{tmp}/a.xml").read_text(encoding="utf-8", errors="replace")
    head = re.compile(r"^(\d{1,3})(?:\s*s\.?d\.?\s*(\d{1,3}))?\s*\.\s+\S")
    out, cur, lone = {}, None, None
    for line in xml.splitlines():
        t = html.unescape(re.sub(r"<[^>]+>", "", line)).strip()
        m = head.match(t)
        tail = re.match(r"^[–-]\s*(\d{1,3})\s*\.\s+\S", t)
        if m:
            cur = (int(m.group(1)), int(m.group(2) or m.group(1)))
        elif lone and tail:  # judul rentang terpecah dua: "452" lalu "– 541. ..."
            cur = (lone, int(tail.group(1)))
        lone = int(t) if re.fullmatch(r"\d{1,3}", t) else None
        for h in re.findall(r'<a href="([^"]+)"', line):
            if cur and h.startswith("http"):
                out.setdefault(("pdf", *cur), []).append(html.unescape(h))
    return out


def xlsx_links():
    from openpyxl import load_workbook
    out = {}
    for f in sorted(DIR.glob("Akses Produk No*.xlsx")):
        ws = load_workbook(f, data_only=True).active
        for row in ws.iter_rows(min_row=2):
            v = row[0].value
            no = str(int(v)) if isinstance(v, float) and v.is_integer() else str(v or "").strip()
            m = re.match(r"^(\d+)(?:\s*[-–]\s*(\d+))?$", no)
            if not m or no == "0":
                continue
            cell = row[2]
            links = [cell.hyperlink.target] if cell.hyperlink and cell.hyperlink.target else []
            links += URL.findall(str(cell.value or ""))
            links = list(dict.fromkeys(u.strip() for u in links if u))
            a = int(m.group(1))
            b = int(m.group(2) or a)
            if links:
                out[("xl", a, b)] = links
    return out


def main():
    akses = {**pdf_links(), **xlsx_links()}  # {(sumber, dari, sampai): [link]}
    produk = json.loads((ROOT / "data" / "produk-saya.json").read_text(encoding="utf-8"))["items"]
    ids = {p["id"] for p in produk}
    cocok = {}
    for pid in ids:  # ps-pdf-12 / ps-xl-543-544: ambil link dari semua baris sumber yang nomornya beririsan
        _, src, *nums = pid.split("-")
        a, b = int(nums[0]), int(nums[-1])
        links = [u for (s, x, y), us in sorted(akses.items()) if s == src and x <= b and y >= a for u in us]
        links = [u for u in dict.fromkeys(links) if not re.search(r"//(www\.)?(lynk\.id|youtu\.be|youtube\.com)/", u)]
        if links and pid not in MANUAL:
            cocok[pid] = links
    tanpa = sorted(ids - set(cocok))
    OUT.write_text(json.dumps(cocok, ensure_ascii=False, indent=1), encoding="utf-8")
    OUT.chmod(0o600)
    print(f"{len(cocok)} dari {len(ids)} produk punya link akses → {OUT.relative_to(ROOT)} (rahasia, tidak di git)")
    for pid in tanpa:
        print(f"Kirim manual: {pid} ({MANUAL.get(pid, 'tidak ada link file')})")


if __name__ == "__main__":
    main()
