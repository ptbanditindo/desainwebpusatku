# DESIGN.md: pusatku.com

> Arah desain untuk hub pusatku. Agen dan desainer membaca file ini sebelum mengubah UI.
> Kolom bertanda `[ISI]` masih menunggu pemilik situs. Selama masih ada `[ISI]`, situs berstatus **draf** dan menampilkan banner draf (`site.draft: true` di `data.js`).

## Arah dari pemilik

> "Desain seperti bank: aman, nyaman, terpercaya. Tidak AI slop, tidak banyak warna, tidak perih di mata."

Diterjemahkan jadi tiga prinsip:
1. **Satu warna.** Navy `#153E75` adalah satu-satunya warna. Sisanya netral. Jenis item dibedakan lewat **teks label**, bukan warna.
2. **Tenang untuk mata.** Latar halaman abu sangat muda (`#F5F7FA`) dan bukan putih murni, sehingga tidak silau. Teks navy kehitaman (`#1B2633`) dan bukan hitam murni. Tidak ada warna jenuh atau neon.
3. **Terpercaya lewat kerapian dan kejujuran, bukan klaim.** Tidak ada lencana "aman" atau "terpercaya" palsu. Kepercayaan datang dari tata letak yang rapi dan dapat ditebak, label yang jelas, penanda tautan keluar, keterbukaan soal affiliate, dan tidak ada angka karangan.

## Referensi

Struktur memakai prinsip **Carbon Design System** (sistem desain open source dari IBM, dari analisis `references/design-md/ibm/DESIGN.md` di repo `Jumpsy/design-mastery`): hierarki lewat garis dan bidang, bukan bayangan, dan satu warna aksi. Palet Carbon diganti navy dan sudut dilunakkan ke 8px, mengikuti arahan "seperti bank". Logo, tata letak, dan isi IBM tidak ditiru (R-30).

## Design Read

Reading this as: hub katalog pribadi (satu kurator) untuk pengunjung yang perlu yakin sebelum membeli atau memesan, dalam bahasa visual perbankan: navy satu warna, netral lembut, panel putih. Dial: **ENERGY 1 / RHYTHM 2 / MOTION 1**.

- **ENERGY 1**: tenang dan dapat dipercaya. Tidak ada yang berteriak.
- **RHYTHM 2**: hero putih, panel rebranding navy muda, kartu pilihan dengan bingkai lebih tegas, grid item, dan footer navy. Bentuknya berbeda tapi bahasanya satu.
- **MOTION 1**: hanya perubahan warna latar dan garis saat hover dan saat ditekan.

## Token

| Token | Nilai | Kontras |
|---|---|---|
| Latar halaman | `#F5F7FA` | Tidak silau |
| Panel & kartu | `#FFFFFF` | |
| Navy muda (label, hover, banner) | `#EAF0F7` | Navy di atasnya 9,26:1 |
| Teks utama | `#1B2633` | 15,3:1 di putih |
| Teks sekunder | `#4A5563` | 7,58:1 di putih, 6,61:1 di navy muda |
| Garis pemisah | `#DDE3EA` | Bukan kontrol |
| Tepi kontrol | `#7F8A9A` | 3,50:1 di putih, 3,26:1 di latar, 3,05:1 di navy muda |
| Navy / hover / tekan | `#153E75` / `#0F3361` / `#0B284D` | Putih di atas navy 10,62:1 |
| Teks sekunder di footer navy | `#D5DDE8` | 7,75:1 |
| Huruf | Font standar perangkat (`system-ui`: Segoe UI, SF, Roboto) 400/500/600/700, isi 16px dengan tinggi baris 1,6, tanpa jarak huruf khusus | |
| Sudut | 8px panel & kartu, 6px tombol, 4px label, pil untuk chip filter | |
| Tinggi kontrol | 44px tombol & chip, 48px kotak cari | |

## Identitas

| Kolom | Isi |
|---|---|
| Nama | pusatku |
| Pemilik | `[ISI: nama Anda atau nama brand]` |
| Satu kalimat tentang pemilik | `[ISI: siapa Anda dan apa yang Anda kerjakan]` |
| Nada bahasa | Bahasa Indonesia santai-sopan, orang pertama ("saya"), kalimat pendek dan jelas seperti layanan nasabah. `[ISI: contoh tulisan Anda bila ada]` |
| Motif identitas | **Nama "pusatku" bergaya logo** ("pusat" navy, "ku" gelap) di header, panel rebranding, menu ≡, dan footer, ditambah **footer navy** sebagai jangkar di setiap halaman. |

