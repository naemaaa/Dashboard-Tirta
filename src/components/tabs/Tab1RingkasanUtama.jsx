import React from 'react';
import { useCalculations } from '../../hooks/useCalculations';
import { useDashboardStore } from '../../store/useDashboardStore';
import { GlobalFilterBar } from '../common/GlobalFilterBar';
import { ExecutiveIntelligenceBox } from '../executive/ExecutiveIntelligenceBox';
import { formatDecimal, formatRupiah, formatPercent } from '../../utils/formatters';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  CartesianGrid
} from 'recharts';
import {
  ArrowRightCircle,
  ArrowLeftCircle,
  Scale,
  Percent,
  Coins
} from 'lucide-react';

class Tab1ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, errorInfo) {
    console.error("Tab1 error:", error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 bg-red-50 border border-red-200 rounded-xl text-red-700 font-mono text-xs">
          <h3 className="font-bold text-sm mb-2">Error Rendering Tab 1:</h3>
          <pre>{this.state.error?.toString()}</pre>
          <pre className="mt-2 text-[10px] text-red-500">{this.state.error?.stack}</pre>
        </div>
      );
    }
    return this.props.children;
  }
}

export function Tab1RingkasanUtama() {
  return (
    <Tab1ErrorBoundary>
      <Tab1RingkasanUtamaInner />
    </Tab1ErrorBoundary>
  );
}

