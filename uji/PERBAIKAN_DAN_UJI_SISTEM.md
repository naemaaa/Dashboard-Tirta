# Perbaikan dan Pengujian Sistem Dashboard TIRTA

Berkas kerja untuk Antigravity. Kode yang diperiksa: repo `Dashboard-Tirta`, commit `52da832` (6 Desember 2026). Nomor baris mengikuti commit itu.

## 1. Tugas

1. Kerjakan perbaikan pada Bagian 4 sesuai urutan P1, P2, P3.
2. Jalankan pengujian pada Bagian 5. Yang diuji hanya sistem ini, bukan Power BI.
3. Isi hasilnya pada `uji/HASIL_UJI_SISTEM.md` dengan format Bagian 6.

Berkas pendamping (salin ke folder `uji/` di repo):

| Berkas | Isi |
|---|---|
| `angka_acuan.csv` | 3.792 kombinasi komoditas, minggu (W27-W39), wilayah, dan jenis responden. Dihitung terpisah dari form survei yang ID-nya sudah benar. |
| `uji_angka.mjs` | Skrip yang membandingkan hasil hitung sistem dengan `angka_acuan.csv`. |

## 2. Aturan yang tidak boleh dilanggar

1. **Jangan mengubah `angka_acuan.csv`, `uji_angka.mjs`, atau toleransinya supaya uji lolos.** Kalau ada angka yang dianggap salah, laporkan.
2. **Jangan mengarang data.** Kalau data kosong, tampilkan "–", bukan 0 dan bukan angka pengganti.
3. **Kilogram dan liter tidak boleh dijumlahkan atau dikonversi satu sama lain.** Kilogram boleh menjadi ton. Liter tetap liter.
4. Kata "ekor" pada kolom satuan dibaca sebagai kilogram. Ini kesepakatan survei. Jangan memakai faktor berat per ekor.
5. Jangan mengubah nilai volume dan harga yang diisi responden.
6. Jangan menulis nama usaha, narasumber, alamat, telepon, kata sandi, atau kunci API di kode, log, tangkapan layar, maupun hasil uji.
7. Kerjakan di branch baru. Buat satu commit untuk setiap masalah. Jangan push, merge, atau deploy sebelum pemilik repo setuju.
8. Master Database tidak boleh masuk Git. Folder `scratch/` belum ada di `.gitignore`, jadi tambahkan dulu.
9. Status "Sesuai" hanya ditulis bila ujinya sudah dijalankan dan ada buktinya. Kalau belum, tulis "Belum dijalankan".

Halaman Early Warning di luar cakupan berkas ini.

## 3. Keadaan awal

Hasil `uji_angka.mjs` sebelum dan sesudah dua perbaikan utama. Perbaikannya sudah dicoba pada salinan kode, belum di repo.

| Keadaan | Volume cocok | Harga cocok |
|---|---|---|
| Data di repo saat ini | 3.281 dari 3.792 | 2.298 dari 2.980 |
| Setelah ID dibetulkan (M01) | 3.705 dari 3.792 | 2.492 dari 2.980 |
| Setelah ID dibetulkan dan pembulatan dihapus (M01 + M02) | **3.792 dari 3.792** | **2.980 dari 2.980** |

## 4. Daftar masalah dan perbaikannya

### P1. Membuat angka salah atau membuka data pribadi

#### M01. Laporan hilang karena ID responden salah

- **Masalah:** di sheet `qRaw` Master Database, 15 dari 154 lembar form memuat ID yang bukan miliknya. Sheet `laporan_ringkasan` hanya menyimpan satu baris per ID, minggu, dan komoditas, sehingga sebagian laporan hilang sebelum sampai ke sistem.
- **Dampak:** volume masuk Beras Medium I W27-W39 menjadi 1.049,35 ton, seharusnya 1.168,85 ton.

