/**
 * ============================================================================
 * MODUL KALKULASI MATRIKS ALIRAN & BUTTERFLY CHART
 * PRD Dashboard Komoditas DIY v1.0 - Section 6.3 & Section 7.2
 * Bank Indonesia KPw DIY · PSEKUIN UPN Veteran Yogyakarta
 * ============================================================================
 *
 * AUDIT FIX LOG (21 Sep 2026):
 * - BUG-4: Local matchKomoditas / matchWilayah / matchKlaster dihapus.
 *   Diganti import dari matchKomoditasUnified, matchWilayahUnified, matchKlasterUnified
 *   di coreCalculations.js — single source of truth untuk semua tab.
 * - BUG-2: Fallback hardcode 'Kab. Sleman' pada calculateGeospatialFlows() dihapus.
 *   Node tidak dikenal kini di-skip (bukan di-assign ke Sleman).
 */

import { REF_KOMODITAS, REF_WILAYAH, GEO_NODES, findGeoNode } from '../data/seedData.js';
import {
  getRowVolume,
  calculateStatusNeraca,
  calculateTotalSusut,
  matchKomoditasUnified,
  matchWilayahUnified,
  matchKlasterUnified
} from './coreCalculations.js';

// matchPeriode mendukung single string maupun string[] (multi-periode)
const matchPeriode = (rowPeriode, targetPeriode) => {
  if (!targetPeriode || targetPeriode === 'Semua' || targetPeriode === 'All') return true;
  if (Array.isArray(targetPeriode)) {
    return targetPeriode.length === 0 || targetPeriode.includes(rowPeriode);
  }
  return rowPeriode === targetPeriode;
};

/**
 * 1. Matriks Neraca Arus per Komoditas x Wilayah (Tab 1 Panel B)
 */
export function calculateMatrixNeracaTab1(rawRingkasan = [], selectedPeriode, selectedKlaster = 'semua', jumlahPeriode = 1) {
  const div = jumlahPeriode > 1 ? jumlahPeriode : 1;
  return REF_KOMODITAS.map(kom => {
    const row = {
      id_komoditas: kom.id_komoditas,
      nama_komoditas: kom.nama_singkat || kom.nama_komoditas.replace(' (Ton)', ''),
      full_name: kom.nama_komoditas,
      total_neraca: 0,
      wilayah: {}
    };

    let totalMasuk = 0;
    let totalKeluar = 0;
    let totalSusut = 0;

    REF_WILAYAH.forEach(wil => {
      const matches = rawRingkasan.filter(r =>
        !r.is_deleted &&
        matchPeriode(r.id_periode, selectedPeriode) &&
        matchKomoditasUnified(r.komoditas, kom.nama_komoditas) &&
        matchWilayahUnified(r.kab_kota, wil.nama_kab_kota) &&
        matchKlasterUnified(r.tipe_responden, selectedKlaster)
      );

      const vIn = matches
        .filter(r => r.jenis_aliran === 'vol_masuk_ton')
        .reduce((sum, r) => sum + getRowVolume(r), 0) / div;

      const vOut = matches
        .filter(r => r.jenis_aliran === 'vol_keluar_ton')
        .reduce((sum, r) => sum + getRowVolume(r), 0) / div;

      const susut = calculateTotalSusut(matches) / div;
      const net = vIn - vOut - susut; // Selisih = Masuk − Keluar − Susut (sama dengan KPI)
      totalSusut += susut;
      row.wilayah[wil.nama_kab_kota] = Number(net.toFixed(2));
      totalMasuk += vIn;
      totalKeluar += vOut;
    });

    row.total_neraca = Number((totalMasuk - totalKeluar - totalSusut).toFixed(2));
    return row;
  });
}

/**
 * 2. Butterfly Mirrored Chart Data (Tab 1 Panel G & Tab 2 Panel C)
 */