## Keputusan & alasannya (satu baris per keputusan, R-31)

| Keputusan | Alasan |
|---|---|
| Navy sebagai satu-satunya warna | Arahan pemilik: seperti bank, tidak banyak warna. Navy adalah warna yang paling umum diasosiasikan dengan lembaga keuangan yang stabil. |
| Jenis dibedakan lewat teks label, bukan warna | Tidak ada batas jumlah jenis. Tipe ke-20 tetap rapi, dan tidak bergantung pada kemampuan membedakan warna. |
| Latar abu sangat muda, kartu putih | Mengurangi silau ("tidak perih di mata") dan membuat kartu terbaca sebagai panel, seperti aplikasi bank. |
| Tombol navy terisi = aksi di pusatku, tombol bergaris = keluar ke situs lain | Pengunjung tahu sebelum mengeklik apakah ia tetap di pusatku atau pindah situs, sehingga ia merasa aman. |
| Banner draf netral (navy muda) | Tidak menambah warna kuning, dan tetap terbaca jelas. |
| Font standar bawaan perangkat, bukan font web | Permintaan pemilik: font standar yang nyaman dan tidak terlihat "seperti AI" (Inter, Geist, Plex, dan sejenisnya). Pengunjung membaca dengan font yang sudah biasa ia lihat di HP atau PC-nya, seperti aplikasi bank. Tidak ada unduhan font, jadi teks langsung tampil dan tidak ada data yang dikirim ke Google Fonts. |
| Hero ringkas: judul 20px "Cari di katalog pusatku" yang juga label kotak cari | Permintaan pemilik: identitas tidak perlu menonjol. Halaman langsung dibuka dengan alat cari. |
| Nama pemilik, intro, NIB, dan info usaha di footer | Seperti situs bank: identitas legal ada di bawah, selalu bisa dicek tanpa mengganggu. Datanya diisi lewat `site.legal` di `data.js`, dan baris yang kosong tidak ditampilkan. |
| Panel rebranding "Sekarang bernama pusatku" menggantikan daftar modul | Permintaan pemilik. Fokus halaman jadi memperkenalkan nama baru. Teksnya diatur di `site.rebrand`, dan panel disembunyikan saat pengunjung mencari atau memfilter. Data `MODULES` tetap dipakai untuk menentukan apakah tombol beli aktif, dan untuk tautan footer. |
| Seksi "Sedang diskon" dan "Terlaris" (maks. 4 item masing-masing), kartu berbingkai lebih gelap dan lebih lega | Permintaan pemilik. Pengunjung langsung melihat yang paling menarik. Hierarki tanpa warna tambahan. Item diskon yang juga terlaris cukup tampil di Diskon, dan item di kedua seksi tidak diulang di "Item lainnya". |
| Diskon ditunjukkan lewat harga coret abu dan label "Hemat X%" | Persentase dihitung otomatis dari `priceWas` dan `price`, sehingga tidak bisa salah ketik. |
| Label "Hemat" hijau lembut (`#E6F4EA`/`#1E6B3A`), "Terlaris" kuning lembut (`#FDF3DC`/`#7A4D00`) | Permintaan pemilik. Ini satu-satunya pengecualian dari aturan satu warna, dan hanya untuk penanda penawaran. Latar pucat dan teks gelap membuatnya mencolok tanpa menyilaukan. Hijau dipilih karena berarti hemat atau untung, kuning karena berarti unggulan. |
| Kartu item seragam di grid "Item lainnya" | Disengaja (grid katalog), supaya item mudah dibandingkan. |
| Kartu tanpa tombol. Seluruh kartu bisa diklik dan membuka jendela detail berisi foto, deskripsi, harga, dan tombol beli | Permintaan pemilik. Pengunjung membaca dulu, baru membeli, seperti alur aplikasi bank: lihat rincian, lalu konfirmasi. Secara teknis judul adalah `<button>` yang diregangkan menutupi kartu, sehingga bisa dipakai dengan keyboard dan dibacakan pembaca layar. Detail bisa dibagikan lewat `?item=id`. |
| Jendela detail di tengah layar (desktop) dan menempel di bawah (HP) | Di HP, jempol lebih mudah menjangkau tombol beli di bagian bawah. |
| Item habis tidak tampil saat menjelajah, hanya muncul abu di hasil pencarian | Permintaan pemilik. Katalog tidak dipenuhi barang yang tidak bisa dibeli, tapi pengunjung yang mencarinya tetap tahu barangnya ada dan sedang habis. Abu dibuat dengan warna redup (teks tetap ≥4,5:1), bukan transparansi. |
| Tanpa foto, jendela detail menampilkan kotak "Foto belum tersedia" | Placeholder yang jujur (R-23). Foto tidak dikarang. |
| Satu alur "Masuk" tanpa tab Daftar, dibuka dari tombol Masuk di header | Permintaan pemilik agar lebih sederhana. Email yang belum terdaftar otomatis menjadi akun baru, seperti dijelaskan di bawah judul. |
| Dua jenis akun: pengguna biasa (bawaan) dan mitra | Permintaan pemilik. Tetap satu jendela dan satu tombol Google. Mode mitra dibuka dari tautan "Daftar sebagai mitra" di bawah jendela Masuk atau dari tombol di footer, lalu menampilkan judul, keterangan, dan daftar manfaat dari `site.partnerSignup`. Pengguna biasa tidak dibebani pilihan peran. Nanti peran disimpan di profil setelah masuk. |
| Masuk hanya lewat Google: satu tombol "Lanjutkan dengan Google" | Permintaan pemilik. Paling sederhana: tanpa kolom isian dan tanpa kata sandi. Rencana backend: Supabase Auth `signInWithOAuth({ provider: "google" })`. Konsekuensinya, pengunjung tanpa akun Google tidak bisa masuk. |
| Persetujuan berupa kalimat "Dengan melanjutkan, Anda menyetujui…" di bawah formulir, tanpa kotak centang | Lebih ringkas. Kalimat ini perlu ditautkan ke halaman Syarat & Ketentuan dan Kebijakan Privasi sebelum login dibuka. |
| Tombol "Lanjutkan dengan Google" berlatar terang dengan logo G empat warna | Mengikuti pedoman merek Google untuk tombol masuk. Ini satu-satunya tempat warna Google muncul. |
| Selama backend belum ada: banner "Segera hadir" di jendela, validasi email tetap berjalan, lalu muncul pesan "belum aktif" | Tidak ada tombol mati (R-26). Pengunjung tahu fitur ini belum aktif, dan tidak ada data yang dikirim. |
| Pesan salah merah (`--danger`) dengan ikon ⚠ dan teks yang jelas | Kesalahan tidak hanya ditandai warna, dan tiap pesan menyebut cara memperbaikinya. |
| Footer navy | Menutup halaman dengan warna yang sama (tidak ada warna baru) dan memberi kesan kokoh. |
| Sudut 8px | Lebih ramah dibanding sudut 0 dan tetap serius. Ini radius yang umum di aplikasi perbankan. |
| Kategori di menu samping (drawer) dari tombol ≡ di kiri atas | Permintaan pemilik (pola menu aplikasi). Daftar vertikal tetap rapi walaupun jenisnya puluhan. Kategori aktif disorot navy muda, dan di bawah kotak cari muncul "Kategori: Jasa ×" untuk menghapus filter. |
| Ikon garis 1,75px di setiap baris menu | Mempercepat pindaian seperti di menu aplikasi. Tiap ikon menggambarkan artinya: rumah (Beranda), unduh (Produk Digital), toko (Produk Mitra), kunci pas (Jasa), ponsel (Aplikasi; di detail: ponsel untuk Google Play/App Store, laptop untuk macOS/Windows/Linux, bola dunia untuk web), dua panah (Convert Mata Uang), tas kerja (Portofolio), persen (Sedang diskon), grafik naik (Terlaris). Atas keputusan pemilik, kategori Reseller dihapus dan diganti "Produk Mitra", dan kategori Affiliate digabung ke Produk Mitra (item ber-`affiliate: true` diberi label "Affiliate"). Ikon digambar sendiri, bukan dari pustaka ikon. |
| Drawer memakai `<dialog>` bawaan | Focus trap, tombol Escape, dan latar redup didapat tanpa pustaka tambahan. Fokus kembali ke tombol ≡, atau ke daftar hasil setelah memilih kategori. |
| Tanpa gradien dan blur. Bayangan hanya di menu samping | Hierarki lewat garis dan bidang. Menu samping satu-satunya elemen yang melayang di atas isi, jadi hanya dia yang perlu bayangan (R-12). |
| Panah ↗ hanya di tombol yang keluar dari pusatku.com (produk mitra affiliate, tombol platform aplikasi) | Penanda tautan keluar, bersama gaya tombol bergaris. |
| Pembeda penjual di setiap kartu dan detail: produk pusatku.com memakai lambang "p" navy dengan teks "Dijual/Dikerjakan/Dilayani/Dibuat oleh pusatku.com", plus lambang p di pojok foto. Produk mitra memakai ikon toko abu dengan teks "Dijual oleh [mitra] · Mitra" | Permintaan pemilik. Pembeli tahu dengan siapa ia bertransaksi tanpa perlu warna baru. Lambang p yang berulang membangun pengenalan merek: lambang p berarti produk resmi pusatku.com. |
| Escrow (rekening bersama) untuk produk toko mitra: kotak "Pembayaran aman lewat pusatku.com" dengan 3 langkah di detail, tepat di atas tombol beli, dari `site.escrow` | Permintaan pemilik ("seperti Shopee"). Pembeli tahu uangnya ditahan sampai pesanan diterima, dan ini menjadi alasan utama orang mau membeli dari toko yang belum dikenal. Tiga langkah ini memang alur yang sebenarnya, bukan template. Tidak tampil di produk affiliate (pembayaran di situs lain) maupun produk pusatku.com sendiri. |
| Affiliate sebagai kategori sendiri, khusus owner (`ownerOnly`). Baris penjual: lambang p dengan "Rekomendasi pusatku.com · karya [kreator] di [platform]". Tanpa lambang p di foto | Keputusan pemilik: affiliate hanya disediakan pusatku.com, misalnya bekerja sama dengan kreator di Lynk.id dan platform sejenis. Lambang p menandai bahwa pusatku.com yang memilih produk itu. Lambang di foto tidak dipakai karena produknya bukan milik pusatku.com. |
| Chat di dalam pusatku.com, bukan WhatsApp: tombol "Chat [penjual]" (bergaris, di bawah tombol beli) membuka jendela chat berisi ringkasan produk, riwayat percakapan, kolom pesan, dan peringatan "jangan bertransaksi di luar pusatku.com" | Keputusan pemilik (seperti marketplace besar). Nomor penjual tidak pernah tampil, sehingga transaksi tidak "bocor" ke luar escrow, dan riwayat chat bisa dipakai saat ada komplain. Produk pusatku.com: chat dengan pusatku.com. Produk mitra: chat dengan tokonya. Affiliate tidak diberi chat. Selama backend belum ada, jendela chat meminta pengunjung masuk dan kolom pesannya nonaktif. |
| Convert Mata Uang khusus pusatku.com (`ownerOnly: true` di `TYPES`) | Keputusan pemilik. Item convert dari toko mitra (punya `store`) otomatis diabaikan saat data dimuat, dan detail convert menyebut "hanya dilayani langsung oleh pusatku.com". Syarat mitra juga menyebutkannya. Kategori lain bisa dijadikan khusus owner dengan menambahkan `ownerOnly: true`. |
| Multi-toko: setiap mitra punya toko (`STORES`), nama toko di kartu dan detail bisa diklik, lalu tampil kepala toko (ikon, nama, kota, keterangan) dan semua produknya | Permintaan pemilik ("seperti multi toko"). Pembeli bisa melihat produk lain dari toko yang sama, seperti di marketplace. Halaman toko memakai filter yang sama dengan kategori, jadi bisa dibagikan (`?toko=id`) dan dihapus lewat "×". |
| Produk mitra affiliate: label "Affiliate", harga tertulis "Harga di situs mitra", tombol "Kunjungi situs mitra ↗", dan catatan komisi di detail | Pembeli tahu sebelum mengeklik bahwa ia akan membayar di situs lain dan bahwa pusatku.com mendapat komisi. Tautan memakai `rel="sponsored"`. |
| Pilihan tampilan Terang/Gelap di menu ≡ | Permintaan pemilik. Kunjungan pertama mengikuti pengaturan perangkat, lalu pilihan pengunjung disimpan di perangkatnya. Tema dipasang sebelum halaman tampil, jadi tidak berkedip. |
| Tema gelap: latar `#0E151D`, panel `#16202B`, teks `#E3E8EF`, aksen biru muda `#8CB4EC` dengan teks gelap di tombol | Navy kehitaman (bukan hitam murni) dan teks abu terang (bukan putih murni) supaya tidak perih. Semua teks ≥6,3:1 dan tepi kontrol ≥3,3:1. Label Hemat/Terlaris punya versi gelapnya sendiri (≥8:1). Semua warna lewat token CSS, jadi kedua tema memakai komponen yang sama (R-34). |
| Menu ≡ hanya berisi Kategori, Pintasan (Diskon, Terlaris, Kontak), dan Tampilan | Permintaan pemilik: "Mau ke mana?" dan "Semua item" dihapus karena sudah terlihat langsung di halaman. |
| Chat dua arah: satu kotak masuk (ikon chat di header) dengan saringan Semua / Pembelian / Penjualan, daftar percakapan di kiri dan isi percakapan di kanan (di HP bergantian, dengan tombol kembali) | Permintaan pemilik ("buyer dan seller bisa saling chat seperti di Shopee"). Mitra membalas pembeli dari kotak masuk yang sama. Percakapan contoh hanya tampil selama `site.draft` dan diberi label "Contoh". |
| Portofolio dibagi lewat panel subkategori di menu ≡: "Lihat semua", "Portofolio pusatku.com", "Portofolio mitra" (tanpa daftar toko: toko tertentu dicari lewat katalog atau nama toko di produk) | Permintaan pemilik (contoh tampilan kategori Toco). Panel muncul untuk kategori dengan `splitBySeller: true`, jadi kategori lain bisa ikut dibagi tanpa mengubah kode. Filter tersimpan di alamat (`?penjual=pusatku|mitra`, `?toko=id`). |
| Setelah masuk, header berisi chat (dengan angka percakapan), notifikasi, keranjang, dan avatar. Avatar membuka menu akun: kartu profil, saldo, status pesanan (Belum dibayar, Diproses, Dikirim), Ulasan produk, Chat admin pusatku.com, Pengaturan akun, Keluar | Permintaan pemilik (contoh menu akun Toco). Fitur yang belum ada backend diberi label "Segera hadir" dan tidak bisa diklik (R-26). Selama draf, tampilan ini dilihat lewat tombol "Lihat pratinjau tampilan setelah masuk" di jendela Masuk; sesinya hanya di memori dan hilang saat halaman dimuat ulang. Mitra mendapat baris tambahan "Kelola toko saya". |
| Alur beli di dalam beranda (`?hal=keranjang`, `?hal=checkout`, `?hal=pesanan`): keranjang dikelompokkan per penjual, checkout (metode bayar, tanpa alamat dan ongkir karena semua produk digital), lalu satu pesanan per penjual. Satu lisensi per produk, jadi keranjang tanpa pilihan jumlah | Permintaan pemilik. Halaman ini memakai header dan menu akun yang sama, jadi pembeli tidak pindah situs. Belanja dari beberapa penjual dipisah seperti di marketplace, karena tiap toko menyerahkan file sendiri dan dana tiap toko ditahan terpisah. Angka yang belum ada sumbernya (biaya layanan, nomor pembayaran, batas waktu) tertulis [ISI], bukan angka karangan. |
| Rincian pesanan: langkah Dibuat → Dibayar → Siap diunduh → Selesai, status dana (belum dibayar / ditahan pusatku.com / diteruskan), tombol Pesanan diterima dan Ajukan komplain | Membuat rekening bersama terlihat: pembeli tahu dananya masih ditahan sampai ia menekan Pesanan diterima. Komplain membuka chat admin. Tombol "(pratinjau)" hanya ada di versi desain untuk mencoba alurnya. |
| Tombol Beli sekarang + Masukkan keranjang hanya untuk item berharga pasti yang dibayar di pusatku.com (produk digital, produk mitra, jasa berharga pasti), dan hanya selama `site.draft` | Affiliate, aplikasi, convert, dan portofolio punya alurnya sendiri. Di luar draf, tombol lama ("Segera hadir" / tautan modul) dipakai lagi sampai backend pembayaran siap. |
| Panel mitra (`mitra.html`): Ringkasan, Produk, Pesanan (tombol Kirim file / akses; unggah file "Segera hadir"), Saldo (ditahan / bisa dicairkan), Chat pembeli, Pengaturan toko | Permintaan pemilik. Pesanan yang dibuat pembeli di beranda langsung muncul di panel toko yang bersangkutan, jadi seluruh alur rekening bersama bisa dicoba dari dua sisi. Pencairan dana dan rekening "Segera hadir" sampai backend dan penyedia pembayaran siap. |
| Panel owner (`admin.html`): masuk Google lalu verifikasi 2 langkah; Produk pusatku.com, Affiliate, Convert, Mitra (setujui/tolak pendaftar), Pesanan & dana, Komplain, Keamanan | Hanya owner yang bisa menambah affiliate dan convert (sesuai `ownerOnly`). Verifikasi 2 langkah karena panel ini memegang dana semua toko. Tidak ada tautan ke panel owner dari halaman publik selain menu akun owner. |
| Syarat & Ketentuan (`syarat.html`) dan Kebijakan Privasi (`privasi.html`) berupa kerangka dengan bagian [ISI] dan label "Draf, belum berlaku" | Wajib ada sebelum login dan pembayaran aktif. Isinya mengikuti alur yang benar-benar dirancang (rekening bersama, komplain, larangan transaksi di luar). Teks hukum harus dilengkapi dan ditinjau ahli hukum, bukan dikarang. |
| Data versi desain disimpan di perangkat (`shared.js`): keranjang & pesanan di localStorage, sesi di sessionStorage | Supaya alur bisa dicoba tanpa backend. Tombol "Hapus semua data pratinjau" ada di Ringkasan panel. Nanti diganti data server. |
| Pratinjau lokal 3 peran: `python3 dev/preview.py` membuka 5173 (pembeli), 5174 (mitra, `/mitra.html`), 5175 (owner, `/admin.html`) | Permintaan pemilik. Tiap port masuk otomatis sesuai perannya dan sesinya terpisah, seperti tiga orang berbeda. Pesanan dan data panel dibagi lewat server kecil itu (disimpan di `dev/preview-data.json`, tidak ikut di-commit), jadi pesanan pembeli langsung terlihat oleh mitra dan owner. Hanya alat pengembangan, bukan backend. |
| Panel mitra dan owner memakai menu ≡ yang sama dengan beranda (bukan sidebar): grup bagian panel, Pintasan, Akun (nama + Keluar), Tampilan | Permintaan pemilik ("agar semuanya rapih"). Satu pola menu di semua halaman, isi panel memakai lebar penuh. Di HP, nama akun dan Keluar pindah dari header ke menu ≡ supaya header tidak melebar. |
| Subkategori (`subs` di `TYPES`, `sub` di item) untuk Produk Digital, Produk Mitra, Affiliate, dan Jasa. Muncul di panel kedua menu ≡, seperti Portofolio | Permintaan pemilik. Satu pola panel untuk semua kategori bersubkategori. Subkategori tanpa item disembunyikan supaya tidak ada pilihan yang berujung kosong. Filter tersimpan di alamat (`?tipe=own&sub=template`) dan nama subkategori ikut dicari. Mitra dan owner memilih subkategori di formulir produk. Isi subkategori sekarang CONTOH, sesuaikan dengan produk asli. |
| pusatku.com = marketplace produk digital: kategori Produk Fisik dihapus, dan tidak ada pengiriman barang (alamat, kurir, ongkir, nomor resi) di mana pun | Keputusan pemilik. Produk Mitra juga produk digital (subkategori Template & aset desain, E-book & kelas online). Pesanan diserahkan sebagai file atau akses ke akun pembeli, dan status "Siap diunduh" menggantikan "Dikirim". Jasa, Aplikasi, Convert, Affiliate, dan Portofolio tetap ada. |
| Kategori Marketplace (`classified`): iklan baris dari pengguna (Mobil, Motor, Tanah, Rumah, Kos, Kontrakan, Lainnya). Kartu menampilkan pengiklan, lokasi, harga dengan satuan (/bulan, /tahun) dan "bisa nego"; detail menampilkan rincian (tahun, kilometer, luas, dll.) | Permintaan pemilik (seperti iklan mobil, motor, tanah, kos). Iklan tidak masuk keranjang: tombol utama Chat pengiklan, tombol kedua "Bayar lewat rekening bersama", ditambah kotak "Aman bertransaksi". Tanpa lambang p karena bukan produk pusatku.com. |
| Pasang iklan & Iklan saya (`?hal=iklan`, dari menu akun): formulir dengan kolom rincian yang berubah sesuai kategori; iklan baru "Menunggu tinjauan" dan tayang setelah disetujui owner (panel owner → Iklan marketplace) | Iklan kendaraan dan properti rawan penipuan, jadi ditinjau dulu. Lokasi cukup kota dan kecamatan, bukan alamat lengkap, demi privasi pengiklan. |
| Rekening Bersama sebagai layanan pihak ketiga (`?hal=rekber`, baris terakhir menu Kategori dan menu akun): buat transaksi → lawan transaksi menyetujui lewat tautan undangan → pembeli membayar → penjual menyerahkan → pembeli menekan Diterima atau komplain | Permintaan pemilik (transaksi akun, barang, dll.). Kesepakatan tertulis wajib diisi karena dipakai saat komplain. Owner memutuskan komplain di panel owner → Rekening bersama (teruskan ke penjual atau kembalikan ke pembeli). Biaya, daftar yang dilarang, dan dasar izin tertulis [ISI] di `site.rekber`. |
| Marketplace: kendaraan & properti (`meetOnly` di subkategori) wajib bertemu langsung, tanpa tombol Rekening Bersama; Fashion, Elektronik & gadget, dan Lainnya boleh bertemu langsung atau lewat Rekening Bersama. Semua iklan memuat peringatan "Waspada penipuan segitiga" | Keputusan pemilik. Kendaraan dan properti perlu diperiksa langsung (barang dan dokumennya), dan rawan penipuan segitiga: penipu menjadi penjual palsu bagi pembeli dan pembeli palsu bagi pemilik asli. Rekening Bersama menolak kategori ini, juga saat dibuka dari tautan iklan. |
| Iklan berbayar per hari (`site.marketplace.feePerDay`, durasi 3/7/14/30 hari): Menunggu pembayaran → Menunggu tinjauan → Tayang sampai tanggal tertentu → Masa tayang habis | Keputusan pemilik. Biaya dibayar dulu supaya owner hanya meninjau iklan yang serius. Masa tayang dimulai saat disetujui, jadi pengiklan tidak rugi hari selama menunggu tinjauan. Iklan yang habis masa tayangnya otomatis hilang dari katalog. Biaya per hari masih [ISI]. |

