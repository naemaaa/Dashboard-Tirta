// M06: Deteksi minggu yang datanya belum lengkap berdasarkan jumlah pelapor unik per minggu.
// Dihitung menurut komoditas, wilayah, dan jenis responden yang dipilih.
// Minggu ditandai "Data belum lengkap" jika jumlah pelapor < INCOMPLETE_WEEK_RATIO (80%)
// dari median 8 minggu sebelumnya.
import { INCOMPLETE_WEEK_RATIO } from '../config/env.js';
import {
  matchKomoditasUnified,
  matchWilayahUnified,
  matchKlasterUnified,
} from '../calculations/coreCalculations.js';

function median(values = []) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

export function computeWeekCompleteness(
  laporanRingkasan = [],
  refKalender = [],
  ratio = INCOMPLETE_WEEK_RATIO,
  filters = null
) {
  const reportersByPid = new Map();
  for (const r of laporanRingkasan) {
    if (!r || r.is_deleted || r.jenis_aliran !== 'vol_masuk_ton') continue;
    if (filters) {
      if (filters.komoditas && !matchKomoditasUnified(r.komoditas || r.id_komoditas, filters.komoditas)) continue;
      if (filters.wilayah && !matchWilayahUnified(r.kab_kota || r.id_kab_kota, filters.wilayah)) continue;
      if (filters.klaster && !matchKlasterUnified(r.tipe_responden, filters.klaster)) continue;
    }
    const vol = r.satuan_dasar === 'Liter' ? (Number(r.volume_liter) || 0) : (Number(r.volume_ton) || 0);
    if (vol <= 0) continue;
    if (!reportersByPid.has(r.id_periode)) reportersByPid.set(r.id_periode, new Set());
    reportersByPid.get(r.id_periode).add(`${r.id_responden || r.nama_responden}|${r.tipe_responden || ''}`);
  }

  const ordered = [...refKalender]
    .filter((k) => reportersByPid.has(k.id_periode))
    .sort((a, b) => new Date(a.tgl_mulai) - new Date(b.tgl_mulai));

  const byPeriod = {};
  const incompletePeriodIds = new Set();
  const prevCounts = [];

  for (const k of ordered) {
    const count = reportersByPid.get(k.id_periode)?.size || 0;
    const windowPrev = prevCounts.slice(-8);
    const med = windowPrev.length >= 3 ? median(windowPrev) : 0;
    const isIncomplete = med > 0 && count < ratio * med;
    byPeriod[k.id_periode] = {
      id_periode: k.id_periode,
      reporterCount: count,
      medianPrev8: Number(med.toFixed(1)),
      threshold: med > 0 ? Number((ratio * med).toFixed(1)) : 0,
      isIncomplete,
    };
    if (isIncomplete) incompletePeriodIds.add(k.id_periode);
    prevCounts.push(count);
  }

  const latestComplete = [...ordered].reverse().find((k) => !incompletePeriodIds.has(k.id_periode)) || ordered.at(-1) || null;
  return { byPeriod, incompletePeriodIds, latestComplete, ratio };
}