| Berkas | Lembar | ID yang tertulis | ID yang benar |
|---|---|---|---|
| PB_B Kulonprogo | KP001 | KP008 | KP001 |
| PB_B Kulonprogo | KP018 | sebagian KP010 | KP018 |
| PB_B Kulonprogo | KP020 | KP012 | KP020 |
| PB_B Sleman | SL015 | sebagian SL001 dan SL002 | SL015 |
| PB_B Sleman | SL018 | sebagian SL007 | SL018 |
| PROD_B Bantul | BT005, BT006, BT007, BT008, BT009, BT010, BT011 (7 lembar) | BT004 | sama dengan nama lembar |
| PROD_B Gunungkidul | GK007 | sebagian GK006 | GK007 |
| PROD_B Gunungkidul | GK008 | GK005 | GK008 |
| PROD_B Kulonprogo | KP009 | sebagian KP09 (salah ketik) | KP009 |

- **Bagian pemilik data:** membetulkan ID di Master Database OneDrive, lalu menyegarkan semua query. Antigravity tidak mengubah Master.
- **Bagian Antigravity:** tambahkan pemeriksaan pada `scripts/compile_master_database.mjs`. Bandingkan `ID_Source` dengan kode di akhir `SourceSheet` pada `qRaw`. Kalau berbeda, hentikan kompilasi dan tampilkan nama lembar serta kedua ID. Jalankan hanya di skrip lokal karena `qRaw` terlalu besar untuk fungsi Vercel yang dibatasi 60 detik.
- **Jangan** membetulkan ID secara diam-diam di kode.
- **Selesai bila:** Master lama ditolak dengan daftar 15 lembar di atas, dan Master yang sudah benar lolos.
- **Untuk menguji sebelum Master OneDrive dibetulkan:** minta pemilik repo menaruh Master yang ID-nya sudah benar di `scratch/Master Database.xlsx`, lalu jalankan `node scripts/compile_master_database.mjs`. Jangan pakai `npm run sync` karena berkas itu akan tertimpa unduhan OneDrive.

#### M02. Volume dibulatkan sebelum dihitung

- **Lokasi:** `src/services/masterCompiler.js`, semua `normMasuk`, `normKeluar`, `normStok`, dan `normVol` yang memakai `.toFixed(2)`.
- **Masalah:** setiap laporan dibulatkan ke 0,01 ton (10 kg) saat kompilasi. Sebanyak 860 dari 7.265 baris volume masuk berubah, dan harga tertimbang ikut bergeser.
- **Perbaikan:** simpan nilai tanpa pembulatan, atau minimal 6 desimal. Pembulatan hanya dilakukan saat ditampilkan.
- **Selesai bila:** `uji_angka.mjs` cocok seluruhnya dengan Master yang ID-nya benar.

#### M03. Ton dan liter terjumlah di halaman Peta Arus

- **Lokasi:** `src/calculations/flowMatrixCalculations.js` (`calculateGeospatialFlows`), serta `flowVol` dan `filterFlows` di `src/hooks/useCalculations.js`.
- **Masalah:** saat "Semua Komoditas" dipilih, liter minyak goreng dijumlahkan dengan ton lalu diberi label "Ton". Terlihat di website pada W49: koridor Semarang-Kota Yogyakarta tampil **"31.690 Ton"**, dan total rute **"62.809,25 Ton"**.
- **Perbaikan:** pisahkan rute, total, Top 5, dan pangsa luar DIY menurut satuan. Kalau "Semua Komoditas" dipilih, minta pengguna memilih Ton atau Liter, dengan Ton sebagai pilihan awal.
- **Masalah terkait:** pada pilihan yang sama, kartu neraca tetap menghitung Beras Medium I (`safeKomoditas`). Kartu dan peta harus memakai pilihan yang sama. Kalau tidak bisa dihitung, tampilkan "–".
- **Selesai bila:** tidak ada angka gabungan ton dan liter di kartu, peta, daftar rute, teks analisis, dan ekspor.

#### M04. Data contoh masih bisa tampil sebagai data survei

