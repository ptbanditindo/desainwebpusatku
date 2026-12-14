#!/usr/bin/env python3
"""
Sambungan Digiflazz (Topup & Pulsa) untuk server pusatku.com. Alat pengembangan, mode uji coba dulu.

    python3 dev/digiflazz.py saldo          # cek sisa deposit
    python3 dev/digiflazz.py harga          # ambil daftar harga prabayar → data/digiflazz-harga.json
    python3 dev/digiflazz.py tes            # 4 transaksi uji resmi Digiflazz (testing: true, tidak memotong saldo)

- Kunci dibaca dari variabel lingkungan atau file .env: DIGIFLAZZ_USERNAME, DIGIFLAZZ_DEV_KEY
  (DIGIFLAZZ_PROD_KEY baru dipakai saat jualan sungguhan, dengan DIGIFLAZZ_MODE=production).
  Kunci TIDAK PERNAH ditulis ke hasil, log, atau kode situs; IP komputer/server harus di-whitelist di Digiflazz.
- Semua permintaan: POST JSON ke https://api.digiflazz.com/v1/..., jawaban dibungkus "data".
- sign = md5(username + key + X): X = "depo" (cek saldo), "pricelist" (daftar harga), ref_id (transaksi).
- Daftar harga dibatasi Digiflazz: simpan di file/database lalu perbarui berkala, jangan diambil tiap pengunjung.
- Cek status transaksi = kirim ulang transaksi dengan ref_id yang sama (paling cepat sekali per menit).
"""
import hashlib
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BASE = "https://api.digiflazz.com/v1"
PRICE_FILE = ROOT / "data" / "digiflazz-harga.json"
# Kasus uji resmi Digiflazz (Dokumentasi → Test Case, prabayar)
TEST_CASES = [
    ("087800001230", "Sukses"),
    ("087800001232", "Gagal"),
    ("087800001233", "Pending, lalu webhook Sukses"),
    ("087800001234", "Pending, lalu webhook Gagal"),
]


def env(name):
    val = os.environ.get(name, "").strip()
    f = ROOT / ".env"
    if not val and f.exists():
        for line in f.read_text(encoding="utf-8").splitlines():
            m = re.match(rf"\s*{name}\s*=\s*(.+?)\s*$", line)
            if m:
                val = m.group(1).strip().strip('"').strip("'")
    return val


def creds():
    user = env("DIGIFLAZZ_USERNAME")
    production = env("DIGIFLAZZ_MODE") == "production"
    key = env("DIGIFLAZZ_PROD_KEY" if production else "DIGIFLAZZ_DEV_KEY")
    if not user or not key or user.startswith("isi_") or key.startswith("isi_"):
        sys.exit("Kunci Digiflazz belum diisi. Tambahkan DIGIFLAZZ_USERNAME dan DIGIFLAZZ_DEV_KEY ke file .env (lihat .env.example).")
    return user, key, production


def sign(user, key, extra):
    return hashlib.md5(f"{user}{key}{extra}".encode("utf-8")).hexdigest()


