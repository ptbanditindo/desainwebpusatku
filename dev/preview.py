#!/usr/bin/env python3
"""
Pratinjau lokal pusatku.com untuk dua peran sekaligus (alat pengembangan, BUKAN backend asli).

    python3 dev/preview.py

  http://localhost:5173  → pembeli (user biasa)
  http://localhost:5175  → owner pusatku.com         → panel: /admin.html

Setiap port adalah "orang" yang berbeda: sesi masuknya terpisah, dan masuk otomatis sesuai perannya.
Pesanan dan data panel dibagi lewat /__preview dan disimpan di dev/preview-data.json,
supaya pesanan, iklan, dan rekber pembeli di 5173 muncul di panel owner 5175.
Owner juga bisa menekan "Sinkronkan sekarang" (POST /__lynk/sync) untuk menjalankan dev/lynk_sync.py di server ini;
kunci Lynk.id tetap di .env dan tidak pernah dikirim ke browser.
Pengiriman otomatis produk sendiri: saat pesanan berubah menjadi "Diproses" (sudah dibayar) dan semua produknya punya
link di data/produk-saya/akses.json (dibuat dev/produk_akses.py, diabaikan git), server langsung menandainya "Siap diunduh".
Link hanya diberikan lewat GET /__akses?order=<no> untuk pesanan yang sudah dibayar; tidak pernah ada di file situs.
Pembayaran Tripay (dev/tripay.py, kunci di .env): GET /__bayar/channel, POST /__bayar {order, method},
POST /__bayar/cek {order}, POST /__tripay/callback (dari Tripay; perlu alamat publik, jadi di localhost status dicek manual).
Topup (dev/topup_order.py): GET /__topup/harga?card=<id>, POST /__topup/cek {order}, POST /__digiflazz/webhook.
Setelah lunas, server membeli ke Digiflazz di latar (seller cadangan bila gagal); hasil (status, SN/token) di pesanan.
Hanya mendengarkan di 127.0.0.1. Hapus dev/preview-data.json untuk mulai dari kosong.
"""
import json
import posixpath
import subprocess
import sys
import threading
import time
from urllib.parse import parse_qs, unquote, urlparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import tripay  # noqa: E402
import digiflazz  # noqa: E402
import topup_order  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
DATA_FILE = Path(__file__).with_name("preview-data.json")
PORTS = {5173: "user", 5175: "owner"}
# Data yang dibagi antar peran. Keranjang tidak dibagi: milik pembeli di port-nya sendiri.
SHARED_KEYS = {"pusatku-orders", "pusatku-panel-admin", "pusatku-ads", "pusatku-rekber", "pusatku-partners", "pusatku-reports", "pusatku-chats"}
MAX_BODY = 2_000_000
AKSES_FILE = ROOT / "data" / "produk-saya" / "akses.json"
PAID = {"process", "ship", "done"}
SECRET_PATHS = ("/data/produk-saya", "/.env", "/dev/preview-data.json", "/.git")  # tidak disajikan sebagai file statis
_akses = {"mtime": None, "data": {}}
_channel_cache = {"at": 0.0, "data": []}


