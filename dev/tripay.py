#!/usr/bin/env python3
"""
Pembayaran lewat Tripay (closed payment). Hanya dipakai di server: kunci tidak pernah dikirim ke browser.

    python3 dev/tripay.py channel          # daftar metode pembayaran yang aktif di merchant
    python3 dev/tripay.py biaya 49000      # biaya tiap metode untuk nominal ini

Kunci di .env (diabaikan git):
    TRIPAY_MODE=sandbox            # sandbox (uji coba) atau production
    TRIPAY_MERCHANT_CODE=...
    TRIPAY_API_KEY=...
    TRIPAY_PRIVATE_KEY=...
Kunci sandbox: Tripay → API & Integrasi → Simulator → Merchant → Detail. Kunci production: Merchant → Opsi → Edit.
Dokumentasi: https://tripay.co.id/developer
"""
import hashlib
import hmac
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TIMEOUT = 20


def env():
    vals = {}
    try:
        for line in (ROOT / ".env").read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                vals[k.strip()] = v.strip().strip('"').strip("'")
    except OSError:
        pass
    get = lambda k: os.environ.get(k) or vals.get(k, "")
    mode = (get("TRIPAY_MODE") or "sandbox").lower()
    return {"mode": "production" if mode == "production" else "sandbox", "merchant": get("TRIPAY_MERCHANT_CODE"),
            "api_key": get("TRIPAY_API_KEY"), "private_key": get("TRIPAY_PRIVATE_KEY")}


class TripayError(Exception):
    pass


def ready():
    e = env()
    return bool(e["merchant"] and e["api_key"] and e["private_key"])


def _base(e):
    return "https://tripay.co.id/api/" if e["mode"] == "production" else "https://tripay.co.id/api-sandbox/"


def _call(path, params=None, form=None):
    e = env()
    if not ready():
        raise TripayError("Kunci Tripay belum diisi di .env (TRIPAY_MERCHANT_CODE, TRIPAY_API_KEY, TRIPAY_PRIVATE_KEY).")
    url = _base(e) + path + ("?" + urllib.parse.urlencode(params) if params else "")
    data = urllib.parse.urlencode(form).encode() if form is not None else None
    req = urllib.request.Request(url, data=data, method="POST" if data is not None else "GET",
                                 headers={"Authorization": f"Bearer {e['api_key']}", "Accept": "application/json",
                                          "User-Agent": "pusatku-server/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT) as r:
            body = json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as err:
        try:
            body = json.loads(err.read() or b"{}")
        except ValueError:
            raise TripayError(f"Tripay menolak permintaan (HTTP {err.code}).") from None
    except (urllib.error.URLError, TimeoutError, ValueError) as err:
        raise TripayError(f"Tripay tidak terjangkau: {err}") from None
    if not body.get("success"):
        raise TripayError(body.get("message") or "Permintaan ke Tripay gagal.")
    return body.get("data")


def channels():
    """Metode pembayaran aktif: [{code, name, group, icon_url, fee_customer, minimum_amount, maximum_amount, ...}]"""
    return [c for c in _call("merchant/payment-channel") or [] if c.get("active")]


def fee(amount, code=None):
    return _call("merchant/fee-calculator", {"amount": int(amount), **({"code": code} if code else {})})


def create(merchant_ref, method, items, customer, return_url="", callback_url="", expire_hours=24):
    """Buat transaksi closed payment. items: [{sku, name, price, quantity}] (harga dari server, bukan dari browser)."""
    e = env()
    amount = sum(int(i["price"]) * int(i["quantity"]) for i in items)
    sign = hmac.new(e["private_key"].encode("latin-1"), f"{e['merchant']}{merchant_ref}{amount}".encode("latin-1"),
                    hashlib.sha256).hexdigest()
    form = {"method": method, "merchant_ref": merchant_ref, "amount": amount,
            "customer_name": customer.get("name") or "Pembeli pusatku.com",
            "customer_email": customer.get("email") or "pembeli@pusatku.com",
            "customer_phone": customer.get("phone") or "",
            "expired_time": int(time.time()) + expire_hours * 3600, "signature": sign}
    if return_url:
        form["return_url"] = return_url
    if callback_url:
        form["callback_url"] = callback_url
    for n, i in enumerate(items):
        for k in ("sku", "name", "price", "quantity"):
            form[f"order_items[{n}][{k}]"] = i[k]
    return _call("transaction/create", form=form)


def detail(reference):
    return _call("transaction/detail", {"reference": reference})


def verify_callback(raw_body: bytes, signature: str) -> bool:
    """Callback Tripay: HMAC-SHA256 dari body mentah dengan private key, dibandingkan dengan X-Callback-Signature."""
    key = env()["private_key"]
    if not key or not signature:
        return False
    return hmac.compare_digest(hmac.new(key.encode("latin-1"), raw_body, hashlib.sha256).hexdigest(), signature)


def main():
    cmd = sys.argv[1] if len(sys.argv) > 1 else ""
    try:
        if cmd == "channel":
            for c in channels():
                print(f"{c['code']:<14} {c['group']:<20} {c['name']:<30} min {c.get('minimum_amount')}  biaya pembeli {c.get('fee_customer')}")
        elif cmd == "biaya" and len(sys.argv) > 2:
            for c in fee(int(sys.argv[2])):
                print(f"{c['code']:<14} {c['name']:<30} {c.get('total_fee')}")
        else:
            print(__doc__)
    except TripayError as err:
        sys.exit(str(err))
    print(f"(mode: {env()['mode']})")


if __name__ == "__main__":
    main()