export function calculateButterflyData(rawRingkasan = [], selectedPeriode, selectedWilayah = 'Semua Wilayah DIY', selectedKlaster = 'semua', jumlahPeriode = 1) {
  const div = jumlahPeriode > 1 ? jumlahPeriode : 1;
  return REF_KOMODITAS.map(kom => {
    const matches = rawRingkasan.filter(r =>
      !r.is_deleted &&
      matchPeriode(r.id_periode, selectedPeriode) &&
      matchKomoditasUnified(r.komoditas, kom.nama_komoditas) &&
      matchWilayahUnified(r.kab_kota, selectedWilayah) &&
      matchKlasterUnified(r.tipe_responden, selectedKlaster)
    );

    const vIn = matches
      .filter(r => r.jenis_aliran === 'vol_masuk_ton')
      .reduce((sum, r) => sum + getRowVolume(r), 0) / div;

    const vOut = matches
      .filter(r => r.jenis_aliran === 'vol_keluar_ton')
      .reduce((sum, r) => sum + getRowVolume(r), 0) / div;

    const net = vIn - vOut - (calculateTotalSusut(matches) / div); // sama dengan KPI

    return {
      id_komoditas: kom.id_komoditas,
      komoditas: kom.nama_singkat || kom.nama_komoditas.replace(' (Ton)', ''),
      full_name: kom.nama_komoditas,
      satuan_dasar: kom.satuan_dasar || 'Ton',
      volMasuk: Number(vIn.toFixed(2)),
      volKeluar: Number(vOut.toFixed(2)),
      neraca: Number(net.toFixed(2)),
      status: { SURPLUS: 'Surplus', DEFISIT: 'Defisit', SEIMBANG: 'Seimbang' }[calculateStatusNeraca(net, vIn)] // ambang ±5% sama dengan KPI
    };
  }).sort((a, b) => b.volMasuk - a.volMasuk);
}

/**
 * 3. Grouped Rantai Pasok Matrix (Tab 2 Panel B)
 */
export function calculateTab2GroupedMatrix(rawRingkasan = [], selectedPeriode, tab2Responden = 'Semua', jumlahPeriode = 1) {
  const div = jumlahPeriode > 1 ? jumlahPeriode : 1;
  return REF_KOMODITAS.map(kom => {
    const row = {
      komoditas: kom.nama_singkat || kom.nama_komoditas.replace(' (Ton)', ''),
      full_name: kom.nama_komoditas,
      id_komoditas: kom.id_komoditas,
      wilayahData: {},
      totalMasuk: 0,
      totalKeluar: 0,
      totalSelisih: 0,
      totalSusut: 0
    };

    REF_WILAYAH.forEach(wil => {
      const matches = rawRingkasan.filter(r =>
        !r.is_deleted &&
        matchPeriode(r.id_periode, selectedPeriode) &&
        matchKomoditasUnified(r.komoditas, kom.nama_komoditas) &&
        matchWilayahUnified(r.kab_kota, wil.nama_kab_kota) &&
        (tab2Responden === 'Semua' ||
         (tab2Responden === 'Pedagang Besar' && r.tipe_responden === 'pedagang_besar') ||
         (tab2Responden === 'Produsen' && r.tipe_responden === 'produsen'))
      );

      const vIn  = matches.filter(r => r.jenis_aliran === 'vol_masuk_ton').reduce((s, r) => s + getRowVolume(r), 0) / div;
      const vOut = matches.filter(r => r.jenis_aliran === 'vol_keluar_ton').reduce((s, r) => s + getRowVolume(r), 0) / div;
      const susut = calculateTotalSusut(matches) / div;
      const selisih = vIn - vOut - susut; // sama dengan KPI
      row.totalSusut += susut;

      row.wilayahData[wil.nama_kab_kota] = {
        masuk: Number(vIn.toFixed(2)),
        keluar: Number(vOut.toFixed(2)),
        selisih: Number(selisih.toFixed(2))
      };

      row.totalMasuk += vIn;
      row.totalKeluar += vOut;
    });

    row.totalSelisih = Number((row.totalMasuk - row.totalKeluar - row.totalSusut).toFixed(2));
    row.totalMasuk = Number(row.totalMasuk.toFixed(2));
    row.totalKeluar = Number(row.totalKeluar.toFixed(2));
    return row;
  });
}

/**
 * 4. Dekomposisi Selisih per Wilayah untuk Komoditas Terpilih (Tab 2 Panel E)
 */
