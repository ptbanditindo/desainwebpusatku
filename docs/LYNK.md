# Memahami Lynk.id untuk pusatku.com

Catatan cara kerja Lynk.id dan bagaimana pusatku.com memakainya. Disusun dari dokumentasi resmi
(FAQ Open API dan panduan API) serta dengan membaca menu admin Lynk.id (hanya dibaca, tidak ada yang diubah)
pada 12 Desember 2026. Fitur, harga, dan batas Lynk.id bisa berubah; periksa lagi sumbernya sebelum mengambil keputusan.

Dokumen ini sengaja **tidak** memuat kunci API, saldo, data rekening, atau data pribadi lain, karena repo ini publik.

Sumber:
- FAQ Open API: https://lynk.id/faq/detail/6b07d7eabb6b62a3f276dd15-4770-959212994
- Panduan API lengkap: https://api.lynk.id/docs (versi satu file: https://api.lynk.id/docs/ai-guide.md)

---

## 1. Ringkasnya

- Lynk.id adalah **toko online + halaman link-in-bio** untuk kreator. Setiap produk di halaman toko disebut **block**.
- Ada dua cara mendapat uang dari produk orang lain:
  1. **Menjadi affiliate**: memilih produk kreator lain dari katalog *Affiliate Products*, lalu produk itu muncul sebagai block di toko kita (mis. `lynk.id/pusatku`). Penjualan lewat toko kita memberi komisi.
  2. **Private Affiliate dari kreator**: kreator mendaftarkan email kita sebagai affiliate di tokonya, lalu kita mendapat **tautan unik**. Pembeli yang mengeklik tautan itu tercatat 30 hari.
- **Open API Lynk.id hanya membaca produk milik toko sendiri.** Produk affiliate (milik kreator lain) **tidak dikirim** oleh API, jadi tidak bisa ditarik otomatis ke pusatku.com. Ini sudah dibuktikan: API menjawab sukses tetapi daftar produknya kosong, padahal toko berisi produk affiliate.

---

## 2. Istilah

| Istilah | Arti |
|---|---|
| **Block / product block** | Satu produk di halaman toko Lynk.id. Punya `block_id`. |
| **My Lynk** | Halaman toko (link-in-bio) beserta daftar block-nya. |
| **Affiliate Products** | Katalog produk kreator lain yang bisa ditambahkan ke toko kita untuk dipromosikan. |
| **Private Affiliate** | Pemilik produk menunjuk akun tertentu (lewat email) sebagai affiliate, dengan komisi (%) khusus. Affiliate mendapat URL unik. |
| **Public Affiliate** | Pemilik produk membuka produknya untuk dipromosikan semua pengguna Lynk.id; produknya masuk katalog Affiliate Products (perlu disetujui Lynk.id). |
| **checkout_url** | Tautan halaman pembayaran sebuah produk di Lynk.id. |
| **PRO** | Paket berbayar Lynk.id yang membuka fitur tambahan (lihat bagian 7). |

---

## 3. Menu admin Lynk.id dan fungsinya

