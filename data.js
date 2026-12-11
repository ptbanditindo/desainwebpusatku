/*
 * Semua konten hub ada di file ini.
 * - Tipe baru   → tambah entri di TYPES
 * - Subdomain   → tambah entri di MODULES, set live: true setelah subdomain aktif
 * - Item baru   → tambah objek di ITEMS
 *
 * Teks dalam [kurung siku] dan semua ITEMS di bawah adalah CONTOH.
 * Ganti dengan data asli, lalu set site.draft ke false.
 */

window.PUSATKU = {
  site: {
    name: "pusatku",
    draft: true, // banner draf tampil selama true
    owner: "[Nama Anda]",
    intro: "[Satu kalimat tentang siapa Anda dan apa yang Anda kerjakan]",
    // Blok rebranding di bawah kotak cari. Kata "pusatku" di judul otomatis bergaya logo.
    // Kosongkan title untuk menyembunyikan blok ini.
    // Ingin menyebut nama lama? Tambahkan di note, misalnya: "Sebelumnya dikenal sebagai Toko ABC."
    rebrand: {
      title: "Semua yang saya tawarkan, kini di pusatku",
      text: "Produk digital, barang fisik, jasa, convert mata uang, dan alat yang saya pakai sendiri bisa Anda cari dari satu halaman ini.",
      note: "Buka item mana pun untuk melihat harga dan keterangan lengkapnya sebelum membeli.",
    },
    // Info usaha di footer. Tambah baris sesuai kebutuhan (NPWP, alamat, email, jam layanan).
    // Baris dengan value kosong tidak ditampilkan.
    legal: [
      { label: "NIB", value: "[ISI: Nomor Induk Berusaha]" },
      { label: "Alamat", value: "[ISI: kota atau alamat usaha]" },
      { label: "Email", value: "" },
    ],
    // TODO: isi tautan WhatsApp/email asli. Selama kosong, tombol Kontak tidak ditampilkan.
    contactUrl: "",
    contactLabel: "Hubungi saya",
    // Opsional: URL file JSON berisi { TYPES, STATUS, MODULES, ITEMS }. Kosong = pakai data di file ini.
    dataUrl: "",
  },

  // key dipakai di ITEMS.type dan di URL (?tipe=key)
  // Jenis dibedakan lewat teks label, bukan warna (lihat DESIGN.md). Tipe baru cukup satu baris.
  // icon: nama ikon di app.js (download, box, store, tool, swap, link, briefcase, tag). Kosong = "tag".
  TYPES: {
    own:       { label: "Produk Digital", icon: "download",  actionLabel: "Beli & unduh",       external: false },
    physical:  { label: "Produk Fisik",   icon: "box",       actionLabel: "Pesan & kirim",      external: false },
    service:   { label: "Jasa",           icon: "tool",      actionLabel: "Tanya jasa ini",     external: false },
    convert:   { label: "Convert Mata Uang", icon: "swap",   actionLabel: "Ajukan penukaran",   external: false },
    affiliate: { label: "Affiliate",      icon: "link",      actionLabel: "Kunjungi situsnya",  external: true  },
    portfolio: { label: "Portofolio",     icon: "briefcase", actionLabel: "Baca studi kasus",   external: false },
  },

  // Label status tambahan. Diskon & Terlaris TIDAK di sini: keduanya otomatis dari
  // priceWas (harga sebelum diskon) dan bestseller: true pada item. Lihat DESIGN.md, Aturan konten.
  STATUS: {
    new:     { label: "Baru" },
    soldout: { label: "Habis", disabled: true },
  },

  MODULES: [
    { id: "toko",        name: "Toko Digital", type: "own",       live: false, url: "https://toko.pusatku.com",        cta: "Buka toko",            desc: "Produk digital buatan saya. File dikirim otomatis setelah pembayaran." },
    { id: "fisik",       name: "Produk Fisik", type: "physical",  live: false, url: "https://fisik.pusatku.com",       cta: "Lihat produk fisik",   desc: "Barang yang dikirim ke alamat Anda." },
    { id: "jasa",        name: "Jasa",         type: "service",   live: false, url: "https://jasa.pusatku.com",        cta: "Lihat daftar jasa",    desc: "Pekerjaan yang bisa saya kerjakan untuk Anda. Mulai dengan konsultasi." },
    { id: "convert",     name: "Convert",      type: "convert",   live: false, url: "https://convert.pusatku.com",     cta: "Lihat layanan convert", desc: "Tukar mata uang. [ISI: mata uang yang dilayani, misalnya USD, SGD, dan MYR ke Rupiah]" },
    { id: "rekomendasi", name: "Rekomendasi",  type: "affiliate", live: false, url: "https://rekomendasi.pusatku.com", cta: "Lihat rekomendasi",    desc: "Alat dan layanan yang saya pakai sendiri." },
    { id: "karya",       name: "Portofolio",   type: "portfolio", live: false, url: "https://karya.pusatku.com",       cta: "Lihat portofolio",     desc: "Hasil kerja sebelumnya." },
  ],

  // CONTOH. Ganti dengan item asli.
  // priceWas: harga sebelum diskon (harus lebih besar dari price) → item masuk seksi "Sedang diskon".
  // bestseller: true → item masuk seksi "Terlaris". Isi hanya berdasarkan data penjualan nyata.
  // image: alamat foto (mis. "img/notion.jpg"), rasio 4:3. imageAlt: deskripsi foto untuk pembaca layar.
  // description: teks lengkap di jendela detail. Pisahkan paragraf dengan baris kosong (\n\n).
  //   Kosong = memakai summary.
  // status: "soldout" → tidak tampil saat menjelajah, hanya muncul (abu) bila dicari.
  ITEMS: [
    { id: "notion-keuangan", image: "img/contoh/notion-keuangan.svg",type: "own", title: "Template Notion keuangan pribadi", summary: "Dashboard untuk mencatat pemasukan, pengeluaran, dan target tabungan.", price: 49000, priceWas: 69000, tags: ["notion", "template", "keuangan"], url: "https://toko.pusatku.com/notion-keuangan",
      description: "[Contoh deskripsi lengkap] Dashboard Notion untuk mencatat pemasukan, pengeluaran, dan target tabungan bulanan.\n\n[Isi: apa saja yang didapat, cara memakai, dan syarat seperti akun Notion gratis.]" },
    { id: "ebook-canva", image: "img/contoh/ebook-canva.svg",type: "own", title: "E-book desain konten dengan Canva", summary: "Panduan membuat konten feed yang konsisten, lengkap dengan file contoh.", price: 39000, tags: ["ebook", "canva", "desain"], url: "https://toko.pusatku.com/ebook-canva", bestseller: true },
    { id: "preset-lightroom", image: "img/contoh/preset-lightroom.svg",type: "own", title: "Preset Lightroom warm film", summary: "Preset untuk foto produk dan lifestyle, versi desktop dan mobile.", price: 29000, priceWas: 39000, tags: ["preset", "foto"], url: "https://toko.pusatku.com/preset-warm" },
    { id: "sheet-stok", image: "img/contoh/sheet-stok.svg",type: "own", title: "Spreadsheet stok gudang sederhana", summary: "Catat stok masuk dan keluar, dengan peringatan saat stok menipis.", price: 35000, tags: ["spreadsheet", "umkm"], url: "https://toko.pusatku.com/sheet-stok", bestseller: true },
    // Contoh item habis: tidak tampil saat menjelajah, hanya muncul (abu) bila dicari "font"
    { id: "font-pack", image: "img/contoh/font-pack.svg", type: "own", title: "Bundle font display", summary: "Font dengan lisensi komersial untuk logo dan kemasan.", price: 99000, status: "soldout", tags: ["font", "desain"], url: "https://toko.pusatku.com/font-display" },
    { id: "jasa-landing", image: "img/contoh/jasa-landing.svg",type: "service", title: "Pembuatan landing page", summary: "Satu halaman jualan yang rapi dibuka di HP.", priceFrom: 1500000, tags: ["website", "landing page"], url: "https://jasa.pusatku.com/landing-page", bestseller: true },
    { id: "jasa-logo", image: "img/contoh/jasa-logo.svg",type: "service", title: "Desain logo dan identitas", summary: "Logo, palet warna, dan panduan singkat pemakaian merek.", priceFrom: 800000, tags: ["logo", "branding", "desain"], url: "https://jasa.pusatku.com/logo" },
    { id: "jasa-konsul", image: "img/contoh/jasa-konsul.svg",type: "service", title: "Konsultasi jualan digital 60 menit", summary: "Membahas produk, harga, dan saluran jualan Anda lewat video call.", priceFrom: 250000, tags: ["konsultasi"], url: "https://jasa.pusatku.com/konsultasi" },
    { id: "fisik-1", image: "img/contoh/fisik-1.svg",type: "physical", title: "[Contoh produk fisik]", summary: "[Ringkasan produk, ukuran atau varian, dan wilayah pengiriman]", tags: ["fisik"], url: "" },
    { id: "convert-1", image: "img/contoh/convert-1.svg",type: "convert", title: "[Contoh: convert USD ke Rupiah]", summary: "[Mata uang yang dilayani, minimal nominal, dan lama proses]", tags: ["convert", "mata uang", "valas", "kurs", "tukar", "dolar", "usd", "rupiah"], url: "",
      description: "[Isi: mata uang yang dilayani, cara kurs ditentukan, biaya, minimal dan maksimal nominal, lama proses, dan cara pembayaran.]\n\n[Tampilkan kurs dan total yang diterima sebelum pelanggan setuju, dan sebutkan izin usaha bila ada.]" },
    // TODO: isi url affiliate asli. Selama kosong, tombolnya tampil "Segera hadir".
    { id: "aff-hosting", image: "img/contoh/aff-hosting.svg",type: "affiliate", title: "Hosting yang saya pakai", summary: "Hosting untuk situs-situs pusatku.", tags: ["hosting", "website"], url: "" },
    { id: "aff-mic", image: "img/contoh/aff-mic.svg",type: "affiliate", title: "Mic USB untuk rekam kelas", summary: "Mic yang saya pakai untuk merekam video kursus.", tags: ["gear", "audio"], url: "" },
    { id: "aff-email", image: "img/contoh/aff-email.svg",type: "affiliate", title: "Layanan email marketing", summary: "Untuk mengirim newsletter dan email otomatis.", tags: ["email", "tools"], url: "" },
    { id: "pf-kopi", image: "img/contoh/pf-kopi.svg",type: "portfolio", title: "Rebranding [nama klien]", summary: "Logo baru, menu, dan kemasan untuk kedai kopi.", tags: ["branding", "f&b"], url: "https://karya.pusatku.com/kopi" },
    { id: "pf-toko", image: "img/contoh/pf-toko.svg",type: "portfolio", title: "Website toko online [nama klien]", summary: "Katalog produk dengan checkout lewat WhatsApp.", tags: ["website", "e-commerce"], url: "https://karya.pusatku.com/toko-online" },
  ],
};
