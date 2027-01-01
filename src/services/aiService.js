// Executive Intelligence Engine & AI Narrative Generator
// Bank Indonesia KPw DIY · PSEKUIN UPN Veteran Yogyakarta

import { matchKomoditasUnified, matchWilayahUnified } from '../calculations/coreCalculations.js';

export class AiNarrativeService {
  /**
   * Helper: format periode label cleanly
   */
  static formatPeriodeContext(selectedPeriode, isMultiPeriode, jumlahPeriode) {
    if (!selectedPeriode || selectedPeriode === 'Semua' || (Array.isArray(selectedPeriode) && selectedPeriode.length === 0)) {
      return `Semua Periode (${jumlahPeriode || 21} minggu, rata-rata/minggu)`;
    }
    if (Array.isArray(selectedPeriode)) {
      if (selectedPeriode.length === 1) return selectedPeriode[0].replace('PER_', '').replace('_', '-');
      return `${selectedPeriode.length} Minggu Terpilih (rata-rata/minggu)`;
    }
    return String(selectedPeriode).replace('PER_', '').replace('_', '-');
  }

  /**
   * Helper: count active respondents matching current filters
   */
  static getFilteredRespondentsStats(respondents = [], selectedKomoditas, selectedWilayah, selectedKlaster) {
    const filtered = (respondents || []).filter(r => {
      if (selectedWilayah && selectedWilayah !== 'Semua' && selectedWilayah !== 'Semua Wilayah DIY') {
        if (!matchWilayahUnified(r.kabupaten || r.kab_kota, selectedWilayah)) return false;
      }
      if (selectedKlaster && selectedKlaster !== 'semua' && selectedKlaster !== 'Semua') {
        const t = (r.tipe_responden || '').toLowerCase();
        if (selectedKlaster === 'pedagang_besar' && !t.includes('pedagang') && !t.includes('pb')) return false;
        if (selectedKlaster === 'produsen' && !t.includes('produsen')) return false;
      }
      if (selectedKomoditas && selectedKomoditas !== 'Semua' && selectedKomoditas !== 'Semua Komoditas') {
        const list = Array.isArray(r.komoditas_list) && r.komoditas_list.length > 0
          ? r.komoditas_list
          : [r.komoditas_utama].filter(Boolean);
        if (list.length > 0 && !list.some(k => matchKomoditasUnified(k, selectedKomoditas))) return false;
      }
      return true;
    });
    const produsenCount = filtered.filter(r => (r.tipe_responden || '').toLowerCase().includes('produsen')).length;
    const pedagangCount = filtered.length - produsenCount;
    return { totalResp: filtered.length, pedagangCount, produsenCount };
  }

