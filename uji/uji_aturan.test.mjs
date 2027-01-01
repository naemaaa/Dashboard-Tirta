// Uji otomatis U2 (kasus uji aturan R01–R15) — jalankan dengan:
//   node --test uji/uji_aturan.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import XLSX from 'xlsx';
import { compileWorkbook } from '../src/services/masterCompiler.js';
import { validateQRawRespondentIds } from '../scripts/compile_master_database.mjs';
import {
  REF_KOMODITAS,
  REF_WILAYAH,
  REF_SATUAN,
  REF_KLASTER_RESPONDEN,
  findGeoNode,
} from '../src/data/seedData.js';
import * as C from '../src/calculations/coreCalculations.js';
import { calculateGeospatialFlows } from '../src/calculations/flowMatrixCalculations.js';
import { formatDecimal, formatRupiah, formatPercent } from '../src/utils/formatters.js';

function makeMinimalWorkbook({ lr = [], masuk = [], keluar = [], kal = null, qRaw = null } = {}) {
  const wb = XLSX.utils.book_new();
  const defaultKal = kal || [
    { id_periode: '2026-W39', tgl_mulai: 46286, tgl_akhir: 46292, nama_bulan: 'September', minggu_ke: 17, tahun: 2026 },
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(defaultKal), 'REF_Kalender');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet([]), 'REF_Kecamatan');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(lr), 'laporan_ringkasan');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(masuk), 'arus_masuk');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(keluar), 'arus_keluar');
  if (qRaw) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(qRaw), 'qRaw');
  return wb;
}

const baseRefs = { REF_KOMODITAS, REF_WILAYAH, REF_SATUAN, REF_KLASTER_RESPONDEN, respondents: [] };

test('R01: Dua lembar qRaw memakai ID yang tidak cocok terdeteksi', () => {
  const wb = makeMinimalWorkbook({
    qRaw: [
      { SourceSheet: 'PB_B KP001', ID_Source: 'KP008' },
      { SourceSheet: 'PB_B KP018', ID_Source: 'KP010' },
      { SourceSheet: 'PB_B SL002', ID_Source: 'SL002' },
    ],
  });
  const mismatches = validateQRawRespondentIds(wb);
  assert.equal(mismatches.length, 2);
  assert.equal(mismatches[0].sourceSheet, 'PB_B KP001');
  assert.equal(mismatches[1].sourceSheet, 'PB_B KP018');
});

test('R02: ID sama pada PB dan Produsen tetap dihitung sebagai dua responden', () => {
  const rows = [
    { jenis_aliran: 'vol_masuk_ton', id_responden: 'BT001', tipe_responden: 'pedagang_besar' },
    { jenis_aliran: 'vol_masuk_ton', id_responden: 'BT001', tipe_responden: 'produsen' },
  ];
  assert.equal(C.calculateJumlahResponden(rows), 2);
});

test('R03: 1.234 kg disimpan tepat 1,234 ton (tanpa pembulatan 2 desimal)', () => {
  const wb = makeMinimalWorkbook({
    lr: [{ id_periode: 'PER_2026_W39', komoditas: 'Beras Medium I', kab_kota_responden: 'Kab. Bantul', tipe_responden: 'PB', id_responden: 'BT001', vol_masuk: 1234, vol_keluar: 0, stok_akhir: 0, harga_beli: 13000, harga_jual: 14000 }],
  });
  const { dataset } = compileWorkbook(wb, baseRefs);
  const row = dataset.laporan_ringkasan.find(r => r.jenis_aliran === 'vol_masuk_ton');
  assert.equal(row.volume_ton, 1.234);
});

test('R04: 4 kg tidak berubah menjadi 0 (0,004 ton)', () => {
  const wb = makeMinimalWorkbook({
    lr: [{ id_periode: 'PER_2026_W39', komoditas: 'Beras Medium I', kab_kota_responden: 'Kab. Bantul', tipe_responden: 'PB', id_responden: 'BT001', vol_masuk: 4, vol_keluar: 0, stok_akhir: 0, harga_beli: 13000, harga_jual: 14000 }],
  });
  const { dataset } = compileWorkbook(wb, baseRefs);
  const row = dataset.laporan_ringkasan.find(r => r.jenis_aliran === 'vol_masuk_ton');
  assert.equal(row.volume_ton, 0.004);
});