| Menu | Fungsi | Relevan untuk pusatku.com |
|---|---|---|
| **Home** | Ringkasan: views, klik, penjualan, jumlah block dan produk affiliate, status verifikasi dan payout. | Pantau angka klik setelah pusatku.com ramai. |
| **My Lynk** | Mengatur halaman toko dan daftar block (termasuk produk affiliate yang sudah ditambahkan). | Daftar ini = sumber produk affiliate yang ditampilkan di pusatku.com. |
| **Appearance** | Tampilan halaman toko Lynk.id. | Tidak memengaruhi pusatku.com. |
| **Statistics** | Views, klik, penjualan, penjualan per produk, dan **URL Param Statistics** (PRO). | Dengan UTM, bisa terlihat penjualan yang datang dari pusatku.com. |
| **Orders** | Daftar pesanan, bisa disaring per sumber: **Direct / Affiliate / Auto DM**. | Penjualan affiliate tercatat di sini. |
| **Tutorials** | Panduan Lynk.id. | — |
| **Settings** | Lihat rincian di bawah. | Payout wajib diatur. |
| **Affiliates** | Private Affiliate dan Public Affiliate untuk produk **milik sendiri**, plus tabel penjualan affiliate. | Sisi kreator dari alur Kerjasama pusatku.com. |
| **E-Mail Marketing** | Siaran email (PRO, perlu custom domain, Rp40 per email; hanya ke pembeli dan pelanggan formulir email). | Belum perlu. |
| **WhatsApp Blast** | Kirim WhatsApp massal (PRO). Lynk.id sendiri memperingatkan ini **API WhatsApp tidak resmi** dan berisiko nomor dibatasi. | Sebaiknya tidak dipakai. |
| **Clip Campaign** | Lihat bagian 8. | Bisa untuk promosi atau penghasilan tambahan. |
| **Automate Workflow** (Beta) | Kirim WhatsApp otomatis saat ada penjualan (PRO, memakai WhatsApp Blast yang sama). | Risikonya sama dengan WhatsApp Blast. |
| **Vouchers** | Voucher diskon untuk produk sendiri (satu voucher per checkout, bisa dibatasi per produk). | Hanya untuk produk sendiri. |

### Settings

| Bagian | Isi |
|---|---|
| **My Account** | Data akun dan toko. |
| **Store Management** | Metode pembayaran dan biaya, Follow Up Text (PRO), Custom Watermark PDF (PRO), Copyright, Member Point System, Social Proof Notifications (PRO), Multi-Event Check-in. |
| **Payout Settings** | Saldo, penarikan, rekening bank. Penarikan instan untuk **akun terverifikasi**. Tertulis biaya **5% dari total transaksi**. |
| **Advance Settings** | Facebook Pixel + Conversions API, Google Tag Manager, Google Analytics 4, **UTM Parameters** (Source, Medium), Custom Meta SEO, logo Lynk. |
| **Site Settings** | Custom domain dan external domain (keduanya PRO). |
| **Integrations** | Google Calendar, **Webhook**, Notifikasi Telegram, **API Keys**. |
| **Multi Admin** | Tim dan peran (PRO). |

---

## 4. Sistem affiliate Lynk.id

### 4a. Menjadi affiliate (yang dipakai pusatku.com sekarang)
1. Buka *Affiliate Products* (`lynk.id/admin/affiliate-add`). Bisa diurutkan: **Top Product**, **Highest Commission**, **Latest Products**.
2. Setiap produk menampilkan komisi dalam rupiah ("Earn IDR …"), harga, dan nama kreator ("by …").
   Contoh besar komisi yang terlihat berkisar sekitar 20% sampai 70% dari harga.
3. Tekan **Add**: produk menjadi block di toko kita (`lynk.id/pusatku/...`).
4. Pembeli yang membeli lewat halaman toko kita memberi komisi ke akun kita.

> **Waspada:** katalog Affiliate Products juga berisi produk yang meragukan, misalnya film bajakan dengan harga tidak wajar.
> Periksa setiap produk (kreator, isi, harga, ketentuan refund) sebelum ditambahkan dan ditampilkan di pusatku.com.

### 4b. Private Affiliate (dipakai alur Kerjasama pusatku.com)
- Diatur **pemilik produk** di menu Affiliates → *Set Up Private Affiliate*: isi **email** affiliate, pilih produk atau **All Products**, isi **Affiliate Fee (%)**, lalu *Add Affiliate*.
- Affiliate mendapat **URL unik** (*Copy URL*). Pembeli yang mengeklik URL itu diberi cookie **30 hari**; bila membeli produk yang ditetapkan dalam waktu itu, penjualan dikreditkan ke affiliate.
- Di pusatku.com: kreator wajib mendaftarkan email **pusatkusolusiglobal@gmail.com** dengan komisi minimal **30% (digital) / 1% (fisik)**, lalu mengirim URL uniknya lewat halaman Kerjasama.

