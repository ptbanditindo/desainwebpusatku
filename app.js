(() => {
  const PAGE_SIZE = 9;
  const $ = (id) => document.getElementById(id);
  const esc = (s = "") =>
    String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const rupiah = (n) =>
    new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);
  const norm = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

  // special: null | "diskon" | "terlaris" (dari tombol "Lihat semua" atau menu ≡)
  const state = { type: "all", q: "", special: null, shown: PAGE_SIZE, item: null };
  let D, countByType, haystack, moduleByType;

  /* ---------- Diskon & terlaris: dihitung dari data, bukan label manual ---------- */
  const SECTION_SIZE = 4;
  const isDiscount = (it) => it.price != null && it.priceWas > it.price;
  const pctOff = (it) => Math.round((1 - it.price / it.priceWas) * 100);
  const isBest = (it) => it.bestseller === true;
  // Item habis: tidak tampil saat menjelajah, hanya muncul (abu) di hasil pencarian
  const isSoldOut = (it) => !!(it.status && D?.STATUS?.[it.status]?.disabled);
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
    const mod = moduleByType[it.type];
    const reachable = it.url && (t.external || !mod || mod.live);
    if (!reachable) return { disabled: true, label: "Segera hadir" };
    return { disabled: false, label: t.actionLabel + (t.external ? " ↗" : ""), href: it.url, external: t.external };
  }

  function priceHTML(it) {
    if (isDiscount(it)) return `<span class="price">
      <s class="price__was"><span class="sr-only">Harga sebelum diskon </span>${rupiah(it.priceWas)}</s>
      <span class="sr-only">Harga sekarang </span>${rupiah(it.price)}</span>`;
    if (it.price != null) return `<span class="price">${rupiah(it.price)}</span>`;
    if (it.priceFrom != null) return `<span class="price"><small>mulai dari</small>${rupiah(it.priceFrom)}</span>`;
    if (it.type === "affiliate") return `<span class="price--none">Tautan affiliate</span>`;
    return `<span></span>`;
  }

  // Tombol aksi hanya muncul di jendela detail, bukan di kartu
  function actionButtonHTML(it) {
    const a = actionFor(it);
    if (a.disabled) {
      const note = a.label === "Segera hadir" ? "Item ini belum bisa dibeli. Halaman tokonya sedang disiapkan." : "Stok item ini sedang habis.";
      return `<p class="detail__note">${esc(note)}</p><button class="btn btn--wide" type="button" disabled>${esc(a.label)}</button>`;
    }
    const ext = a.external ? ` target="_blank" rel="sponsored noopener"` : "";
    return `${a.external ? `<p class="detail__note">Tautan ini membuka situs lain di tab baru. Saya mendapat komisi kecil, tanpa biaya tambahan untuk Anda.</p>` : ""}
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

  // Seluruh kartu bisa diklik: tombol judul diregangkan menutupi kartu (pola "stretched link")
  function cardHTML(it, pick = false) {
    const soldout = isSoldOut(it);
    return `<article class="card${pick ? " card--pick" : ""}${soldout ? " card--soldout" : ""}">
      ${it.image ? `<img class="card__img" src="${esc(it.image)}" alt="" width="400" height="300" loading="lazy" decoding="async">` : ""}
      ${labelsHTML(it)}
      <h3><button class="card__open" type="button" data-item="${esc(it.id)}">${esc(it.title)}</button></h3>
      ${it.owner ? `<div class="card__owner">oleh ${esc(it.owner)}</div>` : ""}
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
        <h2 class="detail__title" id="detail-title">${esc(it.title)}</h2>
        ${it.owner ? `<p class="card__owner">oleh ${esc(it.owner)}</p>` : ""}
        <div class="detail__desc">${desc.split(/\n{2,}/).map((p) => `<p>${esc(p)}</p>`).join("")}</div>
        <div class="detail__buy">${priceHTML(it)}</div>
        ${actionButtonHTML(it)}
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
    $("owner-drawer").textContent = site.owner;
    $("intro").textContent = site.intro;
    if (site.contactUrl) {
      $("contact-btn").href = site.contactUrl;
      $("contact-btn").textContent = site.contactLabel || "Kontak";
      $("contact-btn").hidden = false;
    }

    // Blok rebranding: kata "pusatku" di judul diberi gaya logo
    const rb = site.rebrand || {};
    $("rebrand-title").innerHTML = esc(rb.title || "")
      .replace(/pusatku/, '<span class="rebrand__name">pusat<span>ku</span></span>');
    $("rebrand-text").textContent = rb.text || "";
    $("rebrand-note").textContent = rb.note || "";
    $("rebrand-text").hidden = !rb.text;
    $("rebrand-note").hidden = !rb.note;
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
    tag: '<path d="M4 4h7l9 9-7 7-9-9z"/><circle cx="8.5" cy="8.5" r="1.2"/>',
    percent: '<path d="M18 6L6 18"/><circle cx="7.5" cy="7.5" r="2.5"/><circle cx="16.5" cy="16.5" r="2.5"/>',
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
    $("home-item").setAttribute("aria-current", String(!filtering()));
    const all = Object.entries(D.TYPES).filter(([k]) => countByType[k]).map(([k, t]) => [k, t, countByType[k]]);
    $("chips").innerHTML = all.map(([k, t, n]) =>
      `<li><button type="button" class="chip" data-type="${k}" aria-current="${state.type === k}">
        ${icon(t.icon)}<span>${esc(t.label)}</span><span class="n">${n}<span class="sr-only"> item</span></span>
      </button></li>`
    ).join("");

    const parts = [];
    if (state.special) parts.push(SPECIAL[state.special].pill);
    if (state.type !== "all") parts.push(D.TYPES[state.type].label);
    $("active-filter").hidden = parts.length === 0;
    if (parts.length) {
      const label = parts.join(" · ");
      $("clear-filter").textContent = label;
      $("clear-filter").setAttribute("aria-label", `Hapus filter ${label}`);
    }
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
  function filtering() { return state.type !== "all" || state.special !== null || state.q.trim() !== ""; }

  function filtered() {
    const words = norm(state.q.trim()).split(/\s+/).filter(Boolean);
    const f = filtering();
    return D.ITEMS.filter((it) =>
      // item habis hanya muncul bila pengunjung mengetik pencarian
      (!isSoldOut(it) || words.length > 0) &&
      // tanpa filter, item yang sudah tampil di seksi Diskon/Terlaris tidak diulang
      (f || !shownInSections.has(it.id)) &&
      (!state.special || SPECIAL[state.special].test(it)) &&
      (state.type === "all" || it.type === state.type) &&
      words.every((w) => haystack.get(it.id).includes(w))
    );
  }

  function render() {
    const list = filtered();
    const f = filtering();
    const q = state.q.trim();

    $("rebrand").hidden = f || !rebrandOn;
    $("diskon").hidden = f || !$("diskon-list").children.length;
    $("terlaris").hidden = f || !$("terlaris-list").children.length;

    const title = [state.special && SPECIAL[state.special].title, state.type !== "all" && D.TYPES[state.type].label]
      .filter(Boolean).join(": ");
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
    const p = new URLSearchParams();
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
    if (!b) return;
    state.type = b.dataset.type;
    state.shown = PAGE_SIZE;
    render();
    closeDrawer($("jelajahi")); // fokus & gulir ke daftar hasil
  });
  // Beranda: hapus semua filter dan pencarian, lalu kembali ke atas halaman
  $("home-item").addEventListener("click", () => {
    clearAll(); render(); closeDrawer(); window.scrollTo({ top: 0 });
  });
  $("menu-btn").addEventListener("click", () => { if (D) openDrawer(); });
  $("drawer-close").addEventListener("click", () => closeDrawer());
  // Escape ditangani <dialog> secara bawaan; semua cara menutup berakhir di sini
  $("drawer").addEventListener("close", () => {
    $("menu-btn").setAttribute("aria-expanded", "false");
    const t = focusAfterClose || $("menu-btn");
    focusAfterClose = null;
    t.focus({ preventScroll: t === $("menu-btn") });
    if (t !== $("menu-btn")) t.scrollIntoView();
  });
  // Klik di backdrop (di luar panel) menutup menu
  $("drawer").addEventListener("click", (e) => { if (e.target === $("drawer")) closeDrawer(); });
  function clearAll() {
    state.type = "all"; state.special = null; state.q = ""; $("q").value = ""; state.shown = PAGE_SIZE;
  }
  // Tautan halaman: tutup menu; seksi Modul/Diskon/Terlaris hanya tampil tanpa filter, jadi filter dihapus dulu
  $("page-links").addEventListener("click", (e) => {
    const a = e.target.closest("a");
    if (!a) return;
    const hash = a.getAttribute("href");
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
    state.type = "all"; state.special = null; state.shown = PAGE_SIZE; render(); $("q").focus();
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

  /* ---------- Masuk / Daftar: tampilan saja, belum tersambung ke backend ----------
     Saat backend siap (rencana: Supabase Auth + Google OAuth), ganti isi authNotReady()
     dengan pemanggilan layanan auth, lalu hapus #auth-notice. */
  const AUTH_TEXT = {
    masuk: { title: "Masuk ke pusatku", google: "Masuk dengan Google" },
    daftar: { title: "Buat akun pusatku", google: "Daftar dengan Google" },
  };
  function setAuthTab(name, focus = false) {
    ["masuk", "daftar"].forEach((n) => {
      const on = n === name;
      $("tab-" + n).setAttribute("aria-selected", String(on));
      $("tab-" + n).tabIndex = on ? 0 : -1;
      $("panel-" + n).hidden = !on;
    });
    $("auth-title").textContent = AUTH_TEXT[name].title;
    $("google-label").textContent = AUTH_TEXT[name].google;
    $("auth-status").textContent = "";
    if (focus) $("tab-" + name).focus();
  }
  let authOpener = null;
  function openAuth(tab = "masuk", opener = null) {
    authOpener = opener;
    setAuthTab(tab);
    $("auth").showModal();
    $("tab-" + tab).focus();
  }
  function authNotReady(what) {
    $("auth-status").textContent = `${what} belum aktif karena layanan akun sedang disiapkan. Data yang Anda ketik tidak dikirim atau disimpan.`;
  }
  function fieldError(input, msg) {
    const err = $(input.id + "-err");
    input.setAttribute("aria-invalid", msg ? "true" : "false");
    err.textContent = msg || "";
    err.hidden = !msg;
    return !msg;
  }
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  function validate(form) {
    const checks = [];
    form.querySelectorAll("input").forEach((el) => {
      let msg = "";
      if (el.type === "checkbox") msg = el.checked ? "" : "Centang dulu persetujuan ini untuk membuat akun.";
      else if (!el.value.trim()) msg = el.name === "name" ? "Isi nama lengkap Anda." : el.type === "email" ? "Isi alamat email Anda." : "Isi kata sandi Anda.";
      else if (el.type === "email" && !EMAIL_RE.test(el.value.trim())) msg = "Format email belum benar, contoh: nama@email.com.";
      else if (el.name === "password" && el.value.length < 8) msg = "Kata sandi minimal 8 karakter.";
      checks.push([el, fieldError(el, msg)]);
    });
    const firstBad = checks.find(([, ok]) => !ok);
    if (firstBad) firstBad[0].focus();
    return !firstBad;
  }

  $("login-btn").addEventListener("click", (e) => openAuth("masuk", e.currentTarget));
  $("drawer-login").addEventListener("click", () => { closeDrawer(); openAuth("masuk", $("menu-btn")); });
  $("auth-close").addEventListener("click", () => $("auth").close());
  $("auth").addEventListener("click", (e) => { if (e.target === $("auth")) $("auth").close(); });
  $("auth").addEventListener("close", () => {
    // Kosongkan kata sandi setiap kali jendela ditutup
    $("auth").querySelectorAll('input[type="password"]').forEach((i) => { i.value = ""; });
    if (authOpener?.isConnected) authOpener.focus({ preventScroll: true });
    authOpener = null;
  });
  ["masuk", "daftar"].forEach((n) => $("tab-" + n).addEventListener("click", () => setAuthTab(n)));
  // Tab dengan panah kiri/kanan (pola tablist ARIA)
  document.querySelector(".tabs").addEventListener("keydown", (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight" && e.key !== "Home" && e.key !== "End") return;
    e.preventDefault();
    const cur = $("tab-masuk").getAttribute("aria-selected") === "true" ? "masuk" : "daftar";
    setAuthTab(e.key === "Home" ? "masuk" : e.key === "End" ? "daftar" : cur === "masuk" ? "daftar" : "masuk", true);
  });
  $("google-btn").addEventListener("click", () => authNotReady($("google-label").textContent));
  document.querySelectorAll("[data-auth-soon]").forEach((b) => b.addEventListener("click", () => authNotReady("Atur ulang kata sandi")));
  document.querySelectorAll(".pw-toggle").forEach((b) => b.addEventListener("click", () => {
    const input = $(b.getAttribute("aria-controls"));
    const show = input.type === "password";
    input.type = show ? "text" : "password";
    b.setAttribute("aria-pressed", String(show));
    b.textContent = show ? "Sembunyikan" : "Tampilkan";
  }));
  ["masuk", "daftar"].forEach((n) => {
    const form = $("panel-" + n);
    form.addEventListener("submit", (e) => {
      e.preventDefault(); // tidak ada yang dikirim: backend belum ada
      if (validate(form)) authNotReady(n === "masuk" ? "Masuk" : "Pendaftaran");
    });
    // Hapus pesan salah begitu kolom diperbaiki
    form.addEventListener("input", (e) => { if (e.target.getAttribute("aria-invalid") === "true") fieldError(e.target, ""); });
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
    countByType = D.ITEMS.filter((it) => !isSoldOut(it))
      .reduce((acc, it) => ((acc[it.type] = (acc[it.type] || 0) + 1), acc), {});
    moduleByType = Object.fromEntries(D.MODULES.map((m) => [m.type, m]));
    haystack = new Map(D.ITEMS.map((it) =>
      [it.id, norm([it.title, it.summary, it.owner, D.TYPES[it.type]?.label, ...(it.tags || [])].join(" "))]));
    renderStatic();
    // Baca ?item= sebelum render(), karena render() menulis ulang URL
    const item = new URLSearchParams(location.search).get("item");
    readURL();
    render();
    if (item) openDetail(item);
  }

  init();
})();
