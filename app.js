(() => {
  const PAGE_SIZE = 9;
  const $ = (id) => document.getElementById(id);
  const esc = (s = "") =>
    String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const rupiah = (n) =>
    new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);
  const norm = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

  // special: null | "diskon" | "terlaris" (dari tombol "Lihat semua" atau menu ≡)
  // store: id toko mitra yang sedang dibuka (multi-toko), null = semua
  // seller: null | "own" (pusatku.com) | "partner" (toko mitra), dipakai subkategori seperti Portofolio mitra
  const state = { type: "all", q: "", special: null, store: null, seller: null, sub: null, shown: PAGE_SIZE, item: null };
  const SELLER_LABEL = { own: "pusatku.com", partner: "mitra" };
  // Label kategori aktif, mis. "Produk Digital", "Portofolio mitra", "Jasa · Website"
  const subLabel = () => D.TYPES[state.type]?.subs?.find((x) => x.id === state.sub)?.label;
  const typeLabel = () => D.TYPES[state.type].label + (state.seller ? ` ${SELLER_LABEL[state.seller]}` : "") + (subLabel() ? ` · ${subLabel()}` : "");
  const hasSubPanel = (t) => !!(t.splitBySeller || t.subs?.length);
  const isMitraItem = (it) => !!it.store; // item dari toko mitra (produk mitra, portofolio mitra, dst.)
  let D, countByType, haystack, moduleByType, storeById = {};

  /* ---------- Diskon & terlaris: dihitung dari data, bukan label manual ---------- */
  const SECTION_SIZE = 4;
  const isDiscount = (it) => it.price != null && it.priceWas > it.price;
  const pctOff = (it) => Math.round((1 - it.price / it.priceWas) * 100);
  const isBest = (it) => it.bestseller === true;
  // Affiliate = kategori sendiri, khusus owner: rekomendasi pusatku.com yang dibeli di situs lain
  const isAffiliate = (it) => it.type === "affiliate";
  // Marketplace: iklan baris dari pengguna (mobil, motor, tanah, kos, dll.), tanpa keranjang
  const isClassified = (it) => !!D?.TYPES[it.type]?.classified;
  // Item habis: tidak tampil saat menjelajah, hanya muncul (abu) di hasil pencarian
  const isSoldOut = (it) => !!(it.status && D?.STATUS?.[it.status]?.disabled);
  // Bisa dibeli lewat keranjang pusatku.com (versi desain, hanya selama draf): harga pasti, bukan affiliate/aplikasi/convert
  const canCart = (it) => !!D?.site.draft && it.price != null && !isAffiliate(it) && !it.platforms?.length && !isSoldOut(it)
    && ["own", "partner", "service"].includes(it.type);
  const SPECIAL = {
    diskon: { title: "Sedang diskon", pill: "Diskon", test: isDiscount },
    terlaris: { title: "Terlaris", pill: "Terlaris", test: isBest },
  };
  // Item yang sudah tampil di seksi Diskon/Terlaris tidak diulang di "Item lainnya"
  let shownInSections = new Set();
  let rebrandOn = false;

  /* ---------- Data: inline (data.js) atau JSON dari site.dataUrl ---------- */
  async function loadData() {
    const base = window.PUSATKU;
    if (!base) throw new Error("data.js tidak termuat");
    if (!base.site.dataUrl) return base;
    const res = await fetch(base.site.dataUrl, { cache: "no-cache" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    return { ...base, ...(await res.json()) };
  }

  function showState(which) {
    for (const id of ["loading", "error", "empty"]) $(id).hidden = id !== which;
  }

  /* ---------- Aksi item ---------- */
  function actionFor(it) {
    const t = D.TYPES[it.type] || { actionLabel: "Buka", external: false };
    const st = it.status && D.STATUS[it.status];
    if (st?.disabled) return { disabled: true, label: st.label };
    // Produk mitra lewat tautan affiliate langsung menuju situs mitra (tidak lewat modul pusatku.com)
    // Item affiliate langsung menuju situs lain (tidak lewat modul pusatku.com)
    const external = t.external || isAffiliate(it);
    const mod = moduleByType[it.type];
    const reachable = it.url && (external || !mod || mod.live);
    if (!reachable) return { disabled: true, label: "Segera hadir" };
    const label = isAffiliate(it) && it.platform ? `Beli di ${it.platform}` : t.actionLabel;
    return { disabled: false, label: label + (external ? " ↗" : ""), href: it.url, external, sponsored: isAffiliate(it) };
  }

  function priceHTML(it) {
    if (isDiscount(it)) return `<span class="price">
      <s class="price__was"><span class="sr-only">Harga sebelum diskon </span>${rupiah(it.priceWas)}</s>
      <span class="sr-only">Harga sekarang </span>${rupiah(it.price)}</span>`;
    if (isClassified(it) && it.price != null) return `<span class="price">${rupiah(it.price)}${it.priceUnit ? `<small class="price__unit">${esc(it.priceUnit)}</small>` : ""}${it.negotiable ? ` <small class="price__unit">· bisa nego</small>` : ""}</span>`;
    if (it.price != null) return `<span class="price">${rupiah(it.price)}</span>`;
    if (it.priceFrom != null) return `<span class="price"><small>mulai dari</small>${rupiah(it.priceFrom)}</span>`;
    if (isAffiliate(it)) return `<span class="price--none">Harga di ${esc(it.platform || "situs penyedia")}</span>`;
    if (it.platforms?.length) return `<span class="price--none">${esc(it.platforms.map((p) => PLATFORMS[p.os]?.short || p.os).join(" · "))}</span>`;
    return `<span></span>`;
  }

  /* ---------- Marketplace: aksi di detail iklan ----------
     Kendaraan & properti (sub meetOnly): wajib bertemu langsung, tanpa Rekening Bersama.
     Barang lain (fashion, elektronik, dll.): boleh bertemu langsung atau lewat Rekening Bersama. */
  const isMeetOnly = (it) => !!D.TYPES[it.type]?.subs?.find((x) => x.id === it.sub)?.meetOnly;
  const segitigaHTML = () => `<div class="warn" role="note">
      <p class="warn__title">${icon("shield")}<span>Waspada penipuan segitiga</span></p>
      <p>Penipu berpura-pura menjadi penjual kepada Anda, dan menjadi pembeli kepada pemilik asli barang. Anda diminta mentransfer ke rekening pemilik asli, lalu barangnya diambil penipu.</p>
      <ul>
        <li>Bicara, bertemu, dan bayar hanya dengan orang yang benar-benar memegang barangnya.</li>
        <li>Jangan mau diarahkan pihak lain ("saudara saya yang serahkan", "transfer ke rekening ini").</li>
        <li>Pastikan nama di rekening, dokumen barang, dan KTP penjual sama.</li>
      </ul>
    </div>`;
  function classifiedActionsHTML(it) {
    const chat = `<button class="btn btn--primary" type="button" data-chat="${esc(it.id)}">${icon("chat")}<span>Chat ${esc(chatPartner(it))}</span></button>`;
    if (isMeetOnly(it)) return `
      <div class="buy-row">${chat}</div>
      <div class="tips">
        <p class="tips__title">Wajib bertemu langsung dengan penjual</p>
        <p>Transaksi kendaraan dan properti di pusatku.com dilakukan dengan bertemu langsung. Rekening Bersama tidak melayani kategori ini.</p>
        <ul>
          <li>Lihat dan periksa ${it.sub === "mobil" || it.sub === "motor" ? "kendaraan" : "lokasinya"} langsung, bersama orang yang Anda percaya.</li>
          <li>Cocokkan nama di ${it.sub === "mobil" || it.sub === "motor" ? "BPKB dan STNK" : "sertifikat atau surat kepemilikan"} dengan KTP penjual.</li>
          <li>Bayar langsung ke pemilik saat bertemu, setelah dokumen diperiksa. Jangan transfer uang muka sebelum bertemu.</li>
          <li>Bertemu di tempat ramai atau di lokasi barang, pada siang hari.</li>
        </ul>
      </div>
      ${segitigaHTML()}`;
    return `
      <div class="buy-row">${chat}
        <a class="btn btn--outline" href="?hal=rekber&amp;item=${esc(it.id)}">${icon("shield")}<span>Bayar lewat rekening bersama</span></a>
      </div>
      <div class="tips">
        <p class="tips__title">Pastikan bertemu penjual atau pakai Rekening Bersama</p>
        <ul>
          <li>Bertemu langsung: periksa barangnya dulu, baru bayar.</li>
          <li>Tidak bisa bertemu: bayar lewat Rekening Bersama pusatku.com. Dana ditahan sampai Anda menerima barangnya.</li>
          <li>Jangan transfer ke rekening pribadi penjual sebelum barang diterima.</li>
        </ul>
      </div>
      ${segitigaHTML()}`;
  }

  /* ---------- Aplikasi: satu tombol per platform ---------- */
  const PLATFORMS = {
    android: { label: "Google Play", short: "Android", sub: "Android", icon: "phone" },
    ios: { label: "App Store", short: "iOS", sub: "iPhone dan iPad", icon: "phone" },
    macos: { label: "macOS", short: "macOS", sub: "Mac", icon: "laptop" },
    windows: { label: "Windows", short: "Windows", sub: "PC Windows", icon: "laptop" },
    linux: { label: "Linux", short: "Linux", sub: "Linux", icon: "laptop" },
    web: { label: "Versi web", short: "Web", sub: "Buka di browser", icon: "globe" },
  };
  // Satu aplikasi, banyak perangkat: tombol dikelompokkan per jenis perangkat (HP, komputer, web)
  const PF_GROUPS = [
    { label: "HP dan tablet", os: ["android", "ios"] },
    { label: "Komputer", os: ["macos", "windows", "linux"] },
    { label: "Tanpa instal", os: ["web"] },
  ];
  function platformsHTML(it) {
    const row = (p) => {
      const pf = PLATFORMS[p.os] || { label: p.os, sub: "", icon: "link" };
      const inner = `${icon(pf.icon)}<span class="pf__text"><span class="pf__label">${esc(pf.label)}</span><span class="pf__sub">${esc(p.url ? pf.sub : "Segera hadir")}</span></span>`;
      return p.url
        ? `<li><a class="pf" href="${esc(p.url)}" target="_blank" rel="noopener">${inner}<span class="sr-only"> (tab baru)</span>${icon("link")}</a></li>`
        : `<li><span class="pf pf--soon" aria-disabled="true">${inner}</span></li>`;
    };
    const known = PF_GROUPS.flatMap((g) => g.os);
    const groups = PF_GROUPS.map((g) => ({ label: g.label, items: it.platforms.filter((p) => g.os.includes(p.os)) }))
      .concat([{ label: "Lainnya", items: it.platforms.filter((p) => !known.includes(p.os)) }])
      .filter((g) => g.items.length);
    const anyLive = it.platforms.some((p) => p.url);
    return `<p class="detail__note">${anyLive ? "Pilih perangkat Anda. Tautan membuka toko aplikasi atau situs unduhan di tab baru." : "Aplikasi ini belum bisa diunduh. Tautannya sedang disiapkan."}</p>
      ${groups.map((g) => `<div class="pf-group">
        <p class="pf-group__label">${esc(g.label)}</p>
        <ul class="pf-list" aria-label="Unduh untuk ${esc(g.label)}">${g.items.map(row).join("")}</ul>
      </div>`).join("")}`;
  }

  /* ---------- Chat di dalam pusatku.com (seperti marketplace) ----------
     Produk pusatku.com → chat dengan pusatku.com. Produk mitra → chat dengan toko itu.
     Affiliate tidak diberi chat: transaksinya terjadi di situs lain.
     Belum ada backend: jendela chat meminta pengunjung masuk lebih dulu. */
  function chatPartner(it) {
    if (isClassified(it)) return it.owner || "pengiklan";
    const store = isMitraItem(it) ? storeById[it.store] : null;
    return store ? store.name : "pusatku.com";
  }
  function chatButtonHTML(it) {
    if (isAffiliate(it) || isClassified(it)) return ""; // iklan: tombol chat sudah jadi aksi utama
    return `<button class="btn btn--wide btn--chat" type="button" data-chat="${esc(it.id)}">${icon("chat")}<span>Chat ${esc(chatPartner(it))}</span></button>`;
  }

  /* Chat dua arah: satu kotak masuk untuk semua akun. Tiap percakapan punya peran "saya":
     buyer = saya pembeli (lawan bicara: penjual), seller = saya penjual/mitra (lawan bicara: pembeli).
     Belum ada backend: percakapan contoh hanya ditampilkan selama site.draft = true. */
  let chatOpener = null;
  let chatThreads = [];
  let chatRole = "all";
  let chatActive = null;
  function demoThreads() {
    if (!D.site.draft) return [];
    const mitra = D.ITEMS.find((i) => i.type === "partner");
    const own = D.ITEMS.find((i) => i.type === "own");
    const t = [];
    if (mitra) t.push({ id: "demo-1", demo: true, role: "buyer", with: chatPartner(mitra), itemId: mitra.id, msgs: [
      { me: true, text: `Halo, apakah "${mitra.title}" masih tersedia?` },
      { me: false, text: "[Contoh balasan penjual] Masih tersedia. Silakan pesan lewat tombol Beli di pusatku.com supaya pembayaran Anda terlindungi." },
    ] });
    if (own) t.push({ id: "demo-2", demo: true, role: "seller", with: "[Nama pembeli]", itemId: own.id, msgs: [
      { me: false, text: `[Contoh pertanyaan pembeli] Apakah "${own.title}" bisa dipakai di HP?` },
      { me: true, text: "[Contoh balasan Anda sebagai penjual]" },
    ] });
    return t;
  }
  const initial = (name) => (String(name).replace(/[^A-Za-z0-9]/g, "")[0] || "?").toUpperCase();
  function renderChatList() {
    const list = chatThreads.filter((t) => chatRole === "all" || t.role === chatRole);
    document.querySelectorAll("[data-role]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.role === chatRole)));
    $("chat-list").innerHTML = list.length
      ? list.map((t) => {
          const it = D.ITEMS.find((i) => i.id === t.itemId);
          const last = t.msgs[t.msgs.length - 1];
          return `<li><button class="chat__conv" type="button" data-thread="${esc(t.id)}" aria-current="${t.id === chatActive}">
            <span class="chat__avatar" aria-hidden="true">${esc(initial(t.with))}</span>
            <span class="chat__conv-text">
              <span class="chat__conv-name">${esc(t.with)}${t.demo ? ` <span class="chat__tag">Contoh</span>` : ""}</span>
              <span class="chat__conv-meta">${t.role === "buyer" ? "Anda pembeli" : "Anda penjual"}${it ? ` · ${esc(it.title)}` : ""}</span>
              <span class="chat__conv-last">${last ? esc(last.text) : "Belum ada pesan"}</span>
            </span>
          </button></li>`;
        }).join("")
      : `<li class="chat__none">${chatRole === "seller" ? "Belum ada chat dari pembeli. Chat dari pembeli produk Anda akan muncul di sini." : "Belum ada percakapan."}</li>`;
  }
  function renderChatPane() {
    const t = chatThreads.find((x) => x.id === chatActive);
    $("chat-layout").classList.toggle("is-thread", !!t);
    if (!t) {
      $("chat-pane-title").textContent = "Pilih percakapan";
      $("chat-pane-sub").textContent = "";
      $("chat-item").hidden = true;
      $("chat-thread").innerHTML = `<p class="chat__empty">Pilih percakapan di daftar, atau mulai chat dari halaman produk.</p>`;
      return;
    }
    const it = D.ITEMS.find((i) => i.id === t.itemId);
    $("chat-pane-title").textContent = t.with;
    $("chat-pane-sub").textContent = t.role === "buyer" ? "Anda sebagai pembeli" : "Anda sebagai penjual";
    $("chat-item").hidden = !it;
    if (it) $("chat-item").innerHTML = `${it.image ? `<img src="${esc(it.image)}" alt="" width="64" height="48">` : ""}
      <div><p class="chat__item-title">${esc(it.title)}</p>${priceHTML(it)}</div>`;
    $("chat-thread").innerHTML = (t.demo ? `<p class="chat__demo">Contoh tampilan percakapan (versi draf)</p>` : "") +
      (t.msgs.length
        ? t.msgs.map((m) => `<p class="msg ${m.me ? "msg--me" : "msg--them"}"><span class="sr-only">${m.me ? "Anda" : esc(t.with)}: </span>${esc(m.text)}</p>`).join("")
        : `<p class="chat__empty">Mulai percakapan dengan ${esc(t.with)} tentang produk ini. Tanyakan isi file, format, atau lisensi sebelum membeli.</p>`);
  }
  // Dibuka dari header (tanpa item) atau dari tombol "Chat …" di detail produk (dengan item)
  function openChat(itemId = null) {
    chatOpener = document.activeElement;
    chatThreads = demoThreads();
    chatRole = "all";
    chatActive = null;
    if (itemId) {
      const it = D.ITEMS.find((i) => i.id === itemId);
      if (it) {
        const who = chatPartner(it);
        let t = chatThreads.find((x) => x.role === "buyer" && x.itemId === it.id);
        if (!t) { t = { id: "baru-" + it.id, role: "buyer", with: who, itemId: it.id, msgs: [] }; chatThreads.unshift(t); }
        chatActive = t.id;
      }
    }
    renderChatList();
    renderChatPane();
    $("chat").showModal();
  }

  // Tombol aksi hanya muncul di jendela detail, bukan di kartu
  function actionButtonHTML(it) {
    if (it.platforms?.length) return platformsHTML(it);
    if (isClassified(it)) return classifiedActionsHTML(it);
    if (canCart(it)) {
      const store = storeById[it.store];
      return `${it.store ? `<p class="detail__note">Produk dari ${esc(store ? store.name : "toko mitra")}, mitra pusatku.com. Pembayaran lewat pusatku.com, dan file atau aksesnya diserahkan oleh toko tersebut.</p>` : ""}
        <div class="buy-row">
          <a class="btn btn--primary" href="?hal=checkout&amp;beli=${esc(it.id)}">Beli sekarang</a>
          <button class="btn btn--outline" type="button" data-add-cart="${esc(it.id)}">Masukkan keranjang</button>
        </div>
        <p class="detail__added" id="cart-msg" role="status"></p>`;
    }
    const a = actionFor(it);
    if (a.disabled) {
      const note = a.label === "Segera hadir" ? "Item ini belum bisa dibeli. Halaman tokonya sedang disiapkan." : "Stok item ini sedang habis.";
      return `<p class="detail__note">${esc(note)}</p><button class="btn btn--wide" type="button" disabled>${esc(a.label)}</button>`;
    }
    const ext = a.external ? ` target="_blank" rel="${a.sponsored ? "sponsored " : ""}noopener"` : "";
    const store = storeById[it.store];
    const note = isAffiliate(it)
      ? `Ini tautan affiliate ke ${it.platform ? `halaman ${it.owner || "kreator"} di ${it.platform}` : `situs ${it.owner || "penyedia"}`} (tab baru). Pembelian, pembayaran, dan bantuan pembeli diurus di sana. pusatku.com mendapat komisi kecil tanpa biaya tambahan untuk Anda.`
      : it.type === "partner"
        ? `Produk dari ${store ? store.name : "toko mitra"}, mitra pusatku.com. Pembayaran lewat pusatku.com, dan file atau aksesnya diserahkan oleh toko tersebut.`
        : "";
    return `${note ? `<p class="detail__note">${esc(note)}</p>` : ""}
      <a class="btn btn--wide ${a.external ? "btn--outline" : "btn--primary"}" href="${esc(a.href)}"${ext}>${esc(a.label)}${a.external ? '<span class="sr-only"> (tab baru)</span>' : ""}</a>`;
  }

  function labelsHTML(it) {
    const t = D.TYPES[it.type] || { label: it.type };
    const st = it.status && D.STATUS[it.status];
    return `<div class="card__labels">
        <span class="badge">${esc(t.label)}</span>
        ${isDiscount(it) ? `<span class="badge badge--hemat">Hemat ${pctOff(it)}%</span>` : ""}
        ${isBest(it) ? `<span class="badge badge--best">Terlaris</span>` : ""}
        ${st ? `<span class="badge badge--status">${esc(st.label)}</span>` : ""}
      </div>`;
  }

  /* ---------- Pembeda penjual: produk pusatku.com vs produk mitra ----------
     Produk sendiri: lambang "p" navy + "Dijual oleh pusatku.com" (dan lambang di pojok foto).
     Produk mitra: ikon toko abu + "Dijual oleh [mitra] · Mitra". Tanpa warna baru. */
  const MARK = `<svg class="seller__mark" aria-hidden="true" viewBox="0 0 64 64" width="16" height="16"><rect x="14" y="14" width="8" height="40" rx="4" fill="currentColor"/><circle cx="33" cy="27" r="11" fill="none" stroke="currentColor" stroke-width="8"/><circle cx="33" cy="27" r="3.5" fill="currentColor"/></svg>`;
  const isOwn = (it) => it.type !== "partner" && !isMitraItem(it) && !isClassified(it);
  const OWN_VERB = { service: "Dikerjakan oleh", convert: "Dilayani oleh", portfolio: "Karya", app: "Dibuat oleh" };
  function sellerHTML(it, detail = false) {
    if (isClassified(it)) {
      return `<p class="seller">${icon("user")}<span>Iklan dari <strong>${esc(it.owner || "pengguna")}</strong>${it.location ? ` · ${esc(it.location)}` : ""}</span></p>`;
    }
    // Affiliate: dipilih pusatku.com (lambang p), tapi dibeli di situs kreator/penyedia
    // (mis. karya kreator di Lynk.id). owner = nama kreator/penyedia, platform = situs tempat membeli.
    if (isAffiliate(it)) {
      const who = esc(it.owner || "penyedia");
      const where = it.platform ? ` di ${esc(it.platform)}` : "";
      return `<p class="seller seller--own">${MARK}<span>Rekomendasi <strong>pusatku.com</strong> · ${it.platform ? "karya" : "dari"} ${who}${where}</span></p>`;
    }
    if (isOwn(it)) {
      const verb = OWN_VERB[it.type] || (detail ? "Dijual langsung oleh" : "Dijual oleh");
      return `<p class="seller seller--own">${MARK}<span>${verb} <strong>pusatku.com</strong></span></p>`;
    }
    // Multi-toko: nama toko bisa diklik untuk melihat semua produk toko itu
    const st = storeById[it.store];
    const name = st ? st.name : (it.owner || "Toko mitra");
    const btn = st
      ? `<button class="seller__store" type="button" data-store="${esc(st.id)}" aria-label="Lihat semua produk ${esc(name)}">${esc(name)}</button>`
      : `<strong>${esc(name)}</strong>`;
    const verb = it.type === "portfolio" ? "Karya toko" : detail ? "Dijual oleh toko" : "Toko";
    return `<p class="seller seller--partner">${icon("store")}<span>${verb} ${btn} · Mitra</span></p>`;
  }

  // Seluruh kartu bisa diklik: tombol judul diregangkan menutupi kartu (pola "stretched link")
  function cardHTML(it, pick = false) {
    const soldout = isSoldOut(it);
    return `<article class="card${pick ? " card--pick" : ""}${soldout ? " card--soldout" : ""}">
      ${it.image ? `<img class="card__img" src="${esc(it.image)}" alt="" width="400" height="300" loading="lazy" decoding="async">` : ""}
      ${it.image && isOwn(it) && !isAffiliate(it) ? `<span class="card__mark" title="Produk resmi pusatku.com">${MARK}<span class="sr-only">Produk resmi pusatku.com</span></span>` : ""}
      ${labelsHTML(it)}
      <h3><button class="card__open" type="button" data-item="${esc(it.id)}">${esc(it.title)}</button></h3>
      ${sellerHTML(it)}
      <p class="card__summary">${esc(it.summary)}</p>
      <div class="card__foot">${priceHTML(it)}<span class="card__more" aria-hidden="true">Lihat detail</span></div>
    </article>`;
  }

  /* ---------- Escrow (rekening bersama) untuk produk toko mitra ---------- */
  function escrowHTML() {
    const e = D.site.escrow;
    if (!e) return "";
    return `<section class="escrow" aria-labelledby="escrow-title">
      <p class="escrow__title" id="escrow-title">${icon("shield")}<span>${esc(e.title)}</span></p>
      <ol class="escrow__steps">${(e.steps || []).map((s) => `<li>${esc(s)}</li>`).join("")}</ol>
      ${e.note ? `<p class="escrow__note">${esc(e.note)}</p>` : ""}
    </section>`;
  }

  /* ---------- Jendela detail item ---------- */
  function openDetail(id, push = true) {
    const it = D.ITEMS.find((i) => i.id === id);
    if (!it) return;
    const desc = it.description || it.summary;
    $("detail-body").innerHTML = `
      ${it.image
        ? `<img class="detail__img" src="${esc(it.image)}" alt="${esc(it.imageAlt || it.title)}" width="800" height="600">`
        : `<div class="detail__img detail__img--empty" role="img" aria-label="Foto belum tersedia">Foto belum tersedia</div>`}
      <div class="detail__content">
        ${labelsHTML(it)}
        <h2 class="detail__title" id="detail-title">${esc(it.title)}</h2>
        ${sellerHTML(it, true)}
        ${D.TYPES[it.type]?.ownerNote ? `<p class="detail__note">${esc(D.TYPES[it.type].ownerNote)}</p>` : ""}
        ${it.attrs?.length ? `<dl class="attrs">${it.attrs.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>` : ""}
        <div class="detail__desc">${desc.split(/\n{2,}/).map((p) => `<p>${esc(p)}</p>`).join("")}</div>
        ${it.platforms?.length && it.price == null ? "" : `<div class="detail__buy">${priceHTML(it)}</div>`}
        ${it.type === "partner" && !isAffiliate(it) ? escrowHTML() : ""}
        ${actionButtonHTML(it)}
        ${chatButtonHTML(it)}
      </div>`;
    if (!$("detail").open) $("detail").showModal();
    $("detail").scrollTop = 0;
    state.item = id;
    if (push) syncURL();
  }
  function closeDetail() { if ($("detail").open) $("detail").close(); }

  /* ---------- Bagian statis ---------- */
  function renderStatic() {
    const { site, TYPES, MODULES, ITEMS } = D;
    $("draft").hidden = !site.draft;
    $("owner-foot").textContent = site.owner;
    $("legal").innerHTML = (site.legal || []).filter((r) => r.value)
      .map((r) => `<div><dt>${esc(r.label)}</dt><dd>${esc(r.value)}</dd></div>`).join("");
    $("intro").textContent = site.intro;
    if (site.contactUrl) {
      $("contact-btn").href = site.contactUrl;
      $("contact-btn").textContent = site.contactLabel || "Kontak";
      $("contact-btn").hidden = false;
    }

    // Blok rebranding: kata "pusatku.com" di judul diberi gaya logo
    const rb = site.rebrand || {};
    $("rebrand-title").innerHTML = esc(rb.title || "")
      .replace(/pusatku(\.com)?/, '<span class="rebrand__name">pusat<span>ku</span><span class="logo__tld">.com</span></span>');
    $("rebrand-lead").textContent = rb.lead || "";
    $("rebrand-lead").hidden = !rb.lead;
    $("rebrand-text").textContent = rb.text || "";
    $("rebrand-text").hidden = !rb.text;
    // Poin kepercayaan: hanya hal yang memang benar di situs ini (lihat data.js)
    $("rebrand-points").innerHTML = (rb.points || []).map((p) =>
      `<li>${icon(p.icon)}<span>${esc(p.text.replace("{owner}", site.owner))}</span></li>`).join("");
    $("rebrand-points").hidden = !(rb.points || []).length;
    rebrandOn = !!rb.title;

    const live = MODULES.filter((m) => m.live);
    // Footer hanya menautkan modul yang sudah aktif. Bagian halaman sudah ada di menu ≡.
    $("footnav").innerHTML = live.map((m) => `<a href="${esc(m.url)}">${esc(m.name)}</a>`).join("");
    $("footnav").hidden = live.length === 0;

    // Seksi Diskon & Terlaris: maks. 4 item masing-masing. Item diskon yang juga terlaris cukup tampil di Diskon.
    const diskonAll = ITEMS.filter((it) => isDiscount(it) && !isSoldOut(it));
    const terlarisAll = ITEMS.filter((it) => isBest(it) && !isSoldOut(it));
    const diskonShown = diskonAll.slice(0, SECTION_SIZE);
    const terlarisShown = terlarisAll.filter((it) => !diskonShown.includes(it)).slice(0, SECTION_SIZE);
    shownInSections = new Set([...diskonShown, ...terlarisShown].map((it) => it.id));
    $("diskon-list").innerHTML = diskonShown.map((it) => cardHTML(it, true)).join("");
    $("terlaris-list").innerHTML = terlarisShown.map((it) => cardHTML(it, true)).join("");
    // "Lihat semua" hanya muncul bila ada item yang belum tampil di seksi
    document.querySelector('[data-show="diskon"]').hidden = diskonAll.length <= diskonShown.length;
    document.querySelector('[data-show="terlaris"]').hidden = terlarisAll.length <= terlarisShown.length;

    renderPageLinks(diskonShown.length > 0, terlarisShown.length > 0);
  }

  /* ---------- Ikon menu samping (garis 1,75px, dipilih per arti kategori) ---------- */
  const PATHS = {
    grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1"/>',
    download: '<path d="M12 4v11m0 0l-4.5-4.5M12 15l4.5-4.5M5 19h14"/>',
    box: '<path d="M4 7.5L12 4l8 3.5v9L12 20l-8-3.5z"/><path d="M4 7.5l8 3.5 8-3.5M12 11v9"/>',
    store: '<path d="M4 9l1.5-5h13L20 9M4 9h16M4 9a2.7 2.7 0 005.3 0 2.7 2.7 0 005.4 0A2.7 2.7 0 0020 9M5.5 12v8h13v-8M10 20v-5h4v5"/>',
    tool: '<path d="M14.5 5.5a4 4 0 00-5 5L4 16l4 4 5.5-5.5a4 4 0 005-5l-2.5 2.5-2.5-.5-.5-2.5z"/>',
    swap: '<path d="M7 4L4 7l3 3M4 7h13M17 20l3-3-3-3M20 17H7"/>',
    link: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5"/>',
    briefcase: '<rect x="3.5" y="7.5" width="17" height="12" rx="1.5"/><path d="M9 7.5V5.5a1 1 0 011-1h4a1 1 0 011 1v2M3.5 13h17"/>',
    megaphone: '<path d="M4 10v4h3l6 4V6L7 10z"/><path d="M16.5 9a4 4 0 010 6M19 6.5a7.5 7.5 0 010 11"/>',
    tag: '<path d="M4 4h7l9 9-7 7-9-9z"/><circle cx="8.5" cy="8.5" r="1.2"/>',
    percent: '<path d="M18 6L6 18"/><circle cx="7.5" cy="7.5" r="2.5"/><circle cx="16.5" cy="16.5" r="2.5"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
    phone: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>',
    laptop: '<rect x="5" y="5" width="14" height="10" rx="1.5"/><path d="M3 19h18"/>',
    globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.6 2.5 14.4 0 17M12 3.5c-2.5 2.6-2.5 14.4 0 17"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20a7.5 7.5 0 0115 0"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    shield: '<path d="M12 3.5l7 2.8v5.2c0 4.3-2.9 7.6-7 9-4.1-1.4-7-4.7-7-9V6.3z"/><path d="M8.8 12l2.2 2.2 4.2-4.4"/>',
    trend: '<path d="M4 17l5-5 4 4 7-7M14 9h6v6"/>',
    compass: '<circle cx="12" cy="12" r="8"/><path d="M15 9l-1.8 4.2L9 15l1.8-4.2z"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>',
    chat: '<path d="M5 5h14v10H10l-4 4v-4H5z"/>',
  };
  const icon = (name) =>
    `<svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${PATHS[name] || PATHS.tag}</svg>`;

  /* ---------- Menu samping: kategori (otomatis dari TYPES) + halaman ---------- */
  function renderChips() {
    // "Beranda" (di atas menu) menggantikan "Semua": aktif bila tidak ada filter apa pun
    const all = Object.entries(D.TYPES).filter(([k]) => countByType[k]).map(([k, t]) => [k, t, countByType[k]]);
    // Kategori dengan subkategori (subs, splitBySeller) membuka panel sub, ditandai panah ›
    $("chips").innerHTML = all.map(([k, t, n]) => {
      const hasSub = hasSubPanel(t);
      return `<li><button type="button" class="chip" data-type="${k}" aria-current="${state.type === k}"${hasSub ? ` data-has-sub aria-expanded="${subOpenType === k}" aria-controls="drawer-sub"` : ""}>
        ${icon(t.icon)}<span>${esc(t.label)}</span><span class="n">${n}<span class="sr-only"> item</span></span>
        ${hasSub ? `<svg class="chip__more" aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>` : ""}
      </button></li>`;
    }).join("") +
      // Rekening Bersama: layanan, bukan kategori item. Membuka halamannya sendiri (?hal=rekber)
      `<li><a class="chip" href="?hal=rekber" ${state.page === "rekber" ? 'aria-current="true"' : ""}>${icon("shield")}<span>Rekening Bersama</span></a></li>`;

    const parts = [];
    if (state.store && storeById[state.store]) parts.push(storeById[state.store].name);
    if (state.special) parts.push(SPECIAL[state.special].pill);
    if (state.type !== "all") parts.push(typeLabel());
    $("active-filter").hidden = parts.length === 0;
    if (parts.length) {
      const label = parts.join(" · ");
      $("clear-filter").textContent = label;
      $("clear-filter").setAttribute("aria-label", `Hapus filter ${label}`);
    }
  }

  /* ---------- Panel subkategori: "… pusatku.com" dan "… mitra" (dirinci per toko) ---------- */
  let subOpenType = null;
  function openSub(type) {
    const t = D.TYPES[type];
    const items = D.ITEMS.filter((it) => it.type === type && !isSoldOut(it));
    const own = items.filter((it) => !isMitraItem(it));
    const mitra = items.filter(isMitraItem);
    const row = (attrs, label, n, cls = "sub__heading") =>
      `<button type="button" class="${cls}" ${attrs}><span>${esc(label)}</span><span class="n">${n}<span class="sr-only"> item</span></span></button>`;
    $("drawer-sub-title").textContent = t.label;
    // Jenis (subs): hanya yang punya item, supaya tidak ada pilihan yang berujung kosong
    const subs = (t.subs || []).map((x) => [x, items.filter((it) => it.sub === x.id).length]).filter(([, n]) => n);
    $("drawer-sub-body").innerHTML = `
      ${row(`data-sub-type="${type}"`, `Lihat semua ${t.label.toLowerCase()}`, items.length, "sub__all")}
      ${subs.length ? `<div class="sub__group">
        <p class="sub__label">Jenis</p>
        ${subs.map(([x, n]) => row(`data-sub-type="${type}" data-sub-key="${esc(x.id)}"`, x.label, n, "sub__heading")).join("")}
      </div>` : ""}
      ${t.splitBySeller ? `<div class="sub__group">
        ${row(`data-sub-type="${type}" data-sub-seller="own"`, `${t.label} pusatku.com`, own.length, "sub__heading")}
      </div>
      <div class="sub__group">
        ${row(`data-sub-type="${type}" data-sub-seller="partner"`, `${t.label} mitra`, mitra.length, "sub__heading")}
      </div>` : ""}`;
    subOpenType = type;
    $("drawer-sub").hidden = false;
    $("drawer").classList.add("has-sub");
    renderChips();
    $("drawer-sub-body").querySelector("button")?.focus();
  }
  function closeSub(focusChip = true) {
    if (!subOpenType) return;
    const type = subOpenType;
    subOpenType = null;
    $("drawer-sub").hidden = true;
    $("drawer").classList.remove("has-sub");
    renderChips();
    if (focusChip) $("chips").querySelector(`[data-type="${type}"]`)?.focus();
  }

  function renderPageLinks(hasDiskon, hasTerlaris) {
    const links = [];
    if (hasDiskon) links.push(["#diskon", "Sedang diskon", "percent"]);
    if (hasTerlaris) links.push(["#terlaris", "Terlaris", "trend"]);
    if (D.site.contactUrl) links.push([D.site.contactUrl, D.site.contactLabel || "Kontak", "chat"]);
    $("page-links").innerHTML = links.map(([href, label, ic]) =>
      `<li><a class="drawer__item" href="${esc(href)}">${icon(ic)}<span>${esc(label)}</span></a></li>`).join("");
    $("page-group").hidden = links.length === 0;
  }

  /* ---------- Tema Terang/Gelap (disimpan di perangkat pengunjung) ---------- */
  function applyTheme(t, save) {
    document.documentElement.dataset.theme = t;
    document.querySelectorAll("[data-theme-set]").forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.themeSet === t)));
    if (save) { try { localStorage.setItem("pusatku-theme", t); } catch (e) { /* mode privat: tetap jalan, tidak tersimpan */ } }
  }
  applyTheme(document.documentElement.dataset.theme || "light", false);
  document.querySelectorAll("[data-theme-set]").forEach((b) =>
    b.addEventListener("click", () => applyTheme(b.dataset.themeSet, true)));

  function openDrawer() {
    $("drawer").showModal();
    $("menu-btn").setAttribute("aria-expanded", "true");
    $("drawer").querySelector('.chip[aria-current="true"]')?.focus();
  }
  // Ke mana fokus setelah menu tertutup: default tombol ≡ (Safari tidak memberi fokus ke tombol saat diklik)
  let focusAfterClose = null;
  function closeDrawer(target = null) {
    focusAfterClose = target;
    if ($("drawer").open) $("drawer").close();
  }

  /* ---------- Hasil ---------- */
  function filtering() { return state.type !== "all" || state.special !== null || state.store !== null || state.seller !== null || state.sub !== null || state.q.trim() !== ""; }

  function filtered() {
    const words = norm(state.q.trim()).split(/\s+/).filter(Boolean);
    const f = filtering();
    return D.ITEMS.filter((it) =>
      // item habis hanya muncul bila pengunjung mengetik pencarian
      (!isSoldOut(it) || words.length > 0) &&
      // tanpa filter, item yang sudah tampil di seksi Diskon/Terlaris tidak diulang
      (f || !shownInSections.has(it.id)) &&
      (!state.special || SPECIAL[state.special].test(it)) &&
      (!state.store || it.store === state.store) &&
      (!state.seller || (state.seller === "partner") === isMitraItem(it)) &&
      (!state.sub || it.sub === state.sub) &&
      (state.type === "all" || it.type === state.type) &&
      words.every((w) => haystack.get(it.id).includes(w))
    );
  }

  function render() {
    // Memilih kategori/toko dari menu ≡ saat berada di halaman keranjang/pesanan: kembali ke katalog
    if (state.page && filtering()) leavePage();
    const list = filtered();
    const f = filtering();
    const q = state.q.trim();

    $("rebrand").hidden = f || !rebrandOn;
    $("diskon").hidden = f || !$("diskon-list").children.length;
    $("terlaris").hidden = f || !$("terlaris-list").children.length;

    const store = state.store && storeById[state.store];
    // Saat membuka toko, nama toko sudah ada di kepala toko, jadi judul daftar cukup "Produk toko"
    const title = [store && "Produk toko", state.special && SPECIAL[state.special].title, state.type !== "all" && typeLabel()]
      .filter(Boolean).join(": ");
    // Kepala toko (multi-toko): nama, keterangan, kota
    $("store-head").hidden = !store || !!q;
    if (store) {
      $("store-name").textContent = store.name;
      $("store-desc").textContent = store.desc || "";
      $("store-meta").textContent = [store.city, "Mitra pusatku.com"].filter(Boolean).join(" · ");
    }
    $("results-title").textContent = q ? `Hasil untuk “${q}”` : title || "Item lainnya";
    $("results-count").textContent = `${list.length} item`;
    $("results").innerHTML = list.slice(0, state.shown).map((it) => cardHTML(it)).join("");
    showState(list.length ? null : "empty");

    const rest = list.length - state.shown;
    $("more").hidden = rest <= 0;
    $("more").textContent = `Tampilkan ${Math.min(rest, PAGE_SIZE)} item lagi`;

    renderChips();
    syncURL();
  }

  /* ---------- URL (?tampil=&tipe=&q=) supaya hasil filter bisa dibagikan ---------- */
  function syncURL() {
    if (state.page) return; // halaman alur beli punya alamatnya sendiri (?hal=…)
    const p = new URLSearchParams();
    if (state.store) p.set("toko", state.store);
    if (state.seller) p.set("penjual", state.seller === "own" ? "pusatku" : "mitra");
    if (state.sub) p.set("sub", state.sub);
    if (state.special) p.set("tampil", state.special);
    if (state.type !== "all") p.set("tipe", state.type);
    if (state.q.trim()) p.set("q", state.q.trim());
    if (state.item) p.set("item", state.item); // tautan detail item bisa dibagikan
    const qs = p.toString();
    history.replaceState(null, "", qs ? `?${qs}` : location.pathname);
  }
  function readURL() {
    const p = new URLSearchParams(location.search);
    const t = p.get("tipe");
    if (t && D.TYPES[t]) state.type = t;
    const s = p.get("tampil");
    if (s && SPECIAL[s]) state.special = s;
    const k = p.get("toko");
    if (k && storeById[k]) state.store = k;
    const pj = p.get("penjual");
    if (pj === "pusatku" || pj === "mitra") state.seller = pj === "mitra" ? "partner" : "own";
    const sb = p.get("sub");
    if (sb && D.TYPES[state.type]?.subs?.some((x) => x.id === sb)) state.sub = sb;
    state.q = p.get("q") || "";
    $("q").value = state.q;
  }

  /* ---------- Event ---------- */
  // Klik di mana pun pada kartu membuka detail (tombol judul diregangkan menutupi kartu)
  let detailOpener = null;
  document.querySelector("main").addEventListener("click", (e) => {
    const b = e.target.closest(".card__open");
    if (!b) return;
    detailOpener = b;
    openDetail(b.dataset.item);
  });
  $("detail-close").addEventListener("click", closeDetail);
  // Chat: dibuka dari tombol "Chat …" di detail (di atas jendela detail, lalu kembali ke detail saat ditutup)
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-chat]");
    if (b && D) openChat(b.dataset.chat);
  });
  $("chat-close").addEventListener("click", () => $("chat").close());
  $("chat").addEventListener("click", (e) => { if (e.target === $("chat")) $("chat").close(); });
  $("chat").addEventListener("close", () => {
    const back = ($("detail").open && $("detail").querySelector("[data-chat]")) || chatOpener;
    if (back?.isConnected) back.focus({ preventScroll: true });
  });
  $("inbox-btn").addEventListener("click", () => { if (D) openChat(); });
  $("chat-list").addEventListener("click", (e) => {
    const b = e.target.closest("[data-thread]");
    if (!b) return;
    chatActive = b.dataset.thread;
    renderChatList(); renderChatPane();
    $("chat-back").focus({ preventScroll: true });
  });
  document.querySelectorAll("[data-role]").forEach((b) => b.addEventListener("click", () => {
    chatRole = b.dataset.role; renderChatList();
  }));
  // Di HP hanya satu panel tampil: tombol kembali menampilkan daftar percakapan lagi
  $("chat-back").addEventListener("click", () => {
    chatActive = null; renderChatList(); renderChatPane();
    $("chat-list").querySelector(".chat__conv")?.focus();
  });
  $("chat-login").addEventListener("click", () => { $("chat").close(); openAuth($("login-btn"), "user"); });
  $("chat-form").addEventListener("submit", (e) => e.preventDefault()); // belum ada backend chat
  $("detail").addEventListener("click", (e) => { if (e.target === $("detail")) closeDetail(); });
  // Setelah ditutup: bersihkan URL dan kembalikan fokus ke kartu yang tadi dibuka (Safari tidak melakukannya sendiri)
  $("detail").addEventListener("close", () => {
    state.item = null; syncURL();
    if (detailOpener?.isConnected) detailOpener.focus({ preventScroll: true });
    detailOpener = null;
  });

  let timer;
  $("q").addEventListener("input", (e) => {
    if (!D) return;
    clearTimeout(timer);
    timer = setTimeout(() => { state.q = e.target.value; state.shown = PAGE_SIZE; render(); }, 120);
  });
  $("search-form").addEventListener("submit", (e) => { e.preventDefault(); $("jelajahi").scrollIntoView(); });
  $("chips").addEventListener("click", (e) => {
    const b = e.target.closest(".chip");
    if (!b || !b.dataset.type) return; // baris tautan (Rekening Bersama) dibiarkan berpindah halaman
    // Kategori bersubkategori: buka/tutup panel sub, bukan langsung memfilter
    if (b.hasAttribute("data-has-sub")) { subOpenType === b.dataset.type ? closeSub() : openSub(b.dataset.type); return; }
    state.type = b.dataset.type;
    state.seller = null; state.store = null; state.sub = null;
    state.shown = PAGE_SIZE;
    render();
    closeDrawer($("jelajahi")); // fokus & gulir ke daftar hasil
  });
  // Pilihan di panel subkategori: semua / jenis (sub) / pusatku.com / mitra. Toko tertentu dicari lewat katalog
  $("drawer-sub-body").addEventListener("click", (e) => {
    const b = e.target.closest("[data-sub-type]");
    if (!b) return;
    clearAll();
    state.type = b.dataset.subType;
    if (b.dataset.subSeller) state.seller = b.dataset.subSeller;
    if (b.dataset.subKey) state.sub = b.dataset.subKey;
    render();
    closeDrawer($("jelajahi"));
  });
  $("drawer-sub-back").addEventListener("click", () => closeSub());
  // Escape di panel sub: tutup panel sub dulu, bukan seluruh menu
  $("drawer").addEventListener("cancel", (e) => { if (subOpenType) { e.preventDefault(); closeSub(); } });
  // Nama merek pusatku.com (header, menu ≡, footer) = Beranda:
  // hapus semua filter dan pencarian, tutup jendela yang terbuka, lalu kembali ke atas tanpa memuat ulang halaman
  document.querySelectorAll("[data-home]").forEach((el) => el.addEventListener("click", (e) => {
    if (!D) return; // data belum siap: biarkan tautan memuat ulang halaman seperti biasa
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return; // buka di tab baru tetap bisa
    e.preventDefault();
    if (state.page) leavePage();
    clearAll(); render();
    for (const id of ["drawer", "detail", "auth"]) if ($(id).open) $(id).close();
    window.scrollTo({ top: 0 });
  }));
  $("menu-btn").addEventListener("click", () => { if (D) openDrawer(); });
  $("drawer-close").addEventListener("click", () => closeDrawer());
  // Escape ditangani <dialog> secara bawaan; semua cara menutup berakhir di sini
  $("drawer").addEventListener("close", () => {
    closeSub(false);
    $("menu-btn").setAttribute("aria-expanded", "false");
    const t = focusAfterClose || $("menu-btn");
    focusAfterClose = null;
    t.focus({ preventScroll: t === $("menu-btn") });
    if (t !== $("menu-btn")) t.scrollIntoView();
  });
  // Klik di backdrop (di luar panel) menutup menu
  $("drawer").addEventListener("click", (e) => { if (e.target === $("drawer")) closeDrawer(); });
  function clearAll() {
    state.type = "all"; state.special = null; state.store = null; state.seller = null; state.sub = null; state.q = ""; $("q").value = ""; state.shown = PAGE_SIZE;
  }
  // Klik nama toko (di kartu atau detail): tampilkan semua produk toko itu
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-store]");
    if (!b || !D) return;
    for (const id of ["detail", "drawer"]) if ($(id).open) $(id).close();
    clearAll(); state.store = b.dataset.store; render();
    $("jelajahi").focus({ preventScroll: true }); $("jelajahi").scrollIntoView();
  });
  // Tautan halaman: tutup menu; seksi Modul/Diskon/Terlaris hanya tampil tanpa filter, jadi filter dihapus dulu
  $("page-links").addEventListener("click", (e) => {
    const a = e.target.closest("a");
    if (!a) return;
    const hash = a.getAttribute("href");
    if (hash.startsWith("#") && state.page) { leavePage(); clearAll(); render(); }
    if (hash.startsWith("#") && filtering()) { clearAll(); render(); }
    closeDrawer(hash.startsWith("#") ? document.querySelector(hash) : null);
  });
  // "Lihat semua diskon/terlaris": tampilkan semua item dengan tanda itu di daftar hasil
  document.querySelectorAll("[data-show]").forEach((b) => b.addEventListener("click", () => {
    clearAll(); state.special = b.dataset.show; render();
    $("jelajahi").focus({ preventScroll: true }); $("jelajahi").scrollIntoView();
  }));
  // Panah atas/bawah berpindah antar baris menu
  $("drawer").addEventListener("keydown", (e) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const items = [...$("drawer").querySelectorAll(".chip, .drawer__item")];
    const i = items.indexOf(document.activeElement);
    if (i < 0) return;
    e.preventDefault();
    items[e.key === "ArrowDown" ? (i + 1) % items.length : (i - 1 + items.length) % items.length].focus();
  });
  $("clear-filter").addEventListener("click", () => {
    state.type = "all"; state.special = null; state.store = null; state.seller = null; state.sub = null; state.shown = PAGE_SIZE; render(); $("q").focus();
  });
  $("change-filter").addEventListener("click", () => { if (D) openDrawer(); });
  $("more").addEventListener("click", () => { state.shown += PAGE_SIZE; render(); });
  $("reset").addEventListener("click", () => { clearAll(); render(); $("q").focus(); });
  $("retry").addEventListener("click", init);
  document.addEventListener("keydown", (e) => {
    if (e.key === "/" && !/input|textarea|select/i.test(document.activeElement.tagName)) {
      e.preventDefault(); $("q").focus();
    }
  });

  /* ---------- Masuk: tampilan saja, belum tersambung ke backend ----------
     Hanya Google. Akun Google yang belum terdaftar otomatis menjadi akun baru
     (rencana: Supabase Auth, signInWithOAuth({ provider: "google" })).
     Saat backend siap, ganti isi authNotReady() dengan pemanggilan itu, lalu hapus #auth-notice. */
  /* Dua jenis akun: "user" (pengguna biasa, bawaan) dan "partner" (mitra).
     Nanti di backend: simpan peran ini di profil pengguna setelah masuk dengan Google. */
  let authOpener = null;
  let authMode = "user";
  function setAuthMode(mode) {
    authMode = mode;
    const p = D?.site.partnerSignup || {};
    const isPartner = mode === "partner";
    $("auth-title").textContent = isPartner ? (p.title || "Daftar sebagai mitra") : "Masuk ke pusatku.com";
    $("auth-sub").textContent = isPartner
      ? (p.sub || "")
      : "Belum punya akun? Akun dibuat otomatis saat Anda pertama kali masuk.";
    $("auth-points").innerHTML = isPartner ? (p.points || []).map((t) => `<li>${icon("check")}<span>${esc(t)}</span></li>`).join("") : "";
    $("auth-points").hidden = !isPartner || !(p.points || []).length;
    $("auth-switch-text").textContent = isPartner ? "Hanya ingin berbelanja?" : "Punya produk dan ingin berjualan di pusatku.com?";
    $("auth-switch").textContent = isPartner ? "Masuk sebagai pengguna biasa" : "Buka toko sebagai mitra";
    $("auth-status").textContent = "";
  }
  function openAuth(opener = null, mode = "user") {
    authOpener = opener;
    setAuthMode(mode);
    $("auth-preview").hidden = !D?.site.draft; // pratinjau hanya di mode draf
    $("auth").showModal();
  }
  function authNotReady() {
    $("auth-status").textContent = authMode === "partner"
      ? "Pendaftaran toko mitra belum aktif karena layanan akun sedang disiapkan."
      : "Masuk dengan Google belum aktif karena layanan akun sedang disiapkan.";
  }

  $("login-btn").addEventListener("click", (e) => openAuth(e.currentTarget, "user"));
  $("partner-cta").addEventListener("click", (e) => openAuth(e.currentTarget, "partner"));
  $("auth-switch").addEventListener("click", () => {
    setAuthMode(authMode === "partner" ? "user" : "partner");
    $("auth").scrollTop = 0; // fokus tetap di tombol pindah mode (teksnya ikut berganti)
  });
  $("auth-close").addEventListener("click", () => $("auth").close());
  $("auth").addEventListener("click", (e) => { if (e.target === $("auth")) $("auth").close(); });
  $("auth").addEventListener("close", () => {
    if (authOpener?.isConnected) authOpener.focus({ preventScroll: true });
    authOpener = null;
  });
  $("google-btn").addEventListener("click", authNotReady);

  /* ---------- Header & menu akun setelah masuk (seperti marketplace) ----------
     Belum ada backend: di mode draf, "Lihat pratinjau tampilan setelah masuk" membuat sesi contoh
     (hanya di memori, hilang saat halaman dimuat ulang). Nanti diganti sesi Supabase sungguhan. */
  let session = PK.session.get();
  function renderSession() {
    const on = !!session;
    $("login-btn").hidden = on;
    ["notif-btn", "account-btn"].forEach((id) => { $(id).hidden = !on; });
    const unread = on && D.site.draft ? demoThreads().length : 0;
    $("inbox-count").hidden = !unread;
    $("inbox-count").textContent = unread;
    $("inbox-btn").setAttribute("aria-label", unread ? `Chat, ${unread} percakapan` : "Chat");
    $("chat-login-box").hidden = on;
    renderCartCount();
    if (!on) { closePop(false); return; }
    const ini = initial(session.name);
    $("account-initial").textContent = ini;
    $("acc-avatar").textContent = ini;
    $("acc-name").textContent = session.name;
    $("acc-since").textContent = `${{ partner: "Mitra", owner: "Owner" }[session.role] || "Pembeli"} · sejak ${session.since}`;
    $("acc-demo").hidden = !session.demo;
    // Mitra: tautan ke panel mitra. Owner: tautan ke panel owner
    $("acc-store-row").hidden = session.role !== "partner" && session.role !== "owner";
    const panelLink = $("acc-store-row").querySelector("a");
    panelLink.href = session.role === "owner" ? "admin.html" : "mitra.html";
    panelLink.textContent = session.role === "owner" ? "Panel owner" : "Kelola toko saya";
    const all = PK.orders.get();
    document.querySelectorAll("[data-count]").forEach((n) => {
      n.textContent = all.filter((o) => o.status === n.dataset.count).length;
    });
  }
  function renderCartCount() {
    const n = PK.cart.count();
    $("cart-count").hidden = !n;
    $("cart-count").textContent = n > 99 ? "99+" : n;
    $("cart-btn").setAttribute("aria-label", n ? `Keranjang, ${n} produk` : "Keranjang");
  }
  let popOpen = null;
  function openPop(name) {
    closePop(false);
    popOpen = name;
    $("pop-" + name).hidden = false;
    placePop();
    $(name + "-btn").setAttribute("aria-expanded", "true");
    $("pop-" + name).querySelector("a[href], button:not([aria-disabled='true'])")?.focus();
  }
  // Panel menempel tepat di bawah header (header ikut turun saat banner draf terlihat)
  function placePop() {
    if (popOpen) $("pop-" + popOpen).style.top = Math.max(0, document.querySelector(".topbar").getBoundingClientRect().bottom) + 6 + "px";
  }
  window.addEventListener("scroll", placePop, { passive: true });
  function closePop(returnFocus = true) {
    if (!popOpen) return;
    const name = popOpen;
    popOpen = null;
    $("pop-" + name).hidden = true;
    $(name + "-btn").setAttribute("aria-expanded", "false");
    if (returnFocus) $(name + "-btn").focus();
  }
  ["account", "notif"].forEach((name) =>
    $(name + "-btn").addEventListener("click", () => (popOpen === name ? closePop() : openPop(name))));
  // Klik di luar panel atau Escape menutup panel
  document.addEventListener("pointerdown", (e) => {
    if (popOpen && !e.target.closest(".pop") && !e.target.closest(`#${popOpen}-btn`)) closePop(false);
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && popOpen) closePop(); });
  $("auth-preview").addEventListener("click", () => {
    session = { name: "[Nama pengguna]", since: PK.dateID(Date.now()), role: authMode === "partner" ? "partner" : "user", demo: true };
    PK.session.set(session);
    $("auth").close();
    renderSession();
    if (state.page) { renderPage(); return; } // mis. masuk dari halaman checkout: lanjutkan di sana
    openPop("account");
  });
  $("acc-logout").addEventListener("click", () => {
    session = null; PK.session.set(null); renderSession();
    if (state.page) renderPage();
    $("login-btn").focus();
  });
  function openAdminChat(itemId = null) {
    openChat();
    let t = chatThreads.find((x) => x.id === "admin");
    if (!t) { t = { id: "admin", role: "buyer", with: "Admin pusatku.com", itemId, msgs: [] }; chatThreads.unshift(t); }
    chatActive = t.id; renderChatList(); renderChatPane();
  }
  $("acc-chat-admin").addEventListener("click", () => { closePop(false); openAdminChat(); });

  /* ---------- Alur beli (versi desain): keranjang → checkout → pesanan ----------
     Hanya tampil selama site.draft. Data keranjang & pesanan disimpan di perangkat (shared.js).
     Nanti: pesanan dibuat server, pembayaran lewat payment gateway berizin, status diperbarui otomatis. */
  const sellerName = (k) => (k === "own" ? "pusatku.com" : storeById[k]?.name || "Toko mitra");
  const sellerIcon = (k) => (k === "own" ? MARK : icon("store"));
  function cartLines(lines) {
    return lines.map((l) => ({ ...l, it: D.ITEMS.find((i) => i.id === l.id) })).filter((l) => l.it && canCart(l.it));
  }
  function groupBySeller(lines) {
    const g = new Map();
    for (const l of lines) {
      const k = PK.sellerKey(l.it);
      if (!g.has(k)) g.set(k, []);
      g.get(k).push(l);
    }
    return [...g];
  }
  const pageHead = (title, crumbs = []) => `
    <nav class="crumbs" aria-label="Posisi halaman"><a href="./">Beranda</a>${crumbs.map(([t, h]) => ` <span aria-hidden="true">/</span> <a href="${h}">${esc(t)}</a>`).join("")}</nav>
    <h1 class="page__title" id="page-title">${esc(title)}</h1>`;
  const emptyHTML = (title, text, href, cta) => `
    <div class="box page__empty"><p class="page__empty-title">${esc(title)}</p><p class="muted">${esc(text)}</p>
    <a class="btn btn--primary" href="${href}">${esc(cta)}</a></div>`;
  const loginHTML = (text) => `
    <div class="box page__empty"><p class="page__empty-title">Masuk dulu</p><p class="muted">${esc(text)}</p>
    <button class="btn btn--primary" type="button" data-page-login>Masuk dengan Google</button></div>`;
  const thumb = (src) => src ? `<img class="line__img" src="${esc(src)}" alt="" width="72" height="54">` : `<span class="line__img" aria-hidden="true"></span>`;
  // Produk digital: satu lisensi per produk, jadi tidak ada pilihan jumlah
  function lineHTML(l, editable) {
    const it = l.it;
    const subName = D.TYPES[it.type]?.subs?.find((x) => x.id === it.sub)?.label;
    return `<li class="line">
      ${thumb(it.image)}
      <div class="line__body">
        <a class="line__title" href="./?item=${esc(it.id)}">${esc(it.title)}</a>
        <span class="line__meta">${esc(D.TYPES[it.type]?.label || "")}${subName ? ` · ${esc(subName)}` : ""}</span>
        <div class="line__row">${editable ? `<button class="link-btn line__remove" type="button" data-remove="${esc(it.id)}">Hapus<span class="sr-only"> ${esc(it.title)}</span></button>` : "<span></span>"}<strong class="line__price">${rupiah(it.price)}</strong></div>
      </div></li>`;
  }

  function renderCart() {
    document.title = "Keranjang · pusatku.com";
    const lines = cartLines(PK.cart.get());
    if (!lines.length) {
      $("page").innerHTML = pageHead("Keranjang") + emptyHTML("Keranjang masih kosong", "Cari produk di katalog, lalu tekan Masukkan keranjang di halaman produk.", "./", "Cari produk");
      return;
    }
    const total = lines.reduce((s, l) => s + l.it.price, 0);
    $("page").innerHTML = pageHead("Keranjang") + `
      <div class="page__grid">
        <div class="page__main">${groupBySeller(lines).map(([k, ls]) => `
          <section class="box" aria-label="Dari ${esc(sellerName(k))}">
            <p class="box__title">${sellerIcon(k)}<span>${esc(sellerName(k))}</span></p>
            <ul class="lines">${ls.map((l) => lineHTML(l, true)).join("")}</ul>
          </section>`).join("")}
        </div>
        <aside class="box summary" aria-label="Ringkasan belanja">
          <p class="box__title">Ringkasan</p>
          <dl class="sum"><div><dt>Total harga (${lines.length} produk)</dt><dd>${rupiah(total)}</dd></div></dl>
          <a class="btn btn--primary btn--wide" href="?hal=checkout">Lanjut ke pembayaran</a>
          <p class="summary__note">Biaya layanan dihitung di langkah berikutnya.</p>
        </aside>
      </div>`;
  }

  function checkoutLines() {
    const beli = new URLSearchParams(location.search).get("beli");
    return { beli, lines: cartLines(beli ? [{ id: beli, qty: 1 }] : PK.cart.get()) };
  }
  function renderCheckout() {
    document.title = "Pembayaran · pusatku.com";
    const { beli, lines } = checkoutLines();
    const head = pageHead("Pembayaran", beli ? [] : [["Keranjang", "?hal=keranjang"]]);
    if (!lines.length) { $("page").innerHTML = head + emptyHTML("Belum ada yang dibayar", "Keranjang Anda kosong.", "./", "Cari produk"); return; }
    if (!session) { $("page").innerHTML = head + loginHTML("Masuk dengan akun Google untuk membuat pesanan. File dan akses produk dikirim ke akun Anda, dan riwayat pesanan serta chat tersimpan di sana."); return; }
    const groups = groupBySeller(lines);
    const sub = lines.reduce((s, l) => s + l.it.price, 0);
    const hasMitra = groups.some(([k]) => k !== "own");
    $("page").innerHTML = head + `
      <form class="page__grid" id="checkout-form" novalidate>
        <div class="page__main">
          ${groups.map(([k, ls]) => `<section class="box" aria-label="Pesanan dari ${esc(sellerName(k))}">
              <p class="box__title">${sellerIcon(k)}<span>${esc(sellerName(k))}</span></p>
              <ul class="lines">${ls.map((l) => lineHTML(l, false)).join("")}</ul>
            </section>`).join("")}
          <p class="checkout__note">${icon("download")}<span>File atau akses produk dikirim ke akun Anda (menu akun → Pesanan saya) setelah pembayaran berhasil.</span></p>
          <fieldset class="box">
            <legend class="box__title">${icon("shield")}<span>Metode pembayaran</span></legend>
            <div class="radios">${Object.entries(PK.PAY).map(([v, t], i) => `
              <label class="radio"><input type="radio" name="pay" value="${v}" ${i === 0 ? "checked" : ""}><span>${esc(t)}</span></label>`).join("")}
            </div>
            <p class="field__hint">Pembayaran diproses oleh [ISI: nama penyedia pembayaran berizin]. pusatku.com tidak menyimpan data kartu atau rekening Anda.</p>
          </fieldset>
          ${hasMitra ? escrowHTML() : ""}
        </div>
        <aside class="box summary" aria-label="Ringkasan pembayaran">
          <p class="box__title">Ringkasan</p>
          <dl class="sum">
            <div><dt>Total harga</dt><dd>${rupiah(sub)}</dd></div>
            <div><dt>Biaya layanan</dt><dd>[ISI]</dd></div>
            <div class="sum__total"><dt>Total bayar</dt><dd>${rupiah(sub)}</dd></div>
          </dl>
          <button class="btn btn--primary btn--wide" type="submit">Buat pesanan</button>
          ${groups.length > 1 ? `<p class="summary__note">Belanja dari ${groups.length} penjual dibuat menjadi ${groups.length} pesanan terpisah, masing-masing diserahkan oleh penjualnya.</p>` : ""}
          <p class="summary__note">Versi desain: pesanan hanya disimpan di perangkat ini dan tidak ada pembayaran sungguhan.</p>
        </aside>
      </form>`;
  }
  function submitCheckout(form) {
    const { beli, lines } = checkoutLines();
    const pay = form.elements.pay.value;
    const now = Date.now();
    const all = PK.orders.get();
    const ids = groupBySeller(lines).map(([k, ls]) => {
      const o = {
        id: PK.newOrderId(), created: now, store: k, storeName: sellerName(k), buyer: session.name, demo: true,
        items: ls.map((l) => ({ id: l.it.id, title: l.it.title, price: l.it.price, qty: 1, image: l.it.image || "" })),
        pay, status: "unpaid", history: [{ status: "unpaid", at: now }],
      };
      all.push(o);
      return o.id;
    });
    PK.orders.set(all);
    if (!beli) PK.cart.set([]);
    location.href = ids.length === 1 ? `?hal=pesanan&id=${ids[0]}` : "?hal=pesanan&status=unpaid";
  }

  let orderTab = "all";
  function renderOrders() {
    const p = new URLSearchParams(location.search);
    const id = p.get("id");
    if (id) return renderOrder(id);
    document.title = "Pesanan saya · pusatku.com";
    if (p.get("status") && PK.STATUS[p.get("status")]) orderTab = p.get("status");
    const head = pageHead("Pesanan saya");
    if (!session) { $("page").innerHTML = head + loginHTML("Masuk untuk melihat pesanan Anda."); return; }
    const all = PK.orders.get().slice().reverse();
    const tabs = [["all", "Semua"], ...Object.entries(PK.STATUS).map(([k, s]) => [k, s.label])];
    const list = all.filter((o) => orderTab === "all" || o.status === orderTab);
    $("page").innerHTML = head + `
      <div class="tabs" role="group" aria-label="Saring status pesanan">${tabs.map(([k, t]) => {
        const n = k === "all" ? all.length : all.filter((o) => o.status === k).length;
        return `<button type="button" class="tab" data-order-tab="${k}" aria-pressed="${k === orderTab}">${esc(t)}${n ? ` <span class="tab__n">${n}</span>` : ""}</button>`;
      }).join("")}</div>
      ${list.length ? `<ul class="orders">${list.map((o) => `
        <li class="box order">
          <div class="order__head"><span class="order__seller">${sellerIcon(o.store)}${esc(o.storeName)}</span><span class="status status--${o.status}">${esc(PK.STATUS[o.status].label)}</span></div>
          <div class="order__body">${thumb(o.items[0].image)}
            <div><p class="order__title">${esc(o.items[0].title)}</p>
            <p class="line__meta">${o.items.length > 1 ? `+${o.items.length - 1} produk lain · ` : ""}${esc(PK.dateID(o.created))}</p></div>
          </div>
          <div class="order__foot"><span>Total <strong>${rupiah(PK.orderTotal(o))}</strong></span>
            <a class="btn btn--outline" href="?hal=pesanan&amp;id=${esc(o.id)}">Lihat rincian<span class="sr-only"> pesanan ${esc(o.id)}</span></a></div>
        </li>`).join("")}</ul>`
        : emptyHTML(orderTab === "all" ? "Belum ada pesanan" : `Tidak ada pesanan ${PK.STATUS[orderTab].label.toLowerCase()}`, "Pesanan yang Anda buat akan muncul di sini, lengkap dengan statusnya.", "./", "Cari produk")}`;
  }
  function renderOrder(id) {
    const o = PK.orders.get().find((x) => x.id === id);
    const head = pageHead("Rincian pesanan", [["Pesanan saya", "?hal=pesanan"]]);
    document.title = "Rincian pesanan · pusatku.com";
    if (!session) { $("page").innerHTML = head + loginHTML("Masuk untuk melihat pesanan Anda."); return; }
    if (!o) { $("page").innerHTML = head + emptyHTML("Pesanan tidak ditemukan", "Pesanan ini tidak ada di akun Anda.", "?hal=pesanan", "Lihat semua pesanan"); return; }
    const steps = ["Pesanan dibuat", "Dibayar", "Siap diunduh", "Selesai"];
    const at = PK.STATUS[o.status].step;
    const seller = esc(o.storeName);
    const total = PK.orderTotal(o);
    const action = {
      unpaid: `<div class="box box--tint">
          <p class="box__title">Selesaikan pembayaran</p>
          <dl class="sum">
            <div><dt>Metode</dt><dd>${esc(PK.PAY[o.pay])}</dd></div>
            <div><dt>Nomor pembayaran</dt><dd>[Dari penyedia pembayaran]</dd></div>
            <div><dt>Bayar sebelum</dt><dd>[ISI: batas waktu]</dd></div>
            <div class="sum__total"><dt>Jumlah</dt><dd>${rupiah(total)}</dd></div>
          </dl>
          <div class="buy-row">
            <button class="btn btn--primary" type="button" data-act="pay">Tandai sudah dibayar (pratinjau)</button>
            <button class="btn btn--ghost" type="button" data-act="cancel">Batalkan pesanan</button>
          </div>
          <p class="summary__note">Nanti status berubah otomatis setelah penyedia pembayaran mengonfirmasi.</p>
        </div>`,
      process: `<div class="box box--tint">
          <p class="box__title">${icon("shield")}<span>Dana Anda ditahan pusatku.com</span></p>
          <p>${seller} sedang menyiapkan file atau akses Anda. Dana baru diteruskan ke penjual setelah Anda menekan Pesanan diterima.</p>
          <div class="buy-row"><button class="btn btn--outline" type="button" data-act="ship">Tandai file dikirim (pratinjau penjual)</button></div>
          <p class="summary__note">Di versi asli, penjual mengunggah file atau akses dari panel mitra atau panel owner. Produk digital pusatku.com bisa langsung siap diunduh setelah dibayar.</p>
        </div>`,
      ship: `<div class="box box--tint">
          <p class="box__title">File siap diunduh</p>
          <button class="btn btn--outline" type="button" aria-disabled="true">Unduh file <span class="soon">Segera hadir</span></button>
          <p>Sudah diunduh dan sesuai keterangan? Tekan Pesanan diterima supaya dana diteruskan ke ${seller}. File tidak bisa dibuka atau tidak sesuai? Ajukan komplain sebelum menekan tombol ini, dana tetap ditahan sampai masalahnya selesai.</p>
          <div class="buy-row">
            <button class="btn btn--primary" type="button" data-act="done">Pesanan diterima</button>
            <button class="btn btn--ghost" type="button" data-act="complain">Ajukan komplain</button>
          </div>
        </div>`,
      done: `<div class="box box--tint"><p class="box__title">Pesanan selesai</p><p>Dana sudah diteruskan ke ${seller}. Terima kasih sudah berbelanja di pusatku.com.</p>
          <button class="btn btn--outline" type="button" aria-disabled="true">Tulis ulasan <span class="soon">Segera hadir</span></button></div>`,
      cancel: `<div class="box box--tint"><p class="box__title">Pesanan dibatalkan</p><p>Pesanan ini tidak dilanjutkan dan tidak ada dana yang ditarik.</p></div>`,
    }[o.status];
    $("page").innerHTML = head + `
      <p class="order__id">No. pesanan <strong>${esc(o.id)}</strong> · ${esc(PK.dateID(o.created, true))}${o.demo ? ` <span class="chat__tag">Contoh</span>` : ""}</p>
      ${o.status === "cancel" ? "" : `<ol class="steps">${steps.map((s, i) => `<li class="${i <= at ? "is-done" : ""}" ${i === at ? 'aria-current="step"' : ""}><span class="steps__dot" aria-hidden="true">${i <= at ? "✓" : i + 1}</span><span>${esc(s)}</span></li>`).join("")}</ol>`}
      <div class="page__grid">
        <div class="page__main">
          ${action}
          <section class="box" aria-label="Produk">
            <p class="box__title">${sellerIcon(o.store)}<span>${seller}</span></p>
            <ul class="lines">${o.items.map((i) => `<li class="line">${thumb(i.image)}<div class="line__body"><a class="line__title" href="./?item=${esc(i.id)}">${esc(i.title)}</a>
              <div class="line__row"><span></span><strong class="line__price">${rupiah(i.price * i.qty)}</strong></div></div></li>`).join("")}</ul>
            <button class="btn btn--chat" type="button" data-chat="${esc(o.items[0].id)}">${icon("chat")}<span>Chat ${seller}</span></button>
          </section>
        </div>
        <aside class="box summary" aria-label="Info pesanan">
          <p class="box__title">Pembayaran</p>
          <dl class="sum">
            <div><dt>Metode</dt><dd>${esc(PK.PAY[o.pay])}</dd></div>
            <div><dt>Total harga</dt><dd>${rupiah(total)}</dd></div>
            <div><dt>Status dana</dt><dd>${o.status === "unpaid" ? "Belum dibayar" : PK.isEscrowHeld(o) ? "Ditahan pusatku.com" : o.status === "done" ? "Diteruskan ke penjual" : "Tidak ada"}</dd></div>
          </dl>
        </aside>
      </div>`;
  }
  function orderAction(act) {
    const id = new URLSearchParams(location.search).get("id");
    if (act === "complain") {
      const o = PK.orders.get().find((x) => x.id === id);
      return openAdminChat(o?.items[0]?.id || null);
    }
    if (act === "cancel" && !confirm("Batalkan pesanan ini?")) return;
    const next = { pay: "process", ship: "ship", done: "done", cancel: "cancel" }[act];
    PK.orders.setStatus(id, next);
    renderOrder(id);
    renderSession();
    $("page").querySelector(".box--tint .box__title")?.setAttribute("tabindex", "-1");
    $("page").querySelector(".box--tint .box__title")?.focus();
  }

  /* ---------- Marketplace: Iklan saya + Pasang iklan (?hal=iklan) ----------
     Iklan baru berstatus "Menunggu tinjauan" sampai owner menyetujuinya di panel owner. */
  const AD_FIELDS = {
    mobil: ["Tahun", "Kilometer", "Transmisi"], motor: ["Tahun", "Kilometer"],
    fashion: ["Ukuran", "Kondisi"], elektronik: ["Merek dan tipe", "Kondisi"],
    tanah: ["Luas tanah (m²)", "Sertifikat"], rumah: ["Luas bangunan (m²)", "Kamar tidur", "Sertifikat"],
    kos: ["Tipe kos", "Fasilitas"], kontrakan: ["Kamar tidur", "Minimal sewa"], lainnya: ["Kondisi"],
  };
  // Biaya iklan per hari (site.marketplace.feePerDay). Selama belum ditentukan, tampil [ISI].
  const adFee = (days) => {
    const f = D.site.marketplace?.feePerDay;
    return f ? rupiah(f * days) : `[ISI] × ${days} hari`;
  };
  const adFeeDay = () => (D.site.marketplace?.feePerDay ? rupiah(D.site.marketplace.feePerDay) : "[ISI]");
  const adAttrsHTML = (sub) => (AD_FIELDS[sub] || []).map((label, i) => `
    <div class="field"><label for="ad-attr-${i}">${esc(label)}</label><input id="ad-attr-${i}" name="attr-${i}" data-attr-label="${esc(label)}"></div>`).join("");
  function renderAds() {
    document.title = "Iklan saya · pusatku.com";
    const head = pageHead("Iklan saya");
    if (!session) { $("page").innerHTML = head + loginHTML("Masuk untuk memasang dan mengelola iklan Anda di Marketplace pusatku.com."); return; }
    const subs = D.TYPES.classified?.subs || [];
    const mine = PK.ads.get().filter((a) => a.ownerRole === session.role).reverse();
    const durations = D.site.marketplace?.durations || [7];
    $("page").innerHTML = head + `
      <div class="page__grid">
        <div class="page__main">
          ${mine.length ? `<ul class="orders">${mine.map((a) => {
              const st = PK.adStatus(a);
              // Hanya teks status yang berlaku yang dibuat (tanggal tayang belum ada sebelum disetujui)
              const note = {
                unpaid: () => `Bayar biaya tayang ${esc(D.site.marketplace?.feePerDay ? `${adFee(a.days)} untuk ${a.days} hari` : adFee(a.days))} supaya iklan bisa ditinjau.`,
                review: () => `Sudah dibayar. Iklan tayang ${a.days} hari setelah ditinjau owner pusatku.com.`,
                live: () => `Tayang sampai ${esc(PK.dateID(a.expires))}.`,
                expired: () => `Masa tayang habis pada ${esc(PK.dateID(a.expires))}. Iklan tidak tampil lagi di katalog.`,
                rejected: () => "Iklan tidak tayang. Hubungi Chat admin untuk alasannya. [ISI: aturan pengembalian biaya iklan yang ditolak]",
              }[st]();
              return `<li class="box order">
              <div class="order__head"><span class="order__seller">${icon("megaphone")}${esc(a.title)}</span><span class="status ${st === "live" ? "status--done" : st === "review" || st === "unpaid" ? "status--unpaid" : ""}">${esc(PK.ADS_STATUS[st])}</span></div>
              <p class="line__meta">${esc(subs.find((x) => x.id === a.sub)?.label || "")} · ${esc(a.location)} · ${rupiah(a.price)}${esc(a.priceUnit || "")}</p>
              <p class="line__meta">${note}</p>
              <div class="buy-row">
                ${st === "unpaid" ? `<button class="btn btn--primary" type="button" data-ad-pay="${esc(a.id)}">Tandai biaya iklan dibayar (pratinjau)</button>` : ""}
                ${st === "live" ? `<a class="btn btn--outline" href="./?item=${esc(a.id)}">Lihat iklan</a>` : ""}
                ${st === "live" || st === "expired" ? `<button class="btn btn--outline" type="button" aria-disabled="true">Perpanjang <span class="soon">Segera hadir</span></button>` : ""}
                <button class="btn btn--ghost" type="button" data-ad-delete="${esc(a.id)}">Hapus iklan<span class="sr-only"> ${esc(a.title)}</span></button></div>
            </li>`;
            }).join("")}</ul>`
            : `<div class="box page__empty"><p class="page__empty-title">Belum ada iklan</p><p class="muted">Pasang iklan mobil, motor, tanah, rumah, kos, atau kontrakan lewat formulir ini.</p></div>`}
        </div>
        <form class="box summary" id="ad-form" novalidate aria-labelledby="ad-form-title">
          <p class="box__title" id="ad-form-title">${icon("megaphone")}<span>Pasang iklan</span></p>
          <div class="field"><label for="ad-sub">Kategori</label><select id="ad-sub" name="sub">${subs.map((x) => `<option value="${x.id}">${esc(x.label)}</option>`).join("")}</select></div>
          <div class="field"><label for="ad-title">Judul iklan</label><input id="ad-title" name="title" aria-describedby="ad-title-hint ad-title-err">
            <p class="field__hint" id="ad-title-hint">Mis. merek, tipe, dan tahun, atau luas dan lokasi.</p><p class="field__err" id="ad-title-err"></p></div>
          <div class="field"><label for="ad-price">Harga (Rp)</label><input id="ad-price" name="price" inputmode="numeric" aria-describedby="ad-price-err"><p class="field__err" id="ad-price-err"></p></div>
          <div class="field"><label for="ad-unit">Satuan harga</label><select id="ad-unit" name="priceUnit"><option value="">Harga total</option><option value="/bulan">Per bulan</option><option value="/tahun">Per tahun</option></select></div>
          <label class="check field"><input type="checkbox" name="negotiable"><span>Harga bisa nego</span></label>
          <div class="field"><label for="ad-loc">Lokasi</label><input id="ad-loc" name="location" autocomplete="address-level2" aria-describedby="ad-loc-hint ad-loc-err">
            <p class="field__hint" id="ad-loc-hint">Kota dan kecamatan saja, bukan alamat lengkap.</p><p class="field__err" id="ad-loc-err"></p></div>
          <div id="ad-attrs" class="form-stack">${adAttrsHTML(subs[0]?.id)}</div>
          <div class="field"><label for="ad-desc">Deskripsi</label><textarea id="ad-desc" name="description" rows="4"></textarea></div>
          <div class="field"><label for="ad-days">Durasi tayang</label><select id="ad-days" name="days">${durations.map((d, i) => `<option value="${d}" ${i === 1 ? "selected" : ""}>${d} hari</option>`).join("")}</select>
            <p class="field__hint">Biaya iklan ${esc(adFeeDay())} per hari, dibayar sebelum iklan ditinjau.</p></div>
          <dl class="sum"><div class="sum__total"><dt>Biaya iklan</dt><dd id="ad-fee">${esc(adFee(durations[1] ?? durations[0]))}</dd></div></dl>
          <div class="field"><label for="ad-img">Foto</label><input id="ad-img" name="image" type="file" accept="image/*" multiple><p class="field__hint">Di versi desain foto tidak diunggah ke server.</p></div>
          <p class="field__hint" id="ad-meet-note"></p>
          <button class="btn btn--primary btn--wide" type="submit">Lanjut ke pembayaran</button>
          <p class="summary__note">Dengan memasang iklan, Anda menyetujui aturan iklan di <a href="syarat.html#iklan">Syarat &amp; Ketentuan</a>.</p>
        </form>
      </div>`;
    adMeetNote();
  }
  // Kategori kendaraan & properti: beri tahu pengiklan bahwa pembeli wajib bertemu langsung
  function adMeetNote() {
    const sub = D.TYPES.classified?.subs?.find((x) => x.id === $("ad-sub")?.value);
    if ($("ad-meet-note")) $("ad-meet-note").textContent = sub?.meetOnly
      ? "Kategori ini wajib bertemu langsung dengan pembeli. Iklan tidak bisa dibayar lewat Rekening Bersama."
      : "Pembeli bisa bertemu langsung atau membayar lewat Rekening Bersama.";
  }
  function submitAd(f) {
    const v = (n) => (f.elements[n]?.value || "").trim();
    const price = Number(v("price").replace(/\D/g, ""));
    const errs = { "ad-title": !v("title") && "Judul iklan wajib diisi.", "ad-price": !price && "Harga wajib diisi dengan angka.", "ad-loc": !v("location") && "Lokasi wajib diisi." };
    for (const [id, msg] of Object.entries(errs)) { $(`${id}-err`).textContent = msg || ""; $(id).setAttribute("aria-invalid", String(!!msg)); }
    const bad = Object.entries(errs).find(([, m]) => m);
    if (bad) return $(bad[0]).focus();
    const attrs = [...f.querySelectorAll("[data-attr-label]")].filter((i) => i.value.trim()).map((i) => [i.dataset.attrLabel, i.value.trim()]);
    const all = PK.ads.get();
    all.push({ id: PK.newId("AD"), created: Date.now(), status: "unpaid", days: Number(v("days")) || 7, ownerRole: session.role, owner: session.name,
      sub: v("sub"), title: v("title"), summary: v("description").split("\n")[0].slice(0, 120), description: v("description") || v("title"),
      price, priceUnit: v("priceUnit"), negotiable: !!f.elements.negotiable.checked, location: v("location"), attrs, image: "", demo: true });
    PK.ads.set(all);
    renderAds();
    $("page").querySelector(".order .order__seller")?.setAttribute("tabindex", "-1");
    $("page").querySelector(".order .order__seller")?.focus();
  }

  /* ---------- Rekening Bersama: layanan pihak ketiga (?hal=rekber) ----------
     Dua pengguna yang bertransaksi di luar katalog (akun game, barang, kendaraan, dll.) memakai pusatku.com
     sebagai penahan dana. Versi desain: tombol "(pratinjau)" menggantikan tindakan pihak lain. */
  const RB_STEPS = ["Dibuat", "Disetujui", "Dibayar", "Diserahkan", "Selesai"];
  const RB_FEE_PAYER = { pembeli: "Pembeli", penjual: "Penjual", bagi: "Dibagi dua" };
  function renderRekber() {
    const p = new URLSearchParams(location.search);
    if (p.get("id")) return renderRekberDetail(p.get("id"));
    document.title = "Rekening Bersama · pusatku.com";
    const rb = D.site.rekber || {};
    const adAny = D.ITEMS.find((i) => i.id === p.get("item") && isClassified(i));
    // Kendaraan & properti tidak dilayani Rekening Bersama: jangan isi formulir, beri penjelasan
    const blocked = adAny && isMeetOnly(adAny);
    const ad = blocked ? null : adAny;
    const kindFromAd = ad && ({ fashion: "Fashion (baju, sepatu, tas)", elektronik: "Elektronik & gadget" }[ad.sub] || "Barang lain");
    // Versi desain: "milik saya" = dibuat dari peran ini. Nanti server mencocokkan akun pembuat dan akun yang diundang.
    const mine = session ? PK.rekber.get().filter((x) => x.creatorRole === session.role).reverse() : [];
    $("page").innerHTML = pageHead("Rekening Bersama") + `
      <p class="page__lead">pusatku.com menjadi pihak ketiga yang menahan dana saat Anda bertransaksi dengan orang lain: akun game, baju, sepatu, gadget, dan barang lain. Penjual baru menerima uang setelah pembeli menerima barangnya. Kendaraan dan properti tidak dilayani: transaksinya wajib bertemu langsung dengan penjual.</p>
      ${blocked ? `<div class="warn" role="alert"><p class="warn__title">${icon("shield")}<span>Iklan ini wajib bertemu langsung</span></p><p>"${esc(adAny.title)}" termasuk kendaraan atau properti, jadi tidak bisa dibayar lewat Rekening Bersama. Hubungi pengiklan, lalu periksa barang dan dokumennya saat bertemu. <a href="./?item=${esc(adAny.id)}">Kembali ke iklan</a></p></div>` : ""}
      <div class="page__grid">
        <div class="page__main">
          <section class="box" aria-labelledby="rb-how">
            <h2 class="box__title" id="rb-how">${icon("shield")}<span>Cara kerja</span></h2>
            <ol class="escrow__steps">
              <li>Salah satu pihak membuat transaksi dan mengundang pihak lain. Keduanya menyetujui barang, harga, dan batas waktu.</li>
              <li>Pembeli membayar ke pusatku.com. Dana ditahan, belum diteruskan ke penjual.</li>
              <li>Penjual menyerahkan barang atau akun kepada pembeli.</li>
              <li>Pembeli memeriksa, lalu menekan Diterima. Dana diteruskan ke penjual. Ada masalah? Ajukan komplain, dan dana tetap ditahan sampai admin memutuskan.</li>
            </ol>
            <dl class="attrs attrs--plain">
              <div><dt>Biaya layanan</dt><dd>${esc(rb.fee || "[ISI]")}</dd></div>
              <div><dt>Tidak dilayani</dt><dd>${esc(rb.forbidden || "[ISI]")}</dd></div>
              <div><dt>Izin layanan</dt><dd>${esc(rb.license || "[ISI]")}</dd></div>
            </dl>
          </section>
          ${session ? `<section aria-labelledby="rb-mine"><h2 class="panel__h2" id="rb-mine">Transaksi saya</h2>
            ${mine.length ? `<ul class="orders">${mine.map((x) => `<li class="box order">
                <div class="order__head"><span class="order__seller">${icon("shield")}${esc(x.title)}</span><span class="status status--${rbTone(x.status)}">${esc(PK.REKBER_STATUS[x.status].label)}</span></div>
                <p class="line__meta">${esc(x.id)} · ${esc(x.kind)} · Anda ${x.myRole === "buyer" ? "pembeli" : "penjual"}</p>
                <div class="order__foot"><span>Nilai <strong>${rupiah(x.amount)}</strong></span><a class="btn btn--outline" href="?hal=rekber&amp;id=${esc(x.id)}">Lihat transaksi<span class="sr-only"> ${esc(x.id)}</span></a></div>
              </li>`).join("")}</ul>` : `<div class="box page__empty"><p class="muted">Belum ada transaksi rekening bersama.</p></div>`}
          </section>` : ""}
        </div>
        ${session ? `<form class="box summary" id="rb-form" novalidate aria-labelledby="rb-form-title">
          <p class="box__title" id="rb-form-title">Buat transaksi</p>
          <fieldset class="field"><legend class="field__legend">Saya sebagai</legend>
            <div class="radios radios--row">
              <label class="radio"><input type="radio" name="myRole" value="buyer" checked><span>Pembeli</span></label>
              <label class="radio"><input type="radio" name="myRole" value="seller"><span>Penjual</span></label>
            </div></fieldset>
          <div class="field"><label for="rb-kind">Jenis transaksi</label><select id="rb-kind" name="kind">${(rb.kinds || ["Lainnya"]).map((k) => `<option ${k === kindFromAd ? "selected" : ""}>${esc(k)}</option>`).join("")}</select></div>
          <div class="field"><label for="rb-title">Barang atau akun</label><input id="rb-title" name="title" value="${esc(ad?.title || "")}" aria-describedby="rb-title-err"><p class="field__err" id="rb-title-err"></p></div>
          <div class="field"><label for="rb-amount">Nilai transaksi (Rp)</label><input id="rb-amount" name="amount" inputmode="numeric" value="${ad?.price || ""}" aria-describedby="rb-amount-err"><p class="field__err" id="rb-amount-err"></p></div>
          <div class="field"><label for="rb-counter">Lawan transaksi</label><input id="rb-counter" name="counter" value="${esc(ad?.owner || "")}" aria-describedby="rb-counter-hint rb-counter-err">
            <p class="field__hint" id="rb-counter-hint">Nama pengguna atau email akun pusatku.com. Mereka menerima undangan untuk menyetujui.</p><p class="field__err" id="rb-counter-err"></p></div>
          <div class="field"><label for="rb-deadline">Batas waktu penyerahan</label><select id="rb-deadline" name="deadline"><option value="1">1 hari setelah dibayar</option><option value="3" selected>3 hari setelah dibayar</option><option value="7">7 hari setelah dibayar</option><option value="14">14 hari setelah dibayar</option></select></div>
          <div class="field"><label for="rb-fee">Biaya layanan ditanggung</label><select id="rb-fee" name="feePayer">${Object.entries(RB_FEE_PAYER).map(([k, t]) => `<option value="${k}">${t}</option>`).join("")}</select></div>
          <div class="field"><label for="rb-note">Kesepakatan</label><textarea id="rb-note" name="note" rows="3" aria-describedby="rb-note-hint"></textarea>
            <p class="field__hint" id="rb-note-hint">Tulis yang disepakati: kondisi, kelengkapan, dan cara serah terima. Catatan ini dipakai saat ada komplain.</p></div>
          <button class="btn btn--primary btn--wide" type="submit">Buat dan kirim undangan</button>
          <p class="summary__note">Biaya layanan: ${esc(rb.fee || "[ISI]")}. Versi desain: transaksi hanya disimpan di perangkat ini.</p>
        </form>` : `<div class="summary">${loginHTML("Masuk dengan akun Google untuk membuat transaksi rekening bersama.")}</div>`}
      </div>`;
  }
  const rbTone = (st) => ({ invite: "unpaid", unpaid: "unpaid", held: "process", delivered: "ship", done: "done", dispute: "unpaid" }[st] || "");
  function submitRekber(f) {
    const v = (n) => (f.elements[n]?.value || "").trim();
    const amount = Number(v("amount").replace(/\D/g, ""));
    const errs = { "rb-title": !v("title") && "Isi nama barang atau akun.", "rb-amount": !amount && "Nilai transaksi wajib diisi dengan angka.", "rb-counter": !v("counter") && "Isi nama pengguna atau email lawan transaksi." };
    for (const [id, msg] of Object.entries(errs)) { $(`${id}-err`).textContent = msg || ""; $(id).setAttribute("aria-invalid", String(!!msg)); }
    const bad = Object.entries(errs).find(([, m]) => m);
    if (bad) return $(bad[0]).focus();
    const now = Date.now();
    const x = { id: PK.newId("RB"), created: now, creator: session.name, creatorRole: session.role, myRole: v("myRole"),
      counter: v("counter"), kind: v("kind"), title: v("title"), amount, deadline: Number(v("deadline")), feePayer: v("feePayer"), note: v("note"),
      status: "invite", history: [{ status: "invite", at: now }], demo: true };
    const all = PK.rekber.get(); all.push(x); PK.rekber.set(all);
    location.href = `?hal=rekber&id=${x.id}`;
  }
  function renderRekberDetail(id) {
    document.title = "Transaksi rekening bersama · pusatku.com";
    const head = pageHead("Transaksi rekening bersama", [["Rekening Bersama", "?hal=rekber"]]);
    if (!session) { $("page").innerHTML = head + loginHTML("Masuk untuk melihat transaksi ini. Undangan transaksi hanya bisa dibuka oleh pihak yang diundang."); return; }
    const x = PK.rekber.get().find((y) => y.id === id);
    if (!x) { $("page").innerHTML = head + emptyHTML("Transaksi tidak ditemukan", "Transaksi ini tidak ada atau sudah dihapus.", "?hal=rekber", "Kembali ke Rekening Bersama"); return; }
    const buyer = x.myRole === "buyer" ? x.creator : x.counter;
    const seller = x.myRole === "buyer" ? x.counter : x.creator;
    const st = PK.REKBER_STATUS[x.status];
    const link = `${location.origin}${location.pathname}?hal=rekber&id=${x.id}`;
    const action = {
      invite: `<p class="box__title">Menunggu persetujuan ${esc(x.counter)}</p>
        <p>Kirim tautan ini ke lawan transaksi. Setelah mereka masuk dan menyetujui, pembeli bisa membayar.</p>
        <div class="copy-row"><input id="rb-link" value="${esc(link)}" readonly aria-label="Tautan undangan"><button class="btn btn--outline" type="button" data-rb="copy">Salin tautan</button></div>
        <p class="detail__added" id="rb-copy-msg" role="status"></p>
        <div class="buy-row"><button class="btn btn--primary" type="button" data-rb="accept">Tandai disetujui (pratinjau ${esc(x.counter)})</button><button class="btn btn--ghost" type="button" data-rb="cancel">Batalkan</button></div>`,
      unpaid: `<p class="box__title">Menunggu pembayaran dari ${esc(buyer)}</p>
        <dl class="sum"><div><dt>Nilai transaksi</dt><dd>${rupiah(x.amount)}</dd></div><div><dt>Biaya layanan (${esc(RB_FEE_PAYER[x.feePayer])})</dt><dd>[ISI]</dd></div>
          <div><dt>Nomor pembayaran</dt><dd>[Dari penyedia pembayaran]</dd></div></dl>
        <div class="buy-row"><button class="btn btn--primary" type="button" data-rb="pay">Tandai sudah dibayar (pratinjau)</button><button class="btn btn--ghost" type="button" data-rb="cancel">Batalkan</button></div>`,
      held: `<p class="box__title">${icon("shield")}<span>Dana ditahan pusatku.com</span></p>
        <p>${esc(seller)} sekarang menyerahkan ${esc(x.title)} kepada ${esc(buyer)}, paling lambat ${x.deadline} hari. Dana belum diteruskan ke penjual.</p>
        <div class="buy-row"><button class="btn btn--outline" type="button" data-rb="deliver">Tandai sudah diserahkan (pratinjau ${esc(seller)})</button></div>`,
      delivered: `<p class="box__title">Periksa barang atau akun</p>
        <p>${esc(buyer)}: pastikan yang diterima sesuai kesepakatan. Untuk akun, segera ganti email dan kata sandinya. Setelah menekan Diterima, dana diteruskan ke ${esc(seller)} dan tidak bisa ditarik kembali.</p>
        <div class="buy-row"><button class="btn btn--primary" type="button" data-rb="done">Diterima dan sesuai</button><button class="btn btn--ghost" type="button" data-rb="dispute">Ajukan komplain</button></div>`,
      dispute: `<p class="box__title">Dalam komplain</p><p>Admin pusatku.com sedang meninjau kesepakatan, riwayat chat, dan bukti dari kedua pihak. Dana tetap ditahan sampai ada keputusan.</p>
        <button class="btn btn--outline" type="button" data-rb="chat">Kirim bukti lewat Chat admin</button>`,
      done: `<p class="box__title">Transaksi selesai</p><p>Dana sudah diteruskan ke ${esc(seller)}.</p>`,
      refund: `<p class="box__title">Dana dikembalikan</p><p>Atas keputusan admin, dana dikembalikan ke ${esc(buyer)}.</p>`,
      cancel: `<p class="box__title">Transaksi dibatalkan</p><p>Tidak ada dana yang ditahan.</p>`,
    }[x.status];
    $("page").innerHTML = head + `
      <p class="order__id">No. transaksi <strong>${esc(x.id)}</strong> · ${esc(PK.dateID(x.created, true))}${x.demo ? ` <span class="chat__tag">Contoh</span>` : ""}</p>
      ${st.step < 0 ? "" : `<ol class="steps" style="--n:${RB_STEPS.length}">${RB_STEPS.map((s, i) => `<li class="${i <= st.step ? "is-done" : ""}" ${i === st.step ? 'aria-current="step"' : ""}><span class="steps__dot" aria-hidden="true">${i <= st.step ? "✓" : i + 1}</span><span>${esc(s)}</span></li>`).join("")}</ol>`}
      <div class="page__grid">
        <div class="page__main"><div class="box box--tint">${action}</div></div>
        <aside class="box summary" aria-label="Rincian transaksi">
          <p class="box__title">Rincian</p>
          <dl class="sum">
            <div><dt>Status</dt><dd>${esc(st.label)}</dd></div>
            <div><dt>Jenis</dt><dd>${esc(x.kind)}</dd></div>
            <div><dt>Barang atau akun</dt><dd>${esc(x.title)}</dd></div>
            <div><dt>Pembeli</dt><dd>${esc(buyer)}</dd></div>
            <div><dt>Penjual</dt><dd>${esc(seller)}</dd></div>
            <div><dt>Batas penyerahan</dt><dd>${x.deadline} hari</dd></div>
            <div class="sum__total"><dt>Nilai</dt><dd>${rupiah(x.amount)}</dd></div>
          </dl>
          ${x.note ? `<p class="box__title">Kesepakatan</p><p class="rb-note">${esc(x.note)}</p>` : ""}
        </aside>
      </div>`;
  }
  function rekberAction(act) {
    const id = new URLSearchParams(location.search).get("id");
    if (act === "copy") {
      const input = $("rb-link");
      (navigator.clipboard?.writeText(input.value) || Promise.reject()).then(
        () => { $("rb-copy-msg").textContent = "Tautan disalin."; },
        () => { input.select(); $("rb-copy-msg").textContent = "Tekan Ctrl+C (atau tahan lalu Salin di HP) untuk menyalin."; });
      return;
    }
    if (act === "chat") return openAdminChat();
    if (act === "cancel" && !confirm("Batalkan transaksi ini?")) return;
    const next = { accept: "unpaid", pay: "held", deliver: "delivered", done: "done", dispute: "dispute", cancel: "cancel" }[act];
    PK.rekber.setStatus(id, next);
    renderRekberDetail(id);
    const t = $("page").querySelector(".box--tint .box__title");
    t?.setAttribute("tabindex", "-1"); t?.focus();
  }

  const PAGES = { keranjang: renderCart, checkout: renderCheckout, pesanan: renderOrders, iklan: renderAds, rekber: renderRekber };
  function renderPage() { PAGES[state.page]?.(); }
  function showPage(name) {
    state.page = name;
    document.querySelector("main").classList.add("is-page");
    $("page").hidden = false;
    renderPage();
  }
  function leavePage() {
    state.page = null;
    document.querySelector("main").classList.remove("is-page");
    $("page").hidden = true;
    $("page").innerHTML = "";
    document.title = DEFAULT_TITLE;
  }
  const DEFAULT_TITLE = document.title;
  document.addEventListener("click", (e) => {
    const add = e.target.closest("[data-add-cart]");
    if (add) {
      const added = PK.cart.add(add.dataset.addCart);
      renderCartCount();
      $("cart-msg").innerHTML = `${added ? "Masuk keranjang." : "Produk ini sudah ada di keranjang."} <a href="?hal=keranjang">Lihat keranjang (${PK.cart.count()})</a>`;
    }
  });
  $("page").addEventListener("click", (e) => {
    const r = e.target.closest("[data-remove]");
    if (r) {
      PK.cart.set(PK.cart.get().filter((l) => l.id !== r.dataset.remove));
      renderCart(); renderCartCount();
      ($("page").querySelector("[data-remove]") || $("page-title")).focus?.();
      return;
    }
    const t = e.target.closest("[data-order-tab]");
    if (t) {
      orderTab = t.dataset.orderTab;
      history.replaceState(null, "", orderTab === "all" ? "?hal=pesanan" : `?hal=pesanan&status=${orderTab}`);
      renderOrders();
      $("page").querySelector(`[data-order-tab="${orderTab}"]`)?.focus();
      return;
    }
    const adPay = e.target.closest("[data-ad-pay]");
    if (adPay) {
      PK.ads.update(adPay.dataset.adPay, (a) => { a.status = "review"; a.paidAt = Date.now(); });
      renderAds(); $("page").querySelector(".order .order__seller")?.setAttribute("tabindex", "-1"); $("page").querySelector(".order .order__seller")?.focus();
      return;
    }
    const del = e.target.closest("[data-ad-delete]");
    if (del) {
      if (!confirm("Hapus iklan ini?")) return;
      PK.ads.set(PK.ads.get().filter((x) => x.id !== del.dataset.adDelete));
      renderAds(); $("page-title").focus?.();
      return;
    }
    const rb = e.target.closest("[data-rb]");
    if (rb) return rekberAction(rb.dataset.rb);
    const a = e.target.closest("[data-act]");
    if (a && a.getAttribute("aria-disabled") !== "true") return orderAction(a.dataset.act);
    if (e.target.closest("[data-page-login]")) openAuth(e.target.closest("[data-page-login]"), "user");
  });
  // Pratinjau 3 peran: peran lain mengubah pesanan (mis. mitra mengirim). Jangan ganggu saat sedang mengetik.
  window.addEventListener("pk:sync", () => {
    if (!D || document.activeElement?.matches("input, textarea, select")) return;
    renderSession();
    if (state.page && state.page !== "checkout") renderPage();
  });
  // Ganti kategori iklan: kolom detail menyesuaikan (mis. Tahun & Kilometer untuk mobil, Luas untuk tanah)
  $("page").addEventListener("change", (e) => {
    if (e.target.id === "ad-sub") { $("ad-attrs").innerHTML = adAttrsHTML(e.target.value); adMeetNote(); }
    if (e.target.id === "ad-days") $("ad-fee").textContent = adFee(Number(e.target.value));
  });
  $("page").addEventListener("submit", (e) => {
    if (e.target.id === "ad-form") { e.preventDefault(); return submitAd(e.target); }
    if (e.target.id === "rb-form") { e.preventDefault(); return submitRekber(e.target); }
    if (e.target.id !== "checkout-form") return;
    e.preventDefault();
    submitCheckout(e.target);
  });

  async function init() {
    showState("loading");
    try {
      D = await loadData();
    } catch (err) {
      console.warn("pusatku: gagal memuat data", err);
      showState("error");
      return;
    }
    // Kategori khusus owner (ownerOnly, mis. Convert Mata Uang): item dari toko mitra diabaikan
    const blocked = D.ITEMS.filter((it) => D.TYPES[it.type]?.ownerOnly && it.store);
    if (blocked.length) {
      console.warn("pusatku: item kategori khusus pusatku.com dari toko mitra diabaikan:", blocked.map((it) => it.id));
      D = { ...D, ITEMS: D.ITEMS.filter((it) => !blocked.includes(it)) };
    }
    // Jumlah di menu kategori tidak menghitung item habis (karena tidak tampil saat menjelajah)
    // Iklan Marketplace dari pengguna yang sudah disetujui owner ikut tampil di katalog
    const userAds = PK.ads.get().filter((a) => PK.adStatus(a) === "live").map((a) => ({ ...a, type: "classified" }));
    if (userAds.length) D = { ...D, ITEMS: [...D.ITEMS, ...userAds] };
    countByType = D.ITEMS.filter((it) => !isSoldOut(it))
      .reduce((acc, it) => ((acc[it.type] = (acc[it.type] || 0) + 1), acc), {});
    moduleByType = Object.fromEntries(D.MODULES.map((m) => [m.type, m]));
    storeById = Object.fromEntries((D.STORES || []).map((s) => [s.id, s]));
    haystack = new Map(D.ITEMS.map((it) =>
      [it.id, norm([it.title, it.summary, it.owner, storeById[it.store]?.name, D.TYPES[it.type]?.label, D.TYPES[it.type]?.subs?.find((x) => x.id === it.sub)?.label, ...(it.tags || []),
        ...(it.platforms || []).flatMap((p) => [p.os, PLATFORMS[p.os]?.label, PLATFORMS[p.os]?.sub])].filter(Boolean).join(" "))]));
    renderStatic();
    // Baca ?item= sebelum render(), karena render() menulis ulang URL
    const params = new URLSearchParams(location.search);
    const item = params.get("item");
    const hal = params.get("hal");
    if (hal && PAGES[hal]) { state.page = hal; document.querySelector("main").classList.add("is-page"); }
    else readURL();
    render();
    renderSession();
    if (state.page) showPage(hal);
    if (item && !state.page) openDetail(item); // di ?hal=rekber, item hanya mengisi formulir
    // ?chat=pembelian|penjualan: dibuka dari panel mitra/owner
    const chat = params.get("chat");
    if (chat) { openChat(); chatRole = chat === "penjualan" ? "seller" : "all"; renderChatList(); }
  }

  init();
})();
