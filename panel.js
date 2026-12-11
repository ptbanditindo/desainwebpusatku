/*
 * Panel mitra (mitra.html) dan panel owner (admin.html). Versi desain tanpa backend:
 * - Masuk: Google (belum tersambung). Selama site.draft ada tombol pratinjau dengan sesi contoh.
 * - Owner wajib verifikasi 2 langkah setelah Google. Di pratinjau, kode 6 angka apa pun diterima.
 * - Produk, toko, dan pendaftar mitra disimpan di localStorage perangkat ini (PK.panel).
 * - Pesanan dibaca dari PK.orders, jadi pesanan yang dibuat di beranda muncul di sini.
 * Nanti: semua data dari server, dan akses panel dicek di server berdasarkan peran akun (partner/owner).
 */
(() => {
  const $ = (id) => document.getElementById(id);
  const { esc, rupiah } = PK;
  const D = window.PUSATKU;
  const WHO = document.body.dataset.panel; // "mitra" | "admin"
  const ROLE = WHO === "admin" ? "owner" : "partner";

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

  const NAV = {
    mitra: [
      ["ringkasan", "Ringkasan", "grid"], ["produk", "Produk", "box"], ["pesanan", "Pesanan", "list"],
      ["saldo", "Saldo", "wallet"], ["chat", "Chat pembeli", "chat"], ["toko", "Pengaturan toko", "store"],
    ],
    admin: [
      ["ringkasan", "Ringkasan", "grid"], ["produk", "Produk pusatku.com", "download"], ["affiliate", "Affiliate", "link"],
      ["convert", "Convert mata uang", "swap"], ["mitra", "Mitra", "store"], ["pesanan", "Pesanan & dana", "list"],
      ["iklan", "Iklan marketplace", "megaphone"], ["rekber", "Rekening bersama", "shield"],
      ["komplain", "Komplain", "flag"], ["keamanan", "Keamanan", "shield"],
    ],
  }[WHO];

  /* ---------- Data panel (contoh, disalin dari data.js saat pertama dibuka) ---------- */
  const toProduct = (it) => ({
    id: it.id, type: it.type, sub: it.sub || "", title: it.title, price: it.price ?? it.priceFrom ?? null, priceFrom: it.priceFrom != null,
    priceWas: it.priceWas ?? null, image: it.image || "", desc: it.description || it.summary || "",
    status: it.status === "soldout" ? "soldout" : "active",
    owner: it.owner || "", platform: it.platform || "", url: it.url || "",
  });
  function loadData() {
    let d = PK.panel.get(WHO);
    if (d) return d;
    if (WHO === "mitra") {
      const st = (D.STORES || [])[0] || { id: "toko-a", name: "[Nama toko]", city: "", desc: "" };
      d = { storeId: st.id, store: { name: st.name, city: st.city || "", desc: st.desc || "" },
            products: D.ITEMS.filter((it) => it.store === st.id).map(toProduct) };
    } else {
      d = { products: D.ITEMS.filter((it) => !it.store).map(toProduct),
            applicants: [{ id: "daftar-1", name: "[Contoh pendaftar toko]", city: "[Kota]", desc: "[Produk yang ingin dijual]", at: Date.now(), status: "pending" }] };
    }
    PK.panel.set(WHO, d);
    return d;
  }
  let data;
  const save = () => PK.panel.set(WHO, data);
  const myOrders = () => PK.orders.get().filter((o) => WHO === "admin" || o.store === data.storeId).reverse();

  /* ---------- Masuk ---------- */
  let session = PK.session.get();
  function renderGate(step = "google") {
    if ($("drawer").open) $("drawer").close();
    $("menu-btn").hidden = true;
    $("panel-user").hidden = $("panel-logout").hidden = true;
    const isAdmin = WHO === "admin";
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
        <h1 class="gate__title">${isAdmin ? "Panel owner pusatku.com" : "Panel mitra pusatku.com"}</h1>
        <p class="muted">${isAdmin
          ? "Khusus akun owner. Masuk dengan akun Google owner, lalu verifikasi 2 langkah."
          : "Kelola toko, produk, pesanan, dan saldo Anda. Masuk dengan akun Google yang terdaftar sebagai mitra."}</p>
        ${wrong ? `<p class="gate__warn">Akun yang sedang masuk bukan akun ${isAdmin ? "owner" : "mitra"}. Masuk dengan akun lain untuk membuka panel ini.</p>` : ""}
        <button class="btn btn--google btn--wide" type="button" id="gate-google">
          <svg aria-hidden="true" viewBox="0 0 48 48" width="20" height="20"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.9 6.1C12.4 13.7 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.1 5.3-4.6 7l7.1 5.5c4.2-3.9 6.6-9.6 6.6-17z"/><path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.1-5.5c-2 1.4-4.6 2.2-8.8 2.2-6.3 0-11.6-4.2-13.5-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>
          <span>Masuk dengan Google</span>
        </button>
        <p class="auth__status" id="gate-status" role="status"></p>
        ${D.site.draft ? `<button class="link-btn" type="button" id="gate-preview">Lihat pratinjau panel (data contoh)</button>` : ""}
        ${isAdmin ? "" : `<p class="small muted">Belum punya toko? <a href="./">Daftar sebagai mitra di beranda</a> lewat tombol Buka toko sebagai mitra.</p>`}
      </section>`;
  }
  function enter() {
    $("menu-btn").hidden = false;
    $("panel-user").hidden = $("panel-logout").hidden = false;
    $("panel-user").textContent = `${session.name} · ${WHO === "admin" ? "Owner" : "Mitra"}`;
    $("drawer-user").textContent = $("panel-user").textContent;
    data = loadData();
    route();
  }
  $("panel-main").addEventListener("click", (e) => {
    if (e.target.closest("#gate-google")) {
      $("gate-status").textContent = "Login Google belum tersambung. Ini versi desain tampilan.";
    } else if (e.target.closest("#gate-preview")) {
      if (WHO === "admin") return renderGate("2fa"), $("otp").focus();
      session = { name: "[Nama mitra]", since: PK.dateID(Date.now()), role: "partner", demo: true };
      PK.session.set(session); enter();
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
    const key = location.hash.slice(1);
    const cur = NAV.find(([k]) => k === key) ? key : NAV[0][0];
    $("panel-nav").innerHTML = NAV.map(([k, t, ic]) =>
      `<li><a class="drawer__item" href="#${k}" ${k === cur ? 'aria-current="page"' : ""}>${icon(ic)}<span>${esc(t)}</span></a></li>`).join("");
    SECTIONS[cur]();
    document.title = `${NAV.find(([k]) => k === cur)[1]} · Panel ${WHO === "admin" ? "owner" : "mitra"} · pusatku.com`;
    if (focus) $("panel-main").focus({ preventScroll: false });
  }
  window.addEventListener("hashchange", () => { if (session?.role === ROLE) route(true); });

  /* ---------- Menu ≡ (sama dengan beranda) ---------- */
  const PINTASAN = [
    ["./", "Beranda pusatku.com", "home"],
    ["./?hal=pesanan", "Pesanan saya (sebagai pembeli)", "list"],
    ["./?chat=" + (WHO === "admin" ? "pembelian" : "penjualan"), "Kotak masuk chat", "chat"],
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
  const held = (os) => os.filter(PK.isEscrowHeld).reduce((s, o) => s + PK.orderTotal(o), 0);
  const released = (os) => os.filter((o) => o.status === "done").reduce((s, o) => s + PK.orderTotal(o), 0);
  const tabsHTML = (tabs, cur, attr) => `<div class="tabs" role="group" aria-label="Saring">${tabs.map(([k, t, n]) =>
    `<button type="button" class="tab" ${attr}="${k}" aria-pressed="${k === cur}">${esc(t)}${n ? ` <span class="tab__n">${n}</span>` : ""}</button>`).join("")}</div>`;

  const subName = (p) => D.TYPES[p.type]?.subs?.find((x) => x.id === p.sub)?.label || "";
  function productTable(list, opts = {}) {
    if (!list.length) return empty("Belum ada produk", "Tekan Tambah produk untuk mulai.");
    return `<div class="table-wrap"><table class="table">
      <thead><tr><th scope="col">Produk</th><th scope="col">${opts.affiliate ? "Penyedia" : "Harga"}</th><th scope="col">Status</th><th scope="col"><span class="sr-only">Aksi</span></th></tr></thead>
      <tbody>${list.map((p) => `<tr>
        <td><div class="table__prod">${p.image ? `<img src="${esc(p.image)}" alt="" width="56" height="42">` : `<span class="table__noimg" aria-hidden="true"></span>`}
          <div><p class="table__name">${esc(p.title)}</p><p class="line__meta">${esc(D.TYPES[p.type]?.label || p.type)}${subName(p) ? ` · ${esc(subName(p))}` : ""}${p.local ? " · baru (perangkat ini)" : ""}</p></div></div></td>
        <td>${opts.affiliate ? `${esc(p.owner || "-")}${p.platform ? `<br><span class="line__meta">${esc(p.platform)}</span>` : ""}`
          : p.price != null ? `${p.priceFrom ? "mulai " : ""}${rupiah(p.price)}${p.priceWas ? `<br><s class="line__meta">${rupiah(p.priceWas)}</s>` : ""}` : `<span class="line__meta">Tanpa harga</span>`}</td>
        <td><span class="status ${p.status === "active" ? "status--done" : ""}">${PSTATUS[p.status]}</span></td>
        <td class="table__act"><button class="btn btn--ghost btn--sm" type="button" data-edit="${esc(p.id)}">Ubah<span class="sr-only"> ${esc(p.title)}</span></button></td>
      </tr>`).join("")}</tbody></table></div>`;
  }

  function orderList(list, opts = {}) {
    if (!list.length && opts.filtered) return empty("Tidak ada pesanan di sini", "Tidak ada pesanan dengan status ini. Pilih status lain di atas.");
    if (!list.length) return empty("Belum ada pesanan", WHO === "mitra"
      ? "Pesanan dari pembeli toko Anda akan muncul di sini. Coba buat pesanan dari beranda sebagai pembeli untuk melihat alurnya."
      : "Pesanan dari semua penjual akan muncul di sini.");
    return `<ul class="orders">${list.map((o) => {
      const canShip = o.status === "process" && (WHO === "mitra" || o.store === "own");
      return `<li class="box order">
        <div class="order__head"><span class="order__seller">${esc(o.id)}${o.demo ? ` <span class="chat__tag">Contoh</span>` : ""}</span>${statusTag(o)}</div>
        <p class="line__meta">${esc(PK.dateID(o.created, true))} · Pembeli: ${esc(o.buyer || "-")}${opts.seller ? ` · Penjual: ${esc(o.storeName)}` : ""}</p>
        <ul class="order__items">${o.items.map((i) => `<li>${esc(i.title)} <span class="line__meta">× ${i.qty}</span></li>`).join("")}</ul>
        <div class="order__foot"><span>Total <strong>${rupiah(PK.orderTotal(o))}</strong> · Dana: ${o.status === "unpaid" ? "belum dibayar" : PK.isEscrowHeld(o) ? "ditahan pusatku.com" : o.status === "done" ? "diteruskan" : "-"}</span></div>
        ${canShip ? `<div class="buy-row"><button class="btn btn--primary" type="button" data-deliver="${esc(o.id)}">Kirim file / akses ke pembeli</button>
            <button class="btn btn--ghost" type="button" aria-disabled="true">Unggah file <span class="soon">Segera hadir</span></button></div>`
          : o.status === "unpaid" ? `<p class="line__meta">Menunggu pembeli membayar.</p>`
          : o.status === "ship" ? `<p class="line__meta">File sudah diserahkan. Menunggu pembeli menekan Pesanan diterima.</p>` : ""}
      </li>`;
    }).join("")}</ul>`;
  }

  /* ---------- Bagian-bagian panel ---------- */
  let orderTab = "process";
  let mitraTab = "pending";
  let adTab = "review";
  let rbTab = "active";
  const RB_ACTIVE = ["invite", "unpaid", "held", "delivered"];
  const rbHeld = () => PK.rekber.get().filter((x) => ["held", "delivered", "dispute"].includes(x.status)).reduce((s, x) => s + x.amount, 0);
  const rbParties = (x) => x.myRole === "buyer" ? [x.creator, x.counter] : [x.counter, x.creator];
  const SECTIONS = {
    ringkasan() {
      const os = myOrders();
      const isAdmin = WHO === "admin";
      const todo = os.filter((o) => o.status === "process" && (!isAdmin || o.store === "own"));
      $("panel-main").innerHTML = head(isAdmin ? "Ringkasan" : data.store.name, isAdmin ? "Semua aktivitas pusatku.com dan toko mitra." : `Toko mitra pusatku.com${data.store.city ? ` · ${esc(data.store.city)}` : ""}`) + `
        <div class="stats">
          ${stat(isAdmin ? "Pesanan pusatku.com perlu diproses" : "Pesanan perlu diproses", todo.length)}
          ${stat("Dana ditahan", rupiah(held(os) + (isAdmin ? rbHeld() : 0)), isAdmin ? "Pesanan dan rekening bersama yang belum selesai" : "Menunggu pembeli menerima pesanan")}
          ${isAdmin ? stat("Iklan menunggu tinjauan", PK.ads.get().filter((a) => a.status === "review").length) + stat("Rekber dalam komplain", PK.rekber.get().filter((x) => x.status === "dispute").length) : ""}
          ${isAdmin ? stat("Pendaftar mitra menunggu", data.applicants.filter((a) => a.status === "pending").length)
                    : stat("Dana bisa dicairkan", rupiah(released(os)), "Sebelum komisi pusatku.com [ISI]")}
          ${stat("Produk aktif", data.products.filter((p) => p.status === "active").length)}
        </div>
        <section class="panel__block" aria-labelledby="todo-title">
          <h2 class="panel__h2" id="todo-title">Perlu tindakan</h2>
          ${todo.length ? orderList(todo, { seller: isAdmin }) : empty("Tidak ada yang perlu diproses", "Pesanan yang sudah dibayar pembeli muncul di sini, lalu Anda kirim file atau aksesnya.")}
        </section>
        <p class="panel__reset"><button class="link-btn" type="button" id="reset-demo">Hapus semua data pratinjau di perangkat ini</button></p>`;
    },
    produk() { productSection(WHO === "admin" ? ["own", "service", "app", "portfolio"] : ["partner", "portfolio"], "Produk",
      WHO === "admin" ? "Produk yang dijual atau dikerjakan langsung oleh pusatku.com." : "Produk dan portofolio toko Anda."); },
    affiliate() { productSection(["affiliate"], "Affiliate", "Rekomendasi dari kreator dan penyedia yang bekerja sama dengan pusatku.com, misalnya di Lynk.id. Hanya owner yang bisa menambah affiliate.", { affiliate: true }); },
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
      $("panel-main").innerHTML = head(WHO === "admin" ? "Pesanan & dana" : "Pesanan",
        WHO === "admin" ? "Semua pesanan. Dana pesanan toko mitra ditahan pusatku.com sampai pembeli menerima pesanan." : "Kirim file atau akses untuk pesanan yang sudah dibayar. Dana diteruskan ke toko Anda setelah pembeli menekan Pesanan diterima.")
        + tabsHTML(tabs, orderTab, "data-otab") + orderList(list, { seller: WHO === "admin", filtered: orderTab !== "all" });
    },
    saldo() {
      const os = myOrders();
      const done = os.filter((o) => o.status === "done");
      $("panel-main").innerHTML = head("Saldo", "Dana dari pesanan yang sudah diterima pembeli.") + `
        <div class="stats">
          ${stat("Dana ditahan", rupiah(held(os)), "Pesanan dibayar, belum diterima pembeli")}
          ${stat("Bisa dicairkan", rupiah(released(os)), "Sebelum komisi pusatku.com [ISI]")}
        </div>
        <div class="box panel__block">
          <p class="box__title">Rekening pencairan</p>
          <p class="muted">Belum diatur. Dana dicairkan ke rekening atas nama pemilik toko. [ISI: jadwal dan biaya pencairan]</p>
          <div class="buy-row">
            <button class="btn btn--primary" type="button" aria-disabled="true">Cairkan dana <span class="soon soon--on-navy">Segera hadir</span></button>
            <button class="btn btn--ghost" type="button" aria-disabled="true">Atur rekening <span class="soon">Segera hadir</span></button>
          </div>
        </div>
        <section class="panel__block" aria-labelledby="riwayat-title">
          <h2 class="panel__h2" id="riwayat-title">Riwayat dana masuk</h2>
          ${done.length ? `<ul class="box ledger">${done.map((o) => `<li><span>${esc(o.id)}<br><span class="line__meta">${esc(PK.dateID(o.history.at(-1).at))}</span></span><strong>+${rupiah(PK.orderTotal(o))}</strong></li>`).join("")}</ul>`
            : empty("Belum ada dana masuk", "Dana muncul di sini setelah pembeli menekan Pesanan diterima.")}
        </section>`;
    },
    chat() {
      $("panel-main").innerHTML = head("Chat pembeli", "Pertanyaan pembeli tentang produk toko Anda.") + `
        <div class="box"><p>Chat pembeli memakai kotak masuk yang sama dengan akun Anda di beranda, pada saringan Penjualan.</p>
        <a class="btn btn--primary" href="./?chat=penjualan">Buka kotak masuk penjualan</a></div>`;
    },
    toko() {
      const s = data.store;
      $("panel-main").innerHTML = head("Pengaturan toko", "Nama dan keterangan ini tampil di halaman toko Anda.") + `
        <form class="box form-grid" id="store-form" novalidate>
          <div class="field field--full"><label for="s-name">Nama toko</label><input id="s-name" name="name" value="${esc(s.name)}" aria-describedby="s-name-err"><p class="field__err" id="s-name-err"></p></div>
          <div class="field"><label for="s-city">Kota</label><input id="s-city" name="city" value="${esc(s.city)}" autocomplete="address-level2"></div>
          <div class="field field--full"><label for="s-desc">Keterangan singkat</label><textarea id="s-desc" name="desc" rows="3">${esc(s.desc)}</textarea><p class="field__hint">Satu atau dua kalimat tentang toko dan produknya.</p></div>
          <div class="field--full form-actions"><button class="btn btn--primary" type="submit">Simpan</button><p class="detail__added" id="store-msg" role="status"></p></div>
        </form>`;
    },
    mitra() {
      const pending = data.applicants.filter((a) => a.status === "pending");
      const active = [...(D.STORES || []).map((s) => ({ ...s, status: "active" })), ...data.applicants.filter((a) => a.status === "approved")];
      const rejected = data.applicants.filter((a) => a.status === "rejected");
      const tabs = [["pending", "Menunggu", pending.length], ["active", "Aktif", active.length], ["rejected", "Ditolak", rejected.length]];
      const list = { pending, active, rejected }[mitraTab];
      $("panel-main").innerHTML = head("Mitra", "Tinjau pendaftaran toko mitra dan lihat toko yang sudah aktif.") + tabsHTML(tabs, mitraTab, "data-mtab") +
        (list.length ? `<ul class="orders">${list.map((a) => `<li class="box order">
          <div class="order__head"><span class="order__seller">${icon("store")}${esc(a.name)}</span>${a.at ? `<span class="line__meta">Daftar ${esc(PK.dateID(a.at))}</span>` : ""}</div>
          <p class="muted">${esc(a.desc || "")}${a.city ? ` · ${esc(a.city)}` : ""}</p>
          ${mitraTab === "pending" ? `<div class="buy-row"><button class="btn btn--primary" type="button" data-approve="${esc(a.id)}">Setujui<span class="sr-only"> ${esc(a.name)}</span></button><button class="btn btn--ghost" type="button" data-reject="${esc(a.id)}">Tolak<span class="sr-only"> ${esc(a.name)}</span></button></div>`
            : mitraTab === "active" && D.STORES.some((s) => s.id === a.id) ? `<a class="btn btn--outline" href="./?toko=${esc(a.id)}">Lihat halaman toko</a>` : ""}
        </li>`).join("")}</ul>` : empty("Kosong", mitraTab === "pending" ? "Tidak ada pendaftaran yang menunggu." : "Belum ada toko di sini."));
    },
    iklan() {
      const user = PK.ads.get().slice().reverse();
      const samples = D.ITEMS.filter((it) => D.TYPES[it.type]?.classified).map((it) => ({ ...it, status: "live", sample: true }));
      const by = (st) => [...user.filter((a) => PK.adStatus(a) === st), ...(st === "live" ? samples : [])];
      const subName = (a) => D.TYPES.classified?.subs?.find((x) => x.id === a.sub)?.label || "";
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
    komplain() {
      $("panel-main").innerHTML = head("Komplain", "Masalah pesanan yang diajukan pembeli sebelum menekan Pesanan diterima.") + `
        ${empty("Belum ada komplain", "Komplain baru muncul di sini. Selama komplain terbuka, dana pesanan tetap ditahan.")}
        <section class="box panel__block" aria-labelledby="alur-title">
          <h2 class="box__title" id="alur-title">Alur penyelesaian</h2>
          <ol class="escrow__steps">
            <li>Pembeli mengajukan komplain dari halaman rincian pesanan.</li>
            <li>Dana pesanan tetap ditahan pusatku.com.</li>
            <li>Owner memeriksa riwayat chat dan bukti dari kedua pihak.</li>
            <li>Owner memutuskan: dana diteruskan ke penjual, atau dikembalikan ke pembeli. [ISI: batas waktu penyelesaian]</li>
          </ol>
          <a class="btn btn--outline" href="./?chat=pembelian">Buka kotak masuk chat</a>
        </section>`;
    },
    keamanan() {
      $("panel-main").innerHTML = head("Keamanan", "Pengaturan akses panel owner.") + `
        <ul class="box settings">
          <li><div><p class="table__name">Masuk dengan Google</p><p class="line__meta">Akun owner: [email akun Google owner]</p></div><span class="status status--done">Aktif</span></li>
          <li><div><p class="table__name">Verifikasi 2 langkah</p><p class="line__meta">Wajib untuk owner. Kode dari aplikasi autentikator setiap masuk.</p></div><span class="status ${session.twoFactor ? "status--done" : ""}">${session.twoFactor ? "Dipakai di sesi ini" : "Belum"}</span></li>
          <li><div><p class="table__name">Riwayat masuk</p><p class="line__meta">Waktu, perangkat, dan lokasi setiap kali panel owner dibuka.</p></div><span class="soon">Segera hadir</span></li>
          <li><div><p class="table__name">Admin tambahan</p><p class="line__meta">Beri akses terbatas ke orang lain, misalnya hanya untuk pesanan dan chat.</p></div><span class="soon">Segera hadir</span></li>
        </ul>`;
    },
  };
  let sectionTypes = [];
  function productSection(types, title, sub, opts = {}) {
    sectionTypes = types;
    const list = data.products.filter((p) => types.includes(p.type));
    $("panel-main").innerHTML = head(title, esc(sub), `<button class="btn btn--primary" type="button" id="add-product">Tambah ${opts.affiliate ? "affiliate" : "produk"}</button>`)
      + `<p class="detail__added" id="product-msg" role="status"></p>` + productTable(list, opts);
  }

  /* ---------- Formulir produk (dialog) ---------- */
  let editing = null;
  let formOpener = null;
  function openForm(id = null) {
    formOpener = document.activeElement;
    editing = id ? data.products.find((p) => p.id === id) : null;
    const p = editing || { type: sectionTypes[0], sub: "", title: "", price: "", priceWas: "", desc: "", status: "active", owner: "", platform: "", url: "" };
    const opt = (v, t, cur) => `<option value="${v}" ${v === cur ? "selected" : ""}>${esc(t)}</option>`;
    $("form-dialog").innerHTML = `
      <form class="modal__form" id="product-form" novalidate>
        <div class="modal__head"><h2 id="form-title">${editing ? "Ubah" : "Tambah"} ${p.type === "affiliate" ? "affiliate" : "produk"}</h2>
          <button class="icon-btn" type="button" data-close aria-label="Tutup"><svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button></div>
        <div class="modal__body form-grid">
          <div class="field field--full"><label for="p-title">Nama ${p.type === "affiliate" ? "rekomendasi" : "produk"}</label>
            <input id="p-title" name="title" value="${esc(p.title)}" aria-describedby="p-title-err"><p class="field__err" id="p-title-err"></p></div>
          ${sectionTypes.length > 1 ? `<div class="field"><label for="p-type">Jenis</label><select id="p-type" name="type">${sectionTypes.map((t) => opt(t, WHO === "mitra" && t === "partner" ? "Produk" : D.TYPES[t]?.label || t, p.type)).join("")}</select></div>` : `<input type="hidden" name="type" value="${esc(p.type)}">`}
          ${D.TYPES[p.type]?.subs?.length ? `<div class="field"><label for="p-sub">Subkategori</label><select id="p-sub" name="sub">
            <option value="">Tanpa subkategori</option>${D.TYPES[p.type].subs.map((x) => opt(x.id, x.label, p.sub)).join("")}</select>
            <p class="field__hint">Tampil di menu ≡ kategori ${esc(D.TYPES[p.type].label)}.</p></div>` : ""}
          ${p.type === "affiliate" ? `
            <div class="field"><label for="p-owner">Kreator atau penyedia</label><input id="p-owner" name="owner" value="${esc(p.owner)}" aria-describedby="p-owner-err"><p class="field__err" id="p-owner-err"></p></div>
            <div class="field"><label for="p-platform">Platform</label><input id="p-platform" name="platform" value="${esc(p.platform)}"><p class="field__hint">Misalnya Lynk.id. Tampil di tombol "Beli di …".</p></div>
            <div class="field field--full"><label for="p-url">Tautan affiliate</label><input id="p-url" name="url" type="url" inputmode="url" value="${esc(p.url)}" aria-describedby="p-url-err"><p class="field__err" id="p-url-err"></p></div>`
          : `
            <div class="field"><label for="p-price">${p.type === "service" ? "Harga mulai dari (Rp)" : "Harga (Rp)"}</label><input id="p-price" name="price" inputmode="numeric" value="${p.price ?? ""}" aria-describedby="p-price-err"><p class="field__err" id="p-price-err"></p></div>
            <div class="field"><label for="p-was">Harga sebelum diskon (Rp)</label><input id="p-was" name="priceWas" inputmode="numeric" value="${p.priceWas ?? ""}" aria-describedby="p-was-hint p-was-err"><p class="field__hint" id="p-was-hint">Opsional. Isi hanya dengan harga yang benar-benar pernah berlaku.</p><p class="field__err" id="p-was-err"></p></div>
`}
          <div class="field"><label for="p-status">Status</label><select id="p-status" name="status">${Object.entries(PSTATUS).map(([k, t]) => opt(k, t, p.status)).join("")}</select></div>
          <div class="field field--full"><label for="p-desc">Deskripsi</label><textarea id="p-desc" name="desc" rows="4">${esc(p.desc)}</textarea></div>
          <div class="field field--full"><label for="p-img">Foto</label><input id="p-img" name="image" type="file" accept="image/*"><p class="field__hint">Rasio 4:3. Di versi desain foto tidak diunggah ke server.</p></div>
        </div>
        <div class="modal__foot"><button class="btn btn--ghost" type="button" data-close>Batal</button><button class="btn btn--primary" type="submit">Simpan</button></div>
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
      if (!v("owner")) errs["p-owner"] = "Kreator atau penyedia wajib diisi.";
      if (!/^https?:\/\/\S+\.\S+/.test(v("url"))) errs["p-url"] = "Isi tautan lengkap, diawali https://";
    } else {
      if (!num("price")) errs["p-price"] = "Harga wajib diisi dengan angka.";
      if (num("priceWas") != null && num("priceWas") <= (num("price") || 0)) errs["p-was"] = "Harga sebelum diskon harus lebih besar dari harga sekarang.";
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
    Object.assign(p, {
      type, sub: v("sub"), title: v("title"), desc: v("desc"), status: v("status"),
      price: type === "affiliate" ? null : num("price"), priceWas: num("priceWas"), priceFrom: type === "service",
      owner: v("owner"), platform: v("platform"), url: v("url"),
    });
    if (!editing) data.products.unshift(p);
    save();
    $("form-dialog").close();
    route();
    $("product-msg").textContent = `${p.title} tersimpan di perangkat ini (pratinjau). Produk belum tampil di katalog sampai backend tersambung.`;
    $("panel-main").querySelector(`[data-edit="${CSS.escape(p.id)}"]`)?.focus();
  }
  $("form-dialog").addEventListener("click", (e) => {
    if (e.target === $("form-dialog") || e.target.closest("[data-close]")) $("form-dialog").close();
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
    if (t("[data-mtab]")) { mitraTab = t("[data-mtab]").dataset.mtab; route(); return $("panel-main").querySelector(`[data-mtab="${mitraTab}"]`).focus(); }
    if (t("[data-deliver]")) { PK.orders.setStatus(t("[data-deliver]").dataset.deliver, "ship"); route(); return $("panel-main").querySelector(".tab[aria-pressed='true'], .panel__title")?.focus(); }
    const ap = t("[data-approve]") || t("[data-reject]");
    if (ap) {
      const a = data.applicants.find((x) => x.id === (ap.dataset.approve || ap.dataset.reject));
      if (a) { a.status = ap.dataset.approve ? "approved" : "rejected"; save(); route(); $("panel-main").querySelector(".tab[aria-pressed='true']")?.focus(); }
      return;
    }
    if (t("#reset-demo") && confirm("Hapus keranjang, pesanan, dan data panel contoh di perangkat ini?")) {
      PK.resetDemo(); data = loadData(); route();
    }
  });
  $("panel-main").addEventListener("submit", (e) => {
    const f = e.target;
    if (f.id === "store-form") {
      e.preventDefault();
      const name = f.elements.name.value.trim();
      $("s-name-err").textContent = name ? "" : "Nama toko wajib diisi.";
      f.elements.name.setAttribute("aria-invalid", String(!name));
      if (!name) return f.elements.name.focus();
      data.store = { name, city: f.elements.city.value.trim(), desc: f.elements.desc.value.trim() };
      save();
      $("store-msg").textContent = "Tersimpan di perangkat ini (pratinjau).";
    }
  });

  // Pratinjau 3 peran: data dari peran lain berubah (mis. pesanan baru). Jangan ganggu saat mengetik atau formulir terbuka.
  window.addEventListener("pk:sync", () => {
    if (!data || session?.role !== ROLE || $("form-dialog").open || document.activeElement?.matches("input, textarea, select")) return;
    data = loadData();
    route();
  });
  $("draft").hidden = !D.site.draft;
  if (session?.role === ROLE) enter(); else renderGate();
})();
