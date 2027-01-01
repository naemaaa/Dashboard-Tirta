// Uji angka sistem terhadap angka_acuan.csv (W27-W39).
// Jalankan dari folder utama repo:
//   node uji/uji_angka.mjs public/data/masterDatabase.json uji/angka_acuan.csv
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';

const [, , jsonPath = 'public/data/masterDatabase.json', csvPath = 'uji/angka_acuan.csv'] = process.argv;
const impor = (p) => import(pathToFileURL(path.resolve(p)).href);
const { cleanDataset } = await impor('src/services/dataCleaningService.js');
const C = await impor('src/calculations/coreCalculations.js');

const info = console.info; console.info = () => {};
const { cleanedDataset } = cleanDataset(JSON.parse(fs.readFileSync(jsonPath, 'utf8')));
console.info = info;

const perKomoditas = {};
for (const r of cleanedDataset.laporan_ringkasan) {
  if (r.is_deleted) continue;
  (perKomoditas[r.komoditas] ??= []).push({ ...r, minggu: Number(String(r.id_periode).slice(-2)) });
}

const baris = fs.readFileSync(csvPath, 'utf8').replace(/^\uFEFF/, '').trim().split(/\r?\n/).slice(1).map((b) => b.split(','));
if (baris.length !== 3792) { console.error(`angka_acuan.csv tidak lengkap: ${baris.length} dari 3792 baris`); process.exit(1); }

const hasil = { volume: [0, 0], harga: [0, 0] };
const gagal = [];
for (const [kom, satuan, minggu, wilayah, jenis, masuk, keluar, beli, jual] of baris) {
  const X = (perKomoditas[kom] || []).filter((r) =>
    (minggu === 'W27-W39' ? r.minggu >= 27 && r.minggu <= 39 : `W${r.minggu}` === minggu) &&
    (wilayah === 'DIY' || r.kab_kota.endsWith(wilayah)) &&
    (jenis === 'semua' || (r.tipe_responden === 'produsen') === (jenis === 'Produsen')));
  const bagi = satuan === 'liter' ? 1 : 1000;      // acuan kg -> ton
  const tol = satuan === 'liter' ? 1 : 0.011;      // layar dibulatkan 2 desimal
  const m = C.calculateVolumeMasuk(X), k = C.calculateVolumeKeluar(X);
  const okV = Math.abs(m - masuk / bagi) <= tol && Math.abs(k - keluar / bagi) <= tol;
  hasil.volume[1]++; if (okV) hasil.volume[0]++;
  else gagal.push(`VOLUME ${kom} | ${minggu} | ${wilayah} | ${jenis}: sistem ${m}/${k}, acuan ${masuk / bagi}/${keluar / bagi}`);
  if (beli !== '') {
    const b = C.calculateAvgHargaBeli(X), j = C.calculateAvgHargaJual(X);
    const okH = Math.abs(b - beli) <= 1 && Math.abs(j - jual) <= 1;
    hasil.harga[1]++; if (okH) hasil.harga[0]++;
    else gagal.push(`HARGA ${kom} | ${minggu} | ${wilayah} | ${jenis}: sistem ${b}/${j}, acuan ${beli}/${jual}`);
  }
}
console.log(`Volume cocok: ${hasil.volume[0]} dari ${hasil.volume[1]}`);
console.log(`Harga cocok : ${hasil.harga[0]} dari ${hasil.harga[1]}`);
if (gagal.length) { console.log(`\nTidak cocok (${gagal.length}), 30 pertama:`); gagal.slice(0, 30).forEach((g) => console.log(' -', g)); }
process.exit(gagal.length ? 1 : 0);
