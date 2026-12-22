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
      lead: "Produk digital, topup, dan jasa dari satu tempat.",
      text: "pusatku.com menjual aplikasi premium, topup pulsa & game, jasa, payment gateway, dan convert mata uang. Ada juga Rekening Bersama untuk transaksi di luar pusatku.com.",
      points: [
        { icon: "eye", text: "Harga dan keterangan lengkap terlihat sebelum Anda membayar" },
        { icon: "check", text: "Akses produk yang sudah dibeli tersimpan di akun Anda" },
        { icon: "shield", text: "Rekening Bersama otomatis untuk transaksi di luar pusatku.com: dana ditahan sampai barang Anda terima" },
      ],
    },
    // Kerjasama: kreator menambahkan email ini sebagai Private Affiliate di toko Lynk.id mereka
    // (Lynk.id → Private Affiliates → Add Private Affiliate), lalu mengirim URL uniknya lewat halaman Kerjasama.
    // Wajib: email ini diisi di kolom Email, dan Affiliate Fee minimal sesuai jenis produk.
    partnership: {
      affiliateEmail: "pusatkusolusiglobal@gmail.com",
      minFee: { digital: 30, physical: 1 }, // persen
    },
    // Sosial Media (followers, likes, views, komentar) lewat v1pedia. Katalog: dev/smm.py katalog (harga jual saja).
    smm: { dataUrl: "data/smm-katalog.json" },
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
    // bertransaksi DI LUAR pusatku.com (media sosial, forum, grup jual beli).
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
    // archived: true → kategori diarsipkan: tidak tampil di situs (menu, katalog, pencarian, seksi Diskon/Terlaris),
    // tapi data dan item-nya tetap disimpan. Hapus baris archived untuk menampilkannya lagi.
    // Produk Digital: akun & langganan aplikasi yang dijual sendiri oleh pusatku.com.
    own:       { label: "Produk Digital", icon: "download",  actionLabel: "Beli",               external: false,
                 subs: [{ id: "streaming", label: "Film & serial" }, { id: "musik", label: "Musik & audio" },
                        { id: "ai", label: "AI & produktivitas" }, { id: "desain", label: "Foto, video & desain" },
                        { id: "belajar", label: "Belajar & bacaan" }, { id: "keamanan", label: "VPN & keamanan" }] },
    // Payment Gateway (white-label): merchant mendaftar lewat pusatku.com, akun & KYC di penyedia berizin,
    // dana langsung ke akun merchant (pusatku.com tidak memegang dana). Item = metode pembayaran yang bisa diterima.
    gateway:   { label: "Payment Gateway", icon: "card",     actionLabel: "Daftar jadi merchant", external: false },
    // Jasa: dijual pusatku.com (nanti juga penjual lain). Konsultasi dulu lewat chat, bayar lewat Rekening Bersama.
    // price: harga jasa (priceMax: batas atas bila harganya rentang, mis. 500rb – 900rb); nego: true → "Nego", false → "Net".
    service:   { label: "Jasa",           icon: "tool",      actionLabel: "Konsultasi dulu",    external: false,
                 subs: [{ id: "it", label: "Konsultan IT" }, { id: "uiux", label: "Desain UI/UX" }] },
    // Topup, Pulsa & Game: dijual sendiri, diproses lewat Digiflazz (lihat site.topup). Detail item berisi formulir:
    // nomor/ID tujuan + pilihan nominal. Harga [ISI] sampai daftar harga Digiflazz tersambung.
    // Sosial Media: subkategori per platform dari data/smm-katalog.json. Diproses otomatis ke v1pedia setelah lunas.
    smm:       { label: "Sosial Media",   icon: "user",      actionLabel: "Beli",               external: false, subs: [] },
    topup:     { label: "Topup, Pulsa & Game",  icon: "wallet",    actionLabel: "Beli",               external: false,
                 subs: [] }, // dibuat otomatis dari data/topup-katalog.json (dev/topup_katalog.py)
    // ownerOnly: hanya disediakan pusatku.com.
    // ownerNote: catatan yang tampil di detail untuk kategori khusus owner.
    convert:   { label: "Convert Mata Uang", icon: "swap",   actionLabel: "Ajukan penukaran",   external: false, ownerOnly: true,
                 ownerNote: "Layanan ini dilayani langsung oleh pusatku.com." },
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
    // shortcut: harga jasa di bawah ini acak (contoh), ganti dengan harga asli sebelum jualan
    { id: "jasa-konsultan-it", sub: "it", type: "service", title: "Konsultan IT", price: 500000, priceMax: 900000, nego: true,
      summary: "[ISI: satu kalimat, mis. konsultasi infrastruktur, server, dan sistem untuk usaha Anda]", tags: ["it", "konsultan", "server", "sistem"],
      description: "[ISI: apa yang dikerjakan, hasil yang didapat, lama pengerjaan, dan cara konsultasi.]" },
    { id: "jasa-uiux", sub: "uiux", type: "service", title: "Desain UI/UX", price: 1500000, priceMax: 3000000, nego: true,
      summary: "[ISI: satu kalimat, mis. desain tampilan aplikasi atau website sampai siap dikembangkan]", tags: ["ui", "ux", "desain", "figma", "aplikasi"],
      description: "[ISI: jumlah halaman/layar, revisi, format hasil (mis. Figma), dan lama pengerjaan.]" },
    // Payment Gateway: satu layanan untuk semua metode. Biaya per metode [ISI] dari perjanjian dengan penyedia.
    { id: "pg-pusatku", type: "gateway", title: "Payment Gateway pusatku.com", price: null, priceNote: "Biaya per transaksi [ISI]",
      summary: "Satu akun untuk menerima QRIS, virtual account, e-wallet, dan gerai retail.",
      tags: ["payment gateway", "qris", "virtual account", "e-wallet", "alfamart", "indomaret", "merchant", "pembayaran"],
      attrs: [["QRIS", "[ISI: biaya]"], ["Virtual Account", "[ISI: biaya] · [ISI: bank]"], ["E-Wallet", "[ISI: biaya] · [ISI: e-wallet]"], ["Gerai retail", "[ISI: biaya] · Alfamart/Indomaret"]],
      description: "Satu pendaftaran, semua metode pembayaran langsung aktif untuk usaha Anda.\n\nDana langsung masuk ke akun merchant Anda di [ISI: nama penyedia berizin]. pusatku.com tidak memegang dana.\n\n[ISI: lama pencairan, syarat dokumen, dan cara integrasi (link pembayaran, plugin, atau API).]" },
    { id: "convert-1", image: "img/contoh/convert-1.svg",type: "convert", title: "[Contoh: convert USD ke Rupiah]", summary: "[Mata uang yang dilayani, minimal nominal, dan lama proses]", tags: ["convert", "mata uang", "valas", "kurs", "tukar", "dolar", "usd", "rupiah"], url: "",
      description: "[Isi: mata uang yang dilayani, cara kurs ditentukan, biaya, minimal dan maksimal nominal, lama proses, dan cara pembayaran.]\n\n[Tampilkan kurs dan total yang diterima sebelum pelanggan setuju, dan sebutkan izin usaha bila ada.]" },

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
      // shortcut: harga contoh supaya alur beli bisa dicoba, ganti per aplikasi (dan paket/durasinya) sebelum jualan
      id, type: "own", sub, title: name, price: 25000, url: "",
      // Sampul buatan pusatku.com (img/produk/, dibuat dari nama & subkategori), bukan logo merek.
      image: `img/produk/${id}.svg`, imageAlt: `Sampul produk ${name}`,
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