- **Lokasi:**
  - `src/store/useDashboardStore.js:66`, data awal memakai `generateMasterDataset()`.
  - `src/services/excelService.js:171`, dipakai saat semua sumber gagal.
  - `src/services/excelService.js:473-478`, **sheet kosong pada Excel yang diunggah diisi data contoh**, sehingga data asli tercampur data contoh.
- **Masalah:** tangkapan dashboard pada laporan kajian memakai angka dari data contoh ini.
- **Perbaikan:** hapus `generateMasterDataset()` dari ketiga jalur itu. Data awal dikosongkan. Kalau semua sumber gagal, tampilkan pesan "Data gagal dimuat" dan tombol coba lagi. Kalau sheet wajib kosong, tolak berkas dan sebutkan nama sheetnya. Untuk templat Excel, buat hanya judul kolom.
- **Selesai bila:** `generateMasterDataset` tidak dipakai di `src/` maupun `api/`, dan tidak ada angka yang tampil saat jaringan dimatikan dan cache dikosongkan.

#### M05. Nama responden terbuka untuk umum

- **Lokasi:** `public/data/masterDatabase.json`, `src/services/masterCompiler.js:416-417`, dan `api/sync-onedrive.js`.
- **Masalah:** JSON yang bisa dibuka tanpa login memuat nama usaha untuk 186 entri dan nama narasumber untuk 119 entri. Repo juga publik. Kata sandi pada `PasswordModal.jsx` hanya diperiksa di browser, jadi tidak melindungi data tersebut.
- **Perbaikan:** keluarkan `nama_narasumber` dan nama usaha dari JSON, respons API, dan ekspor. Tampilkan kode responden saja. Kalau nama tetap dibutuhkan, simpan di server dengan pemeriksaan login di server.
- **Perlu keputusan pemilik:** nama tersebut masih ada di riwayat Git. Jangan menulis ulang riwayat tanpa izin. Sarankan menjadikan repo privat lebih dulu.
- **Selesai bila:** nama responden tidak ditemukan di respons API, berkas JSON, hasil `npm run build`, dan berkas ekspor.

### P2. Menyesatkan pembaca

#### M06. Minggu yang datanya belum lengkap tampil sebagai penurunan

- **Lokasi:** `pickLatestPeriode` di `src/store/useDashboardStore.js:23`, `src/hooks/useCalculations.js`, dan `src/services/aiService.js:341`.
- **Masalah:** halaman awal memilih minggu terakhir yang ada isinya. W49 baru berisi 7 ton, tetapi sistem menulis "Kontraksi (-87,4%)" dan "Distribusi melambat".
- **Perbaikan:** hitung jumlah pelapor setiap minggu. Kalau di bawah 80% dari median delapan minggu sebelumnya, beri tanda "Data belum lengkap", jangan jadikan pilihan awal, dan tampilkan perubahannya sebagai "–". Simpan angka 80% sebagai satu konstanta. Batas ini usulan, jadi konfirmasikan kepada pemilik.
- **Selesai bila:** jumlah pelapor tampil di dekat kartu utama, dan W49 pada data 6 Desember tidak lagi disebut penurunan pasokan.

#### M07. Perubahan mingguan salah saat beberapa minggu dipilih

- **Lokasi:** `src/hooks/useCalculations.js`, `lastSelectedPeriode`, `prevPeriodObj`, dan `deltas`.
- **Masalah:** rata-rata beberapa minggu dibandingkan dengan satu minggu saja. Minggu acuannya mengikuti urutan klik, bukan urutan tanggal. Minggu sebelumnya juga diambil dari minggu terdekat yang ada datanya, yang belum tentu tepat satu minggu sebelumnya.
- **Perbaikan:** urutkan pilihan menurut tanggal. Kalau lebih dari satu minggu dipilih, perubahan tampil "–". Kalau minggu tepat sebelumnya tidak ada, tampilkan "–".
- **Selesai bila:** memilih W27 lalu W30, atau W30 lalu W27, memberi tampilan yang sama.

