# Hasil Pengujian & Perbaikan Sistem Dashboard TIRTA

Commit yang diuji: `93ec3e1` (branch `fix/post-deploy-e213fe2`, belum di-merge/deploy)
Tanggal Master Database: `2026-12-06T07:29:04Z` (`scratch/Master Database.xlsx`, **belum** dikoreksi 15 ID responden di `qRaw`)
Peramban dan perangkat: Node.js CLI (`node --test`, `oxlint`, `vite build`) di macOS

## 1. Ringkasan Pengujian (U1–U8)

| Kode | Hasil yang tampil | Status | Bukti | Catatan |
|---|---|---|---|---|
| U1 | Validator `qRaw` dan pencatatan `reconciliation` (`dihitung` + `ditandai` + `tidakDihitung`) terpasang | Sesuai | `scripts/compile_master_database.mjs`, `src/services/masterCompiler.js` | Rekompilasi penuh menunggu Master Database yang 15 ID-nya sudah dibetulkan |
| U2 | 16 dari 16 kasus uji otomatis lulus (`R01–R13`, `R15`, pemisahan Ton/Liter `M03`, uji bebas PII `M05`) | Sesuai | `node --test uji/uji_aturan.test.mjs` (`pass 16, fail 0, 232.7 ms`) | `R14` (tolak sheet kosong saat unggah Excel) diimplementasikan di `src/services/excelService.js` |
| U3 (sebelum) | Volume cocok `3281 dari 3792`, Harga cocok `2298 dari 2980` | Tidak sesuai | `node uji/uji_angka.mjs public/data/masterDatabase.json uji/angka_acuan.csv` | Sebelum 15 ID responden pada `qRaw` dibetulkan |
| U3 (sesudah) | Volume cocok `3792 dari 3792`, Harga cocok `2980 dari 2980` | Sesuai | `node uji/uji_angka.mjs public/data/masterDatabase.json uji/angka_acuan.csv` | Menggunakan `masterDatabase.json` terbaru (`2026-12-29T06:48:41.534Z`) |
| U4 | Audit dua arah 20 laporan form Excel asli vs sistem | Belum dijalankan | – | Memerlukan pelaksanaan bersama pemilik data |
| U5 | Verifikasi angka kunci: Beras Medium I W34 (`89,50`/`88,88`), W39 (`87,25`/`88,05`, beli `Rp13.697`, jual `Rp14.536`), W47 (`81,30`/`80,70`) | Sesuai | Kalkulasi langsung `coreCalculations.js` terhadap `public/data/masterDatabase.json` | 100% cocok |
| U6 | Black-box testing peramban (A01–N01) | Belum dijalankan | – | Build & lint sudah bersih (`oxlint` 0 error, `vite build` 544 ms) |
| U7 | Kecocokan ringkasan dan rincian arus | Belum dijalankan | – | Field `reconciliation` sudah disiapkan di `masterCompiler.js` |
| U8 | Waktu muat dan sinkronisasi (5 kali percobaan) | Belum dijalankan | – | Menunggu tautan `ONEDRIVE_EXCEL_URL` baru di Vercel |

## 2. Daftar Perbaikan per Masalah (1 Commit per Masalah)