  /**
   * Generates 3 strategic intelligence cards based on active calculation metrics for Tab 1
   */
  static generateExecutiveInsights(metrics = {}, globalFilters = {}, refreshCycle = 0, timeLabel = '') {
    const {
      currentMetrics = { volMasuk: 0, volKeluar: 0, neracaBersih: 0, statusNeraca: 'SEIMBANG', marginPct: 0, marginRp: 0, avgHargaBeli: 0, avgHargaJual: 0, stokAkhir: 0, cakupanStok: 0 },
      deltas = { volMasukDelta: 0, volKeluarDelta: 0, hargaJualDelta: 0, neracaDelta: 0, marginDelta: 0, isMultiPeriodeDelta: false, hasPrev: false },
      pctLuarDiy = 0,
      pctLokalKeluar = 0,
      top5Origins = [],
      top5ExternalOrigins = null,
      top5Destinations = [],
      butterflyData = [],
      tab3RegionPrices = [],
      dominantUnit = 'Ton',
      isMultiPeriode = false,
      jumlahPeriode = 1,
    } = metrics;

    const selectedKomoditas = globalFilters.selectedKomoditas || metrics.selectedKomoditas || 'Beras Medium I';
    const selectedWilayah = globalFilters.selectedWilayah || metrics.selectedWilayah || 'Semua Wilayah DIY';
    const selectedPeriode = globalFilters.selectedPeriode || metrics.selectedPeriode || '';
    const periodeText = this.formatPeriodeContext(selectedPeriode, isMultiPeriode, jumlahPeriode);
    const komClean = selectedKomoditas.replace(' (Ton)', '').replace(' (Liter)', '');

    const isSurplus = currentMetrics.statusNeraca === 'SURPLUS';
    const isDefisit = currentMetrics.statusNeraca === 'DEFISIT';
    const unitLabel = dominantUnit === 'Liter' ? 'Liter' : 'Ton';
    const priceUnit = dominantUnit === 'Liter' ? 'liter' : 'kg';
    const multiNote = isMultiPeriode ? ` (rata-rata/minggu dari ${jumlahPeriode} periode)` : '';

    const sortedButterfly = Array.isArray(butterflyData) ? [...butterflyData].sort((a, b) => (b.neraca || 0) - (a.neraca || 0)) : [];
    const topSurplus = sortedButterfly[0];
    const topDeficit = sortedButterfly[sortedButterfly.length - 1];

    const isIncomplete = Boolean(deltas?.isIncompleteWeek);
    const hasData = (currentMetrics.volMasuk || 0) > 0 || (currentMetrics.volKeluar || 0) > 0;

    const card1Status = !hasData
      ? 'Belum cukup data'
      : isIncomplete
      ? 'Data belum lengkap'
      : isSurplus ? 'Surplus Pasokan' : isDefisit ? 'Defisit Pasokan' : 'Seimbang';
    const card1Color = (!hasData || isIncomplete) ? 'amber' : isSurplus ? 'green' : isDefisit ? 'red' : 'amber';

    const netVal = Math.abs(currentMetrics.neracaBersih || 0).toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const volInStr = (currentMetrics.volMasuk || 0).toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const volOutStr = (currentMetrics.volKeluar || 0).toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const deltaSign = (deltas?.volMasukDelta || 0) >= 0 ? '+' : '';
    const deltaText = deltas?.hasPrev && deltas?.volMasukDelta != null ? ` (${deltaSign}${(deltas.volMasukDelta).toFixed(1)}% WoW)` : '';

    const variant = refreshCycle % 3;
    let card1Narrative = '';
    if (!hasData) {
      card1Narrative = `Belum cukup data untuk komoditas ${komClean} di ${selectedWilayah} (${periodeText}). Tidak ada laporan volume pada pilihan filter saat ini.`;
    } else if (isIncomplete) {
      card1Narrative = `Data belum lengkap pada periode ${periodeText} untuk ${komClean} di ${selectedWilayah}. Sementara tercatat masuk ${volInStr} ${unitLabel} dan keluar ${volOutStr} ${unitLabel}; perbandingan mingguan tidak dihitung agar tidak terbaca sebagai penurunan.`;
    } else if (selectedKomoditas && selectedKomoditas !== 'Semua' && selectedKomoditas !== 'Semua Komoditas') {
      if (variant === 1) {
        card1Narrative = `[Evaluasi Ketahanan Stok · ${periodeText}] Pada komoditas ${komClean} di ${selectedWilayah}, selisih neraca tercatat ${currentMetrics.neracaBersih >= 0 ? '+' : '-'}${netVal} ${unitLabel} (${currentMetrics.statusNeraca}) dari pasokan masuk ${volInStr} ${unitLabel} dan distribusi keluar ${volOutStr} ${unitLabel}. Posisi stok akhir pedagang tercatat ${(currentMetrics.stokAkhir || 0).toLocaleString('id-ID')} ${unitLabel} (rasio cakupan ${(currentMetrics.cakupanStok || 0).toFixed(1)} minggu kebutuhan).`;
      } else if (variant === 2) {
        card1Narrative = `[Rekomendasi Operasi Pasar · ${periodeText}] Distribusi ${komClean} pada wilayah ${selectedWilayah} mencatat rasio serapan keluar terhadap pasokan masuk sebesar ${currentMetrics.volMasuk > 0 ? ((currentMetrics.volKeluar / currentMetrics.volMasuk) * 100).toFixed(1) : 0}%${deltaText}. ${isDefisit ? 'TPID disarankan mempercepat pasokan penyangga guna menutup defisit arus bersih.' : 'Cadangan pasokan di tingkat distributor memadai untuk meredam gejolak permintaan jangka pendek.'}`;
      } else {
        card1Narrative = `Kondisi neraca komoditas ${komClean} di ${selectedWilayah} (${periodeText}) berada dalam posisi ${currentMetrics.statusNeraca} sebesar ${currentMetrics.neracaBersih >= 0 ? '+' : '-'}${netVal} ${unitLabel}. Arus pasokan masuk tercatat ${volInStr} ${unitLabel}${multiNote}${deltaText} dan volume penjualan/keluar mencapai ${volOutStr} ${unitLabel}.`;
      }
    } else {
      card1Narrative = `Total pasokan pangan DIY (${periodeText}) tercatat ${currentMetrics.statusNeraca} dengan agregat netto ${(currentMetrics.neracaBersih || 0) >= 0 ? '+' : ''}${(currentMetrics.neracaBersih || 0).toFixed(2)} ${unitLabel}. Surplus tertinggi dialami komoditas ${topSurplus?.komoditas || 'Gula Pasir Lokal'} (+${(topSurplus?.neraca || 0).toFixed(2)} ${unitLabel}), sementara defisit terdalam pada ${topDeficit?.komoditas || 'Beras Super II'} (${(topDeficit?.neraca || 0).toFixed(2)} ${unitLabel}).`;
    }

    // 2. Card 2: Ketergantungan Eksternal (M11: hanya dari asal dengan luar_diy === true)
    const extPct = Number((pctLuarDiy || 0).toFixed(1));
    const externalOrigins = Array.isArray(top5ExternalOrigins)
      ? top5ExternalOrigins
      : (top5Origins || []).filter(o => o && o.luar_diy === true);
    const topExternal = externalOrigins[0] || null;
    const topOriginName = topExternal ? topExternal.name : null;
    const topOriginVol = topExternal?.volume ? ` (${topExternal.volume.toLocaleString('id-ID')} ${unitLabel})` : '';
    const topDestName = top5Destinations?.[0]?.name || 'Dalam DIY';
    const card2Color = extPct > 75 ? 'red' : extPct > 45 ? 'amber' : 'green';
    const card2Status = extPct > 75 ? 'Ketergantungan Tinggi' : extPct > 45 ? 'Ketergantungan Sedang' : 'Mandiri Lokal';

    let card2Narrative = '';
    if (!topOriginName) {
      card2Narrative = `Belum ada pasokan tercatat dari luar DIY untuk ${komClean} di ${selectedWilayah} pada periode ini.`;
    } else if (variant === 1) {
      card2Narrative = `Koridor pasokan ${komClean} untuk ${selectedWilayah} dipasok dari luar DIY sebesar ${extPct}% dengan simpul asal luar DIY utama ${topOriginName}${topOriginVol}. Dari sisi hilir, sebesar ${(pctLokalKeluar || 0).toFixed(1)}% arus keluar diserap di dalam DIY (tujuan utama: ${topDestName}).`;
    } else if (variant === 2) {
      card2Narrative = `Mitigasi risiko rantai pasok ${komClean}: pangsa pasokan eksternal ${extPct}% (dominan luar DIY dari ${topOriginName}) ${extPct >= 60 ? 'memerlukan pengawalan kontrak Kerjasama Antar Daerah (KAD) dan pemantauan kelancaran jalur logistik lintas provinsi.' : 'didukung kemandirian produksi internal DIY sebesar ' + (100 - extPct).toFixed(1) + '% yang menjaga resiliensi stok lokal.'}`;
    } else {
      card2Narrative = `Tingkat ketergantungan pasokan ${komClean} terhadap luar wilayah DIY mencapai ${extPct}% dengan sumber luar DIY dominan dari ${topOriginName}${topOriginVol}. `;
      if (extPct >= 65) {
        card2Narrative += `Rekomendasi Kebijakan BI/TPID: Diperlukan penguatan Kerjasama Antar Daerah (KAD) B2B serta fasilitasi distribusi guna menekan biaya logistik menuju ${topDestName}.`;
      } else {
        card2Narrative += `Pasokan lokal DIY berkontribusi ${(100 - extPct).toFixed(1)}% terhadap kebutuhan wilayah, menjaga kestabilan stok di tingkat distributor.`;
      }
    }

    // 3. Card 3: Stabilitas Harga & Marjin
    const marginVal = currentMetrics.marginPct || 0;
    const card3Color = marginVal > 5 ? 'green' : marginVal >= 1 ? 'amber' : 'red';
    const card3Status = marginVal > 5 ? 'Marjin Sehat' : marginVal >= 1 ? 'Marjin Normal' : 'Marjin Tipis';

    const hbStr = Math.round(currentMetrics.avgHargaBeli || 0).toLocaleString('id-ID');
    const hjStr = Math.round(currentMetrics.avgHargaJual || 0).toLocaleString('id-ID');
    const marRpStr = Math.round(currentMetrics.marginRp || 0).toLocaleString('id-ID');

    let card3Narrative = `Rata-rata marjin tataniaga ${komClean} berada pada level ${marginVal.toFixed(2)}% (spread Rp ${marRpStr}/${priceUnit}) dari harga beli Rp ${hbStr}/${priceUnit} dan harga jual Rp ${hjStr}/${priceUnit}. `;
    if (tab3RegionPrices && tab3RegionPrices.length > 0) {
      const validRegs = tab3RegionPrices.filter(r => r.hargaJual > 0).sort((a, b) => b.hargaJual - a.hargaJual);
      if (validRegs.length > 1) {
        const highR = validRegs[0];
        const lowR = validRegs[validRegs.length - 1];
        const spread = highR.hargaJual - lowR.hargaJual;
        const avgPrice = validRegs.reduce((a, b) => a + b.hargaJual, 0) / validRegs.length;
        const spreadPct = avgPrice > 0 ? (spread / avgPrice) * 100 : 0;
        const statusDisparitas = spreadPct > 5 ? 'tinggi (perlu pantauan distribusi)' : 'terkendali';
        card3Narrative += `Disparitas antar wilayah tercatat Rp ${spread.toLocaleString('id-ID')}/${priceUnit} (${spreadPct.toFixed(1)}%) — tertinggi di ${highR.wilayah.replace('Kab. ', '')} (Rp ${highR.hargaJual.toLocaleString('id-ID')}) dan terendah di ${lowR.wilayah.replace('Kab. ', '')} (Rp ${lowR.hargaJual.toLocaleString('id-ID')}), status ${statusDisparitas}.`;
      }
    }

    const tsSuffix = timeLabel ? ` · ${timeLabel}` : '';

    return [
      {
        id: 'insight-1',
        category: 'Keseimbangan Pasokan & Stok',
        status: card1Status,
        badgeColor: card1Color,
        content: card1Narrative,
        timestamp: `Sintesis Neraca${tsSuffix}`
      },
      {
        id: 'insight-2',
        category: 'Ketergantungan Eksternal & KAD',
        status: card2Status,
        badgeColor: card2Color,
        content: card2Narrative,
        timestamp: `Jaringan Pasok${tsSuffix}`
      },
      {
        id: 'insight-3',
        category: 'Stabilitas Harga & Marjin',
        status: card3Status,
        badgeColor: card3Color,
        content: card3Narrative,
        timestamp: `Analisis Tataniaga${tsSuffix}`
      }
    ];
  }

