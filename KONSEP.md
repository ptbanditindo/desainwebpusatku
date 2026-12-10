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
pusatku.com              → Hub: cari, kurasi, pintu masuk modul
├── toko.pusatku.com     → Produk digital milik sendiri (checkout otomatis)
├── mitra.pusatku.com    → Produk reseller
├── jasa.pusatku.com     → Layanan + form konsultasi
├── karya.pusatku.com    → Portofolio / studi kasus
├── rekomendasi.pusatku.com → Daftar affiliate (atau /rekomendasi)
└── (modul baru)         → cukup tambah 1 entri di MODULES
```

Aturan: **hub hanya menyimpan ringkasan** (judul, ringkasan, tipe, tautan). Detail, checkout, dan daftar lengkap tinggal di modul masing-masing. Dengan begitu hub tetap ringan walau total item ratusan.

### Urutan seksi halaman home

0. **Banner draf** (selama `site.draft: true`): memberi tahu bahwa isi masih contoh.
1. **Header**: logo, tautan ke bagian halaman, tombol kontak (muncul setelah `contactUrl` diisi).
2. **Hero rata kiri**: "Katalog [nama Anda]", satu kalimat tentang Anda, lalu kolom pencarian dengan label terlihat.
3. **Chip filter tipe**: Semua · Produk Saya · Reseller · Jasa · Affiliate · Portofolio (dibuat otomatis dari `TYPES`, dengan jumlah item).
4. **Direktori modul**: satu baris per subdomain berisi titik warna, nama, alamat subdomain, deskripsi, dan tautan masuk. Modul dengan `live: false` tampil "Segera hadir".
5. **Pilihan saya**: maksimal 6 item `featured: true`, kartu lebih lebar dengan latar biru muda.
6. **Item lainnya**: grid item yang bukan pilihan, 9 dulu lalu tombol "Tampilkan 9 item lagi". Saat difilter, semua item yang cocok ikut tampil.
7. **Footer**: tautan modul yang sudah aktif, catatan transparansi affiliate.

Daftar item punya tiga state: memuat, gagal dimuat (dengan tombol coba lagi), dan kosong (dengan tombol hapus filter).

Saat pengunjung mengetik di pencarian atau memilih chip, seksi Modul & Unggulan disembunyikan dan halaman langsung fokus ke hasil.

---

## 3. Membedakan tipe item & alur aksi

| Tipe | Label | Warna | Tombol utama | Ke mana | Catatan UI |
|---|---|---|---|---|---|
| `own` | Produk Saya | Hijau | **Beli & unduh** | Checkout di toko.pusatku.com | Tampilkan harga |
| `reseller` | Reseller | Cyan tua | **Lihat produk mitra** | Halaman detail di mitra.pusatku.com | Tulis nama pemilik produk ("oleh …") |
| `service` | Jasa | Ungu | **Tanya jasa ini** | Form / WhatsApp | Harga "mulai dari" |
| `affiliate` | Affiliate | Amber | **Kunjungi situsnya ↗** | Situs eksternal, tab baru, `rel="sponsored"` | Ikon ↗ + teks kecil "tautan affiliate" |
| `portfolio` | Portofolio | Slate | **Baca studi kasus** | karya.pusatku.com | Tanpa harga |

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
