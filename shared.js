/*
 * Data bersama beranda dan panel owner (versi desain, tanpa backend).
 * Marketplace produk digital: tidak ada pengiriman barang, file/akses diserahkan lewat akun.
 * Keranjang dan pesanan disimpan di localStorage perangkat ini supaya alurnya bisa dicoba
 * dari pembeli sampai owner. Sesi masuk disimpan di sessionStorage (hilang saat tab ditutup).
 * Nanti semua ini diganti data dari server (mis. Supabase) dan sesi login Google sungguhan.
 */
window.PK = (() => {
  const KEY = { cart: "pusatku-cart", orders: "pusatku-orders", session: "pusatku-session", panel: "pusatku-panel", ads: "pusatku-ads", rekber: "pusatku-rekber", partners: "pusatku-partners", reports: "pusatku-reports", chats: "pusatku-chats" };
  const read = (store, k, d) => { try { return JSON.parse(store.getItem(k)) ?? d; } catch { return d; } };
  const write = (store, k, v) => {
    try { store.setItem(k, JSON.stringify(v)); } catch { /* penyimpanan penuh/diblokir: data hanya hilang */ }
    if (store === localStorage) push(k, v);
  };

  /* ---------- Pratinjau lokal 2 peran (dev/preview.py) ----------
     Hanya di localhost dan hanya bila server pratinjau berjalan (python3 dev/preview.py).
     Tiap port = satu peran yang masuk otomatis. Pesanan & data panel dibagi lewat /__preview. */
  const SHARED = ["pusatku-orders", "pusatku-panel-admin", "pusatku-ads", "pusatku-rekber", "pusatku-partners", "pusatku-reports", "pusatku-chats"];
  const preview = (() => {
    if (!/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return null;
    try {
      const x = new XMLHttpRequest();
      x.open("GET", "/__preview", false); // sinkron: data harus siap sebelum app.js/panel.js berjalan
      x.send();
      return x.status === 200 ? JSON.parse(x.responseText) : null;
    } catch { return null; }
  })();
  // Salin data bersama dari server ke localStorage port ini. true = ada yang berubah
  function apply(data) {
    let changed = false;
    for (const k of SHARED) {
      const nv = data?.[k] == null ? null : JSON.stringify(data[k]);
      if (localStorage.getItem(k) === nv) continue;
      changed = true;
      if (nv == null) localStorage.removeItem(k); else localStorage.setItem(k, nv);
    }
    return changed;
  }
  function push(k, v) {
    if (!preview || !SHARED.includes(k)) return;
    fetch("/__preview", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: k, value: v ?? null }), keepalive: true })
      .then((r) => r.json())
      .then((j) => {
        // Server ikut mengubah data (mis. pesanan lunas langsung "Siap diunduh"): pakai versi server
        if (j && "value" in j) { localStorage.setItem(k, JSON.stringify(j.value)); window.dispatchEvent(new Event("pk:sync")); }
      })
      .catch(() => {});
  }
  if (preview) {
    apply(preview.data);
    // Kembali ke jendela ini: ambil data terbaru dari peran lain, lalu beri tahu halaman (event "pk:sync")
    const pull = () => fetch("/__preview", { cache: "no-store" }).then((r) => r.json())
      .then((p) => { if (apply(p.data)) window.dispatchEvent(new Event("pk:sync")); }).catch(() => {});
    window.addEventListener("focus", pull);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) pull(); });
  }

  const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const rupiah = (n) => "Rp" + Number(n || 0).toLocaleString("id-ID");
  const dateID = (t, time = false) => new Intl.DateTimeFormat("id-ID", time
    ? { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }
    : { day: "numeric", month: "short", year: "numeric" }).format(new Date(t));

  // Status pesanan (rekening bersama): dana ditahan pusatku.com sampai pembeli menerima pesanan
  const STATUS = {
    unpaid:  { label: "Belum dibayar", step: 0 },
    process: { label: "Diproses",      step: 1 },
    ship:    { label: "Siap diunduh",  step: 2 }, // file/akses sudah diserahkan penjual
    done:    { label: "Selesai",       step: 3 },
    cancel:  { label: "Dibatalkan",    step: -1 },
    fail:    { label: "Gagal",         step: -1 }, // topup gagal di semua seller: dana dikembalikan admin
  };
  const PAY = {
    va:     "Transfer bank (virtual account)",
    qris:   "QRIS",
    wallet: "Dompet digital (e-wallet)",
  };
  const sellerKey = (it) => it.store || "own";
  const orderTotal = (o) => o.items.reduce((s, i) => s + i.price * i.qty, 0);
  const isEscrowHeld = (o) => o.status === "process" || o.status === "ship";

  const session = {
    get: () => read(sessionStorage, KEY.session, null),
    set(s) {
      // Di pratinjau 3 peran, "Keluar" diingat supaya tidak langsung masuk otomatis lagi
      if (s) { write(sessionStorage, KEY.session, s); sessionStorage.removeItem(KEY.session + "-out"); }
      else { sessionStorage.removeItem(KEY.session); sessionStorage.setItem(KEY.session + "-out", "1"); }
    },
  };
  const cart = {
    get: () => read(localStorage, KEY.cart, []),
    set: (c) => write(localStorage, KEY.cart, c),
    count: () => cart.get().reduce((s, l) => s + l.qty, 0),
    // Produk digital: satu lisensi per produk, jadi jumlah selalu 1. true = baru ditambahkan
    add(id) {
      const c = cart.get();
      if (c.some((l) => l.id === id)) return false;
      c.push({ id, qty: 1 });
      cart.set(c);
      return true;
    },
  };
  const orders = {
    get: () => read(localStorage, KEY.orders, []),
    set: (o) => write(localStorage, KEY.orders, o),
    update(id, fn) {
      const all = orders.get();
      const o = all.find((x) => x.id === id);
      if (o) { fn(o); orders.set(all); }
      return o;
    },
    setStatus(id, status, extra = {}) {
      return orders.update(id, (o) => { Object.assign(o, extra); o.status = status; o.history.push({ status, at: Date.now() }); });
    },
  };
  // Percakapan dengan admin: satu per produk (id produk) plus satu umum ("umum").
  // [{ id, title, image, updated, msgs: [{ from: "me" | "admin", text, at }] }]
  const chats = {
    get: () => read(localStorage, KEY.chats, []),
    set: (c) => write(localStorage, KEY.chats, c),
  };
  // Nomor pesanan contoh: PK + tanggal + 4 karakter acak. Nomor asli nanti dibuat server.
  const newOrderId = () => "PK" + new Date().toISOString().slice(2, 10).replace(/-/g, "") + Math.random().toString(36).slice(2, 6).toUpperCase();
  const panel = {
    get: (who) => read(localStorage, KEY.panel + "-" + who, null),
    set: (who, v) => write(localStorage, KEY.panel + "-" + who, v),
  };
  // Iklan Marketplace dari pengguna (berbayar per hari):
  // unpaid (menunggu pembayaran biaya iklan) → review (ditinjau owner) → live (tayang sampai expires) → expired. Atau rejected.
  const ADS_STATUS = { unpaid: "Menunggu pembayaran", review: "Menunggu tinjauan", live: "Tayang", expired: "Masa tayang habis", rejected: "Ditolak" };
  const DAY = 86400000;
  const adStatus = (a) => (a.status === "live" && a.expires && a.expires < Date.now() ? "expired" : a.status);
  // Rekening Bersama (layanan pihak ketiga). step = langkah terakhir yang selesai di garis waktu
  const REKBER_STATUS = {
    invite:    { label: "Menunggu persetujuan", step: 0 },
    unpaid:    { label: "Menunggu pembayaran",  step: 1 },
    held:      { label: "Dana ditahan",         step: 2 },
    delivered: { label: "Sudah diserahkan",     step: 3 },
    done:      { label: "Selesai",              step: 4 },
    dispute:   { label: "Dalam komplain",       step: 3 },
    refund:    { label: "Dana dikembalikan",    step: -1 },
    cancel:    { label: "Dibatalkan",           step: -1 },
  };
  const listStore = (key) => {
    const api = {
      get: () => read(localStorage, key, []),
      set: (v) => write(localStorage, key, v),
      update(id, fn) { const all = api.get(); const x = all.find((y) => y.id === id); if (x) { fn(x); api.set(all); } return x; },
    };
    return api;
  };
  const ads = listStore(KEY.ads);
  // Pengajuan kerjasama dari kreator yang ingin produknya tampil di pusatku.com (ditinjau owner)
  const PARTNER_STATUS = { new: "Menunggu tinjauan", accepted: "Diterima", rejected: "Ditolak" };
  const partners = listStore(KEY.partners);
  // Laporan produk affiliate dari pengunjung (tautan mati, tidak sesuai, dugaan penipuan, dll.), ditinjau owner
  const REPORT_REASON = {
    link: "Tautan tidak bisa dibuka",
    mismatch: "Harga atau isi berbeda dari halaman penjual",
    scam: "Dugaan penipuan",
    content: "Konten tidak pantas",
    other: "Lainnya",
  };
  const REPORT_STATUS = { new: "Baru", done: "Selesai" };
  const reports = listStore(KEY.reports);
  const rekber = listStore(KEY.rekber);
  rekber.setStatus = (id, status) => rekber.update(id, (x) => { x.status = status; x.history.push({ status, at: Date.now() }); });
  const newId = (prefix) => prefix + new Date().toISOString().slice(2, 10).replace(/-/g, "") + Math.random().toString(36).slice(2, 6).toUpperCase();
  const resetDemo = () => {
    for (const k of [KEY.cart, KEY.orders, KEY.panel + "-admin", KEY.ads, KEY.rekber, KEY.partners, KEY.reports]) { localStorage.removeItem(k); push(k, null); }
  };
  /* Anti duplikat: dua produk dianggap sama bila judulnya sama (tanpa beda huruf besar/tanda baca),
     atau halaman produknya sama (alamat tanpa parameter utm_*). Untuk tautan Private Affiliate yang menuju
     halaman toko, halaman produk aslinya (sourceUrl) yang dipakai. */
  const normTitle = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  const normUrl = (u) => {
    try {
      const x = new URL(u);
      [...x.searchParams.keys()].filter((k) => /^utm_/i.test(k)).forEach((k) => x.searchParams.delete(k));
      return (x.hostname.replace(/^www\./, "") + x.pathname.replace(/\/+$/, "") + (x.search || "")).toLowerCase();
    } catch { return String(u || "").trim().toLowerCase(); }
  };
  const dupKeys = (p) => [normTitle(p.title) && "t:" + normTitle(p.title), (p.sourceUrl || p.url) && "u:" + normUrl(p.sourceUrl || p.url)].filter(Boolean);
  const findDuplicate = (p, list) => {
    const keys = new Set(dupKeys(p));
    return list.find((q) => q !== p && q.id !== p.id && dupKeys(q).some((k) => keys.has(k)));
  };
  /* Seri: judul berisi "Part 2", "Bagian 3", "Vol. 1", "Episode 4", "Modul 2", "Chapter", "Bab", "Jilid", "Level", "Seri".
     "Batch" sengaja tidak dihitung: itu angkatan kelas, bukan bagian yang saling melengkapi. */
  const SERIES_RE = /^(.*?)[\s\-–—:|(\[]*\b(part|bagian|vol(?:ume)?|episode|eps|modul|chapter|bab|jilid|level|seri)\.?\s*(\d{1,3})\b/i;
  const seriesOf = (title) => {
    const m = String(title || "").match(SERIES_RE);
    if (!m || normTitle(m[1]).length < 3) return null;
    return { key: normTitle(m[1]), base: m[1].trim().replace(/[\s\-–—:|(\[]+$/, ""), word: m[2], n: Number(m[3]) };
  };
  const seriesParts = (item, list) => {
    const s = seriesOf(item.title);
    if (!s) return null;
    const parts = list.filter((x) => x.type === item.type && seriesOf(x.title)?.key === s.key)
      .map((x) => ({ item: x, n: seriesOf(x.title).n })).sort((a, b) => a.n - b.n);
    const have = new Set(parts.map((x) => x.n));
    const max = Math.max(...have);
    const missing = Array.from({ length: max }, (_, i) => i + 1).filter((n) => !have.has(n));
    return { ...s, parts, missing };
  };

  const initial = (name) => (String(name).replace(/[^A-Za-z0-9]/g, "")[0] || "?").toUpperCase();

  /* Pratinjau 2 peran: masuk otomatis sesuai port, dan label peran di banner draf */
  const ROLE_LABEL = { user: "Pembeli", owner: "Owner" };
  const ROLE_NAME = { user: "[Nama pembeli]", owner: "[Nama owner]" };
  if (preview?.role && !session.get() && !sessionStorage.getItem(KEY.session + "-out")) {
    session.set({ name: ROLE_NAME[preview.role], since: dateID(Date.now()), role: preview.role, demo: true, twoFactor: preview.role === "owner" });
  }
  if (preview) {
    document.addEventListener("DOMContentLoaded", () => {
      const bar = document.querySelector("#draft .wrap");
      if (!bar) return;
      const links = Object.entries(preview.ports).map(([port, role]) => {
        const path = { owner: "/admin.html" }[role] || "/";
        return role === preview.role ? `<strong>${ROLE_LABEL[role]}</strong>` : `<a href="http://localhost:${port}${path}">${ROLE_LABEL[role]}</a>`;
      }).join(" · ");
      bar.insertAdjacentHTML("beforeend", ` <span class="draft__role">Pratinjau lokal sebagai ${ROLE_LABEL[preview.role]}. Peran lain: ${links}</span>`);
    });
  }

  return { preview, normTitle, normUrl, findDuplicate, seriesOf, seriesParts, REPORT_REASON, REPORT_STATUS, reports, PARTNER_STATUS, partners, ADS_STATUS, adStatus, DAY, REKBER_STATUS, ads, rekber, newId, esc, rupiah, dateID, STATUS, PAY, sellerKey, orderTotal, isEscrowHeld, session, cart, orders, chats, newOrderId, panel, resetDemo, initial };
})();