### 4c. Public Affiliate
- Pemilik produk membuka produknya untuk semua pengguna Lynk.id. Produk masuk katalog Affiliate Products setelah disetujui Lynk.id.
- Relevan bila nanti pusatku.com punya produk sendiri dan ingin dipromosikan orang lain.

---

## 5. Open API Lynk.id

- Base URL: `https://api.lynk.id`
- Autentikasi: header `Authorization: Bearer lynk_sk_...`. Kunci dibuat di Settings → Integrations → API Keys, **hanya tampil sekali**, bisa diberi masa berlaku, maksimal **2 kunci aktif**.
- **Kunci hanya boleh dipakai di server**, tidak di browser atau aplikasi pembeli.
- Batas: baca **60 permintaan/menit**, tulis **30 permintaan/menit** per kunci (jawaban `429 RATE_LIMITED` + `Retry-After`).
- Bentuk jawaban: `request_id`, `status`, `code`, `message`, `data`. Logika sebaiknya berdasarkan `code`.

| Endpoint | Fungsi |
|---|---|
| `GET /v1/blocks` | Daftar block yang tampil dan terbit (bisa dicari dengan `q`, per halaman lewat `cursor`/`next_cursor`). |
| `GET /v1/blocks/{block_id}` | Detail block: deskripsi, varian, add-on, stok, `checkout_mode`. |
| `GET /v1/blocks/{block_id}/slots` | Slot jadwal untuk produk appointment. |
| `GET /v1/payment-methods` | Metode pembayaran dan biayanya. |
| `GET /v1/shipping/...`, `POST /v1/shipping/rates` | Wilayah dan ongkir untuk produk fisik. |
| `POST /v1/checkouts/preview`, `POST /v1/checkouts` | Simulasi harga dan membuat pembayaran di dalam chat (mode `api`). |
| `POST/GET/DELETE /v1/carts...` | Satu tautan keranjang untuk 1–20 produk (berlaku 24 jam). |
| `GET /v1/orders/{order_id}` | Status pesanan (PENDING, PAID, EXPIRED, FAILED). |
| `GET /health` | Status layanan (tanpa kunci). |

Field produk dari `GET /v1/blocks`: `block_id`, `type` (mis. digital, course, event, appointment, support),
`name`, `price`, `original_price`, `price_type`, `min_price`, `image_url`, `requires_shipping`, `checkout_mode`, `checkout_url`.
**Tidak ada field kategori**, jadi pusatku.com membentuk subkategori sendiri.

**Batasan penting:**
- Hanya block milik toko pemilik kunci. **Produk affiliate dari kreator lain tidak dikirim** (terbukti: daftar kosong).
- Block **funnel**, block tersembunyi, dan block yang belum terbit tidak dikirim.
- Mode `link` (bayar di halaman Lynk.id) vs `api` (bayar di dalam chat; harus diizinkan Lynk.id).

**Webhook** (Settings → Integrations → Webhook):
- Event `payment.received` dan `payment.expired`; alamat `localhost` ditolak.
- Verifikasi header `X-Lynk-Signature` = `sha256_hex(str(grandTotal) + str(refId) + str(message_id) + merchant_key)`.
- Parameter UTM pada tautan dikirim balik di `items[].utm_params`.
- Belum dipastikan apakah webhook juga terkirim untuk penjualan produk affiliate.

---

## 6. Penghasilan dan pencairan
- Komisi masuk ke **Earnings** (Payout Settings).
- Penarikan instan membutuhkan **akun terverifikasi** dan **rekening bank** terdaftar.
- Tertulis biaya **5% dari total transaksi** pada halaman Payout.

## 7. Pelacakan (dari mana pembeli datang)
- **UTM Parameters** (Advance Settings) dan tautan bertanda `?utm_source=...` → terlihat di **URL Param Statistics** (PRO).
- **Orders** bisa disaring per sumber (Direct / Affiliate / Auto DM).
- Bisa dipasang **Google Analytics 4**, **Google Tag Manager**, dan **Facebook Pixel**.