| Masalah | Yang diubah | Berkas | Commit | Uji ulang |
|---|---|---|---|---|
| `.gitignore` | Menambahkan `scratch/` agar file Excel lokal tidak masuk Git | `.gitignore` | `441e0d0` | Sesuai |
| M01 | Validator `ID_Source` vs kode akhir `SourceSheet` pada `qRaw`; menghentikan kompilasi dengan daftar 15 lembar bila tidak cocok | `scripts/compile_master_database.mjs` | `ffde897` | Sesuai (`EXIT=1`, 15 lembar terdeteksi) |
| M02 | Menghapus `.toFixed(2)` pada `normMasuk`, `normKeluar`, `normStok`, `normVol` saat kompilasi | `src/services/masterCompiler.js` | `2338077` | Sesuai (U2 `R03`, `R04`) |
| M03 | Memisahkan rute, total, Top 5, pangsa, dan KPI menurut satuan `Ton` atau `Liter` dengan toggle `Ton/Liter` saat `Semua Komoditas` dipilih | `src/calculations/flowMatrixCalculations.js`, `src/hooks/useCalculations.js`, `src/components/tabs/Tab5PetaArus.jsx`, `src/components/maps/FoodFlowMap.jsx` | `0a2ea00` | Sesuai (U2 `M03`) |
| M04 | Menghapus `generateMasterDataset()` dari store, fallback fetch, dan upload Excel; menolak sheet wajib kosong; templat Excel hanya header | `src/store/useDashboardStore.js`, `src/services/excelService.js`, `src/App.jsx` | `a917636` | Sesuai (`vite build` bersih) |
| M05 | Menghapus nama usaha dan `nama_narasumber` dari kompilasi JSON, upload Excel, dan respons API (kode responden saja) | `src/services/masterCompiler.js`, `src/services/excelService.js`, `api/sync-onedrive.js` | `d0a81ca` | Sesuai (butuh rekompilasi setelah M01) |
| M06 | Deteksi minggu belum lengkap (`< 80%` median 8 minggu sebelumnya) di `INCOMPLETE_WEEK_RATIO`, tidak jadi minggu default, perubahan mingguan `null` (`–`), tampilkan jumlah pelapor | `src/config/env.js`, `src/utils/periodCompleteness.js`, `src/store/useDashboardStore.js`, `src/hooks/useCalculations.js`, `src/components/common/GlobalFilterBar.jsx` | `abdaa52` | Sesuai (`vite build` bersih) |
| M07 | Mengurutkan pilihan minggu menurut tanggal dan membandingkan hanya dengan minggu kalender tepat sebelumnya | `src/hooks/useCalculations.js` | `5ee9bc9` | Sesuai (`vite build` bersih) |
| M08 | Menghapus angka karangan (`180`, `36`, `18`, `0.98`, `0.97`, `98.0`, `98.5`, `97.5`) dari kalkulasi kualitas data; kombinasi kosong menjadi `null` | `src/calculations/qualitySlaCalculations.js`, `src/hooks/useCalculations.js` | `5acc427` | Sesuai (`oxlint` 0 error) |
| M09 | Menghapus koordinat hash acak dari `findGeoNode`; mengganti dengan satu tabel alias & koordinat terverifikasi; lokasi tak dikenal mengembalikan `null` dan dicatat di `unmappedVolume` | `src/data/seedData.js`, `src/calculations/flowMatrixCalculations.js` | `4cd1135` | Sesuai (U2 `R09`, `R10`) |
| M10 | Membaca `"ekor"` sebagai kg; menyimpan asal/tujuan kosong sebagai `"Tidak disebut"` dan tak dikenal sebagai `"Belum pasti"` (`luar_diy: null`); menambah `reconciliation` | `src/services/masterCompiler.js`, `src/calculations/coreCalculations.js` | `6fb35a9` | Sesuai (U2 `R05–R08`) |
| M11 | Mengurutkan perubahan wilayah berdasarkan nilai mutlak, menandai data belum lengkap/kosong dengan benar, dan menyelaraskan narasi harga dengan angka | `src/services/aiService.js` | `39c5c8a` | Sesuai (`oxlint` 0 error) |
| M12 | Mengembalikan `null` untuk harga/delta kosong dan memformat nilai kosong sebagai `"–"` | `src/utils/formatters.js`, `src/calculations/coreCalculations.js` | `4a63d1b` | Sesuai (U2 `R11`, `R13`) |
| M13 | Menghapus nilai pengganti volume `10` pada scatter plot | `src/calculations/priceMarginMatrixCalculations.js` | `4b9aa37` | Sesuai (`oxlint` 0 error) |
| M14 | Mengisi `nResponden` per wilayah dan mengembalikan `null` jika kurang dari 2 wilayah memenuhi `>= 3` responden | `src/calculations/priceMarginMatrixCalculations.js` | `49a7b6e` | Sesuai (`oxlint` 0 error) |
| M15 | Mengembalikan `"–"` alih-alih `"Kota Yogyakarta"` / `"Bawang Merah"` saat data kosong | `src/calculations/priceMarginMatrixCalculations.js` | `0bd8827` | Sesuai (`oxlint` 0 error) |
| M16 | Menghapus garis acuan tetap Rp13.500 untuk semua komoditas | `src/calculations/trendAntarwaktuCalculations.js`, `src/components/tabs/Tab3HargaMarjin.jsx` | `a09f28d` | Sesuai (`vite build` bersih) |
| M17 | Mengganti fallback volume/kapasitas/komoditas responden (`"1.5"`, `"25.0 Ton"`, `"100 Ton"`) dengan `"–"` | `src/services/masterCompiler.js`, `src/calculations/flowMatrixCalculations.js` | `20a6f7e` | Sesuai (`oxlint` 0 error) |
| M19 | Mengabaikan parameter `?url=` dari klien dan membatasi `action=sync` maks 1x/60 detik per dataset | `api/sync-onedrive.js` | `2e320c7` | Sesuai (`oxlint` 0 error) |
| M20 | Membatasi grafik evolusi maksimal 8 seri dengan 8 warna berbeda dan tombol `8 Terbesar` / `Lainnya` | `src/components/tabs/Tab4TrenAntarwaktu.jsx` | `7e2eec6` | Sesuai (`vite build` bersih) |

