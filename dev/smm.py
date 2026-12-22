#!/usr/bin/env python3
"""
Sosial Media (followers, likes, views, komentar, dll.) lewat API V2 v1pedia. Hanya dipakai di server.

    python3 dev/smm.py saldo        # sisa saldo v1pedia
    python3 dev/smm.py katalog      # ambil semua layanan → data/smm/v1pedia-services.json (lokal) + data/smm-katalog.json (situs)

- Kunci: V1PEDIA_API_KEY di .env (diabaikan git). IP server harus di-whitelist di v1pedia → Pengaturan API.
- Harga jual = harga v1pedia × (1 + SMM_MARKUP_PERSEN/100), dibulatkan ke atas ke Rp100 (bawaan 20%).
- data/smm-katalog.json hanya berisi harga JUAL (tanpa modal); daftar mentah pemasok tetap lokal.
- Layanan report/vote massal tidak dijual (bisa dipakai menjatuhkan akun orang lain).
"""
import json
import math
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "smm" / "v1pedia-services.json"
OUT = ROOT / "data" / "smm-katalog.json"
API = "https://v1pedia.com/api/v2"
EXCLUDE = re.compile(r"report|vote|kuesioner", re.I)
PLATFORMS = [  # (id, label, pola awal kategori)
    ("instagram", "Instagram", r"instagram"), ("tiktok", "TikTok", r"tiktok"), ("youtube", "YouTube", r"youtube"),
    ("facebook", "Facebook", r"facebook"), ("x", "X / Twitter", r"x\b|x/twitter|twitter"), ("threads", "Threads", r"threads"),
    ("telegram", "Telegram", r"telegram"), ("whatsapp", "WhatsApp", r"whatsapp"), ("shopee", "Shopee", r"shopee"),
    ("discord", "Discord", r"discord"), ("roblox", "Roblox", r"roblox"), ("lainnya", "Lainnya", r""),
]
_cache = {}


class SmmError(Exception):
    pass


def env(name, default=""):
    val = os.environ.get(name, "")
    if not val:
        try:
            for line in (ROOT / ".env").read_text(encoding="utf-8").splitlines():
                m = re.match(rf"\s*{name}\s*=\s*(.+?)\s*$", line)
                if m:
                    val = m.group(1).strip().strip('"').strip("'")
        except OSError:
            pass
    return val or default


def ready():
    return bool(env("V1PEDIA_API_KEY"))