## 8. Clip Campaign
- **Creator**: membuat kampanye dan membayar *clipper* per 1.000 views untuk memotong dan mengunggah konten kita (ada saldo, top up, cash out).
- **Clipper**: ikut kampanye orang lain dan dibayar per 1.000 views (contoh tarif yang terlihat Rp1.000–Rp5.000 per 1.000 views, dengan batas jumlah kiriman per platform).
- Bisa dipakai untuk mempromosikan pusatku.com, atau sebagai penghasilan tambahan.

## 9. Fitur PRO lain
Email marketing, WhatsApp Blast, Automate Workflow, custom/external domain, Multi Admin, Follow Up Text, Custom Watermark PDF, Social Proof Notifications, URL Param Statistics.

---

## 10. Cara pusatku.com memakai Lynk.id saat ini

| Bagian | Cara kerja |
|---|---|
| **Katalog Affiliate** | Owner menambah produk di **panel owner → Affiliate (Lynk.id)**: tempel tautan Lynk.id, nama, harga, gambar, subkategori (diketik bebas, subkategori dibuat otomatis dari produk yang ada). |
| **Sinkron API** | `dev/lynk_sync.py` (di server) menarik produk **milik toko sendiri** lewat Open API ke `data/lynk-products.json`. Saat ini kosong karena toko hanya berisi produk affiliate. |
| **Kunci API** | Disimpan di `.env` (diabaikan git), contoh di `.env.example`. Tidak pernah dikirim ke browser. |
| **Tombol beli** | "Beli di Lynk.id ↗" membuka Lynk.id di tab yang sama, supaya tombol Kembali browser/HP kembali ke pusatku.com. |
| **Info penjual** | Kartu dan detail menulis "Dari Lynk.id" (+ nama kreator bila diketahui). |
| **Perlindungan pembeli** | Kotak "Bijak sebelum membeli" dan tombol "Laporkan produk ini" di setiap produk affiliate. |
| **Kerjasama** | Kreator mendaftarkan email pusatku.com sebagai Private Affiliate (komisi minimal 30% digital / 1% fisik) dan mengirim URL uniknya; owner meninjau di panel owner → Kerjasama. |

## 10b. Mencari produk affiliate yang prospeknya bagus

Cara kerja saat owner meminta AI/agen mencarikan produk dari katalog *Affiliate Products* Lynk.id
(owner sudah login di browser; agen hanya membaca sampai owner menyetujui).

**Langkah**
1. Baca katalog dengan tiga urutan: *Top Product*, *Highest Commission*, *Latest Products*.
2. Nilai setiap produk dengan kriteria di bawah, lalu susun **daftar usulan** (nama, kreator, harga, komisi Rp dan %, alasan).
3. **Owner memilih dan menyetujui.** Baru setelah itu agen menekan **Add** di Lynk.id, satu per satu sesuai daftar yang disetujui.
4. Masukkan ke panel owner → Affiliate (nama, tautan, harga, gambar, subkategori, nama kreator).

**Prinsip owner: isi produk lebih penting daripada komisi.**
Komisi kecil tidak apa-apa asal isinya benar-benar "daging" (bermanfaat dan layak dijual).
Komisi hanya dipakai untuk menangkap tanda scam (komisi 90 sampai 100% dari harga).

**Status setiap produk**: *Lolos*, *Cek dulu*, atau *Ditolak*, selalu dengan kolom *Alasan*.
Produk *Lolos* tetap menunggu keputusan owner sebelum menekan *Add*.

**Tahap 1: saringan otomatis dari data katalog** (untuk ribuan produk)
- Data yang tersedia per produk: judul, nama dan username penjual, harga, komisi, label *Top Product*,
  total penjualan (`total_sales`, dalam rupiah), tautan produk, gambar.