test('R05: Rincian daging ayam 50 "Ekor" dibaca 0,05 ton', () => {
  const wb = makeMinimalWorkbook({
    masuk: [{ id_periode: 'PER_2026_W39', komoditas: 'Daging Ayam Ras', kab_kota_responden: 'Kab. Sleman', tipe_responden: 'PB', id_responden: 'SL001', daerah_asal: 'Sleman', volume: 50, satuan: 'Ekor' }],
  });
  const { dataset } = compileWorkbook(wb, baseRefs);
  assert.equal(dataset.arus_masuk.length, 1);
  assert.equal(dataset.arus_masuk[0].volume_ton, 0.05);
});

test('R06: Minyak goreng 100 berlabel "kg" tetap 100 liter', () => {
  const wb = makeMinimalWorkbook({
    masuk: [{ id_periode: 'PER_2026_W39', komoditas: 'Minyak Goreng Curah', kab_kota_responden: 'Kab. Sleman', tipe_responden: 'PB', id_responden: 'SL001', daerah_asal: 'Surabaya', volume: 100, satuan: 'kg' }],
  });
  const { dataset } = compileWorkbook(wb, baseRefs);
  assert.equal(dataset.arus_masuk[0].volume_liter, 100);
  assert.equal(dataset.arus_masuk[0].volume_ton, 0);
});

test('R07: Beras 100 berlabel "liter" tidak dihitung dan tercatat di reconciliation', () => {
  const wb = makeMinimalWorkbook({
    masuk: [{ id_periode: 'PER_2026_W39', komoditas: 'Beras Medium I', kab_kota_responden: 'Kab. Sleman', tipe_responden: 'PB', id_responden: 'SL001', daerah_asal: 'Klaten', volume: 100, satuan: 'liter' }],
  });
  const { dataset } = compileWorkbook(wb, baseRefs);
  assert.equal(dataset.arus_masuk.length, 0);
  assert.equal(dataset.reconciliation.arusMasuk.tidakDihitung, 1);
});

test('R08: Asal kosong disimpan "Tidak disebut", luar_diy = null', () => {
  const wb = makeMinimalWorkbook({
    masuk: [{ id_periode: 'PER_2026_W39', komoditas: 'Beras Medium I', kab_kota_responden: 'Kab. Sleman', tipe_responden: 'PB', id_responden: 'SL001', daerah_asal: '', volume: 1000, satuan: 'kg' }],
  });
  const { dataset } = compileWorkbook(wb, baseRefs);
  assert.equal(dataset.arus_masuk.length, 1);
  assert.equal(dataset.arus_masuk[0].daerah_asal, 'Tidak disebut');
  assert.equal(dataset.arus_masuk[0].luar_diy, null);
});

test('R09: "Gunung Kidul", "Gunungkidul", dan "Wonosari" dipetakan ke Kab. Gunungkidul', () => {
  const a = findGeoNode('Gunung Kidul');
  const b = findGeoNode('Gunungkidul');
  const c = findGeoNode('Wonosari');
  assert.equal(a.name, 'Kab. Gunungkidul');
  assert.equal(b.name, 'Kab. Gunungkidul');
  assert.equal(c.name, 'Kab. Gunungkidul');
  assert.equal(a.lat, b.lat);
  assert.equal(b.lat, c.lat);
});

test('R10: "Temanggung" dipetakan ke koordinat Temanggung (tanpa hash acak)', () => {
  const t = findGeoNode('Temanggung');
  assert.equal(t.name, 'Temanggung (Jateng)');
  assert.ok(Math.abs(t.lat - (-7.3167)) < 0.01);
  assert.equal(findGeoNode('Kota Tidak Dikenal XYZ'), null);
});