def akses():
    """Link akses produk sendiri {id produk: [link]}; dibaca ulang bila file berubah. Kosong bila belum dibuat."""
    try:
        mtime = AKSES_FILE.stat().st_mtime
    except OSError:
        return {}
    if mtime != _akses["mtime"]:
        try:
            _akses["data"] = json.loads(AKSES_FILE.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            _akses["data"] = {}
        _akses["mtime"] = mtime
    return _akses["data"]


def server_price(item):
    """Harga dihitung server dari katalog, bukan dari browser. Produk sendiri: data/produk-saya.json.
    Topup: dari daftar harga Digiflazz + margin (dev/topup_order.py)."""
    if isinstance(item.get("topup"), dict):
        q = topup_order.quote(item.get("id"), item["topup"].get("pid"))
        return q["price"] if q else None
    try:
        cat = json.loads((ROOT / "data" / "produk-saya.json").read_text(encoding="utf-8"))["items"]
    except (OSError, ValueError, KeyError):
        cat = []
    hit = next((x for x in cat if x.get("id") == item.get("id")), None)
    return int(hit["price"]) if hit and hit.get("price") else None


def mark_paid(o, paid_at=None):
    if o.get("status") == "unpaid":
        o["status"] = "process"
        o.setdefault("history", []).append({"status": "process", "at": int((paid_at or time.time()) * 1000), "via": "tripay"})


def apply_tripay(o, data):
    """Perbarui pesanan dari data transaksi Tripay (detail atau callback)."""
    st = str(data.get("status") or "").upper()
    o.setdefault("tripay", {})["status"] = st
    if st == "PAID":
        mark_paid(o, data.get("paid_at") and float(data["paid_at"]))


def guard_paid(old, new):
    """Bila Tripay tersambung, status "sudah dibayar" hanya dari Tripay: browser tidak bisa menandai lunas sendiri,
    dan data pembayaran di server tidak bisa ditimpa browser. True = data browser dikoreksi."""
    if not isinstance(new, list):
        return False
    before = {o.get("id"): o for o in old or [] if isinstance(o, dict)}
    fixed = False
    for o in new:
        prev = before.get(o.get("id")) if isinstance(o, dict) else None
        # Hasil pembelian topup dan statusnya hanya diubah server
        if prev and is_topup(prev) and prev.get("status") != "unpaid":
            for k in ("digiflazz", "status", "history"):
                if prev.get(k) != o.get(k):
                    o[k] = prev.get(k)
                    fixed = True
        elif isinstance(o, dict) and not prev and o.get("digiflazz"):
            o.pop("digiflazz")
            fixed = True
    if not tripay.ready():
        return fixed
    for o in new:
        prev = before.get(o.get("id")) if isinstance(o, dict) else None
        if not prev:
            if isinstance(o, dict) and o.get("status") != "unpaid":
                o["status"], o["history"], fixed = "unpaid", [{"status": "unpaid", "at": int(time.time() * 1000)}], True
                o.pop("tripay", None), o.pop("tripay_refs", None)
            continue
        for k in ("tripay", "tripay_refs", "auto"):
            if prev.get(k) != o.get(k):
                o[k] = prev.get(k)
                fixed = True
        if prev.get("status") == "unpaid" and o.get("status") not in ("unpaid", "cancel"):
            o["status"], o["history"], fixed = "unpaid", prev.get("history", []), True
    return fixed


def is_topup(o):
    return any(isinstance(i.get("topup"), dict) for i in o.get("items") or [])


def after_paid(orders):
    """Dijalankan setiap data pesanan berubah: kirim link produk sendiri, beli topup yang sudah lunas."""
    changed = auto_deliver(orders)
    for o in orders if isinstance(orders, list) else []:
        if o.get("status") == "process" and is_topup(o) and not o.get("digiflazz"):
            item = next(i for i in o["items"] if isinstance(i.get("topup"), dict))
            q = topup_order.quote(item.get("id"), item["topup"].get("pid"))
            o["digiflazz"] = {"status": "Mengirim", "ref": o["id"], "test": bool(q and q["test"]), "at": int(time.time() * 1000)}
            threading.Thread(target=run_topup, args=(o["id"], item, q), daemon=True).start()
            changed = True
    return changed


def _topup_result(o, d, sku=None):
    """Simpan jawaban Digiflazz di pesanan: Sukses → selesai, Gagal → gagal (dana dikembalikan admin), Pending → tunggu."""
    st = d.get("status") or "Gagal"
    res = o.setdefault("digiflazz", {})
    res.update({"status": st, "sn": d.get("sn") or res.get("sn") or "", "message": d.get("message") or "",
                "rc": d.get("rc"), "at": int(time.time() * 1000)})
    if d.get("ref_id_dipakai") or d.get("ref_id"):
        res["ref"] = d.get("ref_id_dipakai") or d.get("ref_id")
    if sku or d.get("sku_dipakai"):
        res["sku"] = sku or d.get("sku_dipakai")
    now = int(time.time() * 1000)
    if st == "Sukses" and o.get("status") == "process":
        o["status"] = "done"
        o.setdefault("history", []).append({"status": "done", "at": now})
    elif st == "Gagal" and o.get("status") == "process":
        o["status"] = "fail"
        o.setdefault("history", []).append({"status": "fail", "at": now})


def run_topup(order_id, item, q):
    """Di latar: beli ke Digiflazz (seller cadangan bila Gagal). Kunci dibaca dev/digiflazz.py dari .env."""
    if not q:
        d = {"status": "Gagal", "message": "Produk ini belum tersedia di Digiflazz."}
    else:
        try:
            d = digiflazz.beli(q["skus"], topup_order.customer_no(item["topup"].get("target")), order_id, testing=q["test"])
        except SystemExit as err:  # dev/digiflazz.py memakai SystemExit untuk pesan tanpa kunci
            d = {"status": "Error", "message": str(err)}
        except Exception as err:  # noqa: BLE001 - jaringan/JSON: pesanan tetap Diproses, bisa dicek ulang
            d = {"status": "Error", "message": f"Gagal menghubungi Digiflazz: {err.__class__.__name__}"}
    with lock:
        o = next((x for x in store.get("pusatku-orders") or [] if x.get("id") == order_id), None)
        if o:
            if d.get("status") == "Error":
                o.setdefault("digiflazz", {}).update({"status": "Error", "message": d["message"], "at": int(time.time() * 1000)})
            else:
                _topup_result(o, d)
            DATA_FILE.write_text(json.dumps(store, ensure_ascii=False), encoding="utf-8")


def auto_deliver(orders):
    """Pesanan yang sudah dibayar dan seluruh produknya punya link akses → link dikirim, pesanan langsung Selesai.
    Produk digital milik pusatku.com: tidak perlu menunggu pembeli menekan "Pesanan diterima".
    Di server asli ini dijalankan oleh webhook penyedia pembayaran. True = ada pesanan yang diubah."""
    links, changed = akses(), False
    for o in orders if isinstance(orders, list) else []:
        items = o.get("items") or []
        ready = o.get("status") == "process" and items and all(i.get("id") in links for i in items)
        if ready or (o.get("status") == "ship" and o.get("auto")):  # pesanan lama yang masih menunggu konfirmasi
            o["status"], o["auto"] = "done", True
            o.setdefault("history", []).append({"status": "done", "at": int(time.time() * 1000), "auto": True})
            changed = True
    return changed

lock = threading.Lock()
sync_lock = threading.Lock()
try:
    store = json.loads(DATA_FILE.read_text(encoding="utf-8"))
    if not isinstance(store, dict):
        store = {}
except (OSError, ValueError):
    store = {}


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, role, **kwargs):
        self.role = role
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def end_headers(self):
        # Selalu ambil file terbaru selama pengembangan (tidak perlu menaikkan ?v=)
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def _json(self, obj, status=200):
        body = json.dumps(obj).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path.split("?")[0] == "/__preview":
            with lock:
                return self._json({"role": self.role, "ports": {str(p): r for p, r in PORTS.items()}, "data": store})
        if self.path.split("?")[0] == "/__akses":
            return self._akses()
        if self.path.split("?")[0] == "/__bayar/channel":
            return self._channels()
        if self.path.split("?")[0] == "/__topup/harga":
            cid = (parse_qs(urlparse(self.path).query).get("card") or [""])[0]
            return self._json({"mode": topup_order.mode(), "prices": topup_order.prices(cid)})
        # File rahasia (link akses, daftar paket) tidak pernah disajikan sebagai file statis
        clean = "/" + posixpath.normpath(unquote(urlparse(self.path).path)).lstrip("/").lower()
        if any(clean == d or clean.startswith(d + "/") for d in SECRET_PATHS):
            return self._json({"error": "not found"}, 404)
        return super().do_GET()

    def _akses(self):
        """Link akses untuk satu pesanan, hanya bila sudah dibayar. Server asli juga harus memeriksa pemilik pesanan."""
        oid = (parse_qs(urlparse(self.path).query).get("order") or [""])[0]
        with lock:
            o = next((x for x in store.get("pusatku-orders") or [] if x.get("id") == oid), None)
        if not o:
            return self._json({"error": "Pesanan tidak ditemukan."}, 404)
        if o.get("status") not in PAID:
            return self._json({"error": "Link akses muncul setelah pembayaran berhasil."}, 403)
        links = akses()
        return self._json({"items": [{"id": i.get("id"), "title": i.get("title"), "links": links.get(i.get("id"), [])}
                                     for i in o.get("items") or []]})

    # ---------- Pembayaran Tripay ----------
    def _body(self, limit=100_000):
        length = int(self.headers.get("Content-Length") or 0)
        if length > limit:
            raise ValueError("too large")
        return self.rfile.read(length)

    def _channels(self):
        if not tripay.ready():
            return self._json({"error": "Pembayaran belum tersambung (kunci Tripay belum diisi).", "ready": False}, 503)
        now = time.time()
        if now - _channel_cache["at"] > 600:
            try:
                _channel_cache["data"] = [{k: c.get(k) for k in ("code", "name", "group", "icon_url", "fee_customer",
                                                                 "minimum_amount", "maximum_amount")} for c in tripay.channels()]
                _channel_cache["at"] = now
            except tripay.TripayError as err:
                return self._json({"error": str(err)}, 502)
        return self._json({"channels": _channel_cache["data"], "mode": tripay.env()["mode"]})

    def _find_order(self, oid):
        return next((x for x in store.get("pusatku-orders") or [] if x.get("id") == oid), None)

    def _save(self):
        DATA_FILE.write_text(json.dumps(store, ensure_ascii=False), encoding="utf-8")

    def _bayar(self):
        try:
            body = json.loads(self._body() or b"{}")
        except ValueError:
            return self._json({"error": "invalid json"}, 400)
        with lock:
            o = self._find_order(str(body.get("order") or ""))
            if not o:
                return self._json({"error": "Pesanan tidak ditemukan."}, 404)
            if o.get("status") != "unpaid":
                return self._json({"error": "Pesanan ini sudah dibayar atau dibatalkan."}, 409)
            items = []
            for i in o.get("items") or []:
                price = server_price(i)
                if price is None:
                    return self._json({"error": f"{i.get('title')}: belum bisa dibayar lewat Tripay."}, 400)
                items.append({"sku": i["id"], "name": str(i.get("title") or i["id"])[:250], "price": price, "quantity": 1})
            # merchant_ref unik per percobaan: pembeli boleh ganti metode bila transaksi sebelumnya kedaluwarsa
            tries = len(o.get("tripay_refs") or []) + 1
            ref = f"{o['id']}-{tries}"
        host = self.headers.get("Host", "localhost")
        try:
            t = tripay.create(ref, str(body.get("method") or ""), items, {"name": o.get("buyer")},
                              return_url=f"http://{host}/?hal=pesanan&id={o['id']}")
        except tripay.TripayError as err:
            return self._json({"error": str(err)}, 502)
        with lock:
            o = self._find_order(o["id"])
            o.setdefault("tripay_refs", []).append(t.get("reference"))
            o["tripay"] = {k: t.get(k) for k in ("reference", "merchant_ref", "payment_method", "payment_name", "pay_code",
                                                 "pay_url", "checkout_url", "qr_url", "amount", "fee_customer",
                                                 "expired_time", "status", "instructions")}
            o["pay"] = "tripay"
            self._save()
            return self._json({"order": o})

    def _cek(self):
        try:
            body = json.loads(self._body() or b"{}")
        except ValueError:
            return self._json({"error": "invalid json"}, 400)
        with lock:
            o = self._find_order(str(body.get("order") or ""))
            ref = (o or {}).get("tripay", {}).get("reference")
        if not ref:
            return self._json({"error": "Belum ada pembayaran untuk pesanan ini."}, 404)
        try:
            t = tripay.detail(ref)
        except tripay.TripayError as err:
            return self._json({"error": str(err)}, 502)
        with lock:
            o = self._find_order(o["id"])
            apply_tripay(o, t)
            after_paid(store.get("pusatku-orders"))
            self._save()
            return self._json({"order": o})

    def _callback(self):
        """Dipanggil Tripay saat status pembayaran berubah. Tanda tangan dicek dari body mentah."""
        try:
            raw = self._body(1_000_000)
        except ValueError:
            return self._json({"success": False, "message": "too large"}, 413)
        if self.headers.get("X-Callback-Event") != "payment_status":
            return self._json({"success": False, "message": "event tidak dikenal"}, 400)
        if not tripay.verify_callback(raw, self.headers.get("X-Callback-Signature", "")):
            return self._json({"success": False, "message": "tanda tangan tidak cocok"}, 403)
        try:
            data = json.loads(raw)
        except ValueError:
            return self._json({"success": False, "message": "invalid json"}, 400)
        with lock:
            o = next((x for x in store.get("pusatku-orders") or []
                      if data.get("reference") in (x.get("tripay_refs") or [])), None)
            if not o:
                return self._json({"success": False, "message": "pesanan tidak ditemukan"}, 404)
            if o.get("tripay", {}).get("reference") == data.get("reference"):
                apply_tripay(o, data)
            elif str(data.get("status")).upper() == "PAID":
                mark_paid(o)  # dibayar lewat transaksi lama: tetap dianggap lunas
            after_paid(store.get("pusatku-orders"))
            self._save()
        return self._json({"success": True})

    # ---------- Topup (Digiflazz) ----------
    def _topup_pesan(self):
        """Periksa pesanan topup sebelum dibuat: produk tersedia, harga dari server, nomor tujuan wajar."""
        try:
            body = json.loads(self._body() or b"{}")
        except ValueError:
            return self._json({"error": "invalid json"}, 400)
        c, p = topup_order.product(str(body.get("card") or ""), str(body.get("pid") or ""))
        q = topup_order.quote(c and c["id"], p and p["i"]) if p else None
        if not q:
            return self._json({"error": "Produk ini belum tersedia."}, 400)
        target = {k: str(v)[:64] for k, v in (body.get("target") or {}).items() if k in ("no", "uid", "zone", "server")}
        err = None if q["test"] else topup_order.valid_target(c, target)
        if err:
            return self._json({"error": err}, 400)
        return self._json({"price": q["price"], "test": q["test"], "target": target,
                           "customer_no": topup_order.customer_no(target), "label": p.get("l"), "group": p.get("group")})

    def _topup_cek(self):
        """Cek ulang status pembelian topup (Pending/Error). Digiflazz: kirim ulang dengan ref_id yang sama, maks. 1x/menit."""
        try:
            body = json.loads(self._body() or b"{}")
        except ValueError:
            return self._json({"error": "invalid json"}, 400)
        with lock:
            o = self._find_order(str(body.get("order") or ""))
            if not o:
                return self._json({"error": "Pesanan tidak ditemukan."}, 404)
            res = dict(o.get("digiflazz") or {})
        recheck = res.get("status") in ("Pending", "Error") and time.time() * 1000 - (res.get("checked") or 0) > 60_000
        if recheck:
            with lock:
                o["digiflazz"]["checked"] = int(time.time() * 1000)
            item = next(i for i in o["items"] if isinstance(i.get("topup"), dict))
            if res.get("status") == "Error" or not res.get("sku"):
                with lock:
                    o["digiflazz"]["status"] = "Mengirim"
                q = topup_order.quote(item.get("id"), item["topup"].get("pid"))
                run_topup(o["id"], item, q)
            else:
                try:
                    d = digiflazz.topup(res["sku"], topup_order.customer_no(item["topup"].get("target")), res["ref"],
                                        testing=bool(res.get("test")))
                    with lock:
                        _topup_result(o, d or {})
                except (SystemExit, Exception):  # noqa: BLE001
                    pass
        with lock:
            self._save()
            return self._json({"order": self._find_order(o["id"])})

    def _digiflazz_webhook(self):
        """Webhook Digiflazz (status Pending berubah). Tanda tangan: X-Hub-Signature = sha1=HMAC-SHA1(body, secret)."""
        import hashlib
        import hmac
        try:
            raw = self._body(1_000_000)
        except ValueError:
            return self._json({"error": "too large"}, 413)
        secret = digiflazz.env("DIGIFLAZZ_WEBHOOK_SECRET")
        sig = self.headers.get("X-Hub-Signature", "")
        good = "sha1=" + hmac.new(secret.encode(), raw, hashlib.sha1).hexdigest() if secret else ""
        if not secret or not hmac.compare_digest(good, sig):
            return self._json({"error": "tanda tangan tidak cocok"}, 403)
        try:
            d = (json.loads(raw) or {}).get("data") or {}
        except ValueError:
            return self._json({"error": "invalid json"}, 400)
        with lock:
            o = next((x for x in store.get("pusatku-orders") or []
                      if (x.get("digiflazz") or {}).get("ref") == d.get("ref_id")), None)
            if o:
                _topup_result(o, d)
                self._save()
        return self._json({"ok": True})

    # Katalog Affiliate Products Lynk.id: halaman admin Lynk.id (milik owner, sudah login) mengirim data produk
    # ke sini supaya bisa dijadikan spreadsheet. Hanya menerima dari https://lynk.id; disimpan di data/lynk-katalog/
    # (diabaikan git: data produk kreator lain tidak masuk repo publik).
    def _katalog_cors(self):
        origin = self.headers.get("Origin", "")
        if origin == "https://lynk.id":
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type")
            self.send_header("Access-Control-Allow-Private-Network", "true")

    def do_OPTIONS(self):
        if self.path.split("?")[0] != "/__lynk/katalog":
            return self._json({"error": "not found"}, 404)
        self.send_response(204)
        self._katalog_cors()
        self.send_header("Content-Length", "0")
        self.end_headers()

    def _save_katalog(self):
        if self.headers.get("Origin") != "https://lynk.id":
            return self._json({"error": "origin"}, 403)
        length = int(self.headers.get("Content-Length") or 0)
        if length > 20_000_000:
            return self._json({"error": "too large"}, 413)
        try:
            body = json.loads(self.rfile.read(length) or b"{}")
        except ValueError:
            return self._json({"error": "invalid json"}, 400)
        name = "".join(c for c in str(body.get("name", "katalog")) if c.isalnum() or c in "-_")[:40] or "katalog"
        rows = body.get("rows") or []
        out = ROOT / "data" / "lynk-katalog"
        out.mkdir(parents=True, exist_ok=True)
        (out / f"{name}.json").write_text(json.dumps(rows, ensure_ascii=False), encoding="utf-8")
        body_out = json.dumps({"ok": True, "saved": len(rows), "file": f"data/lynk-katalog/{name}.json"}).encode("utf-8")
        self.send_response(200)
        self._katalog_cors()
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body_out)))
        self.end_headers()
        self.wfile.write(body_out)

    def do_POST(self):
        path = self.path.split("?")[0]
        if path == "/__lynk/katalog":
            return self._save_katalog()
        if path == "/__bayar":
            return self._bayar()
        if path == "/__bayar/cek":
            return self._cek()
        if path == "/__tripay/callback":
            return self._callback()
        if path == "/__topup/pesan":
            return self._topup_pesan()
        if path == "/__topup/cek":
            return self._topup_cek()
        if path == "/__digiflazz/webhook":
            return self._digiflazz_webhook()
        # Sinkron Lynk.id: hanya dari port owner. Menjalankan skrip di server; balasan tanpa kunci.
        if self.path.split("?")[0] != "/__lynk/sync":
            return self._json({"error": "not found"}, 404)
        if self.role != "owner":
            return self._json({"error": "Sinkron hanya dari panel owner (port 5175)."}, 403)
        if not sync_lock.acquire(blocking=False):
            return self._json({"error": "Sinkron sedang berjalan. Coba lagi sebentar."}, 409)
        try:
            r = subprocess.run([sys.executable, str(ROOT / "dev" / "lynk_sync.py")], cwd=ROOT,
                               capture_output=True, text=True, timeout=600)
        except subprocess.TimeoutExpired:
            return self._json({"error": "Sinkron terlalu lama (lebih dari 10 menit)."}, 504)
        finally:
            sync_lock.release()
        out = (r.stdout.strip().splitlines() or [""])[-1]
        err = (r.stderr.strip().splitlines() or [""])[-1]
        if r.returncode != 0:
            return self._json({"error": err or out or "Sinkron gagal."}, 502)
        return self._json({"ok": True, "message": out})

    def do_PUT(self):
        if self.path.split("?")[0] != "/__preview":
            return self._json({"error": "not found"}, 404)
        length = int(self.headers.get("Content-Length") or 0)
        if length > MAX_BODY:
            return self._json({"error": "too large"}, 413)
        try:
            body = json.loads(self.rfile.read(length) or b"{}")
        except ValueError:
            return self._json({"error": "invalid json"}, 400)
        key = body.get("key")
        if key not in SHARED_KEYS:
            return self._json({"error": "unknown key"}, 400)
        with lock:
            guarded = key == "pusatku-orders" and guard_paid(store.get(key), body.get("value"))
            if body.get("value") is None:
                store.pop(key, None)
            else:
                store[key] = body["value"]
            changed = key == "pusatku-orders" and (after_paid(store.get(key)) or guarded)
            DATA_FILE.write_text(json.dumps(store, ensure_ascii=False), encoding="utf-8")
        # Server mengubah data (pesanan terkirim otomatis): kirim balik supaya halaman langsung memperbarui
        return self._json({"ok": True, **({"value": store[key]} if changed else {})})

    def log_message(self, fmt, *args):
        if self.path.startswith(("/__preview", "/__akses", "/__bayar", "/__topup")):
            return  # sinkronisasi terlalu sering untuk dicatat
        super().log_message(fmt, *args)


def main():
    servers = []
    for port, role in PORTS.items():
        httpd = ThreadingHTTPServer(("127.0.0.1", port), partial(Handler, role=role))
        servers.append(httpd)
        threading.Thread(target=httpd.serve_forever, daemon=True).start()
        print(f"  {role:<8} http://localhost:{port}", flush=True)
    print("Pratinjau berjalan. Tekan Ctrl+C untuk berhenti.", flush=True)
    try:
        threading.Event().wait()
    except KeyboardInterrupt:
        pass
    finally:
        for s in servers:
            s.shutdown()


if __name__ == "__main__":
    main()