#### M08. Kualitas data memakai angka karangan

- **Lokasi:** `src/calculations/qualitySlaCalculations.js`.
- **Masalah:** kombinasi tanpa data diberi nilai 98%. Ada nilai pengganti 180, 36, 18, `0.98`, `0.97`, 98,5, dan 97,5. Jumlah responden terdaftar juga ditulis tetap 180. Halaman Kualitas Data tidak ada di menu, tetapi fungsinya masih dipanggil.
- **Perbaikan:** tampilkan "–" untuk kombinasi tanpa data dan keluarkan dari rata-rata. Ambil jumlah responden dari data. Kalau halaman ini tidak dipakai, hapus halaman beserta fungsinya.
- **Selesai bila:** semua angka tersebut hilang dari kode.

#### M09. Lokasi di peta diacak

- **Lokasi:** `findGeoNode` di `src/data/seedData.js:73`.
- **Masalah:** nama tempat yang tidak dikenal diberi koordinat acak. Ada 111 dari 163 nama tempat dan 1.530 baris yang terdampak. Contohnya "Gunung Kidul" (231 baris), "Wonosari" (225), dan "Temanggung" (148). Pencocokan sebagian kata juga terlalu longgar, misalnya "Jawa" dibaca sebagai Jawa Timur.
- **Perbaikan:** buat satu tabel nama alias dan koordinat yang benar. Pakai tabel yang sama untuk peta, Top 5, dan penentuan dalam atau luar DIY. Nama yang tetap tidak dikenal tidak digambar di peta, tetapi volumenya ditampilkan sebagai "Lokasi belum dipetakan".
- **Selesai bila:** tidak ada koordinat dari hash, dan "Gunung Kidul", "Gunungkidul", serta "Wonosari" berada di kabupaten yang sama.

#### M10. Rincian asal dan tujuan dibuang tanpa keterangan

- **Lokasi:** `unitMultiplier`, `classifyPlace`, serta bagian arus masuk dan keluar di `src/services/masterCompiler.js`.
- **Masalah:** pada Master yang ID-nya benar, 8 rincian bersatuan "Ekor" dibuang, padahal kesepakatannya dibaca kg. Ada juga 64 rincian tanpa asal dan 42 tanpa tujuan yang dibuang, sehingga pangsa luar DIY dihitung dari sebagian data saja. Tempat asal yang tidak dikenal langsung dianggap luar DIY.
- **Perbaikan:**
  - Baca "ekor" sebagai kg.
  - Simpan asal atau tujuan yang kosong sebagai "Tidak disebut" dan yang tidak dikenal sebagai "Belum pasti". Jangan dimasukkan ke dalam atau luar DIY.
  - Satuan "liter" pada komoditas kg (16 rincian), "drigen", dan isian berupa angka harga tetap tidak dihitung, tetapi jumlahnya harus ditampilkan di halaman Metadata.
  - Tampilkan persentase volume ringkasan yang tercakup oleh rincian.
- **Selesai bila:** jumlah baris masuk = dihitung + ditandai + tidak dihitung, dan ketiganya terlihat di Metadata.

#### M11. Teks analisis tidak sesuai dengan angka

- **Lokasi:** `src/services/aiService.js:285-365`.
- **Masalah:** pada W49, teks menulis "Perubahan terbesar tercatat di Kota Yogyakarta (+0 Ton)", padahal wilayah lain turun puluhan ton. Penyebabnya, wilayah diurutkan dari kenaikan tertinggi, bukan perubahan terbesar. Kalimat "Tidak terdeteksi guncangan harga" juga tetap muncul saat harga berubah 7,5%.
- **Perbaikan:** urutkan menurut nilai mutlak perubahan. Setiap kalimat harus bergantung pada angkanya. Kalau data belum lengkap atau kosong, tulis "Belum cukup data".
- **Selesai bila:** semua kalimat diuji untuk keadaan naik, turun, tetap, kosong, dan data belum lengkap.

