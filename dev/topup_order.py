#!/usr/bin/env python3
"""
Pesanan Topup, Pulsa & Game di server: harga, kode produk Digiflazz, dan pengiriman setelah lunas.

Dua mode, dipilih otomatis:
- live : ada data/digiflazz-harga.json (python3 dev/digiflazz.py harga, butuh Production Key). Kode produk & modal diambil
         dari daftar harga akun owner: semua seller aktif untuk produk yang sama, urut termurah (cadangan bila gagal).
         Harga jual = modal termurah + TOPUP_MARKUP (Rp, di .env; bawaan 1000), dibulatkan ke atas ke Rp100.
- uji  : belum ada daftar harga. Semua produk memakai produk uji resmi Digiflazz (xld10, testing) dengan harga uji,
         supaya alur bisa dicoba: 087800001230 Sukses, ...232 Gagal, ...233/...234 Pending. Tidak ada pulsa sungguhan.
Kunci Digiflazz hanya di .env (lihat dev/digiflazz.py). File harga & katalog mentah diabaikan git.
"""
import json
import math
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CATALOG = ROOT / "data" / "topup-katalog.json"
RAW = ROOT / "data" / "digiflazz" / "digiflazz-semua-produk.json"
PRICES = ROOT / "data" / "digiflazz-harga.json"
TEST_SKU = "xld10"
TEST_PRICE = 10000  # cukup untuk batas minimal virtual account di Tripay
_cache = {}


def _load(path):
    try:
        mtime = path.stat().st_mtime
    except OSError:
        return None
    hit = _cache.get(path)
    if not hit or hit[0] != mtime:
        try:
            hit = (mtime, json.loads(path.read_text(encoding="utf-8")))
        except (OSError, ValueError):
            hit = (mtime, None)
        _cache[path] = hit
    return hit[1]


def _markup():
    import digiflazz
    try:
        return max(0, int(digiflazz.env("TOPUP_MARKUP") or 1000))
    except ValueError:
        return 1000


def mode():
    p = _load(PRICES)
    return "live" if p and p.get("items") else "uji"


def card(card_id):
    cat = _load(CATALOG) or {}
    return next((c for c in cat.get("items", []) if c.get("id") == card_id), None)


def product(card_id, pid):
    c = card(card_id)
    if not c:
        return None, None
    for g in c.get("topup", c).get("groups", []):
        for p in g.get("p", []):
            if p.get("i") == pid:
                return c, dict(p, group=g.get("t"))
    return c, None


def _key(*parts):
    return "|".join(re.sub(r"\s+", " ", str(x or "")).strip().lower() for x in parts)


def _sellers():
    """{kategori|brand|nama: [(modal, sku), ...]} dari daftar harga akun owner (hanya yang aktif)."""
    prices = _load(PRICES)
    if not prices:
        return {}
    hit = _cache.get("sellers")
    if hit and hit[0] is prices:
        return hit[1]
    out = {}
    for x in prices.get("items", []):
        if x.get("buyer_product_status") and x.get("seller_product_status") and x.get("buyer_sku_code"):
            out.setdefault(_key(x.get("category"), x.get("brand"), x.get("product_name")), []).append(
                (int(x.get("price") or 0), x["buyer_sku_code"]))
    for v in out.values():
        v.sort()
    _cache["sellers"] = (prices, out)
    return out


def _raw_name(pid):
    raw = _load(RAW) or {}
    cols = raw.get("kolom") or []
    hit = _cache.get("raw")
    if not hit or hit[0] is not raw:
        idx = {r[cols.index("id")]: r for r in raw.get("rows", [])} if "id" in cols else {}
        hit = (raw, idx)
        _cache["raw"] = hit
    r = hit[1].get(pid)
    return (r[cols.index("kategori")], r[cols.index("brand")], r[cols.index("nama")]) if r else None


def quote(card_id, pid):
    """{price, skus, test} untuk satu produk, atau None bila belum bisa dijual."""
    c, p = product(card_id, pid)
    if not p or not p.get("s"):
        return None
    if mode() == "uji":
        return {"price": TEST_PRICE, "skus": [TEST_SKU], "test": True}
    name = _raw_name(pid)
    sellers = _sellers().get(_key(*name)) if name else None
    if not sellers:
        return None
    price = int(math.ceil((sellers[0][0] + _markup()) / 100.0) * 100)
    return {"price": price, "skus": [s for _, s in sellers], "test": False}


def prices(card_id):
    c = card(card_id)
    if not c:
        return {}
    out = {}
    for g in c.get("topup", c).get("groups", []):
        for p in g.get("p", []):
            q = quote(card_id, p.get("i"))
            if q:
                out[p["i"]] = q["price"]
    return out


def customer_no(target):
    """Nomor tujuan untuk Digiflazz. Mobile Legends: User ID + Zone ID digabung (format umum Digiflazz)."""
    t = {k: re.sub(r"\s+", "", str(v or "")) for k, v in (target or {}).items()}
    if t.get("no"):
        no = t["no"]
        return re.sub(r"^\+?62", "0", no) if re.fullmatch(r"\+?\d{8,16}", no) else no
    return (t.get("uid") or "") + (t.get("zone") or "")


def valid_target(c, target):
    """Cek dasar di server (browser juga mengecek). Mengembalikan pesan kesalahan atau None."""
    no = customer_no(target)
    if not no or len(no) > 64:
        return "Nomor tujuan belum diisi."
    kind = c.get("topup", c).get("input")
    if kind == "phone" and not re.fullmatch(r"0\d{9,13}", no):
        return "Nomor HP tidak valid."
    if kind == "pln" and not re.fullmatch(r"\d{11,12}", no):
        return "Nomor meter PLN harus 11 sampai 12 angka."
    return None
