// masterCompiler.js
// Pengolahan Master Database.xlsx → dataset dashboard. SATU-SATUNYA jalur pengolahan, dipakai oleh:
//   - scripts/compile_master_database.mjs (npm run sync, dev server Refresh)
//   - api/sync-onedrive.js (versi online / Vercel)
//   - ExcelService.parseExcelBuffer (upload Excel manual di menu Data)
// Aturan konversi, normalisasi nama, dan klasifikasi DIY/luar DIY dijelaskan di header compile_master_database.mjs.

import * as XLSX from 'xlsx';

export const MASTER_REQUIRED_SHEETS = [
  'REF_Kalender',
  'REF_Kecamatan',
  'base_profil',
  'profil_pb',
  'profil_produsen',
  'komoditas_utama',
  'laporan_ringkasan',
  'arus_masuk',
  'arus_keluar',
];

function excelDateToJS(serial) {
  if (typeof serial === 'string') {
    if (/^\d{4}-\d{2}-\d{2}$/.test(serial)) return serial;
    const num = Number(serial);
    if (!isNaN(num) && num > 30000 && num < 60000) {
      serial = num;
    } else {
      return serial;
    }
  }
  const utc_days = Math.floor(serial - 25569);
  const utc_value = utc_days * 86400;
  return new Date(utc_value * 1000).toISOString().slice(0, 10);
}