## Menambah tipe baru

Tipe baru = satu baris di `TYPES` (`data.js`), berisi label, teks tombol, dan `external` (true bila menuju situs lain). Tidak perlu memilih warna. Pilih `icon` dari daftar di `app.js` (atau tambahkan path SVG baru di `PATHS`), dan tipe baru otomatis muncul di menu samping. Bila jumlah tipe sudah lebih dari 15, daftar di menu sebaiknya diberi subjudul per keluarga (Produk, Layanan, Tautan, Karya).

## Aturan konten (bagian dari "terpercaya")

- Tidak ada klaim keamanan, angka, testimoni, atau lencana tanpa bukti nyata (R-17, R-18, R-36).
- **Diskon:** isi `priceWas` hanya dengan harga yang benar-benar pernah berlaku sebelumnya. Harga coret yang dikarang termasuk klaim palsu, dan di Indonesia bisa melanggar aturan perlindungan konsumen.
- **Terlaris:** isi `bestseller: true` hanya berdasarkan data penjualan nyata.
- **Baru:** hanya untuk item yang rilis dalam 30 hari terakhir.
- Modul yang subdomainnya belum aktif (`live: false`) tampil "Segera hadir" dan tidak bisa diklik.
- Setiap tautan affiliate diberi label dan dijelaskan di footer.