export function calculateTab2Decomposition(rawRingkasan = [], selectedPeriode, targetKomoditas, jumlahPeriode = 1) {
  const div = jumlahPeriode > 1 ? jumlahPeriode : 1;
  return REF_WILAYAH.map(wil => {
    const matches = rawRingkasan.filter(r =>
      !r.is_deleted &&
      matchPeriode(r.id_periode, selectedPeriode) &&
      matchKomoditasUnified(r.komoditas, targetKomoditas) &&
      matchWilayahUnified(r.kab_kota, wil.nama_kab_kota)
    );

    const vIn  = matches.filter(r => r.jenis_aliran === 'vol_masuk_ton').reduce((s, r) => s + getRowVolume(r), 0) / div;
    const vOut = matches.filter(r => r.jenis_aliran === 'vol_keluar_ton').reduce((s, r) => s + getRowVolume(r), 0) / div;
    const net = vIn - vOut - (calculateTotalSusut(matches) / div); // sama dengan KPI

    return {
      wilayah: wil.label || wil.nama_kab_kota.replace(/^(kab\.|kota)\s*/i, ''),
      full_wilayah: wil.nama_kab_kota,
      masuk: Number(vIn.toFixed(2)),
      keluar: Number(vOut.toFixed(2)),
      selisih: Number(net.toFixed(2)),
      isPositive: net >= 0
    };
  });
}

/**
 * 5. Geospatial Origin-Destination Flow Aggregator (Tab 2 From-To Map)
 *
 * AUDIT FIX (BUG-2): Fallback GEO_NODES['Kab. Sleman'] dihapus.
 * Baris dengan origin/tujuan tidak dikenal kini di-skip (bukan divisualisasikan seolah ke Sleman).
 * Ini mencegah penggelembungan palsu volume Sleman di peta arus.
 */