function Tab1RingkasanUtamaInner() {
  const calculations = useCalculations();
  const { selectedKomoditas, setSelectedKomoditas } = useDashboardStore();

  const {
    currentMetrics = {},
    deltas = {},
    historicalTrends = [],
    matrixNeraca = [],
    pctLuarDiy = 0,
    pctLokalMasuk = 0,
    pctReekspor = 0,
    pctLokalKeluar = 0,
    top5Origins = [],
    top5Destinations = [],
    dominantUnit,
    isMultiPeriode,
    jumlahPeriode,
    tab3RegionPrices = [],
  } = calculations || {};

  const unitLabel = dominantUnit === 'Mixed' ? 'Ton / Liter' : (dominantUnit || 'Ton');
  const multiPerLabel = isMultiPeriode ? `Rata-rata/minggu (${jumlahPeriode} periode)` : null;

  const volIn = currentMetrics?.volMasuk || 0;
  const volOut = currentMetrics?.volKeluar || 0;
  const neraca = currentMetrics?.neracaBersih || 0;

  const statusLabel = neraca > 0.01 ? 'SURPLUS' : neraca < -0.01 ? 'DEFISIT' : 'SEIMBANG';

  // Donut data with Deep Navy + Cyan/Teal Reference Palette
  const pasokanDonut = [
    { name: 'Luar DIY', value: Number((volIn * ((pctLuarDiy || 0) / 100)).toFixed(2)), color: '#2563EB' },
    { name: 'Dalam DIY (Internal)', value: Number((volIn * ((pctLokalMasuk || 0) / 100)).toFixed(2)), color: '#93C5FD' },
  ];

  const tujuanDonut = [
    { name: 'Dalam DIY (Internal)', value: Number((volOut * ((pctLokalKeluar || 0) / 100)).toFixed(2)), color: '#0EA5E9' },
    { name: 'Luar DIY', value: Number((volOut * ((pctReekspor || 0) / 100)).toFixed(2)), color: '#0B2545' },
  ];

  return (
    <div className="space-y-4">
      
      {/* 1. UNIFIED GLOBAL SLICER BAR */}
      <GlobalFilterBar
        showBadge={true}
        title="Ringkasan Utama & Agregat Neraca Komoditas"
        subtitle="Monitoring agregat volume pasokan, penjualan, serta tingkat margin perdagangan DIY"
      />

      {/* 2. 4-CARD KPI ROW (Streamline-Inspired: Vibrant Blue Focal + Black/Blue Circle Badges) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">

        {/* KPI 1: Vibrant Blue Focal Card */}
        <div className="kpi-blue-card p-5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-blue-100">Volume Masuk</span>
            <div className="w-9 h-9 rounded-full bg-white text-[#1D4ED8] flex items-center justify-center shrink-0 shadow-xs">
              <ArrowRightCircle className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-white tabular-nums tracking-tight">
            {formatDecimal(volIn, 2)}{' '}
            <span className="text-xs font-semibold text-blue-100">{unitLabel}</span>
          </div>
          <div className="text-[11px] text-blue-100/90 font-medium">
            {deltas.hasPrev
              ? `${deltas.volMasukDelta >= 0 ? '+' : ''}${formatPercent(deltas.volMasukDelta, 1)} vs minggu lalu`
              : (multiPerLabel || 'Total pasokan masuk periode aktif')}
          </div>
        </div>

        {/* KPI 2: White Card + Black Circle Badge */}
        <div className="clean-card p-5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#64748B]">Volume Keluar</span>
            <div className="w-9 h-9 rounded-full bg-[#0F172A] text-white flex items-center justify-center shrink-0">
              <ArrowLeftCircle className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-[#0F172A] tabular-nums tracking-tight">
            {formatDecimal(volOut, 2)}{' '}
            <span className="text-xs font-semibold text-[#64748B]">{unitLabel}</span>
          </div>
          <div className="text-[11px] text-[#64748B] font-medium">
            {deltas.hasPrev
              ? `${deltas.volKeluarDelta >= 0 ? '+' : ''}${formatPercent(deltas.volKeluarDelta, 1)} vs minggu lalu`
              : (multiPerLabel || 'Distribusi & penjualan keluar')}
          </div>
        </div>

        {/* KPI 3: White Card + Blue Circle Badge + Blue Accent Number */}
        <div className="clean-card p-5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#64748B]">Neraca Bersih</span>
            <div className="w-9 h-9 rounded-full bg-[#2563EB] text-white flex items-center justify-center shrink-0">
              <Scale className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-[#2563EB] tabular-nums tracking-tight">
            {neraca > 0 ? '+' : ''}{formatDecimal(neraca, 2)}{' '}
            <span className="text-xs font-semibold text-[#64748B]">{unitLabel}</span>
          </div>
          <div className="text-[11px] text-[#64748B] font-medium">
            Status neraca: <strong className={neraca >= 0 ? 'text-emerald-600' : 'text-rose-600'}>{statusLabel}</strong>
          </div>
        </div>

        {/* KPI 4: White Card + Black Circle Badge */}
        <div className="clean-card p-5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#64748B]">Margin Perdagangan</span>
            <div className="w-9 h-9 rounded-full bg-[#0F172A] text-white flex items-center justify-center shrink-0">
              <Percent className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-[#0F172A] tabular-nums tracking-tight">
            {formatPercent(currentMetrics.marginPct, 2)}
          </div>
          <div className="text-[11px] text-[#64748B] font-medium leading-snug">
            Beli {formatRupiah(currentMetrics.avgHargaBeli, 0)} → Jual {formatRupiah(currentMetrics.avgHargaJual, 0)} · Spread {formatRupiah(currentMetrics.marginRp, 0)}
          </div>
        </div>

      </div>

      {/* 3. EXECUTIVE POLICY BRIEF BAR */}
      <ExecutiveIntelligenceBox tabId="tab1" title="Ringkasan Analisis & Rekomendasi Kebijakan TPID" />

      {/* 4. BENTO ANALYTICS ROW 1 (6-Col Trend + 3-Col Donut Pasokan + 3-Col Donut Penjualan) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">

        {/* Tren Arus Pasokan & Penjualan (6 cols) */}
        <div className="clean-card p-5 lg:col-span-6 flex flex-col justify-between" id="chart-tab1-trend">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="text-xs font-bold text-[#101828] uppercase tracking-wider">
                Tren Arus Pasokan &amp; Penjualan
              </h3>
              <span className="text-[10.5px] text-[#64748B]">Pergerakan mingguan ({unitLabel})</span>
            </div>
            <div className="flex items-center gap-3 text-[10.5px] font-semibold text-[#344054] shrink-0">
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#0EA5E9]"></span> Masuk</span>
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#14B8A6]"></span> Keluar</span>
            </div>
          </div>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={historicalTrends} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="gradMasuk" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0EA5E9" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#0EA5E9" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="gradKeluar" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#14B8A6" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#14B8A6" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" strokeOpacity={0.55} vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 9.5, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 9.5, fill: '#64748B' }} axisLine={false} tickLine={false} tickFormatter={(val) => formatDecimal(val, 1)} />
                <Tooltip
                  formatter={(val, name) => [`${formatDecimal(val, 2)} ${unitLabel}`, name === 'volMasuk' || name === 'Volume Masuk' ? 'Volume Masuk' : 'Volume Keluar']}
                />
                <Area type="monotone" dataKey="volMasuk" name="Volume Masuk" stroke="#0EA5E9" strokeWidth={2.5} fill="url(#gradMasuk)" dot={{ r: 3, fill: '#0EA5E9', strokeWidth: 0 }} activeDot={{ r: 5 }} />
                <Area type="monotone" dataKey="volKeluar" name="Volume Keluar" stroke="#14B8A6" strokeWidth={2} strokeDasharray="4 3" fill="url(#gradKeluar)" dot={{ r: 2.5, fill: '#FFFFFF', stroke: '#14B8A6', strokeWidth: 2 }} activeDot={{ r: 5 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Donut 1: Komposisi Pasokan (3 cols) */}
        <div className="clean-card p-5 lg:col-span-3 flex flex-col justify-between" id="chart-tab1-pasokan">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-[#101828] uppercase tracking-wider">
              Komposisi Pasokan
            </h3>
            <span className="text-[10px] font-semibold text-[#64748B] bg-[#F1F5F9] px-2 py-0.5 rounded-md">Asal</span>
          </div>
          <div className="h-36 relative my-1">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={pasokanDonut} cx="50%" cy="50%" innerRadius={40} outerRadius={58} paddingAngle={3} cornerRadius={4} dataKey="value">
                  {pasokanDonut.map((entry, idx) => <Cell key={`p-${idx}`} fill={entry.color} stroke="none" />)}
                </Pie>
                <Tooltip formatter={(val) => [`${formatDecimal(val, 2)} ${unitLabel}`, 'Volume']} />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-sm font-bold text-[#101828] tabular-nums">{formatPercent(pctLuarDiy, 1)}</span>
              <span className="text-[9.5px] text-[#64748B] font-medium">Luar DIY</span>
            </div>
          </div>
          <div className="space-y-1.5 text-[11px] text-[#344054] pt-2.5 border-t border-[#F1F5F9]">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-[#2563EB]"></span> Luar DIY</span>
              <span className="font-mono font-semibold text-[#101828]">{formatPercent(pctLuarDiy, 2)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-[#93C5FD]"></span> Dalam DIY</span>
              <span className="font-mono font-semibold text-[#101828]">{formatPercent(pctLokalMasuk, 2)}</span>
            </div>
          </div>
        </div>

        {/* Donut 2: Komposisi Penjualan (3 cols) */}
        <div className="clean-card p-5 lg:col-span-3 flex flex-col justify-between" id="chart-tab1-penjualan">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-[#101828] uppercase tracking-wider">
              Komposisi Penjualan
            </h3>
            <span className="text-[10px] font-semibold text-[#64748B] bg-[#F1F5F9] px-2 py-0.5 rounded-md">Tujuan</span>
          </div>
          <div className="h-36 relative my-1">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={tujuanDonut} cx="50%" cy="50%" innerRadius={40} outerRadius={58} paddingAngle={3} cornerRadius={4} dataKey="value">
                  {tujuanDonut.map((entry, idx) => <Cell key={`t-${idx}`} fill={entry.color} stroke="none" />)}
                </Pie>
                <Tooltip formatter={(val) => [`${formatDecimal(val, 2)} ${unitLabel}`, 'Volume']} />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-sm font-bold text-[#101828] tabular-nums">{formatPercent(pctLokalKeluar, 1)}</span>
              <span className="text-[9.5px] text-[#64748B] font-medium">Dalam DIY</span>
            </div>
          </div>
          <div className="space-y-1.5 text-[11px] text-[#344054] pt-2.5 border-t border-[#F1F5F9]">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-[#0EA5E9]"></span> Dalam DIY</span>
              <span className="font-mono font-semibold text-[#101828]">{formatPercent(pctLokalKeluar, 2)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-[#0B2545]"></span> Luar DIY</span>
              <span className="font-mono font-semibold text-[#101828]">{formatPercent(pctReekspor, 2)}</span>
            </div>
          </div>
        </div>

      </div>

      {/* 5. BENTO ANALYTICS ROW 2 (4-col Struktur Harga chart + 8-col Neraca Table) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">

        {/* Struktur Harga: komposisi modal vs marjin + perbandingan per wilayah */}
        {(() => {
          const hb = Number(currentMetrics?.avgHargaBeli) || 0;
          const hj = Number(currentMetrics?.avgHargaJual) || 0;
          const mRp = Math.max(0, hj - hb);
          const modalPct = hj > 0 ? (hb / hj) * 100 : 0;
          const regions = (tab3RegionPrices || []).filter(r => Number(r.hargaJual) > 0)
            .sort((a, b) => b.hargaJual - a.hargaJual);
          const maxHj = Math.max(...regions.map(r => r.hargaJual), hj, 1);
          const minHj = regions.length ? Math.min(...regions.map(r => r.hargaJual)) : 0;
          const scaleMin = Math.max(0, minHj * 0.85);
          const w = v => `${Math.max(4, ((v - scaleMin) / (maxHj - scaleMin || 1)) * 100)}%`;
          return (
            <div className="clean-card p-5 lg:col-span-4 flex flex-col" id="chart-tab1-struktur-harga">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-xs font-bold text-[#101828] uppercase tracking-wider">Struktur Harga</h3>
                  <span className="text-[10.5px] text-[#64748B]">Komposisi harga jual (Rp/{unitLabel === 'Liter' ? 'liter' : 'kg'})</span>
                </div>
                <span className="text-[10px] font-semibold text-[#64748B] bg-[#F1F5F9] px-2 py-0.5 rounded-md">Rata-rata</span>
              </div>

              {/* Stacked bar: modal + marjin = harga jual */}
              <div>
                <div className="flex items-end justify-between mb-1.5">
                  <span className="text-[11px] text-[#64748B]">Harga Jual</span>
                  <span className="text-sm font-bold text-[#0F172A] tabular-nums">{formatRupiah(hj, 0)}</span>
                </div>
                <div className="flex h-3.5 rounded-full overflow-hidden bg-[#F1F5F9]">
                  <div className="h-full bg-[#0F172A]" style={{ width: `${modalPct}%` }} title={`Modal ${formatRupiah(hb, 0)}`} />
                  <div className="h-full bg-[#2563EB]" style={{ width: `${100 - modalPct}%` }} title={`Marjin ${formatRupiah(mRp, 0)}`} />
                </div>
                <div className="grid grid-cols-2 gap-3 mt-3">
                  <div>
                    <div className="flex items-center gap-1.5 text-[10.5px] text-[#64748B]"><span className="w-2 h-2 rounded-full bg-[#0F172A]" />Modal (harga beli)</div>
                    <div className="text-[13px] font-bold text-[#0F172A] tabular-nums mt-0.5">{formatRupiah(hb, 0)}</div>
                  </div>
                  <div className="text-right">
                    <div className="flex items-center justify-end gap-1.5 text-[10.5px] text-[#64748B]"><span className="w-2 h-2 rounded-full bg-[#2563EB]" />Marjin</div>
                    <div className="text-[13px] font-bold text-[#2563EB] tabular-nums mt-0.5">
                      {formatRupiah(mRp, 0)} <span className="text-[10.5px] font-semibold text-[#64748B]">({formatPercent(currentMetrics?.marginPct || 0, 1)})</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Per-wilayah comparison */}
              <div className="mt-4 pt-4 border-t border-[#F1F5F9] flex-1 flex flex-col">
                <div className="text-[10.5px] font-semibold text-[#64748B] uppercase tracking-wider mb-2.5">Harga Jual per Wilayah</div>
                {regions.length === 0 ? (
                  <div className="flex-1 flex items-center justify-center text-[11px] text-[#94A3B8]">Belum ada data harga wilayah.</div>
                ) : (
                  <div className="space-y-2">
                    {regions.map((r, idx) => {
                      const isTop = idx === 0 && regions.length > 1;
                      const isLow = idx === regions.length - 1 && regions.length > 1;
                      return (
                        <div key={r.wilayah} className="grid grid-cols-[84px_1fr_72px] items-center gap-2" title={`Beli ${formatRupiah(r.hargaBeli, 0)} · Jual ${formatRupiah(r.hargaJual, 0)} · Marjin ${formatRupiah(r.margin, 0)}`}>
                          <span className="text-[11px] font-medium text-[#334155] truncate">{r.wilayah.replace('Kab. ', '')}</span>
                          <div className="h-2 rounded-full bg-[#F1F5F9]">
                            <div className={`h-full rounded-full ${isTop ? 'bg-rose-400' : isLow ? 'bg-emerald-400' : 'bg-[#93C5FD]'}`} style={{ width: w(r.hargaJual) }} />
                          </div>
                          <span className="text-[11px] font-semibold text-[#0F172A] tabular-nums text-right">{formatRupiah(r.hargaJual, 0)}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
                {regions.length > 1 && (
                  <div className="mt-auto pt-3 flex items-center justify-between text-[10px] text-[#64748B]">
                    <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-rose-400" />Termahal</span>
                    <span>Selisih {formatRupiah(maxHj - minHj, 0)}</span>
                    <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-emerald-400" />Termurah</span>
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {/* Wide Neraca Arus per Komoditas & Wilayah (8 cols) */}
        <div className="clean-card p-5 lg:col-span-8 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-bold text-[#101828] uppercase tracking-wider">
                Neraca Arus per Komoditas &amp; Wilayah
              </h3>
              <span className="text-[10px] text-[#64748B] bg-[#F1F5F9] px-2 py-0.5 rounded-md font-medium">Ton · Minyak Goreng (Liter)</span>
            </div>
            <div className="overflow-x-auto border border-[#E2E8F0] rounded-xl max-h-56">
              <table className="w-full text-xs text-left min-w-[560px]">
                <thead className="bg-[#F8FAFC] text-[#334155] text-[10px] font-semibold border-b border-[#E2E8F0] sticky top-0 z-20">
                  <tr>
                    <th className="px-3 py-2 sticky left-0 bg-[#F8FAFC] z-30">Komoditas</th>
                    <th className="px-2.5 py-2 text-right">Bantul</th>
                    <th className="px-2.5 py-2 text-right">Gunungkidul</th>
                    <th className="px-2.5 py-2 text-right">Kota YK</th>
                    <th className="px-2.5 py-2 text-right">Kulon Progo</th>
                    <th className="px-2.5 py-2 text-right">Sleman</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9] text-[11px]">
                  {matrixNeraca.map((row) => {
                    const isSelected = row.nama_komoditas === selectedKomoditas;
                    return (
                      <tr
                        key={row.id_komoditas}
                        onClick={() => setSelectedKomoditas(row.nama_komoditas)}
                        title="Klik untuk memfokuskan komoditas ini"
                        className={`cursor-pointer transition-colors ${isSelected ? 'bg-[#F0F9FF] font-semibold' : 'hover:bg-[#F8FAFC]'}`}
                      >
                        <td className={`px-3 py-1.5 font-medium text-[#101828] whitespace-nowrap sticky left-0 z-10 border-r border-[#F1F5F9] ${isSelected ? 'bg-[#F0F9FF] text-[#1D4ED8] font-bold' : 'bg-white'}`}>
                          {row.nama_komoditas.replace(' (Ton)', '').replace(' (Liter)', '')}
                        </td>
                        {['Kab. Bantul', 'Kab. Gunungkidul', 'Kota Yogyakarta', 'Kab. Kulon Progo', 'Kab. Sleman'].map(w => {
                          const val = row.wilayah?.[w] || 0;
                          const isNeg = val < -0.01;
                          return (
                            <td key={w} className={`px-2.5 py-1.5 text-right font-mono ${isNeg ? 'text-rose-600 bg-rose-50/70 font-semibold' : val > 0.01 ? 'text-emerald-600 font-semibold' : 'text-[#94A3B8]'}`}>
                              {val < 0 ? `(${formatDecimal(Math.abs(val), 1)})` : val > 0 ? formatDecimal(val, 1) : '-'}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
          <div className="text-[10px] text-[#64748B] text-right mt-2">
            Nilai netto dalam Ton (minyak goreng dalam Liter) — Hijau: Surplus, Merah: Defisit
          </div>
        </div>

      </div>

      {/* 4. BOTTOM ROW: Top 5 Asal Pasokan & Top 5 Tujuan Penjualan */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
        
        {/* Top 5 Asal Pasokan */}
        <div className="clean-card p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3.5 border-b border-[#F1F5F9] pb-2.5">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#0EA5E9]"></span>
                <h4 className="text-xs font-bold text-[#101828] uppercase tracking-wider">
                  Top 5 Daerah Asal Pasokan
                </h4>
              </div>
              <span className="text-[10.5px] text-[#64748B] font-mono font-semibold">Satuan: {unitLabel}</span>
            </div>

            <div className="space-y-3 text-xs">
              {(top5Origins || []).map((orig, idx) => (
                <div key={orig.name} className="flex items-center gap-3">
                  <span className="w-5 text-[11px] font-bold text-[#64748B]">{idx + 1}.</span>
                  <span className="w-40 text-[12px] font-medium text-[#101828] truncate shrink-0" title={orig.name}>{orig.name}</span>
                  <div className="flex-1 bg-[#F1F5F9] h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-gradient-to-r from-[#0B2545] to-[#06B6D4] h-full rounded-full transition-all"
                      style={{ width: `${Math.min(100, (orig.volume / (top5Origins[0]?.volume || 1)) * 100)}%` }}
                    />
                  </div>
                  <span className="w-16 text-right font-mono font-bold text-[#101828]">
                    {formatDecimal(orig.volume, 2)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Top 5 Tujuan Distribusi */}
        <div className="clean-card p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3.5 border-b border-[#F1F5F9] pb-2.5">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#14B8A6]"></span>
                <h4 className="text-xs font-bold text-[#101828] uppercase tracking-wider">
                  Top 5 Daerah Tujuan Distribusi
                </h4>
              </div>
              <span className="text-[10.5px] text-[#64748B] font-mono font-semibold">Satuan: {unitLabel}</span>
            </div>

            <div className="space-y-3 text-xs">
              {(top5Destinations || []).map((dest, idx) => (
                <div key={dest.name} className="flex items-center gap-3">
                  <span className="w-5 text-[11px] font-bold text-[#64748B]">{idx + 1}.</span>
                  <span className="w-40 text-[12px] font-medium text-[#101828] truncate shrink-0" title={dest.name}>{dest.name}</span>
                  <div className="flex-1 bg-[#F1F5F9] h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-gradient-to-r from-[#0F766E] to-[#2DD4BF] h-full rounded-full transition-all"
                      style={{ width: `${Math.min(100, (dest.volume / (top5Destinations[0]?.volume || 1)) * 100)}%` }}
                    />
                  </div>
                  <span className="w-16 text-right font-mono font-bold text-[#101828]">
                    {formatDecimal(dest.volume, 2)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

      </div>

    </div>
  );
}