def call(action, **params):
    key = env("V1PEDIA_API_KEY")
    if not key:
        raise SmmError("V1PEDIA_API_KEY belum diisi di .env.")
    body = urllib.parse.urlencode({"key": key, "action": action, **params}).encode()
    req = urllib.request.Request(API, data=body, headers={"User-Agent": "pusatku-server/1.0", "Accept": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            data = json.loads(r.read() or b"null")
    except urllib.error.HTTPError as err:
        raise SmmError(f"v1pedia menolak permintaan (HTTP {err.code}).") from None
    except (urllib.error.URLError, TimeoutError, ValueError) as err:
        raise SmmError(f"v1pedia tidak terjangkau: {err}") from None
    if isinstance(data, dict) and data.get("error"):
        raise SmmError(str(data["error"]))
    return data


def markup():
    try:
        return max(0.0, float(env("SMM_MARKUP_PERSEN", "20")))
    except ValueError:
        return 20.0


def sell(rate):
    """Harga jual per satuan harga v1pedia (per 1.000, atau per paket)."""
    return int(math.ceil(float(rate) * (1 + markup() / 100) / 100.0) * 100)


def platform_of(category):
    c = category.lower()
    for pid, label, pat in PLATFORMS:
        if pat and re.match(pat, c):
            return pid, label
    return "lainnya", "Lainnya"


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def build():
    """Ambil semua layanan, simpan mentah (lokal), lalu tulis katalog situs (harga jual saja)."""
    svc = call("services")
    if not isinstance(svc, list):
        raise SmmError("Jawaban daftar layanan tidak dikenal.")
    RAW.parent.mkdir(parents=True, exist_ok=True)
    RAW.write_text(json.dumps({"diambil": time.strftime("%Y-%m-%dT%H:%M:%S%z"), "items": svc}, ensure_ascii=False), encoding="utf-8")
    cards, skipped = {}, 0
    for s in svc:
        cat = s.get("category") or "Lainnya"
        if EXCLUDE.search(cat) or EXCLUDE.search(s.get("name") or ""):
            skipped += 1
            continue
        pid, plabel = platform_of(cat)
        card = cards.setdefault(cat, {"id": "smm-" + slug(cat), "sub": pid, "subLabel": plabel, "title": cat, "services": []})
        card["services"].append({
            "s": s["service"], "l": s["name"], "t": s.get("type") or "Default",
            "p": sell(s["rate"]), "u": int(s.get("base_rate") or 1000),
            "min": int(s.get("min") or 1), "max": int(s.get("max") or 1),
            "r": bool(s.get("refill")), "c": bool(s.get("cancel")),
            "d": (s.get("description") or "").strip(),
        })
    items = sorted(cards.values(), key=lambda c: ([p[0] for p in PLATFORMS].index(c["sub"]), c["title"]))
    for c in items:
        c["services"].sort(key=lambda x: x["p"])
        n = len(c["services"])
        c["summary"] = f"{n} pilihan layanan, mulai {rupiah(min(x['p'] for x in c['services']))}" + (" per 1.000" if c["services"][0]["u"] == 1000 else "")
    used = {c["sub"] for c in items}
    subs = [{"id": pid, "label": label} for pid, label, _ in PLATFORMS if pid in used]
    OUT.write_text(json.dumps({"source": "v1pedia", "markupPersen": markup(), "subs": subs, "items": items},
                              ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return len(items), sum(len(c["services"]) for c in items), skipped


def rupiah(n):
    return "Rp" + f"{int(n):,}".replace(",", ".")


def catalog():
    try:
        mtime = OUT.stat().st_mtime
    except OSError:
        return {}
    hit = _cache.get("cat")
    if not hit or hit[0] != mtime:
        data = json.loads(OUT.read_text(encoding="utf-8"))
        idx = {(c["id"], s["s"]): (c, s) for c in data["items"] for s in c["services"]}
        hit = (mtime, idx)
        _cache["cat"] = hit
    return hit[1]


def quote(card_id, sid, quantity, comments=""):
    """Harga & jumlah final yang dihitung server. Custom Comments: jumlah = banyaknya baris komentar."""
    hit = catalog().get((card_id, int(sid)))
    if not hit:
        raise SmmError("Layanan tidak ditemukan.")
    card, s = hit
    if s["t"] == "Package":
        qty = 1
    elif s["t"] == "Custom Comments":
        lines = [x.strip() for x in str(comments or "").splitlines() if x.strip()]
        qty = len(lines)
    else:
        qty = int(quantity or 0)
    if s["t"] != "Package" and not (s["min"] <= qty <= s["max"]):
        raise SmmError(f"Jumlah harus antara {s['min']:,} dan {s['max']:,}.".replace(",", "."))
    price = int(math.ceil(s["p"] * qty / s["u"] / 100.0) * 100) if s["t"] != "Package" else s["p"]
    return {"price": max(price, 100), "quantity": qty, "service": s, "card": card}


def order(sid, link, quantity, svc_type, comments="", username=""):
    params = {"service": int(sid), "link": link}
    if svc_type == "Custom Comments":
        params["comments"] = comments
    elif svc_type == "Package":
        pass
    else:
        params["quantity"] = int(quantity)
    if svc_type == "Comment Likes":
        params["username"] = username
    data = call("add", **params)
    if not isinstance(data, dict) or "order" not in data:
        raise SmmError("Jawaban pesanan tidak dikenal.")
    return data


def status(order_id):
    return call("status", order=int(order_id))


def refill(order_id):
    return call("refill", order=int(order_id))


def main():
    cmd = sys.argv[1] if len(sys.argv) > 1 else ""
    try:
        if cmd == "saldo":
            b = call("balance")
            print(f"Saldo v1pedia: {rupiah(float(b.get('balance', 0)))}")
        elif cmd == "katalog":
            cards, n, skipped = build()
            print(f"{n} layanan dalam {cards} kartu → {OUT.relative_to(ROOT)} (margin {markup():g}%), {skipped} layanan report/vote tidak dijual")
        else:
            print(__doc__)
    except SmmError as err:
        sys.exit(str(err))


if __name__ == "__main__":
    main()
