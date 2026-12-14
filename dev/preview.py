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
Hanya mendengarkan di 127.0.0.1. Hapus dev/preview-data.json untuk mulai dari kosong.
"""
import json
import subprocess
import sys
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_FILE = Path(__file__).with_name("preview-data.json")
PORTS = {5173: "user", 5175: "owner"}
# Data yang dibagi antar peran. Keranjang tidak dibagi: milik pembeli di port-nya sendiri.
SHARED_KEYS = {"pusatku-orders", "pusatku-panel-admin", "pusatku-ads", "pusatku-rekber", "pusatku-partners", "pusatku-reports"}
MAX_BODY = 2_000_000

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
        return super().do_GET()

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
        if self.path.split("?")[0] == "/__lynk/katalog":
            return self._save_katalog()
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
            if body.get("value") is None:
                store.pop(key, None)
            else:
                store[key] = body["value"]
            DATA_FILE.write_text(json.dumps(store, ensure_ascii=False), encoding="utf-8")
        return self._json({"ok": True})

    def log_message(self, fmt, *args):
        if self.path.startswith("/__preview"):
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