- Perkiraan jumlah terjual = total penjualan ÷ harga sekarang (perkiraan, bisa meleset karena diskon atau perubahan harga).
- Tanda isi kemungkinan bagus: dibeli banyak orang (jumlah terjual, bukan sekadar rupiah), penjual punya beberapa produk
  yang sama-sama laku, judul menyebut apa yang didapat (e-book, template, kelas video, jumlah modul).
- Harga wajar untuk produk digital (patokan awal Rp 10 ribu sampai Rp 10 juta; owner bisa mengubah).

**Tahap 2: baca halaman produk** (hanya untuk daftar pendek, pelan dengan jeda)
- Deskripsi menjelaskan isi secara rinci (daftar materi, jumlah halaman/video, contoh isi), bukan hanya promosi.
- Ada profil pembuat yang jelas; ada testimoni atau ulasan bila ditampilkan; ada aturan refund atau garansi.
- Tidak ada janji berlebihan ("pasti kaya", "100 juta dalam 3 bulan") dan tidak mengarahkan bayar di luar Lynk.id.
- Hasil: nilai 1 sampai 5 dan catatan singkat. Penilaian hanya dari halaman penjualan, bukan isi setelah dibeli.

**Hanya produk pengetahuan dan ilmu**
- *Ambil*: kelas online / e-course, e-book / panduan, webinar / workshop (tanggal belum lewat), bimbingan / mentoring,
  template / prompt / preset (boleh tanpa tutorial).
- *Cek dulu*: membership / komunitas (ada yang berisi materi, ada yang hanya grup chat).
- *Tidak diambil*: barang fisik; **aplikasi premium, akun langganan, dan sejenisnya** (mis. Zoom Pro, Lynk.id PRO,
  akses Gemini/ChatGPT, Canva, Netflix); bank konten dan produk "hak jual kembali"; jasa.
- Data katalog tidak menyebut jenis produk: jenis ditebak dari judul, dan dari halaman produk bila ragu.

**Cari penjual terpercaya dulu, baru produknya**
- Syarat penjual: punya **minimal 5 produk**, beberapa sudah laku, produknya rapi (harga wajar, judul jelas, tanpa scam
  atau bajakan), profilnya jelas, dan produknya pengetahuan atau ilmu.
- "5 produk" saja bukan tanda terpercaya: di urutan komisi tertinggi, penjual dengan produk terbanyak justru spam
  (puluhan produk berharga ratusan juta dengan 0 penjualan).
- Nama penjual ("by ...") ada di kartu produk; username ada di tautan produk (`/<username>/<kode>`).
  Dari username, buka profil `lynk.id/<username>` untuk melihat semua produknya.
- Hasil hitungan 1.000 produk teratas (Top Product, Desember 2026): 607 penjual; 68% hanya punya 1 produk di daftar itu,
  dan hanya 26 penjual (4%) yang punya 5 produk atau lebih.

**Produk bagus dengan 0 penjualan: periksa penjualnya**
- Produk yang isinya terlihat daging tetapi belum terjual **tidak langsung ditolak**.
- Buka profil penjual (`lynk.id/<username>`) dan lihat **seluruh produknya**.
- Bila produk-produk di profil itu isinya daging (deskripsi rinci, konsisten, pembuat jelas, tidak ada tanda scam),
  **produk itu diambil** (status *Lolos*, alasan "penjual terpercaya, belum ada penjualan").
- Produk lain dari penjual yang sama ikut dinilai, karena penjual yang bagus kemungkinan punya produk bagus lain.
- Bila profilnya meragukan (produk asal-asalan, harga tidak wajar, banyak judul kosong), produk itu *Ditolak*.