  /**
   * Generates Tab 2: Detail Arus Masuk & Keluar Insights
   */
  static generateTab2Insights(metrics = {}, globalFilters = {}, refreshCycle = 0, timeLabel = '') {
    const {
      currentMetrics = { volMasuk: 0, volKeluar: 0, neracaBersih: 0, statusNeraca: 'SEIMBANG' },
      butterflyData = [],
      tab2Decomposition = [],
      respondents = [],
      top5Origins = [],
      top5ExternalOrigins = null,
      top5Destinations = [],
      pctLuarDiy = 0,
      dominantUnit = 'Ton',
      isMultiPeriode = false,
      jumlahPeriode = 1,
    } = metrics;

    const selectedKomoditas = globalFilters.selectedKomoditas || metrics.selectedKomoditas || 'Beras Medium I';
    const selectedWilayah = globalFilters.selectedWilayah || metrics.selectedWilayah || 'Semua Wilayah DIY';
    const selectedKlaster = globalFilters.selectedKlaster || metrics.selectedKlaster || 'semua';
    const selectedPeriode = globalFilters.selectedPeriode || metrics.selectedPeriode || '';
    const periodeText = this.formatPeriodeContext(selectedPeriode, isMultiPeriode, jumlahPeriode);
    const komClean = selectedKomoditas.replace(' (Ton)', '').replace(' (Liter)', '');
    const unitLabel = dominantUnit === 'Liter' ? 'Liter' : 'Ton';

    const sortedFlows = Array.isArray(butterflyData) ? [...butterflyData].sort((a, b) => (b.volMasuk || 0) - (a.volMasuk || 0)) : [];
    const topInflow = sortedFlows[0] || { komoditas: komClean, volMasuk: currentMetrics.volMasuk, volKeluar: currentMetrics.volKeluar };

    const activeDecomp = (tab2Decomposition || []).filter(d => d.masuk > 0 || d.keluar > 0).sort((a, b) => b.masuk - a.masuk);
    const topReg = activeDecomp[0]?.wilayah || 'Sleman & Bantul';

    const { totalResp, pedagangCount, produsenCount } = this.getFilteredRespondentsStats(
      respondents, selectedKomoditas, selectedWilayah, selectedKlaster
    );

    const topOrigin = top5Origins?.[0]?.name || 'Luar DIY';
    const topDest = top5Destinations?.[0]?.name || 'Dalam DIY';
    const variant = refreshCycle % 3;
    const tsSuffix = timeLabel ? ` · ${timeLabel}` : '';

    return [
      {
        id: 'tab2-insight-1',
        category: 'Simpul Distribusi & Koridor Utama',
        status: `Fokus: ${komClean}`,
        badgeColor: 'blue',
        content: variant === 1
          ? `Pada periode ${periodeText}, arus masuk ${komClean} di ${selectedWilayah} mencapai ${(currentMetrics.volMasuk || 0).toLocaleString('id-ID')} ${unitLabel} (asal utama: ${topOrigin}) dan arus keluar ${(currentMetrics.volKeluar || 0).toLocaleString('id-ID')} ${unitLabel} (tujuan utama: ${topDest}). Simpul aktivitas tertinggi berada di ${topReg}.`
          : `Dalam perbandingan lintas komoditas (${periodeText}), volume aliran tertinggi dicatat oleh ${topInflow.komoditas} (masuk ${(topInflow.volMasuk || 0).toLocaleString('id-ID')} ${unitLabel}, keluar ${(topInflow.volKeluar || 0).toLocaleString('id-ID')} ${unitLabel}). Untuk ${komClean}, simpul distribusi utama terpusat di ${topReg} dengan asal dominan ${topOrigin}.`,
        timestamp: `Analisis Aliran${tsSuffix}`
      },
      {
        id: 'tab2-insight-2',
        category: 'Dekomposisi Selisih Aliran',
        status: currentMetrics.neracaBersih > 0.01 ? 'Akumulasi Stok (+)' : currentMetrics.neracaBersih < -0.01 ? 'Net-Exporter (-)' : 'Arus Berimbang',
        badgeColor: currentMetrics.neracaBersih > 0.01 ? 'green' : currentMetrics.neracaBersih < -0.01 ? 'red' : 'amber',
        content: `Selisih bersih arus perdagangan ${komClean} (${selectedWilayah}) tercatat ${(currentMetrics.neracaBersih || 0) >= 0 ? '+' : ''}${(currentMetrics.neracaBersih || 0).toFixed(2)} ${unitLabel} dengan pangsa pasokan luar DIY ${(pctLuarDiy || 0).toFixed(1)}%. ${currentMetrics.neracaBersih >= 0 ? 'Surplus aliran mengindikasikan penguatan stok penyangga di gudang distributor lokal.' : 'Defisit aliran menunjukkan ekspansi pengiriman keluar wilayah melebihi pasokan masuk periode berjalan.'}`,
        timestamp: `Dekomposisi Neraca${tsSuffix}`
      },
      {
        id: 'tab2-insight-3',
        category: 'Cakupan Responden & Sampel',
        status: `${totalResp} Responden Aktif`,
        badgeColor: 'purple',
        content: `Filter aktif (${komClean} · ${selectedWilayah}) mencakup ${totalResp} responden panel (${pedagangCount} Pedagang Besar, ${produsenCount} Produsen) dari total ${(respondents || []).length} responden terdaftar di database DIY.`,
        timestamp: `Audit Responden${tsSuffix}`
      }
    ];
  }

