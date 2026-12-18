#!/usr/bin/env python3
"""
Membuat katalog Topup & Pulsa untuk situs dari katalog lengkap Digiflazz.

    python3 dev/topup_katalog.py

Masukan : data/digiflazz/digiflazz-semua-produk.json (diunduh dari halaman Tambah Produk member.digiflazz.com;
          kolom: kategori, brand, jenis, nama, deskripsi, jumlah_seller, sudah_di_akun, id). Tidak ikut ke git.
Keluaran: data/topup-katalog.json (dimuat situs lewat site.topup.dataUrl).

- Hanya produk yang punya seller aktif.
- Satu kartu per (kategori, brand). Di detail: pilihan jenis (Umum, Zona, wilayah, ...) lalu nominal/paket.
  Setiap produk tampil SATU kali di situs; seller cadangan diatur di server (lihat dev/digiflazz.py, fungsi beli).
- Harga: null sampai daftar harga Digiflazz (Production Key) tersambung.
"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "data" / "digiflazz" / "digiflazz-semua-produk.json"
OUT = ROOT / "data" / "topup-katalog.json"

# Subkategori situs untuk tiap kategori Digiflazz, dan cara pembeli mengisi tujuan
CAT = {
    "Pulsa": ("pulsa", "Pulsa", "phone"), "Data": ("data", "Paket data", "phone"),
    "Paket SMS & Telpon": ("sms-telpon", "Paket SMS & telepon", "phone"), "Masa Aktif": ("masa-aktif", "Masa aktif", "phone"),
    "Aktivasi Voucher": ("aktivasi-voucher", "Aktivasi voucher", "phone"), "Aktivasi Perdana": ("aktivasi-perdana", "Aktivasi perdana", "phone"),
    "E-Money": ("emoney", "E-Money", "phone"), "Games": ("game", "Top up game", "game"), "Voucher": ("voucher", "Voucher", "email"),
    "PLN": ("pln", "Token PLN", "pln"), "TV": ("tv", "TV berlangganan", "customer"), "Gas": ("gas", "Gas", "customer"),
    "eSIM": ("esim", "eSIM", "email"), "Media Sosial": ("media-sosial", "Media sosial", "account"),
    "Streaming": ("streaming", "Streaming", "email"), "Bundling": ("bundling", "Paket bundling", "phone"),
    "Malaysia TOPUP": ("luar-negeri", "Topup luar negeri", "phone"), "Thailand TOPUP": ("luar-negeri", "Topup luar negeri", "phone"),
    "Singapore TOPUP": ("luar-negeri", "Topup luar negeri", "phone"), "Philippines TOPUP": ("luar-negeri", "Topup luar negeri", "phone"),
    "Vietnam Topup": ("luar-negeri", "Topup luar negeri", "phone"), "China TOPUP": ("luar-negeri", "Topup luar negeri", "phone"),
}
TITLE_PREFIX = {"Pulsa": "Pulsa", "Data": "Paket Data", "Paket SMS & Telpon": "SMS & Telepon", "Masa Aktif": "Masa Aktif",
                "Aktivasi Voucher": "Aktivasi Voucher", "Aktivasi Perdana": "Perdana", "PLN": "Token", "Bundling": "Bundling",
                "Voucher": "Voucher", "Streaming": "Langganan"}
# Awalan nomor untuk cek operator (Pulsa, Data, dst.)
PREFIX = {
    "TELKOMSEL": ["0811", "0812", "0813", "0821", "0822", "0823", "0851", "0852", "0853"],
    "INDOSAT": ["0814", "0815", "0816", "0855", "0856", "0857", "0858"],
    "XL": ["0817", "0818", "0819", "0859", "0877", "0878"], "AXIS": ["0831", "0832", "0833", "0838"],
    "TRI": ["0895", "0896", "0897", "0898", "0899"],
    "SMARTFREN": ["0881", "0882", "0883", "0884", "0885", "0886", "0887", "0888", "0889"],
}
NICE = {"TELKOMSEL": "Telkomsel", "INDOSAT": "Indosat", "AXIS": "Axis", "SMARTFREN": "Smartfren", "TRI": "Tri",
        "GO PAY": "GoPay", "SHOPEE PAY": "ShopeePay", "MOBILE LEGENDS": "Mobile Legends", "FREE FIRE": "Free Fire",
        "PUBG MOBILE": "PUBG Mobile", "LINKAJA": "LinkAja", "PLN": "PLN"}
# Sampul yang sudah ada (img/produk/) untuk brand tertentu
IMAGE = {("Pulsa", "TELKOMSEL"): "tp-pulsa-telkomsel", ("Pulsa", "INDOSAT"): "tp-pulsa-indosat", ("Pulsa", "XL"): "tp-pulsa-xl",
         ("Pulsa", "AXIS"): "tp-pulsa-axis", ("Pulsa", "TRI"): "tp-pulsa-tri", ("Pulsa", "SMARTFREN"): "tp-pulsa-smartfren",
         ("Pulsa", "by.U"): "tp-pulsa-byu", ("Data", "TELKOMSEL"): "tp-data-telkomsel", ("Data", "INDOSAT"): "tp-data-indosat",
         ("Data", "XL"): "tp-data-xl", ("Data", "AXIS"): "tp-data-axis", ("Data", "TRI"): "tp-data-tri",
         ("Data", "SMARTFREN"): "tp-data-smartfren", ("Data", "by.U"): "tp-data-byu",
         ("E-Money", "DANA"): "tp-emoney-dana", ("E-Money", "OVO"): "tp-emoney-ovo", ("E-Money", "GO PAY"): "tp-emoney-gopay",
         ("E-Money", "SHOPEE PAY"): "tp-emoney-shopeepay", ("E-Money", "LinkAja"): "tp-emoney-linkaja", ("E-Money", "LINKAJA"): "tp-emoney-linkaja",
         ("Games", "MOBILE LEGENDS"): "tp-game-mlbb", ("Games", "FREE FIRE"): "tp-game-ff", ("Games", "PUBG MOBILE"): "tp-game-pubgm",
         ("Games", "GENSHIN IMPACT"): "tp-game-genshin", ("Games", "HONOR OF KINGS"): "tp-game-hok"}


IMAGE_CI = {(c, b.upper()): v for (c, b), v in IMAGE.items()}


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", str(s).lower()).strip("-")


def nice(brand):
    return NICE.get(brand) or (brand.title() if brand.isupper() and len(brand) > 3 else brand)


TECH_DESC = re.compile(r"no\.?\s*pelanggan|user_?id|zone_?id|server_?id|format|gabungan|sku|kode produk", re.I)


def buyer_desc(desc, nama):
    """Deskripsi untuk pembeli: tanpa catatan teknis seller, tanpa yang sama dengan nama produk."""
    d = (desc or "").strip()
    return bool(d) and d not in ("-", "Reguler") and not TECH_DESC.search(d) and d.lower() != nama.lower()


def short_label(nama, brand):
    """'MOBILE LEGENDS 86 Diamond' → '86 Diamond' (nama brand sudah ada di judul kartu)."""
    rest = re.sub(rf"^\s*{re.escape(brand)}\s*[-:]?\s*", "", nama, flags=re.I)
    return rest if len(rest) >= 2 and rest != nama else nama


def num_key(name):
    """Urutkan nominal secara angka: 'Telkomsel 5.000' sebelum 'Telkomsel 10.000'."""
    m = re.search(r"(\d[\d.]*)", name)
    return (float(m.group(1).replace(".", "")) if m else 1e18, name.lower())


def main():
    # Semua produk ikut (keputusan owner). Produk tanpa seller aktif (s = 0) tampil "Belum tersedia" dan tidak bisa dipilih.
    rows = json.load(open(SRC, encoding="utf-8"))["rows"]
    cards = {}
    for cat, brand, jenis, nama, desc, sellers, _, pid in rows:
        if cat not in CAT:
            continue
        key = (cat, brand)
        c = cards.setdefault(key, {"types": {}})
        c["types"].setdefault(jenis or "Umum", []).append(
            {"l": short_label(nama, brand), **({"d": desc} if buyer_desc(desc, nama) else {}), "s": sellers or 0, "i": pid})
    items = []
    for (cat, brand), c in cards.items():
        sub, sublabel, inp = CAT[cat]
        title = f"{TITLE_PREFIX[cat]} {nice(brand)}" if cat in TITLE_PREFIX else nice(brand)
        if sub == "luar-negeri":
            title = f"{nice(brand)} ({cat.split()[0]})"
        types = sorted(c["types"].items(), key=lambda kv: (kv[0] != "Umum", -len(kv[1]), kv[0]))
        groups = [{"t": t, "p": sorted(ps, key=lambda p: num_key(p["l"]))} for t, ps in types]
        total = sum(len(g["p"]) for g in groups)
        ready = sum(1 for g in groups for p in g["p"] if p["s"] > 0)
        summary = (f"{total} pilihan {sublabel.lower()} {nice(brand)}." if total > 1 else f"{sublabel} {nice(brand)}.")
        if ready == 0:
            summary = f"{sublabel} {nice(brand)}: belum tersedia (belum ada seller aktif)."
        elif ready < total:
            summary = f"{ready} dari {total} pilihan {sublabel.lower()} {nice(brand)} tersedia."
        it = {
            "id": f"tp-{slug(cat)}-{slug(brand)}", "sub": sub, "subLabel": sublabel, "title": title,
            "summary": summary, "input": inp, "groups": groups, **({"unavailable": True} if ready == 0 else {}),
            "tags": [cat.lower(), brand.lower(), *[g["t"].lower() for g in groups[:12]]],
        }
        if key := IMAGE_CI.get((cat, brand.upper())):
            it["image"] = f"img/produk/{key}.svg"
        elif (ROOT / "img" / "produk" / f"{it['id']}.svg").exists():  # sampul dari dev/sampul_ikon.py
            it["image"] = f"img/produk/{it['id']}.svg"
        if inp == "phone" and brand in PREFIX:
            it["prefixes"] = PREFIX[brand]
            it["operator"] = nice(brand)
        items.append(it)
    order = list(dict.fromkeys(v[0] for v in CAT.values()))
    # Urutan: subkategori, lalu brand dengan produk/seller terbanyak dulu
    items.sort(key=lambda x: (order.index(x["sub"]), -sum(p["s"] for g in x["groups"] for p in g["p"])))
    subs = [{"id": s, "label": next(v[1] for v in CAT.values() if v[0] == s)} for s in order if any(i["sub"] == s for i in items)]
    OUT.write_text(json.dumps({"source": "Digiflazz", "subs": subs, "items": items}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{len(items)} kartu, {sum(len(p['p']) for i in items for p in i['groups'])} produk → {OUT.relative_to(ROOT)} "
          f"({OUT.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
