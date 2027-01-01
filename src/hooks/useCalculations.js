// Custom Hook: useCalculations
// Menghubungkan Zustand state dengan modul kalkulasi murni (src/calculations)
// Bank Indonesia KPw DIY · PSEKUIN UPN Veteran Yogyakarta
//
// AUDIT FIX LOG (21 Sep 2026):
// - BUG-4: Local matchKomoditas / matchWilayah / matchKlaster dihapus.
//   Diganti import dari unified matchers di coreCalculations.js.

import { useMemo } from 'react';
import { useDashboardStore } from '../store/useDashboardStore';
import { REF_KALENDER, REF_KOMODITAS } from '../data/seedData.js';
import { computeWeekCompleteness } from '../utils/periodCompleteness.js';
import {
  calculateVolumeMasuk,
  calculateVolumeKeluar,
  calculateVolumePerMinggu,
  detectDominantUnit,
  calculateNeracaBersih,
  calculateStatusNeraca,
  calculateAvgHargaBeli,
  calculateAvgHargaJual,
  calculateMarginRp,
  calculateMarginKotorRp,
  calculateMarginPct,
  calculateMarkupPct,
  getMarginClassification,
  calculateTotalSusut,
  calculateTingkatSusutPct,
  calculateTotalStokAkhir,
  calculateCakupanStok,
  calculatePctLuarDiy,
  calculateDeltaPct,
  calculateMatrixNeracaTab1,
  calculateButterflyData,
  calculateTab2GroupedMatrix,
  calculateTab2Decomposition,
  calculateTab3PriceMatrix,
  calculateTab3MarginRanking,
  calculateTab3ScatterData,
  calculateTab3RegionPrices,
  calculateHistoricalTrends,
  calculateTab4RegionalDeltas,
  calculateTab4CommodityEvolution,
  calculateQualityMetrics,
  calculateQualityByRegion,
  calculateQualityByCommodity,
  calculateEwsMetrics,
  // AUDIT FIX: Unified matchers — single source of truth
  matchKomoditasUnified,
  matchWilayahUnified,
  matchKlasterUnified,
} from '../calculations/index.js';