  /**
   * Generates Tab 3: Harga & Marjin Insights
   */
  static generateTab3Insights(metrics = {}, globalFilters = {}, refreshCycle = 0, timeLabel = '') {
    const {
      currentMetrics = { marginPct: 0, marginRp: 0, avgHargaBeli: 0, avgHargaJual: 0, marginLabel: 'Normal' },
      deltas = { hargaJualDelta: 0, hasPrev: false },
      tab3MarginRanking = [],
      tab3RegionPrices = [],
      dominantUnit = 'Ton',
    } = metrics;

    const selectedKomoditas = globalFilters.selectedKomoditas || metrics.selectedKomoditas || 'Beras Medium I';
    const selectedWilayah = globalFilters.selectedWilayah || metrics.selectedWilayah || 'Semua Wilayah DIY';
    const komClean = selectedKomoditas.replace(' (Ton)', '').replace(' (Liter)', '');
    const priceUnitLabel = (dominantUnit === 'Liter' || komClean.toLowerCase().includes('minyak')) ? 'liter' : 'kg';

    const margin = currentMetrics.marginPct || 0;
    const rankedWithData = (tab3MarginRanking || []).filter(r => r.hargaJual > 0);
    const topMargin = rankedWithData[0] || { komoditas: komClean, marginPct: margin };
    const lowestMargin = rankedWithData[rankedWithData.length - 1] || { komoditas: komClean, marginPct: margin };

    const validRegs = (tab3RegionPrices || []).filter(r => r.hargaJual > 0).sort((a, b) => b.hargaJual - a.hargaJual);
    const highReg = validRegs[0];
    const lowReg = validRegs[validRegs.length - 1];
    const spread = highReg && lowReg ? highReg.hargaJual - lowReg.hargaJual : 0;
    const avgRegPrice = validRegs.length > 0 ? validRegs.reduce((a, b) => a + b.hargaJual, 0) / validRegs.length : 0;
    const spreadPct = avgRegPrice > 0 ? (spread / avgRegPrice) * 100 : 0;

    const variant = refreshCycle % 3;
    const tsSuffix = timeLabel ? ` · ${timeLabel}` : '';

    return [
      {
        id: 'tab3-insight-1',
        category: 'Struktur Harga & Marjin Tataniaga',
        status: `${currentMetrics.marginLabel || 'Normal'} (${margin.toFixed(2)}%)`,
        badgeColor: margin > 5 ? 'green' : margin >= 1 ? 'amber' : 'red',
        content: variant === 1
          ? `Pada komoditas ${komClean} (${selectedWilayah}), pedagang mencatat harga beli rata-rata tertimbang (VWAP) Rp ${Math.round(currentMetrics.avgHargaBeli || 0).toLocaleString('id-ID')}/${priceUnitLabel} dan harga jual Rp ${Math.round(currentMetrics.avgHargaJual || 0).toLocaleString('id-ID')}/${priceUnitLabel} (spread Rp ${Math.round(currentMetrics.marginRp || 0).toLocaleString('id-ID')}/${priceUnitLabel} atau ${margin.toFixed(2)}%).`
          : `Marjin tataniaga ${komClean} berada pada angka ${margin.toFixed(2)}% (Rp ${Math.round(currentMetrics.marginRp || 0).toLocaleString('id-ID')}/${priceUnitLabel}). Lintas komoditas DIY, marjin tertinggi tercatat pada ${topMargin.komoditas} (${(topMargin.marginPct || 0).toFixed(1)}%) dan terendah pada ${lowestMargin.komoditas} (${(lowestMargin.marginPct || 0).toFixed(1)}%).`,
        timestamp: `Evaluasi Tataniaga${tsSuffix}`
      },
      {
        id: 'tab3-insight-2',
        category: 'Disparitas Harga Antar Wilayah',
        status: validRegs.length < 2 ? 'Wilayah Tunggal' : spreadPct > 5 ? 'Disparitas Tinggi' : 'Disparitas Terkendali',
        badgeColor: validRegs.length < 2 ? 'blue' : spreadPct > 5 ? 'red' : 'green',
        content: validRegs.length >= 2
          ? `Rentang disparitas harga jual ${komClean} antar kabupaten/kota di DIY tercatat Rp ${spread.toLocaleString('id-ID')}/${priceUnitLabel} (${spreadPct.toFixed(1)}% dari rata-rata). Harga tertinggi berada di ${highReg.wilayah.replace('Kab. ', '')} (Rp ${highReg.hargaJual.toLocaleString('id-ID')}) dan terendah di ${lowReg.wilayah.replace('Kab. ', '')} (Rp ${lowReg.hargaJual.toLocaleString('id-ID')}).`
          : `Data harga jual ${komClean} terfokus pada ${highReg?.wilayah || selectedWilayah} sebesar Rp ${Math.round(currentMetrics.avgHargaJual || 0).toLocaleString('id-ID')}/${priceUnitLabel} dengan harga modal Rp ${Math.round(currentMetrics.avgHargaBeli || 0).toLocaleString('id-ID')}/${priceUnitLabel}.`,
        timestamp: `Monitoring Disparitas${tsSuffix}`
      },
      {
        id: 'tab3-insight-3',
        category: 'Transmisi Harga & Rekomendasi TPID',
        status: deltas.hasPrev ? `Δ Harga ${deltas.hargaJualDelta >= 0 ? '+' : ''}${deltas.hargaJualDelta.toFixed(2)}% WoW` : 'Transmisi Stabil',
        badgeColor: Math.abs(deltas.hargaJualDelta || 0) > 3 ? 'amber' : 'blue',
        content: `Pergerakan harga jual ${komClean} ${deltas.hasPrev ? `berubah ${deltas.hargaJualDelta >= 0 ? '+' : ''}${deltas.hargaJualDelta.toFixed(2)}% dibanding minggu sebelumnya` : 'terpantau stabil pada periode berjalan'}. ${spreadPct > 5 ? 'TPID disarankan memfasilitasi pemerataan distribusi menuju wilayah dengan harga di atas rata-rata DIY.' : 'Transmisi harga dari tingkat produsen ke pedagang besar berjalan efisien tanpa indikasi mark-up berlebih.'}`,
        timestamp: `Rekomendasi Kebijakan${tsSuffix}`
      }
    ];
  }