### P3. Perapian

| Kode | Lokasi | Masalah | Perbaikan |
|---|---|---|---|
| M12 | `coreCalculations.js`, `formatters.js` | Data kosong tampil sebagai 0 atau "Rp 0". | Kembalikan `null`, lalu tampilkan "–". Nilai nol yang benar-benar dilaporkan tetap tampil 0. |
| M13 | `priceMarginMatrixCalculations.js:182` | Komoditas tanpa volume diberi volume 10. | Hapus nilai pengganti. |
| M14 | `priceMarginMatrixCalculations.js:247` | Aturan minimal 3 responden tidak pernah berjalan karena `nResponden` tidak diisi. | Isi `nResponden` dan tampilkan jumlahnya. Kalau wilayah yang memenuhi kurang dari dua, tampilkan "–". |
| M15 | `priceMarginMatrixCalculations.js`, fungsi wilayah dan margin tertinggi | Saat data kosong, hasilnya "Kota Yogyakarta" dan "Bawang Merah". | Tampilkan "–". |
| M16 | `trendAntarwaktuCalculations.js:74`, `Tab3HargaMarjin.jsx:226` | Garis acuan Rp13.500 dipakai untuk semua komoditas. | Hapus, atau pakai acuan per komoditas yang sumbernya jelas. |
| M17 | `masterCompiler.js:424` | Responden tanpa volume ditulis "1.5". | Tampilkan "–". |
| M18 | `masterCompiler.js`, `RUMUS_DASHBOARD_TIRTA.md` | Rumus selisih menyebut susut, tetapi nilai susut selalu diisi 0. | Ambil susut dari form, atau tulis rumusnya sebagai masuk dikurangi keluar. Minta keputusan pemilik. |
| M19 | `api/sync-onedrive.js` | Alamat unduhan dapat diganti siapa saja melalui `?url=`, dan `action=sync` bisa dipanggil tanpa batas. | Hapus parameter `url` dan batasi permintaan sinkronisasi. |
| M20 | `Tab4TrenAntarwaktu.jsx` | Hanya ada 15 warna untuk 18 komoditas bersatuan ton, sehingga warna berulang. | Tampilkan maksimal 8 garis, sisanya melalui pilihan. |

## 5. Pengujian sistem

Kerangkanya sama dengan pengujian dashboard Power BI, yaitu validasi data, verifikasi angka, dan *black-box testing*. Semua langkahnya dijalankan di sistem ini.

### 5.1 Rancangan

| Kode | Pengujian | Pembanding | Sifat | Kriteria |
|---|---|---|---|---|
| U1 | Rekonsiliasi pemuatan | Jumlah baris Master dan JSON | Syarat lolos | Setiap baris berstatus dihitung, ditandai, atau tidak dihitung. Tidak ada yang hilang tanpa status. |
| U2 | Kasus uji aturan | Bagian 5.2 | Syarat lolos | Semua kasus sesuai. |
| U3 | Pencocokan menyeluruh | `angka_acuan.csv` | Syarat lolos | Volume 3.792 dari 3.792 dan harga 2.980 dari 2.980. |
| U4 | Audit dua arah | Form Excel asli | Syarat lolos | 20 laporan dari form ditemukan di sistem, dan 20 laporan dari sistem ditemukan di form, dengan nilai sama. Dijalankan bersama pemilik data. |
| U5 | Verifikasi angka di layar | Bagian 5.3 | Syarat lolos | Semua angka sama menurut pembulatan layar. |
| U6 | *Black-box testing* | Bagian 5.4 | Syarat lolos | Semua kasus wajib sesuai. |
| U7 | Kecocokan ringkasan dan rincian | Total `laporan_ringkasan` dan arus | Deskriptif | Persentase dan penyebab bedanya dilaporkan. |
| U8 | Waktu muat dan sinkronisasi | - | Deskriptif | Lima kali percobaan. Laporkan median dan waktu terlama. |

