#!/usr/bin/env python3
"""
Sinkron produk dari toko Lynk.id ke katalog pusatku.com.

    python3 dev/lynk_sync.py

- Kunci API dibaca dari variabel lingkungan LYNK_API_KEY, atau dari file .env di akar proyek.
  Kunci TIDAK PERNAH ditulis ke hasil, ke log, atau ke kode situs (Lynk.id: kunci hanya boleh dipakai di server).
- Mengambil semua product block lewat GET https://api.lynk.id/v1/blocks (mengikuti next_cursor sampai null),
  lalu deskripsi tiap produk lewat GET /v1/blocks/{block_id} (dibatasi supaya di bawah 60 permintaan/menit).
- Menulis data/lynk-products.json: { synced_at, store, subs: [{id, label}], items: [...] }.
  Subkategori dibuat otomatis dari jenis produk (type) di Lynk.id. Jenis baru = subkategori baru.

Nanti di hosting: jalankan skrip ini terjadwal (mis. tiap jam) dengan LYNK_API_KEY di pengaturan rahasia server.
"""
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "lynk-products.json"
BASE = "https://api.lynk.id"
UTM = "utm_source=pusatku&utm_medium=katalog"  # dikirim balik Lynk.id di webhook (items[].utm_params)
# Label subkategori untuk jenis yang sudah dikenal. Jenis lain tetap jadi subkategori dengan nama dari type-nya.
TYPE_LABEL = {
    "digital": "Produk digital", "course": "Kelas online", "event": "Event & tiket",
    "appointment": "Konsultasi & jadwal", "physical": "Barang", "membership": "Membership",
}
SKIP_TYPES = {"support"}  # blok "dukung saya" bukan produk katalog
DETAIL_DELAY = 1.1        # detik antar permintaan detail (batas baca 60/menit per kunci)


def api_key():
    key = os.environ.get("LYNK_API_KEY", "").strip()
    env = ROOT / ".env"
    if not key and env.exists():
        for line in env.read_text(encoding="utf-8").splitlines():
            m = re.match(r"\s*LYNK_API_KEY\s*=\s*(.+?)\s*$", line)
            if m:
                key = m.group(1).strip().strip('"').strip("'")
    if not key.startswith("lynk_sk_"):
        sys.exit("LYNK_API_KEY belum diisi. Tambahkan ke file .env (lihat .env.example).")
    return key


def get(path, key, params=None):
    url = BASE + path + ("?" + urllib.parse.urlencode(params) if params else "")
    req = urllib.request.Request(url, headers={"Authorization": f"Bearer {key}", "Accept": "application/json", "User-Agent": "pusatku-sync/1.0"})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                return json.loads(r.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            body = {}
            try:
                body = json.loads(e.read().decode("utf-8"))
            except ValueError:
                pass
            code = body.get("code", "")
            if e.code == 429 and attempt < 3:
                wait = int(e.headers.get("Retry-After") or 10)
                print(f"  dibatasi Lynk.id, menunggu {wait} detik…", flush=True)
                time.sleep(wait)
                continue
            if e.code in (500, 503) and attempt < 3:
                time.sleep(3 * (attempt + 1))
                continue
            # Pesan tanpa kunci: hanya status, code, dan request_id dari Lynk.id
            raise SystemExit(f"Lynk.id menolak {path}: HTTP {e.code} {code} {body.get('message', '')} (request_id {body.get('request_id', '-')})")
    raise SystemExit(f"Lynk.id tidak menjawab {path} setelah beberapa percobaan.")


def label_for(t):
    return TYPE_LABEL.get(t) or t.replace("_", " ").capitalize()


def main():
    key = api_key()
    blocks, cursor = [], None
    while True:
        params = {"limit": 100}
        if cursor:
            params["cursor"] = cursor
        page = get("/v1/blocks", key, params)["data"]
        blocks += page.get("items") or []
        cursor = page.get("next_cursor")
        if not cursor:
            break
    blocks = [b for b in blocks if b.get("type") not in SKIP_TYPES]
    print(f"{len(blocks)} produk ditemukan. Mengambil deskripsi…", flush=True)

    items = []
    for i, b in enumerate(blocks):
        detail = {}
        try:
            detail = get(f"/v1/blocks/{urllib.parse.quote(b['block_id'])}", key)["data"] or {}
        except SystemExit as e:
            print(f"  lewati deskripsi {b['block_id']}: {e}", flush=True)
        if i < len(blocks) - 1:
            time.sleep(DETAIL_DELAY)
        url = b.get("checkout_url") or ""
        m = re.match(r"https?://(?:www\.)?lynk\.id/([^/?#]+)/", url)
        desc = (detail.get("description_text") or "").strip()
        price = b.get("price")
        if b.get("price_type") == "pay_as_you_wish":
            price = None
        items.append({
            "id": "lynk-" + re.sub(r"[^A-Za-z0-9_-]", "", b["block_id"]),
            "block_id": b["block_id"],
            "type": "affiliate",
            "sub": b.get("type") or "lainnya",
            "title": b.get("name") or "(tanpa nama)",
            "summary": (desc.split("\n")[0][:140] if desc else ""),
            "description": desc,
            "price": price,
            "priceWas": b.get("original_price") if (b.get("original_price") or 0) > (b.get("price") or 0) else None,
            "priceFrom": b.get("min_price") if b.get("price_type") == "pay_as_you_wish" else None,
            "image": b.get("image_url") or "",
            "url": url + ("&" if "?" in url else "?") + UTM if url else "",
            "platform": "Lynk.id",
            "owner": m.group(1) if m else "",
            "source": "lynk",
        })

    found = []
    for it in items:
        if it["sub"] not in found:
            found.append(it["sub"])
    data = {
        "synced_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "store": items[0]["owner"] if items else "",
        "subs": [{"id": t, "label": label_for(t)} for t in found],
        "items": items,
    }
    OUT.parent.mkdir(exist_ok=True)
    tmp = OUT.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    tmp.replace(OUT)
    print(f"Selesai: {len(items)} produk, {len(found)} subkategori → {OUT.relative_to(ROOT)}", flush=True)


if __name__ == "__main__":
    main()