def post(path, body):
    req = urllib.request.Request(BASE + path, data=json.dumps(body).encode("utf-8"), method="POST",
                                 headers={"Content-Type": "application/json", "Accept": "application/json",
                                          "User-Agent": "pusatku-digiflazz/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.loads(r.read().decode("utf-8")).get("data")
    except urllib.error.HTTPError as e:
        try:
            data = json.loads(e.read().decode("utf-8")).get("data") or {}
        except ValueError:
            data = {}
        # Pesan tanpa kunci: hanya status HTTP, rc, dan pesan dari Digiflazz
        raise SystemExit(f"Digiflazz menolak {path}: HTTP {e.code} rc={data.get('rc', '-')} {data.get('message', '')}".strip())
    except urllib.error.URLError as e:
        raise SystemExit(f"Tidak bisa menghubungi Digiflazz: {e.reason}")


def saldo():
    user, key, production = creds()
    data = post("/cek-saldo", {"cmd": "deposit", "username": user, "sign": sign(user, key, "depo")})
    if isinstance(data, dict) and "deposit" in data:
        print(f"Mode {'production' if production else 'development'}. Sisa deposit: Rp{int(float(data['deposit'])):,}".replace(",", "."))
    else:
        print("Jawaban Digiflazz:", json.dumps(data, ensure_ascii=False))


def harga():
    user, key, _ = creds()
    # Daftar harga menolak Development Key (rc 41). Production Key dipakai HANYA untuk membaca daftar harga;
    # transaksi tetap memakai Development Key + testing selama DIGIFLAZZ_MODE belum "production".
    prod = env("DIGIFLAZZ_PROD_KEY")
    if prod and not prod.startswith("isi_"):
        key = prod
    data = post("/price-list", {"cmd": "prepaid", "username": user, "sign": sign(user, key, "pricelist")})
    if not isinstance(data, list):
        sys.exit(f"Daftar harga tidak didapat: {json.dumps(data, ensure_ascii=False)}")
    keep = ["buyer_sku_code", "product_name", "category", "brand", "type", "price", "buyer_product_status",
            "seller_product_status", "unlimited_stock", "stock", "multi", "start_cut_off", "end_cut_off", "desc"]
    items = [{k: p.get(k) for k in keep} for p in data]
    PRICE_FILE.parent.mkdir(exist_ok=True)
    tmp = PRICE_FILE.with_suffix(".tmp")
    tmp.write_text(json.dumps({"synced_at": datetime.now(timezone.utc).isoformat(timespec="seconds"), "items": items},
                              ensure_ascii=False, indent=1), encoding="utf-8")
    tmp.replace(PRICE_FILE)
    cats = {}
    for p in items:
        cats[p["category"]] = cats.get(p["category"], 0) + 1
    aktif = sum(1 for p in items if p["buyer_product_status"] and p["seller_product_status"])
    print(f"{len(items)} produk ({aktif} aktif) → {PRICE_FILE.relative_to(ROOT)}")
    for c, n in sorted(cats.items(), key=lambda x: -x[1]):
        print(f"  {c}: {n}")


def topup(sku, customer_no, ref_id, testing=True):
    user, key, production = creds()
    body = {"username": user, "buyer_sku_code": sku, "customer_no": customer_no, "ref_id": ref_id,
            "sign": sign(user, key, ref_id)}
    if testing or not production:
        body["testing"] = True
    return post("/transaction", body)


def beli(skus, customer_no, ref_id, testing=True):
    """Satu produk di situs, beberapa seller di Digiflazz (cadangan).

    skus: daftar buyer_sku_code untuk produk yang SAMA, urut prioritas (mis. ["tsel10", "tsel10b", "tsel10c"]).
    Di akun Digiflazz, produk yang sama ditambahkan beberapa kali (Total Penambahan Produk) dengan seller berbeda,
    masing-masing punya kode sendiri. Bila seller pertama Gagal, dicoba seller berikutnya dengan ref_id baru
    (ref_id-2, ref_id-3, ...). Pending TIDAK dipindah ke seller lain: tunggu webhook/cek status supaya tidak dobel.
    """
    last = {}
    for n, sku in enumerate(skus, 1):
        ref = ref_id if n == 1 else f"{ref_id}-{n}"
        last = topup(sku, customer_no, ref, testing=testing) or {}
        last["ref_id_dipakai"], last["sku_dipakai"] = ref, sku
        if last.get("status") != "Gagal":
            return last
    return last


def tes():
    stamp = int(time.time())
    for i, (no, expect) in enumerate(TEST_CASES, 1):
        ref = f"pk-tes-{stamp}-{i}"
        d = topup("xld10", no, ref, testing=True) or {}
        print(f"{no}: {d.get('status', '-')} (rc {d.get('rc', '-')}) {d.get('message', '')}. Harapan: {expect}. ref_id {ref}")
        time.sleep(1)


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else ""
    {"saldo": saldo, "harga": harga, "tes": tes}.get(cmd, lambda: sys.exit(__doc__))()