Perintah U3:

```
node uji/uji_angka.mjs public/data/masterDatabase.json uji/angka_acuan.csv
```

Simpan hasil U1 sampai U3 sebelum dan sesudah perbaikan. Tambahkan U2 sebagai uji otomatis, misalnya dengan `node --test`.

### 5.2 Kasus uji aturan (U2)

| Kode | Masukan | Hasil yang diharapkan |
|---|---|---|
| R01 | Dua lembar memakai satu ID | Kompilasi berhenti dan menyebut kedua lembar |
| R02 | ID sama, satu PB dan satu Produsen | Tetap dihitung sebagai dua responden |
| R03 | 1.234 kg | Disimpan 1,234 ton |
| R04 | 4 kg | Tidak berubah menjadi 0 |
| R05 | Rincian daging ayam 50 "Ekor" | 0,05 ton |
| R06 | Minyak goreng 100 dengan label "kg" | 100 liter |
| R07 | Beras 100 dengan label "liter" | Tidak dihitung dan tercatat di Metadata |
| R08 | Asal kosong | "Tidak disebut", tidak masuk dalam maupun luar DIY |
| R09 | Asal "Gunung Kidul" | Kab. Gunungkidul, dalam DIY |
| R10 | Asal "Temanggung" | Luar DIY dengan koordinat Temanggung |
| R11 | Harga kosong, volume terisi | Volume dihitung, harga tidak ikut rata-rata |
| R12 | Volume 0, stok terisi | Stok tetap dihitung |
| R13 | Semua data kosong | Hasil `null`, layar "–" |
| R14 | Sheet `arus_masuk` kosong pada Excel unggahan | Berkas ditolak, tidak diisi data contoh |
| R15 | Tanggal di luar kalender | Tidak dihitung dan tercatat |

### 5.3 Angka kunci di layar (U5)

Semua wilayah dan semua responden, kecuali disebut lain. Berlaku setelah M01 dan M02 selesai. Harga memakai rumus sistem, yaitu tertimbang volume masuk untuk baris yang kedua harganya terisi.

| Komoditas | Minggu | Pilihan | Masuk | Keluar | Selisih | Harga beli | Harga jual | Margin |
|---|---|---|---|---|---|---|---|---|
| Beras Medium I | W34 | Seluruh DIY | 89,50 ton | 88,88 ton | 0,62 ton | Rp13.426 | Rp14.135 | Rp709 (5,0%) |
| Beras Medium I | W39 | Seluruh DIY | 87,25 ton | 88,05 ton | -0,80 ton | Rp13.697 | Rp14.536 | Rp839 (5,8%) |
| Beras Medium I | W39 | Kulon Progo | 50,00 ton | 49,00 ton | 1,00 ton | Rp12.986 | Rp13.986 | Rp1.000 (7,2%) |
| Beras Medium II | W39 | Seluruh DIY | 97,64 ton | 96,92 ton | 0,72 ton | Rp13.508 | Rp14.394 | Rp887 (6,2%) |
| Beras Medium II | W28 | Sleman, PB | 20,55 ton | 14,55 ton | 6,00 ton | Rp12.546 | Rp13.530 | Rp984 (7,3%) |
| Beras Super II | W38 | Seluruh DIY | 54,96 ton | 55,16 ton | -0,20 ton | Rp14.585 | Rp15.216 | Rp631 (4,1%) |
| Bawang Merah | W39 | Seluruh DIY | 160,45 ton | 158,12 ton | 2,33 ton | Rp20.319 | Rp23.643 | Rp3.324 (14,1%) |
| Cabai Rawit Merah | W39 | Seluruh DIY | 12,40 ton | 12,40 ton | 0,00 ton | Rp56.348 | Rp61.865 | Rp5.517 (8,9%) |
| Gula Pasir Lokal | W39 | Seluruh DIY | 318,55 ton | 236,60 ton | 81,95 ton | Rp15.960 | Rp16.821 | Rp861 (5,1%) |
| Minyak Goreng Curah | W39 | Seluruh DIY | 40.660 liter | 39.715 liter | 945 liter | Rp18.366 | Rp19.029 | Rp663 (3,5%) |

