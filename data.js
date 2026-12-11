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
    name: "pusatku.com",
    draft: true, // banner draf tampil selama true
    owner: "pusatku.com", // tampil di footer: "Dikelola oleh …"
    intro: "[Satu kalimat tentang siapa Anda dan apa yang Anda kerjakan]",
    // Blok rebranding di bawah kotak cari. Kata "pusatku.com" di judul otomatis bergaya logo.
    // Kosongkan title untuk menyembunyikan blok ini.
    // Ingin menyebut nama lama? Tambahkan di note, misalnya: "Sebelumnya dikenal sebagai Toko ABC."
    // points: hal yang memang benar di situs ini. Jangan isi klaim yang tidak bisa dibuktikan.
    // {owner} diganti otomatis dengan site.owner.
    rebrand: {
      title: "Kenalkan, pusatku.com",
      lead: "Belanja produk digital, pasang iklan, dan bertransaksi aman, dari satu tempat.",
      text: "Produk digital, aplikasi, jasa, convert mata uang, dan rekomendasi affiliate dari pusatku.com, produk dari toko-toko mitra, serta iklan mobil, motor, tanah, kos, dan kontrakan dari pengguna. Untuk transaksi antarpengguna, ada Rekening Bersama.",
      points: [
        { icon: "eye", text: "Harga dan keterangan lengkap terlihat sebelum Anda membayar" },
        { icon: "store", text: "Setiap produk menunjukkan penjualnya: pusatku.com atau toko mitra" },
        { icon: "link", text: "Tautan affiliate selalu diberi label dan keterangan komisi" },
        { icon: "shield", text: "Rekening Bersama: dana ditahan pusatku.com sampai barang atau pesanan Anda terima" },
      ],
    },
    // Escrow (rekening bersama) untuk produk toko mitra, seperti di marketplace.
    // Tampil sebagai kotak "Pembayaran aman" di jendela detail produk mitra (bukan affiliate).
    // Pastikan alur ini benar-benar berjalan (lewat payment gateway berizin) sebelum situs dibuka.
    // Rekening Bersama sebagai layanan pihak ketiga (menu ≡ → Rekening Bersama, ?hal=rekber):
    // dua pengguna yang bertransaksi (akun game, barang, kendaraan, dll.) memakai pusatku.com sebagai penahan dana.
    // Iklan Marketplace dikenakan biaya per hari selama tayang. feePerDay: angka rupiah, atau null selama belum ditentukan.
    marketplace: {
      feePerDay: null,
      durations: [3, 7, 14, 30],
    },
    rekber: {
      fee: "[ISI: biaya layanan, mis. persentase dengan batas minimal]",
      // Kendaraan dan properti tidak dilayani: transaksinya wajib bertemu langsung dengan penjual.
      kinds: ["Akun game", "Akun atau produk digital lain", "Fashion (baju, sepatu, tas)", "Elektronik & gadget", "Barang lain", "Jasa", "Lainnya"],
      forbidden: "Kendaraan dan properti (wajib bertemu langsung dengan penjual). [ISI: daftar lain, mis. akun hasil curian, barang ilegal, dan akun yang melanggar aturan platformnya]",
      license: "[ISI: dasar izin layanan penahanan dana / kerja sama dengan penyedia pembayaran berizin]",
    },
    escrow: {
      title: "Pembayaran aman lewat pusatku.com",
      steps: [
        "Anda membayar ke pusatku.com, bukan langsung ke toko.",
        "Dana ditahan pusatku.com sampai toko menyerahkan file atau akses pesanan Anda.",
        "Setelah Anda memeriksa file dan menekan Pesanan diterima, dana diteruskan ke toko.",
      ],
      note: "File tidak sesuai keterangan atau tidak bisa dibuka? Ajukan komplain sebelum konfirmasi, dan dana tetap ditahan sampai masalahnya selesai. [ISI: batas waktu komplain dan konfirmasi otomatis]",
    },
    // Pendaftaran mitra (mode kedua di jendela Masuk). Isi points hanya dengan hal yang benar-benar berlaku.
    partnerSignup: {
      title: "Buka toko di pusatku.com",
      sub: "Untuk Anda yang punya produk dan ingin berjualan bersama pusatku.com.",
      points: [
        "Toko Anda punya halaman sendiri, dan produk digitalnya tampil di katalog Produk Mitra.",
        "Pembayaran memakai rekening bersama: dana pembeli ditahan pusatku.com dan diteruskan ke toko Anda setelah pembeli mengonfirmasi pesanan diterima. [ISI: batas konfirmasi otomatis dan jadwal pencairan]",
        "Anda yang menyerahkan file atau akses pesanan dan menjawab pertanyaan pembeli.",
        "[ISI: besar komisi pusatku.com per penjualan]",
        "[ISI: apakah pendaftaran toko ditinjau dulu sebelum tampil]",
        "Convert mata uang dan tautan affiliate hanya disediakan oleh pusatku.com, tidak oleh toko mitra.",
      ],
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
    contactLabel: "Hubungi saya",    // Opsional: URL file JSON berisi { TYPES, STATUS, MODULES, ITEMS }. Kosong = pakai data di file ini.
    dataUrl: "",
  },

  // key dipakai di ITEMS.type dan di URL (?tipe=key)
  // Jenis dibedakan lewat teks label, bukan warna (lihat DESIGN.md). Tipe baru cukup satu baris.
  // icon: nama ikon di app.js (download, box, store, tool, swap, link, briefcase, tag). Kosong = "tag".
  TYPES: {
    // subs: subkategori di menu ≡ (panel kedua, seperti menu kategori marketplace). Item memilih salah satu lewat sub: "id".
    // Subkategori tanpa item tidak ditampilkan. CONTOH: sesuaikan dengan produk asli.
    own:       { label: "Produk Digital", icon: "download",  actionLabel: "Beli & unduh",       external: false,
                 subs: [{ id: "template", label: "Template & spreadsheet" }, { id: "ebook", label: "E-book & panduan" }, { id: "aset", label: "Preset, font & aset desain" }] },
    // Produk Mitra (multi-toko): produk dari toko mitra di pusatku.com. Pembeli membayar lewat pusatku.com.
    // Per item isi store (id toko di STORES). Toko mitra tidak bisa memasang tautan affiliate.
    partner:   { label: "Produk Mitra",   icon: "store",     actionLabel: "Beli di toko mitra", external: false,
                 subs: [{ id: "template", label: "Template & aset desain" }, { id: "ebook", label: "E-book & kelas online" }] },
    // Affiliate: rekomendasi pusatku.com yang dibeli di situs lain (tab baru). Khusus owner (ownerOnly).
    // Per item isi owner (nama penyedia/toko tujuan) dan url (tautan affiliate Anda).
    affiliate: { label: "Affiliate",      icon: "link",      actionLabel: "Kunjungi situsnya",  external: true, ownerOnly: true,
                 subs: [{ id: "kreator", label: "Produk kreator" }, { id: "software", label: "Software & layanan online" }, { id: "alat", label: "Alat & perlengkapan" }] },
    service:   { label: "Jasa",           icon: "tool",      actionLabel: "Tanya jasa ini",     external: false,
                 subs: [{ id: "website", label: "Website" }, { id: "desain", label: "Desain & branding" }, { id: "konsultasi", label: "Konsultasi" }] },
    // Aplikasi: tidak memakai url tunggal, tapi daftar platforms (lihat contoh di ITEMS)
    app:       { label: "Aplikasi",       icon: "phone",     actionLabel: "Unduh",              external: true  },
    // ownerOnly: hanya boleh dijual/dilayani pusatku.com. Item jenis ini dari toko mitra (punya store) diabaikan.
    // ownerNote: catatan yang tampil di detail untuk kategori khusus owner.
    convert:   { label: "Convert Mata Uang", icon: "swap",   actionLabel: "Ajukan penukaran",   external: false, ownerOnly: true,
                 ownerNote: "Layanan ini hanya dilayani langsung oleh pusatku.com, tidak oleh toko mitra." },
    // splitBySeller: di menu ≡, kategori ini punya subkategori "… pusatku.com" dan "… mitra".
    // Item mitra cukup diberi store: "id-toko".
    portfolio: { label: "Portofolio",     icon: "briefcase", actionLabel: "Baca studi kasus",   external: false, splitBySeller: true },
    // Marketplace: iklan baris dari pengguna. Tidak dibeli lewat keranjang: pembeli chat dengan pengiklan.
    // meetOnly: kendaraan dan properti WAJIB bertemu langsung dengan penjual, tidak lewat Rekening Bersama.
    // Subkategori lain (fashion, elektronik, dll.) boleh dibayar lewat Rekening Bersama.
    // Per item isi owner (nama pengiklan), location, attrs [[label, nilai]], priceUnit (mis. "/bulan"), negotiable.
    classified: { label: "Marketplace",   icon: "megaphone", actionLabel: "Chat pengiklan",     external: false, classified: true,
                 subs: [{ id: "mobil", label: "Mobil", meetOnly: true }, { id: "motor", label: "Motor", meetOnly: true },
                        { id: "tanah", label: "Tanah", meetOnly: true }, { id: "rumah", label: "Rumah", meetOnly: true },
                        { id: "kos", label: "Kos", meetOnly: true }, { id: "kontrakan", label: "Kontrakan", meetOnly: true },
                        { id: "fashion", label: "Fashion (baju, sepatu, tas)" }, { id: "elektronik", label: "Elektronik & gadget" },
                        { id: "lainnya", label: "Lainnya" }] },
  },

  // Label status tambahan. Diskon & Terlaris TIDAK di sini: keduanya otomatis dari
  // priceWas (harga sebelum diskon) dan bestseller: true pada item. Lihat DESIGN.md, Aturan konten.
  STATUS: {
    new:     { label: "Baru" },
    soldout: { label: "Habis", disabled: true },
  },

  MODULES: [
    { id: "toko",        name: "Toko Digital", type: "own",       live: false, url: "https://toko.pusatku.com",        cta: "Buka toko",            desc: "Produk digital buatan saya. File dikirim otomatis setelah pembayaran." },
    { id: "jasa",        name: "Jasa",         type: "service",   live: false, url: "https://jasa.pusatku.com",        cta: "Lihat daftar jasa",    desc: "Pekerjaan yang bisa saya kerjakan untuk Anda. Mulai dengan konsultasi." },
    { id: "convert",     name: "Convert",      type: "convert",   live: false, url: "https://convert.pusatku.com",     cta: "Lihat layanan convert", desc: "Tukar mata uang. [ISI: mata uang yang dilayani, misalnya USD, SGD, dan MYR ke Rupiah]" },
    { id: "karya",       name: "Portofolio",   type: "portfolio", live: false, url: "https://karya.pusatku.com",       cta: "Lihat portofolio",     desc: "Hasil kerja sebelumnya." },
    // Checkout produk mitra (multi-toko). live: true setelah sistem pesanan & pembayaran mitra siap.
    { id: "mitra",       name: "Toko Mitra",   type: "partner",   live: false, url: "https://mitra.pusatku.com",       cta: "Lihat toko mitra",     desc: "Toko-toko mitra di pusatku.com." },
  ],

  // Toko mitra (multi-toko). Item mitra menunjuk ke sini lewat store: "id".
  // CONTOH. Ganti dengan toko mitra asli.
  STORES: [
    { id: "toko-a", name: "[Nama toko mitra A]", desc: "[Satu kalimat tentang toko ini dan apa yang dijual]", city: "[Kota]" },
    { id: "toko-b", name: "[Nama toko mitra B]", desc: "[Satu kalimat tentang toko ini dan apa yang dijual]", city: "[Kota]" },
  ],

  // CONTOH. Ganti dengan item asli.
  // priceWas: harga sebelum diskon (harus lebih besar dari price) → item masuk seksi "Sedang diskon".
  // bestseller: true → item masuk seksi "Terlaris". Isi hanya berdasarkan data penjualan nyata.
  // image: alamat foto (mis. "img/notion.jpg"), rasio 4:3. imageAlt: deskripsi foto untuk pembaca layar.
  // description: teks lengkap di jendela detail. Pisahkan paragraf dengan baris kosong (\n\n).
  //   Kosong = memakai summary.
  // status: "soldout" → tidak tampil saat menjelajah, hanya muncul (abu) bila dicari.
  ITEMS: [
    { id: "notion-keuangan", sub: "template", image: "img/contoh/notion-keuangan.svg",type: "own", title: "Template Notion keuangan pribadi", summary: "Dashboard untuk mencatat pemasukan, pengeluaran, dan target tabungan.", price: 49000, priceWas: 69000, tags: ["notion", "template", "keuangan"], url: "https://toko.pusatku.com/notion-keuangan",
      description: "[Contoh deskripsi lengkap] Dashboard Notion untuk mencatat pemasukan, pengeluaran, dan target tabungan bulanan.\n\n[Isi: apa saja yang didapat, cara memakai, dan syarat seperti akun Notion gratis.]" },
    { id: "ebook-canva", sub: "ebook", image: "img/contoh/ebook-canva.svg",type: "own", title: "E-book desain konten dengan Canva", summary: "Panduan membuat konten feed yang konsisten, lengkap dengan file contoh.", price: 39000, tags: ["ebook", "canva", "desain"], url: "https://toko.pusatku.com/ebook-canva", bestseller: true },
    { id: "preset-lightroom", sub: "aset", image: "img/contoh/preset-lightroom.svg",type: "own", title: "Preset Lightroom warm film", summary: "Preset untuk foto produk dan lifestyle, versi desktop dan mobile.", price: 29000, priceWas: 39000, tags: ["preset", "foto"], url: "https://toko.pusatku.com/preset-warm" },
    { id: "sheet-stok", sub: "template", image: "img/contoh/sheet-stok.svg",type: "own", title: "Spreadsheet stok gudang sederhana", summary: "Catat stok masuk dan keluar, dengan peringatan saat stok menipis.", price: 35000, tags: ["spreadsheet", "umkm"], url: "https://toko.pusatku.com/sheet-stok", bestseller: true },
    // Contoh item habis: tidak tampil saat menjelajah, hanya muncul (abu) bila dicari "font"
    { id: "font-pack", sub: "aset", image: "img/contoh/font-pack.svg", type: "own", title: "Bundle font display", summary: "Font dengan lisensi komersial untuk logo dan kemasan.", price: 99000, status: "soldout", tags: ["font", "desain"], url: "https://toko.pusatku.com/font-display" },
    { id: "jasa-landing", sub: "website", image: "img/contoh/jasa-landing.svg",type: "service", title: "Pembuatan landing page", summary: "Satu halaman jualan yang rapi dibuka di HP.", priceFrom: 1500000, tags: ["website", "landing page"], url: "https://jasa.pusatku.com/landing-page", bestseller: true },
    { id: "jasa-logo", sub: "desain", image: "img/contoh/jasa-logo.svg",type: "service", title: "Desain logo dan identitas", summary: "Logo, palet warna, dan panduan singkat pemakaian merek.", priceFrom: 800000, tags: ["logo", "branding", "desain"], url: "https://jasa.pusatku.com/logo" },
    { id: "jasa-konsul", sub: "konsultasi", image: "img/contoh/jasa-konsul.svg",type: "service", title: "Konsultasi jualan digital 60 menit", summary: "Membahas produk, harga, dan saluran jualan Anda lewat video call.", priceFrom: 250000, tags: ["konsultasi"], url: "https://jasa.pusatku.com/konsultasi" },
    { id: "convert-1", image: "img/contoh/convert-1.svg",type: "convert", title: "[Contoh: convert USD ke Rupiah]", summary: "[Mata uang yang dilayani, minimal nominal, dan lama proses]", tags: ["convert", "mata uang", "valas", "kurs", "tukar", "dolar", "usd", "rupiah"], url: "",
      description: "[Isi: mata uang yang dilayani, cara kurs ditentukan, biaya, minimal dan maksimal nominal, lama proses, dan cara pembayaran.]\n\n[Tampilkan kurs dan total yang diterima sebelum pelanggan setuju, dan sebutkan izin usaha bila ada.]" },
    // Produk mitra (multi-toko): store menunjuk ke STORES. Dibeli lewat pusatku.com.
    { id: "mitra-1", sub: "template", image: "img/contoh/mitra-1.svg", type: "partner", store: "toko-a", title: "[Contoh produk mitra A]", summary: "[Satu kalimat tentang produk ini]", price: 75000, tags: ["mitra", "toko"], url: "https://mitra.pusatku.com/toko-a/contoh-1",
      description: "[Isi: apa produknya dan apa yang didapat pembeli.]\n\n[Isi: siapa yang mengirim pesanan dan berapa lama.]" },
    { id: "mitra-2", sub: "ebook", image: "img/contoh/mitra-1.svg", type: "partner", store: "toko-a", title: "[Contoh produk mitra A, kedua]", summary: "[Satu kalimat tentang produk ini]", price: 120000, priceWas: 150000, tags: ["mitra", "toko"], url: "https://mitra.pusatku.com/toko-a/contoh-2" },
    { id: "mitra-3", sub: "template", image: "img/contoh/mitra-1.svg", type: "partner", store: "toko-b", title: "[Contoh produk mitra B]", summary: "[Satu kalimat tentang produk ini]", price: 45000, tags: ["mitra", "toko"], url: "https://mitra.pusatku.com/toko-b/contoh-1" },
    // Aplikasi: platforms berisi { os, url }. os: android, ios, macos, windows, linux, web.
    // url kosong = tombol platform itu tampil "Segera hadir". Hapus platform yang tidak ada.
    // Satu aplikasi bisa punya versi HP dan komputer sekaligus: cukup satu item dengan semua platformnya.
    { id: "app-1", image: "img/contoh/app-1.svg", type: "app", title: "[Contoh aplikasi]", summary: "[Satu kalimat tentang fungsi aplikasi ini]", price: null, tags: ["aplikasi", "app", "android", "iphone", "desktop", "mac", "windows", "linux"],
      platforms: [{ os: "android", url: "" }, { os: "ios", url: "" }, { os: "macos", url: "" }, { os: "windows", url: "" }, { os: "linux", url: "" }, { os: "web", url: "" }],
      description: "[Isi: fungsi utama aplikasi, untuk siapa, fitur penting, dan apakah gratis atau berbayar.]\n\n[Isi: perangkat yang didukung dan versi minimum bila perlu.]" },
    // Affiliate (khusus owner): pembeli dibawa ke situs lain (tab baru), detail menampilkan catatan komisi.
    // owner = nama kreator/penyedia. platform (opsional) = tempat membeli, mis. "Lynk.id".
    // Contoh kerja sama dengan kreator (misalnya kreator di Lynk.id):
    { id: "aff-kreator", sub: "kreator", image: "img/contoh/aff-kreator.svg", type: "affiliate", owner: "[Nama kreator]", platform: "[Lynk.id / platform lain]", title: "[Contoh produk kreator]", summary: "[Satu kalimat tentang produk kreator ini dan kenapa pusatku.com merekomendasikannya]", price: null, tags: ["kreator", "lynk", "affiliate"], url: "" },
    // TODO: isi url affiliate asli. Selama kosong, tombolnya tampil "Segera hadir".
    { id: "aff-hosting", sub: "software", image: "img/contoh/aff-hosting.svg", type: "affiliate", owner: "[Nama penyedia]", title: "Hosting yang saya pakai", summary: "Hosting untuk situs-situs pusatku.com.", tags: ["hosting", "website", "affiliate"], url: "" },
    { id: "aff-mic", sub: "alat", image: "img/contoh/aff-mic.svg", type: "affiliate", owner: "[Nama toko]", title: "Mic USB untuk rekam kelas", summary: "Mic yang saya pakai untuk merekam video kursus.", tags: ["gear", "audio", "affiliate"], url: "" },
    { id: "aff-email", sub: "software", image: "img/contoh/aff-email.svg", type: "affiliate", owner: "[Nama penyedia]", title: "Layanan email marketing", summary: "Untuk mengirim newsletter dan email otomatis.", tags: ["email", "tools", "affiliate"], url: "" },
    { id: "pf-kopi", image: "img/contoh/pf-kopi.svg",type: "portfolio", title: "Rebranding [nama klien]", summary: "Logo baru, menu, dan kemasan untuk kedai kopi.", tags: ["branding", "f&b"], url: "https://karya.pusatku.com/kopi" },
    { id: "pf-toko", image: "img/contoh/pf-toko.svg",type: "portfolio", title: "Website toko online [nama klien]", summary: "Katalog produk dengan checkout lewat WhatsApp.", tags: ["website", "e-commerce"], url: "https://karya.pusatku.com/toko-online" },
    // Portofolio mitra: sama seperti portofolio biasa, ditambah store (toko pemilik karya)
    { id: "pf-mitra-a", image: "img/contoh/pf-kopi.svg", type: "portfolio", store: "toko-a", title: "[Contoh karya toko mitra A]", summary: "[Satu kalimat tentang karya ini]", tags: ["portofolio", "mitra"], url: "https://mitra.pusatku.com/toko-a/karya-1" },
    { id: "pf-mitra-b", image: "img/contoh/pf-toko.svg", type: "portfolio", store: "toko-b", title: "[Contoh karya toko mitra B]", summary: "[Satu kalimat tentang karya ini]", tags: ["portofolio", "mitra"], url: "https://mitra.pusatku.com/toko-b/karya-1" },
    // Marketplace (iklan baris) CONTOH. Iklan asli dipasang pengguna lewat "Pasang iklan" dan ditinjau owner.
    { id: "iklan-mobil", sub: "mobil", type: "classified", image: "img/contoh/iklan-mobil.svg", owner: "[Nama pengiklan]", location: "[Kota, kecamatan]",
      title: "[Contoh: merek, tipe, dan tahun mobil]", summary: "[Kondisi singkat, mis. pajak hidup, servis rutin]", price: 150000000, negotiable: true,
      attrs: [["Tahun", "[Tahun]"], ["Kilometer", "[Jarak tempuh]"], ["Transmisi", "[Manual / Otomatis]"], ["Bahan bakar", "[Bensin / Solar]"]],
      description: "[Ceritakan kondisi mobil, kelengkapan surat, riwayat servis, dan alasan dijual.]", tags: ["mobil", "bekas"] },
    { id: "iklan-motor", sub: "motor", type: "classified", image: "img/contoh/iklan-motor.svg", owner: "[Nama pengiklan]", location: "[Kota, kecamatan]",
      title: "[Contoh: merek, tipe, dan tahun motor]", summary: "[Kondisi singkat, mis. surat lengkap]", price: 12000000, negotiable: true,
      attrs: [["Tahun", "[Tahun]"], ["Kilometer", "[Jarak tempuh]"], ["Surat", "[BPKB & STNK]"]],
      description: "[Ceritakan kondisi motor dan kelengkapan suratnya.]", tags: ["motor", "bekas"] },
    { id: "iklan-tanah", sub: "tanah", type: "classified", image: "img/contoh/iklan-tanah.svg", owner: "[Nama pengiklan]", location: "[Kota, kecamatan]",
      title: "[Contoh: tanah kavling, luas, dan lokasi]", summary: "[Akses jalan, lingkungan, dan sertifikat]", price: 350000000, negotiable: true,
      attrs: [["Luas tanah", "[m²]"], ["Sertifikat", "[SHM / HGB / lainnya]"], ["Lebar jalan", "[meter]"]],
      description: "[Ceritakan lokasi, akses, dan status kepemilikan tanah.]", tags: ["tanah", "kavling"] },
    { id: "iklan-kos", sub: "kos", type: "classified", image: "img/contoh/iklan-kos.svg", owner: "[Nama pemilik kos]", location: "[Kota, dekat kampus/kantor]",
      title: "[Contoh: kos putra/putri dekat lokasi]", summary: "[Fasilitas kamar dan aturan singkat]", price: 900000, priceUnit: "/bulan",
      attrs: [["Tipe", "[Putra / Putri / Campur]"], ["Fasilitas", "[Kasur, lemari, kamar mandi dalam]"], ["Listrik", "[Termasuk / Tidak]"]],
      description: "[Ceritakan fasilitas, aturan kos, dan cara survei lokasi.]", tags: ["kos", "sewa"] },
    { id: "iklan-sepatu", sub: "fashion", type: "classified", image: "img/contoh/iklan-sepatu.svg", owner: "[Nama pengiklan]", location: "[Kota, kecamatan]",
      title: "[Contoh: merek dan ukuran sepatu]", summary: "[Kondisi, mis. baru atau bekas pakai 2 kali]", price: 350000, negotiable: true,
      attrs: [["Ukuran", "[mis. 42]"], ["Kondisi", "[Baru / Bekas]"], ["Kelengkapan", "[Dus, nota]"]],
      description: "[Ceritakan kondisi, ukuran, dan kelengkapan. Bisa dibayar lewat Rekening Bersama dan dikirim, atau bertemu langsung.]", tags: ["sepatu", "fashion"] },
    { id: "iklan-kontrakan", sub: "kontrakan", type: "classified", image: "img/contoh/iklan-kos.svg", owner: "[Nama pemilik]", location: "[Kota, kecamatan]",
      title: "[Contoh: rumah kontrakan, jumlah kamar]", summary: "[Luas, jumlah kamar, dan lingkungan]", price: 15000000, priceUnit: "/tahun",
      attrs: [["Kamar tidur", "[Jumlah]"], ["Kamar mandi", "[Jumlah]"], ["Minimal sewa", "[mis. 1 tahun]"]],
      description: "[Ceritakan kondisi rumah, lingkungan, dan syarat sewa.]", tags: ["kontrakan", "sewa", "rumah"] },
  ],
};