test('R11: Harga kosong & volume terisi -> volume dihitung, harga null', () => {
  const rows = [
    { jenis_aliran: 'vol_masuk_ton', satuan_dasar: 'Ton', volume_ton: 0.45, harga_beli: 0, harga_jual: 0 },
  ];
  assert.equal(C.calculateVolumeMasuk(rows), 0.45);
  assert.equal(C.calculateAvgHargaBeli(rows), null);
  assert.equal(C.calculateAvgHargaJual(rows), null);
});

test('R12: Volume 0 & stok terisi -> stok tetap dihitung', () => {
  const rows = [
    { jenis_aliran: 'vol_masuk_ton', satuan_dasar: 'Ton', volume_ton: 0, stok_akhir_ton: 12.5 },
  ];
  assert.equal(C.calculateVolumeMasuk(rows), 0);
  assert.equal(C.calculateTotalStokAkhir(rows), 12.5);
});

test('R13: Semua data kosong -> harga/delta null, formatter menampilkan "–"', () => {
  assert.equal(C.calculateAvgHargaBeli([]), null);
  assert.equal(C.calculateAvgHargaJual([]), null);
  assert.equal(C.calculateDeltaPct(10, 0), null);
  assert.equal(formatDecimal(null), '–');
  assert.equal(formatRupiah(null), '–');
  assert.equal(formatPercent(null), '–');
});

test('R15: Tanggal di luar kalender tidak dihitung dan tercatat', () => {
  const wb = makeMinimalWorkbook({
    lr: [{ periode_mulai: '2025-01-01', komoditas: 'Beras Medium I', kab_kota_responden: 'Kab. Bantul', tipe_responden: 'PB', id_responden: 'BT001', vol_masuk: 1000, vol_keluar: 0, stok_akhir: 0 }],
  });
  const { dataset, report } = compileWorkbook(wb, baseRefs);
  assert.equal(dataset.laporan_ringkasan.length, 0);
  assert.equal(report.skipped.periode, 1);
});

test('M03: calculateGeospatialFlows memisahkan Ton dan Liter saat Semua Komoditas dipilih', () => {
  const masuk = [
    { id_periode: 'PER_2026_W39', komoditas: 'Beras Medium I', kab_kota: 'Kota Yogyakarta', daerah_asal: 'Klaten', volume_ton: 10, volume_liter: 0, satuan_dasar: 'Ton' },
    { id_periode: 'PER_2026_W39', komoditas: 'Minyak Goreng Curah', kab_kota: 'Kota Yogyakarta', daerah_asal: 'Semarang', volume_ton: 0, volume_liter: 5000, satuan_dasar: 'Liter' },
  ];
  const tonRes = calculateGeospatialFlows(masuk, [], 'PER_2026_W39', 'Semua', 'Semua', 'inflow', 'semua', 1, 'Ton');
  const literRes = calculateGeospatialFlows(masuk, [], 'PER_2026_W39', 'Semua', 'Semua', 'inflow', 'semua', 1, 'Liter');
  assert.equal(tonRes.totalFlowVolume, 10);
  assert.equal(literRes.totalFlowVolume, 5000);
});

test('M05: public/data/masterDatabase.json bebas nama_narasumber, nama_usaha, dan nama usaha di nama_responden', async () => {
  const fs = await import('node:fs');
  const jsonPath = 'public/data/masterDatabase.json';
  if (!fs.existsSync(jsonPath)) return;
  const d = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  const checkList = (rows, label) => {
    for (const r of rows || []) {
      assert.equal('nama_narasumber' in r, false, `${label}: nama_narasumber tidak boleh ada`);
      assert.equal('nama_usaha' in r, false, `${label}: nama_usaha tidak boleh ada`);
      assert.equal('telepon' in r, false, `${label}: telepon tidak boleh ada`);
      if (r.nama_responden !== undefined && r.id_responden !== undefined) {
        assert.equal(r.nama_responden, r.id_responden, `${label}: nama_responden harus sama dengan id_responden`);
      }
    }
  };
  checkList(d.laporan_ringkasan, 'laporan_ringkasan');
  checkList(d.arus_masuk, 'arus_masuk');
  checkList(d.arus_keluar, 'arus_keluar');
  checkList(d.respondents, 'respondents');
});