**Tanda scam atau tidak wajar** (*Ditolak*)
- Harga tidak masuk akal untuk produk digital (contoh di katalog: film Rp 6,6 triliun, stiker Rp 1 miliar).
- Komisi 90 sampai 100% dari harga (umpan agar muncul di urutan komisi tertinggi).
- Judul mengajak keluar dari Lynk.id ("link di deskripsi", nomor WhatsApp).
- Judul tidak jelas (tautan Canva, "Produk tidak tersedia", "Produk lain").
- Penjual dengan puluhan produk asal-asalan berharga tinggi dan 0 penjualan.

**Konten bermasalah**
- *Ditolak*: bajakan (film, buku terkenal, karakter milik pihak lain), judi, konten dewasa, pinjol.
- *Ditolak* untuk affiliate: barang fisik besar (tanah, rumah, mobil, ruko); tempatnya di Marketplace.
- *Ditolak*: sudah kedaluwarsa ("Batch ... TUTUP", tanggal acara sudah lewat).
- *Cek dulu*: janji uang berisiko (robot trading, sinyal/indikator, "pasti cuan"),
  dan produk "hak jual kembali" yang dijual ulang banyak penjual (isinya sering sama).

**Anti duplikat** (sudah dijalankan otomatis di panel owner dan katalog)
- Produk dianggap sama bila judulnya sama (tanpa beda huruf besar/tanda baca) atau halaman produknya sama (tanpa parameter `utm_*`).
- Saat menyaring katalog: judul hampir sama dari penjual yang sama (mis. dua versi webinar yang sama) disimpan satu saja,
  yaitu yang penjualannya paling besar.
- Panel owner menolak menyimpan produk duplikat dan menyebut produk yang sudah ada; katalog hanya menampilkan satu.
- Di Kerjasama, tautan yang sudah ada di katalog diberi tanda "sudah ada di katalog".
- Sebelum menekan *Add* di Lynk.id, agen memeriksa daftar block di *My Lynk* dan katalog pusatku.com.

**Seri (Part 1, 2, 3, …)**
- Judul dengan *Part*, *Bagian*, *Vol*, *Episode*, *Modul*, *Chapter*, *Bab*, *Jilid*, *Level*, atau *Seri* + angka dianggap satu seri.
  *Batch* tidak termasuk (itu angkatan kelas, bukan bagian yang saling melengkapi).
- Saat mencari produk, **semua bagian dalam satu seri diusulkan bersama**.
- Katalog memberi label "Seri · N bagian" dan detail produk menampilkan semua bagian beserta bagian yang belum tersedia.
- Panel owner memberi tahu bagian yang belum ada saat menyimpan salah satu part.

## 11. Hal yang perlu diwaspadai
- **Periksa produk sebelum ditambahkan**: katalog Affiliate Products juga berisi produk meragukan.
- **Ketentuan produk berbeda-beda** (mis. tanpa refund): arahkan pembeli membaca deskripsi lengkap di Lynk.id.
- **WhatsApp Blast dan Automate Workflow** memakai API tidak resmi; risiko nomor dibatasi.
- **Kunci API rahasia**: jangan ditulis di kode situs, chat, atau commit. Ganti kunci bila pernah terlihat orang lain (maksimal 2 kunci aktif, jadi bisa diganti tanpa jeda).
- **Harga bisa berubah**: harga yang berlaku selalu harga di halaman Lynk.id.

## 12. Daftar periksa owner
- [ ] Verifikasi akun Lynk.id.
- [ ] Atur rekening di Payout Settings.
- [ ] Tambahkan penanda UTM pada tautan dari pusatku.com (mis. `utm_source=pusatku`) untuk mengukur penjualan dari pusatku.com.
- [ ] Ganti kunci API yang pernah dibagikan, lalu perbarui `.env`.
- [ ] Pertimbangkan PRO bila butuh URL Param Statistics atau custom domain.

## 13. Belum dipastikan
- Tautan Private Affiliate dengan pilihan **All Products**: mengarah ke halaman toko atau bisa ke satu produk tertentu.
- Apakah webhook `payment.received` juga terkirim untuk penjualan produk affiliate.
- Apakah nanti Open API mendukung daftar produk affiliate.
