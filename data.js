/*
 * Semua konten hub ada di file ini.
 * - Tipe baru   → tambah entri di TYPES
 * - Subdomain   → tambah entri di MODULES, set live: true setelah subdomain aktif
 * - Item baru   → tambah objek di ITEMS
 *
 * Teks dalam [kurung siku] dan semua ITEMS di bawah adalah CONTOH.
 * Ganti dengan data asli, lalu set site.draft ke false.
 */

// Pasangan affiliate untuk Produk Digital (akun & langganan): kata kunci yang dicari di produk Affiliate
// (judul, tag, subkategori, ringkasan). Detail produk menampilkan "Cocok dipakai bersama" bila ada yang cocok.
// Layanan tanpa kata kunci (streaming, musik, VPN) tidak menampilkan bagian itu.
const PUSATKU_PAIRS = {
  "Canva Premium": ["canva", "template", "desain", "konten", "instagram", "feed"],
  "CapCut Pro": ["capcut", "edit video", "video", "konten", "reels", "tiktok"],
  "Alight Motion": ["alight motion", "animasi", "edit video", "motion"],
  "Lightroom Premium": ["lightroom", "preset", "luts", "foto"],
  "VSCO Premium": ["vsco", "preset", "luts", "foto"],
  "Picsart Gold": ["picsart", "edit foto", "desain"], "Picsart Pro (7 hari)": ["picsart", "edit foto", "desain"],
  "Meitu VIP": ["edit foto", "foto"], "Facetune VIP": ["edit foto", "foto"], "Prequel Gold": ["edit foto", "preset", "foto"],
  "Remini Pro": ["edit foto", "foto"], "Wink": ["edit video", "video"],
  "ibis Paint X": ["menggambar", "gambar", "ilustrasi", "brush", "procreate"],
  "ChatGPT": ["prompt", "chatgpt", "ai"], "Claude Pro": ["prompt", "claude", "ai"], "Gemini": ["prompt", "gemini", "ai"],
  "Perplexity Pro": ["riset", "prompt", "ai"], "Gamma Pro": ["presentasi", "ppt", "slide", "ai"],
  "Grammarly Premium": ["menulis", "skripsi", "essay", "bahasa inggris"], "QuillBot Premium": ["skripsi", "parafrase", "menulis", "essay"],
  "DeepL Pro": ["terjemah", "bahasa inggris", "bahasa"],
  "Microsoft 365": ["excel", "spreadsheet", "word", "powerpoint", "ppt"], "Google One": ["spreadsheet", "google sheet"],
  "Notion Plus": ["notion", "planner", "tracker"], "Zoom Meeting Pro": ["webinar", "mengajar", "kelas online"],
  "Duolingo": ["bahasa", "english", "inggris", "jepang", "korea"], "ELSA Speak": ["english", "inggris", "speaking", "bahasa"],
  "Cake Plus": ["english", "inggris", "korea", "bahasa"], "Busuu Premium": ["bahasa", "english", "inggris"],
  "Coursera Plus": ["kelas online", "course", "belajar"], "Udemy Personal Plan": ["kelas online", "course", "belajar"],
  "Skillshare": ["kelas online", "course", "desain"],
  "Medium Membership": ["menulis", "blog"], "Scribd Premium": ["ebook", "buku"], "Wattpad Premium": ["menulis", "novel", "cerita"],
  "JSTOR Access": ["skripsi", "riset", "jurnal"],
};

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
      lead: "Rekomendasi kelas dan produk digital pilihan, dari satu tempat.",
      text: "pusatku.com memilihkan kelas online, template, dan produk digital dari kreator di Lynk.id. Ada juga aplikasi, convert mata uang, iklan Marketplace dari pengguna, dan Rekening Bersama untuk transaksi di luar pusatku.com.",
      points: [
        { icon: "eye", text: "Harga dan keterangan lengkap terlihat sebelum Anda membayar" },
        { icon: "link", text: "Setiap rekomendasi menuju halaman produk aslinya di Lynk.id. Harga yang berlaku adalah harga di sana" },
        { icon: "link", text: "Tautan affiliate selalu diberi label dan keterangan komisi" },
        { icon: "shield", text: "Rekening Bersama otomatis untuk transaksi di luar pusatku.com: dana ditahan sampai barang Anda terima" },
      ],
    },
    // Produk affiliate dari Lynk.id. dataUrl dibuat oleh dev/lynk_sync.py (di server, memakai LYNK_API_KEY dari .env).
    // Bila file belum ada atau kosong, katalog memakai contoh Affiliate di ITEMS. Kunci API tidak pernah ditulis di sini.
    lynk: {
      dataUrl: "data/lynk-products.json",
    },
    // Kerjasama: kreator menambahkan email ini sebagai Private Affiliate di toko Lynk.id mereka
    // (Lynk.id → Private Affiliates → Add Private Affiliate), lalu mengirim URL uniknya lewat halaman Kerjasama.
    // Wajib: email ini diisi di kolom Email, dan Affiliate Fee minimal sesuai jenis produk.
    partnership: {
      affiliateEmail: "pusatkusolusiglobal@gmail.com",
      minFee: { digital: 30, physical: 1 }, // persen
    },
    // Produk digital milik sendiri (paket "750+ Produk Digital", lisensi jual kembali), dijual lewat pusatku.com.
    // Katalog dibuat dev/produk_saya.py (tanpa link akses: link dikirim ke pembeli setelah bayar).
    produkSaya: {
      dataUrl: "data/produk-saya.json",
      delivery: "Link akses dikirim setelah pembayaran berhasil, lewat chat admin pusatku.com (sampai pengiriman otomatis tersambung).",
    },
    // Topup & Pulsa lewat Digiflazz (api.digiflazz.com). Kunci API HANYA di server (.env), tidak pernah di situs.
    // Alur: pembeli bayar lewat payment gateway → server memproses topup ke Digiflazz → Sukses / Pending / Gagal (refund).
    topup: {
      provider: "Digiflazz",
      // Katalog produk (dibuat dev/topup_katalog.py dari katalog lengkap Digiflazz): satu kartu per brand per kategori.
      dataUrl: "data/topup-katalog.json",
      payment: "[ISI: payment gateway, mis. Midtrans / Xendit / Tripay / Duitku]",
      markup: "[ISI: keuntungan per produk, mis. Rp1.000 atau 2%]",
      refund: "[ISI: cara refund bila topup gagal, mis. dikembalikan ke metode bayar dalam 1x24 jam]",
    },
    // Rekening Bersama otomatis (menu ≡ → Rekening Bersama, ?hal=rekber): untuk dua orang yang sudah sepakat
    // bertransaksi DI LUAR pusatku.com (media sosial, forum, grup jual beli). Tidak dipakai untuk iklan Marketplace.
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
    // Affiliate (fokus utama): produk dari toko Lynk.id Anda (lihat site.lynk) plus tautan affiliate manual. Khusus owner.
    // Produknya ditambah owner di panel owner → Affiliate. Subkategori dibuat otomatis dari produk yang ada.
    affiliate: { label: "Affiliate",      icon: "link",      actionLabel: "Kunjungi situsnya",  external: true, ownerOnly: true,
                 // Label baku untuk jenis yang sering dipakai (dipindah dari Produk Digital); jenis lain tetap dibuat otomatis.
                 subs: [{ id: "template", label: "Template & spreadsheet" }, { id: "ebook", label: "E-book & panduan" }, { id: "aset", label: "Preset, font & aset desain" }] },
    // archived: true → kategori diarsipkan: tidak tampil di situs (menu, katalog, pencarian, seksi Diskon/Terlaris),
    // tapi data dan item-nya tetap disimpan. Hapus baris archived untuk menampilkannya lagi.
    // Produk Digital: akun & langganan aplikasi yang dijual sendiri oleh pusatku.com.
    own:       { label: "Produk Digital", icon: "download",  actionLabel: "Beli",               external: false,
                 subs: [{ id: "streaming", label: "Film & serial" }, { id: "musik", label: "Musik & audio" },
                        { id: "ai", label: "AI & produktivitas" }, { id: "desain", label: "Foto, video & desain" },
                        { id: "belajar", label: "Belajar & bacaan" }, { id: "keamanan", label: "VPN & keamanan" }] },
    service:   { label: "Jasa",           icon: "tool",      actionLabel: "Tanya jasa ini",     external: false, archived: true,
                 subs: [{ id: "website", label: "Website" }, { id: "desain", label: "Desain & branding" }, { id: "konsultasi", label: "Konsultasi" }] },
    // Topup, Pulsa & Game: dijual sendiri, diproses lewat Digiflazz (lihat site.topup). Detail item berisi formulir:
    // nomor/ID tujuan + pilihan nominal. Harga [ISI] sampai daftar harga Digiflazz tersambung.
    topup:     { label: "Topup, Pulsa & Game",  icon: "wallet",    actionLabel: "Beli",               external: false,
                 subs: [] }, // dibuat otomatis dari data/topup-katalog.json (dev/topup_katalog.py)
    // Aplikasi: tidak memakai url tunggal, tapi daftar platforms (lihat contoh di ITEMS)
    app:       { label: "Aplikasi",       icon: "phone",     actionLabel: "Unduh",              external: true  },
    // ownerOnly: hanya disediakan pusatku.com.
    // ownerNote: catatan yang tampil di detail untuk kategori khusus owner.
    convert:   { label: "Convert Mata Uang", icon: "swap",   actionLabel: "Ajukan penukaran",   external: false, ownerOnly: true,
                 ownerNote: "Layanan ini dilayani langsung oleh pusatku.com." },
    // Marketplace: iklan baris dari pengguna. pusatku.com hanya mempertemukan: pembeli chat dengan pengiklan,
    // lalu bertransaksi langsung saat bertemu. Uang tidak lewat pusatku.com (bukan lewat keranjang atau Rekening Bersama).
    // Per item isi owner (nama pengiklan), location, attrs [[label, nilai]], priceUnit (mis. "/bulan"), negotiable.
    classified: { label: "Marketplace",   icon: "megaphone", actionLabel: "Chat pengiklan",     external: false, classified: true,
                 subs: [{ id: "mobil", label: "Mobil" }, { id: "motor", label: "Motor" },
                        { id: "tanah", label: "Tanah" }, { id: "rumah", label: "Rumah" },
                        { id: "kos", label: "Kos" }, { id: "kontrakan", label: "Kontrakan" },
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
  ],


  // CONTOH. Ganti dengan item asli.
  // priceWas: harga sebelum diskon (harus lebih besar dari price) → item masuk seksi "Sedang diskon".
  // bestseller: true → item masuk seksi "Terlaris". Isi hanya berdasarkan data penjualan nyata.
  // image: alamat foto (mis. "img/notion.jpg"), rasio 4:3. imageAlt: deskripsi foto untuk pembaca layar.
  // description: teks lengkap di jendela detail. Pisahkan paragraf dengan baris kosong (\n\n).
  //   Kosong = memakai summary.
  // status: "soldout" → tidak tampil saat menjelajah, hanya muncul (abu) bila dicari.
  ITEMS: [
    // Contoh Affiliate (template, e-book, preset): disembunyikan otomatis begitu ada produk affiliate asli.
    { id: "notion-keuangan", sub: "template", image: "img/contoh/notion-keuangan.svg",type: "affiliate", title: "Template Notion keuangan pribadi", summary: "Dashboard untuk mencatat pemasukan, pengeluaran, dan target tabungan.", price: 49000, priceWas: 69000, tags: ["notion", "template", "keuangan"], url: "https://toko.pusatku.com/notion-keuangan",
      description: "[Contoh deskripsi lengkap] Dashboard Notion untuk mencatat pemasukan, pengeluaran, dan target tabungan bulanan.\n\n[Isi: apa saja yang didapat, cara memakai, dan syarat seperti akun Notion gratis.]" },
    { id: "ebook-canva", sub: "ebook", image: "img/contoh/ebook-canva.svg",type: "affiliate", title: "E-book desain konten dengan Canva", summary: "Panduan membuat konten feed yang konsisten, lengkap dengan file contoh.", price: 39000, tags: ["ebook", "canva", "desain"], url: "https://toko.pusatku.com/ebook-canva", bestseller: true },
    { id: "preset-lightroom", sub: "aset", image: "img/contoh/preset-lightroom.svg",type: "affiliate", title: "Preset Lightroom warm film", summary: "Preset untuk foto produk dan lifestyle, versi desktop dan mobile.", price: 29000, priceWas: 39000, tags: ["preset", "foto"], url: "https://toko.pusatku.com/preset-warm" },
    { id: "sheet-stok", sub: "template", image: "img/contoh/sheet-stok.svg",type: "affiliate", title: "Spreadsheet stok gudang sederhana", summary: "Catat stok masuk dan keluar, dengan peringatan saat stok menipis.", price: 35000, tags: ["spreadsheet", "umkm"], url: "https://toko.pusatku.com/sheet-stok", bestseller: true },
    // Contoh item habis: tidak tampil saat menjelajah, hanya muncul (abu) bila dicari "font"
    { id: "font-pack", sub: "aset", image: "img/contoh/font-pack.svg", type: "affiliate", title: "Bundle font display", summary: "Font dengan lisensi komersial untuk logo dan kemasan.", price: 99000, status: "soldout", tags: ["font", "desain"], url: "https://toko.pusatku.com/font-display" },
    { id: "jasa-landing", sub: "website", image: "img/contoh/jasa-landing.svg",type: "service", title: "Pembuatan landing page", summary: "Satu halaman jualan yang rapi dibuka di HP.", priceFrom: 1500000, tags: ["website", "landing page"], url: "https://jasa.pusatku.com/landing-page", bestseller: true },
    { id: "jasa-logo", sub: "desain", image: "img/contoh/jasa-logo.svg",type: "service", title: "Desain logo dan identitas", summary: "Logo, palet warna, dan panduan singkat pemakaian merek.", priceFrom: 800000, tags: ["logo", "branding", "desain"], url: "https://jasa.pusatku.com/logo" },
    { id: "jasa-konsul", sub: "konsultasi", image: "img/contoh/jasa-konsul.svg",type: "service", title: "Konsultasi jualan digital 60 menit", summary: "Membahas produk, harga, dan saluran jualan Anda lewat video call.", priceFrom: 250000, tags: ["konsultasi"], url: "https://jasa.pusatku.com/konsultasi" },
    { id: "convert-1", image: "img/contoh/convert-1.svg",type: "convert", title: "[Contoh: convert USD ke Rupiah]", summary: "[Mata uang yang dilayani, minimal nominal, dan lama proses]", tags: ["convert", "mata uang", "valas", "kurs", "tukar", "dolar", "usd", "rupiah"], url: "",
      description: "[Isi: mata uang yang dilayani, cara kurs ditentukan, biaya, minimal dan maksimal nominal, lama proses, dan cara pembayaran.]\n\n[Tampilkan kurs dan total yang diterima sebelum pelanggan setuju, dan sebutkan izin usaha bila ada.]" },
    // Aplikasi: platforms berisi { os, url }. os: android, ios, macos, windows, linux, web.
    // url kosong = tombol platform itu tampil "Segera hadir". Hapus platform yang tidak ada.
    // Satu aplikasi bisa punya versi HP dan komputer sekaligus: cukup satu item dengan semua platformnya.
    { id: "app-1", image: "img/contoh/app-1.svg", type: "app", title: "[Contoh aplikasi]", summary: "[Satu kalimat tentang fungsi aplikasi ini]", price: null, tags: ["aplikasi", "app", "android", "iphone", "desktop", "mac", "windows", "linux"],
      platforms: [{ os: "android", url: "" }, { os: "ios", url: "" }, { os: "macos", url: "" }, { os: "windows", url: "" }, { os: "linux", url: "" }, { os: "web", url: "" }],
      description: "[Isi: fungsi utama aplikasi, untuk siapa, fitur penting, dan apakah gratis atau berbayar.]\n\n[Isi: perangkat yang didukung dan versi minimum bila perlu.]" },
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
      description: "[Ceritakan kondisi, ukuran, dan kelengkapan, serta tempat bertemu yang Anda usulkan.]", tags: ["sepatu", "fashion"] },
    { id: "iklan-kontrakan", sub: "kontrakan", type: "classified", image: "img/contoh/iklan-kos.svg", owner: "[Nama pemilik]", location: "[Kota, kecamatan]",
      title: "[Contoh: rumah kontrakan, jumlah kamar]", summary: "[Luas, jumlah kamar, dan lingkungan]", price: 15000000, priceUnit: "/tahun",
      attrs: [["Kamar tidur", "[Jumlah]"], ["Kamar mandi", "[Jumlah]"], ["Minimal sewa", "[mis. 1 tahun]"]],
      description: "[Ceritakan kondisi rumah, lingkungan, dan syarat sewa.]", tags: ["kontrakan", "sewa", "rumah"] },

    // Akun & langganan aplikasi yang dijual sendiri oleh pusatku.com (Produk Digital).
    // Harga, durasi, jenis akun, cara kirim, dan garansi masih [ISI]: isi per item, lalu tambahkan price dan url.
    // Tanpa logo merek: nama layanan hanya untuk menjelaskan produk.
    ...[
      ["streaming", "Amazon Prime Video"], ["streaming", "Apple TV+"], ["streaming", "Bstation VIP"],
      ["streaming", "Crunchyroll (1 bulan)"], ["streaming", "Disney+"], ["streaming", "DramaBox VIP"],
      ["streaming", "HBO Max"], ["streaming", "iQIYI"], ["streaming", "Loklok VIP"], ["streaming", "Mola TV"],
      ["streaming", "Netflix Premium"], ["streaming", "ShortMax VIP"], ["streaming", "Vidio Platinum"],
      ["streaming", "Vision+ Premium"], ["streaming", "Viu Premium"], ["streaming", "Web Drama China"],
      ["streaming", "WeTV Premium"], ["streaming", "Youku VIP"],
      ["musik", "Apple Music"], ["musik", "Audible Premium"], ["musik", "Spotify Premium"], ["musik", "YouTube Premium"],
      ["ai", "ChatGPT"], ["ai", "Claude Pro"], ["ai", "DeepL Pro"], ["ai", "Dropbox Plus"], ["ai", "Gamma Pro"],
      ["ai", "Gemini"], ["ai", "Google One"], ["ai", "Grammarly Premium"], ["ai", "iCloud+"],
      ["ai", "Microsoft 365"], ["ai", "Notion Plus"], ["ai", "Perplexity Pro"], ["ai", "QuillBot Premium"],
      ["ai", "Zoom Meeting Pro"],
      ["desain", "Alight Motion"], ["desain", "Canva Premium"], ["desain", "CapCut Pro"], ["desain", "Facetune VIP"],
      ["desain", "ibis Paint X"], ["desain", "Lightroom Premium"], ["desain", "Meitu VIP"], ["desain", "Picsart Gold"],
      ["desain", "Picsart Pro (7 hari)"], ["desain", "Prequel Gold"], ["desain", "Remini Pro"], ["desain", "VSCO Premium"],
      ["desain", "Wink"],
      ["belajar", "Busuu Premium"], ["belajar", "Cake Plus"], ["belajar", "Coursera Plus"], ["belajar", "Duolingo"],
      ["belajar", "ELSA Speak"], ["belajar", "JSTOR Access"], ["belajar", "Medium Membership"], ["belajar", "Scribd Premium"],
      ["belajar", "Skillshare"], ["belajar", "Udemy Personal Plan"], ["belajar", "Wattpad Premium"],
      ["keamanan", "1Password"], ["keamanan", "AdGuard Premium"], ["keamanan", "NordVPN"], ["keamanan", "Proton VPN"],
      ["keamanan", "VPN Premium"],
    ].map(([sub, name]) => ({ sub, name, id: "lg-" + name.toLowerCase().replace(/\+/g, "-plus").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") }))
     .map(({ sub, name, id }) => ({
      id, type: "own", sub, title: name, price: null, priceNote: "Harga [ISI]", url: "",
      // Sampul buatan pusatku.com (img/produk/, dibuat dari nama & subkategori), bukan logo merek.
      image: `img/produk/${id}.svg`, imageAlt: `Sampul produk ${name}`,
      pairs: PUSATKU_PAIRS[name] || [],
      summary: "[ISI: paket dan durasi, mis. 1 bulan]",
      tags: ["akun", "langganan", "premium", ...name.toLowerCase().split(/[^a-z0-9+]+/).filter(Boolean)],
      description: `[ISI: paket dan durasi, mis. 1 bulan atau 1 tahun.]\n\n`
        + `[ISI: jenis akun: dibuat atas email pembeli, atau akun yang disediakan penjual.]\n\n`
        + `[ISI: cara pengiriman dan lama proses setelah pembayaran.]\n\n`
        + `[ISI: garansi: berapa lama, dan apa yang dilakukan bila akun bermasalah.]\n\n`
        + `pusatku.com bukan bagian dari ${name}. Nama layanan dipakai hanya untuk menjelaskan produk.`,
    })),
  ],
};