  /**
   * Generates Tab 4: Tren Antarwaktu Insights
   */
  static generateTab4Insights(metrics = {}, globalFilters = {}, refreshCycle = 0, timeLabel = '') {
    const {
      deltas = { volMasukDelta: 0, volKeluarDelta: 0, hargaJualDelta: 0, neracaDelta: 0, marginDelta: 0, hasPrev: false },
      historicalTrends = [],
      tab4RegionalDeltas = [],
      dominantUnit = 'Ton',
    } = metrics;

    const selectedKomoditas = globalFilters.selectedKomoditas || metrics.selectedKomoditas || 'Beras Medium I';
    const selectedWilayah = globalFilters.selectedWilayah || metrics.selectedWilayah || 'Semua Wilayah DIY';
    const komClean = selectedKomoditas.replace(' (Ton)', '').replace(' (Liter)', '');
    const unitLabel = dominantUnit === 'Liter' ? 'Liter' : 'Ton';

    const isIncomplete = Boolean(deltas?.isIncompleteWeek);
    const volInDelta = deltas?.volMasukDelta;
    const volOutDelta = deltas?.volKeluarDelta;
    const priceDelta = deltas?.hargaJualDelta;
    const marginDelta = deltas?.marginDelta;

    const peakPt = [...(historicalTrends || [])].sort((a, b) => (b.volMasuk || 0) - (a.volMasuk || 0))[0];
    // M11: urutkan berdasarkan nilai MUTLAK perubahan (bukan kenaikan positif tertinggi)
    const topChangeReg = [...(tab4RegionalDeltas || [])]
      .filter(r => r.selisihPerkembangan !== null && r.selisihPerkembangan !== undefined)
      .sort((a, b) => Math.abs(b.selisihPerkembangan || 0) - Math.abs(a.selisihPerkembangan || 0))[0];
    const tsSuffix = timeLabel ? ` · ${timeLabel}` : '';

    const momentumStatus = isIncomplete
      ? 'Data belum lengkap'
      : !deltas.hasPrev || volInDelta === null || volInDelta === undefined
      ? 'Belum cukup data'
      : volInDelta > 0 ? `Ekspansi (+${volInDelta.toFixed(1)}%)`
      : volInDelta < 0 ? `Kontraksi (${volInDelta.toFixed(1)}%)`
      : 'Tetap (0,0%)';

    const momentumText = isIncomplete
      ? `Data belum lengkap pada periode terpilih sehingga perubahan mingguan ${komClean} (${selectedWilayah}) tidak dihitung dan tidak diperlakukan sebagai penurunan pasokan.`
      : !deltas.hasPrev || volInDelta === null || volInDelta === undefined
      ? `Belum cukup data pembanding minggu sebelumnya untuk menghitung perubahan mingguan ${komClean} (${selectedWilayah}).`
      : `Arus pasokan masuk ${komClean} (${selectedWilayah}) mengalami ${volInDelta > 0 ? 'peningkatan' : volInDelta < 0 ? 'penurunan' : 'pergerakan tetap'} ${volInDelta >= 0 ? '+' : ''}${volInDelta.toFixed(2)}% WoW, sementara arus keluar bergerak ${volOutDelta !== null && volOutDelta !== undefined ? `${volOutDelta >= 0 ? '+' : ''}${volOutDelta.toFixed(2)}% WoW` : '–'}.`;

    const hasPriceDelta = deltas.hasPrev && priceDelta !== null && priceDelta !== undefined;
    const priceStatus = isIncomplete
      ? 'Data belum lengkap'
      : !hasPriceDelta
      ? 'Belum cukup data'
      : Math.abs(priceDelta) >= 5 ? 'Guncangan Harga'
      : Math.abs(priceDelta) >= 3 ? 'Volatilitas Aktif'
      : 'Harga Relatif Stabil';

    const priceText = isIncomplete
      ? `Data belum lengkap pada periode terpilih sehingga pergerakan harga ${komClean} tidak dievaluasi sebagai gejolak maupun stabilitas.`
      : !hasPriceDelta
      ? `Belum cukup data pembanding untuk menghitung perubahan harga jual ${komClean}.`
      : Math.abs(priceDelta) >= 5
      ? `Terdeteksi perubahan harga tajam sebesar ${priceDelta >= 0 ? '+' : ''}${priceDelta.toFixed(2)}% WoW pada ${komClean}${marginDelta !== null && marginDelta !== undefined ? ` dengan perubahan marjin ${marginDelta >= 0 ? '+' : ''}${marginDelta.toFixed(2)} poin persentase` : ''}. Perlu pemantauan TPID.`
      : Math.abs(priceDelta) >= 3
      ? `Harga jual ${komClean} bergerak aktif sebesar ${priceDelta >= 0 ? '+' : ''}${priceDelta.toFixed(2)}% WoW${marginDelta !== null && marginDelta !== undefined ? ` (marjin ${marginDelta >= 0 ? '+' : ''}${marginDelta.toFixed(2)} poin persentase)` : ''}.`
      : `Harga jual rata-rata ${komClean} bergeser ${priceDelta >= 0 ? '+' : ''}${priceDelta.toFixed(2)}% WoW${marginDelta !== null && marginDelta !== undefined ? ` dengan perubahan marjin ${marginDelta >= 0 ? '+' : ''}${marginDelta.toFixed(2)} poin persentase` : ''}. Tidak terdeteksi guncangan harga (price shock) ekstrem.`;

    return [
      {
        id: 'tab4-insight-1',
        category: 'Momentum Pasokan Mingguan (WoW)',
        status: momentumStatus,
        badgeColor: isIncomplete || !deltas.hasPrev ? 'blue' : volInDelta > 0 ? 'green' : volInDelta < 0 ? 'amber' : 'blue',
        content: `${momentumText} ${peakPt ? `Sepanjang deret waktu, puncak pasokan terjadi pada ${peakPt.label} (${peakPt.volMasuk.toLocaleString('id-ID')} ${unitLabel}).` : ''}`,
        timestamp: `Analisis Tren Mingguan${tsSuffix}`
      },
      {
        id: 'tab4-insight-2',
        category: 'Volatilitas Harga & Marjin Antarwaktu',
        status: priceStatus,
        badgeColor: isIncomplete || !hasPriceDelta ? 'blue' : Math.abs(priceDelta) >= 5 ? 'red' : Math.abs(priceDelta) >= 3 ? 'amber' : 'green',
        content: priceText,
        timestamp: `Stabilitas Harga${tsSuffix}`
      },
      {
        id: 'tab4-insight-3',
        category: 'Perkembangan Spasial Antarperiode',
        status: isIncomplete ? 'Data belum lengkap' : (!deltas.hasPrev || !topChangeReg) ? 'Belum cukup data' : `Terbesar: ${topChangeReg.wilayah}`,
        badgeColor: isIncomplete ? 'amber' : 'blue',
        content: isIncomplete
          ? `Data belum lengkap sehingga perubahan pasokan regional antarperiode tidak disimpulkan.`
          : (deltas.hasPrev && topChangeReg)
          ? `Perubahan volume pasokan regional terbesar tercatat di ${topChangeReg.wilayah} (${topChangeReg.selisihPerkembangan >= 0 ? '+' : ''}${topChangeReg.selisihPerkembangan.toLocaleString('id-ID')} ${unitLabel} vs minggu lalu), dengan perubahan selisih net DIY sebesar ${(deltas.neracaDelta ?? 0) >= 0 ? '+' : ''}${(deltas.neracaDelta ?? 0).toFixed(1)} ${unitLabel}.`
          : `Belum cukup data pembanding minggu sebelumnya untuk perubahan regional.`,
        timestamp: `Proyeksi Antarwaktu${tsSuffix}`
      }
    ];
  }