export function calculateGeospatialFlows(
  arusMasuk = [],
  arusKeluar = [],
  selectedPeriode,
  selectedKomoditas,
  selectedWilayah = 'Semua',
  flowMode = 'all', // 'all', 'inflow', 'outflow'
  selectedKlaster = 'semua',
  jumlahPeriode = 1,
  unitFilter = null // 'Ton' | 'Liter' | null (otomatis bila komoditas spesifik)
) {
  const routesMap = new Map();
  const div = jumlahPeriode > 1 ? jumlahPeriode : 1;
  const isAllKom = !selectedKomoditas || selectedKomoditas === 'Semua' || selectedKomoditas === 'Semua Komoditas' || selectedKomoditas === 'All';
  const activeUnit = isAllKom
    ? (unitFilter === 'Liter' ? 'Liter' : 'Ton')
    : (String(selectedKomoditas).toLowerCase().includes('minyak') || String(selectedKomoditas).toLowerCase().includes('liter') ? 'Liter' : 'Ton');

  const matchPeriodeLocal = (p) => {
    if (!selectedPeriode || selectedPeriode === 'Semua' || selectedPeriode === 'All') return true;
    if (Array.isArray(selectedPeriode)) {
      return selectedPeriode.length === 0 || selectedPeriode.includes(p);
    }
    return p === selectedPeriode;
  };

  const matchKomLocal = (k) => {
    if (isAllKom) return true;
    return matchKomoditasUnified(k, selectedKomoditas);
  };

  const matchUnitLocal = (row) => {
    const rowUnit = row?.satuan_dasar === 'Liter' ? 'Liter' : 'Ton';
    return rowUnit === activeUnit;
  };

  const matchWilLocal = (w) => {
    if (!selectedWilayah || selectedWilayah === 'Semua' || selectedWilayah === 'Semua Wilayah DIY' || selectedWilayah === 'All') return true;
    return matchWilayahUnified(w, selectedWilayah);
  };

  const getFlowRowVolume = (row) => {
    if (!row) return 0;
    if (activeUnit === 'Liter') {
      return Number(row.volume_liter) || 0;
    }
    return Number(row.volume_ton) || 0;
  };

  let unmappedVolume = 0;
  const unmappedSet = new Set();

  // 1. Process Arus Masuk (From: daerah_asal -> To: kab_kota DIY)
  if (flowMode === 'all' || flowMode === 'inflow') {
    arusMasuk.forEach(row => {
      if (!matchPeriodeLocal(row.id_periode) || !matchKomLocal(row.komoditas || row.id_komoditas)) return;
      if (!matchUnitLocal(row)) return;
      if (selectedWilayah !== 'Semua' && selectedWilayah !== 'Semua Wilayah DIY' && !matchWilLocal(row.kab_kota)) return;
      if (!matchKlasterUnified(row.tipe_responden, selectedKlaster)) return;

      const fromName = row.daerah_asal || 'Tidak disebut';
      const toName = row.kab_kota;
      if (!toName) return;
      const vol = getFlowRowVolume(row) / div;
      if (vol <= 0) return;

      const fromNode = findGeoNode(fromName);
      const toNode = findGeoNode(toName);
      if (!fromNode || !toNode) {
        unmappedVolume += vol;
        if (!fromNode) unmappedSet.add(fromName);
        if (!toNode) unmappedSet.add(toName);
        return;
      }

      const key = `${fromNode.name}|${toNode.name}|inflow`;
      if (!routesMap.has(key)) {
        routesMap.set(key, {
          id: key,
          type: 'inflow',
          from: fromNode.name,
          to: toNode.name,
          fromCoords: [fromNode.lng, fromNode.lat],
          toCoords: [toNode.lng, toNode.lat],
          fromLabel: fromNode.label,
          toLabel: toNode.label,
          volume: 0,
          unit: activeUnit,
          commodity: row.komoditas,
          isExternal: Boolean(row.luar_diy),
          partnerType: row.jenis_pemasok || row.tipe_responden || 'Pemasok Pangan'
        });
      }
      routesMap.get(key).volume += vol;
    });
  }

  // 2. Process Arus Keluar (From: kab_kota DIY -> To: daerah_tujuan)
  if (flowMode === 'all' || flowMode === 'outflow') {
    arusKeluar.forEach(row => {
      if (!matchPeriodeLocal(row.id_periode) || !matchKomLocal(row.komoditas || row.id_komoditas)) return;
      if (!matchUnitLocal(row)) return;
      if (selectedWilayah !== 'Semua' && selectedWilayah !== 'Semua Wilayah DIY' && !matchWilLocal(row.kab_kota)) return;
      if (!matchKlasterUnified(row.tipe_responden, selectedKlaster)) return;

      const fromName = row.kab_kota;
      if (!fromName) return;
      const toName = row.daerah_tujuan || 'Tidak disebut';
      const vol = getFlowRowVolume(row) / div;
      if (vol <= 0) return;

      const fromNode = findGeoNode(fromName);
      const toNode = findGeoNode(toName);
      if (!fromNode || !toNode) {
        unmappedVolume += vol;
        if (!fromNode) unmappedSet.add(fromName);
        if (!toNode) unmappedSet.add(toName);
        return;
      }

      const key = `${fromNode.name}|${toNode.name}|outflow`;
      if (!routesMap.has(key)) {
        routesMap.set(key, {
          id: key,
          type: 'outflow',
          from: fromNode.name,
          to: toNode.name,
          fromCoords: [fromNode.lng, fromNode.lat],
          toCoords: [toNode.lng, toNode.lat],
          fromLabel: fromNode.label,
          toLabel: toNode.label,
          volume: 0,
          unit: activeUnit,
          commodity: row.komoditas,
          isExternal: Boolean(row.luar_diy || row.keluar_diy),
          partnerType: row.jenis_pembeli || row.tipe_responden || 'Distribusi Pangan'
        });
      }
      routesMap.get(key).volume += vol;
    });
  }

  const routes = Array.from(routesMap.values()).map(r => ({
    ...r,
    volume: Number(r.volume.toFixed(2))
  })).sort((a, b) => b.volume - a.volume);

  const totalFlowVolume = routes.reduce((s, r) => s + r.volume, 0);

  // Aggregate Node Volumes dynamically for all origin & destination endpoints
  const nodeStatsMap = new Map();

  // Pre-seed with base GEO_NODES
  Object.entries(GEO_NODES).forEach(([key, node]) => {
    const nodeName = node.name || key;
    nodeStatsMap.set(nodeName, {
      ...node,
      name: nodeName,
      totalIn: 0,
      totalOut: 0,
      activeRoutes: 0
    });
  });

  routes.forEach(r => {
    const fromNode = findGeoNode(r.from);
    const toNode = findGeoNode(r.to);
    if (!fromNode || !toNode) return;

    const fromKey = fromNode.name || r.from;
    const toKey = toNode.name || r.to;

    if (!nodeStatsMap.has(fromKey)) {
      nodeStatsMap.set(fromKey, {
        ...fromNode,
        name: fromKey,
        totalIn: 0,
        totalOut: 0,
        activeRoutes: 0
      });
    }
    const fromStat = nodeStatsMap.get(fromKey);
    fromStat.totalOut += r.volume;
    fromStat.activeRoutes += 1;

    if (!nodeStatsMap.has(toKey)) {
      nodeStatsMap.set(toKey, {
        ...toNode,
        name: toKey,
        totalIn: 0,
        totalOut: 0,
        activeRoutes: 0
      });
    }
    const toStat = nodeStatsMap.get(toKey);
    toStat.totalIn += r.volume;
    toStat.activeRoutes += 1;
  });

  const nodeStats = Array.from(nodeStatsMap.values()).filter(
    n => n.totalIn > 0 || n.totalOut > 0 || (n.type && n.type.startsWith('diy'))
  );

  return {
    routes,
    totalFlowVolume: Number(totalFlowVolume.toFixed(2)),
    nodeStats,
    unit: activeUnit,
    unmappedVolume: Number(unmappedVolume.toFixed(2)),
    unmappedLocations: [...unmappedSet].sort(),
  };
}