Volume W27-W39, semua wilayah dan responden:

| Komoditas | Masuk | Keluar |
|---|---|---|
| Bawang Merah | 1.949,59 ton | 1.933,12 ton |
| Bawang Putih | 2.596,00 ton | 2.336,50 ton |
| Beras Bawah I | 145,47 ton | 138,93 ton |
| Beras Bawah II | 119,60 ton | 119,60 ton |
| Beras Medium I | 1.168,85 ton | 1.159,00 ton |
| Beras Medium II | 1.284,65 ton | 1.233,94 ton |
| Beras Super I | 453,89 ton | 403,76 ton |
| Beras Super II | 664,62 ton | 662,92 ton |
| Cabai Merah Besar | 28,37 ton | 28,37 ton |
| Cabai Merah Keriting | 324,00 ton | 323,38 ton |
| Cabai Rawit Hijau | 72,58 ton | 72,58 ton |
| Cabai Rawit Merah | 168,70 ton | 168,70 ton |
| Daging Ayam Ras | 992,17 ton | 969,78 ton |
| Daging Sapi Has Dalam | 278,97 ton | 279,04 ton |
| Daging Sapi Has Luar | 71,59 ton | 71,63 ton |
| Gula Pasir Lokal | 4.099,74 ton | 3.039,84 ton |
| Gula Pasir Premium | 185,42 ton | 176,37 ton |
| Minyak Goreng Curah | 535.872 liter | 506.447 liter |
| Minyak Goreng Kemasan | 254.138 liter | 238.902 liter |
| Telur Ayam Ras | 861,78 ton | 773,52 ton |

### 5.4 *Black-box testing* (U6)

Pilihan bawaan bila tidak disebut: Beras Medium I, W39, semua wilayah, semua responden.

