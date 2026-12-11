# Konsep UI/UX pusatku.com: Hub Utama

pusatku.com adalah **gerbang**, bukan gudang. Halaman utama tidak menampilkan semua item. Tugasnya mengarahkan pengunjung ke tempat yang tepat dalam satu atau dua klik.

---

## 1. Tema visual & gaya desain

| Aspek | Keputusan | Alasan |
|---|---|---|
| Gaya | Netral, banyak ruang kosong, kartu datar dengan garis tipis (tanpa bayangan tebal) | Mudah ditambah konten tanpa terlihat ramai |
| Warna dasar | Putih `#FFFFFF`, biru muda `#EFF6FF` untuk hero & footer, teks biru gelap `#0F1E3D`, garis `#DCE6F5` | Tema biru & putih: bersih dan terpercaya |
| Warna aksen | Satu aksen (`#1D4ED8`, biru) hanya untuk fokus, chip aktif, kotak cari, tombol Kontak, dan logo | Aksen tetap jadi sinyal karena tidak dipakai di mana-mana |
| Warna tipe | Setiap tipe item punya satu warna (lihat bagian 3), tidak ada yang biru | Pengunjung mengenali tipe dari warna, dan warna tipe tidak tertukar dengan aksen |
| Tipografi | Font sistem (`system-ui`). Ukuran: 13 / 15 / 17 / 22 / 44 px | Ringan, tanpa unduhan font |
| Arahan lengkap | Lihat `DESIGN.md` (dial, motif, alasan tiap keputusan) | Sumber arahan desain |
| Grid | Kartu `auto-fill, minmax(260px, 1fr)` | Kolom menyesuaikan layar otomatis, tidak perlu atur ulang saat item bertambah |
| Radius & spasi | Radius 12 px, spasi kelipatan 4 px | Konsisten di semua komponen |
| Mode gelap | Tidak dipakai: situs selalu biru & putih. Bisa ditambah nanti lewat CSS variable | Identitas warna konsisten |

**Prinsip skalabilitas:** semua warna, label, dan ikon tipe diambil dari **satu tabel konfigurasi** (`data.js` → `TYPES`). Menambah tipe baru = menambah satu baris, tanpa mengubah CSS atau HTML.

---

## 2. Arsitektur informasi & struktur home

### Peta situs (subdomain sebagai modul)

```
pusatku.com                 → Hub: cari, diskon, terlaris, katalog
├── toko.pusatku.com        → Produk digital milik sendiri (checkout otomatis)
├── fisik.pusatku.com       → Produk fisik (dikirim ke alamat)
├── jasa.pusatku.com        → Layanan + form konsultasi
├── convert.pusatku.com     → Convert (tukar) mata uang
├── karya.pusatku.com       → Portofolio / studi kasus
└── (modul baru)            → cukup tambah 1 entri di MODULES
```

Aturan: **hub hanya menyimpan ringkasan** (judul, ringkasan, tipe, tautan). Detail, checkout, dan daftar lengkap tinggal di modul masing-masing. Dengan begitu hub tetap ringan walau total item ratusan.

### Urutan seksi halaman home

0. **Banner draf** (selama `site.draft: true`): memberi tahu bahwa isi masih contoh.
1. **Header**: tombol ≡ (menu samping), logo pusatku, tombol Masuk, dan tombol Kontak (setelah `contactUrl` diisi).
2. **Menu samping ≡**: Masuk atau daftar, Beranda, Pintasan (Sedang diskon, Terlaris), Kategori (otomatis dari `TYPES`, dengan jumlah item), dan Tampilan (Terang/Gelap).
3. **Hero ringkas**: "Cari di katalog pusatku" dan kotak pencarian.
4. **Panel rebranding**: teks dari `site.rebrand`.
5. **Sedang diskon** (item dengan `priceWas`) dan **Terlaris** (item dengan `bestseller: true`), maksimal 4 item masing-masing.
6. **Item lainnya**: 9 dulu, lalu tombol "Tampilkan 9 item lagi". Saat difilter, semua item yang cocok ikut tampil. Item habis hanya muncul (abu) saat dicari.
7. **Footer**: pemilik, info usaha (NIB, alamat), tautan modul yang sudah aktif, dan catatan affiliate.

Kartu bisa diklik dan membuka jendela detail berisi foto, deskripsi, harga, dan tombol beli. Daftar item punya tiga state: memuat, gagal dimuat (dengan tombol coba lagi), dan kosong (dengan tombol hapus filter).

Saat pengunjung mencari atau memilih kategori, panel rebranding, Diskon, dan Terlaris disembunyikan supaya halaman langsung fokus ke hasil.

---

## 3. Membedakan tipe item & alur aksi

Jenis dibedakan lewat **teks label dan ikon**, bukan warna (tema satu warna navy). Tombol aksi hanya muncul di jendela detail.