  /**
   * Generates Tab 5: Peta Spasial Aliran Pangan Insights
   */
  static generateTab5Insights(metrics = {}, globalFilters = {}, refreshCycle = 0, timeLabel = '') {
    const {
      top5Origins = [],
      top5ExternalOrigins = null,
      top5Destinations = [],
      currentMetrics = { volMasuk: 0, volKeluar: 0, neracaBersih: 0 },
      pctLuarDiy = 0,
      pctLokalKeluar = 0,
      respondents = [],
      dominantUnit = 'Ton',
    } = metrics || {};

    const selectedKomoditas = globalFilters.selectedKomoditas || metrics.selectedKomoditas || 'Beras Medium I';
    const selectedWilayah = globalFilters.selectedWilayah || metrics.selectedWilayah || 'Semua Wilayah DIY';
    const selectedKlaster = globalFilters.selectedKlaster || metrics.selectedKlaster || 'semua';
    const komClean = selectedKomoditas.replace(' (Ton)', '').replace(' (Liter)', '');
    const unitLabel = dominantUnit === 'Liter' ? 'Liter' : 'Ton';

    const safePct = Number(pctLuarDiy || 0);
    const originsArr = Array.isArray(top5ExternalOrigins)
      ? top5ExternalOrigins
      : (Array.isArray(top5Origins) ? top5Origins.filter(o => o && o.luar_diy === true) : []);
    const destsArr = Array.isArray(top5Destinations) ? top5Destinations : [];

    const topOrigin = originsArr[0]?.name || '–';
    const topOriginVol = originsArr[0]?.volume ? `${originsArr[0].volume.toLocaleString('id-ID')} ${unitLabel}` : '';
    const topDest = destsArr[0]?.name || 'Dalam DIY';
    const topDestVol = destsArr[0]?.volume ? `${destsArr[0].volume.toLocaleString('id-ID')} ${unitLabel}` : '';

    const { totalResp, pedagangCount, produsenCount } = this.getFilteredRespondentsStats(
      respondents, selectedKomoditas, selectedWilayah, selectedKlaster
    );
    const tsSuffix = timeLabel ? ` · ${timeLabel}` : '';

    return [
      {
        id: 'tab5-insight-1',
        category: 'Koridor Pasokan Antar-Wilayah',
        status: `Luar DIY ${safePct.toFixed(1)}%`,
        badgeColor: 'blue',
        content: `Pada komoditas ${komClean} (${selectedWilayah}), sebesar ${safePct.toFixed(1)}% pasokan masuk berasal dari luar DIY dengan koridor pemasok terbesar dari ${topOrigin}${topOriginVol ? ` (${topOriginVol})` : ''}. Distribusi keluar mengalir utama menuju ${topDest}${topDestVol ? ` (${topDestVol})` : ''} dengan serapan internal DIY ${(pctLokalKeluar || 0).toFixed(1)}%.`,
        timestamp: `Geospatial Flow Engine${tsSuffix}`
      },
      {
        id: 'tab5-insight-2',
        category: 'Sebaran Titik Responden & Sentra',
        status: `${totalResp} Titik Terpetakan`,
        badgeColor: 'green',
        content: `Peta sebaran pinpoint memetakan ${totalResp} fasilitas aktif untuk filter berjalan (${pedagangCount} Pedagang Besar dan ${produsenCount} Produsen) yang tersebar di ${selectedWilayah}.`,
        timestamp: `Spatial Facility Clustering${tsSuffix}`
      },
      {
        id: 'tab5-insight-3',
        category: 'Rekomendasi Rantai Pasok Spasial TPID',
        status: currentMetrics.neracaBersih >= 0 ? 'Koridor Surplus' : 'Optimalisasi KAD',
        badgeColor: currentMetrics.neracaBersih >= 0 ? 'green' : 'amber',
        content: `Neraca spasial ${komClean} tercatat ${(currentMetrics.neracaBersih || 0) >= 0 ? '+' : ''}${(currentMetrics.neracaBersih || 0).toFixed(2)} ${unitLabel}. Rekomendasi kebijakan: Perkuat konektivitas logistik langsung dari ${topOrigin} ke hub distribusi ${selectedWilayah === 'Semua Wilayah DIY' ? '5 Kab/Kota DIY' : selectedWilayah} guna menjaga efisiensi ongkos angkut.`,
        timestamp: `Kebijakan Spasial${tsSuffix}`
      }
    ];
  }

