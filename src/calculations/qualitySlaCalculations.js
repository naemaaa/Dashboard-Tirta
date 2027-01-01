/**
 * ============================================================================
 * MODUL KALKULASI KUALITAS DATA & AUDIT SLA KONSISTENSI
 * Referensi Lengkap DAX Measures Dashboard Komoditas DIY v1.0 - Bab 7
 * Bank Indonesia KPw DIY · PSEKUIN UPN Veteran Yogyakarta
 *
 * M08: Semua angka pengganti/karangan (180, 36, 18, 0.98, 0.97, 98.0, 98.5, 97.5)
 * telah dihapus. Kombinasi tanpa data mengembalikan null ("–") dan tidak ikut dirata-rata.
 * ============================================================================
 */

import { REF_KOMODITAS, REF_WILAYAH } from '../data/seedData.js';
import { matchKomoditasUnified } from './coreCalculations.js';

/**
 * 1. Menghitung Metrik Kualitas & Integritas Data Survei
 */
export function calculateQualityMetrics(rawRingkasan = [], rawQualityIssues = [], respondents = []) {
  const masukRows = rawRingkasan.filter(r => r.jenis_aliran === 'vol_masuk_ton');

  const totalRecords = masukRows.length;
  const deletedRecords = masukRows.filter(r => r.is_deleted === true || r.is_deleted === 'TRUE').length;
  const activeRecords = masukRows.filter(r => !r.is_deleted || r.is_deleted === 'FALSE').length;

  const missingPriceCount = masukRows.filter(
    r => (!r.is_deleted || r.is_deleted === 'FALSE') &&
         (!r.harga_beli || Number(r.harga_beli) === 0 || !r.harga_jual || Number(r.harga_jual) === 0)
  ).length;

  const zeroVolumeCount = masukRows.filter(
    r => (!r.is_deleted || r.is_deleted === 'FALSE') &&
         (!r.volume_ton || Number(r.volume_ton) === 0) &&
         (!r.volume_liter || Number(r.volume_liter) === 0) &&
         (!r.Value || Number(r.Value) === 0)
  ).length;

  const missingPeriodCount = masukRows.filter(
    r => (!r.is_deleted || r.is_deleted === 'FALSE') && (!r.id_periode || r.id_periode === '')
  ).length;

  const unitAnomalyCount = rawQualityIssues.filter(i => i.jenis_isu === 'Anomali Satuan').length;
  const invalidRegionCount = rawQualityIssues.filter(i => i.jenis_isu === 'Wilayah Non-Standar').length;

  const emptyCount = missingPriceCount + zeroVolumeCount;
  const anomaliCount = unitAnomalyCount + missingPeriodCount + invalidRegionCount;

  const reportingRespondents = new Set(
    masukRows.map(r => `${r.id_responden || r.nama_responden}|${r.tipe_responden || ''}`)
  ).size;
  const totalRegisteredRespondents = Array.isArray(respondents) && respondents.length > 0
    ? respondents.length
    : null;
  const responseRatePercent = totalRegisteredRespondents && totalRegisteredRespondents > 0
    ? Number(((reportingRespondents / totalRegisteredRespondents) * 100).toFixed(1))
    : null;

  const kelengkapanPercent = activeRecords > 0
    ? Number((((activeRecords - (emptyCount + anomaliCount)) / activeRecords) * 100).toFixed(1))
    : null;

  const emptyPercent = activeRecords > 0 ? Number(((emptyCount / activeRecords) * 100).toFixed(1)) : null;
  const anomaliPercent = activeRecords > 0 ? Number(((anomaliCount / activeRecords) * 100).toFixed(1)) : null;

  const labelStatusKualitas = kelengkapanPercent === null
    ? '–'
    : kelengkapanPercent >= 95 ? 'Lengkap' : kelengkapanPercent >= 80 ? 'Perlu Perhatian' : 'Bermasalah';

  // Matriks Kelengkapan per Kab/Kota & Komoditas (kombinasi kosong = null, tidak ikut rata-rata)
  const qualitySummaryTable = REF_KOMODITAS.map(kom => {
    const wilayahScore = {};
    let sumScore = 0;
    let countValid = 0;

    REF_WILAYAH.forEach(wil => {
      const regionKomRows = rawRingkasan.filter(r =>
        r.jenis_aliran === 'vol_masuk_ton' &&
        r.kab_kota === wil.nama_kab_kota &&
        (r.komoditas === kom.nama_komoditas || r.id_komoditas === kom.id_komoditas || matchKomoditasUnified(r.komoditas, kom.nama_komoditas))
      );

      if (regionKomRows.length === 0) {
        wilayahScore[wil.nama_kab_kota] = null;
      } else {
        const complete = regionKomRows.filter(r =>
          !r.is_deleted &&
          Number(r.harga_beli) > 0 &&
          Number(r.harga_jual) > 0 &&
          (Number(r.volume_ton) > 0 || Number(r.volume_liter) > 0)
        ).length;
        const score = Number(((complete / regionKomRows.length) * 100).toFixed(1));
        wilayahScore[wil.nama_kab_kota] = score;
        sumScore += score;
        countValid++;
      }
    });

    const avgScore = countValid > 0 ? Number((sumScore / countValid).toFixed(1)) : null;

    return {
      id_komoditas: kom.id_komoditas,
      komoditas: kom.nama_komoditas,
      wilayahScore,
      avgScore
    };
  });

  return {
    qualityCounts: {
      totalRecords,
      activeRecords,
      deletedRecords,
      totalRegisteredRespondents,
      reportingRespondents,
      responseRatePercent,
      missingPriceCount,
      zeroVolumeCount,
      unitAnomalyCount,
      missingPeriodCount,
      invalidRegionCount,
      kelengkapanPercent,
      anomaliCount,
      anomaliPercent,
      emptyCount,
      emptyPercent,
      labelStatusKualitas
    },
    kelengkapanPercent,
    responseRatePercent,
    labelStatusKualitas,
    summaryTable: qualitySummaryTable
  };
}

