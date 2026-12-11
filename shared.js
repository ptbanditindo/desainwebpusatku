/*
 * Data bersama beranda, panel mitra, dan panel owner (versi desain, tanpa backend).
 * Keranjang dan pesanan disimpan di localStorage perangkat ini supaya alurnya bisa dicoba
 * dari pembeli sampai mitra/owner. Sesi masuk disimpan di sessionStorage (hilang saat tab ditutup).
 * Nanti semua ini diganti data dari server (mis. Supabase) dan sesi login Google sungguhan.
 */
window.PK = (() => {
  const KEY = { cart: "pusatku-cart", orders: "pusatku-orders", session: "pusatku-session", panel: "pusatku-panel" };
  const read = (store, k, d) => { try { return JSON.parse(store.getItem(k)) ?? d; } catch { return d; } };
  const write = (store, k, v) => { try { store.setItem(k, JSON.stringify(v)); } catch { /* penyimpanan penuh/diblokir: data hanya hilang */ } };

  const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const rupiah = (n) => "Rp" + Number(n || 0).toLocaleString("id-ID");
  const dateID = (t, time = false) => new Intl.DateTimeFormat("id-ID", time
    ? { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }
    : { day: "numeric", month: "short", year: "numeric" }).format(new Date(t));

  // Status pesanan (rekening bersama): dana ditahan pusatku.com sampai pembeli menerima pesanan
  const STATUS = {
    unpaid:  { label: "Belum dibayar", step: 0 },
    process: { label: "Diproses",      step: 1 },
    ship:    { label: "Dikirim",       step: 2 },
    done:    { label: "Selesai",       step: 3 },
    cancel:  { label: "Dibatalkan",    step: -1 },
  };
  const PAY = {
    va:     "Transfer bank (virtual account)",
    qris:   "QRIS",
    wallet: "Dompet digital (e-wallet)",
  };
  const needsShipping = (it) => it.type === "physical" || it.shipping === true;
  const sellerKey = (it) => it.store || "own";
  const orderTotal = (o) => o.items.reduce((s, i) => s + i.price * i.qty, 0);
  const isEscrowHeld = (o) => o.status === "process" || o.status === "ship";

  const session = {
    get: () => read(sessionStorage, KEY.session, null),
    set: (s) => (s ? write(sessionStorage, KEY.session, s) : sessionStorage.removeItem(KEY.session)),
  };
  const cart = {
    get: () => read(localStorage, KEY.cart, []),
    set: (c) => write(localStorage, KEY.cart, c),
    count: () => cart.get().reduce((s, l) => s + l.qty, 0),
    add(id, qty = 1) {
      const c = cart.get();
      const line = c.find((l) => l.id === id);
      if (line) line.qty += qty; else c.push({ id, qty });
      cart.set(c);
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
  // Nomor pesanan contoh: PK + tanggal + 4 karakter acak. Nomor asli nanti dibuat server.
  const newOrderId = () => "PK" + new Date().toISOString().slice(2, 10).replace(/-/g, "") + Math.random().toString(36).slice(2, 6).toUpperCase();
  const panel = {
    get: (who) => read(localStorage, KEY.panel + "-" + who, null),
    set: (who, v) => write(localStorage, KEY.panel + "-" + who, v),
  };
  const resetDemo = () => {
    for (const k of [KEY.cart, KEY.orders, KEY.panel + "-mitra", KEY.panel + "-admin"]) localStorage.removeItem(k);
  };
  const initial = (name) => (String(name).replace(/[^A-Za-z0-9]/g, "")[0] || "?").toUpperCase();

  return { esc, rupiah, dateID, STATUS, PAY, needsShipping, sellerKey, orderTotal, isEscrowHeld, session, cart, orders, newOrderId, panel, resetDemo, initial };
})();