export function useCalculations(options = {}) {
  const flowUnitOption = options?.flowUnit || 'Ton';
  const {
    data,
    selectedPeriode,
    selectedKomoditas,
    selectedWilayah,
    selectedKlaster,
    // Tab-local filters (kept in store for backwards compat but global slicers take priority)
    tab2Responden,
    ewsDatabase,
  } = useDashboardStore();

  const calculations = useMemo(() => {
    const rawRingkasan     = data?.laporan_ringkasan || [];
    const rawArusMasuk     = data?.arus_masuk || [];
    const rawArusKeluar    = data?.arus_keluar || [];
    const rawRespondents   = data?.respondents || [];
    const rawQualityIssues = data?.quality_issues || [];
    const cleaningReport   = data?.cleaning_report || null;

    // ─────────────────────────────────────────────────────────────────
    // 1. Periode Context
    //    selectedPeriode bisa string tunggal atau string[] (multi-select)
    // ─────────────────────────────────────────────────────────────────
    // M07: urutkan seluruh kalender menurut tanggal untuk mencari minggu TEPAT sebelumnya
    const fullKalenderSorted = [...(data?.REF_KALENDER || REF_KALENDER)]
      .sort((a, b) => new Date(a.tgl_mulai) - new Date(b.tgl_mulai));
    const tglMap = new Map(fullKalenderSorted.map(k => [k.id_periode, new Date(k.tgl_mulai).getTime()]));

    const pidsWithData = new Set(rawRingkasan.filter(r => !r.is_deleted && (r.volume_ton > 0 || r.volume_liter > 0)).map(r => r.id_periode));
    const sortedKalender = fullKalenderSorted.filter(k => pidsWithData.has(k.id_periode));

    // Normalisasi selectedPeriode ke array dan urutkan menurut tanggal (bukan urutan klik)
    const periodeArrayRaw = Array.isArray(selectedPeriode)
      ? selectedPeriode
      : (selectedPeriode && selectedPeriode !== 'Semua' && selectedPeriode !== 'All')
        ? [selectedPeriode]
        : [];
    const periodeArray = [...periodeArrayRaw].sort((a, b) => (tglMap.get(a) || 0) - (tglMap.get(b) || 0));

    // "Semua periode" (array kosong) = semua minggu yang ada datanya → tetap dirata-rata per minggu
    const isMultiPeriode = periodeArray.length > 1 || (periodeArray.length === 0 && sortedKalender.length > 1);
    const jumlahPeriode  = periodeArray.length || sortedKalender.length || 1;

    // M07: minggu pembanding harus TEPAT 1 minggu sebelumnya di kalender; jika tidak ada data → null ("–")
    const lastSelectedPeriode = periodeArray.length === 1 ? periodeArray[0] : (periodeArray[periodeArray.length - 1] || selectedPeriode);
    const exactIdx = fullKalenderSorted.findIndex(k => k.id_periode === lastSelectedPeriode);
    const candidatePrev = (!isMultiPeriode && exactIdx > 0) ? fullKalenderSorted[exactIdx - 1] : null;
    const prevPeriodObj = (candidatePrev && pidsWithData.has(candidatePrev.id_periode)) ? candidatePrev : null;

    // ─────────────────────────────────────────────────────────────────
    // 2. Helper matching functions — GUNAKAN UNIFIED MATCHERS (BUG-4 FIX)
    //    matchKomoditasUnified / matchWilayahUnified / matchKlasterUnified
    //    di-import dari coreCalculations.js (single source of truth).
    //    Local copies dihapus untuk mencegah divergensi regex antar tab.
    // ─────────────────────────────────────────────────────────────────

    // ─────────────────────────────────────────────────────────────────
    // 3. Filter function untuk laporan_ringkasan
    //    Support multi-periode: jika periodeArray kosong → semua periode
    // ─────────────────────────────────────────────────────────────────
    const isAllKomoditas = !selectedKomoditas || selectedKomoditas === 'Semua' || selectedKomoditas === 'Semua Komoditas' || selectedKomoditas === 'All';
    const activeFlowUnit = isAllKomoditas
      ? (flowUnitOption === 'Liter' ? 'Liter' : 'Ton')
      : (String(selectedKomoditas).toLowerCase().includes('minyak') || String(selectedKomoditas).toLowerCase().includes('liter') ? 'Liter' : 'Ton');

    const filterRingkasan = (rows, override = {}) => {
      const targetPeriodeArr = override.periode !== undefined
        ? (Array.isArray(override.periode) ? override.periode : override.periode ? [override.periode] : [])
        : periodeArray;

      const targetKomoditas = override.komoditas !== undefined ? override.komoditas : selectedKomoditas;
      const targetWilayah   = override.wilayah   !== undefined ? override.wilayah   : selectedWilayah;
      const targetKlaster   = override.klaster   !== undefined ? override.klaster   : selectedKlaster;
      const useAllUnit      = override.komoditas === undefined && isAllKomoditas;

      return rows.filter(r => {
        if (r.is_deleted) return false;
        // Multi-periode filter: jika array kosong → semua periode
        if (targetPeriodeArr.length > 0 && !targetPeriodeArr.includes(r.id_periode)) return false;
        if (!matchKomoditasUnified(r.komoditas || r.id_komoditas, targetKomoditas)) return false;
        // M03: saat Semua Komoditas dipilih, pisahkan Ton dan Liter (tidak pernah dicampur)
        if (useAllUnit && (r.satuan_dasar === 'Liter' ? 'Liter' : 'Ton') !== activeFlowUnit) return false;
        if (!matchWilayahUnified(r.kab_kota || r.id_kab_kota, targetWilayah)) return false;
        if (!matchKlasterUnified(r.tipe_responden, targetKlaster)) return false;
        return true;
      });
    };

    // ─────────────────────────────────────────────────────────────────
    // 4. KPI Metrik Periode Aktif & Sebelumnya
    //    Saat multi-periode: tampilkan rata-rata per minggu (bukan total)
    // ─────────────────────────────────────────────────────────────────
    const currRows = filterRingkasan(rawRingkasan);
    const prevRows = prevPeriodObj
      ? filterRingkasan(rawRingkasan, { periode: prevPeriodObj.id_periode })
      : [];

    // Detect dominant unit for current filter (Ton, Liter, or Mixed)
    const dominantUnit = detectDominantUnit(currRows);

    const getMetricsObject = (rows, numPeriode = 1) => {
      // Jika multi-periode, gunakan rata-rata per minggu untuk variabel aliran (flow)
      const volMasuk  = numPeriode > 1
        ? calculateVolumePerMinggu(rows, numPeriode, 'vol_masuk_ton')
        : calculateVolumeMasuk(rows);
      const volKeluar = numPeriode > 1
        ? calculateVolumePerMinggu(rows, numPeriode, 'vol_keluar_ton')
        : calculateVolumeKeluar(rows);

      // Total Susut & Tingkat Susut
      const totalSusut = calculateTotalSusut(rows);
      const avgSusutPerMinggu = numPeriode > 1 ? Number((totalSusut / numPeriode).toFixed(2)) : totalSusut;
      const tingkatSusutPct = calculateTingkatSusutPct(avgSusutPerMinggu, volMasuk);

      // Neraca Bersih = Masuk - Keluar - Susut
      const neracaBersih  = calculateNeracaBersih(volMasuk, volKeluar, avgSusutPerMinggu);
      const statusNeraca  = calculateStatusNeraca(neracaBersih, volMasuk);

      // Stok Akhir (Multi-minggu: posisi minggu terakhir)
      // Stok adalah posisi (stock), bukan aliran → ambil minggu terakhir saja, jangan dijumlah antar minggu
      const latestPid     = rows.reduce((max, r) => (!max || r.id_periode > max ? r.id_periode : max), null);
      const stokAkhir     = calculateTotalStokAkhir(numPeriode > 1 ? rows.filter(r => r.id_periode === latestPid) : rows);
      const cakupanStok   = calculateCakupanStok(stokAkhir, volKeluar);

      // Harga VWAP
      const avgHargaBeli  = calculateAvgHargaBeli(rows);
      const avgHargaJual  = calculateAvgHargaJual(rows);

      // Marjin Kotor Tataniaga per Laporan (Tertimbang Volume)
      const marginRp      = calculateMarginKotorRp(rows) || calculateMarginRp(avgHargaJual, avgHargaBeli);
      const marginPct     = calculateMarginPct(marginRp, avgHargaJual);
      const markupPct     = calculateMarkupPct(marginRp, avgHargaBeli);
      const marginLabel   = getMarginClassification(marginPct);

      return {
        volMasuk,
        volKeluar,
        totalSusut: avgSusutPerMinggu,
        tingkatSusutPct,
        neracaBersih,
        statusNeraca,
        stokAkhir,
        cakupanStok,
        avgHargaBeli,
        avgHargaJual,
        marginRp,
        marginPct,
        markupPct,
        marginLabel,
        countRecords: rows.length,
        isMultiPeriode: numPeriode > 1,
        dominantUnit: detectDominantUnit(rows),
      };
    };

    const currentMetrics = getMetricsObject(currRows, jumlahPeriode);
    const prevMetrics    = getMetricsObject(prevRows, 1);

    // M06: deteksi minggu belum lengkap (< 80% median 8 minggu sebelumnya) sesuai filter aktif
    const weekCompleteness = computeWeekCompleteness(
      rawRingkasan,
      data?.REF_KALENDER || REF_KALENDER,
      undefined,
      {
        komoditas: isAllKomoditas ? null : selectedKomoditas,
        wilayah: selectedWilayah,
        klaster: selectedKlaster,
      }
    );
    const activeIncomplete = periodeArray.length === 1
      ? Boolean(weekCompleteness.byPeriod[periodeArray[0]]?.isIncomplete)
      : false;
    const activeReporterInfo = periodeArray.length === 1
      ? weekCompleteness.byPeriod[periodeArray[0]] || null
      : null;

    const deltas = {
      volMasukDelta:       (isMultiPeriode || activeIncomplete) ? null : calculateDeltaPct(currentMetrics.volMasuk, prevMetrics.volMasuk),
      volKeluarDelta:      (isMultiPeriode || activeIncomplete) ? null : calculateDeltaPct(currentMetrics.volKeluar, prevMetrics.volKeluar),
      neracaDelta:         (isMultiPeriode || activeIncomplete) ? null : Number((currentMetrics.neracaBersih - prevMetrics.neracaBersih).toFixed(2)),
      hargaJualDelta:      (isMultiPeriode || activeIncomplete) ? null : calculateDeltaPct(currentMetrics.avgHargaJual, prevMetrics.avgHargaJual),
      hargaBeliDelta:      (isMultiPeriode || activeIncomplete) ? null : calculateDeltaPct(currentMetrics.avgHargaBeli, prevMetrics.avgHargaBeli),
      marginDelta:         (isMultiPeriode || activeIncomplete) ? null : Number((currentMetrics.marginPct - prevMetrics.marginPct).toFixed(1)), // Dalam poin persentase (p.p.)
      isMultiPeriodeDelta: isMultiPeriode,
      isIncompleteWeek:    activeIncomplete,
      // false = tidak ada minggu pembanding / multi-periode / belum lengkap → UI menampilkan "–", bukan 0%
      hasPrev:             !isMultiPeriode && !activeIncomplete && prevRows.length > 0 && prevMetrics.volMasuk > 0,
    };

    // ─────────────────────────────────────────────────────────────────
    // 5. Arus Masuk & Keluar (filtered)
    // ─────────────────────────────────────────────────────────────────
    const filterFlows = (rows) => {
      return rows.filter(r => {
        if (periodeArray.length > 0 && !periodeArray.includes(r.id_periode)) return false;
        if (!matchKomoditasUnified(r.komoditas || r.id_komoditas, selectedKomoditas)) return false;
        // M03: pisahkan Ton dan Liter pada arus masuk/keluar
        if ((r.satuan_dasar === 'Liter' ? 'Liter' : 'Ton') !== activeFlowUnit) return false;
        if (!matchWilayahUnified(r.kab_kota || r.id_kab_kota, selectedWilayah)) return false;
        if (!matchKlasterUnified(r.tipe_responden, selectedKlaster)) return false;
        return true;
      });
    };

    const filteredArusMasuk  = filterFlows(rawArusMasuk);
    const filteredArusKeluar = filterFlows(rawArusKeluar);

    // Ketergantungan Eksternal
    const pasokanStats = calculatePctLuarDiy(filteredArusMasuk);
    const pctLuarDiy   = typeof pasokanStats === 'number' ? pasokanStats : (pasokanStats?.pctLuarDiy || 0);

    // Saluran Keluar: Pengiriman Antardaerah (ke Luar DIY) vs Tujuan Dalam DIY
    // Unit-aware: minyak goreng tersimpan di volume_liter, lainnya di volume_ton
    const flowVol = (r) => activeFlowUnit === 'Liter' ? (Number(r.volume_liter) || 0) : (Number(r.volume_ton) || 0);
    const flowDiv = jumlahPeriode > 1 ? jumlahPeriode : 1;
    const totalKeluarFlow        = filteredArusKeluar.reduce((a, b) => a + flowVol(b), 0);
    const volPengirimanLuarDiy   = filteredArusKeluar.filter(r => r.keluar_diy).reduce((a, b) => a + flowVol(b), 0);
    const volTujuanDalamDiy      = totalKeluarFlow - volPengirimanLuarDiy;
    const pctPengirimanLuarDiy   = totalKeluarFlow > 0 ? Number(((volPengirimanLuarDiy / totalKeluarFlow) * 100).toFixed(1)) : 0;
    const pctTujuanDalamDiy      = totalKeluarFlow > 0 ? Number(((volTujuanDalamDiy / totalKeluarFlow) * 100).toFixed(1)) : 0;

    // Aliases for backward compatibility
    const pctReekspor        = pctPengirimanLuarDiy;
    const pctLokalKeluar     = pctTujuanDalamDiy;
    const volReeksporKeluar  = Number((volPengirimanLuarDiy / flowDiv).toFixed(2));
    const volLokalKeluar     = Number((volTujuanDalamDiy / flowDiv).toFixed(2));

    // Top 5 Sumber Pasokan (dibagi jumlahPeriode saat multi-periode agar konsisten dengan KPI rata-rata/minggu)
    const originMap = {};
    filteredArusMasuk.forEach(item => {
      const k = item.daerah_asal || 'Lainnya';
      if (!originMap[k]) originMap[k] = { name: k, volume: 0, luar_diy: item.luar_diy };
      originMap[k].volume += flowVol(item) / flowDiv;
    });
    const top5Origins = Object.values(originMap)
      .sort((a, b) => b.volume - a.volume)
      .slice(0, 5)
      .map(item => ({ ...item, volume: Number(item.volume.toFixed(2)) }));

    // M11: sumber dominan LUAR DIY hanya dari baris dengan luar_diy === true
    const top5ExternalOrigins = Object.values(originMap)
      .filter(item => item.luar_diy === true)
      .sort((a, b) => b.volume - a.volume)
      .slice(0, 5)
      .map(item => ({ ...item, volume: Number(item.volume.toFixed(2)) }));

    // Top 5 Tujuan Distribusi (dibagi jumlahPeriode saat multi-periode agar konsisten dengan KPI rata-rata/minggu)
    const destMap = {};
    filteredArusKeluar.forEach(item => {
      const k = item.daerah_tujuan || 'Lainnya';
      if (!destMap[k]) destMap[k] = { name: k, volume: 0, keluar_diy: item.keluar_diy };
      destMap[k].volume += flowVol(item) / flowDiv;
    });
    const top5Destinations = Object.values(destMap)
      .sort((a, b) => b.volume - a.volume)
      .slice(0, 5)
      .map(item => ({ ...item, volume: Number(item.volume.toFixed(2)) }));

    // ─────────────────────────────────────────────────────────────────
    // 6. Dynamic Available Options (Slicer mengikuti referensi data)
    //    Komoditas: semua yang ada di REF_KOMODITAS selalu aktif
    //    Periode/Wilayah: berdasarkan data aktif (is_deleted = false)
    // ─────────────────────────────────────────────────────────────────
    const activeRows = rawRingkasan.filter(r => !r.is_deleted);
    // Periode & Wilayah: hanya yang ada di data non-deleted
    const availablePeriodeIds = new Set(
      activeRows.filter(r => Number(r.volume_ton) > 0 || Number(r.volume_liter) > 0).map(r => r.id_periode)
    );
    const availableKabKota    = new Set(activeRows.map(r => r.kab_kota));
    const availableKomoditasNames = new Set(rawRingkasan.map(r => r.komoditas).filter(Boolean));

    // ─────────────────────────────────────────────────────────────────
    // 7. Visualisasi per Tab (Semua mendukung single maupun multi-periode rata-rata/minggu)
    // ─────────────────────────────────────────────────────────────────
    const targetPeriodFilter = periodeArray.length > 0 ? periodeArray : 'Semua';

    // Tab 1: pakai targetPeriodFilter & jumlahPeriode agar sejalan dengan KPI
    const matrixNeraca  = calculateMatrixNeracaTab1(rawRingkasan, targetPeriodFilter, selectedKlaster, jumlahPeriode);
    const butterflyData = calculateButterflyData(rawRingkasan, targetPeriodFilter, selectedWilayah, selectedKlaster, jumlahPeriode);

    // Historical trends: selalu semua periode (chart multi-line)
    const historicalTrends = calculateHistoricalTrends(rawRingkasan, selectedKomoditas, selectedWilayah, selectedKlaster);

    // Tab 2: Matriks Arus & Dekomposisi Rantai Pasok (mengikuti global slicers)
    const tab2RowsForMatrix = rawRingkasan.filter(r => {
      if (r.is_deleted) return false;
      if (periodeArray.length > 0 && !periodeArray.includes(r.id_periode)) return false;
      return true;
    });
    const respondentFilterLabel = selectedKlaster === 'pedagang_besar' ? 'Pedagang Besar' : selectedKlaster === 'produsen' ? 'Produsen' : 'Semua';
    const tab2GroupedMatrix  = calculateTab2GroupedMatrix(tab2RowsForMatrix, targetPeriodFilter, respondentFilterLabel, jumlahPeriode);
    const tab2Decomposition  = calculateTab2Decomposition(tab2RowsForMatrix, targetPeriodFilter, selectedKomoditas, jumlahPeriode);

    // Tab 3: Harga & Marjin (VWAP di seluruh periode terpilih)
    const tab3PriceMatrix   = calculateTab3PriceMatrix(rawRingkasan, targetPeriodFilter, selectedWilayah, selectedKlaster);
    const tab3MarginRanking = calculateTab3MarginRanking(tab3PriceMatrix);
    const tab3ScatterData   = calculateTab3ScatterData(tab3PriceMatrix, butterflyData);
    const tab3RegionPrices  = calculateTab3RegionPrices(rawRingkasan, targetPeriodFilter, selectedKomoditas, selectedKlaster);

    const pricesList     = tab3RegionPrices.map(r => r.hargaJual).filter(p => p > 0);
    const maxRegionPrice = Math.max(...(pricesList.length ? pricesList : [0]));
    const minRegionPrice = Math.min(...(pricesList.length ? pricesList : [0]));

    // Tab 4: Tren Antarwaktu (mengikuti global slicers)
    const tab4RegionalDeltas      = calculateTab4RegionalDeltas(rawRingkasan, lastSelectedPeriode, prevPeriodObj, selectedKomoditas);
    const tab4CommodityEvolution  = calculateTab4CommodityEvolution(rawRingkasan);

    // Tab 5: Quality & Cleaning — passes real respondents count (M08)
    const { qualityCounts, qualitySummaryTable } = calculateQualityMetrics(rawRingkasan, rawQualityIssues, rawRespondents);
    const qualityByRegion    = calculateQualityByRegion(rawRingkasan);
    const qualityByCommodity = calculateQualityByCommodity(rawRingkasan);


    return {
      // Active Global Filters (exposed so AiNarrativeService & consumers always know active context)
      selectedPeriode,
      selectedKomoditas,
      selectedWilayah,
      selectedKlaster,

      // KPI
      currentMetrics,
      prevMetrics,
      deltas,
      dominantUnit,
      isMultiPeriode,
      jumlahPeriode,

      // Arus
      filteredArusMasuk,
      filteredArusKeluar,
      pctLuarDiy:     pasokanStats.pctLuarDiy,
      pctLokalMasuk:  pasokanStats.pctLokal,
      volLuarDiyMasuk: Number(((pasokanStats.volLuarDiy || 0) / flowDiv).toFixed(2)),
      volLokalMasuk:  Number(((pasokanStats.volLokal || 0) / flowDiv).toFixed(2)),
      pctReekspor,
      pctLokalKeluar,
      volReeksporKeluar,
      volLokalKeluar,
      top5Origins,
      top5ExternalOrigins,
      top5Destinations,

      // Tab 1
      matrixNeraca,
      butterflyData,
      historicalTrends,

      // Tab 2
      tab2GroupedMatrix,
      tab2Decomposition,

      // Tab 3
      tab3PriceMatrix,
      tab3MarginRanking,
      tab3ScatterData,
      tab3RegionPrices,
      maxRegionPrice,
      minRegionPrice,

      // Tab 4
      tab4RegionalDeltas,
      tab4CommodityEvolution,

      // Tab 5
      qualityMetrics:   qualityCounts,
      qualitySummaryTable,
      qualityByRegion,
      qualityByCommodity,
      cleaningReport,

      // Tab 7 (EWS Analytics — Database 2A uses PIHPS commodity naming, so default to 'All' here)
      ewsMetrics: calculateEwsMetrics(ewsDatabase || data?.ews_data, 'All', 'All'),

      // Metadata
      respondents:      rawRespondents,
      qualityIssues:    rawQualityIssues,

      // Dynamic slicer options (hanya nilai yang ada di data aktif)
      availablePeriodeIds,
      availableKomoditasNames,
      availableKabKota,
      // M06: kelengkapan data mingguan
      weekCompleteness,
      activeReporterInfo,
      isIncompleteWeek: activeIncomplete,
    };
  }, [
    data, ewsDatabase,
    selectedPeriode, selectedKomoditas, selectedWilayah, selectedKlaster,
    tab2Responden, flowUnitOption,
  ]);

  return calculations;
}