/**
 * 2. Kelengkapan Data per Kabupaten/Kota — Real-time Calculation (tanpa data = null)
 */
export function calculateQualityByRegion(rawRingkasan = []) {
  const rawRows = Array.isArray(rawRingkasan) ? rawRingkasan : [];

  return REF_WILAYAH.map((wil) => {
    const regionRows = rawRows.filter(
      r => r.jenis_aliran === 'vol_masuk_ton' && r.kab_kota === wil.nama_kab_kota
    );
    const totalLaporan = regionRows.length;

    if (totalLaporan === 0) {
      return {
        wilayah: wil.nama_kab_kota.replace('Kab. ', ''),
        kelengkapan: null,
        totalLaporan: 0,
        completeRecords: 0,
        isProblematic: false,
        status: '–'
      };
    }

    const completeRecords = regionRows.filter(r =>
      !r.is_deleted &&
      Number(r.harga_beli) > 0 &&
      Number(r.harga_jual) > 0 &&
      (Number(r.volume_ton) > 0 || Number(r.volume_liter) > 0)
    ).length;

    const completeness = Number(((completeRecords / totalLaporan) * 100).toFixed(1));

    return {
      wilayah: wil.nama_kab_kota.replace('Kab. ', ''),
      kelengkapan: completeness,
      totalLaporan,
      completeRecords,
      isProblematic: completeness < 95,
      status: completeness >= 95 ? 'Lengkap' : completeness >= 80 ? 'Perlu Perhatian' : 'Bermasalah'
    };
  });
}

/**
 * 3. Kelengkapan Data per Komoditas — Real-time Calculation (tanpa data = null)
 */
export function calculateQualityByCommodity(rawRingkasan = []) {
  const rawRows = Array.isArray(rawRingkasan) ? rawRingkasan : [];

  return REF_KOMODITAS.map((kom) => {
    const komRows = rawRows.filter(
      r => r.jenis_aliran === 'vol_masuk_ton' &&
           (r.komoditas === kom.nama_komoditas || r.id_komoditas === kom.id_komoditas ||
            matchKomoditasUnified(r.komoditas, kom.nama_komoditas))
    );
    const totalRecord = komRows.length;

    if (totalRecord === 0) {
      return {
        komoditas: kom.nama_komoditas,
        totalRecord: 0,
        completeRecords: 0,
        kelengkapan: null,
        status: '–'
      };
    }

    const completeRecords = komRows.filter(r =>
      !r.is_deleted &&
      Number(r.harga_beli) > 0 &&
      Number(r.harga_jual) > 0 &&
      (Number(r.volume_ton) > 0 || Number(r.volume_liter) > 0)
    ).length;

    const pct = Number(((completeRecords / totalRecord) * 100).toFixed(1));

    return {
      komoditas: kom.nama_komoditas,
      totalRecord,
      completeRecords,
      kelengkapan: pct,
      status: pct >= 95 ? 'Lengkap' : pct >= 80 ? 'Perlu Perhatian' : 'Bermasalah'
    };
  });
}