| Tipe | Label | Ikon | Tombol di detail | Ke mana | Catatan UI |
|---|---|---|---|---|---|
| `own` | Produk Digital | unduh | **Beli & unduh** | Checkout di toko.pusatku.com | Tampilkan harga |
| `physical` | Produk Fisik | kotak paket | **Pesan & kirim** | fisik.pusatku.com | Sebutkan varian dan wilayah kirim |
| `partner` | Produk Mitra (multi-toko) | toko | **Beli di toko mitra** | mitra.pusatku.com (pembeli membayar lewat pusatku.com, toko mitra mengirim) | Item menunjuk ke toko lewat `store`. Kartu: "Toko [nama] · Mitra", dan nama toko bisa diklik untuk membuka halaman toko (`?toko=id`) |
| `service` | Jasa | kunci pas | **Tanya jasa ini** | Form / WhatsApp | Harga "mulai dari" |
| `app` | Aplikasi | ponsel | **Satu tombol per platform**: Google Play, App Store, macOS, Windows, Linux, versi web | Toko aplikasi atau situs unduhan, tab baru | Diisi lewat `platforms: [{ os, url }]`. Platform tanpa url tampil "Segera hadir" |
| `convert` | Convert Mata Uang | dua panah | **Ajukan penukaran** | convert.pusatku.com | Tampilkan kurs, biaya, dan jumlah diterima sebelum setuju |
| `affiliate` (khusus owner) | Affiliate | tautan | **Beli di [platform] ↗** atau **Kunjungi situsnya ↗** | Halaman kreator/penyedia (mis. Lynk.id), tab baru, `rel="sponsored"` | Kartu: "Rekomendasi pusatku.com · karya [kreator] di [platform]". Harga: "Harga di [platform]". Detail: catatan komisi. Toko mitra tidak bisa membuat item affiliate |
| `portfolio` | Portofolio | tas kerja | **Baca studi kasus** | karya.pusatku.com | Tanpa harga |

Tombol berubah jadi "Segera hadir" (nonaktif) bila modul tujuannya masih `live: false` atau `url` item kosong.
| *(baru)* | sesuai konfigurasi | sesuai konfigurasi | sesuai konfigurasi | sesuai konfigurasi | Tambah 1 baris di `TYPES` |

Selain tipe, ada **status** opsional yang tampil sebagai label kedua: `Baru`, `Terlaris`, `Promo`, `Habis`. Label status berupa teks garis tepi, jadi tidak tertukar dengan label tipe yang berwarna penuh.

Aturan aksi:
- Tombol utama selalu satu. Kalau perlu tindakan kedua, buat tautan teks, bukan tombol kedua.
- Tautan ke luar pusatku.com selalu memakai ikon ↗ dan membuka tab baru.
- Status `Habis` membuat tombol nonaktif dengan teks "Habis", tapi kartu tetap terlihat.

---

## 4. Komponen agar tetap rapi saat item bertambah

| Masalah saat item banyak | Komponen | Keterangan |
|---|---|---|
| Terlalu banyak pilihan di awal | **Kurasi unggulan** (maks. 6) + **kartu modul** | Pengunjung memilih arah dulu, baru melihat item |
| Susah mencari | **Pencarian instan** (judul, ringkasan, tag) | Di sisi klien cukup sampai ±500 item; lebih dari itu pakai indeks JSON per modul atau Pagefind/Algolia |
| Kategori bertambah | **Chip filter** yang bisa digulir horizontal | Tidak pernah membuat baris baru di mobile |
| Ratusan kartu | **Tampilkan bertahap** (9 + "lebih banyak") | Halaman tetap ringan |
| Sub-kategori | **Tag** di dalam kartu + filter tag di halaman modul | Hub cukup filter tipe; filter detail di modul |
| Hasil kosong | **Empty state** + tombol reset | Tidak pernah layar kosong tanpa penjelasan |
| Konsistensi kartu | **Satu komponen kartu** dengan slot tetap (label, judul, ringkasan 2 baris, meta, tombol) | Teks panjang dipotong, tinggi kartu seragam |
| Navigasi bisa dibagikan | **Filter disimpan di URL** (`?tipe=jasa&q=logo`) | Tautan hasil filter bisa dikirim ke orang lain |

---

## 5. Model data (sumber kebenaran tunggal)

```js
TYPES   = { key: { label, color, action, actionLabel, external } }
MODULES = [ { id, name, desc, url, icon, type } ]
ITEMS   = [ { id, type, title, summary, price, owner, status, tags, url, featured } ]
```

Alur penambahan konten:
- **Item baru** → tambah objek di `ITEMS`.
- **Kategori/tipe baru** → tambah di `TYPES` (chip, warna, label, dan tombol muncul otomatis).
- **Subdomain baru** → tambah di `MODULES`.

Langkah lanjut saat skala besar: pindahkan `data.js` ke file JSON atau headless CMS (mis. Sanity, Directus, atau Google Sheet → JSON), lalu bangun ulang dengan Astro / Next.js. Struktur data tidak perlu berubah.