/**
 * 6. Respondent Pinpoint Location Aggregator (Tab 2 Pinpoint Map)
 */
export function calculateRespondentLocations(respondents = [], targetKomoditas, targetKabupaten, tipeResponden = 'Semua') {
  return respondents.filter((r) => {
    const kabName = r.kabupaten || r.kab || '';
    if (targetKabupaten && targetKabupaten !== 'Semua' && targetKabupaten !== 'Semua Wilayah DIY') {
      const matchKab = matchWilayahUnified(kabName, targetKabupaten);
      if (!matchKab) return false;
    }
    if (targetKomoditas && targetKomoditas !== 'Semua' && targetKomoditas !== 'Semua Komoditas' && targetKomoditas !== 'All') {
      const list = Array.isArray(r.komoditas_list) && r.komoditas_list.length > 0
        ? r.komoditas_list
        : [r.komoditas_utama].filter(Boolean);
      if (list.length > 0 && !list.some(k => matchKomoditasUnified(k, targetKomoditas))) {
        return false;
      }
    }
    const tipe = (r.tipe_responden || r.tipe || '').toLowerCase();
    if ((tipeResponden === 'Pedagang Besar' || tipeResponden === 'pedagang_besar') && !tipe.includes('pedagang') && !tipe.includes('pb')) return false;
    if ((tipeResponden === 'Produsen' || tipeResponden === 'produsen') && !tipe.includes('produsen') && !tipe.includes('gapoktan')) return false;
    return true;
  }).map((r, idx) => {
    const kabName = r.kabupaten || r.kab || 'Kab. Sleman';
    const defaultLat = kabName.includes('Bantul') ? -7.8850 : kabName.includes('Kota') ? -7.7980 : kabName.includes('Kulon') ? -7.8500 : kabName.includes('Gunung') ? -7.9600 : -7.7120;
    const defaultLng = kabName.includes('Bantul') ? 110.3400 : kabName.includes('Kota') ? 110.3650 : kabName.includes('Kulon') ? 110.1600 : kabName.includes('Gunung') ? 110.6100 : 110.3600;
    const tipeLabel = r.tipe_responden || (r.tipe === 'pedagang_besar' ? 'Pedagang Besar' : 'Produsen');
    const idResp = r.id_responden || r.id || `R_${idx + 1}`;
    const uid = r.uid || `${idResp}_${String(tipeLabel).toLowerCase().includes('produsen') ? 'PR' : 'PB'}`;
    
    return {
      ...r,
      uid,
      id_responden: idResp,
      nama_responden: r.nama_responden || r.nama || `Responden #${idx + 1}`,
      tipe_responden: tipeLabel,
      kabupaten: kabName,
      lat: Number(r.latitude || r.lat || defaultLat),
      lng: Number(r.longitude || r.lng || defaultLng),
      komoditas_utama: r.komoditas_utama || 'Beras Medium I',
      volume_mingguan: r.volume_mingguan || '25.0 Ton',
      kapasitas_gudang: r.kapasitas_gudang || '100 Ton',
      alamat: r.alamat || `${kabName}, D.I. Yogyakarta`
    };
  });
}
