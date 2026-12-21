/*
 * Panel owner (admin.html). Versi desain tanpa backend:
 * - Masuk: Google (belum tersambung). Selama site.draft ada tombol pratinjau dengan sesi contoh.
 * - Owner wajib verifikasi 2 langkah setelah Google. Di pratinjau, kode 6 angka apa pun diterima.
 * - Produk disimpan di localStorage perangkat ini (PK.panel). Produk affiliate Lynk.id dibaca dari data/lynk-products.json.
 * - Pesanan dibaca dari PK.orders, jadi pesanan yang dibuat di beranda muncul di sini.
 * Nanti: semua data dari server, dan akses panel dicek di server berdasarkan peran akun (owner).
 */
(() => {
  const $ = (id) => document.getElementById(id);
  const { esc, rupiah } = PK;
  const D = window.PUSATKU;
  const WHO = "admin";
  const ROLE = "owner";

  const PATHS = {
    grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1"/>',
    download: '<path d="M12 4v11m0 0l-4.5-4.5M12 15l4.5-4.5M5 19h14"/>',
    box: '<path d="M4 7.5L12 4l8 3.5v9L12 20l-8-3.5z"/><path d="M4 7.5l8 3.5 8-3.5M12 11v9"/>',
    store: '<path d="M4 9l1.5-5h13L20 9M4 9h16M4 9a2.7 2.7 0 005.3 0 2.7 2.7 0 005.4 0A2.7 2.7 0 0020 9M5.5 12v8h13v-8M10 20v-5h4v5"/>',
    swap: '<path d="M7 4L4 7l3 3M4 7h13M17 20l3-3-3-3M20 17H7"/>',
    link: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>',
    chat: '<path d="M5 5h14v10H10l-4 4v-4H5z"/>',
    shield: '<path d="M12 3.5l7 2.8v5.2c0 4.3-2.9 7.6-7 9-4.1-1.4-7-4.7-7-9V6.3z"/><path d="M8.8 12l2.2 2.2 4.2-4.4"/>',
    wallet: '<path d="M4 7.5h15a1 1 0 011 1V18a1 1 0 01-1 1H5a1 1 0 01-1-1V6.5A1.5 1.5 0 015.5 5H17"/><path d="M15.5 13.2h.01"/>',
    home: '<path d="M4 11l8-6.5 8 6.5M6 9.5V20h12V9.5M10 20v-5h4v5"/>',
    megaphone: '<path d="M4 10v4h3l6 4V6L7 10z"/><path d="M16.5 9a4 4 0 010 6M19 6.5a7.5 7.5 0 010 11"/>',
    flag: '<path d="M5 20V4.5M5 5h11l-2 3.5 2 3.5H5"/>',
  };
  const icon = (n) => `<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${PATHS[n] || ""}</svg>`;

  // Fokus affiliate: Pesanan hanya muncul bila ada produk yang dibeli di pusatku.com (Produk Digital/Jasa tidak diarsipkan)
  const shopOn = () => ["own", "service"].some((t) => !D.TYPES[t]?.archived) || PK.orders.get().length > 0;
  const ALL_NAV = [
    ["ringkasan", "Ringkasan", "grid"], ["affiliate", "Affiliate (Lynk.id)", "link"], ["kerjasama", "Kerjasama", "store"],
    ["laporan", "Laporan", "flag"], ["iklan", "Iklan marketplace", "megaphone"], ["rekber", "Rekening bersama", "shield"],
    ["produk", "Produk pusatku.com", "download"], ["convert", "Convert mata uang", "swap"], ["pesanan", "Pesanan", "list", shopOn],
    ["keamanan", "Keamanan", "shield"],
  ];
  const navItems = () => ALL_NAV.filter(([, , , show]) => !show || show());

  /* ---------- Data panel (contoh, disalin dari data.js saat pertama dibuka) ---------- */
  const toProduct = (it) => ({
    id: it.id, type: it.type, sub: it.sub || "", title: it.title, price: it.price ?? it.priceFrom ?? null, priceFrom: it.priceFrom != null,
    priceWas: it.priceWas ?? null, image: it.image || "", desc: it.description || it.summary || "",
    status: it.status === "soldout" ? "soldout" : "active",
    owner: it.owner || "", platform: it.platform || "", url: it.url || "",
  });
  // Data panel mengikuti data.js: produk baru di data.js ikut masuk, dan kategori (type) produk bawaan
  // selalu dari data.js. Produk bawaan yang dihapus owner dicatat di removed supaya tidak muncul lagi.
  function loadData() {
    const fromData = D.ITEMS.filter((it) => !D.TYPES[it.type]?.classified);
    let d = PK.panel.get(WHO);
    if (!d) {
      d = { products: fromData.map(toProduct), removed: [] };
      PK.panel.set(WHO, d);
      return d;
    }
    const removed = new Set(d.removed || []);
    const have = new Map(d.products.map((p) => [p.id, p]));
    let changed = false;
    for (const it of fromData) {
      const p = have.get(it.id);
      if (!p && !removed.has(it.id)) { d.products.push(toProduct(it)); changed = true; }
      else if (p && !p.local && p.type !== it.type) { p.type = it.type; changed = true; }
    }
    if (changed) PK.panel.set(WHO, d);
    return d;
  }
  let data;
  const save = () => PK.panel.set(WHO, data);
  const myOrders = () => PK.orders.get().slice().reverse();

  /* ---------- Masuk ---------- */
  let session = PK.session.get();
  function renderGate(step = "google") {
    if ($("drawer").open) $("drawer").close();
    $("menu-btn").hidden = true;
    $("panel-user").hidden = $("panel-logout").hidden = true;
    const wrong = session && session.role !== ROLE;
    $("panel-main").innerHTML = step === "2fa" ? `
      <section class="box gate">
        <h1 class="gate__title">Verifikasi 2 langkah</h1>
        <p class="muted">Masukkan 6 angka dari aplikasi autentikator di HP Anda (mis. Google Authenticator).</p>
        <form id="otp-form" novalidate>
          <div class="field">
            <label for="otp">Kode verifikasi</label>
            <input id="otp" name="otp" inputmode="numeric" autocomplete="one-time-code" maxlength="6" aria-describedby="otp-hint otp-err">
            <p class="field__hint" id="otp-hint">Pratinjau: kode 6 angka apa pun diterima. Versi asli memeriksa kode di server.</p>
            <p class="field__err" id="otp-err"></p>
          </div>
          <button class="btn btn--primary btn--wide" type="submit">Verifikasi</button>
        </form>
      </section>` : `
      <section class="box gate">
        <h1 class="gate__title">Panel owner pusatku.com</h1>
        <p class="muted">Khusus akun owner. Masuk dengan akun Google owner, lalu verifikasi 2 langkah.</p>
        ${wrong ? `<p class="gate__warn">Akun yang sedang masuk bukan akun owner. Masuk dengan akun lain untuk membuka panel ini.</p>` : ""}
        <button class="btn btn--google btn--wide" type="button" id="gate-google">
          <svg aria-hidden="true" viewBox="0 0 48 48" width="20" height="20"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.9 6.1C12.4 13.7 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.1 5.3-4.6 7l7.1 5.5c4.2-3.9 6.6-9.6 6.6-17z"/><path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.1-5.5c-2 1.4-4.6 2.2-8.8 2.2-6.3 0-11.6-4.2-13.5-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>
          <span>Masuk dengan Google</span>
        </button>
        <p class="auth__status" id="gate-status" role="status"></p>
        ${D.site.draft ? `<button class="link-btn" type="button" id="gate-preview">Lihat pratinjau panel (data contoh)</button>` : ""}
      </section>`;
  }
  function enter() {
    $("menu-btn").hidden = false;
    $("panel-user").hidden = $("panel-logout").hidden = false;
    $("panel-user").textContent = `${session.name} · Owner`;
    $("drawer-user").textContent = $("panel-user").textContent;
    data = loadData();
    route();
  }
  $("panel-main").addEventListener("click", (e) => {
    if (e.target.closest("#gate-google")) {
      $("gate-status").textContent = "Login Google belum tersambung. Ini versi desain tampilan.";
    } else if (e.target.closest("#gate-preview")) {
      renderGate("2fa"); $("otp").focus();
    }
  });
  $("panel-main").addEventListener("submit", (e) => {
    if (e.target.id !== "otp-form") return;
    e.preventDefault();
    const v = $("otp").value.trim();
    const ok = /^\d{6}$/.test(v);
    $("otp").setAttribute("aria-invalid", String(!ok));
    $("otp-err").textContent = ok ? "" : "Kode terdiri dari 6 angka.";
    if (!ok) return $("otp").focus();
    session = { name: "[Nama owner]", since: PK.dateID(Date.now()), role: "owner", demo: true, twoFactor: true };
    PK.session.set(session); enter();
  });
  const logout = () => { session = null; PK.session.set(null); renderGate(); $("panel-main").querySelector("button")?.focus(); };
  $("panel-logout").addEventListener("click", logout);
  $("drawer-logout").addEventListener("click", logout);

  /* ---------- Navigasi (#bagian) ---------- */
  function route(focus = false) {
    const NAV = navItems();
    const key = location.hash.slice(1);
    const cur = NAV.find(([k]) => k === key) ? key : NAV[0][0];
    $("panel-nav").innerHTML = NAV.map(([k, t, ic]) =>
      `<li><a class="drawer__item" href="#${k}" ${k === cur ? 'aria-current="page"' : ""}>${icon(ic)}<span>${esc(t)}</span></a></li>`).join("");
    SECTIONS[cur]();
    document.title = `${NAV.find(([k]) => k === cur)[1]} · Panel owner · pusatku.com`;
    if (focus) $("panel-main").focus({ preventScroll: false });
  }
  window.addEventListener("hashchange", () => { if (session?.role === ROLE) route(true); });

  /* ---------- Menu ≡ (sama dengan beranda) ---------- */
  const PINTASAN = [
    ["./", "Beranda pusatku.com", "home"],
  ];
  $("panel-links").innerHTML = PINTASAN.map(([h, t, ic]) => `<li><a class="drawer__item" href="${h}">${icon(ic)}<span>${esc(t)}</span></a></li>`).join("");
  let focusAfterClose = null;
  $("menu-btn").addEventListener("click", () => {
    $("drawer").showModal();
    $("menu-btn").setAttribute("aria-expanded", "true");
    $("panel-nav").querySelector('[aria-current="page"]')?.focus();
  });
  $("drawer-close").addEventListener("click", () => $("drawer").close());
  $("drawer").addEventListener("click", (e) => {
    if (e.target === $("drawer")) return $("drawer").close();
    // Pilih bagian panel: tutup menu, lalu fokus ke isi (hashchange merender bagian baru)
    if (e.target.closest("#panel-nav a")) { focusAfterClose = $("panel-main"); $("drawer").close(); }
  });
  $("drawer").addEventListener("close", () => {
    $("menu-btn").setAttribute("aria-expanded", "false");
    // Setelah Keluar lewat menu, tombol ≡ tersembunyi: fokus ke tombol pertama di halaman masuk
    (focusAfterClose || ($("menu-btn").hidden ? $("panel-main").querySelector("button") : $("menu-btn")))?.focus();
    focusAfterClose = null;
  });
  function applyTheme(t, save) {
    document.documentElement.dataset.theme = t;
    document.querySelectorAll("[data-theme-set]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.themeSet === t)));
    if (save) { try { localStorage.setItem("pusatku-theme", t); } catch { /* mode privat */ } }
  }
  document.querySelectorAll("[data-theme-set]").forEach((b) => b.addEventListener("click", () => applyTheme(b.dataset.themeSet, true)));
  applyTheme(document.documentElement.dataset.theme, false);

  /* ---------- Potongan tampilan ---------- */
  const head = (title, sub = "", action = "") => `
    <div class="panel__head"><div><h1 class="panel__title">${esc(title)}</h1>${sub ? `<p class="muted panel__sub">${sub}</p>` : ""}</div>${action}</div>`;
  const stat = (label, value, note = "") => `<div class="stat"><p class="stat__label">${esc(label)}</p><p class="stat__value">${value}</p>${note ? `<p class="stat__note">${note}</p>` : ""}</div>`;
  const empty = (title, text) => `<div class="box page__empty"><p class="page__empty-title">${esc(title)}</p><p class="muted">${text}</p></div>`;
  const statusTag = (o) => `<span class="status status--${o.status}">${esc(PK.STATUS[o.status].label)}</span>`;
  const PSTATUS = { active: "Aktif", soldout: "Habis", hidden: "Disembunyikan" };
  const tabsHTML = (tabs, cur, attr) => `<div class="tabs" role="group" aria-label="Saring">${tabs.map(([k, t, n]) =>
    `<button type="button" class="tab" ${attr}="${k}" aria-pressed="${k === cur}">${esc(t)}${n ? ` <span class="tab__n">${n}</span>` : ""}</button>`).join("")}</div>`;

  const subName = (p) => p.subLabel || D.TYPES[p.type]?.subs?.find((x) => x.id === p.sub)?.label || "";
  // Subkategori affiliate diketik bebas: nama baru = subkategori baru. id = versi huruf kecil tanpa spasi
  const slug = (t) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  // Saran subkategori per kategori: yang sedang dipakai produk di panel, lalu daftar contoh di data.js
  const typeSubLabels = (type) => [...new Set([
    ...data.products.filter((x) => x.type === type && x.sub).map(subName),
    ...(D.TYPES[type]?.subs || []).map((x) => x.label),
  ].filter(Boolean))];
  function productTable(list, opts = {}) {
    if (!list.length) return empty("Belum ada produk", "Tekan Tambah produk untuk mulai.");
    return `<div class="table-wrap"><table class="table">
      <thead><tr><th scope="col">Produk</th><th scope="col">${opts.affiliate ? "Penyedia" : "Harga"}</th><th scope="col">Status</th><th scope="col"><span class="sr-only">Aksi</span></th></tr></thead>
      <tbody>${list.map((p) => `<tr>
        <td><div class="table__prod">${p.image ? `<img src="${esc(p.image)}" alt="" width="56" height="42">` : `<span class="table__noimg" aria-hidden="true"></span>`}
          <div><p class="table__name">${esc(p.title)}</p><p class="line__meta">${esc(D.TYPES[p.type]?.label || p.type)}${subName(p) ? ` · ${esc(subName(p))}` : ""}${PK.seriesOf(p.title) ? ` · seri ${esc(PK.seriesOf(p.title).word)} ${PK.seriesOf(p.title).n}` : ""}${p.local ? " · baru (perangkat ini)" : ""}</p></div></div></td>
        <td>${opts.affiliate ? `${esc(p.owner || "-")}${p.platform ? `<br><span class="line__meta">${esc(p.platform)}${p.fee ? ` · komisi ${p.fee}%` : ""}</span>` : ""}`
          : p.price != null ? `${p.priceFrom ? "mulai " : ""}${rupiah(p.price)}${p.priceWas ? `<br><s class="line__meta">${rupiah(p.priceWas)}</s>` : ""}` : `<span class="line__meta">Tanpa harga</span>`}</td>
        <td>${D.TYPES[p.type]?.archived ? `<span class="status">Arsip</span>` : `<span class="status ${p.status === "active" ? "status--done" : ""}">${PSTATUS[p.status]}</span>`}</td>
        <td class="table__act"><button class="btn btn--ghost btn--sm" type="button" data-edit="${esc(p.id)}">Ubah<span class="sr-only"> ${esc(p.title)}</span></button></td>
      </tr>`).join("")}</tbody></table></div>`;
  }

  function orderList(list, opts = {}) {
    if (!list.length && opts.filtered) return empty("Tidak ada pesanan di sini", "Tidak ada pesanan dengan status ini. Pilih status lain di atas.");
    if (!list.length) return empty("Belum ada pesanan", "Pesanan produk pusatku.com akan muncul di sini. Coba buat pesanan dari beranda sebagai pembeli untuk melihat alurnya.");
    return `<ul class="orders">${list.map((o) => {
      const tp = o.items.find((i) => i.topup)?.topup;
      const df = o.digiflazz || {};
      const canShip = o.status === "process" && !tp;
      return `<li class="box order">
        <div class="order__head"><span class="order__seller">${esc(o.id)}${o.demo ? ` <span class="chat__tag">Contoh</span>` : ""}</span>${statusTag(o)}</div>
        <p class="line__meta">${esc(PK.dateID(o.created, true))} · Pembeli: ${esc(o.buyer || "-")}</p>
        <ul class="order__items">${o.items.map((i) => `<li>${esc(i.title)} <span class="line__meta">× ${i.qty}</span></li>`).join("")}</ul>
        ${tp ? `<p class="line__meta">Tujuan ${esc(tp.no || "-")}${tp.test ? " · mode uji" : ""} · Digiflazz: ${esc(df.status || "belum dikirim")}${df.sn ? ` · SN ${esc(df.sn)}` : ""}${df.message && df.status !== "Sukses" ? ` · ${esc(df.message)}` : ""}</p>` : ""}
        <div class="order__foot"><span>Total <strong>${rupiah(PK.orderTotal(o))}</strong> · Dana: ${o.status === "unpaid" ? "belum dibayar" : PK.isEscrowHeld(o) ? "ditahan pusatku.com" : o.status === "done" ? "diteruskan" : "-"}</span></div>
        ${canShip ? `<fieldset class="deliver"><legend>Akses untuk pembeli</legend>
            <p class="field__hint">Isi akun bila menjual akun. Catatan wajib: cara masuk/aktivasi, masa aktif, dan aturan pemakaian.</p>
            <div class="field"><label for="dv-${esc(o.id)}-email">Email / username akun</label>
              <input id="dv-${esc(o.id)}-email" type="text" autocomplete="off" maxlength="200"></div>
            <div class="field"><label for="dv-${esc(o.id)}-pass">Kata sandi akun</label>
              <input id="dv-${esc(o.id)}-pass" type="text" autocomplete="off" maxlength="200"></div>
            <div class="field"><label for="dv-${esc(o.id)}">Catatan untuk pembeli (wajib)</label>
              <textarea id="dv-${esc(o.id)}" rows="3" maxlength="2000" required placeholder="Mis. link undangan, cara masuk, masa aktif"></textarea></div>
            <p class="field__hint" id="dv-${esc(o.id)}-msg" role="alert"></p></fieldset>
          <div class="buy-row"><button class="btn btn--primary" type="button" data-deliver="${esc(o.id)}">Kirim akses ke pembeli</button></div>`
          : o.status === "unpaid" ? `<p class="line__meta">Menunggu pembeli membayar.</p>`
          : o.status === "fail" ? `<p class="line__meta">Gagal di semua seller. Kembalikan dana pembeli lewat dashboard Tripay, lalu kabari lewat chat.</p>`
          : o.status === "ship" ? `<p class="line__meta">File sudah diserahkan. Menunggu pembeli menekan Pesanan diterima.</p>`
          : o.status === "done" && o.auto ? `<p class="line__meta">Link akses terkirim otomatis setelah pembayaran.</p>`
          : o.status === "done" && o.delivery ? `<p class="line__meta">Akses sudah dikirim ke pembeli.</p>` : ""}
      </li>`;
    }).join("")}</ul>`;
  }

  /* ---------- Bagian-bagian panel ---------- */
  let orderTab = "process";
  let adTab = "review";
  let partnerTab = "new";
  let reportTab = "new";
  let prefill = null; // isian awal formulir affiliate dari pengajuan kerjasama yang diterima
  let rbTab = "active";
  const RB_ACTIVE = ["invite", "unpaid", "held", "delivered"];
  const rbHeld = () => PK.rekber.get().filter((x) => ["held", "delivered", "dispute"].includes(x.status)).reduce((s, x) => s + x.amount, 0);
  const rbParties = (x) => x.myRole === "buyer" ? [x.creator, x.counter] : [x.counter, x.creator];
  const SECTIONS = {
    ringkasan() {
      const affiliates = data.products.filter((p) => p.type === "affiliate" && p.local && p.status === "active").length;
      // Hal yang menunggu keputusan owner, masing-masing menuju bagiannya
      const tasks = [
        ["kerjasama", "Pengajuan kerjasama baru", PK.partners.get().filter((x) => x.status === "new").length],
        ["laporan", "Laporan produk baru", PK.reports.get().filter((x) => x.status === "new").length],
        ["iklan", "Iklan menunggu tinjauan", PK.ads.get().filter((a) => a.status === "review").length],
        ["rekber", "Rekening bersama dalam komplain", PK.rekber.get().filter((x) => x.status === "dispute").length],
        ...(shopOn() ? [["pesanan", "Pesanan perlu diproses", myOrders().filter((o) => o.status === "process").length]] : []),
      ];
      const open = tasks.filter(([, , n]) => n);
      $("panel-main").innerHTML = head("Ringkasan", "Aktivitas pusatku.com.") + `
        <div class="stats">
          ${stat("Produk affiliate aktif", affiliates, "Tampil di katalog")}
          ${tasks.map(([, t, n]) => stat(t, n)).join("")}
          ${stat("Dana rekber ditahan", rupiah(rbHeld()), "Rekening bersama yang belum selesai")}
        </div>
        <section class="panel__block" aria-labelledby="todo-title">
          <h2 class="panel__h2" id="todo-title">Perlu tindakan</h2>
          ${open.length ? `<ul class="box settings">${open.map(([k, t, n]) => `<li><span>${esc(t)}: <strong>${n}</strong></span><a class="btn btn--outline btn--sm" href="#${k}">Buka<span class="sr-only"> ${esc(t)}</span></a></li>`).join("")}</ul>`
            : empty("Semua beres", "Tidak ada pengajuan, iklan, atau komplain yang menunggu keputusan Anda.")}
        </section>
        <p class="panel__reset"><button class="link-btn" type="button" id="reset-demo">Hapus semua data pratinjau di perangkat ini</button></p>`;
    },
    produk() {
      productSection(["own", "service", "app"], "Produk pusatku.com", "Produk yang dijual atau dikerjakan langsung oleh pusatku.com.");
      const archived = ["own", "service"].filter((t) => D.TYPES[t]?.archived).map((t) => D.TYPES[t].label);
      if (archived.length) $("product-msg").insertAdjacentHTML("beforebegin", `<p class="gate__warn panel__note">${esc(archived.join(" dan "))} sedang <strong>diarsipkan</strong>: datanya tetap ada di sini, tetapi tidak tampil di situs selama pusatku.com fokus pada affiliate. Untuk menampilkan lagi, hapus <code>archived: true</code> di data.js.</p>`);
    },
    affiliate() {
      // Produk Lynk.id masuk otomatis lewat sinkron (server). Di bawahnya: tautan affiliate lain yang ditambah manual.
      productSection(["affiliate"], "Affiliate (Lynk.id)", "Tambahkan produk affiliate dengan menempel tautan affiliate Lynk.id Anda. Produk yang aktif langsung tampil di katalog, dan subkategori baru dibuat otomatis dari nama yang Anda ketik.", { affiliate: true });
      $("panel-main").querySelector(".panel__head").insertAdjacentHTML("afterend", `
        <section class="box lynk" aria-labelledby="lynk-title">
          <h2 class="box__title" id="lynk-title">${icon("link")}<span>Sinkron produk toko Lynk.id</span></h2>
          <p class="muted">Lynk.id Open API hanya bisa membaca produk buatan toko Anda sendiri, bukan produk affiliate dari kreator lain. Produk affiliate ditambah lewat tombol Tambah affiliate.</p>
          <dl class="attrs attrs--plain" id="lynk-info"><div><dt>Status</dt><dd>Memeriksa…</dd></div></dl>
          <div class="buy-row"><button class="btn btn--primary" type="button" id="lynk-sync">Sinkronkan sekarang</button></div>
          <p class="detail__added" id="lynk-msg" role="status"></p>
          <p class="field__hint">Kunci API Lynk.id hanya disimpan di server (file .env), tidak pernah di halaman ini. Nanti sinkron berjalan otomatis terjadwal.</p>
        </section>
        <div id="lynk-list"></div>
        <h2 class="panel__h2 panel__block">Produk affiliate</h2>`);
      renderLynk();
      if (prefill) { const init = prefill; prefill = null; openForm(null, init); }
    },
    convert() {
      productSection(["convert"], "Convert mata uang", "Layanan penukaran mata uang. Hanya dilayani langsung oleh pusatku.com.");
      $("panel-main").insertAdjacentHTML("beforeend", `<section class="panel__block" aria-labelledby="kurs-title">
        <h2 class="panel__h2" id="kurs-title">Kurs dan permintaan penukaran</h2>
        ${empty("Belum tersambung", "Kurs harian dan daftar permintaan penukaran tampil di sini setelah backend siap. [ISI: sumber kurs dan batas minimal penukaran]")}</section>`);
    },
    pesanan() {
      const os = myOrders();
      const tabs = [["all", "Semua", os.length], ...Object.entries(PK.STATUS).map(([k, s]) => [k, s.label, os.filter((o) => o.status === k).length])];
      const list = os.filter((o) => orderTab === "all" || o.status === orderTab);
      $("panel-main").innerHTML = head("Pesanan", "Pesanan produk pusatku.com. Kirim file atau akses untuk pesanan yang sudah dibayar.")
        + tabsHTML(tabs, orderTab, "data-otab") + orderList(list, { filtered: orderTab !== "all" });
    },
    kerjasama() {
      const all = PK.partners.get().slice().reverse();
      const tabs = Object.entries(PK.PARTNER_STATUS).map(([k, t]) => [k, t, all.filter((x) => x.status === k).length]);
      const list = all.filter((x) => x.status === partnerTab);
      $("panel-main").innerHTML = head("Kerjasama", "Pengajuan dari kreator yang ingin produknya tampil di pusatku.com. Periksa produk dan kepemilikannya, lalu terima dan tambahkan sebagai affiliate.") + tabsHTML(tabs, partnerTab, "data-pttab") +
        (list.length ? `<ul class="orders">${list.map((x) => `<li class="box order">
          <div class="order__head"><span class="order__seller">${icon("store")}${esc(x.brand)}${x.demo ? ` <span class="chat__tag">Contoh</span>` : ""}</span><span class="line__meta">${esc(PK.dateID(x.created, true))}</span></div>
          <dl class="attrs attrs--plain">
            <div><dt>Kontak</dt><dd>${esc(x.contact)}</dd></div>
            <div><dt>Akun pengaju</dt><dd>${esc(x.account || "-")}</dd></div>
            ${x.category ? `<div><dt>Kategori</dt><dd>${esc(x.category)}</dd></div>` : ""}
            <div><dt>Tautan produk</dt><dd><ul class="pt-links">${x.links.map((u) => {
              const dup = PK.findDuplicate({ id: "-", title: "", url: u }, data.products);
              return `<li><a href="${esc(u)}" target="_blank" rel="noopener nofollow">${esc(u)}<span class="sr-only"> (tab baru)</span></a>${dup ? ` <strong class="pt-low">sudah ada di katalog: ${esc(dup.title)}</strong>` : ""}</li>`;
            }).join("")}</ul></dd></div>
            <div><dt>Tautan private affiliate</dt><dd>${x.privateLink ? `<a class="pt-links" href="${esc(x.privateLink)}" target="_blank" rel="noopener nofollow">${esc(x.privateLink)}<span class="sr-only"> (tab baru)</span></a>` : "Belum dikirim. Tanpa tautan ini, penjualan dari pusatku.com tidak tercatat sebagai komisi."}</dd></div>
            ${x.kind ? `<div><dt>Jenis produk</dt><dd>${x.kind === "physical" ? "Fisik" : "Digital"}</dd></div>` : ""}
            <div><dt>Komisi</dt><dd>${x.fee ? `${x.fee}%` : "Belum diisi"}${(() => {
              const need = (D.site.partnership?.minFee || {})[x.kind || "digital"];
              return need && (!x.fee || x.fee < need) ? ` <strong class="pt-low">di bawah minimal ${need}%</strong>` : "";
            })()}</dd></div>
            ${x.note ? `<div><dt>Pesan</dt><dd>${esc(x.note)}</dd></div>` : ""}
          </dl>
          ${x.status === "new" ? `<div class="buy-row"><button class="btn btn--primary" type="button" data-pt-ok="${esc(x.id)}">Terima<span class="sr-only"> ${esc(x.brand)}</span></button><button class="btn btn--ghost" type="button" data-pt-no="${esc(x.id)}">Tolak<span class="sr-only"> ${esc(x.brand)}</span></button></div>`
            : x.status === "accepted" ? `${x.privateLink ? "" : `<p class="gate__warn">Tautan private affiliate belum ada. Produk tetap bisa ditambahkan, tapi tombol beli memakai tautan produk biasa dan komisinya tidak tercatat.</p>`}
              <div class="buy-row">${x.links.map((u, i) => `<button class="btn btn--outline" type="button" data-pt-add="${esc(x.id)}" data-pt-link="${i}">Tambahkan sebagai affiliate${x.links.length > 1 ? ` (produk ${i + 1})` : ""}</button>`).join("")}</div>` : ""}
        </li>`).join("")}</ul>` : empty("Kosong", partnerTab === "new" ? "Tidak ada pengajuan baru." : "Belum ada pengajuan di sini."));
    },
    laporan() {
      const all = PK.reports.get().slice().reverse();
      const tabs = Object.entries(PK.REPORT_STATUS).map(([k, t]) => [k, t, all.filter((x) => x.status === k).length]);
      const list = all.filter((x) => x.status === reportTab);
      $("panel-main").innerHTML = head("Laporan", "Laporan pengunjung tentang produk affiliate. Periksa produknya, perbaiki atau sembunyikan, lalu tandai selesai.") + tabsHTML(tabs, reportTab, "data-rptab") +
        `<p class="detail__added" id="report-msg" role="status"></p>` +
        (list.length ? `<ul class="orders">${list.map((x) => {
          const p = data.products.find((y) => y.id === x.itemId);
          return `<li class="box order">
          <div class="order__head"><span class="order__seller">${icon("flag")}${esc(PK.REPORT_REASON[x.reason] || x.reason)}${x.demo ? ` <span class="chat__tag">Contoh</span>` : ""}</span><span class="line__meta">${esc(PK.dateID(x.created, true))}</span></div>
          <p class="order__title">${esc(x.itemTitle || "(produk tidak ditemukan)")}${p?.status === "hidden" ? ` <span class="status">Disembunyikan</span>` : ""}</p>
          ${x.detail ? `<p class="muted">${esc(x.detail)}</p>` : ""}
          <p class="line__meta">Pelapor: ${esc(x.reporter)}${x.url ? ` · <a href="${esc(x.url)}" target="_blank" rel="noopener nofollow">Buka tautan produk<span class="sr-only"> (tab baru)</span></a>` : ""}</p>
          ${x.status === "new" ? `<div class="buy-row">
            ${p ? `<button class="btn btn--outline" type="button" data-rp-edit="${esc(p.id)}">Ubah produk</button>` : ""}
            ${p && p.status !== "hidden" ? `<button class="btn btn--outline" type="button" data-rp-hide="${esc(x.id)}">Sembunyikan produk</button>` : ""}
            <button class="btn btn--primary" type="button" data-rp-done="${esc(x.id)}">Tandai selesai</button>
          </div>` : ""}
        </li>`;
        }).join("")}</ul>` : empty("Kosong", reportTab === "new" ? "Tidak ada laporan baru." : "Belum ada laporan yang selesai."));
    },
    iklan() {
      const user = PK.ads.get().slice().reverse();
      const samples = D.ITEMS.filter((it) => D.TYPES[it.type]?.classified).map((it) => ({ ...it, status: "live", sample: true }));
      const by = (st) => [...user.filter((a) => PK.adStatus(a) === st), ...(st === "live" ? samples : [])];
      const subName = (a) => a.subLabel || D.TYPES.classified?.subs?.find((x) => x.id === a.sub)?.label || "";
      const tabs = Object.entries(PK.ADS_STATUS).map(([k, t]) => [k, t, by(k).length]);
      const list = by(adTab);
      $("panel-main").innerHTML = head("Iklan marketplace", "Iklan berbayar per hari. Setelah dibayar, iklan menunggu tinjauan Anda dan masa tayangnya dimulai saat disetujui. Tolak iklan yang melanggar aturan atau terlihat seperti penipuan (mis. harga jauh di bawah pasaran, pengiklan bukan pemilik barang).") + tabsHTML(tabs, adTab, "data-adtab") +
        (list.length ? `<ul class="orders">${list.map((a) => `<li class="box order">
          <div class="order__head"><span class="order__seller">${icon("megaphone")}${esc(a.title)}</span>${a.sample ? `<span class="chat__tag">Contoh data.js</span>` : ""}</div>
          <p class="line__meta">${esc(subName(a))} · ${esc(a.location || "")} · ${rupiah(a.price)}${esc(a.priceUnit || "")}${a.negotiable ? " · nego" : ""} · Pengiklan: ${esc(a.owner || "-")}</p>
          ${a.days ? `<p class="line__meta">Durasi ${a.days} hari${a.expires ? ` · tayang sampai ${esc(PK.dateID(a.expires))}` : ""}${a.paidAt ? " · biaya iklan sudah dibayar" : " · biaya iklan belum dibayar"}</p>` : ""}
          ${a.description ? `<p class="muted">${esc(a.description)}</p>` : ""}
          ${adTab === "review" ? `<div class="buy-row"><button class="btn btn--primary" type="button" data-ad-ok="${esc(a.id)}">Setujui dan tayangkan<span class="sr-only"> ${esc(a.title)}</span></button><button class="btn btn--ghost" type="button" data-ad-no="${esc(a.id)}">Tolak<span class="sr-only"> ${esc(a.title)}</span></button></div>`
            : adTab === "live" ? `<a class="btn btn--outline" href="./?item=${esc(a.id)}">Lihat di katalog</a>` : ""}
        </li>`).join("")}</ul>` : empty("Kosong", adTab === "review" ? "Tidak ada iklan yang menunggu tinjauan." : "Belum ada iklan di sini."));
    },
    rekber() {
      const all = PK.rekber.get().slice().reverse();
      const groups = { active: ["Berjalan", (x) => RB_ACTIVE.includes(x.status)], dispute: ["Komplain", (x) => x.status === "dispute"],
                       closed: ["Selesai", (x) => ["done", "refund", "cancel"].includes(x.status)] };
      const tabs = Object.entries(groups).map(([k, [t, f]]) => [k, t, all.filter(f).length]);
      const list = all.filter(groups[rbTab][1]);
      $("panel-main").innerHTML = head("Rekening bersama", `Transaksi antarpengguna yang dananya ditahan pusatku.com. Dana ditahan sekarang: <strong>${rupiah(rbHeld())}</strong>.`) + tabsHTML(tabs, rbTab, "data-rbtab") +
        (list.length ? `<ul class="orders">${list.map((x) => {
          const [buyer, seller] = rbParties(x);
          return `<li class="box order">
            <div class="order__head"><span class="order__seller">${icon("shield")}${esc(x.id)}${x.demo ? ` <span class="chat__tag">Contoh</span>` : ""}</span><span class="status">${esc(PK.REKBER_STATUS[x.status].label)}</span></div>
            <p class="order__title">${esc(x.title)} <span class="line__meta">· ${esc(x.kind)}</span></p>
            <p class="line__meta">Pembeli: ${esc(buyer)} · Penjual: ${esc(seller)} · Nilai ${rupiah(x.amount)}</p>
            ${x.note ? `<p class="muted">Kesepakatan: ${esc(x.note)}</p>` : ""}
            ${x.status === "dispute" ? `<div class="buy-row"><button class="btn btn--primary" type="button" data-rb-release="${esc(x.id)}">Teruskan dana ke penjual</button><button class="btn btn--ghost" type="button" data-rb-refund="${esc(x.id)}">Kembalikan ke pembeli</button></div>
              <p class="line__meta">Periksa kesepakatan dan riwayat chat kedua pihak sebelum memutuskan.</p>` : ""}
          </li>`;
        }).join("")}</ul>` : empty("Kosong", rbTab === "dispute" ? "Tidak ada transaksi dalam komplain." : "Belum ada transaksi di sini."));
    },
    keamanan() {
      $("panel-main").innerHTML = head("Keamanan", "Pengaturan akses panel owner.") + `
        <ul class="box settings">
          <li><div><p class="table__name">Masuk dengan Google</p><p class="line__meta">Akun owner: [email akun Google owner]</p></div><span class="status status--done">Aktif</span></li>
          <li><div><p class="table__name">Verifikasi 2 langkah</p><p class="line__meta">Wajib untuk owner. Kode dari aplikasi autentikator setiap masuk.</p></div><span class="status ${session.twoFactor ? "status--done" : ""}">${session.twoFactor ? "Dipakai di sesi ini" : "Belum"}</span></li>
        </ul>`;
    },
  };
  let sectionTypes = [];
  function productSection(types, title, sub, opts = {}) {
    sectionTypes = types;
    const list = data.products.filter((p) => types.includes(p.type));
    $("panel-main").innerHTML = head(title, esc(sub), `<button class="btn btn--primary" type="button" id="add-product">Tambah ${opts.affiliate ? "affiliate" : "produk"}</button>`)
      + `<p class="detail__added" id="product-msg" role="status"></p>` + productTable(list, opts) + subsManagerHTML(types);
  }
  /* Subkategori mengikuti isi: daftar ini dibentuk dari produk. Ganti nama = semua produk di subkategori itu ikut berganti.
     Subkategori hilang sendiri bila tidak ada produk yang memakainya. */
  function subsManagerHTML(types) {
    const groups = types.map((t) => {
      const counts = new Map();
      for (const p of data.products) if (p.type === t && p.sub) counts.set(p.sub, { label: subName(p), n: (counts.get(p.sub)?.n || 0) + 1 });
      return [t, [...counts]];
    }).filter(([, subs]) => subs.length);
    if (!groups.length) return "";
    return `<section class="panel__block" aria-labelledby="subs-title">
      <h2 class="panel__h2" id="subs-title">Subkategori</h2>
      <p class="muted panel__sub">Dibentuk dari produk Anda. Ganti nama di sini untuk mengubah semua produk di subkategori itu sekaligus.</p>
      ${groups.map(([t, subs]) => `<div class="box subs">
        ${types.length > 1 ? `<p class="box__title">${esc(D.TYPES[t]?.label || t)}</p>` : ""}
        <ul class="subs__list">${subs.map(([id, x]) => `<li>
          <form class="subs__row" data-rename-type="${esc(t)}" data-rename-sub="${esc(id)}" novalidate>
            <label class="sr-only" for="sub-${esc(t)}-${esc(id)}">Nama subkategori ${esc(x.label)}</label>
            <input id="sub-${esc(t)}-${esc(id)}" name="label" value="${esc(x.label)}">
            <span class="subs__n">${x.n} produk</span>
            <button class="btn btn--ghost btn--sm" type="submit">Ganti nama<span class="sr-only"> ${esc(x.label)}</span></button>
          </form></li>`).join("")}</ul>
      </div>`).join("")}
    </section>`;
  }

  /* ---------- Formulir produk (dialog) ---------- */
  let editing = null;
  let formOpener = null;
  function openForm(id = null, init = null) {
    formOpener = document.activeElement;
    editing = id ? data.products.find((p) => p.id === id) : null;
    const p = editing || { type: sectionTypes[0], sub: "", title: "", price: "", priceWas: "", desc: "", status: "active", owner: "", platform: sectionTypes[0] === "affiliate" ? "Lynk.id" : "", url: "", image: "", ...(init || {}) };
    const opt = (v, t, cur) => `<option value="${v}" ${v === cur ? "selected" : ""}>${esc(t)}</option>`;
    $("form-dialog").innerHTML = `
      <form class="modal__form" id="product-form" novalidate>
        <div class="modal__head"><h2 id="form-title">${editing ? "Ubah" : "Tambah"} ${p.type === "affiliate" ? "affiliate" : "produk"}</h2>
          <button class="icon-btn" type="button" data-close aria-label="Tutup"><svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button></div>
        <div class="modal__body form-grid">
          <div class="field field--full"><label for="p-title">Nama ${p.type === "affiliate" ? "rekomendasi" : "produk"}</label>
            <input id="p-title" name="title" value="${esc(p.title)}" aria-describedby="p-title-err"><p class="field__err" id="p-title-err"></p></div>
          ${sectionTypes.length > 1 ? `<div class="field"><label for="p-type">Jenis</label><select id="p-type" name="type">${sectionTypes.map((t) => opt(t, D.TYPES[t]?.label || t, p.type)).join("")}</select></div>` : `<input type="hidden" name="type" value="${esc(p.type)}">`}
          <div class="field"><label for="p-sub">Subkategori</label>
            <input id="p-sub" name="subLabel" list="p-sub-list" value="${esc(subName(p))}" autocomplete="off" aria-describedby="p-sub-hint">
            <datalist id="p-sub-list">${typeSubLabels(p.type).map((t) => `<option value="${esc(t)}">`).join("")}</datalist>
            <p class="field__hint" id="p-sub-hint">Pilih yang ada atau ketik nama baru. Nama baru otomatis jadi subkategori baru di menu ≡ ${esc(D.TYPES[p.type]?.label || "")}. Kosongkan bila tanpa subkategori.</p></div>
          ${p.type === "affiliate" ? `
            <div class="field"><label for="p-owner">Kreator atau penyedia</label><input id="p-owner" name="owner" value="${esc(p.owner)}" aria-describedby="p-owner-hint"><p class="field__hint" id="p-owner-hint">Opsional. Isi bila nama kreator aslinya diketahui.</p></div>
            <div class="field"><label for="p-platform">Platform</label><input id="p-platform" name="platform" value="${esc(p.platform)}"><p class="field__hint">Misalnya Lynk.id. Tampil di tombol "Beli di …".</p></div>
            <div class="field field--full"><label for="p-url">Tautan affiliate</label><input id="p-url" name="url" type="url" inputmode="url" value="${esc(p.url)}" aria-describedby="p-url-hint p-url-err">
              <p class="field__hint" id="p-url-hint">Pakai tautan Private Affiliate (Copy URL di Lynk.id → Private Affiliates) supaya penjualan tercatat sebagai komisi pusatku.com.</p><p class="field__err" id="p-url-err"></p></div>
            <input type="hidden" name="sourceUrl" value="${esc(p.sourceUrl || "")}">
            ${p.sourceUrl ? `<p class="field field--full field__hint">Halaman produk asli: <a href="${esc(p.sourceUrl)}" target="_blank" rel="noopener nofollow">${esc(p.sourceUrl)}<span class="sr-only"> (tab baru)</span></a></p>` : ""}
            <div class="field"><label for="p-fee">Komisi (%)</label><input id="p-fee" name="fee" inputmode="decimal" value="${esc(p.fee ?? "")}" aria-describedby="p-fee-hint"><p class="field__hint" id="p-fee-hint">Opsional, hanya terlihat di panel owner.</p></div>
            <div class="field"><label for="p-price">Harga (Rp)</label><input id="p-price" name="price" inputmode="numeric" value="${p.price ?? ""}" aria-describedby="p-price-hint p-price-err">
              <p class="field__hint" id="p-price-hint">Opsional. Kosong = tertulis "Harga di Lynk.id". Harga yang berlaku tetap harga di Lynk.id.</p><p class="field__err" id="p-price-err"></p></div>
            <div class="field"><label for="p-was">Harga sebelum diskon (Rp)</label><input id="p-was" name="priceWas" inputmode="numeric" value="${p.priceWas ?? ""}" aria-describedby="p-was-err"><p class="field__err" id="p-was-err"></p></div>
            <div class="field field--full"><label for="p-imgurl">Link gambar</label><input id="p-imgurl" name="imageUrl" type="url" inputmode="url" value="${esc(p.image || "")}" aria-describedby="p-imgurl-hint p-imgurl-err">
              <p class="field__hint" id="p-imgurl-hint">Opsional. Di halaman produk Lynk.id: klik kanan gambar produk → Salin alamat gambar, lalu tempel di sini.</p><p class="field__err" id="p-imgurl-err"></p></div>`
          : `
            <div class="field"><label for="p-price">${p.type === "service" ? "Harga mulai dari (Rp)" : "Harga (Rp)"}</label><input id="p-price" name="price" inputmode="numeric" value="${p.price ?? ""}" aria-describedby="p-price-err"><p class="field__err" id="p-price-err"></p></div>
            <div class="field"><label for="p-was">Harga sebelum diskon (Rp)</label><input id="p-was" name="priceWas" inputmode="numeric" value="${p.priceWas ?? ""}" aria-describedby="p-was-hint p-was-err"><p class="field__hint" id="p-was-hint">Opsional. Isi hanya dengan harga yang benar-benar pernah berlaku.</p><p class="field__err" id="p-was-err"></p></div>
`}
          <div class="field"><label for="p-status">Status</label><select id="p-status" name="status">${Object.entries(PSTATUS).map(([k, t]) => opt(k, t, p.status)).join("")}</select></div>
          <div class="field field--full"><label for="p-desc">Deskripsi</label><textarea id="p-desc" name="desc" rows="4">${esc(p.desc)}</textarea></div>
          ${p.type === "affiliate" ? "" : `<div class="field field--full"><label for="p-img">Foto</label><input id="p-img" name="image" type="file" accept="image/*"><p class="field__hint">Rasio 4:3. Di versi desain foto tidak diunggah ke server.</p></div>`}
        </div>
        <div class="modal__foot">${editing?.local ? `<button class="btn btn--ghost modal__delete" type="button" data-delete>Hapus</button>` : ""}<button class="btn btn--ghost" type="button" data-close>Batal</button><button class="btn btn--primary" type="submit">Simpan</button></div>
      </form>`;
    $("form-dialog").showModal();
    $("p-title").focus();
  }
  function submitProduct(f) {
    const v = (n) => (f.elements[n]?.value ?? "").trim();
    const num = (n) => (v(n) === "" ? null : Number(v(n).replace(/\D/g, "")));
    const type = v("type");
    const errs = {};
    if (!v("title")) errs["p-title"] = "Nama wajib diisi.";
    if (type === "affiliate") {
      if (!/^https?:\/\/\S+\.\S+/.test(v("url"))) errs["p-url"] = "Isi tautan lengkap, diawali https://";
      if (v("imageUrl") && !/^https?:\/\/\S+\.\S+/.test(v("imageUrl"))) errs["p-imgurl"] = "Isi alamat gambar lengkap, diawali https://";
      if (num("priceWas") != null && num("priceWas") <= (num("price") || 0)) errs["p-was"] = "Harga sebelum diskon harus lebih besar dari harga sekarang.";
    } else {
      if (!num("price")) errs["p-price"] = "Harga wajib diisi dengan angka.";
      if (num("priceWas") != null && num("priceWas") <= (num("price") || 0)) errs["p-was"] = "Harga sebelum diskon harus lebih besar dari harga sekarang.";
    }
    // Anti duplikat: nama atau halaman produk yang sama sudah ada di panel
    if (!errs["p-title"]) {
      const dup = PK.findDuplicate({ id: editing?.id, title: v("title"), url: v("url"), sourceUrl: v("sourceUrl") }, data.products);
      if (dup) errs["p-title"] = `Produk ini sudah ada: "${dup.title}" (${D.TYPES[dup.type]?.label || dup.type}${dup.status === "hidden" ? ", disembunyikan" : ""}). Ubah produk itu saja.`;
    }
    for (const el of f.querySelectorAll("[aria-describedby]")) {
      const key = el.id;
      const err = $(`${key}-err`);
      if (!err) continue;
      err.textContent = errs[key] || "";
      el.setAttribute("aria-invalid", String(!!errs[key]));
    }
    const first = Object.keys(errs)[0];
    if (first) return $(first).focus();
    const p = editing || { id: "baru-" + Date.now().toString(36), local: true, image: "" };
    const isAff = type === "affiliate";
    Object.assign(p, {
      type, title: v("title"), desc: v("desc"), status: v("status"),
      sub: slug(v("subLabel")), subLabel: v("subLabel"),
      price: num("price"), priceWas: num("priceWas"), priceFrom: type === "service",
      owner: v("owner"), platform: v("platform"), url: v("url"),
      ...(isAff ? { image: v("imageUrl"), fee: v("fee") ? Number(v("fee").replace(",", ".")) || null : null, sourceUrl: v("sourceUrl") } : {}),
    });
    if (!editing) data.products.unshift(p);
    save();
    $("form-dialog").close();
    route();
    // Seri: beri tahu bagian yang belum ada, supaya semua part ikut ditambahkan
    const ser = PK.seriesParts(p, data.products);
    const serMsg = ser && ser.parts.length ? ` Seri "${ser.base}": ada ${ser.word} ${ser.parts.map((x) => x.n).join(", ")}${ser.missing.length ? `; ${ser.word} ${ser.missing.join(", ")} belum ada` : ""}.` : "";
    ($("product-msg") || {}).textContent = `${p.title} tersimpan${D.TYPES[p.type]?.archived ? " (kategori diarsipkan, tidak tampil di situs)" : p.status === "hidden" ? " (disembunyikan dari katalog)" : " dan tampil di katalog"}.${serMsg}`;
    $("panel-main").querySelector(`[data-edit="${CSS.escape(p.id)}"]`)?.focus();
  }
  $("form-dialog").addEventListener("click", (e) => {
    if (e.target === $("form-dialog") || e.target.closest("[data-close]")) $("form-dialog").close();
    if (e.target.closest("[data-delete]") && editing && confirm(`Hapus "${editing.title}"? Produk ini juga hilang dari katalog.`)) {
      const title = editing.title;
      data.products = data.products.filter((x) => x !== editing);
      if (!editing.local) data.removed = [...new Set([...(data.removed || []), editing.id])];
      save();
      formOpener = null;
      $("form-dialog").close();
      route();
      ($("product-msg") || {}).textContent = `${title} dihapus.`;
      $("add-product")?.focus();
    }
  });
  $("form-dialog").addEventListener("change", (e) => {
    // Ganti jenis: tampilkan ulang kolom yang sesuai (mis. harga "mulai dari" untuk jasa), nama tetap
    if (e.target.name !== "type") return;
    const title = $("p-title").value;
    const keep = editing;
    const t = e.target.value;
    const opener = formOpener;
    $("form-dialog").close();
    sectionTypes = [t, ...sectionTypes.filter((x) => x !== t)];
    openForm(keep?.id || null);
    formOpener = opener;
    $("p-title").value = title;
    $("p-type").focus();
  });
  $("form-dialog").addEventListener("submit", (e) => { e.preventDefault(); submitProduct(e.target); });
  $("panel-main").addEventListener("submit", (e) => {
    const f = e.target.closest("[data-rename-sub]");
    if (!f) return;
    e.preventDefault();
    const label = f.elements.label.value.trim();
    const { renameType: type, renameSub: old } = f.dataset;
    if (!label) return f.elements.label.focus();
    let n = 0;
    for (const p of data.products) if (p.type === type && p.sub === old) { p.subLabel = label; p.sub = slug(label); n++; }
    save();
    route();
    ($("product-msg") || {}).textContent = `Subkategori diganti menjadi "${label}" untuk ${n} produk.`;
    $(`sub-${type}-${slug(label)}`)?.focus();
  });
  $("form-dialog").addEventListener("close", () => { if (formOpener?.isConnected) formOpener.focus(); });

  /* ---------- Aksi di isi panel ---------- */
  $("panel-main").addEventListener("click", (e) => {
    if (!data) return;
    const t = (sel) => e.target.closest(sel);
    if (t("#add-product")) return openForm();
    if (t("[data-edit]")) return openForm(t("[data-edit]").dataset.edit);
    if (t("[data-otab]")) { orderTab = t("[data-otab]").dataset.otab; route(); return $("panel-main").querySelector(`[data-otab="${orderTab}"]`).focus(); }
    if (t("[data-adtab]")) { adTab = t("[data-adtab]").dataset.adtab; route(); return $("panel-main").querySelector(`[data-adtab="${adTab}"]`).focus(); }
    if (t("[data-rbtab]")) { rbTab = t("[data-rbtab]").dataset.rbtab; route(); return $("panel-main").querySelector(`[data-rbtab="${rbTab}"]`).focus(); }
    const adAct = t("[data-ad-ok]") || t("[data-ad-no]");
    if (adAct) {
      const id = adAct.dataset.adOk || adAct.dataset.adNo;
      // Disetujui: masa tayang mulai sekarang selama jumlah hari yang dibayar
      PK.ads.update(id, (a) => {
        a.status = adAct.dataset.adOk ? "live" : "rejected";
        if (adAct.dataset.adOk) { a.approvedAt = Date.now(); a.expires = a.approvedAt + (a.days || 7) * PK.DAY; }
      });
      route(); return $("panel-main").querySelector(".tab[aria-pressed='true']")?.focus();
    }
    const rbAct = t("[data-rb-release]") || t("[data-rb-refund]");
    if (rbAct) {
      const release = !!rbAct.dataset.rbRelease;
      if (!confirm(release ? "Teruskan dana ke penjual? Keputusan ini tidak bisa dibatalkan." : "Kembalikan dana ke pembeli? Keputusan ini tidak bisa dibatalkan.")) return;
      PK.rekber.setStatus(rbAct.dataset.rbRelease || rbAct.dataset.rbRefund, release ? "done" : "refund");
      route(); return $("panel-main").querySelector(".tab[aria-pressed='true']")?.focus();
    }
    if (t("[data-deliver]")) {
      const id = t("[data-deliver]").dataset.deliver;
      const box = $("dv-" + id);
      const d = { email: $("dv-" + id + "-email").value.trim(), password: $("dv-" + id + "-pass").value.trim(), note: box.value.trim() };
      if (!d.note) { $("dv-" + id + "-msg").textContent = "Catatan untuk pembeli wajib diisi."; return box.focus(); }
      // Produk sendiri: tidak menunggu "Pesanan diterima", akses langsung tampil di Akses produk pembeli.
      // shortcut: akses disimpan di data pesanan (pratinjau), server asli menyimpannya per akun pembeli saja.
      PK.orders.setStatus(id, "done", { delivery: d });
      route();
      return $("panel-main").querySelector(".tab[aria-pressed='true'], .panel__title")?.focus();
    }
    if (t("#lynk-sync")) return syncLynk();
    if (t("[data-rptab]")) { reportTab = t("[data-rptab]").dataset.rptab; route(); return $("panel-main").querySelector(`[data-rptab="${reportTab}"]`).focus(); }
    if (t("[data-rp-done]")) {
      PK.reports.update(t("[data-rp-done]").dataset.rpDone, (x) => { x.status = "done"; x.doneAt = Date.now(); });
      route(); $("report-msg").textContent = "Laporan ditandai selesai."; return $("panel-main").querySelector(".tab[aria-pressed='true']")?.focus();
    }
    if (t("[data-rp-hide]")) {
      const r = PK.reports.get().find((x) => x.id === t("[data-rp-hide]").dataset.rpHide);
      const p = r && data.products.find((y) => y.id === r.itemId);
      if (p) { p.status = "hidden"; save(); }
      route(); $("report-msg").textContent = p ? `${p.title} disembunyikan dari katalog.` : ""; return;
    }
    if (t("[data-rp-edit]")) { const id = t("[data-rp-edit]").dataset.rpEdit; sectionTypes = [data.products.find((y) => y.id === id)?.type || "affiliate"]; return openForm(id); }
    if (t("[data-pttab]")) { partnerTab = t("[data-pttab]").dataset.pttab; route(); return $("panel-main").querySelector(`[data-pttab="${partnerTab}"]`).focus(); }
    const ptAct = t("[data-pt-ok]") || t("[data-pt-no]");
    if (ptAct) {
      PK.partners.update(ptAct.dataset.ptOk || ptAct.dataset.ptNo, (x) => { x.status = ptAct.dataset.ptOk ? "accepted" : "rejected"; x.reviewedAt = Date.now(); });
      route(); return $("panel-main").querySelector(".tab[aria-pressed='true']")?.focus();
    }
    const ptAdd = t("[data-pt-add]");
    if (ptAdd) {
      const x = PK.partners.get().find((y) => y.id === ptAdd.dataset.ptAdd);
      if (!x) return;
      const productUrl = x.links[Number(ptAdd.dataset.ptLink) || 0];
      // Tombol beli memakai tautan private affiliate (komisi tercatat di Lynk.id); halaman produk asli disimpan untuk dicek owner
      const url = x.privateLink || productUrl;
      prefill = { owner: x.brand, url, sourceUrl: productUrl, fee: x.fee ?? "", subLabel: x.category, sub: x.category ? slug(x.category) : "", platform: /lynk\.id/i.test(url) ? "Lynk.id" : "" };
      if (location.hash === "#affiliate") { route(); } else { location.hash = "affiliate"; }
      return;
    }
    if (t("#reset-demo") && confirm("Hapus keranjang, pesanan, dan data panel contoh di perangkat ini?")) {
      PK.resetDemo(); data = loadData(); route();
    }
  });

  /* ---------- Sinkron Lynk.id ----------
     Halaman ini tidak pernah memegang kunci API. Data dibaca dari file hasil sinkron (site.lynk.dataUrl),
     dan tombol Sinkronkan meminta server pratinjau (dev/preview.py) menjalankan dev/lynk_sync.py. */
  async function loadLynk() {
    try {
      const r = await fetch(D.site.lynk?.dataUrl || "data/lynk-products.json", { cache: "no-store" });
      return r.ok ? await r.json() : null;
    } catch { return null; }
  }
  async function renderLynk() {
    const d = await loadLynk();
    if (!$("lynk-info")) return; // pindah bagian sebelum data tiba
    const items = d?.items || [];
    $("lynk-info").innerHTML = d
      ? `<div><dt>Terakhir sinkron</dt><dd>${esc(PK.dateID(d.synced_at, true))}</dd></div>
         <div><dt>Produk milik toko</dt><dd>${items.length}${items.length ? "" : " (toko Lynk.id Anda belum punya produk sendiri yang terbit)"}</dd></div>
         <div><dt>Subkategori otomatis</dt><dd>${(d.subs || []).map((x) => esc(x.label)).join(", ") || "-"}</dd></div>`
      : `<div><dt>Status</dt><dd>Belum pernah sinkron. Katalog sementara memakai contoh Affiliate.</dd></div>`;
    $("lynk-list").innerHTML = items.length ? `<div class="table-wrap panel__block"><table class="table">
        <caption class="table__caption">Produk toko Lynk.id</caption>
        <thead><tr><th scope="col">Produk</th><th scope="col">Subkategori</th><th scope="col">Harga</th><th scope="col"><span class="sr-only">Tautan</span></th></tr></thead>
        <tbody>${items.map((p) => `<tr>
          <td><div class="table__prod">${p.image ? `<img src="${esc(p.image)}" alt="" width="56" height="42">` : `<span class="table__noimg" aria-hidden="true"></span>`}<p class="table__name">${esc(p.title)}</p></div></td>
          <td>${esc((d.subs || []).find((x) => x.id === p.sub)?.label || p.sub)}</td>
          <td>${p.price != null ? rupiah(p.price) : p.priceFrom != null ? `mulai ${rupiah(p.priceFrom)}` : "Bayar sesukanya"}</td>
          <td class="table__act"><a class="btn btn--ghost btn--sm" href="${esc(p.url)}" target="_blank" rel="noopener">Buka di Lynk.id<span class="sr-only"> (tab baru)</span></a></td>
        </tr>`).join("")}</tbody></table></div>`
      : "";
  }
  async function syncLynk() {
    const btn = $("lynk-sync");
    btn.disabled = true;
    $("lynk-msg").textContent = "Menyinkronkan dari Lynk.id…";
    try {
      const r = await fetch("/__lynk/sync", { method: "POST" });
      const j = await r.json().catch(() => ({}));
      $("lynk-msg").textContent = r.ok ? (j.message || "Selesai.") : (j.error || "Sinkron hanya tersedia di server pratinjau owner (python3 dev/preview.py, port 5175).");
    } catch {
      $("lynk-msg").textContent = "Server pratinjau tidak terjangkau. Jalankan python3 dev/preview.py, lalu buka panel di port 5175.";
    }
    btn.disabled = false;
    renderLynk();
  }

  // Pratinjau: data dari peran lain berubah (mis. pesanan atau iklan baru). Jangan ganggu saat mengetik atau formulir terbuka.
  window.addEventListener("pk:sync", () => {
    if (!data || session?.role !== ROLE || $("form-dialog").open || document.activeElement?.matches("input, textarea, select")) return;
    data = loadData();
    route();
  });
  $("draft").hidden = !D.site.draft;
  if (session?.role === ROLE) enter(); else renderGate();
})();