// ─────────────────────────────────────────────────────────────────────────────
// Normalisasi & klasifikasi
// ─────────────────────────────────────────────────────────────────────────────
const squash = (s) => String(s ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
const letters = (s) => squash(s).replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();

function normKomoditasKey(raw) {
  return squash(raw).replace(/\bcabe\b/g, 'cabai');
}

function normKabKey(raw) {
  return letters(raw).replace(/\b(kab|kabupaten|kota)\b/g, '').replace(/\s+/g, '');
}

// Tempat di DIY (toleran typo: "gunungidul", "gunugkidul", ...)
const DIY_TOKENS = /sleman|bantul|gunung ?k?i?dul|gunug ?kidul|gunungidul|kulon ?progo|yogya|jogja|d ?i ?y\b|wonosari|wates|giwangan|beringharjo|argosari|segoroyoso|pleret|sewon|kretek|playen|semanu|ponjong|panggang|nglipar|karangrejek|jetis/;
// Tempat di luar DIY (menang atas token DIY: "Prambanan, Kab. Klaten" → luar)
const LUAR_TOKENS = /klaten|sukoharjo|magelang|muntilan|munthilan|temanggung|wonosobo|jawa tengah|jateng|jawa timur|jatim|jawa barat|jabar|ntb|sumatera|lampung|padang|jakarta|bekasi|surabaya|sidoarjo|siduarjo|solo|surakarta|semarang|boyolali|sragen|purworejo|wonogiri|ngawi|ponorogo|madiun|kediri|bima|garut|china|delanggu|cepogo|ketep|ndeles|trucuk|weru|karanganyar|banyuwangi|demak|brebes|tegal|cilacap|kebumen|banjarnegara/;

/**
 * 'diy' | 'luar' | 'unknown'
 * @param {string} raw
 * @param {Set<string>} kecamatan  nama kecamatan DIY (huruf kecil) dari REF_Kecamatan
 */
function classifyPlace(raw, kecamatan) {
  const s = letters(raw);
  if (!s) return 'unknown';
  if (LUAR_TOKENS.test(s)) return 'luar';
  if (DIY_TOKENS.test(s)) return 'diy';
  if (s.split(' ').some(w => w.length >= 5 && kecamatan.has(w)) || kecamatan.has(s)) return 'diy';
  return 'unknown';
}

function unitMultiplier(rawSatuan, isLiquid) {
  const s = squash(rawSatuan).replace(/[^a-z0-9. ]/g, '');
  // Minyak goreng selalu liter. Beberapa responden menulis "kg" di kolom satuan:
  // itu salah ketik untuk liter (dikonfirmasi pemilik data, 12 Nov 2026), jadi tidak dikonversi.
  if (isLiquid) return 1;
  if (s === '' || s === 'undefined') return { m: 0.001, assumed: true }; // kosong → diasumsikan kg
  if (/^\d/.test(s)) return null;            // isi kolom satuan salah (angka harga) → tidak bisa dipakai
  if (s.includes('ton')) return { m: 1 };
  if (s.includes('kuintal') || s === 'kw' || s === 'ku') return { m: 0.1 };
  if (s === 'kg' || s === 'kilogram' || s === 'kgs') return { m: 0.001 };
  // M10: kesepakatan survei — kata "ekor" pada kolom satuan dibaca sebagai kilogram (tanpa faktor berat per ekor)
  if (s === 'ekor') return { m: 0.001 };
  return null;                               // liter pada komoditas kg / drigen / lainnya → tidak dihitung & dicatat
}

/**
 * Olah workbook Master Database (objek XLSX) menjadi dataset dashboard.
 * Satu-satunya jalur pengolahan: dipakai script ini (npm run sync) dan API online (api/sync-onedrive.js),
 * supaya angka di lokal dan di versi online selalu sama.
 * @param {object} wb  Workbook hasil XLSX.read
 * @param {{REF_KOMODITAS, REF_WILAYAH, REF_SATUAN, REF_KLASTER_RESPONDEN, respondents}} refs
 */
export function compileWorkbook(wb, refs) {
  const report = {
    skipped: { komoditas: {}, kab: {}, periode: 0, satuan: {}, asalKosong: 0, tujuanKosong: 0 },
    assumedKg: 0,
    unknownPlaces: {}
  };
  const bump = (o, k) => { o[k] = (o[k] || 0) + 1; };

  // 1. REF_Kalender
  const rawKal = XLSX.utils.sheet_to_json(wb.Sheets['REF_Kalender'] || []);
  const REF_KALENDER = rawKal.map(k => {
    const tglMulai = excelDateToJS(k.tgl_mulai);
    const tglAkhir = excelDateToJS(k.tgl_akhir);
    const pid = k.id_periode.startsWith('PER_') ? k.id_periode : 'PER_' + k.id_periode.replace('-', '_');
    const dMulai = tglMulai.slice(8, 10);
    const dAkhir = tglAkhir.slice(8, 10);
    const blnSingkat = (k.nama_bulan || 'Bulan').slice(0, 3);
    const weekNum = parseInt(k.id_periode.split('-W')[1] || k.id_periode.split('_W')[1] || '0', 10);
    return {
      id_periode: pid,
      label_periode: `${k.id_periode} (${dMulai}-${dAkhir} ${blnSingkat})`,
      label_singkat: k.id_periode,
      tgl_mulai: tglMulai,
      tgl_akhir: tglAkhir,
      nama_bulan: k.nama_bulan,
      minggu_ke: weekNum,
      raw_mulai: k.tgl_mulai,
      raw_akhir: k.tgl_akhir
    };
  });


  // Periode dari tanggal. Tidak ada fallback ke minggu terakhir: tidak cocok → null.
  function findPeriodeForDate(serialOrDate) {
    if (serialOrDate === undefined || serialOrDate === null || serialOrDate === '') return null;
    if (typeof serialOrDate === 'number' || (!isNaN(Number(serialOrDate)) && Number(serialOrDate) > 30000)) {
      const num = Number(serialOrDate);
      const match = REF_KALENDER.find(k => k.raw_mulai <= num && num <= k.raw_akhir);
      if (match) return match.id_periode;
    }
    const iso = excelDateToJS(serialOrDate);
    const matchIso = REF_KALENDER.find(k => k.tgl_mulai <= iso && iso <= (k.tgl_akhir || k.tgl_mulai));
    return matchIso ? matchIso.id_periode : null;
  }

  // 2. Referensi komoditas & wilayah (dari src/data/seedData.js, satu sumber kebenaran)
  const { REF_KOMODITAS, REF_WILAYAH, REF_SATUAN, REF_KLASTER_RESPONDEN } = refs;

  const komoditasMap = new Map();
  REF_KOMODITAS.forEach(k => {
    komoditasMap.set(normKomoditasKey(k.nama_komoditas), k);
    if (k.nama_singkat) komoditasMap.set(normKomoditasKey(k.nama_singkat), k);
  });
  const wilayahMap = new Map();
  REF_WILAYAH.forEach(w => {
    wilayahMap.set(normKabKey(w.nama_kab_kota), w);
    wilayahMap.set(normKabKey(w.label), w);
  });
  const lookupKomoditas = (raw) => komoditasMap.get(normKomoditasKey(raw)) || null;
  const lookupWilayah = (row) => wilayahMap.get(normKabKey(row.kab_kota_responden || row.kab_kota || '')) || null;

  // Kecamatan DIY (untuk deteksi nama tempat tanpa nama kabupaten)
  const kecamatan = new Set(
    XLSX.utils.sheet_to_json(wb.Sheets['REF_Kecamatan'] || [])
      .map(r => letters(r.nama_kecamatan))
      .filter(n => n.length >= 5)
  );

  // 2B. Profil Responden dari sheet base_profil, profil_pb, profil_produsen, komoditas_utama
  const rawBaseProfil = XLSX.utils.sheet_to_json(wb.Sheets['base_profil'] || []);
  const rawProfilPb = XLSX.utils.sheet_to_json(wb.Sheets['profil_pb'] || []);
  const rawProfilProd = XLSX.utils.sheet_to_json(wb.Sheets['profil_produsen'] || []);
  const rawKomUtama = XLSX.utils.sheet_to_json(wb.Sheets['komoditas_utama'] || []);

  const respondentProfiles = new Map();
  const upsertProfile = (r, defaultTipe) => {
    const id = String(r.id_responden || r.ID_Responden || '').trim();
    if (!id) return;
    const rawTipe = String(r.tipe_responden || defaultTipe || 'PB').toLowerCase();
    const tipeKey = rawTipe.includes('produsen') ? 'produsen' : 'pedagang_besar';
    const key = `${id}|${tipeKey}`;
    const prev = respondentProfiles.get(key) || {
      id_responden: id,
      tipe_key: tipeKey,
      tipe_responden: tipeKey === 'produsen' ? 'Produsen' : 'Pedagang Besar',
      nama_usaha: '',
      nama_narasumber: '',
      kab_kota: '',
      komoditas_utama: '',
      komoditas_set: new Set(),
      periods_set: new Set(),
      total_vol_masuk: 0,
      satuan_dasar: 'Ton',
    };
    const wil = lookupWilayah(r);
    const kom = r.komoditas_utama ? lookupKomoditas(r.komoditas_utama) : null;
    if (r.nama_usaha && String(r.nama_usaha).trim()) prev.nama_usaha = String(r.nama_usaha).trim();
    if (r.nama_narasumber && String(r.nama_narasumber).trim()) prev.nama_narasumber = String(r.nama_narasumber).trim();
    if (wil) prev.kab_kota = wil.nama_kab_kota;
    if (kom) {
      prev.komoditas_utama = kom.nama_komoditas;
      prev.komoditas_set.add(kom.nama_komoditas);
      prev.satuan_dasar = kom.satuan_dasar || 'Ton';
    }
    respondentProfiles.set(key, prev);
  };

  rawBaseProfil.forEach(r => upsertProfile(r));
  rawProfilPb.forEach(r => upsertProfile(r, 'PB'));
  rawProfilProd.forEach(r => upsertProfile(r, 'Produsen'));
  rawKomUtama.forEach(r => upsertProfile(r));

  // 3. laporan_ringkasan
  const rawLR = XLSX.utils.sheet_to_json(wb.Sheets['laporan_ringkasan'] || []);

  const laporan_ringkasan = [];
  rawLR.forEach((row, idx) => {
    const pid = row.id_periode || findPeriodeForDate(row.periode_mulai || row.tanggal_periode);
    if (!pid || !REF_KALENDER.some(k => k.id_periode === pid)) { report.skipped.periode++; return; }
    const kal = REF_KALENDER.find(k => k.id_periode === pid);

    const komRef = lookupKomoditas(row.komoditas);
    if (!komRef) { bump(report.skipped.komoditas, String(row.komoditas || '(kosong)').trim()); return; }
    const wilRef = lookupWilayah(row);
    if (!wilRef) { bump(report.skipped.kab, String(row.kab_kota_responden || row.kab_kota || '(kosong)').trim()); return; }
    const isLiquid = komRef.satuan_dasar === 'Liter';

    // Sheet laporan_ringkasan tidak punya kolom satuan → diasumsikan kg (ton = kg × 0,001)
    const multiplier = isLiquid ? 1 : 0.001;

    const volMasuk = Number(row.vol_masuk) || 0;
    const volKeluar = Number(row.vol_keluar) || 0;
    const stokAkhir = Number(row.stok_akhir) || 0;
    const hargaBeli = Number(row.harga_beli) || 0;
    const hargaJual = Number(row.harga_jual) || 0;

    const normMasuk = volMasuk * multiplier;
    const normKeluar = volKeluar * multiplier;
    const normStok = stokAkhir * multiplier;

    const tipeResponden = (row.tipe_responden || 'PB').toLowerCase().includes('produsen') ? 'produsen' : 'pedagang_besar';
    const idResp = String(row.id_responden || `R_${idx + 1}`).trim();
    const profKey = `${idResp}|${tipeResponden}`;
    if (!respondentProfiles.has(profKey)) {
      upsertProfile({ id_responden: idResp, tipe_responden: tipeResponden, kab_kota_responden: wilRef.nama_kab_kota, komoditas_utama: komRef.nama_komoditas });
    }
    const prof = respondentProfiles.get(profKey);
    if (prof) {
      if (!prof.kab_kota) prof.kab_kota = wilRef.nama_kab_kota;
      if (!prof.komoditas_utama) prof.komoditas_utama = komRef.nama_komoditas;
      prof.komoditas_set.add(komRef.nama_komoditas);
      if (normMasuk > 0 || normKeluar > 0) {
        prof.periods_set.add(pid);
        prof.total_vol_masuk += normMasuk;
        prof.satuan_dasar = komRef.satuan_dasar || 'Ton';
      }
    }
    const resolvedNama = idResp; // M05: jangan ekspos nama usaha/narasumber di JSON publik

    const base = {
      id_periode: pid,
      periode_mulai: kal.tgl_mulai,
      label_periode: kal.label_periode,
      id_komoditas: komRef.id_komoditas,
      komoditas: komRef.nama_komoditas,
      id_kab_kota: wilRef.id_kab_kota,
      kab_kota: wilRef.nama_kab_kota,
      tipe_responden: tipeResponden,
      id_responden: idResp,
      nama_responden: resolvedNama,
      stok_akhir_ton: isLiquid ? 0 : normStok,
      stok_akhir_liter: isLiquid ? normStok : 0,
      susut_ton: 0,
      susut_liter: 0,
      harga_beli: hargaBeli,
      harga_jual: hargaJual,
      is_deleted: false,
      satuan: komRef.satuan_dasar,
      satuan_dasar: komRef.satuan_dasar
    };

    laporan_ringkasan.push({
      id_laporan: `LAP-${idx + 1}_in`,
      ...base,
      jenis_aliran: 'vol_masuk_ton', // kunci aliran tetap _ton; satuan asli ada di satuan_dasar
      volume_ton: isLiquid ? 0 : normMasuk,
      volume_liter: isLiquid ? normMasuk : 0
    });
    laporan_ringkasan.push({
      id_laporan: `LAP-${idx + 1}_out`,
      ...base,
      jenis_aliran: 'vol_keluar_ton',
      volume_ton: isLiquid ? 0 : normKeluar,
      volume_liter: isLiquid ? normKeluar : 0
    });
  });


  // Helper volume + satuan untuk arus
  function arusVolume(row, isLiquid) {
    const vol = Number(row.volume) || 0;
    const u = unitMultiplier(row.satuan, isLiquid);
    if (u === null) { bump(report.skipped.satuan, JSON.stringify(row.satuan ?? '(kosong)')); return null; }
    if (typeof u === 'number') return vol * u;
    if (u.assumed) report.assumedKg++;
    return vol * u.m;
  }

  // 4. arus_masuk (M10: baris asal kosong → "Tidak disebut", tak dikenal → "Belum pasti"; tidak dibuang diam-diam)
  const rawIn = XLSX.utils.sheet_to_json(wb.Sheets['arus_masuk'] || []);
  const arus_masuk = [];
  let inCounted = 0, inFlagged = 0, inExcluded = 0;
  rawIn.forEach((row, idx) => {
    const pid = row.id_periode || findPeriodeForDate(row.periode_mulai);
    if (!pid || !REF_KALENDER.some(k => k.id_periode === pid)) { report.skipped.periode++; inExcluded++; return; }
    const komRef = lookupKomoditas(row.komoditas);
    if (!komRef) { bump(report.skipped.komoditas, String(row.komoditas || '(kosong)').trim()); inExcluded++; return; }
    const wilRef = lookupWilayah(row);
    if (!wilRef) { bump(report.skipped.kab, String(row.kab_kota_responden || row.kab_kota || '(kosong)').trim()); inExcluded++; return; }
    const isLiquid = komRef.satuan_dasar === 'Liter';

    const normVol = arusVolume(row, isLiquid);
    if (normVol === null) { inExcluded++; return; }

    const rawAsal = String(row.daerah_asal ?? '').trim();
    let asal = rawAsal;
    let isLuarDiy = null;
    let klasifikasiWilayah = 'ok';
    if (!rawAsal) {
      report.skipped.asalKosong++;
      asal = 'Tidak disebut';
      klasifikasiWilayah = 'Tidak disebut';
      inFlagged++;
    } else {
      const cls = classifyPlace(rawAsal, kecamatan);
      if (cls === 'luar') {
        isLuarDiy = true;
        inCounted++;
      } else if (cls === 'diy') {
        isLuarDiy = false;
        inCounted++;
      } else {
        bump(report.unknownPlaces, `masuk: ${rawAsal}`);
        klasifikasiWilayah = 'Belum pasti';
        isLuarDiy = null;
        inFlagged++;
      }
    }

    const tipeResponden = (row.tipe_responden || 'PB').toLowerCase().includes('produsen') ? 'produsen' : 'pedagang_besar';
    const idResp = String(row.id_responden || '').trim();

    arus_masuk.push({
      id_arus_masuk: `IN-${idx + 1}`,
      id_laporan: `LAP-${idx + 1}`,
      id_periode: pid,
      id_komoditas: komRef.id_komoditas,
      komoditas: komRef.nama_komoditas,
      id_kab_kota: wilRef.id_kab_kota,
      kab_kota: wilRef.nama_kab_kota,
      id_responden: idResp || undefined,
      nama_responden: idResp || undefined,
      tipe_responden: tipeResponden,
      daerah_asal: asal,
      volume_ton: isLiquid ? 0 : normVol,
      volume_liter: isLiquid ? normVol : 0,
      satuan_dasar: komRef.satuan_dasar,
      jenis_pemasok: String(row.jenis_pemasok || '').trim() || (isLuarDiy === true ? 'Pemasok Luar DIY' : isLuarDiy === false ? 'Produsen Lokal DIY' : klasifikasiWilayah),
      luar_diy: isLuarDiy,
      klasifikasi_wilayah: klasifikasiWilayah
    });
  });

  // 5. arus_keluar (M10: baris tujuan kosong → "Tidak disebut", tak dikenal → "Belum pasti"; tidak dibuang diam-diam)
  const rawOut = XLSX.utils.sheet_to_json(wb.Sheets['arus_keluar'] || []);
  const arus_keluar = [];
  let outCounted = 0, outFlagged = 0, outExcluded = 0;
  rawOut.forEach((row, idx) => {
    const pid = row.id_periode || findPeriodeForDate(row.periode_mulai);
    if (!pid || !REF_KALENDER.some(k => k.id_periode === pid)) { report.skipped.periode++; outExcluded++; return; }
    const komRef = lookupKomoditas(row.komoditas);
    if (!komRef) { bump(report.skipped.komoditas, String(row.komoditas || '(kosong)').trim()); outExcluded++; return; }
    const wilRef = lookupWilayah(row);
    if (!wilRef) { bump(report.skipped.kab, String(row.kab_kota_responden || row.kab_kota || '(kosong)').trim()); outExcluded++; return; }
    const isLiquid = komRef.satuan_dasar === 'Liter';

    const normVol = arusVolume(row, isLiquid);
    if (normVol === null) { outExcluded++; return; }

    const rawTujuan = String(row.daerah_tujuan ?? '').trim();
    let tujuan = rawTujuan;
    let isKeluarDiy = null;
    let klasifikasiWilayah = 'ok';
    if (!rawTujuan) {
      report.skipped.tujuanKosong++;
      tujuan = 'Tidak disebut';
      klasifikasiWilayah = 'Tidak disebut';
      outFlagged++;
    } else {
      const cls = classifyPlace(rawTujuan, kecamatan);
      if (cls === 'luar') {
        isKeluarDiy = true;
        outCounted++;
      } else if (cls === 'diy') {
        isKeluarDiy = false;
        outCounted++;
      } else {
        bump(report.unknownPlaces, `keluar: ${rawTujuan}`);
        klasifikasiWilayah = 'Belum pasti';
        isKeluarDiy = null;
        outFlagged++;
      }
    }

    const tipeResponden = (row.tipe_responden || 'PB').toLowerCase().includes('produsen') ? 'produsen' : 'pedagang_besar';
    const idResp = String(row.id_responden || '').trim();

    arus_keluar.push({
      id_arus_keluar: `OUT-${idx + 1}`,
      id_laporan: `LAP-${idx + 1}`,
      id_periode: pid,
      id_komoditas: komRef.id_komoditas,
      komoditas: komRef.nama_komoditas,
      id_kab_kota: wilRef.id_kab_kota,
      kab_kota: wilRef.nama_kab_kota,
      id_responden: idResp || undefined,
      nama_responden: idResp || undefined,
      tipe_responden: tipeResponden,
      daerah_tujuan: tujuan,
      volume_ton: isLiquid ? 0 : normVol,
      volume_liter: isLiquid ? normVol : 0,
      satuan_dasar: komRef.satuan_dasar,
      jenis_pembeli: String(row.jenis_pembeli || '').trim() || (isKeluarDiy === true ? 'Pedagang Luar DIY' : isKeluarDiy === false ? 'Konsumen / Retailer DIY' : klasifikasiWilayah),
      keluar_diy: isKeluarDiy,
      klasifikasi_wilayah: klasifikasiWilayah
    });
  });

  // 6. Respondents — disusun langsung dari profil_pb, profil_produsen, base_profil, komoditas_utama & laporan_ringkasan
  const compiledRespondents = [];
  for (const [key, prof] of respondentProfiles.entries()) {
    const kabName = prof.kab_kota || 'Kab. Sleman';
    const wilObj = REF_WILAYAH.find(w => w.nama_kab_kota === kabName) || REF_WILAYAH[1];
    // Deterministic jitter around regency coordinates so respondent pins spread naturally across the regency
    let hash = 0;
    for (let i = 0; i < key.length; i++) {
      hash = key.charCodeAt(i) + ((hash << 5) - hash);
    }
    const latJitter = (((Math.abs(hash) % 100) / 100) - 0.5) * 0.085;
    const lngJitter = (((Math.abs(hash >> 4) % 100) / 100) - 0.5) * 0.085;
    const avgWeeklyVol = prof.periods_set.size > 0
      ? Number((prof.total_vol_masuk / prof.periods_set.size).toFixed(2))
      : 0;
    const komList = [...prof.komoditas_set];
    const komUtama = prof.komoditas_utama || komList[0] || 'Beras Medium I';

    compiledRespondents.push({
      uid: `${prof.id_responden}_${prof.tipe_key === 'produsen' ? 'PR' : 'PB'}`,
      id_responden: prof.id_responden,
      nama_responden: prof.id_responden,
      tipe_responden: prof.tipe_responden,
      kabupaten: kabName,
      komoditas_utama: komUtama,
      komoditas_list: komList.length > 0 ? komList : [komUtama],
      status: 'Aktif',
      status_laporan: 'Aktif Melapor',
      volume_mingguan: avgWeeklyVol > 0
        ? `${avgWeeklyVol.toLocaleString('id-ID', { maximumFractionDigits: 2 })} ${prof.satuan_dasar}`
        : '–', // M17: jangan tulis "1.5" saat tanpa volume
      latitude: Number(((wilObj?.latitude || -7.797) + latJitter).toFixed(5)),
      longitude: Number(((wilObj?.longitude || 110.37) + lngJitter).toFixed(5)),
      alamat: `${kabName}, D.I. Yogyakarta`,
    });
  }
  const respondents = compiledRespondents.length > 0 ? compiledRespondents : (refs.respondents || []);

  const finalDataset = {
    REF_WILAYAH,
    REF_KOMODITAS,
    REF_KALENDER: REF_KALENDER.map(k => ({
      id_periode: k.id_periode,
      label_periode: k.label_periode,
      label_singkat: k.label_singkat,
      tgl_mulai: k.tgl_mulai,
      nama_bulan: k.nama_bulan,
      minggu_ke: k.minggu_ke
    })),
    REF_SATUAN,
    REF_KLASTER_RESPONDEN,
    laporan_ringkasan,
    arus_masuk,
    arus_keluar,
    respondents,
    quality_issues: [],
    reconciliation: {
      arusMasuk: { total: rawIn.length, dihitung: inCounted, ditandai: inFlagged, tidakDihitung: inExcluded },
      arusKeluar: { total: rawOut.length, dihitung: outCounted, ditandai: outFlagged, tidakDihitung: outExcluded },
      skipped: report.skipped,
      assumedKg: report.assumedKg,
      unknownPlaces: report.unknownPlaces,
    }
  };

  return {
    dataset: finalDataset,
    report,
    REF_KALENDER,
    counts: { rawLR: rawLR.length, rawIn: rawIn.length, rawOut: rawOut.length }
  };
}