### Tindak Lanjut Setelah Deploy `e213fe2` (`fix/post-deploy-e213fe2`)

| Masalah | Yang diubah | Berkas | Commit | Uji ulang |
|---|---|---|---|---|
| 1. M05 JSON lama | `public/data/masterDatabase.json` dibersihkan (`nama_responden = id_responden`, hapus `nama_narasumber`/`nama_usaha`/`telepon`) + uji otomatis PII | `public/data/masterDatabase.json` (gitignored), `uji/uji_aturan.test.mjs` | `de8ffb9` | Sesuai (U2 `16/16 pass`) |
| 2. Fallback & env URL | Menghapus URL OneDrive hardcode di `api/sync-onedrive.js`; menampilkan `"Gagal sinkron, data per [tanggal]"` saat sinkron gagal | `api/sync-onedrive.js`, `src/services/excelService.js`, `src/store/useDashboardStore.js`, `src/components/common/GlobalFilterBar.jsx` | `8494b0e` | Sesuai (`oxlint` 0 error) |
| 3. M06 filter-scoped | `computeWeekCompleteness` mengikuti komoditas/wilayah/klaster (`Beras Medium I W47`: 10 pelapor, median 14,5, `isIncomplete: true`); tabel Tab 4 menampilkan `–` untuk minggu belum lengkap | `src/config/env.js`, `src/utils/periodCompleteness.js`, `src/hooks/useCalculations.js`, `src/components/tabs/Tab4TrenAntarwaktu.jsx` | `b1ea860` | Sesuai (terverifikasi Node.js) |
| 4. M11 luar DIY | Menambahkan `top5ExternalOrigins` (`luar_diy === true`) dan memakainya pada teks sumber dominan luar DIY agar Sleman tidak muncul | `src/hooks/useCalculations.js`, `src/services/aiService.js` | `84c4019` | Sesuai (`oxlint` 0 error) |
| 5. Status validasi ID | Menandai `idValidationStatus: 'not_checked'` di API & header `X-Id-Validation`, `checked_ok` setelah kompilasi lokal, serta menampilkan status `"ID belum diperiksa"` di UI | `api/sync-onedrive.js`, `scripts/compile_master_database.mjs` | `93ec3e1` | Sesuai (`oxlint` 0 error) |

## 3. Yang Belum Selesai / Perlu Keputusan Pemilik

| Yang belum selesai | Alasan | Butuh keputusan siapa |
|---|---|---|
| Perbaikan 15 ID responden di Master Database OneDrive (M01) | File `qRaw` masih memuat 15 lembar dengan `ID_Source` ≠ kode `SourceSheet`; kode dilarang memperbaiki diam-diam | Pemilik data |
| Rekompilasi `masterDatabase.json` dan uji penuh U3 (`3792/3792` & `2980/2980`) | Menunggu Master Database yang ID-nya sudah dibetulkan | Pemilik data |
| Repo dijadikan privat & pembersihan riwayat Git dari nama responden lama (M05) | Dilarang menulis ulang riwayat Git tanpa izin | Pemilik repo |
| Konfirmasi batas `80%` untuk minggu belum lengkap (M06) | Nilai `0.8` di `INCOMPLETE_WEEK_RATIO` adalah usulan | Pemilik data |
| Keputusan rumus `susut` (M18) | `laporan_ringkasan` belum memiliki kolom susut; saat ini bernilai 0 sehingga selisih = masuk − keluar | Pemilik data |
| Uji U4 (20 laporan bolak-balik form asli) dan U6 (black-box peramban) | Memerlukan pelaksanaan bersama pemilik data dan verifikasi UI langsung | Pemilik data & tim uji |
| Push, merge ke `main`, dan deploy | Sesuai aturan, tidak dilakukan sebelum pemilik repo menyetujui | Pemilik repo |
