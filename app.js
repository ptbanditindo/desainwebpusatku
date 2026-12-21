(() => {
  const PAGE_SIZE = 9;
  const TILE_PAGE = 60; // Topup, Pulsa & Game: ubin kecil, banyak sekaligus (ratusan brand game, voucher, dst.)
  const $ = (id) => document.getElementById(id);
  const esc = (s = "") =>
    String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const rupiah = (n) =>
    new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);
  const norm = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

  // special: null | "diskon" | "terlaris" (dari tombol "Lihat semua" atau menu ≡)
  const state = { type: "all", q: "", special: null, sub: null, shown: PAGE_SIZE, item: null };
  // Label kategori aktif, mis. "Produk Digital", "Jasa · Website"
  const subLabel = () => D.TYPES[state.type]?.subs?.find((x) => x.id === state.sub)?.label;
  const typeLabel = () => D.TYPES[state.type].label + (subLabel() ? ` · ${subLabel()}` : "");
  const hasSubPanel = (t) => !!t.subs?.length;
  let D, countByType, haystack, moduleByType;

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
  const canCart = (it) => !!D?.site.draft && it.type !== "service" && it.type !== "gateway" && it.price != null && !isAffiliate(it) && !it.platforms?.length && !isSoldOut(it)
    && ["own", "service"].includes(it.type);
  const SPECIAL = {
    diskon: { title: "Sedang diskon", pill: "Diskon", test: isDiscount },
    terlaris: { title: "Terlaris", pill: "Terlaris", test: isBest },
  };
  // Item yang sudah tampil di seksi Diskon/Terlaris tidak diulang di "Item lainnya"
  let shownInSections = new Set();
  let rebrandOn = false;

  /* ---------- Data: inline (data.js) atau JSON dari site.dataUrl ---------- */
  /* Produk affiliate dari Lynk.id: file hasil sinkron server (dev/lynk_sync.py), bukan panggilan API dari browser.
     Bila ada produk, contoh Affiliate di data.js diganti, dan subkategori Affiliate diambil dari jenis produk Lynk.id
     (jenis baru = subkategori baru). Bila file belum ada atau kosong, contoh tetap dipakai. */
  async function withLynk(base) {
    const url = base.site.lynk?.dataUrl;
    if (!url) return base;
    try {
      const res = await fetch(url, { cache: "no-cache" });
      if (!res.ok) return base;
      const lynk = await res.json();
      if (!lynk.items?.length) return base;
      return {
        ...base,
        TYPES: { ...base.TYPES, affiliate: { ...base.TYPES.affiliate, subs: lynk.subs || [] } },
        ITEMS: [...base.ITEMS.filter((it) => it.type !== "affiliate"), ...lynk.items],
      };
    } catch { return base; } // file tidak terbaca: katalog tetap jalan dengan contoh
  }
  /* Isi katalog mengikuti panel owner: perubahan owner (nama, harga, subkategori, sembunyikan) dan produk baru
     yang ditambah di panel langsung berlaku di katalog. Tanpa data panel, katalog memakai data.js apa adanya.
     Affiliate: begitu ada produk asli (panel atau sinkron Lynk.id), contoh Affiliate di data.js disembunyikan. */
  function withOwnerProducts(base) {
    const store = PK.panel.get("admin");
    const panel = store?.products;
    if (!panel?.length) return base;
    const byId = new Map(panel.map((p) => [p.id, p]));
    const removed = new Set(store.removed || []); // produk bawaan yang dihapus owner di panel
    const apply = (p, it = {}) => {
      const service = p.type === "service" && p.priceFrom;
      return {
        // Kategori produk bawaan selalu dari data.js (salinan lama di panel tidak menimpanya)
        ...it, id: p.id, type: p.local ? p.type : it.type || p.type, title: p.title,
        sub: p.sub || "", subLabel: p.subLabel || "",
        description: p.desc || it.description || "",
        summary: p.desc && p.desc !== (it.description || it.summary) ? p.desc.split("\n")[0].slice(0, 140) : it.summary || "",
        // harga kosong di panel → pakai harga data.js
        price: service ? null : p.price ?? it.price ?? null, priceFrom: service ? p.price : it.priceFrom ?? null, priceWas: p.priceWas ?? null,
        image: p.image || it.image || "", url: p.url || it.url || "",
        owner: p.owner ?? it.owner, platform: p.platform || it.platform,
        status: p.status === "soldout" ? "soldout" : it.status === "soldout" ? undefined : it.status,
        ...(p.local ? { source: "owner" } : {}),
      };
    };
    let items = base.ITEMS
      .filter((it) => byId.get(it.id)?.status !== "hidden" && !removed.has(it.id))
      .map((it) => (byId.has(it.id) && !it.source ? apply(byId.get(it.id), it) : it));
    const added = panel.filter((p) => p.local && p.status !== "hidden" && (p.type !== "affiliate" || p.url)).map((p) => apply(p));
    items = [...items, ...added];
    // Anti duplikat: produk yang sama (judul atau halaman produk) hanya tampil sekali; yang pertama dipertahankan
    items = items.filter((it, i) => !PK.findDuplicate(it, items.slice(0, i)));
    if (items.some((it) => it.type === "affiliate" && it.source)) {
      items = items.filter((it) => it.type !== "affiliate" || it.source); // contoh Affiliate disembunyikan
    }
    return { ...base, ITEMS: items };
  }
  /* Subkategori mengikuti isi katalog: tiap kategori hanya menampilkan subkategori yang dipakai produknya.
     Nama diambil dari produk (subLabel), lalu dari daftar di data.js/Lynk.id, lalu dari id-nya. Urutan: yang sudah
     dikenal dulu, lalu yang baru sesuai urutan kemunculan. Subkategori tanpa produk hilang sendiri. */
  function withAutoSubs(base) {
    const TYPES = {};
    for (const [t, def] of Object.entries(base.TYPES)) {
      const known = def.subs || [];
      const found = new Map();
      for (const it of base.ITEMS) {
        if (it.type !== t || !it.sub || found.has(it.sub)) continue;
        const label = it.subLabel || known.find((x) => x.id === it.sub)?.label || it.sub.replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase());
        found.set(it.sub, label);
      }
      const subs = [
        ...known.filter((x) => found.has(x.id)).map((x) => ({ ...x, label: found.get(x.id) || x.label })),
        ...[...found].filter(([id]) => !known.some((x) => x.id === id)).map(([id, label]) => ({ id, label })),
      ];
      TYPES[t] = { ...def, subs };
    }
    return { ...base, TYPES };
  }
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
    // Item affiliate langsung menuju situs lain (tidak lewat modul pusatku.com)
    const external = t.external || isAffiliate(it);
    const mod = moduleByType[it.type];
    const reachable = it.url && (external || !mod || mod.live);
    if (!reachable) return { disabled: true, label: "Segera hadir" };
    const label = isAffiliate(it) && it.platform ? `Beli di ${it.platform}` : t.actionLabel;
    return { disabled: false, label: label + (external ? " ↗" : ""), href: it.url, external, sponsored: isAffiliate(it) };
  }

  function priceHTML(it) {
    const html = priceBase(it);
    // Label Nego/Net menempel di dalam elemen harga (tidak terpisah di baris harga kartu)
    return it.nego == null ? html : html.replace(/<\/span>$/, ` <span class="price__tag">${it.nego ? "Nego" : "Net"}</span></span>`);
  }
  function priceBase(it) {
    if (isDiscount(it)) return `<span class="price">
      <s class="price__was"><span class="sr-only">Harga sebelum diskon </span>${rupiah(it.priceWas)}</s>
      <span class="sr-only">Harga sekarang </span>${rupiah(it.price)}</span>`;
    if (isClassified(it) && it.price != null) return `<span class="price">${rupiah(it.price)}${it.priceUnit ? `<small class="price__unit">${esc(it.priceUnit)}</small>` : ""}${it.negotiable ? ` <small class="price__unit">· bisa nego</small>` : ""}</span>`;
    if (it.price === 0) return `<span class="price">Gratis</span>`;
    if (it.price != null && it.priceMax > it.price) return `<span class="price">${rupiah(it.price)} – ${rupiah(it.priceMax)}</span>`; // harga rentang (jasa)
    if (it.price != null) return `<span class="price">${rupiah(it.price)}</span>`;
    if (it.priceFrom != null) return `<span class="price"><small>mulai dari</small>${rupiah(it.priceFrom)}</span>`;
    if (isAffiliate(it)) return `<span class="price--none">Harga di ${esc(it.platform || "situs penyedia")}</span>`;
    if (it.platforms?.length) return `<span class="price--none">${esc(it.platforms.map((p) => PLATFORMS[p.os]?.short || p.os).join(" · "))}</span>`;
    if (it.priceNote) return `<span class="price--none">${esc(it.priceNote)}</span>`;
    return `<span></span>`;
  }

  /* ---------- Marketplace: aksi di detail iklan ----------
     Marketplace hanya mempertemukan pembeli dan penjual: uang tidak lewat pusatku.com.
     Transaksi dilakukan langsung saat bertemu. Rekening Bersama adalah layanan terpisah
     untuk pengguna yang bertemu di luar pusatku.com. */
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
    const vehicle = it.sub === "mobil" || it.sub === "motor";
    const property = ["tanah", "rumah", "kos", "kontrakan"].includes(it.sub);
    const check = vehicle ? "Cocokkan nama di BPKB dan STNK dengan KTP penjual, dan periksa nomor rangka serta mesinnya."
      : property ? "Cocokkan nama di sertifikat atau surat kepemilikan dengan KTP penjual atau pemilik."
      : "Periksa kondisi dan kelengkapan barang sebelum membayar.";
    return `
      <div class="buy-row"><button class="btn btn--primary" type="button" data-chat="${esc(it.id)}">${icon("chat")}<span>Tanya admin tentang iklan ini</span></button></div>
      <div class="tips">
        <p class="tips__title">Transaksi langsung dengan penjual</p>
        <p>pusatku.com hanya menayangkan iklan ini. Pembayaran dilakukan langsung antara Anda dan penjual saat bertemu, bukan lewat pusatku.com.</p>
        <ul>
          <li>Bertemu langsung dan lihat ${vehicle ? "kendaraannya" : property ? "lokasinya" : "barangnya"} sendiri, bersama orang yang Anda percaya.</li>
          <li>${check}</li>
          <li>Bayar setelah semuanya diperiksa. Jangan transfer uang muka sebelum bertemu.</li>
          <li>Bertemu di tempat ramai atau di lokasi barang, pada siang hari.</li>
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

  /* ---------- Chat dengan admin pusatku.com ----------
     Daftar percakapan: satu per produk, plus satu percakapan umum.
     Tombol chat di detail produk/pesanan langsung membuka percakapan produk itu.
     Belum ada layanan chat: pesan disimpan seperti pesanan (perangkat ini, dibagi lewat server pratinjau). */
  const chatButtonHTML = (it) => (isAffiliate(it) || isClassified(it) || it.type === "service" || it.type === "gateway" ? "" // affiliate: transaksi di situs penjual; iklan: tombol chat ada di aksinya
    : `<button class="btn btn--wide btn--chat" type="button" data-chat="${esc(it.id)}">${icon("chat")}<span>Chat admin pusatku.com</span></button>`);
  let chatOpener = null;
  const initial = (name) => (String(name).replace(/[^A-Za-z0-9]/g, "")[0] || "?").toUpperCase();
  const chatView = { conv: null, order: null };
  const ago = (t) => {
    const m = Math.round((Date.now() - t) / 60000);
    return m < 1 ? "baru saja" : m < 60 ? `${m} mnt lalu` : m < 1440 ? `${Math.round(m / 60)} jam lalu` : PK.dateID(t);
  };
  const convMeta = (id) => {
    const it = id !== "umum" && D.ITEMS.find((i) => i.id === id);
    return { id, title: it ? it.title : "Pertanyaan umum", image: it?.image || "", it };
  };
  function openChat(itemId = null, orderId = null) {
    chatOpener = document.activeElement;
    Object.assign(chatView, { conv: itemId || null, order: orderId || null });
    renderChat();
    if (!$("chat").open) $("chat").showModal();
  }
  function renderChat() {
    const { conv } = chatView;
    $("chat-back").hidden = !conv;
    const send = '<svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"><path d="M4 12l16-8-6 16-2.5-6.5z"/></svg>';
    const chev = '<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>';
    const login = session ? "" : `<div class="chat__login"><p><strong>Masuk untuk mulai chat.</strong> Riwayat chat tersimpan di akun Anda.</p>
      <button class="btn btn--primary" type="button" data-chat-login>Masuk</button></div>`;
    if (conv) {
      const m = convMeta(conv);
      const c = PK.chats.get().find((x) => x.id === conv);
      const order = c?.order || chatView.order;
      $("chat-title").textContent = "Admin pusatku.com";
      $("chat-body").innerHTML = `
        ${m.it ? `<div class="chat__item">${m.image ? `<img src="${esc(m.image)}" alt="" width="64" height="48">` : ""}
          <div><p class="chat__item-title">${esc(m.title)}</p>${order ? `<p class="line__meta">Sudah dibeli · No. pesanan ${esc(order)}</p>` : priceHTML(m.it)}</div></div>` : ""}
        <div class="chat__thread" id="chat-thread" aria-live="polite">
          <p class="msg msg--them"><span class="sr-only">Admin pusatku.com: </span>Halo, ada yang bisa kami bantu${m.it ? ` tentang "${esc(m.title)}"` : ""}?</p>
          ${(c?.msgs || []).map((x) => `<p class="msg msg--${x.from === "me" ? "me" : "them"}"><span class="sr-only">${x.from === "me" ? "Anda" : "Admin pusatku.com"}: </span>${esc(x.text)}</p>`).join("")}
        </div>
        ${login}
        <form class="chat__composer" id="chat-form">
          <label class="sr-only" for="chat-input">Tulis pesan</label>
          <input id="chat-input" type="text" maxlength="1000" autocomplete="off" placeholder="${session ? "Tulis pesan" : "Masuk dulu untuk menulis pesan"}" ${session ? "" : "disabled"}>
          <button class="btn btn--primary" type="submit" ${session ? "" : "disabled"}>Kirim</button>
        </form>
        <p class="chat__warn"><svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5l7 2.8v5.2c0 4.3-2.9 7.6-7 9-4.1-1.4-7-4.7-7-9V6.3z"/><path d="M8.8 12l2.2 2.2 4.2-4.4"/></svg>
          <span>Admin pusatku.com tidak pernah meminta kata sandi, kode OTP, atau transfer ke rekening pribadi.</span></p>`;
      const th = $("chat-thread");
      th.scrollTop = th.scrollHeight;
      return;
    }
    const list = PK.chats.get().filter((c) => c.msgs?.length).sort((a, b) => b.updated - a.updated);
    $("chat-title").textContent = "Percakapan";
    $("chat-body").innerHTML = `${login}
      ${list.length ? `<ul class="convs">${list.map((c) => {
        const last = c.msgs[c.msgs.length - 1];
        return `<li><button class="conv" type="button" data-chat-open="${esc(c.id)}">
          <span class="chat__avatar chat__avatar--admin" aria-hidden="true">p</span>
          <span class="conv__body"><span class="conv__meta">${esc(c.title)}${c.order ? " · Sudah dibeli" : ""} · ${esc(ago(c.updated))}</span>
            <span class="conv__last">${last.from === "me" ? "Anda: " : ""}${esc(last.text)}</span></span>${chev}</button></li>`;
      }).join("")}</ul>`
        : `<p class="chat__empty">Belum ada percakapan. Buka produk lalu tekan Chat admin, atau mulai percakapan baru.</p>`}
      <button class="btn btn--primary chat-new" type="button" data-chat-open="umum">Percakapan baru ${send}</button>`;
  }
  function sendChat(text) {
    const id = chatView.conv;
    const all = PK.chats.get();
    let c = all.find((x) => x.id === id);
    if (!c) { const m = convMeta(id); c = { id, title: m.title, image: m.image, msgs: [] }; all.push(c); }
    if (chatView.order && !c.order) c.order = chatView.order; // owner tahu ini pertanyaan dari pembeli produk tersebut
    c.msgs.push({ from: "me", text, at: Date.now() });
    c.updated = Date.now();
    PK.chats.set(all);
    renderChat();
    $("chat-input").focus();
  }

  // Tombol aksi hanya muncul di jendela detail, bukan di kartu
  function actionButtonHTML(it) {
    if (it.platforms?.length) return platformsHTML(it);
    if (isClassified(it)) return classifiedActionsHTML(it);
    if (it.type === "service") return `<button class="btn btn--primary btn--wide" type="button" data-chat="${esc(it.id)}">${icon("chat")}<span>Konsultasi dulu</span></button>
      <p class="detail__note">Harga final disepakati lewat chat. Pembayaran memakai Rekening Bersama: dana ditahan pusatku.com sampai pekerjaan Anda terima.</p>`;
    if (it.type === "gateway") return `<button class="btn btn--primary btn--wide" type="button" data-chat="${esc(it.id)}">${icon("chat")}<span>Daftar jadi merchant</span></button>
      <p class="detail__note">Akun dan verifikasi data diri dibuat atas nama usaha Anda di penyedia berizin. Dana langsung masuk ke akun Anda; pusatku.com tidak memegang dana.</p>`;
    if (canCart(it)) {
      return `<div class="buy-row">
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
    // Affiliate dibuka di tab yang sama: tombol Kembali browser/HP langsung kembali ke pusatku.com
    // (tombol ← di halaman Lynk.id dikendalikan Lynk.id dan selalu ke beranda toko Lynk.id).
    const newTab = a.external && !a.sponsored;
    const ext = a.external ? `${newTab ? ' target="_blank"' : ""} rel="${a.sponsored ? "sponsored " : ""}noopener"` : "";
    const where = it.platform ? `halaman penjual di ${it.platform}` : `situs ${it.owner || "penjual"}`;
    const note = isAffiliate(it)
      ? `Tautan affiliate: pusatku.com mendapat komisi kecil tanpa biaya tambahan untuk Anda. Tekan tombol Kembali di browser atau HP untuk kembali ke pusatku.com.`
      : "";
    // Affiliate: pusatku.com hanya menampilkan informasi dari penjual, jadi pembeli diminta membaca deskripsi lengkapnya dulu
    const notice = isAffiliate(it) ? `<div class="tips" role="note">
        <p class="tips__title">Bijak sebelum membeli</p>
        <ul>
          <li>pusatku.com hanya menampilkan informasi produk dari penjual. Isi produk, harga, dan ketentuannya sepenuhnya tanggung jawab penjual.</li>
          <li>Baca dulu deskripsi lengkapnya di ${esc(where)}: apa yang Anda dapat, cara pengirimannya, dan ketentuan refund.</li>
          <li>Pembelian, pembayaran, dan bantuan pembeli diurus penjual di sana, bukan oleh pusatku.com.</li>
        </ul>
      </div>` : "";
    return `${notice}${note ? `<p class="detail__note">${esc(note)}</p>` : ""}
      <a class="btn btn--wide ${a.external ? "btn--outline" : "btn--primary"}" href="${esc(a.href)}"${ext}>${esc(a.label)}${newTab ? '<span class="sr-only"> (tab baru)</span>' : ""}</a>
      ${isAffiliate(it) ? `<button class="link-btn report-btn" type="button" data-report="${esc(it.id)}">${icon("flag")}<span>Laporkan produk ini</span></button>` : ""}`;
  }

  /* ---------- Laporkan produk affiliate ----------
     Tanpa perlu masuk, supaya melapor mudah. Laporan ditinjau owner di panel owner → Laporan. */
  let reportOpener = null;
  function openReport(itemId) {
    const it = D.ITEMS.find((i) => i.id === itemId);
    if (!it) return;
    reportOpener = document.activeElement;
    $("report").innerHTML = `
      <form class="modal__form" id="report-form" data-item="${esc(it.id)}" novalidate>
        <div class="modal__head"><h2 id="report-title">Laporkan produk</h2>
          <button class="icon-btn" type="button" data-report-close aria-label="Tutup"><svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button></div>
        <div class="modal__body report">
          <p class="report__item">${esc(it.title)}</p>
          <fieldset class="field"><legend class="field__legend">Apa masalahnya?</legend>
            <div class="radios">${Object.entries(PK.REPORT_REASON).map(([k, t], i) => `
              <label class="radio"><input type="radio" name="reason" value="${k}" ${i === 0 ? "checked" : ""}><span>${esc(t)}</span></label>`).join("")}
            </div></fieldset>
          <div class="field"><label for="report-detail">Keterangan</label><textarea id="report-detail" name="detail" rows="3" aria-describedby="report-detail-hint report-detail-err"></textarea>
            <p class="field__hint" id="report-detail-hint">Opsional, kecuali memilih Lainnya. Mis. apa yang berbeda, atau tautan yang tidak bisa dibuka.</p><p class="field__err" id="report-detail-err"></p></div>
          <p class="field__hint">${session ? `Dikirim atas nama ${esc(session.name)}.` : "Anda tidak perlu masuk untuk melapor."} Admin pusatku.com akan memeriksa setiap laporan.</p>
        </div>
        <div class="modal__foot"><button class="btn btn--ghost" type="button" data-report-close>Batal</button><button class="btn btn--primary" type="submit">Kirim laporan</button></div>
      </form>`;
    $("report").showModal();
    $("report").querySelector('input[name="reason"]').focus();
  }
  function submitReport(f) {
    const it = D.ITEMS.find((i) => i.id === f.dataset.item);
    const reason = f.elements.reason.value;
    const detail = f.elements.detail.value.trim();
    const bad = reason === "other" && !detail;
    $("report-detail-err").textContent = bad ? "Tuliskan masalahnya bila memilih Lainnya." : "";
    f.elements.detail.setAttribute("aria-invalid", String(bad));
    if (bad) return f.elements.detail.focus();
    const all = PK.reports.get();
    all.push({ id: PK.newId("LP"), created: Date.now(), status: "new", itemId: it?.id, itemTitle: it?.title || "", url: it?.url || "",
      reason, detail, reporter: session?.name || "Tanpa nama", demo: true });
    PK.reports.set(all);
    $("report").innerHTML = `<div class="modal__form">
      <div class="modal__head"><h2 id="report-title">Laporan terkirim</h2></div>
      <div class="modal__body"><p>Terima kasih. Admin pusatku.com akan memeriksa produk ini dan menurunkannya bila memang bermasalah.</p></div>
      <div class="modal__foot"><button class="btn btn--primary" type="button" data-report-close>Tutup</button></div></div>`;
    $("report").querySelector("[data-report-close]").focus();
  }
  document.addEventListener("click", (e) => {
    const r = e.target.closest("[data-report]");
    if (r && D) return openReport(r.dataset.report);
    if (e.target.closest("[data-report-close]") || e.target === $("report")) $("report").close();
  });
  $("report").addEventListener("submit", (e) => { e.preventDefault(); submitReport(e.target); });
  $("detail-body").addEventListener("submit", (e) => { if (e.target.id === "topup-form") { e.preventDefault(); submitTopup(e.target); } });
  $("report").addEventListener("close", () => { if (reportOpener?.isConnected) reportOpener.focus({ preventScroll: true }); reportOpener = null; });

  function labelsHTML(it) {
    const t = D.TYPES[it.type] || { label: it.type };
    const st = it.status && D.STATUS[it.status];
    return `<div class="card__labels">
        ${isAffiliate(it) ? `<span class="badge">${esc(t.label)}</span>` : ""}
        ${isDiscount(it) ? `<span class="badge badge--hemat">Hemat ${pctOff(it)}%</span>` : ""}
        ${isBest(it) ? `<span class="badge badge--best">Terlaris</span>` : ""}
        ${(() => { const ser = PK.seriesParts(it, D.ITEMS); return ser && ser.parts.length > 1 ? `<span class="badge">Seri · ${ser.parts.length} bagian</span>` : ""; })()}
        ${st ? `<span class="badge badge--status">${esc(st.label)}</span>` : ""}
      </div>`;
  }

  /* ---------- Penjual di kartu dan detail ----------
     Produk sendiri: lambang "p" navy + "Dijual oleh pusatku.com" (dan lambang di pojok foto).
     Affiliate: lambang p + "Rekomendasi pusatku.com". Iklan: ikon orang + nama pengiklan. */
  const MARK = `<svg class="seller__mark" aria-hidden="true" viewBox="0 0 64 64" width="16" height="16"><rect x="14" y="14" width="8" height="40" rx="4" fill="currentColor"/><circle cx="33" cy="27" r="11" fill="none" stroke="currentColor" stroke-width="8"/><circle cx="33" cy="27" r="3.5" fill="currentColor"/></svg>`;
  const isOwn = (it) => !isClassified(it);
  const OWN_VERB = { service: "Dikerjakan oleh", convert: "Dilayani oleh", app: "Dibuat oleh", gateway: "Disediakan oleh" };
  function sellerHTML(it, detail = false) {
    if (isClassified(it)) {
      return `<p class="seller">${icon("user")}<span>Iklan dari <strong>${esc(it.owner || "pengguna")}</strong>${it.location ? ` · ${esc(it.location)}` : ""}</span></p>`;
    }
    // Affiliate: sebutkan saja website asalnya (mis. "Dari Lynk.id"), plus nama kreator bila diketahui.
    // Tanpa platform, nama domain diambil dari tautan produk.
    if (isAffiliate(it)) {
      let site = it.platform;
      if (!site && it.url) { try { site = new URL(it.url).hostname.replace(/^www\./, ""); } catch { /* tautan tidak valid */ } }
      const parts = [site && `Dari <strong>${esc(site)}</strong>`, it.owner && esc(it.owner)].filter(Boolean);
      return parts.length ? `<p class="seller">${icon("link")}<span>${parts.join(" · ")}</span></p>` : "";
    }
    if (!detail) return ""; // kartu: cukup di detail
    const verb = OWN_VERB[it.type] || "Dijual langsung oleh";
    return `<p class="seller seller--own">${MARK}<span>${verb} <strong>pusatku.com</strong></span></p>`;
  }

  // Seluruh kartu bisa diklik: tombol judul diregangkan menutupi kartu (pola "stretched link")
  // Ubin kecil untuk Topup, Pulsa & Game: sampul + nama + jumlah pilihan (klik = detail, sama seperti kartu)
  function tileHTML(it) {
    const groups = it.topup?.groups || [];
    const total = groups.reduce((n, g) => n + g.p.length, 0);
    const ready = groups.reduce((n, g) => n + g.p.filter((p) => p.s).length, 0);
    const meta = !ready ? "Belum tersedia" : `${ready} pilihan`;
    return `<article class="tile${ready ? "" : " tile--off"}">
      ${it.image ? `<img class="tile__img" src="${esc(it.image)}" alt="" width="160" height="120" loading="lazy" decoding="async">` : ""}
      <h3 class="tile__name"><button class="card__open" type="button" data-item="${esc(it.id)}">${esc(it.title)}</button></h3>
      <p class="tile__meta">${esc(meta)}${ready && ready < total ? ` <span class="sr-only">dari ${total}</span>` : ""}</p>
    </article>`;
  }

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
        <h2 class="detail__title" id="detail-title" tabindex="-1">${esc(it.title)}</h2>
        ${sellerHTML(it, true)}
        ${D.TYPES[it.type]?.ownerNote ? `<p class="detail__note">${esc(D.TYPES[it.type].ownerNote)}</p>` : ""}
        ${it.attrs?.length ? `<dl class="attrs">${it.attrs.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>` : ""}
        <div class="detail__desc">${desc.split(/\n{2,}/).map((p) => `<p>${esc(p)}</p>`).join("")}</div>
        ${seriesHTML(it)}
        ${it.topup ? topupFormHTML(it) : `${it.platforms?.length && it.price == null ? "" : `<div class="detail__buy">${priceHTML(it)}</div>`}
        ${actionButtonHTML(it)}`}
        ${chatButtonHTML(it)}
        ${pairsHTML(it)}
      </div>`;
    if (!$("detail").open) $("detail").showModal();
    $("detail").scrollTop = 0;
    state.item = id;
    if (it.topup) loadTopupPrices(it);
    if (push) syncURL();
  }
  // Seri (Part 1, 2, 3, …): tampilkan semua bagian supaya pembeli tidak hanya membeli sebagian
  /* ---------- Topup & Pulsa (Digiflazz): formulir di detail ----------
     Katalog dari data/topup-katalog.json: satu kartu per brand; it.topup.groups = [{t: jenis, p: [{l, d, s, i}]}].
     Setiap produk tampil satu kali; seller cadangan diatur di server (dev/digiflazz.py, fungsi beli).
     Pembayaran belum tersambung: tombol "Segera hadir" sampai payment gateway + server Digiflazz siap. */
  const onlyDigits = (s) => String(s || "").replace(/\D/g, "").replace(/^62/, "0");
  const TOPUP_INPUT = {
    phone: [{ id: "no", label: "Nomor HP tujuan", type: "tel", hint: "Contoh: 081234567890" }],
    pln: [{ id: "no", label: "Nomor meter / ID pelanggan PLN", hint: "11 sampai 12 angka di meteran atau struk" }],
    customer: [{ id: "no", label: "Nomor pelanggan", hint: "Lihat di kartu, tagihan, atau aplikasi layanannya" }],
    email: [{ id: "no", label: "Email atau nomor HP penerima", type: "text", hint: "Kode voucher dikirim ke sini" }],
    account: [{ id: "no", label: "Username atau tautan akun", type: "text", hint: "Pastikan akunnya publik" }],
    game: [{ id: "uid", label: "User ID / Player ID", hint: "Angka di profil game" }],
  };
  // Game yang butuh kolom tambahan
  const GAME_FIELDS = {
    "MOBILE LEGENDS": [{ id: "uid", label: "User ID", hint: "Angka di profil game, mis. 12345678" }, { id: "zone", label: "Zone ID", hint: "Angka dalam kurung di sebelah User ID" }],
    "GENSHIN IMPACT": [{ id: "uid", label: "UID", hint: "9 angka di pojok kanan bawah layar game" }, { id: "server", label: "Server", options: ["Asia", "America", "Europe", "TW, HK, MO"] }],
    "HONKAI STAR RAIL": [{ id: "uid", label: "UID", hint: "Angka di profil game" }, { id: "server", label: "Server", options: ["Asia", "America", "Europe", "TW, HK, MO"] }],
  };
  function operatorOf(num) {
    const n = onlyDigits(num);
    if (n.length < 4) return null;
    return D.ITEMS.find((x) => x.type === "topup" && x.sub === "pulsa" && x.topup?.prefixes?.includes(n.slice(0, 4))) || null;
  }
  // Sampul untuk brand tanpa logo resmi: warna + ikon jenis produk + nama brand; topup negara memakai benderanya
  const COVER_BG = { template: "#2E3A6E", "ebook-kursus": "#1D4A5C", "anak-edukasi": "#5A3E2B", planner: "#2C5A3A",
    "aset-desain": "#5A2B4A", "prompt-ai": "#153E75", "lainnya-digital": "#2B3542", pulsa: "#153E75", data: "#153E75", emoney: "#1D4A5C", game: "#2E3A6E", voucher: "#5A3E2B", tv: "#1D4A5C",
    pln: "#5A4A12", gas: "#5A3E2B", esim: "#153E75", bundling: "#2E3A6E", "luar-negeri": "#2B3542",
    it: "#153E75", uiux: "#5A2B4A", gateway: "#2C5A3A" };
  // Ikon putih (koordinat 24x24), digambar besar di atas nama
  const COVER_GLYPH = {
    game: '<path d="M7 8h10a5 5 0 0 1 5 5v1.5a2.5 2.5 0 0 1-4.4 1.6L16 14H8l-1.6 2.1A2.5 2.5 0 0 1 2 14.5V13a5 5 0 0 1 5-5z"/><path fill="COLOR" d="M6 11h1.5V9.5h1V11H10v1H8.5v1.5h-1V12H6zM15.5 10.5a.9.9 0 1 0 0 1.8.9.9 0 0 0 0-1.8zM17.6 12.4a.9.9 0 1 0 0 1.8.9.9 0 0 0 0-1.8z"/>',
    voucher: '<path d="M3 7h18v3.2a1.8 1.8 0 0 0 0 3.6V17H3v-3.2a1.8 1.8 0 0 0 0-3.6z"/><path fill="COLOR" d="M9.5 8.5h1v1h-1zm0 2.5h1v1h-1zm0 2.5h1v1h-1z"/>',
    tv: '<path d="M3 6h18v11H3z"/><path d="M9 19h6v1.5H9z"/><path fill="COLOR" d="M5 8h14v7H5z"/>',
    esim: '<path d="M7 3h7l4 4v14H7z"/><path fill="COLOR" d="M9.5 11h6v6.5h-6z"/>',
    gas: '<path d="M12 3c3 4 6 6.5 6 10.5A6 6 0 0 1 6 13.5C6 10 8.5 8 9.5 5.5 11 8 12 9 12 11c1-1.5 1-4.5 0-8z"/>',
    bundling: '<path d="M4 8l8-4 8 4v9l-8 4-8-4z"/><path fill="COLOR" d="M12 12.2L5 8.7v.9l7 3.5 7-3.5v-.9z"/>',
    it: '<path d="M3 4h18v12H3z"/><path d="M9 18h6v2H9z"/><path fill="COLOR" d="M5 6h14v8H5z"/><path d="M7 8l3 2-3 2zM11 12h5v1.3h-5z"/>',
    gateway: '<path d="M2 6h20v13H2z"/><path fill="COLOR" d="M2 9h20v2.5H2zM5 14h5v2H5z"/>',
    uiux: '<path d="M6 2h12v20H6z"/><path fill="COLOR" d="M8 4h8v14H8z"/><path d="M9 6h6v3H9zM9 10h3v6H9zM13 10h2v2.5h-2zM13 13.5h2v2.5h-2z"/>',
    default: '<path d="M4 6h16v13H4z"/><path fill="COLOR" d="M4 9h16v1.5H4zM15 13.5h3v1.5h-3z"/>',
    template: '<path d="M4 4h16v16H4z"/><path fill="COLOR" d="M6 6h12v4H6zM6 12h5v6H6zM13 12h5v2h-5zM13 16h5v2h-5z"/>',
    "ebook-kursus": '<path d="M3 5c3-1 6-1 9 1 3-2 6-2 9-1v14c-3-1-6-1-9 1-3-2-6-2-9-1z"/><path fill="COLOR" d="M11.3 6.5h1.4v12.5h-1.4z"/>',
    "anak-edukasi": '<path d="M12 3l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.3 6.8 19l1-5.8L3.6 9.1l5.8-.8z"/>',
    planner: '<path d="M5 5h14v15H5z"/><path d="M8 3h1.6v4H8zM14.4 3H16v4h-1.6z"/><path fill="COLOR" d="M7 10h10v1.4H7zM7 13h10v1.4H7zM7 16h6v1.4H7z"/>',
    "aset-desain": '<path d="M12 3a9 9 0 1 0 0 18c1.2 0 1.6-1 1.1-1.9-.5-.9 0-2.1 1.2-2.1H17a4 4 0 0 0 4-4c0-5-4-10-9-10z"/><path fill="COLOR" d="M7.5 11a1.5 1.5 0 1 0 0 .01zM10 7.5a1.5 1.5 0 1 0 0 .01zM14.5 7.5a1.5 1.5 0 1 0 0 .01z"/>',
    "prompt-ai": '<path d="M4 5h16v11H9l-5 4z"/><path fill="COLOR" d="M7.5 9.5l2 1.5-2 1.5zM11 12h5v1.3h-5z"/>',
    "lainnya-digital": '<path d="M4 18h16v2H4zM5 11h3v6H5zM10.5 7h3v10h-3zM16 4h3v13h-3z"/>',
  };
  const FLAGS = {
    china: '<rect width="800" height="600" fill="#DE2910"/><path fill="#FFDE00" d="M160 90l23.5 72.4H260l-61.7 44.8 23.6 72.4L160 234.8l-61.6 44.8 23.5-72.4-61.6-44.8h76.1z"/>',
    vietnam: '<rect width="800" height="600" fill="#DA251D"/><path fill="#FFFF00" d="M400 150l35.3 108.6h114.2l-92.4 67.1 35.3 108.6L400 367.2l-92.4 67.1 35.3-108.6-92.4-67.1h114.2z"/>',
    thailand: '<rect width="800" height="600" fill="#A51931"/><rect y="100" width="800" height="400" fill="#F4F5F8"/><rect y="200" width="800" height="200" fill="#2D2A4A"/>',
  };
  function topupCover(title, sub) {
    const xml = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const country = Object.keys(FLAGS).find((c) => sub === "luar-negeri" && title.toLowerCase().startsWith(c));
    if (country) return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600">${FLAGS[country]}</svg>`);
    const words = title.split(" "), lines = [];
    for (const w of words) { const l = lines.at(-1); if (l && (l + " " + w).length <= 16) lines[lines.length - 1] = l + " " + w; else lines.push(w); }
    const shown = lines.slice(0, 2), size = shown.some((l) => l.length > 12) ? 52 : 62;
    const bg = COVER_BG[sub] || "#2B3542";
    const glyph = (COVER_GLYPH[sub] || COVER_GLYPH.default).replaceAll("COLOR", bg);
    const y0 = shown.length > 1 ? 410 : 440;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600"><rect width="800" height="600" fill="${bg}"/>`
      + `<g transform="translate(316 90) scale(7)" fill="#FFFFFF">${glyph}</g>`
      + shown.map((l, i) => `<text x="400" y="${y0 + i * (size + 10)}" text-anchor="middle" font-family="system-ui,Segoe UI,Roboto,Arial,sans-serif" font-size="${size}" font-weight="700" fill="#FFFFFF">${xml(l)}</text>`).join("")
      + `</svg>`;
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }
  async function withTopup(base) {
    const url = base.site.topup?.dataUrl;
    if (!url) return base;
    try {
      const res = await fetch(url, { cache: "no-cache" });
      if (!res.ok) return base;
      const cat = await res.json();
      if (!cat.items?.length) return base;
      const items = cat.items.map((x) => ({
        id: x.id, type: "topup", sub: x.sub, subLabel: x.subLabel, title: x.title, summary: x.summary,
        image: x.image || topupCover(x.title, x.sub), imageAlt: `Sampul ${x.title}`,
        price: null, priceNote: x.unavailable ? "Belum tersedia" : "Harga [ISI]", url: "",
        tags: [...(x.tags || []), ...x.groups.flatMap((g) => g.p.map((p) => p.l))],
        topup: { input: x.input, brand: x.tags?.[1], prefixes: x.prefixes, operator: x.operator, groups: x.groups },
      }));
      return {
        ...base,
        TYPES: { ...base.TYPES, topup: { ...base.TYPES.topup, subs: cat.subs || [] } },
        ITEMS: [...base.ITEMS.filter((it) => it.type !== "topup"), ...items],
      };
    } catch (err) {
      console.warn("pusatku: katalog topup gagal dimuat", err);
      return base;
    }
  }
  function topupFields(it) {
    const t = it.topup;
    const fields = t.input === "game" ? GAME_FIELDS[(t.brand || "").toUpperCase()] || TOPUP_INPUT.game : TOPUP_INPUT[t.input] || TOPUP_INPUT.customer;
    return fields.map((f) => f.options
      ? `<div class="field"><label for="tp-${esc(f.id)}">${esc(f.label)}</label>
          <select id="tp-${esc(f.id)}" name="${esc(f.id)}" required><option value="">Pilih ${esc(f.label.toLowerCase())}</option>${f.options.map((o) => `<option>${esc(o)}</option>`).join("")}</select></div>`
      : `<div class="field"><label for="tp-${esc(f.id)}">${esc(f.id === "no" && t.operator ? `Nomor HP ${t.operator}` : f.label)}</label>
          <input id="tp-${esc(f.id)}" name="${esc(f.id)}" ${f.type === "tel" ? 'type="tel" autocomplete="tel"' : f.type === "text" ? 'type="text"' : 'inputmode="numeric"'} required aria-describedby="tp-${esc(f.id)}-msg">
          <p class="field__hint" id="tp-${esc(f.id)}-msg" aria-live="polite">${esc(f.hint || "")}</p></div>`).join("");
  }
  function denomsHTML(it, gi, q = "") {
    const groups = it.topup.groups;
    const nq = norm(q.trim());
    // Tanpa kata cari: pilihan dari jenis yang dipilih. Dengan kata cari: dicari di SEMUA jenis (nama jenis ikut tampil),
    // supaya produk di jenis lain tetap ketemu. Kata cari dipecah per kata: "freedom 15 gb" cocok dengan "Freedom Internet 15 GB".
    const words = nq.split(/\s+/).filter(Boolean);
    const match = (p) => { const h = norm(p.l + " " + (p.d || "")); return words.every((w) => h.includes(w)); };
    const list = (nq ? groups.map((g, k) => [g, k]) : [[groups[gi], gi]])
      .flatMap(([g, k]) => g.p.map((p, i) => [p, i, k]).filter(([p]) => !nq || match(p)));
    if (!list.length) return `<p class="detail__note">Tidak ada pilihan yang cocok dengan "${esc(q)}".</p>`;
    // Produk tanpa seller aktif (s = 0) tetap tampil, tapi tidak bisa dipilih
    const on = (p) => p.s && (!tpPrices || tpPrices[p.i]);
    return list.map(([p, i, k]) => `<label class="denom${on(p) ? "" : " denom--off"}">
        <input type="radio" name="denom" value="${k}:${i}" required${on(p) ? "" : " disabled"}>
        ${nq && groups.length > 1 ? `<span class="denom__group">${esc(groups[k].t)}</span>` : ""}
        <span class="denom__name">${esc(p.l)}</span>
        ${p.d ? `<span class="denom__desc">${esc(p.d)}</span>` : ""}
        <span class="denom__price">${!p.s ? "Belum tersedia" : tpPrices ? (tpPrices[p.i] ? rupiah(tpPrices[p.i]) : "Belum tersedia") : "Harga [ISI]"}</span></label>`).join("");
  }
  function topupFormHTML(it) {
    const groups = it.topup.groups;
    const total = groups.reduce((n, g) => n + g.p.length, 0);
    return `<form class="topup" id="topup-form" novalidate data-topup="${esc(it.id)}">
      ${topupFields(it)}
      ${groups.length > 1 ? `<div class="field"><label for="tp-group">Jenis</label>
        <select id="tp-group" name="group">${groups.map((g, i) => `<option value="${i}">${esc(g.t)} (${g.p.length})</option>`).join("")}</select></div>` : ""}
      <fieldset class="denoms"><legend>Pilih ${it.sub === "pulsa" || it.sub === "emoney" || it.sub === "pln" ? "nominal" : "produk"}</legend>
        ${total > 24 ? `<div class="field denoms__find"><label class="sr-only" for="tp-find">Cari pilihan</label>
          <input id="tp-find" type="search" placeholder="Cari di semua jenis, mis. 50.000 atau 10 GB" autocomplete="off"></div>` : ""}
        <div class="denoms__grid" id="tp-denoms">${denomsHTML(it, 0)}</div>
      </fieldset>
      <p class="topup__sum" id="topup-sum" aria-live="polite">Pilih ${it.sub === "pulsa" ? "nominal" : "produk"} untuk melihat total.</p>
      <p class="detail__note" id="tp-note">Memuat harga…</p>
      <p class="field__hint" id="tp-err" role="alert"></p>
      <button class="btn btn--primary btn--wide" type="submit" id="tp-buy" disabled>Beli</button>
    </form>`;
  }
  // Cek operator dari awalan nomor, ganti jenis, cari pilihan, dan ringkasan pilihan
  $("detail-body").addEventListener("input", (e) => {
    const form = e.target.closest("#topup-form");
    if (!form) return;
    const it = D.ITEMS.find((x) => x.id === form.dataset.topup);
    if (!it) return;
    const gi = +($("tp-group")?.value || 0);
    if (e.target.id === "tp-group" || e.target.id === "tp-find") {
      $("tp-denoms").innerHTML = denomsHTML(it, gi, $("tp-find")?.value || "");
      $("topup-sum").textContent = "Pilih produk untuk melihat total.";
      return;
    }
    if (e.target.id === "tp-no" && it.topup.prefixes) {
      const n = onlyDigits(e.target.value);
      const op = operatorOf(n);
      const msg = $("tp-no-msg");
      if (n.length < 4) msg.textContent = "Contoh: 081234567890";
      else if (it.topup.prefixes.includes(n.slice(0, 4))) msg.textContent = n.length < 10 ? "Nomor belum lengkap." : `Nomor ${it.topup.operator}.`;
      else if (op && op.topup.operator !== it.topup.operator) {
        const twin = D.ITEMS.find((x) => x.type === "topup" && x.sub === it.sub && x.topup?.operator === op.topup.operator);
        msg.innerHTML = `Nomor ini sepertinya ${esc(op.topup.operator)}, bukan ${esc(it.topup.operator)}.${twin ? ` <button class="link-btn" type="button" data-open-item="${esc(twin.id)}">Buka ${esc(twin.title)}</button>` : ""}`;
      } else msg.textContent = "Awalan nomor tidak dikenali. Periksa lagi nomornya.";
    }
    if (e.target.name === "denom") {
      const [g, i] = e.target.value.split(":").map(Number);
      const p = it.topup.groups[g].p[i];
      $("topup-sum").textContent = `${p.l} · ${tpPrices?.[p.i] ? rupiah(tpPrices[p.i]) : "Harga [ISI]"}`;
    }
    if ($("tp-buy") && tpPrices) $("tp-buy").disabled = !form.querySelector("input[name='denom']:checked");
  });

  /* Beli topup: harga & mode dari server (dev/preview.py → dev/topup_order.py). Tanpa server: harga [ISI], tombol mati.
     Mode uji = produk uji resmi Digiflazz (tidak ada pulsa sungguhan), sampai daftar harga diambil dengan Production Key. */
  let tpPrices = null;
  let tpMode = null;
  async function loadTopupPrices(it) {
    tpPrices = null;
    try {
      const r = await fetch(`/__topup/harga?card=${encodeURIComponent(it.id)}`, { cache: "no-store" });
      if (!r.ok) throw new Error();
      const j = await r.json();
      if (state.item !== it.id || !$("topup-form")) return;
      tpPrices = j.prices || {};
      tpMode = j.mode;
      $("tp-denoms").innerHTML = denomsHTML(it, +($("tp-group")?.value || 0), $("tp-find")?.value || "");
      $("tp-note").textContent = j.mode === "uji"
        ? "Mode uji Digiflazz: tidak ada pulsa sungguhan yang dikirim. Pakai nomor uji 087800001230 (berhasil), 087800001232 (gagal), atau 087800001233 (tertunda)."
        : "Diproses otomatis setelah pembayaran berhasil. Riwayat dan nomor SN/token ada di Pesanan saya.";
    } catch {
      if ($("tp-note")) $("tp-note").textContent = "Pembelian online belum tersambung.";
      if ($("tp-buy")) { $("tp-buy").disabled = true; $("tp-buy").textContent = "Segera hadir"; }
    }
  }
  async function submitTopup(form) {
    const it = D.ITEMS.find((x) => x.id === form.dataset.topup);
    const err = (t) => { $("tp-err").textContent = t; };
    err("");
    if (!session) { closeDetail(); return openAuth(); }
    const picked = form.querySelector("input[name='denom']:checked");
    if (!picked) return err("Pilih produk dulu.");
    const target = {};
    for (const el of form.querySelectorAll("#tp-no, #tp-uid, #tp-zone, #tp-server")) {
      if (!el.value.trim()) { el.focus(); return err(`${form.querySelector(`label[for='${el.id}']`)?.textContent || "Kolom"} belum diisi.`); }
      target[el.name] = el.name === "no" && it.topup.input === "phone" ? onlyDigits(el.value) : el.value.trim();
    }
    const [g, i] = picked.value.split(":").map(Number);
    const p = it.topup.groups[g].p[i];
    const btn = $("tp-buy");
    btn.disabled = true;
    try {
      const r = await fetch("/__topup/pesan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ card: it.id, pid: p.i, target }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "Pesanan belum bisa dibuat.");
      const now = Date.now();
      const o = {
        id: PK.newOrderId(), created: now, store: "own", storeName: sellerName("own"), buyer: session.name, demo: true,
        items: [{ id: it.id, title: `${it.title} ${p.l}`, price: j.price, qty: 1, image: it.image || "",
          topup: { pid: p.i, label: p.l, group: j.group, target: j.target, no: j.customer_no, test: j.test } }],
        pay: "qris", status: "unpaid", history: [{ status: "unpaid", at: now }],
      };
      const all = PK.orders.get();
      all.push(o);
      PK.orders.set(all);
      closeDetail();
      location.href = `?hal=pesanan&id=${o.id}`;
    } catch (e) {
      err(e.message);
      btn.disabled = false;
    }
  }

  /* "Cocok dipakai bersama": produk Affiliate yang cocok dengan akun/langganan ini (kata kunci di it.pairs,
     lihat PUSATKU_PAIRS di data.js). Paling banyak 4, yang paling banyak cocok dulu, lalu yang terlaris. */
  function pairsFor(it) {
    if (!it.pairs?.length) return [];
    const res = it.pairs.map((k) => new RegExp(`(^|[^a-z0-9])${k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^a-z0-9])`, "i"));
    return D.ITEMS
      .filter((x) => isAffiliate(x) && !isSoldOut(x))
      .map((x) => {
        const text = [x.title, x.summary, x.subLabel, x.sub, ...(x.tags || [])].join(" ").toLowerCase();
        return [x, res.filter((r) => r.test(text)).length];
      })
      .filter(([, n]) => n > 0)
      .sort((a, b) => b[1] - a[1] || (b[0].bestseller ? 1 : 0) - (a[0].bestseller ? 1 : 0))
      .slice(0, 4).map(([x]) => x);
  }
  function pairsHTML(it) {
    const list = pairsFor(it);
    if (!list.length) return "";
    return `<section class="pairs" aria-labelledby="pairs-title">
      <h3 class="pairs__title" id="pairs-title">Cocok dipakai bersama</h3>
      <p class="pairs__hint">Produk dari kreator lain yang membantu Anda memakai ${esc(it.title)}.</p>
      <ul class="pairs__list">${list.map((x) => `<li>
        <button class="pair" type="button" data-open-item="${esc(x.id)}">
          ${x.image ? `<img class="pair__img" src="${esc(x.image)}" alt="" width="96" height="72" loading="lazy">` : `<span class="pair__img" aria-hidden="true"></span>`}
          <span class="pair__body"><span class="pair__name">${esc(x.title)}</span>
          <span class="pair__meta">${x.price != null ? esc(rupiah(x.price)) : ""}${x.platform ? ` · Dari ${esc(x.platform)}` : ""}</span></span>
        </button></li>`).join("")}
      </ul>
    </section>`;
  }

  function seriesHTML(it) {
    const ser = PK.seriesParts(it, D.ITEMS);
    if (!ser || ser.parts.length < 2) return "";
    return `<section class="series" aria-labelledby="series-title">
      <p class="series__title" id="series-title">Seri ini punya ${ser.parts.length} bagian</p>
      <ul class="series__list">${ser.parts.map(({ item, n }) => item.id === it.id
        ? `<li><span class="series__now">${esc(ser.word)} ${n}: ${esc(item.title)} <span class="chat__tag">sedang dilihat</span></span></li>`
        : `<li><button class="link-btn" type="button" data-open-item="${esc(item.id)}">${esc(ser.word)} ${n}: ${esc(item.title)}</button></li>`).join("")}
      </ul>
      ${ser.missing.length ? `<p class="series__note">${esc(ser.word)} ${ser.missing.join(", ")} belum tersedia di pusatku.com.</p>` : ""}
    </section>`;
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-open-item]");
    if (b && D) { openDetail(b.dataset.openItem); $("detail-title")?.focus?.(); }
  });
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
    $("profile-tag").textContent = rb.lead || "";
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
    flag: '<path d="M5 20V4.5M5 5h11l-2 3.5 2 3.5H5"/>',
    megaphone: '<path d="M4 10v4h3l6 4V6L7 10z"/><path d="M16.5 9a4 4 0 010 6M19 6.5a7.5 7.5 0 010 11"/>',
    tag: '<path d="M4 4h7l9 9-7 7-9-9z"/><circle cx="8.5" cy="8.5" r="1.2"/>',
    percent: '<path d="M18 6L6 18"/><circle cx="7.5" cy="7.5" r="2.5"/><circle cx="16.5" cy="16.5" r="2.5"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
    phone: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>',
    wallet: '<rect x="3.5" y="6" width="17" height="13" rx="2"/><path d="M3.5 10h17M15.5 14.5h2"/>',
    card: '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="M3 9.5h18M6.5 15h4"/>',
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
    // Kategori dengan subkategori (subs) membuka panel sub, ditandai panah ›
    $("chips").innerHTML = all.map(([k, t, n]) => {
      const hasSub = hasSubPanel(t);
      return `<li><button type="button" class="chip" data-type="${k}" aria-current="${state.type === k}"${hasSub ? ` data-has-sub aria-expanded="${subOpenType === k}" aria-controls="drawer-sub"` : ""}>
        ${icon(t.icon)}<span>${esc(t.label)}</span><span class="n">${n}<span class="sr-only"> item</span></span>
        ${hasSub ? `<svg class="chip__more" aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>` : ""}
      </button></li>`;
    }).join("") +
      // Rekening Bersama: layanan, bukan kategori item. Membuka halamannya sendiri (?hal=rekber)
      `<li><a class="chip" href="?hal=rekber" ${state.page === "rekber" ? 'aria-current="true"' : ""}>${icon("shield")}<span>Rekening Bersama</span></a></li>`;

    renderCatSelect(all);

    const parts = [];
    if (state.special) parts.push(SPECIAL[state.special].pill);
    if (state.type !== "all") parts.push(typeLabel());
    $("active-filter").hidden = parts.length === 0;
    if (parts.length) {
      const label = parts.join(" · ");
      $("filter-label").textContent = label;
      $("clear-filter").setAttribute("aria-label", `Hapus filter ${label}`);
    }
  }

  /* ---------- Pilihan kategori di sebelah kotak cari ----------
     Nilai: "all", "<tipe>", atau "<tipe>|<sub>". Setiap kategori menjadi optgroup:
     "Semua <kategori>" lalu subkategori yang punya item (sama dengan panel sub di menu ≡). */
  function renderCatSelect(all) {
    // Label tombol = kategori yang sedang dipilih
    const t = D.TYPES[state.type];
    const sub = t && state.sub && (t.subs || []).find((x) => x.id === state.sub);
    $("cat").textContent = !t ? "Semua kategori" : sub ? sub.label : t.label;
    $("cat").setAttribute("aria-label", `Kategori: ${$("cat").textContent}. Ganti kategori`);
    // Isi dropdown: judul kategori tebal, lalu "Semua …" dan jenisnya (sama seperti pilihan sebelumnya)
    const cur = state.type === "all" ? "all" : state.sub ? `${state.type}|${state.sub}` : state.type;
    const opt = (v, label, n) => `<button type="button" class="cat-opt" data-cat="${esc(v)}" aria-current="${v === cur}">${esc(label)}${n != null ? ` <span class="n">${n}</span>` : ""}</button>`;
    $("cat-menu").innerHTML = opt("all", "Semua kategori") + all.map(([k, tt, n]) => {
      const items = D.ITEMS.filter((it) => it.type === k && !isSoldOut(it));
      const subs = (tt.subs || []).map((x) => [x, items.filter((it) => it.sub === x.id).length]).filter(([, c]) => c);
      return `<p class="cat-group">${esc(tt.label)}</p>${opt(k, `Semua ${tt.label.toLowerCase()}`, n)}${subs.map(([x, c]) => opt(`${k}|${x.id}`, x.label, c)).join("")}`;
    }).join("");
  }
  function toggleCatMenu(open = $("cat-menu").hidden) {
    $("cat-menu").hidden = !open;
    $("cat").setAttribute("aria-expanded", open);
    if (open) $("cat-menu").querySelector('[aria-current="true"]')?.scrollIntoView({ block: "nearest" });
  }

  /* ---------- Panel subkategori (subs di TYPES; Affiliate: dibuat otomatis dari jenis produk Lynk.id) ---------- */
  let subOpenType = null;
  function openSub(type) {
    const t = D.TYPES[type];
    const items = D.ITEMS.filter((it) => it.type === type && !isSoldOut(it));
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
    links.push(["?hal=kerjasama", "Kerjasama", "store"]); // untuk kreator yang ingin produknya tampil di sini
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
  function filtering() { return state.type !== "all" || state.special !== null || state.sub !== null || state.q.trim() !== ""; }

  function filtered() {
    const words = norm(state.q.trim()).split(/\s+/).filter(Boolean);
    const f = filtering();
    return D.ITEMS.filter((it) =>
      // item habis hanya muncul bila pengunjung mengetik pencarian
      (!isSoldOut(it) || words.length > 0) &&
      // tanpa filter, item yang sudah tampil di seksi Diskon/Terlaris tidak diulang
      (f || !shownInSections.has(it.id)) &&
      (!state.special || SPECIAL[state.special].test(it)) &&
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

    const title = [state.special && SPECIAL[state.special].title, state.type !== "all" && typeLabel()]
      .filter(Boolean).join(": ");
    $("results-title").textContent = q ? `Hasil untuk “${q}”` : title || "Item lainnya";
    $("results-count").textContent = `${list.length} item`;
    // Kategori Topup, Pulsa & Game tampil sebagai ubin kecil (ikon + nama), banyak sekaligus
    const tiles = state.type === "topup";
    const shown = tiles ? Math.max(state.shown, TILE_PAGE) : state.shown;
    $("results").classList.toggle("grid--tiles", tiles);
    $("results").innerHTML = list.slice(0, shown).map((it) => (tiles ? tileHTML(it) : cardHTML(it))).join("");
    showState(list.length ? null : "empty");

    const rest = list.length - shown;
    $("more").hidden = rest <= 0;
    $("more").textContent = `Tampilkan ${Math.min(rest, tiles ? TILE_PAGE : PAGE_SIZE)} item lagi`;

    renderChips();
    syncURL();
  }

  /* ---------- URL (?tampil=&tipe=&q=) supaya hasil filter bisa dibagikan ---------- */
  function syncURL() {
    if (state.page) return; // halaman alur beli punya alamatnya sendiri (?hal=…)
    const p = new URLSearchParams();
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
    if (t && D.TYPES[t] && !D.TYPES[t].archived) state.type = t;
    const s = p.get("tampil");
    if (s && SPECIAL[s]) state.special = s;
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
    const cp = e.target.closest("[data-copy]");
    if (cp) {
      const label = cp.firstChild.textContent;
      (navigator.clipboard?.writeText(cp.dataset.copy) || Promise.reject()).then(() => { cp.firstChild.textContent = "Disalin"; setTimeout(() => { cp.firstChild.textContent = label; }, 1500); }, () => {});
      return;
    }
    const rv = e.target.closest("[data-reveal]");
    if (rv) {
      const on = rv.getAttribute("aria-pressed") !== "true";
      rv.setAttribute("aria-pressed", on);
      rv.textContent = on ? "Sembunyikan" : "Lihat";
      rv.previousElementSibling.textContent = on ? rv.nextElementSibling.dataset.copy : "••••••••";
      return;
    }
    const b = e.target.closest("[data-chat]");
    if (b && D) openChat(b.dataset.chat, b.dataset.chatOrder);
  });
  $("chat-close").addEventListener("click", () => $("chat").close());
  $("chat").addEventListener("click", (e) => { if (e.target === $("chat")) $("chat").close(); });
  $("chat").addEventListener("close", () => {
    const back = ($("detail").open && $("detail").querySelector("[data-chat]")) || chatOpener;
    if (back?.isConnected) back.focus({ preventScroll: true });
  });
  $("inbox-btn").addEventListener("click", () => { if (D) openChat(); });
  $("chat").addEventListener("click", (e) => {
    const open = e.target.closest("[data-chat-open]");
    if (open) { Object.assign(chatView, { conv: open.dataset.chatOpen, order: null }); renderChat(); $("chat-input")?.focus(); }
    else if (e.target.closest("#chat-back")) { Object.assign(chatView, { conv: null, order: null }); renderChat(); }
    else if (e.target.closest("[data-chat-login]")) { $("chat").close(); openAuth($("login-btn")); }
  });
  $("chat").addEventListener("submit", (e) => {
    if (e.target.id !== "chat-form") return;
    e.preventDefault();
    const text = $("chat-input").value.trim();
    if (text && session) sendChat(text);
  });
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
    state.sub = null;
    state.shown = PAGE_SIZE;
    render();
    closeDrawer($("jelajahi")); // fokus & gulir ke daftar hasil
  });
  // Pilihan di panel subkategori: semua / satu jenis (sub)
  $("drawer-sub-body").addEventListener("click", (e) => {
    const b = e.target.closest("[data-sub-type]");
    if (!b) return;
    clearAll();
    state.type = b.dataset.subType;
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
    state.type = "all"; state.special = null; state.sub = null; state.q = ""; $("q").value = ""; state.shown = PAGE_SIZE;
  }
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
    state.type = "all"; state.special = null; state.sub = null; state.shown = PAGE_SIZE; render(); $("q").focus();
  });
  // Ganti kategori dari pilihan di sebelah kotak cari; kata kunci pencarian tetap dipakai
  $("cat").addEventListener("click", () => { if (D) toggleCatMenu(); });
  $("cat-menu").addEventListener("click", (e) => {
    const b = e.target.closest("[data-cat]");
    if (!b) return;
    const [type, sub] = b.dataset.cat.split("|");
    state.type = type; state.sub = sub || null; state.special = null; state.shown = PAGE_SIZE;
    toggleCatMenu(false);
    render();
    $("cat").focus();
  });
  // Tutup dropdown: klik di luar atau Escape
  document.addEventListener("click", (e) => { if (!$("cat-menu").hidden && !e.target.closest(".cat-wrap")) toggleCatMenu(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("cat-menu").hidden) { toggleCatMenu(false); $("cat").focus(); } });
  $("more").addEventListener("click", () => {
    state.shown = state.type === "topup" ? Math.max(state.shown, TILE_PAGE) + TILE_PAGE : state.shown + PAGE_SIZE;
    render();
  });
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
  /* Satu jenis akun pengguna. Owner masuk lewat panel owner (admin.html) dengan verifikasi 2 langkah. */
  let authOpener = null;
  function openAuth(opener = null) {
    authOpener = opener;
    $("auth-status").textContent = "";
    $("auth-preview").hidden = !D?.site.draft; // pratinjau hanya di mode draf
    $("auth").showModal();
  }
  function authNotReady() {
    $("auth-status").textContent = "Masuk dengan Google belum aktif karena layanan akun sedang disiapkan.";
  }

  $("login-btn").addEventListener("click", (e) => openAuth(e.currentTarget));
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
    $("account-btn").hidden = !on;
    // Keranjang & Pesanan saya hanya bila ada produk yang dibeli di pusatku.com (saat ini diarsipkan: situs fokus affiliate)
    const shopOn = D.ITEMS.some(canCart) || PK.orders.get().length > 0;
    $("cart-btn").hidden = !shopOn;
    $("acc-orders").hidden = !shopOn;
    $("acc-akses-row").hidden = !shopOn;
    const unread = 0; // nanti: jumlah balasan admin yang belum dibaca
    $("inbox-count").hidden = !unread;
    $("inbox-count").textContent = unread;
    $("inbox-btn").setAttribute("aria-label", unread ? `Chat, ${unread} percakapan` : "Chat");
    if ($("chat").open) renderChat();
    renderCartCount();
    if (!on) { closePop(false); return; }
    const ini = initial(session.name);
    $("account-initial").textContent = ini;
    $("acc-avatar").textContent = ini;
    $("acc-name").textContent = session.name;
    $("acc-since").textContent = `${session.role === "owner" ? "Owner · " : ""}Bergabung sejak ${session.since}`;
    // Owner: tautan ke panel owner
    $("acc-store-row").hidden = session.role !== "owner";
    const all = PK.orders.get();
    document.querySelectorAll("[data-count]").forEach((n) => {
      n.textContent = all.filter((o) => o.status === n.dataset.count).length;
      n.hidden = n.textContent === "0";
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
  ["account"].forEach((name) =>
    $(name + "-btn").addEventListener("click", () => (popOpen === name ? closePop() : openPop(name))));
  // Klik di luar panel atau Escape menutup panel
  document.addEventListener("pointerdown", (e) => {
    if (popOpen && !e.target.closest(".pop") && !e.target.closest(`#${popOpen}-btn`)) closePop(false);
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && popOpen) closePop(); });
  $("auth-preview").addEventListener("click", () => {
    session = { name: "[Nama pengguna]", since: PK.dateID(Date.now()), role: "user", demo: true };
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
  const openAdminChat = (itemId = null) => openChat(itemId);

  /* ---------- Alur beli (versi desain): keranjang → checkout → pesanan ----------
     Hanya tampil selama site.draft. Data keranjang & pesanan disimpan di perangkat (shared.js).
     Nanti: pesanan dibuat server, pembayaran lewat payment gateway berizin, status diperbarui otomatis. */
  const sellerName = () => "pusatku.com";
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
    if (beli) return submitCheckout(null);
    const groups = groupBySeller(lines);
    const sub = lines.reduce((s, l) => s + l.it.price, 0);
    $("page").innerHTML = head + `
      <form class="page__grid" id="checkout-form" novalidate>
        <div class="page__main">
          ${groups.map(([k, ls]) => `<section class="box" aria-label="Pesanan dari ${esc(sellerName(k))}">
              <p class="box__title">${sellerIcon(k)}<span>${esc(sellerName(k))}</span></p>
              <ul class="lines">${ls.map((l) => lineHTML(l, false)).join("")}</ul>
            </section>`).join("")}
        </div>
        <aside class="box summary" aria-label="Ringkasan pembayaran">
          <p class="box__title">Ringkasan</p>
          <dl class="sum">
            <div class="sum__total"><dt>Total</dt><dd>${rupiah(sub)}</dd></div>
          </dl>
          <button class="btn btn--primary btn--wide" type="submit">Lanjut ke pembayaran</button>
          ${groups.length > 1 ? `<p class="summary__note">Belanja dari ${groups.length} penjual dibuat menjadi ${groups.length} pesanan terpisah, masing-masing diserahkan oleh penjualnya.</p>` : ""}
        </aside>
      </form>`;
  }
  function submitCheckout(form) {
    const { beli, lines } = checkoutLines();
    const pay = form?.elements.pay?.value || "";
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
    // replace: tombol Kembali tidak membuat pesanan baru lagi
    location.replace(ids.length === 1 ? `?hal=pesanan&id=${ids[0]}` : "?hal=pesanan&status=unpaid");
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
    // Hanya status yang punya pesanan (plus Semua dan tab yang sedang dibuka), supaya tab tidak menumpuk
    const tabs = [["all", "Semua"], ...Object.entries(PK.STATUS).map(([k, s]) => [k, s.label])]
      .filter(([k]) => k === "all" || k === orderTab || all.some((o) => o.status === k));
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
    const tp = o.items.find((i) => i.topup)?.topup;
    const steps = tp ? ["Pesanan dibuat", "Dibayar", "Diproses", "Berhasil"]
      : o.store === "own" ? ["Pesanan dibuat", "Dibayar", "Akses dikirim"] : ["Pesanan dibuat", "Dibayar", "Siap diunduh", "Selesai"];
    const at = tp && o.status === "process" ? 2 : steps.length === 3 && o.status === "done" ? 2 : PK.STATUS[o.status].step;
    const seller = esc(o.storeName);
    const total = PK.orderTotal(o);
    const own = o.store === "own" && !tp;
    const action = {
      unpaid: `<div class="box box--tint" id="bayar">
          <p class="box__title">Selesaikan pembayaran</p>
          <p class="line__meta">Memuat metode pembayaran…</p>
        </div>`,
      process: own ? `<div class="box box--tint">
          <p class="box__title">Akses sedang disiapkan</p>
          <p>Pembayaran sudah diterima. Admin sedang menyiapkan akses Anda. Begitu dikirim, akses muncul di sini dan di Akses produk.</p>
        </div>` : `<div class="box box--tint">
          <p class="box__title">${icon("shield")}<span>Dana Anda ditahan pusatku.com</span></p>
          <p>${seller} sedang menyiapkan file atau akses Anda. Dana baru diteruskan ke penjual setelah Anda menekan Pesanan diterima.</p>
          <div class="buy-row"><button class="btn btn--outline" type="button" data-act="ship">Tandai file dikirim (pratinjau penjual)</button></div>
          <p class="summary__note">Di versi asli, file dikirim otomatis setelah pembayaran, atau owner mengunggahnya dari panel owner.</p>
        </div>`,
      ship: `<div class="box box--tint">
          <p class="box__title">${own ? "Link akses siap" : "File siap diunduh"}</p>
          ${own ? `<p>${o.auto ? "Link akses dikirim otomatis setelah pembayaran berhasil. " : ""}Link ada di bawah dan tetap tersimpan di pesanan ini.</p>`
            : `<button class="btn btn--outline" type="button" aria-disabled="true">Unduh file <span class="soon">Segera hadir</span></button>`}
          <p>Sudah diunduh dan sesuai keterangan? Tekan Pesanan diterima supaya dana diteruskan ke ${seller}. File tidak bisa dibuka atau tidak sesuai? Ajukan komplain sebelum menekan tombol ini, dana tetap ditahan sampai masalahnya selesai.</p>
          <div class="buy-row">
            <button class="btn btn--primary" type="button" data-act="done">Pesanan diterima</button>
            <button class="btn btn--ghost" type="button" data-act="complain">Ajukan komplain</button>
          </div>
        </div>`,
      done: own ? `<div class="box box--tint"><p class="box__title">Akses sudah dikirim</p>
          <p>${o.auto ? "Link dikirim otomatis setelah pembayaran berhasil. " : ""}Akses ada di bawah dan tetap tersimpan di Akses produk. Tidak bisa dibuka atau tidak sesuai? Tekan Ajukan komplain.</p>
          <div class="buy-row"><button class="btn btn--ghost" type="button" data-act="complain">Ajukan komplain</button></div></div>`
        : `<div class="box box--tint"><p class="box__title">Pesanan selesai</p><p>Dana sudah diteruskan ke ${seller}. Terima kasih sudah berbelanja di pusatku.com.</p>
          <button class="btn btn--outline" type="button" aria-disabled="true">Tulis ulasan <span class="soon">Segera hadir</span></button></div>`,
      cancel: `<div class="box box--tint"><p class="box__title">Pesanan dibatalkan</p><p>Pesanan ini tidak dilanjutkan dan tidak ada dana yang ditarik.</p></div>`,
    }[o.status];
    const tpAction = tp && topupActionHTML(o, tp);
    $("page").innerHTML = head + `
      <p class="order__id">No. pesanan <strong>${esc(o.id)}</strong> · ${esc(PK.dateID(o.created, true))}${o.demo ? ` <span class="chat__tag">Contoh</span>` : ""}</p>
      ${o.status === "cancel" || o.status === "fail" ? "" : `<ol class="steps">${steps.map((s, i) => `<li class="${i <= at ? "is-done" : ""}" ${i === at ? 'aria-current="step"' : ""}><span class="steps__dot" aria-hidden="true">${i <= at ? "✓" : i + 1}</span><span>${esc(s)}</span></li>`).join("")}</ol>`}
      <div class="page__grid">
        <div class="page__main">
          ${tpAction || action}
          ${own && (o.status === "ship" || o.status === "done") ? `<section class="box akses" id="akses" aria-labelledby="akses-t" aria-busy="true">
            <p class="box__title" id="akses-t">${icon("download")}<span>Link akses produk</span></p>
            <p class="line__meta">Memuat link akses…</p></section>` : ""}
          <section class="box" aria-label="Produk">
            <p class="box__title">${sellerIcon(o.store)}<span>${seller}</span></p>
            <ul class="lines">${o.items.map((i) => `<li class="line">${thumb(i.image)}<div class="line__body"><a class="line__title" href="./?item=${esc(i.id)}">${esc(i.title)}</a>
              ${i.topup ? `<p class="line__meta">Tujuan: ${esc(i.topup.no || "")}${i.topup.target?.server ? ` · Server ${esc(i.topup.target.server)}` : ""}${i.topup.test ? ` · <span class="chat__tag">Mode uji</span>` : ""}</p>` : ""}
              <div class="line__row"><span></span><strong class="line__price">${rupiah(i.price * i.qty)}</strong></div></div></li>`).join("")}</ul>
            <button class="btn btn--chat" type="button" data-chat="${esc(o.items[0].id)}" data-chat-order="${esc(o.id)}">${icon("chat")}<span>Chat admin pusatku.com</span></button>
          </section>
        </div>
        <aside class="box summary" aria-label="Info pesanan">
          <p class="box__title">Pembayaran</p>
          <dl class="sum">
            ${o.tripay?.payment_name || PK.PAY[o.pay] ? `<div><dt>Metode</dt><dd>${esc(o.tripay?.payment_name || PK.PAY[o.pay])}</dd></div>` : ""}
            <div><dt>Total harga</dt><dd>${rupiah(total)}</dd></div>
            ${o.store === "own" ? "" : `<div><dt>Status dana</dt><dd>${o.status === "unpaid" ? "Belum dibayar" : PK.isEscrowHeld(o) ? "Ditahan pusatku.com" : o.status === "done" ? "Diteruskan ke penjual" : "Tidak ada"}</dd></div>`}
          </dl>
        </aside>
      </div>`;
    loadAkses(o);
    if (o.status === "unpaid") loadBayar(o);
    if (tp && o.status === "process") pollTopup(o.id);
  }

  /* ---------- Topup: status pembelian ke Digiflazz, SN/token ---------- */
  function topupActionHTML(o, tp) {
    const r = o.digiflazz || {};
    const isPln = /pln/i.test(o.items[0].id);
    const snLabel = isPln ? "Token listrik" : "Nomor SN / referensi";
    if (o.status === "process") return `<div class="box box--tint">
        <p class="box__title">Sedang diproses</p>
        <p>${r.status === "Pending" ? "Operator sedang memproses. Biasanya selesai dalam beberapa menit." : r.status === "Error" ? "Pengiriman ke operator tertunda. Kami coba lagi otomatis; bila lama, tekan Chat admin." : "Pembayaran diterima. Pesanan sedang dikirim ke operator."}</p>
        <div class="buy-row"><button class="btn btn--outline" type="button" data-act="tp-status">Cek status</button></div>
        <p class="summary__note" id="tp-status-msg" role="status">Halaman ini diperbarui otomatis.</p></div>`;
    if (o.status === "done") return `<div class="box box--tint">
        <p class="box__title">Berhasil</p>
        <p>${esc(o.items[0].title)} sudah dikirim ke ${esc(tp.no || "")}.</p>
        ${r.sn ? `<dl class="sum"><div><dt>${snLabel}</dt><dd><strong class="paycode" id="tp-sn">${esc(r.sn)}</strong></dd></div></dl>
          <button class="btn btn--outline btn--sm paycopy" type="button" data-act="tp-sn-copy">Salin ${isPln ? "token" : "SN"}</button>
          <p class="summary__note" id="tp-status-msg" role="status">${isPln ? "Masukkan token ini di meteran listrik." : "Simpan nomor SN sebagai bukti bila perlu menghubungi operator."}</p>` : ""}
      </div>`;
    if (o.status === "fail") return `<div class="box box--tint">
        <p class="box__title">Gagal diproses</p>
        <p>${esc(r.message || "Operator menolak transaksi ini.")} Dana Anda dikembalikan oleh admin pusatku.com. Tekan Chat admin untuk mempercepat.</p></div>`;
    return null;
  }
  let tpPoll = null;
  function pollTopup(id, n = 0) {
    clearTimeout(tpPoll);
    if (n > 20) return;
    tpPoll = setTimeout(async () => {
      if (new URLSearchParams(location.search).get("id") !== id) return;
      try {
        const r = await fetch("/__topup/cek", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ order: id }) });
        const j = await r.json();
        if (!r.ok) return;
        const before = PK.orders.get().find((x) => x.id === id);
        if (JSON.stringify(before?.digiflazz) !== JSON.stringify(j.order.digiflazz) || before?.status !== j.order.status) {
          PK.orders.update(id, (o) => Object.assign(o, j.order));
          renderOrder(id);
          renderSession();
        } else if (j.order.status === "process") pollTopup(id, n + 1);
      } catch { pollTopup(id, n + 1); }
    }, n < 5 ? 2000 : 10000);
  }

  /* ---------- Pembayaran Tripay (server: dev/preview.py → dev/tripay.py; kunci hanya di server) ---------- */
  let tpChannels = null;
  let tpChange = null; // no. pesanan yang sedang ganti metode
  const tpFee = (c, amount) => Math.ceil((c.fee_customer?.flat || 0) + amount * (c.fee_customer?.percent || 0) / 100);
  const PREF = { va: (c) => c.group === "Virtual Account", qris: (c) => /^QRIS/.test(c.code), wallet: (c) => c.group === "E-Wallet" && !/^QRIS/.test(c.code) };
  async function loadBayar(o) {
    const box = $("bayar");
    if (!box) return;
    const head = `<p class="box__title">Selesaikan pembayaran</p>`;
    const cancel = `<button class="btn btn--ghost" type="button" data-act="cancel">Batalkan pesanan</button>`;
    const t = o.tripay;
    if (t?.status === "UNPAID" && t.expired_time * 1000 > Date.now() && tpChange !== o.id) { box.innerHTML = head + tripayPayHTML(o, cancel); return; }
    try {
      if (!tpChannels) {
        const r = await fetch("/__bayar/channel", { cache: "no-store" });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw Object.assign(new Error(j.error || "Metode pembayaran gagal dimuat."), { notReady: r.status === 503 || r.status === 404 });
        tpChannels = j.channels;
      }
    } catch (err) {
      box.innerHTML = head + (err.notReady
        ? `<p>Pembayaran online belum tersambung.</p>
          <div class="buy-row"><button class="btn btn--primary" type="button" data-act="pay">Tandai sudah dibayar (pratinjau)</button>${cancel}</div>
          <p class="summary__note">Pratinjau: isi kunci Tripay di .env supaya pembeli bisa membayar lewat virtual account, QRIS, atau e-wallet.</p>`
        : `<p>${esc(err.message)}</p><div class="buy-row"><button class="btn btn--primary" type="button" data-act="tp-retry">Coba lagi</button>${cancel}</div>`);
      return;
    }
    const total = PK.orderTotal(o);
    const list = tpChannels.filter((c) => total >= (c.minimum_amount || 0) && (!c.maximum_amount || total <= c.maximum_amount));
    const pref = list.find(PREF[o.pay] || (() => false)) || list[0];
    const groups = [...new Set(list.map((c) => c.group))];
    box.innerHTML = head + (list.length ? `
      <fieldset class="paychoose"><legend class="sr-only">Pilih metode pembayaran</legend>
        ${groups.map((g) => `<p class="paychoose__group">${esc(g)}</p><div class="radios">${list.filter((c) => c.group === g).map((c) => {
          const fee = tpFee(c, total);
          return `<label class="radio"><input type="radio" name="tp-method" value="${esc(c.code)}" data-total="${total + fee}" ${c === pref ? "checked" : ""}>
            ${c.icon_url ? `<img class="paychoose__icon" src="${esc(c.icon_url)}" alt="" loading="lazy">` : ""}<span class="paychoose__name">${esc(c.name)}</span>
            <span class="paychoose__fee">${fee ? `+ ${rupiah(fee)}` : "Tanpa biaya"}</span></label>`;
        }).join("")}</div>`).join("")}
      </fieldset>
      <div class="buy-row"><button class="btn btn--primary" type="button" data-act="tp-pay">Bayar ${rupiah(total + (pref ? tpFee(pref, total) : 0))}</button>${tpChange === o.id ? `<button class="btn btn--ghost" type="button" data-act="tp-keep">Kembali</button>` : cancel}</div>
      <p class="summary__note" id="bayar-msg" role="status">Biaya metode (bila ada) ditambahkan ke jumlah bayar. Pembayaran diproses oleh Tripay.</p>`
      : `<p>Belum ada metode pembayaran untuk jumlah ini. Hubungi admin lewat chat.</p><div class="buy-row">${cancel}</div>`);
  }
  function tripayPayHTML(o, cancel) {
    const t = o.tripay;
    const steps = (t.instructions || []).map((x) => `<p class="paysteps__title">${esc(x.title)}</p>
      <ol class="paysteps__list">${(x.steps || []).map((st) => `<li>${esc(String(st).replace(/<[^>]+>/g, ""))}</li>`).join("")}</ol>`).join("");
    return `<dl class="sum">
        <div><dt>Metode</dt><dd>${esc(t.payment_name || t.payment_method)}</dd></div>
        ${t.pay_code ? `<div><dt>Nomor pembayaran</dt><dd><strong class="paycode" id="paycode">${esc(t.pay_code)}</strong></dd></div>` : ""}
        <div><dt>Bayar sebelum</dt><dd>${esc(PK.dateID(t.expired_time * 1000, true))}</dd></div>
        <div class="sum__total"><dt>Jumlah</dt><dd>${rupiah(t.amount)}</dd></div>
      </dl>
      ${t.pay_code ? `<button class="btn btn--outline btn--sm paycopy" type="button" data-act="tp-copy">Salin nomor pembayaran</button>` : ""}
      ${t.qr_url && /^https:\/\//.test(t.qr_url) ? `<img class="payqr" src="${esc(t.qr_url)}" alt="Kode QR untuk membayar ${rupiah(t.amount)}" width="240" height="240">` : ""}
      ${t.checkout_url && /^https:\/\//.test(t.checkout_url) ? `<a class="btn btn--outline" href="${esc(t.checkout_url)}" target="_blank" rel="noopener noreferrer">Buka halaman pembayaran<span class="sr-only"> (tab baru)</span></a>` : ""}
      ${steps ? `<details class="paysteps"><summary>Cara membayar</summary>${steps}</details>` : ""}
      <div class="buy-row">
        <button class="btn btn--primary" type="button" data-act="tp-check">Saya sudah bayar, cek status</button>
        <button class="btn btn--ghost" type="button" data-act="tp-change">Ganti metode</button>
      </div>
      <p class="summary__note" id="bayar-msg" role="status">Setelah pembayaran masuk, link akses langsung muncul di halaman ini.</p>
      <div class="buy-row">${cancel}</div>`;
  }
  async function tripayAction(act, id) {
    const msg = (t) => { if ($("bayar-msg")) $("bayar-msg").textContent = t; };
    if (act === "tp-copy") {
      const code = $("paycode")?.textContent || "";
      return (navigator.clipboard?.writeText(code) || Promise.reject()).then(() => msg("Nomor pembayaran disalin."), () => msg("Salin manual: " + code));
    }
    if (act === "tp-retry") { tpChannels = null; return renderOrder(id); }
    if (act === "tp-change" || act === "tp-keep") { tpChange = act === "tp-change" ? id : null; renderOrder(id); return $("bayar")?.querySelector("input, button")?.focus(); }
    const btn = $("bayar")?.querySelector(`[data-act="${act}"]`);
    const body = { order: id };
    if (act === "tp-pay") {
      body.method = $("bayar").querySelector("input[name='tp-method']:checked")?.value;
      if (!body.method) return msg("Pilih metode pembayaran dulu.");
    }
    if (btn) btn.disabled = true;
    msg(act === "tp-pay" ? "Membuat pembayaran…" : "Mengecek pembayaran…");
    try {
      const r = await fetch(act === "tp-pay" ? "/__bayar" : "/__bayar/cek", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "Gagal menghubungi server pembayaran.");
      PK.orders.update(id, (o) => Object.assign(o, j.order));
      tpChange = null;
      renderOrder(id);
      renderSession();
      if (act === "tp-check" && j.order.status === "unpaid") msg(j.order.tripay?.status === "EXPIRED" ? "Waktu bayar sudah habis. Tekan Ganti metode untuk membuat pembayaran baru." : "Pembayaran belum masuk. Coba cek lagi beberapa saat setelah membayar.");
      $("page").querySelector(".box--tint .box__title")?.setAttribute("tabindex", "-1");
      $("page").querySelector(".box--tint .box__title")?.focus();
    } catch (err) {
      msg(err.message);
      if (btn) btn.disabled = false;
    }
  }
  /* ---------- Akses produk (?hal=akses): semua produk yang sudah dibeli di akun ini, dengan link aksesnya ----------
     Nanti di server asli: hanya pesanan milik akun yang sedang masuk. */
  async function renderAksesPage() {
    document.title = "Akses produk · pusatku.com";
    const head = pageHead("Akses produk");
    if (!session) { $("page").innerHTML = head + loginHTML("Masuk untuk membuka produk yang sudah Anda beli."); return; }
    const paid = PK.orders.get().filter((o) => ["process", "ship", "done"].includes(o.status) && o.store === "own" && o.items.some((i) => !i.topup)).reverse();
    if (!paid.length) {
      $("page").innerHTML = head + emptyHTML("Belum ada produk", "Produk yang sudah Anda bayar muncul di sini, lengkap dengan link aksesnya.", "./", "Cari produk");
      return;
    }
    $("page").innerHTML = head + `<p class="line__meta" role="status">Memuat akses produk…</p>`;
    const safe = (u) => /^https:\/\//i.test(u);
    const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; } };
    const res = await Promise.all(paid.map((o) => o.status === "process"
      ? Promise.resolve({ o, items: null })
      : fetch(`/__akses?order=${encodeURIComponent(o.id)}`, { cache: "no-store" }).then((r) => r.ok ? r.json() : Promise.reject())
        .then((j) => ({ o, items: j.items })).catch(() => ({ o, items: [], error: true }))));
    if (state.page !== "akses") return;
    const cards = res.flatMap(({ o, items, error }) => o.items.filter((i) => !i.topup).map((it) => {
      const got = items?.find((x) => x.id === it.id);
      const links = (got?.links || []).filter(safe);
      const badge = o.status === "process" ? `<span class="status status--process">Disiapkan</span>`
        : links.length || o.delivery ? `<span class="status status--done">Akses aktif</span>` : `<span class="status">Lewat chat</span>`;
      const body = o.status === "process" ? `<div class="akses-note">Pembayaran sudah diterima. Akses sedang disiapkan admin dan akan muncul di sini.</div>`
        : error ? `<div class="akses-note">Link belum bisa dimuat. Coba muat ulang halaman, atau tekan Tanya soal produk ini.</div>`
        : links.length ? `<ul class="akses-card__links">${links.map((u, n) => `<li class="akses-link">
            <span class="akses-link__text"><span class="akses-link__name">Link akses${links.length > 1 ? ` ${n + 1}` : ""}</span><span class="line__meta">${esc(host(u))}</span></span>
            <a class="btn btn--primary btn--sm" href="${esc(u)}" target="_blank" rel="noopener noreferrer">Buka<span class="sr-only"> link akses ${esc(it.title)}${links.length > 1 ? ` ${n + 1}` : ""} (tab baru)</span></a></li>`).join("")}</ul>
            <div class="akses-note">Buka dengan akun Google Anda, lalu simpan ke Drive sendiri (Tambahkan ke Drive / Buat salinan) supaya tidak hilang. Link untuk pemakaian Anda, jangan dibagikan.</div>`
        : o.delivery ? `${deliveryHTML(o.delivery)}`
        : `<div class="akses-note">Link produk ini dikirim admin lewat chat. Tekan Tanya soal produk ini bila belum diterima.</div>`;
      return `<li class="box akses-card" data-find="${esc(norm(it.title + " " + o.id))}">
          <div class="akses-card__head">${thumb(it.image)}
            <div class="akses-card__title"><p class="akses__name">${esc(it.title)}</p>
              <p class="line__meta">No. pesanan <a href="?hal=pesanan&amp;id=${esc(o.id)}">${esc(o.id)}</a> · ${esc(PK.dateID(o.created))}</p></div>
            ${badge}</div>
          ${body}
          <button class="btn btn--outline btn--sm akses-card__chat" type="button" data-chat="${esc(it.id)}" data-chat-order="${esc(o.id)}">${icon("chat")}<span>Tanya soal produk ini</span></button>
        </li>`;
    }));
    $("page").innerHTML = head + `<p class="page__lead">${cards.length} produk yang sudah Anda beli. Akses tetap tersimpan di sini selama akun Anda aktif.</p>
      ${cards.length > 1 ? `<div class="search__box akses-find"><label class="sr-only" for="akses-q">Cari produk yang sudah dibeli</label>
        <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2"/><path d="M20 20l-4-4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
        <input id="akses-q" type="search" placeholder="Cari produk atau no. pesanan" autocomplete="off"></div>
        <p class="line__meta" id="akses-none" role="status" hidden>Tidak ada produk yang cocok.</p>` : ""}
      <ul class="akses-cards">${cards.join("")}</ul>`;
    $("akses-q")?.addEventListener("input", (e) => {
      const q = norm(e.target.value.trim());
      let n = 0;
      $("page").querySelectorAll(".akses-card").forEach((li) => { li.hidden = !!q && !li.dataset.find.includes(q); n += !li.hidden; });
      $("akses-none").hidden = n > 0;
    });
  }

  // Produk sendiri (paket produk digital, id ps-…): link akses dikirim otomatis, diambil dari server setelah lunas
  const hasAkses = (i) => /^ps-/.test(i.id);
  // Teks akses dari admin: aman (di-escape), link https jadi bisa diklik
  // Kiriman admin: akun (email + kata sandi, bisa disalin; sandi disembunyikan) dan/atau catatan. Versi lama berupa teks.
  function deliveryHTML(d) {
    if (typeof d === "string") d = { note: d };
    // Catatan wajib; kiriman lama tanpa catatan diberi catatan bawaan
    const note = d.note || (d.email || d.password ? "Masuk dengan akun di atas. Jangan ubah email atau kata sandinya. Ada kendala? Tekan Tanya soal produk ini." : "");
    const row = (label, v, secret) => !v ? "" : `<div class="acc__row"><dt>${label}</dt><dd>
      <span class="acc__val">${secret ? "••••••••" : esc(v)}</span>
      ${secret ? `<button class="link-btn" type="button" data-reveal aria-pressed="false">Lihat</button>` : ""}
      <button class="link-btn" type="button" data-copy="${esc(v)}">Salin<span class="sr-only"> ${label.toLowerCase()}</span></button></dd></div>`;
    return `${d.email || d.password ? `<dl class="acc-box">${row("Email / username", d.email)}${row("Kata sandi", d.password, true)}</dl>` : ""}
      ${note ? `<div class="akses-note">${linkify(note)}</div>` : ""}`;
  }
  const linkify = (s) => esc(s).replace(/https:\/\/[^\s<]+/g, (u) => `<a href="${u}" target="_blank" rel="noopener noreferrer">${u}</a>`);
  async function loadAkses(o) {
    const box = $("akses");
    if (!box) return;
    const title = box.querySelector(".box__title").outerHTML;
    const safe = (u) => /^https:\/\//i.test(u);
    try {
      const r = await fetch(`/__akses?order=${encodeURIComponent(o.id)}`, { cache: "no-store" });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      box.innerHTML = title + `<ul class="akses__list">${j.items.map((i) => {
        const links = (i.links || []).filter(safe);
        return `<li class="akses__item"><p class="akses__name">${esc(i.title)}</p>${links.length
          ? `<div class="akses__links">${links.map((u, n) => `<a class="btn btn--outline btn--sm" href="${esc(u)}" target="_blank" rel="noopener noreferrer">Buka link${links.length > 1 ? ` ${n + 1}` : ""}<span class="sr-only"> ${esc(i.title)} (tab baru)</span></a>`).join("")}</div>`
          : o.delivery ? `${deliveryHTML(o.delivery)}` : `<p class="line__meta">Akses produk ini dikirim admin.</p>`}</li>`;
      }).join("")}</ul>
        <p class="summary__note">Buka dengan akun Google Anda, lalu simpan ke Drive Anda sendiri (Tambahkan ke Drive / Buat salinan) supaya tidak hilang. Link ini untuk pemakaian Anda, jangan dibagikan.</p>
        <a class="link-btn" href="?hal=akses">Semua produk yang sudah dibeli ada di Akses produk</a>`;
    } catch {
      box.innerHTML = title + `<p>Link akses belum bisa dimuat. Tekan Chat admin pusatku.com, link dikirim lewat chat.</p>`;
    }
    box.removeAttribute("aria-busy");
  }
  function orderAction(act) {
    const id = new URLSearchParams(location.search).get("id");
    if (act === "tp-status") { $("tp-status-msg") && ($("tp-status-msg").textContent = "Mengecek…"); return pollTopup(id, 0); }
    if (act === "tp-sn-copy") {
      const sn = $("tp-sn")?.textContent || "";
      return (navigator.clipboard?.writeText(sn) || Promise.reject()).then(() => { $("tp-status-msg").textContent = "Disalin."; }, () => { $("tp-status-msg").textContent = "Salin manual: " + sn; });
    }
    if (act.startsWith("tp-")) return tripayAction(act, id);
    if (act === "complain") {
      const o = PK.orders.get().find((x) => x.id === id);
      return openChat(o?.items[0]?.id || null, o?.id);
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
  // Kategori iklan diketik bebas: nama yang cocok dengan daftar memakai id-nya (mis. "Mobil" → mobil), nama baru jadi id baru
  const slugify = (t) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const adSubId = (label) => {
    const all = [...(window.PUSATKU.TYPES.classified?.subs || []), ...(D.TYPES.classified?.subs || [])];
    return all.find((x) => x.label.toLowerCase() === label.trim().toLowerCase())?.id || slugify(label);
  };
  const adAttrsHTML = (sub) => (AD_FIELDS[sub] || AD_FIELDS.lainnya).map((label, i) => `
    <div class="field"><label for="ad-attr-${i}">${esc(label)}</label><input id="ad-attr-${i}" name="attr-${i}" data-attr-label="${esc(label)}"></div>`).join("");
  function renderAds() {
    document.title = "Iklan saya · pusatku.com";
    const head = pageHead("Iklan saya");
    if (!session) { $("page").innerHTML = head + loginHTML("Masuk untuk memasang dan mengelola iklan Anda di Marketplace pusatku.com."); return; }
    const subs = [...(window.PUSATKU.TYPES.classified?.subs || []), ...(D.TYPES.classified?.subs || [])]
      .filter((x, i, all) => all.findIndex((y) => y.id === x.id) === i);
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
              <p class="line__meta">${esc(a.subLabel || subs.find((x) => x.id === a.sub)?.label || "")} · ${esc(a.location)} · ${rupiah(a.price)}${esc(a.priceUnit || "")}</p>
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
          <div class="field"><label for="ad-sub">Kategori</label>
            <input id="ad-sub" name="subLabel" list="ad-sub-list" value="${esc(subs[0]?.label || "")}" autocomplete="off" aria-describedby="ad-sub-hint ad-sub-err">
            <datalist id="ad-sub-list">${subs.map((x) => `<option value="${esc(x.label)}">`).join("")}</datalist>
            <p class="field__hint" id="ad-sub-hint">Pilih yang ada atau ketik kategori baru.</p><p class="field__err" id="ad-sub-err"></p></div>
          <div class="field"><label for="ad-title">Judul iklan</label><input id="ad-title" name="title" aria-describedby="ad-title-hint ad-title-err">
            <p class="field__hint" id="ad-title-hint">Mis. merek, tipe, dan tahun, atau luas dan lokasi.</p><p class="field__err" id="ad-title-err"></p></div>
          <div class="field"><label for="ad-price">Harga (Rp)</label><input id="ad-price" name="price" inputmode="numeric" aria-describedby="ad-price-err"><p class="field__err" id="ad-price-err"></p></div>
          <div class="field"><label for="ad-unit">Satuan harga</label><select id="ad-unit" name="priceUnit"><option value="">Harga total</option><option value="/bulan">Per bulan</option><option value="/tahun">Per tahun</option></select></div>
          <label class="check field"><input type="checkbox" name="negotiable"><span>Harga bisa nego</span></label>
          <div class="field"><label for="ad-loc">Lokasi</label><input id="ad-loc" name="location" autocomplete="address-level2" aria-describedby="ad-loc-hint ad-loc-err">
            <p class="field__hint" id="ad-loc-hint">Kota dan kecamatan saja, bukan alamat lengkap.</p><p class="field__err" id="ad-loc-err"></p></div>
          <div id="ad-attrs" class="form-stack">${adAttrsHTML(adSubId(subs[0]?.label || ""))}</div>
          <div class="field"><label for="ad-desc">Deskripsi</label><textarea id="ad-desc" name="description" rows="4"></textarea></div>
          <div class="field"><label for="ad-days">Durasi tayang</label><select id="ad-days" name="days">${durations.map((d, i) => `<option value="${d}" ${i === 1 ? "selected" : ""}>${d} hari</option>`).join("")}</select>
            <p class="field__hint">Biaya iklan ${esc(adFeeDay())} per hari, dibayar sebelum iklan ditinjau.</p></div>
          <dl class="sum"><div class="sum__total"><dt>Biaya iklan</dt><dd id="ad-fee">${esc(adFee(durations[1] ?? durations[0]))}</dd></div></dl>
          <div class="field"><label for="ad-img">Foto</label><input id="ad-img" name="image" type="file" accept="image/*" multiple><p class="field__hint">Di versi desain foto tidak diunggah ke server.</p></div>
          <p class="field__hint">Pertanyaan pembeli disampaikan lewat admin pusatku.com, lalu transaksinya dilakukan langsung saat bertemu. Pembayaran tidak lewat pusatku.com.</p>
          <button class="btn btn--primary btn--wide" type="submit">Lanjut ke pembayaran</button>
          <p class="summary__note">Dengan memasang iklan, Anda menyetujui aturan iklan di <a href="syarat.html#iklan">Syarat &amp; Ketentuan</a>.</p>
        </form>
      </div>`;
  }
  function submitAd(f) {
    const v = (n) => (f.elements[n]?.value || "").trim();
    const price = Number(v("price").replace(/\D/g, ""));
    const errs = { "ad-sub": !v("subLabel") && "Kategori wajib diisi.", "ad-title": !v("title") && "Judul iklan wajib diisi.", "ad-price": !price && "Harga wajib diisi dengan angka.", "ad-loc": !v("location") && "Lokasi wajib diisi." };
    for (const [id, msg] of Object.entries(errs)) { $(`${id}-err`).textContent = msg || ""; $(id).setAttribute("aria-invalid", String(!!msg)); }
    const bad = Object.entries(errs).find(([, m]) => m);
    if (bad) return $(bad[0]).focus();
    const attrs = [...f.querySelectorAll("[data-attr-label]")].filter((i) => i.value.trim()).map((i) => [i.dataset.attrLabel, i.value.trim()]);
    const all = PK.ads.get();
    all.push({ id: PK.newId("AD"), created: Date.now(), status: "unpaid", days: Number(v("days")) || 7, ownerRole: session.role, owner: session.name,
      sub: adSubId(v("subLabel")), subLabel: v("subLabel"), title: v("title"), summary: v("description").split("\n")[0].slice(0, 120), description: v("description") || v("title"),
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
    // Versi desain: "milik saya" = dibuat dari peran ini. Nanti server mencocokkan akun pembuat dan akun yang diundang.
    const mine = session ? PK.rekber.get().filter((x) => x.creatorRole === session.role).reverse() : [];
    $("page").innerHTML = pageHead("Rekening Bersama") + `
      <p class="page__lead">Sudah sepakat jual beli dengan seseorang di luar pusatku.com, misalnya di media sosial, forum, atau grup jual beli? Pakai Rekening Bersama otomatis: pusatku.com menahan uang pembeli, dan penjual baru menerima uangnya setelah pembeli menerima barang atau akunnya. Tanpa admin perantara, tanpa menunggu jam kerja.</p>
      <div class="page__grid">
        <div class="page__main">
          <section class="box" aria-labelledby="rb-how">
            <h2 class="box__title" id="rb-how">${icon("shield")}<span>Cara kerja</span></h2>
            <ol class="escrow__steps">
              <li>Salah satu pihak membuat transaksi dan mengirim tautan undangan ke pihak lain. Keduanya menyetujui barang, harga, dan batas waktu.</li>
              <li>Pembeli membayar ke pusatku.com. Pembayaran dicek otomatis, lalu dana ditahan dan belum diteruskan ke penjual.</li>
              <li>Penjual menyerahkan barang atau akun kepada pembeli.</li>
              <li>Pembeli memeriksa, lalu menekan Diterima. Dana otomatis diteruskan ke penjual. Tidak ada kabar dari pembeli sampai batas waktu? Dana diteruskan otomatis. [ISI: lama batas konfirmasi otomatis]</li>
              <li>Ada masalah? Ajukan komplain sebelum menekan Diterima. Dana tetap ditahan sampai admin memutuskan.</li>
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
          <div class="field"><label for="rb-kind">Jenis transaksi</label><select id="rb-kind" name="kind">${(rb.kinds || ["Lainnya"]).map((k) => `<option>${esc(k)}</option>`).join("")}</select></div>
          <div class="field"><label for="rb-title">Barang atau akun</label><input id="rb-title" name="title" aria-describedby="rb-title-err"><p class="field__err" id="rb-title-err"></p></div>
          <div class="field"><label for="rb-amount">Nilai transaksi (Rp)</label><input id="rb-amount" name="amount" inputmode="numeric" aria-describedby="rb-amount-err"><p class="field__err" id="rb-amount-err"></p></div>
          <div class="field"><label for="rb-counter">Lawan transaksi</label><input id="rb-counter" name="counter" aria-describedby="rb-counter-hint rb-counter-err">
            <p class="field__hint" id="rb-counter-hint">Nama pengguna atau email orang yang Anda ajak bertransaksi. Belum punya akun pusatku.com? Mereka bisa masuk dengan Google dari tautan undangan.</p><p class="field__err" id="rb-counter-err"></p></div>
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

  /* ---------- Kerjasama (?hal=kerjasama) ----------
     Untuk kreator yang ingin produknya tampil di pusatku.com. Bukan toko sendiri (tidak multi-tenant):
     pengajuan ditinjau owner, lalu produk yang diterima ditambahkan owner sebagai Affiliate. */
  const PT_KIND = { digital: "Produk digital", physical: "Produk fisik" };
  const ptMin = () => D.site.partnership?.minFee || { digital: 30, physical: 1 };
  function renderPartner() {
    document.title = "Kerjasama · pusatku.com";
    const email = D.site.partnership?.affiliateEmail || "[ISI]";
    const min = ptMin();
    const subs = (D.TYPES.affiliate?.subs || []).map((x) => x.label);
    const mine = session ? PK.partners.get().filter((x) => x.role === session.role).reverse() : [];
    $("page").innerHTML = pageHead("Kerjasama") + `
      <p class="page__lead">Punya kelas online, template, e-book, atau produk digital lain? Ajukan produk Anda supaya direkomendasikan di pusatku.com. Setiap pengajuan ditinjau dulu oleh pusatku.com.</p>
      <div class="page__grid">
        <div class="page__main">
          <section class="box" aria-labelledby="pt-how">
            <h2 class="box__title" id="pt-how">${icon("link")}<span>Cara kerjanya</span></h2>
            <ol class="escrow__steps">
              <li>Buat tautan Private Affiliate untuk pusatku.com di Lynk.id (langkahnya di bawah), lalu kirim pengajuan berisi tautan produk dan tautan private affiliate itu.</li>
              <li>pusatku.com meninjau produk: kesesuaian dengan katalog, kejelasan isi, dan kepemilikan produk.</li>
              <li>Bila diterima, produk tampil di kategori Affiliate. Tombol beli memakai tautan private affiliate Anda, jadi setiap penjualan dari pusatku.com tercatat di Lynk.id. Pembeli membayar di Lynk.id, bukan di pusatku.com.</li>
              <li>Komisi dibayar lewat sistem Private Affiliate Lynk.id sesuai persen yang Anda atur, minimal <strong>${min.digital}% untuk produk digital</strong> dan <strong>${min.physical}% untuk produk fisik</strong>.</li>
            </ol>
          </section>
          <section class="box" aria-labelledby="pt-private">
            <h2 class="box__title" id="pt-private">${icon("link")}<span>Cara membuat tautan Private Affiliate di Lynk.id</span></h2>
            <ol class="escrow__steps">
              <li>Masuk ke Lynk.id, buka menu <strong>Private Affiliates</strong>, lalu tekan <strong>Add Private Affiliate</strong>.</li>
              <li>Di kolom <strong>Email</strong>, wajib isi email pusatku.com:
                <span class="copy-row copy-row--inline"><input id="pt-email" value="${esc(email)}" readonly aria-label="Email pusatku.com untuk Private Affiliate"><button class="btn btn--outline btn--sm" type="button" data-copy-email>Salin email</button></span>
                <span class="detail__added" id="pt-email-msg" role="status"></span></li>
              <li>Pilih produk yang ingin direkomendasikan, atau centang <strong>All Products</strong>.</li>
              <li>Isi <strong>Affiliate Fee (%)</strong> minimal <strong>${min.digital}%</strong> untuk produk digital atau <strong>${min.physical}%</strong> untuk produk fisik, lalu tekan <strong>Add Affiliate</strong>.</li>
              <li>Tekan <strong>Copy URL</strong> pada baris email pusatku.com, lalu tempel di kolom Tautan private affiliate pada formulir.</li>
            </ol>
            <p class="escrow__note">Pembeli yang mengeklik tautan itu tercatat selama 30 hari oleh Lynk.id. Bila membeli produk yang dipilih dalam waktu itu, komisinya masuk ke pusatku.com.</p>
          </section>
          ${session ? `<section aria-labelledby="pt-mine"><h2 class="panel__h2" id="pt-mine">Pengajuan saya</h2>
            ${mine.length ? `<ul class="orders">${mine.map((x) => `<li class="box order">
                <div class="order__head"><span class="order__seller">${icon("store")}${esc(x.brand)}</span><span class="status ${x.status === "accepted" ? "status--done" : x.status === "new" ? "status--unpaid" : ""}">${esc(PK.PARTNER_STATUS[x.status])}</span></div>
                <p class="line__meta">${esc(PK.dateID(x.created))} · ${x.links.length} tautan produk${x.category ? ` · ${esc(x.category)}` : ""}${x.kind ? ` · ${esc(PT_KIND[x.kind])}` : ""}${x.fee ? ` · komisi ${x.fee}%` : ""} · ${x.privateLink ? "tautan private affiliate ada" : "tautan private affiliate belum ada"}</p>
                <p class="line__meta">${x.status === "new" ? "Kami tinjau dulu. Kabar dikirim lewat kontak yang Anda isi." : x.status === "accepted" ? "Diterima. Produk akan tampil di kategori Affiliate." : "Belum bisa kami terima saat ini. Hubungi Chat admin untuk alasannya."}</p>
                ${!x.privateLink && x.status !== "rejected" ? `<form class="subs__row" data-pt-private="${esc(x.id)}" novalidate>
                  <label class="sr-only" for="ptl-${esc(x.id)}">Tautan private affiliate untuk ${esc(x.brand)}</label>
                  <input id="ptl-${esc(x.id)}" name="link" type="url" inputmode="url" placeholder="Tempel tautan private affiliate" aria-describedby="ptl-${esc(x.id)}-err">
                  <button class="btn btn--outline btn--sm" type="submit">Kirim tautan</button>
                  <p class="field__err" id="ptl-${esc(x.id)}-err"></p>
                </form>` : ""}
              </li>`).join("")}</ul>` : `<div class="box page__empty"><p class="muted">Belum ada pengajuan.</p></div>`}
          </section>` : ""}
        </div>
        ${session ? `<form class="box summary" id="pt-form" novalidate aria-labelledby="pt-form-title">
          <p class="box__title" id="pt-form-title">Ajukan kerjasama</p>
          <div class="field"><label for="pt-brand">Nama atau brand</label><input id="pt-brand" name="brand" autocomplete="organization" aria-describedby="pt-brand-err"><p class="field__err" id="pt-brand-err"></p></div>
          <div class="field"><label for="pt-contact">Email atau WhatsApp</label><input id="pt-contact" name="contact" autocomplete="email" aria-describedby="pt-contact-hint pt-contact-err">
            <p class="field__hint" id="pt-contact-hint">Dipakai untuk mengabari hasil tinjauan. Tidak ditampilkan di situs.</p><p class="field__err" id="pt-contact-err"></p></div>
          <div class="field"><label for="pt-links">Tautan produk</label><textarea id="pt-links" name="links" rows="3" aria-describedby="pt-links-hint pt-links-err"></textarea>
            <p class="field__hint" id="pt-links-hint">Satu tautan per baris, diawali https://. Mis. halaman produk Lynk.id Anda.</p><p class="field__err" id="pt-links-err"></p></div>
          <div class="field"><label for="pt-private-link">Tautan private affiliate</label><input id="pt-private-link" name="privateLink" type="url" inputmode="url" aria-describedby="pt-private-link-hint pt-private-link-err">
            <p class="field__hint" id="pt-private-link-hint">Hasil Copy URL dari Lynk.id → Private Affiliates untuk email pusatku.com. Bisa menyusul, tapi pengajuan baru bisa tayang setelah tautan ini ada.</p><p class="field__err" id="pt-private-link-err"></p></div>
          <fieldset class="field"><legend class="field__legend">Jenis produk</legend>
            <div class="radios radios--row">
              <label class="radio"><input type="radio" name="kind" value="digital" checked><span>Digital</span></label>
              <label class="radio"><input type="radio" name="kind" value="physical"><span>Fisik</span></label>
            </div></fieldset>
          <div class="field"><label for="pt-fee">Komisi untuk pusatku.com (%)</label><input id="pt-fee" name="fee" inputmode="decimal" aria-describedby="pt-fee-hint pt-fee-err">
            <p class="field__hint" id="pt-fee-hint">Sama dengan Affiliate Fee di Lynk.id. Minimal ${min.digital}% untuk produk digital, ${min.physical}% untuk produk fisik.</p><p class="field__err" id="pt-fee-err"></p></div>
          <div class="field"><label for="pt-cat">Kategori produk</label><input id="pt-cat" name="category" list="pt-cat-list" autocomplete="off">
            <datalist id="pt-cat-list">${subs.map((t) => `<option value="${esc(t)}">`).join("")}</datalist><p class="field__hint">Pilih yang ada atau tulis sendiri, mis. "Kelas online".</p></div>
          <div class="field"><label for="pt-note">Pesan</label><textarea id="pt-note" name="note" rows="3"></textarea><p class="field__hint">Opsional. Ceritakan singkat produk Anda dan program affiliate-nya.</p></div>
          <label class="check field"><input type="checkbox" name="owner" aria-describedby="pt-owner-err"><span>Saya pemilik produk ini, atau berhak menawarkannya.</span></label>
          <p class="field__err" id="pt-owner-err"></p>
          <button class="btn btn--primary btn--wide" type="submit">Kirim pengajuan</button>
          <p class="summary__note">Dengan mengirim, Anda menyetujui <a href="syarat.html#kerjasama">ketentuan kerjasama</a>.</p>
        </form>` : `<div class="summary">${loginHTML("Masuk dengan akun Google untuk mengajukan kerjasama dan melihat status pengajuan Anda.")}</div>`}
      </div>`;
  }
  function submitPartner(f) {
    const v = (n) => (f.elements[n]?.value || "").trim();
    const links = v("links").split(/\s+/).filter(Boolean);
    const badLink = links.find((u) => !/^https?:\/\/\S+\.\S+/.test(u));
    const errs = {
      "pt-brand": !v("brand") && "Nama atau brand wajib diisi.",
      "pt-contact": !v("contact") && "Isi email atau nomor WhatsApp.",
      "pt-links": !links.length ? "Isi minimal satu tautan produk." : badLink ? `Tautan "${badLink}" belum lengkap. Awali dengan https://` : "",
      "pt-private-link": v("privateLink") && !/^https?:\/\/\S+\.\S+/.test(v("privateLink")) ? "Tempel tautan lengkap dari Copy URL, diawali https://" : "",
      "pt-fee": (() => {
        const fee = Number(v("fee").replace(",", "."));
        const kind = f.elements.kind.value, need = ptMin()[kind];
        if (!v("fee")) return "Komisi wajib diisi.";
        if (!(fee > 0 && fee <= 100)) return "Isi angka 1 sampai 100.";
        return fee < need ? `Komisi minimal ${need}% untuk ${PT_KIND[kind].toLowerCase()}.` : "";
      })(),
      "pt-owner": !f.elements.owner.checked && "Centang pernyataan ini untuk mengirim pengajuan.",
    };
    for (const [id, msg] of Object.entries(errs)) {
      $(`${id}-err`).textContent = msg || "";
      (id === "pt-owner" ? f.elements.owner : $(id)).setAttribute("aria-invalid", String(!!msg));
    }
    const bad = Object.entries(errs).find(([, m]) => m);
    if (bad) return (bad[0] === "pt-owner" ? f.elements.owner : $(bad[0])).focus();
    const all = PK.partners.get();
    all.push({ id: PK.newId("KS"), created: Date.now(), status: "new", role: session.role, account: session.name,
      brand: v("brand"), contact: v("contact"), links, category: v("category"), note: v("note"),
      privateLink: v("privateLink"), kind: f.elements.kind.value, fee: Number(v("fee").replace(",", ".")), demo: true });
    PK.partners.set(all);
    renderPartner();
    const t = $("page").querySelector(".order .order__seller");
    t?.setAttribute("tabindex", "-1"); t?.focus();
  }

  const PAGES = { keranjang: renderCart, checkout: renderCheckout, pesanan: renderOrders, akses: renderAksesPage, iklan: renderAds, rekber: renderRekber, kerjasama: renderPartner };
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
    if (e.target.closest("[data-copy-email]")) {
      const input = $("pt-email");
      (navigator.clipboard?.writeText(input.value) || Promise.reject()).then(
        () => { $("pt-email-msg").textContent = "Email disalin."; },
        () => { input.select(); $("pt-email-msg").textContent = "Tekan Ctrl+C (atau tahan lalu Salin di HP) untuk menyalin."; });
      return;
    }
    const rb = e.target.closest("[data-rb]");
    if (rb) return rekberAction(rb.dataset.rb);
    const a = e.target.closest("[data-act]");
    if (a && a.getAttribute("aria-disabled") !== "true") return orderAction(a.dataset.act);
    if (e.target.closest("[data-page-login]")) openAuth(e.target.closest("[data-page-login]"));
  });
  // Pratinjau 2 peran: owner mengubah data (mis. menyetujui iklan). Jangan ganggu saat sedang mengetik.
  window.addEventListener("pk:sync", () => {
    if (!D || document.activeElement?.matches("input, textarea, select")) return;
    renderSession();
    if (state.page && state.page !== "checkout") renderPage();
  });
  // Ganti kategori iklan: kolom detail menyesuaikan (mis. Tahun & Kilometer untuk mobil, Luas untuk tanah)
  $("page").addEventListener("change", (e) => {
    if (e.target.id === "ad-sub") $("ad-attrs").innerHTML = adAttrsHTML(adSubId(e.target.value));
    if (e.target.id === "ad-days") $("ad-fee").textContent = adFee(Number(e.target.value));
    if (e.target.name === "tp-method") $("bayar").querySelector("[data-act='tp-pay']").textContent = `Bayar ${rupiah(Number(e.target.dataset.total))}`;
  });
  $("page").addEventListener("submit", (e) => {
    if (e.target.id === "ad-form") { e.preventDefault(); return submitAd(e.target); }
    if (e.target.id === "rb-form") { e.preventDefault(); return submitRekber(e.target); }
    if (e.target.id === "pt-form") { e.preventDefault(); return submitPartner(e.target); }
    if (e.target.dataset.ptPrivate) {
      e.preventDefault();
      const f = e.target, id = f.dataset.ptPrivate, link = f.elements.link.value.trim();
      const ok = /^https?:\/\/\S+\.\S+/.test(link);
      $(`ptl-${id}-err`).textContent = ok ? "" : "Tempel tautan lengkap dari Copy URL, diawali https://";
      f.elements.link.setAttribute("aria-invalid", String(!ok));
      if (!ok) return f.elements.link.focus();
      PK.partners.update(id, (x) => { x.privateLink = link; });
      renderPartner();
      return $("pt-mine")?.focus?.();
    }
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
    // Jumlah di menu kategori tidak menghitung item habis (karena tidak tampil saat menjelajah)
    D = await withLynk(D);
    D = await withTopup(D);
    D = withOwnerProducts(D);
    // Iklan Marketplace dari pengguna yang sudah disetujui owner ikut tampil di katalog
    const userAds = PK.ads.get().filter((a) => PK.adStatus(a) === "live").map((a) => ({ ...a, type: "classified" }));
    if (userAds.length) D = { ...D, ITEMS: [...D.ITEMS, ...userAds] };
    // Kategori diarsipkan (archived di TYPES) tidak tampil di mana pun di situs: menu, katalog, pencarian, Diskon/Terlaris
    D = { ...D, ITEMS: D.ITEMS.filter((it) => !D.TYPES[it.type]?.archived)
      // Jasa tanpa foto: sampul otomatis (warna + ikon jenis jasa + nama), sama gayanya dengan sampul produk lain
      .map((it) => (it.type === "service" || it.type === "gateway") && !it.image ? { ...it, image: topupCover(it.title, it.sub || it.type), imageAlt: `Sampul ${it.title}` } : it) };
    D = withAutoSubs(D);
    countByType = D.ITEMS.filter((it) => !isSoldOut(it))
      .reduce((acc, it) => ((acc[it.type] = (acc[it.type] || 0) + 1), acc), {});
    moduleByType = Object.fromEntries(D.MODULES.map((m) => [m.type, m]));
    haystack = new Map(D.ITEMS.map((it) =>
      [it.id, norm([it.title, it.summary, it.owner, D.TYPES[it.type]?.label, D.TYPES[it.type]?.subs?.find((x) => x.id === it.sub)?.label, ...(it.tags || []),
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
    if (item && !state.page) openDetail(item);
    // ?chat=pembelian|penjualan: dibuka dari panel owner
    const chat = params.get("chat");
    if (chat) openChat();
  }

  init();
})();