| Kode | Kelompok | Langkah | Hasil yang diharapkan | Wajib |
|---|---|---|---|---|
| A01 | Membuka sistem | Buka website dengan cache kosong | Data tampil tanpa galat dan tanpa data contoh | Ya |
| A02 | Membuka sistem | Lihat keadaan awal | Minggu awal adalah minggu terakhir yang lengkap, disertai jumlah pelapor | Ya |
| A03 | Membuka sistem | Matikan jaringan, kosongkan cache, muat ulang | Pesan gagal dan tombol coba lagi, tanpa angka | Ya |
| B01 | Navigasi | Buka Ringkasan, Detail Arus, Harga & Marjin, Tren, Peta Arus, Early Warning, dan Metadata | Semua halaman terbuka | Ya |
| B02 | Navigasi | Pindah halaman sebelum selesai dimuat | Halaman terakhir yang ditekan terbuka | Tidak |
| C01 | Penyaring | Pilih 20 komoditas satu per satu | 18 bersatuan ton dan 2 bersatuan liter, angka sesuai acuan | Ya |
| C02 | Penyaring | Pilih W27 sampai W39 satu per satu | Angka sesuai acuan | Ya |
| C03 | Penyaring | Pilih lima wilayah satu per satu | Jumlah volume lima wilayah sama dengan seluruh DIY | Ya |
| C04 | Penyaring | Pilih PB, lalu Produsen | Jumlah volume keduanya sama dengan semua responden | Ya |
| C05 | Penyaring | Pilih W27 lalu W30, kemudian ulangi dengan urutan terbalik | Hasil sama, rata-rata per minggu, perubahan "–" | Ya |
| C06 | Penyaring | Pindah halaman setelah memilih penyaring | Pilihan terbawa | Ya |
| C07 | Penyaring | Tekan Reset | Kembali ke keadaan awal | Tidak |
| D01 | Ringkasan | Cocokkan kartu dengan Bagian 5.3 | Sama | Ya |
| D02 | Ringkasan | Hitung selisih secara manual | Masuk dikurangi keluar | Ya |
| E01 | Detail Arus | Jumlahkan kolom wilayah pada matriks | Sama dengan kolom total | Ya |
| E02 | Detail Arus | Lihat pangsa dalam dan luar DIY | Total 100% bersama "Tidak disebut" dan "Belum pasti" | Ya |
| F01 | Harga & Marjin | Cocokkan harga dan margin dengan Bagian 5.3 | Sama | Ya |
| F02 | Harga & Marjin | Pilih minyak goreng | Semua satuan harga Rp/liter | Ya |
| F03 | Harga & Marjin | Lihat disparitas wilayah | Jumlah responden tampil, aturan minimal 3 berjalan | Tidak |
| G01 | Tren | Cocokkan W27 sampai W39 dengan acuan | Sama | Ya |
| G02 | Tren | Arahkan kursor ke setiap titik | Isi tooltip sama dengan tabel | Tidak |
| H01 | Peta Arus | Pilih Semua Komoditas | Ton dan liter terpisah | Ya |
| H02 | Peta Arus | Periksa 10 rute terbesar | Lokasi benar, tidak ada koordinat acak | Ya |
| I01 | Teks analisis | Baca semua kotak pada lima pilihan berbeda | Setiap angka dan arah perubahan sama dengan kartu | Ya |
| I02 | Teks analisis | Pilih minggu yang belum lengkap | Tertulis "Data belum lengkap", bukan penurunan | Ya |
| J01 | Kasus tepi | Pilih Beras Medium I, W39, Kota Yogyakarta, Produsen | "–" tanpa galat bila tidak ada laporan | Ya |
| J02 | Kasus tepi | Pilih Daging Ayam Ras, W39, Bantul, Produsen | Volume 0,45 ton dan harga beli "–" karena tidak dilaporkan | Ya |
| K01 | Ekspor | Ekspor setiap halaman | Nilai sama dengan layar, desimal dan satuan benar | Ya |
| L01 | Kerahasiaan | Cari nama responden di respons API, JSON, hasil build, dan ekspor | Tidak ditemukan | Ya |
| L02 | Kerahasiaan | Panggil API dengan parameter `url` | Parameter diabaikan | Ya |
| S01 | Sinkronisasi | Tekan Sinkronkan Data | Waktu pembaruan berubah dan angka sama dengan Master | Ya |
| S02 | Sinkronisasi | Unggah Excel dengan satu sheet kosong | Ditolak dengan nama sheet | Ya |
| N01 | Tampilan | Buka di lebar 1366 px dan 390 px | Tidak ada teks terpotong atau bertumpuk | Tidak |

## 6. Format laporan hasil

Buat `uji/HASIL_UJI_SISTEM.md`:

```
Commit yang diuji:
Tanggal Master Database:
Peramban dan perangkat:

| Kode | Hasil yang tampil | Status | Bukti | Catatan |
Status: Sesuai / Tidak sesuai / Belum dijalankan

| Masalah | Yang diubah | Berkas | Commit | Uji ulang |
| Yang belum selesai | Alasan | Butuh keputusan siapa |
```

Kalau hasil awal tidak sesuai lalu diperbaiki, simpan kedua hasilnya. Jangan menghapus hasil awal.

## 7. Perlu keputusan pemilik

1. Pembetulan ID pada Master Database OneDrive (M01).
2. Repo dijadikan privat dan penanganan nama responden di riwayat Git (M05).
3. Batas 80% untuk menandai minggu yang belum lengkap (M06).
4. Susut diambil dari form atau dihapus dari rumus (M18).
5. Persetujuan push, merge, dan deploy.

Setelah sistem diperbaiki, tangkapan dashboard dan tabel pada laporan kajian yang memakai data contoh perlu diganti.
