#!/usr/bin/env python3
"""
Pratinjau lokal pusatku.com untuk dua peran sekaligus (alat pengembangan, BUKAN backend asli).

    python3 dev/preview.py

  http://localhost:5173  → pembeli (user biasa)
  http://localhost:5175  → owner pusatku.com         → panel: /admin.html

Setiap port adalah "orang" yang berbeda: sesi masuknya terpisah, dan masuk otomatis sesuai perannya.
Pesanan dan data panel dibagi lewat /__preview dan disimpan di dev/preview-data.json,
supaya pesanan, chat, dan rekber pembeli di 5173 muncul di panel owner 5175.
Pengiriman otomatis produk sendiri: saat pesanan berubah menjadi "Diproses" (sudah dibayar) dan semua produknya punya
link di data/produk-saya/akses.json (pesanan lama paket 750+, diabaikan git), server langsung menandainya selesai.
Link hanya diberikan lewat GET /__akses?order=<no> untuk pesanan yang sudah dibayar; tidak pernah ada di file situs.
Pembayaran Tripay (dev/tripay.py, kunci di .env): GET /__bayar/channel, POST /__bayar {order, method},
POST /__bayar/cek {order}, POST /__tripay/callback (dari Tripay; perlu alamat publik, jadi di localhost status dicek manual).
Topup (dev/topup_order.py): GET /__topup/harga?card=<id>, POST /__topup/cek {order}, POST /__digiflazz/webhook.
Sosial Media (dev/smm.py, v1pedia): POST /__smm/pesan, POST /__smm/cek {order}, POST /__smm/refill {order}.
Setelah lunas, server membeli ke Digiflazz di latar (seller cadangan bila gagal); hasil (status, SN/token) di pesanan.
Hanya mendengarkan di 127.0.0.1. Hapus dev/preview-data.json untuk mulai dari kosong.
"""
import json
import posixpath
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
import smm  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
DATA_FILE = Path(__file__).with_name("preview-data.json")
PORTS = {5173: "user", 5175: "owner"}
# Data yang dibagi antar peran. Keranjang tidak dibagi: milik pembeli di port-nya sendiri.
SHARED_KEYS = {"pusatku-orders", "pusatku-panel-admin", "pusatku-rekber", "pusatku-partners", "pusatku-chats"}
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
    """Harga dihitung server, bukan dari browser. Topup: daftar harga Digiflazz + margin (dev/topup_order.py).
    shortcut: Produk Digital belum punya katalog harga di server (None = belum bisa dibayar lewat Tripay), tambah saat server asli."""
    if isinstance(item.get("topup"), dict):
        q = topup_order.quote(item.get("id"), item["topup"].get("pid"))
        return q["price"] if q else None
    if isinstance(item.get("smm"), dict):
        m = item["smm"]
        try:
            return smm.quote(item.get("id"), m.get("sid"), m.get("quantity"), m.get("comments"))["price"]
        except (smm.SmmError, ValueError, TypeError):
            return None
    return None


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
        if prev and (is_topup(prev) or is_smm(prev)) and prev.get("status") != "unpaid":
            for k in ("digiflazz", "smm_result", "status", "history"):
                if prev.get(k) != o.get(k):
                    o[k] = prev.get(k)
                    fixed = True
        elif isinstance(o, dict) and not prev and (o.get("digiflazz") or o.get("smm_result")):
            o.pop("digiflazz", None)
            o.pop("smm_result", None)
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


def is_smm(o):
    return any(isinstance(i.get("smm"), dict) for i in o.get("items") or [])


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
        if o.get("status") == "process" and is_smm(o) and not o.get("smm_result"):
            item = next(i for i in o["items"] if isinstance(i.get("smm"), dict))
            o["smm_result"] = {"status": "Mengirim", "at": int(time.time() * 1000)}
            threading.Thread(target=run_smm, args=(o["id"], item), daemon=True).start()
            changed = True
    return changed


def run_smm(order_id, item):
    """Di latar: kirim pesanan ke v1pedia. Gagal kirim (mis. saldo kurang) → Error, bisa dicoba ulang lewat cek."""
    m = item["smm"]
    try:
        q = smm.quote(item.get("id"), m.get("sid"), m.get("quantity"), m.get("comments"))
        d = smm.order(m["sid"], m["link"], q["quantity"], q["service"]["t"], m.get("comments", ""), m.get("username", ""))
        res = {"status": "Pending", "order": d["order"], "at": int(time.time() * 1000)}
    except smm.SmmError as err:
        res = {"status": "Error", "message": str(err), "at": int(time.time() * 1000)}
    with lock:
        o = next((x for x in store.get("pusatku-orders") or [] if x.get("id") == order_id), None)
        if o:
            o["smm_result"] = res
            DATA_FILE.write_text(json.dumps(store, ensure_ascii=False), encoding="utf-8")