  /**
   * Generates Tab 7: Early Warning System (EWS) Alert Insights
   */
  static generateTab7Insights(metrics = {}, globalFilters = {}, refreshCycle = 0, timeLabel = '') {
    const ewsMetrics = metrics.ewsMetrics || metrics || {};
    const {
      normalCount = 0,
      watchCount = 0,
      warningCount = 0,
      criticalCount = 0,
      overallStatus = 'NORMAL',
      mostCriticalName = 'Gula Pasir Lokal',
      heatmapData = [],
    } = ewsMetrics;

    const ewsKomoditas = metrics.ewsKomoditas || 'All';
    const ewsTipeResponden = metrics.ewsTipeResponden || 'All';
    const pelakuLabel = ewsTipeResponden === 'PB' ? 'Pedagang Besar (PB)' : ewsTipeResponden === 'PE' ? 'Pedagang Eceran (PE)' : ewsTipeResponden === 'PROD' ? 'Produsen (PROD)' : 'Semua Pelaku (Worst-Case)';

    const topItem = (heatmapData || []).find(h => h.komoditas === mostCriticalName) || heatmapData?.[0];
    const pbDev = topItem ? `${topItem.heatmap_pb > 0 ? '+' : ''}${Number(topItem.heatmap_pb).toFixed(1)}%` : '';
    const peDev = topItem ? `${topItem.heatmap_pe > 0 ? '+' : ''}${Number(topItem.heatmap_pe).toFixed(1)}%` : '';

    const criticalColor = overallStatus === 'CRITICAL' ? 'red' : overallStatus === 'WARNING' ? 'amber' : 'green';
    const tsSuffix = timeLabel ? ` · ${timeLabel}` : '';

    return [
      {
        id: 'ews-insight-1',
        category: 'Status ALPS & Early Warning Engine',
        status: `Status: ${overallStatus}`,
        badgeColor: criticalColor,
        content: `Evaluasi EWS DIY pada cakupan ${pelakuLabel} (${ewsKomoditas === 'All' ? `${heatmapData.length} komoditas` : ewsKomoditas}) mencatat ${criticalCount} komoditas berstatus CRITICAL, ${warningCount} WARNING, ${watchCount} WATCH, dan ${normalCount} NORMAL.`,
        timestamp: `BI TPID Early Warning${tsSuffix}`
      },
      {
        id: 'ews-insight-2',
        category: 'Prioritas Pengendalian Tekanan Harga',
        status: mostCriticalName,
        badgeColor: criticalCount > 0 ? 'red' : warningCount > 0 ? 'amber' : 'green',
        content: `Komoditas prioritas utama adalah ${mostCriticalName}${topItem ? ` (status ${topItem.alps}, tekanan harga PB ${pbDev} dan PE ${peDev})` : ''}. Rekomendasi TPID: Lakukan pemantauan pasokan distributor dan siapkan operasi pasar terarah apabila deviasi harga melampaui ambang batas ALPS.`,
        timestamp: `Mitigasi Volatilitas${tsSuffix}`
      },
      {
        id: 'ews-insight-3',
        category: 'Proyeksi Tren & Interval Kepercayaan 95%',
        status: 'Confidence Band 95%',
        badgeColor: 'blue',
        content: `Proyeksi lintasan harga ${ewsKomoditas === 'All' ? mostCriticalName : ewsKomoditas} menggunakan model Seasonal ETS (12-bulan) dengan pita interval kepercayaan 95% mengindikasikan perlunya pengamanan pasokan menjelang periode puncak permintaan musiman.`,
        timestamp: `Forecast Model ALPS${tsSuffix}`
      }
    ];
  }
}

