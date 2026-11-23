import React, { useState, useMemo } from 'react';
import { useCalculations } from '../../hooks/useCalculations';
import { useDashboardStore } from '../../store/useDashboardStore';
import { UnitToggle } from '../common/UnitToggle';
import { REF_WILAYAH } from '../../data/seedData';
import { GlobalFilterBar } from '../common/GlobalFilterBar';
import { ExecutiveIntelligenceBox } from '../executive/ExecutiveIntelligenceBox';
import { formatDecimal } from '../../utils/formatters';
import { exportToExcel } from '../../utils/exportUtils';
import { PasswordModal } from '../common/PasswordModal';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell
} from 'recharts';
import {
  ArrowRightCircle,
  ArrowLeftCircle,
  Scale,
  Users,
  Sigma,
  Search,
  ChevronLeft,
  ChevronRight,
  Lock,
  Unlock,
  FileSpreadsheet
} from 'lucide-react';

export function Tab2DetailArus() {
  const calculations = useCalculations();
  const {
    selectedPeriode,
    selectedKomoditas = 'Beras Medium I',
    setSelectedKomoditas,
    selectedWilayah,
    selectedKlaster,
    isRespondentUnlocked
  } = useDashboardStore();

  const {
    currentMetrics,
    tab2GroupedMatrix = [],
    tab2Decomposition = [],
    butterflyData = [],
    respondents = [],
    dominantUnit,
    pctLuarDiy = 0,
    top5Origins = [],
    top5Destinations = []
  } = calculations;

  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  // Satuan grafik butterfly & selisih: Ton (komoditas padat) atau Liter (minyak goreng), tidak pernah dicampur
  const [chartUnit, setChartUnit] = useState('Ton');

  const unitLabel = dominantUnit === 'Mixed' ? 'Ton / Liter' : (dominantUnit || 'Ton');
  const komoditasLabel = (selectedKomoditas || 'Beras Medium I').replace(' (Ton)', '').replace(' (Liter)', '');

  // Filter respondents based on active filters (Wilayah, Klaster, Komoditas, & Search)
  const filteredRespondents = useMemo(() => {
    const cleanSelKom = (selectedKomoditas || '').toLowerCase().replace(/\s*\((ton|liter|kg)\)\s*/gi, '').trim();
    const isAllKom = !selectedKomoditas || selectedKomoditas === 'Semua' || selectedKomoditas === 'Semua Komoditas' || cleanSelKom === 'semua' || cleanSelKom === 'semua komoditas';

    return respondents.filter(r => {
      if (selectedWilayah && selectedWilayah !== 'Semua' && selectedWilayah !== 'Semua Wilayah DIY') {
        const rowKab = (r.kabupaten || '').toLowerCase().replace(/^(kab\.|kota)\s*/g, '').trim();
        const selKab = selectedWilayah.toLowerCase().replace(/^(kab\.|kota)\s*/g, '').trim();
        if (rowKab !== selKab && r.kabupaten !== selectedWilayah) return false;
      }
      if (
        !selectedKlaster || selectedKlaster === 'semua' || selectedKlaster === 'Semua' ||
        (selectedKlaster === 'pedagang_besar' && (r.tipe_responden || '').includes('Pedagang')) ||
        (selectedKlaster === 'produsen' && (r.tipe_responden || '').includes('Produsen'))
      ) {
        // match
      } else {
        return false;
      }
      if (!isAllKom) {
        const komList = Array.isArray(r.komoditas_list) && r.komoditas_list.length > 0
          ? r.komoditas_list
          : (r.komoditas_utama ? r.komoditas_utama.split(',').map(s => s.trim()) : []);
        if (komList.length > 0) {
          const matchesKom = komList.some(k => {
            const cleanK = String(k || '').toLowerCase().replace(/\s*\((ton|liter|kg)\)\s*/gi, '').trim();
            return cleanK === cleanSelKom || cleanK.includes(cleanSelKom) || cleanSelKom.includes(cleanK);
          });
          if (!matchesKom) return false;
        }
      }
      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        return (
          r.nama_responden?.toLowerCase().includes(term) ||
          r.id_responden?.toLowerCase().includes(term) ||
          r.kabupaten?.toLowerCase().includes(term) ||
          r.tipe_responden?.toLowerCase().includes(term) ||
          r.komoditas_utama?.toLowerCase().includes(term)
        );
      }
      return true;
    });
  }, [respondents, searchTerm, selectedWilayah, selectedKlaster, selectedKomoditas]);

  const itemsPerPage = 6;
  const totalPages = Math.ceil(filteredRespondents.length / itemsPerPage) || 1;
  const paginatedRespondents = filteredRespondents.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const butterflyChartData = useMemo(() => {
    return (butterflyData || []).filter(b => (b.satuan_dasar || 'Ton') === chartUnit).map(b => ({
      ...b,
      name: (b.komoditas || b.name || '').replace(' (Ton)', '').replace(' (Liter)', ''),
      masukNeg: -Math.abs(b.volMasuk || 0),
      volKeluar: Math.abs(b.volKeluar || 0)
    }));
  }, [butterflyData, chartUnit]);

  const selisihData = useMemo(() => {
    return butterflyData.filter(b => (b.satuan_dasar || 'Ton') === chartUnit).map(b => ({
      name: (b.name || b.komoditas).replace(' (Ton)', '').replace(' (Liter)', ''),
      selisih: b.neraca,
      isPositive: b.neraca >= 0
    })).sort((a, b) => b.selisih - a.selisih);
  }, [butterflyData, chartUnit]);

  const handleExportRespondents = () => {
    exportToExcel(
      filteredRespondents.map(r => ({
        'ID Responden': isRespondentUnlocked ? r.id_responden : '••••••••',
        'Nama Responden / Usaha': isRespondentUnlocked ? r.nama_responden : 'Data Tersandi',
        'Tipe Responden': r.tipe_responden,
        'Kabupaten/Kota': r.kabupaten,
        'Status': r.status || 'Aktif'
      })),
      `Detail_Responden_TIRTA_${selectedPeriode}.xlsx`,
      'Detail Responden'
    );
  };

  const neraca = currentMetrics.neracaBersih || 0;
  const statusLabel = neraca > 0.01 ? 'SURPLUS' : neraca < -0.01 ? 'DEFISIT' : 'SEIMBANG';
  const topOrigin = top5Origins[0]?.name || 'Luar DIY';
  const topDest = top5Destinations[0]?.name || 'Dalam DIY';

  return (
    <div className="space-y-4">
      
      {/* 1. UNIFIED GLOBAL SLICER BAR */}
      <GlobalFilterBar
        showBadge={true}
        title="Detail Arus Masuk, Keluar & Dekomposisi Distrik"
        subtitle="Analisis perbandingan pasokan luar wilayah vs re-ekspor dan profil responden pedagang/produsen"
      />

      {/* 2. STREAMLINE-STYLE 4-CARD KPI ROW (Always First!) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">

        {/* Card 1: Vibrant Blue Focal */}
        <div className="kpi-blue-card p-5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-blue-100">Total Arus Masuk</span>
            <div className="w-9 h-9 rounded-full bg-white text-[#1D4ED8] flex items-center justify-center shrink-0 shadow-xs">
              <ArrowRightCircle className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-white tabular-nums tracking-tight">
            {formatDecimal(currentMetrics.volMasuk, 2)} <span className="text-xs font-semibold text-blue-100">{unitLabel}</span>
          </div>
          <div className="text-[11px] text-blue-100/90 font-medium truncate">Asal terbesar: {topOrigin}</div>
        </div>

        {/* Card 2: Black Circle Badge */}
        <div className="clean-card p-5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#64748B]">Total Arus Keluar</span>
            <div className="w-9 h-9 rounded-full bg-[#0F172A] text-white flex items-center justify-center shrink-0">
              <ArrowLeftCircle className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-[#0F172A] tabular-nums tracking-tight">
            {formatDecimal(currentMetrics.volKeluar, 2)} <span className="text-xs font-semibold text-[#64748B]">{unitLabel}</span>
          </div>
          <div className="text-[11px] text-[#64748B] font-medium truncate">Tujuan utama: {topDest}</div>
        </div>

        {/* Card 3: Blue Circle Badge + Blue Accent Number */}
        <div className="clean-card p-5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#64748B]">Pasokan Luar DIY</span>
            <div className="w-9 h-9 rounded-full bg-[#2563EB] text-white flex items-center justify-center shrink-0">
              <Scale className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-[#2563EB] tabular-nums tracking-tight">
            {(pctLuarDiy || 0).toFixed(1)}%
          </div>
          <div className="text-[11px] text-[#64748B] font-medium">Ketergantungan eksternal</div>
        </div>

        {/* Card 4: Black Circle Badge */}
        <div className="clean-card p-5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#64748B]">Responden Aktif</span>
            <div className="w-9 h-9 rounded-full bg-[#0F172A] text-white flex items-center justify-center shrink-0">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-[#0F172A] tabular-nums tracking-tight">
            {filteredRespondents.length} <span className="text-xs font-semibold text-[#64748B]">Usaha</span>
          </div>
          <div className="text-[11px] text-[#64748B] font-medium truncate">Komoditas: {komoditasLabel}</div>
        </div>

      </div>

      {/* 3. EXECUTIVE INTELLIGENCE BOX */}
      <ExecutiveIntelligenceBox tabId="tab2" title="Ringkasan Analisis Arus & Dekomposisi Distrik" />

      {/* 4. MAIN CONTENT AREA: 7-Col Butterfly + 5-Col (Insight + Selisih Net) */}
      <div className="space-y-4">

        {/* Middle Section: Butterfly Chart & Right Insight+Selisih Stack */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          
          {/* Left: Butterfly Chart (7 cols) */}
          <div className="clean-card p-5 lg:col-span-7 flex flex-col justify-between" id="chart-tab2-butterfly">
            <div>
              <div className="flex items-center justify-between mb-2">
                <div>
                  <h3 className="text-xs font-bold text-[#101828] uppercase tracking-wider">
                    Profil Arus Masuk vs Keluar ({chartUnit})
                  </h3>
                  <p className="text-[10.5px] text-[#64748B]">
                    Membandingkan pasokan luar DIY (Kiri) vs penjualan re-ekspor (Kanan) per komoditas{chartUnit === 'Liter' ? ' (minyak goreng)' : ''}
                  </p>
                </div>
                <div className="flex items-center gap-3 text-[10.5px] font-semibold">
                  <UnitToggle value={chartUnit} onChange={setChartUnit} />
                  <span className="flex items-center gap-1.5 text-[#0EA5E9]">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#0EA5E9]"></span> Masuk
                  </span>
                  <span className="flex items-center gap-1.5 text-[#14B8A6]">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#14B8A6]"></span> Keluar
                  </span>
                </div>
              </div>

              <div className="h-[430px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={butterflyChartData}
                    layout="vertical"
                    margin={{ top: 5, right: 30, left: 110, bottom: 5 }}
                    stackOffset="sign"
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" strokeOpacity={0.55} />
                    <XAxis type="number" tick={{ fontSize: 9, fill: '#64748B' }} tickFormatter={(val) => Math.abs(val)} />
                    <YAxis
                      type="category"
                      dataKey="name"
                      tick={{ fontSize: 9.5, fill: '#334155', fontWeight: 600 }}
                      interval={0}
                      width={100}
                    />
                    <Tooltip
                      formatter={(val, name) => [
                        `${Math.abs(val)} ${chartUnit}`,
                        name === 'masukNeg' ? 'Arus Masuk (Pasokan)' : 'Arus Keluar (Distribusi)'
                      ]}
                    />
                    <Bar dataKey="masukNeg" fill="#0EA5E9" stackId="stack" radius={[4, 0, 0, 4]} />
                    <Bar dataKey="volKeluar" fill="#14B8A6" stackId="stack" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
            
            <div className="text-[10.5px] text-[#64748B] text-center pt-2 border-t border-[#F1F5F9] mt-2">
              Sisi kiri mewakili ketergantungan pasokan luar. Sisi kanan mewakili tingkat distribusi keluar DIY.
            </div>
          </div>

          {/* Right: Clean Insight Card + Selisih Komoditas Chart (5 cols) */}
          <div className="lg:col-span-5 flex flex-col gap-4">
            <div className="clean-card p-5 flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#64748B]">
                    Insight Neraca · {komoditasLabel}
                  </span>
                  <div className="text-2xl font-extrabold text-[#0F172A] tabular-nums mt-0.5">
                    {neraca > 0 ? '+' : ''}{formatDecimal(neraca, 2)}{' '}
                    <span className="text-xs font-semibold text-[#64748B]">{unitLabel}</span>
                  </div>
                </div>
                <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold tracking-wider ${
                  neraca > 0.01
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : neraca < -0.01
                    ? 'bg-rose-50 text-rose-700 border border-rose-200'
                    : 'bg-[#F1F5F9] text-[#475569]'
                }`}>
                  {statusLabel}
                </span>
              </div>
              <p className="text-xs text-[#334155] leading-relaxed">
                Pasokan luar DIY <strong className="text-[#2563EB]">{(pctLuarDiy || 0).toFixed(1)}%</strong>.
                Asal utama: <strong className="text-[#0F172A]">{topOrigin}</strong> · Tujuan utama: <strong className="text-[#0D9488]">{topDest}</strong>.
              </p>
              <div className="w-full h-2 bg-[#F1F5F9] rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#2563EB] to-[#0EA5E9] rounded-full transition-all"
                  style={{ width: `${Math.min(100, Math.max(0, pctLuarDiy || 0))}%` }}
                />
              </div>
            </div>

            <div className="clean-card p-5 flex-1 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <h3 className="text-xs font-bold text-[#101828] uppercase tracking-wider">
                      Selisih Net per Komoditas ({chartUnit})
                    </h3>
                    <p className="text-[10.5px] text-[#64748B]">
                      Hijau = Surplus Net, Merah = Defisit Net
                    </p>
                  </div>
                  <UnitToggle value={chartUnit} onChange={setChartUnit} />
                </div>

                <div className="h-[250px] w-full overflow-y-auto pr-1">
                  {(() => {
                    const active = selisihData.filter(d => Math.abs(d.selisih) >= 0.005);
                    const neutralCount = selisihData.length - active.length;
                    const maxAbs = Math.max(...active.map(d => Math.abs(d.selisih)), 1);
                    if (active.length === 0) {
                      return (
                        <div className="h-full flex items-center justify-center text-xs text-[#94A3B8]">
                          Tidak ada selisih net pada filter ini.
                        </div>
                      );
                    }
                    return (
                      <div className="space-y-1.5">
                        {active.map(d => {
                          const pct = (Math.abs(d.selisih) / maxAbs) * 50;
                          return (
                            <div key={d.name} className="grid grid-cols-[120px_1fr_64px] items-center gap-2 h-6" title={`${d.name}: ${d.selisih > 0 ? '+' : ''}${formatDecimal(d.selisih, 2)} ${chartUnit}`}>
                              <span className="text-[11px] font-medium text-[#334155] truncate">{d.name}</span>
                              <div className="relative h-2.5 bg-[#F1F5F9] rounded-full">
                                <div className="absolute top-[-3px] bottom-[-3px] left-1/2 w-px bg-[#CBD5E1]" />
                                <div
                                  className={`absolute top-0 h-full ${d.isPositive ? 'bg-emerald-500 rounded-r-full' : 'bg-rose-500 rounded-l-full'}`}
                                  style={d.isPositive ? { left: '50%', width: `${pct}%` } : { right: '50%', width: `${pct}%` }}
                                />
                              </div>
                              <span className={`text-[11px] font-semibold tabular-nums text-right ${d.isPositive ? 'text-emerald-600' : 'text-rose-600'}`}>
                                {d.selisih > 0 ? '+' : ''}{formatDecimal(d.selisih, 2)}
                              </span>
                            </div>
                          );
                        })}
                        {neutralCount > 0 && (
                          <div className="text-[10px] text-[#94A3B8] pt-1">
                            + {neutralCount} komoditas lain seimbang (selisih ≈ 0)
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
              </div>

              <div className="flex items-center justify-between text-[10px] text-[#64748B] pt-2 border-t border-[#F1F5F9] mt-2">
                <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-rose-500" />Defisit (net-exporter)</span>
                <span className="flex items-center gap-1.5">Surplus (akumulasi stok)<span className="w-2 h-2 rounded-full bg-emerald-500" /></span>
              </div>
            </div>

          </div>

        </div>

        {/* Bottom Section: Matriks Arus & Daftar Responden */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          
          {/* Left: Matriks Arus Masuk-Keluar per Kab/Kota */}
          <div className="clean-card p-5 lg:col-span-8 flex flex-col justify-between" id="table-tab2-matrix">
            <div>
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="text-xs font-bold text-[#101828] uppercase tracking-wider">
                    Matriks Arus Masuk, Keluar &amp; Selisih per Kab/Kota
                  </h3>
                  <p className="text-[10.5px] text-[#64748B]">
                    Dekomposisi volume per kabupaten/kota DIY (Ton; minyak goreng dalam Liter) — klik baris untuk memfokuskan komoditas
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto border border-[#E2E8F0] rounded-xl max-h-60">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[#F8FAFC] text-[#334155] text-[10px] font-semibold sticky top-0 z-20">
                    <tr className="border-b border-[#E2E8F0]">
                      <th className="px-3 py-2 bg-[#F8FAFC] sticky left-0 z-30 border-r border-[#E2E8F0]" rowSpan="2">Komoditas</th>
                      {REF_WILAYAH.map(w => (
                        <th key={w.id_kab_kota} colSpan="3" className="px-2 py-1.5 text-center border-l border-[#E2E8F0]">
                          {w.nama_kab_kota.replace('Kab. ', '')}
                        </th>
                      ))}
                    </tr>
                    <tr className="border-b border-[#E2E8F0] text-[9.5px] bg-[#F8FAFC]">
                      {REF_WILAYAH.map(w => (
                        <React.Fragment key={`${w.id_kab_kota}-sub`}>
                          <th className="px-1.5 py-1 text-right text-[#1E74C7] border-l border-[#E2E8F0]">Masuk</th>
                          <th className="px-1.5 py-1 text-right text-[#0D9488]">Keluar</th>
                          <th className="px-1.5 py-1 text-right font-bold text-[#0F172A]">Selisih</th>
                        </React.Fragment>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9] bg-white text-[10.5px]">
                    {tab2GroupedMatrix.map(row => {
                      const isSelected = row.komoditas === selectedKomoditas;
                      return (
                        <tr
                          key={row.id_komoditas}
                          onClick={() => setSelectedKomoditas(row.komoditas)}
                          className={`cursor-pointer transition-colors ${isSelected ? 'bg-[#F0F9FF] font-semibold' : 'hover:bg-[#F8FAFC]'}`}
                        >
                          <td className={`px-3 py-1.5 font-medium text-[#101828] whitespace-nowrap sticky left-0 z-10 border-r border-[#F1F5F9] ${isSelected ? 'bg-[#F0F9FF] text-[#1D4ED8] font-bold' : 'bg-white'}`}>
                            {row.komoditas.replace(' (Ton)', '').replace(' (Liter)', '')}
                          </td>
                          {REF_WILAYAH.map(w => {
                            const dataKab = row.wilayahData?.[w.nama_kab_kota] || { masuk: 0, keluar: 0, selisih: 0 };
                            const isSurplus = dataKab.selisih >= 0;
                            return (
                              <React.Fragment key={`${w.id_kab_kota}-val`}>
                                <td className="px-1.5 py-1.5 text-right font-mono text-[#1E74C7] border-l border-[#F1F5F9]">
                                  {dataKab.masuk > 0 ? formatDecimal(dataKab.masuk, 2) : '—'}
                                </td>
                                <td className="px-1.5 py-1.5 text-right font-mono text-[#0D9488]">
                                  {dataKab.keluar > 0 ? formatDecimal(dataKab.keluar, 2) : '—'}
                                </td>
                                <td className={`px-1.5 py-1.5 text-right font-mono font-bold ${
                                  dataKab.selisih === 0 ? 'text-[#94A3B8]' : isSurplus ? 'text-emerald-600' : 'text-rose-600'
                                }`}>
                                  {dataKab.selisih !== 0 ? (isSurplus ? `+${formatDecimal(dataKab.selisih, 2)}` : formatDecimal(dataKab.selisih, 2)) : '—'}
                                </td>
                              </React.Fragment>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="text-[10px] text-[#64748B] text-right pt-2 border-t border-[#F1F5F9] mt-2">
              Selisih = (Masuk - Keluar). Nilai positif menunjukkan surplus pasokan kabupaten.
            </div>
          </div>

          {/* Right: Responden List with Password Modal Trigger */}
          <div className="clean-card p-5 lg:col-span-4 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-2">
                <div>
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                    Responden Survei
                  </h3>
                  <p className="text-[10px] text-slate-500">Sampling pedagang &amp; produsen</p>
                </div>
                
                {/* Export & Lock Status Action Buttons */}
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={handleExportRespondents}
                    title="Export daftar responden ke Excel"
                    className="p-1 rounded-lg text-[#0D3E77] bg-[#F2F7FD] hover:bg-[#DCEAFA] border border-[#B3D4F2] transition-colors cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={() => setShowPasswordModal(true)}
                    title={isRespondentUnlocked ? 'Identitas Terbuka (Authorized)' : 'Klik untuk Buka Password Otorisasi'}
                    className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                      isRespondentUnlocked
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-[#0A2E5C] text-white hover:bg-[#071D3D] shadow-xs'
                    }`}
                  >
                    {isRespondentUnlocked ? (
                      <>
                        <Unlock className="w-3 h-3 text-emerald-600" />
                        <span>Terbuka</span>
                      </>
                    ) : (
                      <>
                        <Lock className="w-3 h-3 text-[#C89B3C]" />
                        <span>Buka Password</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Search Box */}
              <div className="relative w-full mb-2">
                <Search className="w-3 h-3 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Cari Responden..."
                  value={searchTerm}
                  onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                  className="w-full pl-7 pr-2 py-1 text-[10px] bg-slate-50 border border-slate-200 rounded-lg outline-none focus:border-[#1E74C7]"
                />
              </div>

              {/* Table */}
              <div className="overflow-x-auto border border-slate-200/80 rounded-xl max-h-40">
                <table className="w-full text-[10px] text-left">
                  <thead className="bg-slate-50 text-slate-700 font-semibold sticky top-0">
                    <tr className="border-b border-slate-200">
                      <th className="px-2.5 py-1.5">Nama Responden</th>
                      <th className="px-1.5 py-1.5">id_responden</th>
                      <th className="px-1.5 py-1.5">Tipe</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {paginatedRespondents.map((resp, idx) => (
                      <tr key={resp.uid || `${resp.id_responden}-${idx}`} className="hover:bg-slate-50 transition-colors">
                        <td className="px-2.5 py-1.5 font-medium text-slate-900 truncate max-w-[110px]">
                          {isRespondentUnlocked ? (
                            resp.nama_responden
                          ) : (
                            <span className="text-slate-400 font-mono select-none">
                              Responden #{((currentPage - 1) * itemsPerPage) + idx + 1}
                            </span>
                          )}
                        </td>
                        <td className="px-1.5 py-1.5 font-mono text-slate-500 text-[9px] truncate max-w-[80px]">
                          {isRespondentUnlocked ? resp.id_responden : '••••••••'}
                        </td>
                        <td className="px-1.5 py-1.5 text-slate-600 truncate max-w-[70px]">{resp.tipe_responden}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Pagination & Status Footer */}
            <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-100 text-[10px] text-slate-500">
              <span>{filteredRespondents.length} responden</span>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="p-1 border border-slate-200 rounded-md disabled:opacity-30 hover:bg-slate-50 cursor-pointer"
                >
                  <ChevronLeft className="w-3 h-3" />
                </button>
                <span className="font-mono">{currentPage}/{totalPages}</span>
                <button
                  onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  className="p-1 border border-slate-200 rounded-md disabled:opacity-30 hover:bg-slate-50 cursor-pointer"
                >
                  <ChevronRight className="w-3 h-3" />
                </button>
              </div>
            </div>

          </div>

        </div>

      </div>

      {/* Password Modal Popup Triggered Directly by Action Buttons */}
      <PasswordModal
        isOpen={showPasswordModal}
        onClose={() => setShowPasswordModal(false)}
        title="Otorisasi Akses Responden TPID"
        subtitle="Masukkan Kata Sandi / PIN Otorisasi TPID BI DIY untuk membuka identitas responden tersandi."
      />

    </div>
  );
}