def _smm_status(o, d):
    """Status v1pedia → pesanan: Completed/Partial → selesai, Canceled → gagal (dana dikembalikan admin)."""
    res = o.setdefault("smm_result", {})
    st = str(d.get("status") or res.get("status"))
    res.update({"status": st, "start_count": d.get("start_count"), "remains": d.get("remains"), "checked": int(time.time() * 1000)})
    now = int(time.time() * 1000)
    if st in ("Completed", "Partial") and o.get("status") == "process":
        o["status"] = "done"
        o.setdefault("history", []).append({"status": "done", "at": now})
    elif st == "Canceled" and o.get("status") == "process":
        o["status"] = "fail"
        o.setdefault("history", []).append({"status": "fail", "at": now})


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
        if self.path.split("?")[0] == "/__saldo":
            # Saldo pemasok untuk panel owner saja; kunci tetap di server
            if self.role != "owner":
                return self._json({"error": "forbidden"}, 403)
            try:
                return self._json({"v1pedia": float(smm.call("balance").get("balance", 0))})
            except smm.SmmError as err:
                return self._json({"v1pedia": None, "error": str(err)})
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

    # ---------- Sosial Media (v1pedia) ----------
    def _smm_pesan(self):
        """Periksa pesanan sebelum dibuat: layanan ada, jumlah dalam batas, harga dari server, target terisi."""
        try:
            body = json.loads(self._body() or b"{}")
        except ValueError:
            return self._json({"error": "invalid json"}, 400)
        link = str(body.get("link") or "").strip()
        if not link or len(link) > 500 or any(c in link for c in "\r\n"):
            return self._json({"error": "Isi link atau username target dengan benar."}, 400)
        try:
            q = smm.quote(str(body.get("card") or ""), body.get("sid"), body.get("quantity"), body.get("comments"))
        except (smm.SmmError, ValueError, TypeError) as err:
            return self._json({"error": str(err) or "Layanan tidak valid."}, 400)
        s = q["service"]
        if s["t"] == "Comment Likes" and not str(body.get("username") or "").strip():
            return self._json({"error": "Isi username pemilik komentar."}, 400)
        return self._json({"price": q["price"], "quantity": q["quantity"], "label": s["l"], "type": s["t"], "refill": s["r"]})

    def _smm_cek(self):
        try:
            body = json.loads(self._body() or b"{}")
        except ValueError:
            return self._json({"error": "invalid json"}, 400)
        with lock:
            o = self._find_order(str(body.get("order") or ""))
            if not o or not is_smm(o):
                return self._json({"error": "Pesanan tidak ditemukan."}, 404)
            res = dict(o.get("smm_result") or {})
        fresh = time.time() * 1000 - (res.get("checked") or 0) > 20_000
        if res.get("status") == "Error" and fresh:  # gagal kirim (mis. saldo kurang): coba lagi
            item = next(i for i in o["items"] if isinstance(i.get("smm"), dict))
            run_smm(o["id"], item)
        elif res.get("order") and fresh and o.get("status") == "process":
            try:
                d = smm.status(res["order"])
                with lock:
                    _smm_status(o, d)
            except smm.SmmError:
                pass
        with lock:
            self._save()
            return self._json({"order": self._find_order(o["id"])})

    def _smm_refill(self):
        try:
            body = json.loads(self._body() or b"{}")
        except ValueError:
            return self._json({"error": "invalid json"}, 400)
        with lock:
            o = self._find_order(str(body.get("order") or ""))
        res = (o or {}).get("smm_result") or {}
        if not o or o.get("status") != "done" or not res.get("order"):
            return self._json({"error": "Refill hanya untuk pesanan yang sudah selesai."}, 400)
        try:
            d = smm.refill(res["order"])
        except smm.SmmError as err:
            return self._json({"error": str(err)}, 400)
        with lock:
            o["smm_result"]["refill"] = d.get("refill")
            o["smm_result"]["refill_at"] = int(time.time() * 1000)
            self._save()
            return self._json({"order": o})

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

    def do_POST(self):
        path = self.path.split("?")[0]
        if path == "/__bayar":
            return self._bayar()
        if path == "/__bayar/cek":
            return self._cek()
        if path == "/__tripay/callback":
            return self._callback()
        if path == "/__smm/pesan":
            return self._smm_pesan()
        if path == "/__smm/cek":
            return self._smm_cek()
        if path == "/__smm/refill":
            return self._smm_refill()
        if path == "/__topup/pesan":
            return self._topup_pesan()
        if path == "/__topup/cek":
            return self._topup_cek()
        if path == "/__digiflazz/webhook":
            return self._digiflazz_webhook()
        return self._json({"error": "not found"}, 404)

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
        if self.path.startswith(("/__preview", "/__akses", "/__bayar", "/__topup", "/__smm")):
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
