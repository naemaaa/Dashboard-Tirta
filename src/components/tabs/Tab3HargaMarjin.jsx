import React from 'react';
import { useCalculations } from '../../hooks/useCalculations';
import { useDashboardStore } from '../../store/useDashboardStore';
import { REF_WILAYAH } from '../../data/seedData';
import { GlobalFilterBar } from '../common/GlobalFilterBar';
import { ExecutiveIntelligenceBox } from '../executive/ExecutiveIntelligenceBox';
import { formatDecimal, formatRupiah, formatPercent } from '../../utils/formatters';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  BarChart,
  Bar,
  CartesianGrid,
  Cell,
  ScatterChart,
  Scatter,
  ZAxis,
  ReferenceLine
} from 'recharts';
import { TrendingUp, TrendingDown, DollarSign, Percent, ShieldCheck } from 'lucide-react';

class Tab3ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("Tab3 Component Error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 bg-rose-50 border border-rose-200 rounded-2xl text-rose-800 space-y-3">
          <h3 className="text-base font-bold">Terjadi Kesalahan pada Render Tab 3 (Harga & Marjin)</h3>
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

export function Tab3HargaMarjin() {
  return (
    <Tab3ErrorBoundary>
      <Tab3HargaMarjinContent />
    </Tab3ErrorBoundary>
  );
}

function Tab3HargaMarjinContent() {
  const calculations = useCalculations();
  const {
    selectedKomoditas = 'Beras Medium I',
    setSelectedKomoditas,
    selectedPeriode
  } = useDashboardStore();

  const komoditasLabel = (selectedKomoditas || 'Beras Medium I').replace(' (Ton)', '').replace(' (Liter)', '');

  const {
    currentMetrics = {},
    deltas = {},
    historicalTrends = [],
    tab3PriceMatrix = [],
    tab3MarginRanking = [],
    tab3ScatterData = [],
    tab3RegionPrices = [],
    maxRegionPrice = 0,
    minRegionPrice = 0,
    dominantUnit = 'Ton'
  } = calculations || {};

  const isLiter = dominantUnit === 'Liter' || (selectedKomoditas && (selectedKomoditas.includes('Liter') || selectedKomoditas.includes('liter')));
  const priceUnitLabel = isLiter ? 'liter' : 'kg';
  const priceUnitTitle = isLiter ? 'Rp/liter' : 'Rp/kg';

  const categoryColors = {
    'Beras & Padi-padian': '#1E74C7',
    'Hortikultura & Sayuran': '#17B6A7',
    'Peternakan & Daging': '#C89B3C',
    'Minyak & Olahan': '#7DB4E8'
  };

  // Hitung insight disparitas harga antar kab/kota
  const validRegions = (tab3RegionPrices || []).filter(r => Number(r.hargaJual) > 0);
  const sortedRegions = [...validRegions].sort((a, b) => Number(b.hargaJual) - Number(a.hargaJual));
  const highestReg = sortedRegions[0];
  const lowestReg = sortedRegions[sortedRegions.length - 1];
  const spreadWilayahRp = highestReg && lowestReg ? Number(highestReg.hargaJual) - Number(lowestReg.hargaJual) : Math.max(0, (maxRegionPrice || 0) - (minRegionPrice || 0));
  const spreadWilayahPct = lowestReg && Number(lowestReg.hargaJual) > 0 ? (spreadWilayahRp / Number(lowestReg.hargaJual)) * 100 : 0;

  return (
    <div className="space-y-4">
      
      {/* 1. UNIFIED GLOBAL SLICER BAR */}
      <GlobalFilterBar showBadge={true} title="Harga & Marjin Tataniaga Distribusi" subtitle="Analisis disparitas harga beli/jual pedagang besar serta margin perdagangan DIY" />

      {/* 2. 4-CARD KPI ROW (konsisten dengan Tab 1) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">

        {/* KPI 1: Focal — Spread Jual–Beli */}
        <div className="kpi-blue-card p-5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-blue-100">Spread Jual–Beli</span>
            <div className="w-9 h-9 rounded-full bg-white text-[#1D4ED8] flex items-center justify-center shrink-0 shadow-xs">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-white tabular-nums tracking-tight">
            {formatRupiah(currentMetrics.marginRp, 0)}{' '}
            <span className="text-xs font-semibold text-blue-100">/{priceUnitLabel}</span>
          </div>
          <div className="text-[11px] text-blue-100/90 font-medium truncate">
            {komoditasLabel} · Status {currentMetrics.marginLabel || '–'}
          </div>
        </div>

        {/* KPI 2: Harga Beli */}
        <div className="clean-card p-5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#64748B]">Rerata Harga Beli</span>
            <div className="w-9 h-9 rounded-full bg-[#0F172A] text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-[#0F172A] tabular-nums tracking-tight">
            {formatRupiah(currentMetrics.avgHargaBeli, 0)}{' '}
            <span className="text-xs font-semibold text-[#64748B]">/{priceUnitLabel}</span>
          </div>
          <div className="text-[11px] text-[#64748B] font-medium">Harga modal pedagang</div>
        </div>

        {/* KPI 3: Harga Jual + WoW */}
        <div className="clean-card p-5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#64748B]">Rerata Harga Jual</span>
            <div className="w-9 h-9 rounded-full bg-[#2563EB] text-white flex items-center justify-center shrink-0">
              {deltas.hasPrev && deltas.hargaJualDelta < 0 ? <TrendingDown className="w-4 h-4" /> : <TrendingUp className="w-4 h-4" />}
            </div>
          </div>
          <div className="text-2xl font-extrabold text-[#2563EB] tabular-nums tracking-tight">
            {formatRupiah(currentMetrics.avgHargaJual, 0)}{' '}
            <span className="text-xs font-semibold text-[#64748B]">/{priceUnitLabel}</span>
          </div>
          <div className="text-[11px] text-[#64748B] font-medium">
            {deltas.hasPrev ? (
              <>
                <strong className={deltas.hargaJualDelta >= 0 ? 'text-emerald-600' : 'text-rose-600'}>
                  {deltas.hargaJualDelta >= 0 ? '+' : ''}{formatPercent(deltas.hargaJualDelta, 2)}
                </strong>{' '}vs minggu lalu
              </>
            ) : 'Harga jual ke pembeli'}
          </div>
        </div>

        {/* KPI 4: Marjin % + Disparitas Wilayah */}
        <div className="clean-card p-5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#64748B]">Persentase Marjin</span>
            <div className="w-9 h-9 rounded-full bg-[#0F172A] text-white flex items-center justify-center shrink-0">
              <Percent className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-[#0F172A] tabular-nums tracking-tight">
            {formatPercent(currentMetrics.marginPct, 2)}
          </div>
          <div
            className="text-[11px] text-[#64748B] font-medium truncate"
            title={highestReg && lowestReg ? `Tertinggi ${highestReg.wilayah} · Terendah ${lowestReg.wilayah}` : undefined}
          >
            {highestReg && lowestReg && highestReg.wilayah !== lowestReg.wilayah
              ? <>Disparitas wilayah <strong className="text-[#0F172A]">{formatRupiah(spreadWilayahRp, 0)}</strong> ({spreadWilayahPct.toFixed(1)}%)</>
              : 'Rasio spread terhadap harga beli'}
          </div>
        </div>

      </div>

      {/* 3. Executive Intelligence Insight Box */}
      <ExecutiveIntelligenceBox tabId="tab3" title="Ringkasan Analisis Harga & Transmisi Marjin" />

      {/* 4. Tren Harga & Ranking Marjin (Visual-First) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="clean-card p-5 lg:col-span-7 flex flex-col justify-between" id="chart-tab3-trend">
          <div>
            <div className="flex items-center justify-between mb-2">
              <div>
                <h3 className="text-xs font-bold text-[#101828] uppercase tracking-wider">
                  Tren Harga Beli vs Jual ({komoditasLabel})
                </h3>
                <p className="text-[10.5px] text-[#64748B]">Perkembangan harga historis mingguan ({priceUnitTitle})</p>
              </div>
              <div className="flex items-center gap-3 text-[10.5px] font-semibold">
                <span className="flex items-center gap-1.5 text-[#F59E0B]"><span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B]"></span> Harga Beli</span>
                <span className="flex items-center gap-1.5 text-[#0EA5E9]"><span className="w-2.5 h-2.5 rounded-full bg-[#0EA5E9]"></span> Harga Jual</span>
              </div>
            </div>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={historicalTrends} margin={{ top: 10, right: 15, left: 20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" strokeOpacity={0.55} vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 9.5, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 9.5, fill: '#64748B' }} axisLine={false} tickLine={false} tickFormatter={v => `Rp ${formatDecimal(v/1000, 1)} rb`} />
                  <Tooltip
                    formatter={(val, name) => [formatRupiah(val, 0), name === 'hargaBeli' ? 'Harga Beli' : 'Harga Jual']}
                  />
                  <ReferenceLine y={13500} stroke="#CBD5E1" strokeDasharray="3 3" />
                  <Line type="monotone" dataKey="hargaBeli" stroke="#F59E0B" strokeWidth={2.5} dot={{ r: 3, fill: '#F59E0B' }} />
                  <Line type="monotone" dataKey="hargaJual" stroke="#0EA5E9" strokeWidth={2.5} dot={{ r: 3, fill: '#0EA5E9' }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="clean-card p-5 lg:col-span-5 flex flex-col justify-between" id="chart-tab3-ranking">
          <div>
            <div className="flex items-center justify-between mb-2">
              <div>
                <h3 className="text-xs font-bold text-[#101828] uppercase tracking-wider">
                  Peringkat Marjin (%)
                </h3>
                <p className="text-[10.5px] text-[#64748B]">Persentase spread jual–beli per komoditas</p>
              </div>
            </div>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={tab3MarginRanking} margin={{ top: 10, right: 10, left: -15, bottom: 35 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" strokeOpacity={0.55} vertical={false} />
                  <XAxis
                    dataKey="shortName"
                    tick={{ fontSize: 8.5, fill: '#64748B' }}
                    interval={0}
                    angle={-30}
                    textAnchor="end"
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis tick={{ fontSize: 9.5, fill: '#64748B' }} axisLine={false} tickLine={false} tickFormatter={v => `${formatDecimal(v, 1)}%`} />
                  <Tooltip
                    formatter={(val) => [`${formatPercent(val, 2)}`, 'Margin %']}
                  />
                  <Bar dataKey="marginPct" radius={[6, 6, 0, 0]}>
                    {tab3MarginRanking.map((entry, idx) => (
                      <Cell key={`bar-${idx}`} fill={categoryColors[entry.kategori] || '#2563EB'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* 5. Disparitas Harga antar Kab/Kota (Per Komoditas) */}
      <div className="clean-card p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="text-xs font-bold text-[#101828] uppercase tracking-wider">
              Disparitas Harga Jual antar Kabupaten/Kota — {komoditasLabel}
            </h3>
            <p className="text-[10.5px] text-[#64748B]">Perbandingan harga rata-rata pedagang besar per wilayah DIY</p>
          </div>
          {highestReg && lowestReg && highestReg.wilayah !== lowestReg.wilayah && (
            <span className="text-[10.5px] font-semibold text-[#334155] bg-[#F1F5F9] px-2.5 py-1 rounded-full">
              Selisih Tertinggi–Terendah: <strong className="text-[#2563EB]">{formatRupiah(spreadWilayahRp, 0)}</strong> ({spreadWilayahPct.toFixed(1)}%)
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {tab3RegionPrices.map(rp => {
            const isHighest = rp.hargaJual === maxRegionPrice && maxRegionPrice > 0;
            const isLowest = rp.hargaJual === minRegionPrice && minRegionPrice > 0;
            const regName = (rp.wilayah || rp.kabupaten || '');
            return (
              <div
                key={regName}
                className={`p-3.5 rounded-xl border transition-all ${
                  isHighest ? 'bg-rose-50/70 border-rose-200 ring-1 ring-rose-300/50' :
                  isLowest ? 'bg-emerald-50/70 border-emerald-200 ring-1 ring-emerald-300/50' :
                  'bg-[#F8FAFC] border-[#E2E8F0]'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold text-[#101828] truncate">{regName.replace('Kab. ', '')}</span>
                  {isHighest && <span className="text-[9px] font-bold bg-rose-600 text-white px-1.5 py-0.5 rounded">Tertinggi</span>}
                  {isLowest && <span className="text-[9px] font-bold bg-emerald-600 text-white px-1.5 py-0.5 rounded">Terendah</span>}
                </div>
                <div className="text-lg font-extrabold text-[#0F172A] tabular-nums mt-1">
                  {formatRupiah(rp.hargaJual, 0)}
                </div>
                <div className="text-[10.5px] text-[#64748B] flex justify-between mt-1.5 pt-1.5 border-t border-[#E2E8F0]">
                  <span>Harga Beli:</span>
                  <span className="font-mono font-semibold text-[#334155]">{formatRupiah(rp.hargaBeli, 0)}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 6. Matriks Harga & Marjin */}
      <div className="clean-card p-5" id="table-tab3-price-matrix">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-xs font-bold text-[#101828] uppercase tracking-wider">
              Matriks Harga &amp; Marjin Tataniaga per Komoditas × Wilayah
            </h3>
            <p className="text-[10.5px] text-[#64748B]">Harga Beli, Jual ({priceUnitTitle}), dan Marjin (%) per Wilayah DIY — klik baris untuk memfokuskan komoditas</p>
          </div>
        </div>

        <div className="overflow-x-auto border border-[#E2E8F0] rounded-xl max-h-[380px]">
          <table className="w-full text-xs text-left min-w-[960px]">
            <thead className="bg-[#F8FAFC] text-[#334155] text-[10px] font-semibold sticky top-0 z-20">
              <tr className="border-b border-[#E2E8F0]">
                <th rowSpan="2" className="px-3 py-2 border-r border-[#E2E8F0] bg-[#F8FAFC] sticky left-0 z-30">Komoditas</th>
                {REF_WILAYAH.map(w => (
                  <th key={w.id_kab_kota} colSpan="3" className="px-2 py-1.5 text-center border-r border-[#E2E8F0]">{w.nama_kab_kota.replace('Kab. ', '')}</th>
                ))}
                <th colSpan="3" className="px-2 py-1.5 text-center bg-[#F1F5F9] font-bold">Rata-rata DIY</th>
              </tr>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[9.5px] text-[#64748B]">
                {REF_WILAYAH.map(w => (
                  <React.Fragment key={`sub-p-${w.id_kab_kota}`}>
                    <th className="px-1.5 py-1 text-right">Beli</th>
                    <th className="px-1.5 py-1 text-right">Jual</th>
                    <th className="px-1.5 py-1 text-right font-bold border-r border-[#E2E8F0]">M%</th>
                  </React.Fragment>
                ))}
                <th className="px-1.5 py-1 text-right bg-[#F1F5F9] font-medium">Beli</th>
                <th className="px-1.5 py-1 text-right bg-[#F1F5F9] font-medium">Jual</th>
                <th className="px-1.5 py-1 text-right bg-[#F1F5F9] font-bold">M%</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9] bg-white">
              {tab3PriceMatrix.map(row => {
                const isSelected = row.komoditas === selectedKomoditas;
                return (
                  <tr
                    key={row.id_komoditas}
                    onClick={() => setSelectedKomoditas(row.komoditas)}
                    className={`hover:bg-[#F8FAFC] cursor-pointer transition-colors ${isSelected ? 'bg-[#F0F9FF] font-semibold' : ''}`}
                  >
                    <td className={`px-3 py-1.5 whitespace-nowrap border-r border-[#F1F5F9] sticky left-0 font-medium text-[#101828] z-10 ${isSelected ? 'bg-[#F0F9FF] text-[#1D4ED8] font-bold' : 'bg-white'}`}>
                      {row.komoditas.replace(' (Ton)', '').replace(' (Liter)', '')}
                    </td>
                    {REF_WILAYAH.map(w => {
                      const p = row.wilayahPrices[w.nama_kab_kota] || { hargaBeli: 0, hargaJual: 0, marginPct: 0 };
                      const badge = p.marginPct > 5 ? 'text-emerald-600' : p.marginPct >= 1 ? 'text-amber-600' : 'text-rose-600';
                      return (
                        <React.Fragment key={`p-${w.id_kab_kota}`}>
                          <td className="px-1.5 py-1.5 text-right font-mono text-[10.5px] text-[#94A3B8]">{p.hargaBeli ? formatDecimal(p.hargaBeli, 0) : '-'}</td>
                          <td className="px-1.5 py-1.5 text-right font-mono text-[10.5px] text-[#334155]">{p.hargaJual ? formatDecimal(p.hargaJual, 0) : '-'}</td>
                          <td className={`px-1.5 py-1.5 text-right font-mono text-[10.5px] border-r border-[#F1F5F9] font-semibold ${badge}`}>{formatPercent(p.marginPct, 1)}</td>
                        </React.Fragment>
                      );
                    })}
                    <td className="px-1.5 py-1.5 text-right font-mono text-[10.5px] bg-[#F8FAFC] text-[#64748B]">{formatDecimal(row.avgBeliAll, 0)}</td>
                    <td className="px-1.5 py-1.5 text-right font-mono text-[10.5px] bg-[#F8FAFC] font-medium text-[#101828]">{formatDecimal(row.avgJualAll, 0)}</td>
                    <td className={`px-1.5 py-1.5 text-right font-mono font-bold text-[10.5px] bg-[#F8FAFC] ${row.avgMarginPct > 5 ? 'text-emerald-600' : row.avgMarginPct >= 1 ? 'text-amber-600' : 'text-rose-600'}`}>{formatPercent(row.avgMarginPct, 1)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
}
