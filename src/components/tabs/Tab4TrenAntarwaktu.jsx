// Tab 4: Tren Antarwaktu dan Perubahan Periode
// Bank Indonesia KPw DIY · PSEKUIN UPN Veteran Yogyakarta

import React, { useMemo, useState } from 'react';
import { useCalculations } from '../../hooks/useCalculations';
import { useDashboardStore } from '../../store/useDashboardStore';
import { REF_KOMODITAS } from '../../data/seedData';
import { GlobalFilterBar } from '../common/GlobalFilterBar';
import { UnitToggle } from '../common/UnitToggle';
import { ExecutiveIntelligenceBox } from '../executive/ExecutiveIntelligenceBox';
import { formatDecimal, formatPercent, formatRupiah } from '../../utils/formatters';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  AreaChart,
  Area,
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
  Percent,
  TrendingUp,
  TrendingDown,
  Coins
} from 'lucide-react';

class Tab4ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("Tab4 Component Error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 bg-rose-50 border border-rose-200 rounded-2xl text-rose-800 space-y-3">
          <h3 className="text-base font-bold">Terjadi Kesalahan pada Render Tab 4 (Tren Antarwaktu)</h3>
          <p className="text-xs font-mono bg-white p-3 rounded-lg border border-rose-200 overflow-x-auto">
            {this.state.error?.toString()}
          </p>
          <button
            onClick={() => this.setState({ hasError: false, error: null })}
            className="px-4 py-2 bg-rose-600 text-white font-semibold text-xs rounded-xl hover:bg-rose-700 transition-colors"
          >
            Coba Muat Ulang Tab
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export function Tab4TrenAntarwaktu() {
  return (
    <Tab4ErrorBoundary>
      <Tab4TrenAntarwaktuContent />
    </Tab4ErrorBoundary>
  );
}

function Tab4TrenAntarwaktuContent() {
  const calculations = useCalculations();
  const { selectedPeriode } = useDashboardStore();

  const {
    deltas = {},
    historicalTrends = [],
    tab4RegionalDeltas = [],
    tab4CommodityEvolution = {},
    dominantUnit,
    isMultiPeriode,
    jumlahPeriode,
    weekCompleteness,
  } = calculations || {};

  const unitLabel = dominantUnit === 'Mixed' ? 'Ton / Liter' : (dominantUnit || 'Ton');
  const isLiter = dominantUnit === 'Liter';
  const priceUnitTitle = isLiter ? 'Rp/liter' : 'Rp/kg';

  // M20: 8 warna kontras berbeda — maksimal 8 seri ditampilkan sekaligus agar warna tidak berulang
  const commColors = [
    '#1E74C7', '#10B981', '#F59E0B', '#EF4444',
    '#8B5CF6', '#0D9488', '#EC4899', '#0A2E5C'
  ];

  // Satuan grafik evolusi: Ton (komoditas padat) atau Liter (minyak goreng), tidak pernah ditumpuk di sumbu yang sama
  const [evoUnit, setEvoUnit] = useState('Ton');
  const [evoGroup, setEvoGroup] = useState('top8'); // 'top8' | 'next'
  const allCommodityNames = useMemo(() => {
    return REF_KOMODITAS.filter(k => (k.satuan_dasar || 'Ton') === evoUnit).map(k => k.nama_komoditas.replace(' (Ton)', '').replace(' (Liter)', ''));
  }, [evoUnit]);

  const rankedCommodityNames = useMemo(() => {
    const evoArr = Array.isArray(tab4CommodityEvolution) ? tab4CommodityEvolution : [];
    const totals = new Map();
    allCommodityNames.forEach(c => totals.set(c, 0));
    evoArr.forEach(row => {
      allCommodityNames.forEach(c => {
        totals.set(c, (totals.get(c) || 0) + (Number(row?.[c]) || 0));
      });
    });
    return [...allCommodityNames].sort((a, b) => (totals.get(b) || 0) - (totals.get(a) || 0));
  }, [allCommodityNames, tab4CommodityEvolution]);

  const visibleCommodityNames = useMemo(() => {
    if (rankedCommodityNames.length <= 8) return rankedCommodityNames;
    return evoGroup === 'top8' ? rankedCommodityNames.slice(0, 8) : rankedCommodityNames.slice(8, 16);
  }, [rankedCommodityNames, evoGroup]);

  const historicalTrendsWithDeltas = useMemo(() => {
    return (historicalTrends || []).map((curr, idx, arr) => {
      const prev = idx > 0 ? arr[idx - 1] : null;
      const isIncomplete = Boolean(weekCompleteness?.byPeriod?.[curr.id_periode]?.isIncomplete);
      const volMasukDelta = (!isIncomplete && prev && prev.volMasuk > 0) ? ((curr.volMasuk - prev.volMasuk) / prev.volMasuk) * 100 : null;
      const volKeluarDelta = (!isIncomplete && prev && prev.volKeluar > 0) ? ((curr.volKeluar - prev.volKeluar) / prev.volKeluar) * 100 : null;
      const hargaJualDelta = (!isIncomplete && prev && prev.hargaJual > 0 && curr.hargaJual > 0) ? ((curr.hargaJual - prev.hargaJual) / prev.hargaJual) * 100 : null;
      return {
        ...curr,
        isIncomplete,
        volMasukDelta,
        volKeluarDelta,
        hargaJualDelta
      };
    });
  }, [historicalTrends, weekCompleteness]);

  // Compute peak inflow period for actionable insight
  const peakPoint = useMemo(() => {
    if (!historicalTrends || historicalTrends.length === 0) return null;
    return [...historicalTrends].sort((a, b) => (b.volMasuk || 0) - (a.volMasuk || 0))[0];
  }, [historicalTrends]);

  return (
    <div className="space-y-4">
      
      {/* 1. UNIFIED GLOBAL SLICER BAR */}
      <GlobalFilterBar showBadge={true} title="Tren Antarwaktu & Dinamika Deret Waktu" subtitle="Perkembangan volume, harga, serta margin perdagangan antar minggu pengamatan" />

      {/* 2. 4-CARD KPI ROW (Consistent Top Hierarchy!) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">

        {/* KPI 1: Vibrant Blue Focal — Momentum Arus Masuk (WoW) */}
        <div className="kpi-blue-card p-5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-blue-100">Momentum Arus Masuk</span>
            <div className="w-9 h-9 rounded-full bg-white text-[#1D4ED8] flex items-center justify-center shrink-0 shadow-xs">
              <ArrowRightCircle className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-white tabular-nums tracking-tight">
            {deltas.hasPrev ? `${deltas.volMasukDelta >= 0 ? '+' : ''}${formatPercent(deltas.volMasukDelta, 2)}` : '–'}
          </div>
          <div className="text-[11px] text-blue-100/90 font-medium truncate">
            {peakPoint
              ? <>Puncak <strong className="text-white">{peakPoint.label}</strong> ({formatDecimal(peakPoint.volMasuk, 1)} {unitLabel})</>
              : (!deltas.hasPrev ? 'Baseline periode' : deltas.volMasukDelta >= 0 ? 'Status: Ekspansi' : 'Status: Kontraksi')}
          </div>
        </div>

        {/* KPI 2: Momentum Arus Keluar (WoW) */}
        <div className="clean-card p-5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#64748B]">Δ Volume Keluar (WoW)</span>
            <div className="w-9 h-9 rounded-full bg-[#0F172A] text-white flex items-center justify-center shrink-0">
              <ArrowLeftCircle className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-[#0F172A] tabular-nums tracking-tight">
            {deltas.hasPrev ? `${deltas.volKeluarDelta >= 0 ? '+' : ''}${formatPercent(deltas.volKeluarDelta, 2)}` : '–'}
          </div>
          <div className="text-[11px] text-[#64748B] font-medium">
            {deltas.hasPrev
              ? <span className={deltas.volKeluarDelta >= 0 ? 'text-emerald-600 font-semibold' : 'text-rose-600 font-semibold'}>
                  {deltas.volKeluarDelta >= 0 ? 'Distribusi meningkat' : 'Distribusi melambat'}
                </span>
              : 'Perubahan vs minggu lalu'}
          </div>
        </div>

        {/* KPI 3: Δ Harga Jual (WoW) */}
        <div className="clean-card p-5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#64748B]">Δ Harga Jual (WoW)</span>
            <div className="w-9 h-9 rounded-full bg-[#2563EB] text-white flex items-center justify-center shrink-0">
              <Coins className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-[#2563EB] tabular-nums tracking-tight">
            {deltas.hasPrev ? `${deltas.hargaJualDelta >= 0 ? '+' : ''}${formatPercent(deltas.hargaJualDelta, 2)}` : '–'}
          </div>
          <div className="text-[11px] text-[#64748B] font-medium">
            {deltas.hasPrev
              ? <>Δ Margin: <strong className="text-[#0F172A]">{deltas.marginDelta >= 0 ? '+' : ''}{formatPercent(deltas.marginDelta, 2)}</strong></>
              : 'Fluktuasi harga mingguan'}
          </div>
        </div>

        {/* KPI 4: Δ Selisih Net (WoW) */}
        <div className="clean-card p-5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#64748B]">Δ Selisih Net (WoW)</span>
            <div className="w-9 h-9 rounded-full bg-[#0F172A] text-white flex items-center justify-center shrink-0">
              <Scale className="w-4 h-4" />
            </div>
          </div>
          <div className={`text-2xl font-extrabold tabular-nums tracking-tight ${deltas.hasPrev && deltas.neracaDelta < 0 ? 'text-rose-600' : 'text-[#0F172A]'}`}>
            {deltas.hasPrev ? `${deltas.neracaDelta >= 0 ? '+' : ''}${formatDecimal(deltas.neracaDelta, 1)}` : '–'}{' '}
            <span className="text-xs font-semibold text-[#64748B]">{unitLabel}</span>
          </div>
          <div className="text-[11px] text-[#64748B] font-medium">
            Perubahan akumulasi stok net
          </div>
        </div>

      </div>

      {/* 3. EXECUTIVE INTELLIGENCE INSIGHT BOX */}
      <ExecutiveIntelligenceBox tabId="tab4" title="Ringkasan Analisis Dinamika & Proyeksi Antarwaktu" />

      {/* 4. PRIMARY VOLUME TREND CHART (Full-Width 12 Cols) */}
      <div className="clean-card p-5" id="chart-tab4-vol-trend">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-xs font-bold text-[#101828] uppercase tracking-wider">
              Dinamika Volume Arus Masuk &amp; Keluar Antarwaktu
            </h3>
            <p className="text-[10.5px] text-[#64748B]">Pergerakan mingguan ({unitLabel})</p>
          </div>
          <div className="flex items-center gap-3 text-[10.5px] font-semibold text-[#344054]">
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#0EA5E9]"></span> Masuk</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#14B8A6]"></span> Keluar</span>
          </div>
        </div>
        <div className="h-64 mt-1">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={historicalTrends} margin={{ top: 10, right: 12, left: -16, bottom: 20 }}>
              <defs>
                <linearGradient id="tab4GradMasuk" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#0EA5E9" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="#0EA5E9" stopOpacity={0.0} />
                </linearGradient>
                <linearGradient id="tab4GradKeluar" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#14B8A6" stopOpacity={0.22} />
                  <stop offset="95%" stopColor="#14B8A6" stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" strokeOpacity={0.55} vertical={false} />
              <XAxis dataKey="label" angle={-25} textAnchor="end" tick={{ fontSize: 9.5, fill: '#64748B' }} interval={0} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 9.5, fill: '#64748B' }} axisLine={false} tickLine={false} tickFormatter={(v) => formatDecimal(v, 1)} />
              <Tooltip formatter={(val, name) => [`${formatDecimal(val, 2)} ${unitLabel}`, name]} />
              <Area type="monotone" dataKey="volMasuk" name="Arus Masuk" stroke="#0EA5E9" strokeWidth={2.5} fill="url(#tab4GradMasuk)" dot={{ r: 3, fill: '#0EA5E9' }} />
              <Area type="monotone" dataKey="volKeluar" name="Arus Keluar" stroke="#14B8A6" strokeWidth={2} fill="url(#tab4GradKeluar)" dot={{ r: 2.5, fill: '#14B8A6' }} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 5. SECONDARY CHARTS (6-6 Split) */}
      <div className="space-y-4">

        {/* Row 2 (2 Panels 6-6): Trend Harga | Selisih Perkembangan */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">

          {/* Panel 2: Trend Harga Antar Waktu (6 cols) */}
          <div className="clean-card p-5 lg:col-span-6 flex flex-col justify-between" id="chart-tab4-price-trend">
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-bold text-[#101828] uppercase tracking-wider">
                  Trend Harga Antar Waktu
                </h3>
                <span className="text-[10px] text-[#64748B] bg-[#F1F5F9] px-2 py-0.5 rounded-md font-medium">{priceUnitTitle}</span>
              </div>
              <div className="h-52 mt-1">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={historicalTrends} margin={{ top: 10, right: 10, left: 18, bottom: 25 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" strokeOpacity={0.55} vertical={false} />
                    <XAxis dataKey="label" angle={-30} textAnchor="end" tick={{ fontSize: 8.5, fill: '#64748B' }} interval={0} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 8.5, fill: '#64748B' }} axisLine={false} tickLine={false} tickFormatter={v => `Rp ${formatDecimal(v/1000, 1)} rb`} />
                    <Tooltip formatter={(val, name) => [formatRupiah(val, 0), name]} />
                    <Line type="monotone" dataKey="hargaJual" name="Harga Jual" stroke="#0EA5E9" strokeWidth={2.5} dot={{ r: 3, fill: '#0EA5E9' }} />
                    <Line type="monotone" dataKey="hargaBeli" name="Harga Beli" stroke="#F59E0B" strokeWidth={2.5} dot={{ r: 3, fill: '#F59E0B' }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="flex justify-center gap-4 text-xs font-medium text-[#344054] pt-2 border-t border-[#F1F5F9]">
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#0EA5E9]"></span> Harga Jual</span>
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B]"></span> Harga Beli</span>
            </div>
          </div>

          {/* Panel 3: Selisih Perkembangan (6 cols) */}
          <div className="clean-card p-5 lg:col-span-6 flex flex-col justify-between" id="chart-tab4-selisih-reg">
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-bold text-[#101828] uppercase tracking-wider">
                  Selisih Perkembangan Wilayah
                </h3>
                <span className="text-[10px] text-[#64748B] bg-[#F1F5F9] px-2 py-0.5 rounded-md font-medium">{unitLabel}</span>
              </div>
              <div className="h-52 mt-1">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={tab4RegionalDeltas} margin={{ top: 15, right: 10, left: -10, bottom: 25 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" strokeOpacity={0.55} vertical={false} />
                    <XAxis dataKey="wilayah" angle={-30} textAnchor="end" tick={{ fontSize: 8.5, fill: '#64748B' }} interval={0} axisLine={false} tickLine={false} tickFormatter={v => v.replace('Kab. ', '')} />
                    <YAxis tick={{ fontSize: 8.5, fill: '#64748B' }} axisLine={false} tickLine={false} tickFormatter={(v) => formatDecimal(v, 2)} />
                    <Tooltip
                      formatter={(val) => [`${formatDecimal(val, 2)} ${unitLabel}`, 'Selisih Perkembangan']}
                    />
                    <Bar dataKey="selisihPerkembangan" radius={[4, 4, 0, 0]}>
                      {tab4RegionalDeltas.map((entry, idx) => (
                        <Cell key={`b-${idx}`} fill={entry.selisihPerkembangan >= 0 ? '#10B981' : '#EF4444'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="flex justify-center gap-4 text-xs font-medium text-[#344054] pt-2 border-t border-[#F1F5F9]">
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#10B981]"></span> Pertumbuhan (+)</span>
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#EF4444]"></span> Penurunan (-)</span>
            </div>
          </div>

        </div>

        {/* Bottom Panel: Evolusi Volume per Komoditas */}
        <div className="clean-card p-5 relative z-20" id="chart-tab4-comm-evo">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-xs font-bold text-[#101828] uppercase tracking-wider">
                Evolusi Arus Masuk per Komoditas Pangan
              </h3>
              <p className="text-[10.5px] text-[#64748B]">Dinamika pasokan mingguan komoditas utama DIY ({evoUnit === 'Liter' ? 'minyak goreng, Liter' : 'Ton'})</p>
            </div>
            <div className="flex items-center gap-2">
              {rankedCommodityNames.length > 8 && (
                <div className="inline-flex bg-[#F1F5F9] p-0.5 rounded-full border border-[#E2E8F0] text-[10.5px]">
                  <button
                    type="button"
                    onClick={() => setEvoGroup('top8')}
                    className={`px-2.5 py-1 rounded-full font-semibold cursor-pointer ${evoGroup === 'top8' ? 'bg-white text-[#0A2E5C] shadow-2xs' : 'text-[#64748B]'}`}
                  >
                    8 Terbesar
                  </button>
                  <button
                    type="button"
                    onClick={() => setEvoGroup('next')}
                    className={`px-2.5 py-1 rounded-full font-semibold cursor-pointer ${evoGroup === 'next' ? 'bg-white text-[#0A2E5C] shadow-2xs' : 'text-[#64748B]'}`}
                  >
                    Lainnya
                  </button>
                </div>
              )}
              <UnitToggle value={evoUnit} onChange={(u) => { setEvoUnit(u); setEvoGroup('top8'); }} />
            </div>
          </div>

          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={tab4CommodityEvolution} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" strokeOpacity={0.55} vertical={false} />
                <XAxis dataKey="periodeLabel" tick={{ fontSize: 9, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 9, fill: '#64748B' }} axisLine={false} tickLine={false} tickFormatter={(v) => formatDecimal(v, 2)} />
                <Tooltip
                  wrapperStyle={{ zIndex: 99999 }}
                  formatter={(val, name) => [`${formatDecimal(val, 2)} ${evoUnit}`, name]}
                />
                {visibleCommodityNames.map((comm, idx) => (
                  <Area
                    key={comm}
                    type="monotone"
                    dataKey={comm}
                    stackId="1"
                    stroke={commColors[idx % commColors.length]}
                    fill={commColors[idx % commColors.length]}
                    fillOpacity={0.65}
                  />
                ))}
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="flex flex-wrap justify-center gap-3 text-[10.5px] font-medium text-[#344054] mt-3 pt-3 border-t border-[#F1F5F9]">
            {visibleCommodityNames.map((comm, idx) => (
              <span key={comm} className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: commColors[idx % commColors.length] }}></span>
                {comm}
              </span>
            ))}
          </div>
        </div>

        {/* Tabel Ringkasan Perubahan Periode ke Periode */}
        <div className="clean-card p-5 relative z-10" id="table-tab4-summary">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-xs font-bold text-[#101828] uppercase tracking-wider">
                Ringkasan Perubahan Periode ke Periode
              </h3>
              <p className="text-[10.5px] text-[#64748B]">
                Dinamika perkembangan volume, harga, dan marjin antar minggu pengamatan beserta persentase perubahan (WoW)
              </p>
            </div>
            <span className="text-[10px] text-[#64748B] bg-[#F1F5F9] px-2.5 py-1 rounded-md font-semibold">Historis Lengkap</span>
          </div>

          <div className="overflow-x-auto border border-[#E2E8F0] rounded-xl max-h-72">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#F8FAFC] text-[#334155] font-semibold text-[10px] border-b border-[#E2E8F0] sticky top-0 z-20">
                <tr>
                  <th className="px-3 py-2 bg-[#F8FAFC] sticky left-0 z-30 border-r border-[#E2E8F0]">Periode</th>
                  <th className="px-3 py-2 text-right">Arus Masuk ({unitLabel})</th>
                  <th className="px-3 py-2 text-right text-[#1E74C7]">Δ Masuk (WoW)</th>
                  <th className="px-3 py-2 text-right">Arus Keluar ({unitLabel})</th>
                  <th className="px-3 py-2 text-right text-[#0D9488]">Δ Keluar (WoW)</th>
                  <th className="px-3 py-2 text-right font-bold">Selisih Net ({unitLabel})</th>
                  <th className="px-3 py-2 text-right text-[#64748B]">Rerata Harga Beli</th>
                  <th className="px-3 py-2 text-right">Rerata Harga Jual</th>
                  <th className="px-3 py-2 text-right text-amber-600">Δ Harga (WoW)</th>
                  <th className="px-3 py-2 text-right font-bold text-[#1D4ED8]">Margin %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] bg-white text-[10.5px]">
                {[...historicalTrendsWithDeltas].reverse().map((row) => {
                  const isMasukPos = (row.volMasukDelta ?? 0) >= 0;
                  const isKeluarPos = (row.volKeluarDelta ?? 0) >= 0;
                  const isHargaPos = (row.hargaJualDelta ?? 0) >= 0;
                  return (
                    <tr key={row.id_periode} className="hover:bg-[#F8FAFC] transition-colors">
                      <td className="px-3 py-2 font-bold text-[#101828] sticky left-0 bg-white z-10 border-r border-[#F1F5F9]">
                        {row.id_periode}
                        {row.isIncomplete && (
                          <span className="ml-1.5 text-[9px] font-semibold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                            Belum lengkap
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-[#334155]">{formatDecimal(row.volMasuk, 2)}</td>
                      <td className={`px-3 py-2 text-right font-mono font-bold ${row.volMasukDelta === null ? 'text-[#94A3B8]' : isMasukPos ? 'text-emerald-600' : 'text-rose-600'}`}>
                        {row.volMasukDelta !== null ? `${isMasukPos ? '+' : ''}${formatDecimal(row.volMasukDelta, 1)}%` : '–'}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-[#334155]">{formatDecimal(row.volKeluar, 2)}</td>
                      <td className={`px-3 py-2 text-right font-mono font-bold ${row.volKeluarDelta === null ? 'text-[#94A3B8]' : isKeluarPos ? 'text-[#0D9488]' : 'text-amber-600'}`}>
                        {row.volKeluarDelta !== null ? `${isKeluarPos ? '+' : ''}${formatDecimal(row.volKeluarDelta, 1)}%` : '–'}
                      </td>
                      <td className={`px-3 py-2 text-right font-mono font-bold ${row.neraca >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                        {row.neraca > 0 ? `+${formatDecimal(row.neraca, 2)}` : formatDecimal(row.neraca, 2)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-[#64748B]">{formatRupiah(row.hargaBeli)}</td>
                      <td className="px-3 py-2 text-right font-mono text-[#101828]">{formatRupiah(row.hargaJual)}</td>
                      <td className={`px-3 py-2 text-right font-mono font-bold ${row.hargaJualDelta === null ? 'text-[#94A3B8]' : isHargaPos ? 'text-amber-600' : 'text-emerald-600'}`}>
                        {row.hargaJualDelta !== null ? `${isHargaPos ? '+' : ''}${formatDecimal(row.hargaJualDelta, 1)}%` : '–'}
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-bold text-[#1D4ED8]">{formatPercent(row.marginPct, 1)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

      </div>

    </div>
  );
}
