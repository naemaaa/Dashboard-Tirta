// Tab 7: Early Warning System (EWS) Arus dan Harga Pangan DIY
// Bank Indonesia KPw DIY · TPID DIY · PSEKUIN UPN Veteran Yogyakarta
//
// ✅ ARSITEKTUR: Tab ini 100% INDEPENDEN dari useCalculations dan global filters.
//    Memiliki 2 Sub-Tab dengan 2 sumber OneDrive terpisah:
//      - Sub-Tab 1 (Lama): Early Warning System (ALPS PIHPS 2019–2026)
//        Sumber: Dashboard ALPS EWS DIY PIHPS AB29092026.xlsx (Link 1)
//      - Sub-Tab 2 (Baru): Hubungan Harga PIHPS & Arus Perdagangan (Mingguan 2026)
//        Sumber: Dashboard Hubungan Harga dan Arus Perdagangan.xlsx (Link 2)

import React, { useState, useMemo } from 'react';
import { useDashboardStore } from '../../store/useDashboardStore';
import { calculateEwsMetrics } from '../../calculations/ewsCalculations';
import { ONEDRIVE_EWS_URL, ONEDRIVE_HARGA_ARUS_URL } from '../../config/env';
import { ExecutiveIntelligenceBox } from '../executive/ExecutiveIntelligenceBox';
import {
  Bell,
  AlertTriangle,
  AlertOctagon,
  Landmark,
  SlidersHorizontal,
  RefreshCw,
  Database,
  Table2,
  Activity,
  ArrowUpRight,
  ArrowDownRight,
  Info
} from 'lucide-react';
import {
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  LineChart,
  Line,
  AreaChart,
  Area,
  ComposedChart,
  Bar
} from 'recharts';

// ─────────────────────────────────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────────────────────────────────
const ALPS_COLOR = {
  CRITICAL: { bg: 'bg-red-100',    text: 'text-red-700',    dot: '#F04438', border: 'border-l-[#F04438]' },
  WARNING:  { bg: 'bg-orange-100', text: 'text-orange-700', dot: '#F97316', border: 'border-l-[#F97316]' },
  WATCH:    { bg: 'bg-amber-100',  text: 'text-amber-700',  dot: '#F59E0B', border: 'border-l-[#F59E0B]' },
  NORMAL:   { bg: 'bg-emerald-100',text: 'text-emerald-700',dot: '#059669', border: 'border-l-[#12B76A]' },
};

function pct(v, decimals = 2) {
  const n = Number(v) || 0;
  return n > 0 ? `+${n.toFixed(decimals)}%` : `${n.toFixed(decimals)}%`;
}

function fmtRp(v) {
  if (v === null || v === undefined || Number.isNaN(Number(v))) return '-';
  return `Rp ${Math.round(Number(v)).toLocaleString('id-ID')}`;
}

function fmtNum(v, decimals = 2) {
  if (v === null || v === undefined || Number.isNaN(Number(v))) return '-';
  return Number(v).toLocaleString('id-ID', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function formatShortDate(iso) {
  if (!iso) return '';
  const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return iso;
  return `${m[3]}/${m[2]}/${m[1].slice(2)}`;
}

// ─────────────────────────────────────────────────────────────────────────────
// CUSTOM TOOLTIPS
// ─────────────────────────────────────────────────────────────────────────────
function RiskTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  const c = ALPS_COLOR[d.alps] || ALPS_COLOR.NORMAL;
  return (
    <div className="bg-[#071D3D] text-white p-3 rounded-xl shadow-xl border border-white/10 text-xs space-y-1 max-w-[200px]">
      <p className="font-bold text-[#C89B3C] border-b border-white/10 pb-1 truncate">{d.komoditas}</p>
      <div className="flex items-center justify-between gap-3 pt-1">
        <span className="text-[#DCEAFA]/80">ALPS:</span>
        <span className={`font-bold px-2 py-0.5 rounded text-[9px] ${c.bg} ${c.text}`}>{d.alps}</span>
      </div>
      <p className="text-white/80">Current: <strong>{pct(d.current_pressure * 100, 1)}</strong></p>
      <p className="text-white/80">Forecast: <strong>{pct(d.forecast_pressure * 100, 1)}</strong></p>
    </div>
  );
}

function LineTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const displayLabel = payload[0]?.payload?.label || label;
  return (
    <div className="bg-[#071D3D] text-white p-3 rounded-xl shadow-2xl text-xs border border-white/20 min-w-[210px]">
      <p className="font-bold text-[#C89B3C] mb-2 pb-1 border-b border-white/15 text-xs">{displayLabel}</p>
      <div className="space-y-1.5">
        {payload.map(p => {
          const dotColor = p.color === '#0A2E5C' ? '#60A5FA' : p.color;
          const isVol = String(p.dataKey).includes('masuk') || String(p.dataKey).includes('keluar');
          return (
            <div key={p.dataKey} className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/30" style={{ backgroundColor: dotColor }} />
                <span className="text-white font-medium text-xs">{p.name}:</span>
              </span>
              <strong className="font-mono text-white text-xs font-bold">
                {isVol ? fmtNum(p.value, 2) : `Rp ${Number(p.value || 0).toLocaleString('id-ID')}`}
              </strong>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function LagScatterTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="bg-[#071D3D] text-white p-3 rounded-xl shadow-xl border border-white/15 text-xs space-y-1">
      <p className="font-bold text-[#C89B3C] border-b border-white/10 pb-1">Minggu {d.label}</p>
      <p className="text-white/85">Δ Volume (t-1): <strong>{d.x > 0 ? `+${fmtNum(d.x, 2)}` : fmtNum(d.x, 2)} {d.satuan}</strong></p>
      <p className="text-white/85">Δ Harga (t): <strong>{d.y > 0 ? `+${fmtRp(d.y)}` : fmtRp(d.y)}</strong></p>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// MAIN COMPONENT
// ─────────────────────────────────────────────────────────────────────────────
export function Tab7EarlyWarningSystem() {
  // ── Baca LANGSUNG dari store (BUKAN dari useCalculations) ──────────────────
  const {
    ewsDatabase,
    ewsSyncTime,
    ewsSyncSource,
    hargaArusDatabase,
    hargaArusSyncTime,
    hargaArusSyncSource,
    refreshEwsData,
    isLoading,
    theme,
  } = useDashboardStore();
  const isOnDarkCanvas = theme === 'dark' || theme === 'slate';

  // ── Sub-Tab Switcher ('ews_lama' | 'harga_arus') ──────────────────────────
  const [subTab, setSubTab] = useState('ews_lama');

  // ── Sub-Tab 1: Local EWS Slicers (Lama: All, PB, PE, PROD) ────────────────
  const [ewsKomoditas, setEwsKomoditas] = useState('All');
  const [ewsTipeResponden, setEwsTipeResponden] = useState('All');

  // ── Sub-Tab 2: Hubungan Harga PIHPS & Arus Perdagangan State ──────────────
  const [selectedParentKom, setSelectedParentKom] = useState('Cabai Rawit');
  const [lagPairMode, setLagPairMode] = useState('masuk_pe'); // 'masuk_pe' | 'masuk_pb' | 'keluar_pe' | 'keluar_pb'
  const [pihpsMatrixLevel, setPihpsMatrixLevel] = useState('PE'); // 'PE' | 'PB' | 'MARGIN'
  const [pihpsSearch, setPihpsSearch] = useState('');

  // ── Hitung EWS Metrics (Sub-Tab 1 — Link 1) ───────────────────────────────
  const ewsMetrics = useMemo(() => {
    return calculateEwsMetrics(ewsDatabase, ewsKomoditas, ewsTipeResponden);
  }, [ewsDatabase, ewsKomoditas, ewsTipeResponden]);

  const {
    normalCount   = 0,
    watchCount    = 0,
    warningCount  = 0,
    criticalCount = 0,
    overallStatus = 'NORMAL',
    mostCriticalName = '-',
    allCommodities = [],
    heatmapData   = [],
    timeSeriesData = [],
    forecastData  = [],
  } = ewsMetrics;

  // ── Daftar komoditas dinamis untuk Sub-Tab 1 ──────────────────────────────
  const komoditasList = useMemo(() => {
    if (allCommodities.length > 0) return allCommodities;
    const all = [...new Set(heatmapData.map(r => r.komoditas))].filter(Boolean);
    return all.length > 0 ? all : [
      'Bawang Merah Ukuran Sedang', 'Beras Kualitas Bawah I',
      'Beras Kualitas Medium I',    'Beras Kualitas Super I',
      'Cabai Merah Besar',          'Cabai Merah Keriting',
      'Cabai Rawit Hijau',          'Cabai Rawit Merah',
      'Daging Sapi Kualitas 1',     'Daging Ayam Ras',
      'Telur Ayam Ras',             'Bawang Putih Honan',
    ];
  }, [allCommodities, heatmapData]);

  // ── Data untuk Sub-Tab 2 (Link 2: Hubungan Harga PIHPS & Arus Perdagangan)
  const analisis = hargaArusDatabase?.analisis || [];
  const mingguanByKomoditas = hargaArusDatabase?.mingguanByKomoditas || {};
  const pihpsHierarchy = hargaArusDatabase?.pihpsHierarchy || [];
  const metode = hargaArusDatabase?.metode || [];
  const metaHargaArus = hargaArusDatabase?.meta || {};

  const parentKomList = useMemo(() => {
    if (analisis.length > 0) return analisis.map(a => a.komoditas);
    return ['Beras', 'Bawang Merah', 'Bawang Putih', 'Cabai Merah', 'Cabai Rawit', 'Telur Ayam Ras', 'Daging Ayam Ras', 'Daging Sapi', 'Gula Pasir', 'Minyak Goreng'];
  }, [analisis]);

  const activeAnalisisRow = useMemo(() => {
    return analisis.find(a => a.komoditas === selectedParentKom) || analisis[0] || null;
  }, [analisis, selectedParentKom]);

  const activeMingguanSeries = useMemo(() => {
    return mingguanByKomoditas[selectedParentKom] || [];
  }, [mingguanByKomoditas, selectedParentKom]);

  const activeParentHierarchyRow = useMemo(() => {
    return pihpsHierarchy.find(r => r.isGroup && r.kelompok === selectedParentKom) || null;
  }, [pihpsHierarchy, selectedParentKom]);

  // ── Scatter data Lag 1 Minggu (ΔVolume t-1 vs ΔHarga t) ───────────────────
  const lagScatterData = useMemo(() => {
    if (!activeMingguanSeries || activeMingguanSeries.length < 3) return [];
    const pts = [];
    const satuan = activeAnalisisRow?.satuan || 'kg';
    for (let i = 2; i < activeMingguanSeries.length; i++) {
      const curr = activeMingguanSeries[i];
      const xVal = lagPairMode.startsWith('masuk') ? curr.deltaMasukLag1 : curr.deltaKeluarLag1;
      const yVal = lagPairMode.endsWith('pe') ? curr.deltaPE : curr.deltaPB;
      if (xVal !== null && xVal !== undefined && yVal !== null && yVal !== undefined) {
        pts.push({
          label: curr.time || curr.date,
          x: Number(xVal),
          y: Number(yVal),
          satuan,
        });
      }
    }
    return pts;
  }, [activeMingguanSeries, lagPairMode, activeAnalisisRow]);

  const activeLagCorrValue = useMemo(() => {
    if (!activeAnalisisRow) return 0;
    if (lagPairMode === 'masuk_pe') return activeAnalisisRow.korelasiMasukPe;
    if (lagPairMode === 'masuk_pb') return activeAnalisisRow.korelasiMasukPb;
    if (lagPairMode === 'keluar_pe') return activeAnalisisRow.korelasiKeluarPe;
    return activeAnalisisRow.korelasiKeluarPb;
  }, [activeAnalisisRow, lagPairMode]);

  const pihpsWeeks = useMemo(() => {
    if (metaHargaArus?.weeks && metaHargaArus.weeks.length > 0) return metaHargaArus.weeks;
    return [];
  }, [metaHargaArus]);

  const filteredPihpsHierarchy = useMemo(() => {
    if (!pihpsSearch.trim()) return pihpsHierarchy;
    const q = pihpsSearch.toLowerCase().trim();
    return pihpsHierarchy.filter(
      r => r.komoditas.toLowerCase().includes(q) || (r.kelompok || '').toLowerCase().includes(q)
    );
  }, [pihpsHierarchy, pihpsSearch]);

  const statusBg = overallStatus === 'CRITICAL' ? 'bg-red-500'
    : overallStatus === 'WARNING' ? 'bg-orange-500'
    : overallStatus === 'WATCH'   ? 'bg-amber-500'
    : 'bg-emerald-500';

  const isUsingDefault = !ewsDatabase;

  const activeSyncSource = subTab === 'ews_lama'
    ? (ewsSyncSource || 'OneDrive Dashboard ALPS PIHPS (Jan 2019 – Sept 2026)')
    : (hargaArusSyncSource || 'OneDrive Hubungan Harga & Arus (2026-09-21)');

  const activeSyncTime = subTab === 'ews_lama' ? ewsSyncTime : hargaArusSyncTime;

  return (
    <div className="space-y-4 animate-in fade-in duration-300">

      {/* ── Page Title (konsisten dengan tab lain) ───────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pt-1">
        <div>
          <h1 className={`text-2xl sm:text-[26px] font-extrabold tracking-tight leading-tight ${isOnDarkCanvas ? 'text-white' : 'text-[#0F172A]'}`}>
            Early Warning System
          </h1>
          <p className={`text-xs mt-1 ${isOnDarkCanvas ? 'text-slate-300' : 'text-[#64748B]'}`}>
            Arus &amp; harga pangan DIY{activeSyncTime ? ` · Sinkron terakhir ${activeSyncTime}` : ''}
          </p>
        </div>
        <button
          onClick={() => refreshEwsData(subTab === 'ews_lama' ? ONEDRIVE_EWS_URL : ONEDRIVE_HARGA_ARUS_URL)}
          disabled={isLoading}
          title={`Sinkronkan dari ${activeSyncSource}`}
          className="h-9 px-4 flex items-center gap-2 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-full shadow-xs transition-all cursor-pointer disabled:opacity-50 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>{isLoading ? 'Menyinkronkan...' : 'Refresh EWS'}</span>
        </button>
      </div>

      {/* ── Active EWS Scope Pill + Source (Sub-tab Harga PIHPS & Arus hidden) ── */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2 h-8 px-3.5 rounded-full bg-white border border-[#E2E8F0] shadow-2xs text-xs font-semibold text-[#0F172A]">
          <Activity className="w-3.5 h-3.5 text-[#2563EB]" />
          <span>Early Warning (ALPS PIHPS)</span>
          <span className="text-[10px] font-medium text-[#94A3B8]">2019–2026</span>
        </div>

        <div className={`hidden md:flex items-center gap-1.5 text-[11px] ${isOnDarkCanvas ? 'text-slate-300' : 'text-[#64748B]'}`}>
          <Info className="w-3.5 h-3.5 shrink-0" />
          <span
            title="Skor ALPS dihitung ulang dari harga PIHPS dengan rumus ALPS (Residual / SD Residual), bukan angka resmi workbook. Sheet Model_ALPS di file sumber belum terisi, sehingga angka dapat berbeda dari perhitungan resmi."
            className="cursor-help underline decoration-dotted underline-offset-2"
          >
            Skor ALPS = estimasi dashboard
          </span>
          <span className="opacity-50">·</span>
          <span className="truncate max-w-[260px]">
            ALPS EWS DIY PIHPS AB29092026.xlsx
          </span>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════
          SUB-TAB 1: EARLY WARNING SYSTEM LAMA (LINK 1: DASHBOARD ALPS 2019–2026)
          Tampilan 100% sesuai versi semula (lengkap PB, PE, PROD, Risk Map, Time Series, Forecast)
         ═══════════════════════════════════════════════════════════════════════ */}
      {subTab === 'ews_lama' && (
        <div className="space-y-4">

          {/* ── 4-CARD KPI ROW (Streamline-Inspired Consistent Top Hierarchy!) ── */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">

            {/* 1. Status EWS DIY (Vibrant Blue Focal Card) */}
            <div className="kpi-blue-card p-5 flex flex-col justify-between gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-blue-100">Status EWS DIY</span>
                <div className="w-9 h-9 rounded-full bg-white text-[#1D4ED8] flex items-center justify-center shrink-0 shadow-xs">
                  <AlertOctagon className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-extrabold text-white tracking-tight uppercase">
                {overallStatus}
              </div>
              <div className="text-[11px] text-blue-100/90 font-medium truncate">
                {heatmapData.length} komoditas pantauan aktif
              </div>
            </div>

            {/* 2. Critical & Warning */}
            <div className="clean-card p-5 flex flex-col justify-between gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#64748B]">Critical &amp; Warning</span>
                <div className={`w-9 h-9 rounded-full bg-rose-600 text-white flex items-center justify-center shrink-0 ${criticalCount > 0 ? 'animate-pulse' : ''}`}>
                  <AlertTriangle className="w-4 h-4" />
                </div>
              </div>
              <div className="flex items-baseline gap-3">
                <span className="text-2xl font-extrabold text-rose-600 tabular-nums">{criticalCount} <span className="text-xs font-semibold text-[#64748B]">Critical</span></span>
                <span className="text-lg font-bold text-orange-600 tabular-nums">· {warningCount} <span className="text-xs font-semibold text-[#64748B]">Warning</span></span>
              </div>
              <div className="text-[11px] text-[#64748B] font-medium">
                Komoditas berisiko tinggi &amp; siaga
              </div>
            </div>

            {/* 3. Watch & Normal */}
            <div className="clean-card p-5 flex flex-col justify-between gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#64748B]">Watch &amp; Normal</span>
                <div className="w-9 h-9 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <Bell className="w-4 h-4" />
                </div>
              </div>
              <div className="flex items-baseline gap-3">
                <span className="text-2xl font-extrabold text-emerald-600 tabular-nums">{normalCount} <span className="text-xs font-semibold text-[#64748B]">Normal</span></span>
                <span className="text-lg font-bold text-amber-600 tabular-nums">· {watchCount} <span className="text-xs font-semibold text-[#64748B]">Watch</span></span>
              </div>
              <div className="text-[11px] text-[#64748B] font-medium">
                Harga stabil &amp; dalam pantauan rutin
              </div>
            </div>

            {/* 4. Komoditas Paling Kritis */}
            <div className="clean-card p-5 flex flex-col justify-between gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#64748B]">Prioritas Pengendalian</span>
                <div className="w-9 h-9 rounded-full bg-[#0F172A] text-white flex items-center justify-center shrink-0">
                  <Activity className="w-4 h-4" />
                </div>
              </div>
              <div className="text-lg font-extrabold text-[#2563EB] leading-snug truncate" title={mostCriticalName}>
                {mostCriticalName}
              </div>
              <div className="text-[11px] text-[#64748B] font-medium truncate">
                Periode: {ewsDatabase?.meta?.periodeData || 'Jan 2019 – Nov 2026'}
              </div>
            </div>

          </div>

          {/* Executive Intelligence Box for EWS */}
          <ExecutiveIntelligenceBox
            tabId="tab7"
            title="Ringkasan Analisis & Rekomendasi Kebijakan EWS"
            customMetrics={{ ewsMetrics, ewsKomoditas, ewsTipeResponden }}
          />

          {/* ── Horizontal Pill Filter Toolbar for EWS ───────────────────────── */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="h-9 px-3.5 rounded-full bg-white border border-[#E2E8F0] shadow-2xs flex items-center gap-2 text-xs font-semibold text-[#334155] select-none">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#0EA5E9]" />
                <span>Filter EWS</span>
              </div>

              <select
                value={ewsKomoditas}
                onChange={e => setEwsKomoditas(e.target.value)}
                aria-label="Pilih Komoditas EWS"
                className="h-9 px-3.5 pr-8 rounded-full bg-white border border-[#E2E8F0] hover:border-[#CBD5E1] shadow-2xs text-xs font-medium text-[#101828] outline-none cursor-pointer transition-all max-w-[230px] truncate"
              >
                <option value="All">Semua Komoditas EWS</option>
                {komoditasList.map(k => (
                  <option key={k} value={k}>{k}</option>
                ))}
              </select>

              <select
                value={ewsTipeResponden}
                onChange={e => setEwsTipeResponden(e.target.value)}
                aria-label="Pilih Tipe Responden EWS"
                className="h-9 px-3.5 pr-8 rounded-full bg-white border border-[#E2E8F0] hover:border-[#CBD5E1] shadow-2xs text-xs font-medium text-[#101828] outline-none cursor-pointer transition-all"
              >
                <option value="All">Semua Pelaku (Worst-Case)</option>
                <option value="PB">Pedagang Besar (PB)</option>
                <option value="PE">Pedagang Eceran (PE)</option>
                <option value="PROD">Produsen (PROD)</option>
              </select>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-[#64748B]">
              <Database className="w-3.5 h-3.5 text-[#2563EB]" />
              <span title="Pada mode All, sistem mengambil risiko tertinggi di antara PB, PE, dan PROD (Worst-Case Aggregation).">
                {isUsingDefault ? 'Seed Data EWS' : `Database 2A Aktif (${heatmapData.length} komoditas)`}
              </span>
            </div>
          </div>

          {/* ── Middle Grid: Heatmap Table (7 cols) | Risk Map (5 cols) ──────── */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">

            {/* Left: Heatmap Table */}
            <div className="lg:col-span-7 clean-card p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h3 className="text-xs font-bold text-[#101828] uppercase tracking-wider">
                      Matriks Heatmap EWS Harga Komoditas DIY
                    </h3>
                    <p className="text-[10.5px] text-[#64748B]">
                      Persentase deviasi harga pada Pedagang Besar (PB), Eceran (PE), dan Produsen (PROD) — klik baris untuk memfokuskan grafik
                    </p>
                  </div>
                </div>

                {heatmapData.length === 0 ? (
                  <div className="h-64 flex items-center justify-center text-[#64748B] text-xs">
                    Tidak ada data EWS yang tersedia.
                  </div>
                ) : (
                  <div className="overflow-auto border border-[#E2E8F0] rounded-xl max-h-[340px]">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#E2E8F0] text-[10px] font-semibold text-[#334155] bg-[#F8FAFC] sticky top-0 z-10">
                          <th className="py-2 px-3">Komoditas</th>
                          <th className={`py-2 px-2.5 text-right transition-colors ${ewsTipeResponden === 'PB' ? 'bg-[#E0F2FE] text-[#0284C7] font-bold' : ''}`}>PB</th>
                          <th className={`py-2 px-2.5 text-right transition-colors ${ewsTipeResponden === 'PE' ? 'bg-[#E0F2FE] text-[#0284C7] font-bold' : ''}`}>PE</th>
                          <th className={`py-2 px-2.5 text-right transition-colors ${ewsTipeResponden === 'PROD' ? 'bg-[#FFEDD5] text-[#EA580C] font-bold' : ''}`}>PROD</th>
                          <th className="py-2 px-2.5 text-center">Status ALPS</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1F5F9] text-[11px]">
                        {heatmapData.map((row, idx) => {
                          const c = ALPS_COLOR[row.alps] || ALPS_COLOR.NORMAL;
                          const isSelected = ewsKomoditas === row.komoditas;
                          return (
                            <tr
                              key={row.id || idx}
                              onClick={() => setEwsKomoditas(isSelected ? 'All' : row.komoditas)}
                              className={`cursor-pointer transition-colors border-l-3 ${c.border} ${isSelected ? 'bg-[#F0F9FF] font-semibold' : 'hover:bg-[#F8FAFC]'}`}
                            >
                              <td className="py-2 px-3 text-[#101828] font-medium text-[11px] max-w-[160px] truncate" title={row.komoditas}>
                                {row.komoditas}
                              </td>
                              <td className={`py-2 px-2.5 text-right font-mono ${ewsTipeResponden === 'PB' ? 'bg-blue-50/60 font-bold text-[#1D4ED8]' : ''} ${row.heatmap_pb > 15 ? 'text-rose-600 font-semibold' : row.heatmap_pb > 0 ? 'text-amber-600' : 'text-[#334155]'}`}>
                                {pct(row.heatmap_pb)}
                              </td>
                              <td className={`py-2 px-2.5 text-right font-mono ${ewsTipeResponden === 'PE' ? 'bg-blue-50/60 font-bold text-[#1D4ED8]' : ''} ${row.heatmap_pe > 15 ? 'text-rose-600 font-semibold' : row.heatmap_pe > 0 ? 'text-amber-600' : 'text-[#334155]'}`}>
                                {pct(row.heatmap_pe, 0)}
                              </td>
                              <td className={`py-2 px-2.5 text-right font-mono ${ewsTipeResponden === 'PROD' ? 'bg-orange-50/60 font-bold text-[#EA580C]' : ''} ${row.heatmap_prod > 15 ? 'text-rose-600 font-semibold' : row.heatmap_prod > 0 ? 'text-amber-600' : 'text-[#334155]'}`}>
                                {pct(row.heatmap_prod, 0)}
                              </td>
                              <td className="py-2 px-2.5 text-center">
                                <span className={`px-2 py-0.5 rounded-full text-[9.5px] font-bold uppercase ${c.bg} ${c.text}`}>
                                  {row.alps}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            {/* Right: Risk Map Scatter */}
            <div className="lg:col-span-5 clean-card p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <h3 className="text-xs font-bold text-[#101828] uppercase tracking-wider">
                      Peta Risiko Tekanan Harga (Risk Map)
                    </h3>
                    <p className="text-[10.5px] text-[#64748B]">
                      Tekanan harga saat ini vs proyeksi tekanan ke depan
                    </p>
                  </div>
                </div>

                <div className="w-full" style={{ height: 300 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <ScatterChart margin={{ top: 10, right: 15, bottom: 30, left: 10 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" strokeOpacity={0.55} />
                      <XAxis
                        type="number"
                        dataKey="forecast_pressure"
                        name="Forecast Pressure"
                        domain={[-0.5, 0.5]}
                        tick={{ fontSize: 9, fill: '#64748B' }}
                        label={{ value: 'Forecast Pressure', position: 'bottom', offset: 10, fontSize: 10, fill: '#64748B' }}
                      />
                      <YAxis
                        type="number"
                        dataKey="current_pressure"
                        name="Current Price Pressure"
                        domain={[-0.5, 0.5]}
                        tick={{ fontSize: 9, fill: '#64748B' }}
                        label={{ value: 'Current Price Pressure', angle: -90, position: 'insideLeft', fontSize: 10, fill: '#64748B', dx: -5 }}
                      />
                      <ReferenceLine x={0} stroke="#CBD5E1" strokeDasharray="4 4" />
                      <ReferenceLine y={0} stroke="#CBD5E1" strokeDasharray="4 4" />
                      <Tooltip content={<RiskTooltip />} />
                      {heatmapData.map((entry, i) => (
                        <Scatter
                          key={entry.id || i}
                          name={entry.komoditas}
                          data={[entry]}
                          fill={ALPS_COLOR[entry.alps]?.dot || '#2563EB'}
                          r={6}
                        />
                      ))}
                    </ScatterChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="pt-2 border-t border-[#F1F5F9] flex items-center justify-center flex-wrap gap-x-4 gap-y-1 text-[10px] font-medium text-[#64748B]">
                {Object.entries(ALPS_COLOR).map(([k, v]) => (
                  <span key={k} className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: v.dot }} />
                    {k}
                  </span>
                ))}
              </div>
            </div>

          </div>

          {/* ── Bottom Grid: Time Series | Forecast ───────────────────────────── */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">

            {/* Time Series */}
            <div className="lg:col-span-6 clean-card p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="text-xs font-bold text-[#101828] uppercase tracking-wider">
                    Perkembangan Harga PB, PE, dan Produsen
                  </h3>
                  <p className="text-[10.5px] text-[#64748B]">Pergerakan historis antar tingkat pelaku ({ewsKomoditas === 'All' ? 'Rata-rata DIY' : ewsKomoditas})</p>
                </div>
                <div className="flex items-center gap-2.5 text-[10px] font-semibold shrink-0">
                  <span className="flex items-center gap-1 text-[#0EA5E9]"><span className="w-2.5 h-2.5 rounded-full bg-[#0EA5E9]" /> PB</span>
                  <span className="flex items-center gap-1 text-[#0F172A]"><span className="w-2.5 h-2.5 rounded-full bg-[#0F172A]" /> PE</span>
                  <span className="flex items-center gap-1 text-[#F59E0B]"><span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B]" /> PROD</span>
                </div>
              </div>

              {timeSeriesData.length === 0 ? (
                <div className="flex-1 flex items-center justify-center text-[#64748B] text-xs" style={{ minHeight: 200 }}>
                  Tidak ada data time series EWS.
                </div>
              ) : (
                <div className="w-full" style={{ height: 240 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={timeSeriesData} margin={{ top: 5, right: 15, left: 10, bottom: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" strokeOpacity={0.55} vertical={false} />
                      <XAxis
                        dataKey="time"
                        tick={{ fontSize: 9, fill: '#64748B' }}
                        interval={11}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        tick={{ fontSize: 9, fill: '#64748B' }}
                        tickFormatter={v => `${(v / 1000).toFixed(0)}K`}
                        domain={[0, 'auto']}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip content={<LineTooltip />} />
                      <Line
                        type="monotoneX"
                        dataKey="PB"
                        stroke="#0EA5E9"
                        strokeWidth={ewsTipeResponden === 'PB' ? 3 : ewsTipeResponden === 'All' ? 2 : 1}
                        strokeOpacity={ewsTipeResponden === 'All' || ewsTipeResponden === 'PB' ? 1 : 0.25}
                        dot={false}
                        name="Pedagang Besar (PB)"
                      />
                      <Line
                        type="monotoneX"
                        dataKey="PE"
                        stroke="#0F172A"
                        strokeWidth={ewsTipeResponden === 'PE' ? 3 : ewsTipeResponden === 'All' ? 2 : 1}
                        strokeOpacity={ewsTipeResponden === 'All' || ewsTipeResponden === 'PE' ? 1 : 0.25}
                        dot={false}
                        name="Pedagang Eceran (PE)"
                      />
                      <Line
                        type="monotoneX"
                        dataKey="PROD"
                        stroke="#F59E0B"
                        strokeWidth={ewsTipeResponden === 'PROD' ? 3 : ewsTipeResponden === 'All' ? 2 : 1}
                        strokeOpacity={ewsTipeResponden === 'All' || ewsTipeResponden === 'PROD' ? 1 : 0.25}
                        dot={false}
                        name="Produsen (PROD)"
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Forecast Chart */}
            <div className="lg:col-span-6 clean-card p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="text-xs font-bold text-[#101828] uppercase tracking-wider">
                    Proyeksi Tren Harga Komoditas
                  </h3>
                  <p className="text-[10.5px] text-[#64748B]">Estimasi lintasan harga ke depan dengan interval kepercayaan</p>
                </div>
                <span className="text-[10px] font-semibold text-[#64748B] bg-[#F1F5F9] px-2.5 py-0.5 rounded-md shrink-0">
                  95% Confidence Band
                </span>
              </div>

              {forecastData.length === 0 ? (
                <div className="flex-1 flex items-center justify-center text-[#64748B] text-xs" style={{ minHeight: 200 }}>
                  Tidak ada data proyeksi EWS.
                </div>
              ) : (
                <div className="w-full" style={{ height: 240 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={forecastData} margin={{ top: 5, right: 15, left: 10, bottom: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" strokeOpacity={0.55} vertical={false} />
                      <XAxis
                        dataKey="time"
                        tick={{ fontSize: 9, fill: '#64748B' }}
                        interval={11}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        tick={{ fontSize: 9, fill: '#64748B' }}
                        tickFormatter={v => `${(v / 1000).toFixed(0)}K`}
                        domain={[0, 'auto']}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip
                        formatter={(val, name) => val ? [`Rp ${Number(val).toLocaleString('id-ID')}`, name] : ['-', name]}
                        labelFormatter={(lbl, pl) => pl?.[0]?.payload?.label || lbl}
                      />
                      <Area type="monotoneX" dataKey="upperBound" stroke="none" fill="#94A3B8" fillOpacity={0.35} name="Batas Atas CI 95%" />
                      <Area type="monotoneX" dataKey="lowerBound" stroke="none" fill="#FFFFFF" fillOpacity={1} name="Batas Bawah CI 95%" />
                      <Line type="monotoneX" dataKey="actual"   stroke="#2563EB" strokeWidth={2.5} dot={false} name="Harga Realisasi" />
                      <Line type="monotoneX" dataKey="forecast" stroke="#0F172A" strokeWidth={1.8} strokeDasharray="5 3" dot={false} name="Proyeksi" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

          </div>

        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          SUB-TAB 2: HUBUNGAN HARGA PIHPS & ARUS PERDAGANGAN (LINK 2: MINGGUAN 2026)
         ═══════════════════════════════════════════════════════════════════════ */}
      {subTab === 'harga_arus' && (
        <div className="space-y-4">

          {/* Filter Pill Bar for Sub-Tab 2 */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="h-9 px-3.5 rounded-full bg-white border border-[#E2E8F0] shadow-2xs flex items-center gap-2 text-xs font-semibold text-[#334155] select-none">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#0EA5E9]" />
                <span>Komoditas Utama</span>
              </div>
              <select
                value={selectedParentKom}
                onChange={e => setSelectedParentKom(e.target.value)}
                aria-label="Pilih Komoditas Utama PIHPS"
                className="h-9 px-4 pr-8 rounded-full bg-white border border-[#E2E8F0] hover:border-[#CBD5E1] shadow-2xs text-xs font-bold text-[#0F172A] outline-none cursor-pointer transition-all"
              >
                {parentKomList.map(k => (
                  <option key={k} value={k}>{k}</option>
                ))}
              </select>
            </div>
            <span className="text-[11px] font-medium text-[#64748B]">
              Posisi Akhir: <strong className="text-[#0F172A]">{metaHargaArus?.lastPeriod || '2026-09-21'}</strong>
            </span>
          </div>

          {/* 4-Card KPI Row for Sub-Tab 2 */}
          {activeAnalisisRow && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Card 1: Harga PE, PB & Marjin (Vibrant Blue Focal) */}
              <div className="kpi-blue-card p-5 flex flex-col justify-between gap-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-blue-100">Harga PIHPS ({activeAnalisisRow.komoditas})</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/20 text-white">
                    Rp/{activeAnalisisRow.satuan}
                  </span>
                </div>
                <div className="flex items-baseline justify-between">
                  <div>
                    <span className="text-[10px] text-blue-100 block">Eceran (PE)</span>
                    <span className="text-xl font-extrabold text-white font-mono">{fmtRp(activeAnalisisRow.peTerakhir)}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-blue-100 block">Pedagang Besar (PB)</span>
                    <span className="text-sm font-bold text-white font-mono">{fmtRp(activeAnalisisRow.pbTerakhir)}</span>
                  </div>
                </div>
                <div className="pt-1.5 border-t border-white/15 flex items-center justify-between text-[11px]">
                  <span className="text-blue-100">Spread (PE – PB):</span>
                  <strong className="text-white font-mono">{fmtRp(activeAnalisisRow.selisihPePb)}</strong>
                </div>
              </div>

              {/* Card 2: Pasokan Masuk, Keluar & Stok (Survei PB) */}
              <div className="clean-card p-5 flex flex-col justify-between gap-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#64748B]">Arus Perdagangan PB ({activeAnalisisRow.satuan})</span>
                  <span className="text-[10px] font-semibold text-[#2563EB] bg-[#F0F9FF] px-2 py-0.5 rounded-md">{activeAnalisisRow.kabKotaPelapor || 2} Kab/Kota</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <span className="text-[10px] text-[#64748B] block">Masuk</span>
                    <span className="text-sm font-extrabold text-emerald-600 font-mono">{fmtNum(activeAnalisisRow.masukTerakhir, 2)}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-[#64748B] block">Keluar</span>
                    <span className="text-sm font-extrabold text-[#0EA5E9] font-mono">{fmtNum(activeAnalisisRow.keluarTerakhir, 2)}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-[#64748B] block">Stok Akhir</span>
                    <span className="text-sm font-extrabold text-[#0F172A] font-mono">{fmtNum(activeAnalisisRow.stokTerakhir, 2)}</span>
                  </div>
                </div>
                <div className="pt-1.5 border-t border-[#F1F5F9] flex items-center justify-between text-[11px]">
                  <span className="text-[#64748B]">Proyeksi Masuk t+1:</span>
                  <strong className="text-[#2563EB] font-mono">{fmtNum(activeAnalisisRow.proyeksiMasuk, 2)} {activeAnalisisRow.satuan}</strong>
                </div>
              </div>

              {/* Card 3: Proyeksi Harga PE t+1 & Evaluasi MAE Naif */}
              <div className="clean-card p-5 flex flex-col justify-between gap-2.5">
                <span className="text-xs font-medium text-[#64748B] block">Proyeksi Harga &amp; Δ 4 Minggu</span>
                <div className="flex items-baseline justify-between">
                  <div>
                    <span className="text-[10px] text-[#64748B] block">Proyeksi PE (t+1)</span>
                    <span className="text-xl font-extrabold text-[#0F172A] font-mono">{fmtRp(activeAnalisisRow.proyeksiPe)}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-[#64748B] block">Δ PE 4M</span>
                    <span className={`text-xs font-bold font-mono inline-flex items-center gap-0.5 ${activeAnalisisRow.perubahanPe4Minggu > 0 ? 'text-rose-600' : activeAnalisisRow.perubahanPe4Minggu < 0 ? 'text-emerald-600' : 'text-[#334155]'}`}>
                      {activeAnalisisRow.perubahanPe4Minggu > 0 ? <ArrowUpRight className="w-3 h-3" /> : activeAnalisisRow.perubahanPe4Minggu < 0 ? <ArrowDownRight className="w-3 h-3" /> : null}
                      {activeAnalisisRow.perubahanPe4Minggu > 0 ? `+${fmtRp(activeAnalisisRow.perubahanPe4Minggu)}` : fmtRp(activeAnalisisRow.perubahanPe4Minggu)}
                    </span>
                  </div>
                </div>
                <div className="pt-1.5 border-t border-[#F1F5F9] flex items-center justify-between text-[11px]">
                  <span className="text-[#64748B]">MAE Model Naif:</span>
                  <strong className="text-[#0F172A] font-mono">{fmtRp(activeAnalisisRow.maeNaif)}</strong>
                </div>
              </div>

              {/* Card 4: Matriks Korelasi Tertunda (Lag 1 Minggu, N = 15) */}
              <div className="clean-card p-5 flex flex-col justify-between gap-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#64748B]">Korelasi Lag 1M (N={activeAnalisisRow.nPasangan || 15})</span>
                  <span className="text-[10px] font-semibold text-[#2563EB] bg-[#F0F9FF] px-2 py-0.5 rounded-md">ΔVol → ΔHarga</span>
                </div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
                  <div className="flex justify-between">
                    <span className="text-[#64748B]">Masuk→PE:</span>
                    <strong className={`font-mono ${activeAnalisisRow.korelasiMasukPe < -0.25 ? 'text-emerald-600' : activeAnalisisRow.korelasiMasukPe > 0.25 ? 'text-rose-600' : 'text-[#0F172A]'}`}>
                      {fmtNum(activeAnalisisRow.korelasiMasukPe, 3)}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#64748B]">Masuk→PB:</span>
                    <strong className="font-mono text-[#0F172A]">{fmtNum(activeAnalisisRow.korelasiMasukPb, 3)}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#64748B]">Keluar→PE:</span>
                    <strong className="font-mono text-[#0F172A]">{fmtNum(activeAnalisisRow.korelasiKeluarPe, 3)}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#64748B]">Keluar→PB:</span>
                    <strong className="font-mono text-[#0F172A]">{fmtNum(activeAnalisisRow.korelasiKeluarPb, 3)}</strong>
                  </div>
                </div>
                <div className="pt-1.5 border-t border-[#F1F5F9] text-[10.5px] text-[#64748B] truncate">
                  Uji transmisi volume terhadap harga
                </div>
              </div>
            </div>
          )}

          {/* Baris Grafik: Tren Mingguan (Harga PE & PB vs Pasokan Masuk) + Scatter Korelasi Lag t-1 */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">

            {/* Grafik 1: Tren Mingguan Harga PE & PB vs Pasokan Masuk */}
            <div className="lg:col-span-7 clean-card p-4 bg-white border border-[#E2E8F0] flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E4E7EC] mb-2">
                <div>
                  <h3 className="text-xs font-bold text-[#101828]">
                    Tren Mingguan Harga PIHPS (PE &amp; PB) vs Volume Arus Perdagangan — {selectedParentKom}
                  </h3>
                  <p className="text-[10px] text-[#667085]">
                    Sumbu Kiri: Harga (Rp) &bull; Sumbu Kanan: Volume Masuk &amp; Keluar ({activeAnalisisRow?.satuan || 'kg'})
                  </p>
                </div>
                <div className="flex items-center gap-3 text-[10px] font-semibold">
                  <span className="flex items-center gap-1 text-[#0A2E5C]"><span className="w-2.5 h-2.5 rounded-full bg-[#0A2E5C]" /> Harga PE</span>
                  <span className="flex items-center gap-1 text-[#1E74C7]"><span className="w-2.5 h-2.5 rounded-full bg-[#1E74C7]" /> Harga PB</span>
                  <span className="flex items-center gap-1 text-[#12B76A]"><span className="w-2.5 h-2.5 rounded-xs bg-[#12B76A]/60" /> Vol Masuk</span>
                </div>
              </div>

              <div className="w-full flex-1" style={{ minHeight: 260 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={activeMingguanSeries} margin={{ top: 10, right: 15, left: 10, bottom: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                    <XAxis
                      dataKey="time"
                      tick={{ fontSize: 9, fill: '#64748B' }}
                      interval={1}
                      tickLine={false}
                    />
                    <YAxis
                      yAxisId="price"
                      tick={{ fontSize: 9, fill: '#0A2E5C' }}
                      tickFormatter={v => `${(v / 1000).toFixed(0)}K`}
                      domain={['auto', 'auto']}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      yAxisId="vol"
                      orientation="right"
                      tick={{ fontSize: 9, fill: '#12B76A' }}
                      tickFormatter={v => `${Number(v).toFixed(0)}`}
                      domain={[0, 'auto']}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip content={<LineTooltip />} />
                    <Bar
                      yAxisId="vol"
                      dataKey="masuk"
                      name={`Volume Masuk (${activeAnalisisRow?.satuan || 'kg'})`}
                      fill="#12B76A"
                      fillOpacity={0.28}
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      yAxisId="vol"
                      dataKey="keluar"
                      name={`Volume Keluar (${activeAnalisisRow?.satuan || 'kg'})`}
                      fill="#F97316"
                      fillOpacity={0.22}
                      radius={[4, 4, 0, 0]}
                    />
                    <Line
                      yAxisId="price"
                      type="monotone"
                      dataKey="hargaPE"
                      name="Harga Eceran (PE)"
                      stroke="#0A2E5C"
                      strokeWidth={2.5}
                      dot={{ r: 2.5, fill: '#0A2E5C' }}
                    />
                    <Line
                      yAxisId="price"
                      type="monotone"
                      dataKey="hargaPB"
                      name="Harga Pedagang Besar (PB)"
                      stroke="#1E74C7"
                      strokeWidth={2}
                      strokeDasharray="4 2"
                      dot={{ r: 2, fill: '#1E74C7' }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Grafik 2: Scatter Plot Korelasi Tertunda (ΔVolume t-1 vs ΔHarga t) */}
            <div className="lg:col-span-5 clean-card p-4 bg-white border border-[#E2E8F0] flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E4E7EC] mb-2">
                <div>
                  <h3 className="text-xs font-bold text-[#101828]">
                    Uji Hubungan Perubahan Mingguan (Lag 1 Minggu) — {selectedParentKom}
                  </h3>
                  <p className="text-[10px] text-[#667085]">
                    Koefisien Korelasi Pearson <strong className="text-[#0D3E77]">r = {fmtNum(activeLagCorrValue, 3)}</strong> (N = {activeAnalisisRow?.nPasangan || 15} pasangan)
                  </p>
                </div>
                <select
                  value={lagPairMode}
                  onChange={e => setLagPairMode(e.target.value)}
                  className="bg-[#F8FAFC] border border-[#D0D5DD] text-[10px] font-bold text-[#101828] rounded-lg px-2 py-1 outline-none cursor-pointer"
                >
                  <option value="masuk_pe">Δ Masuk (t-1) vs Δ Harga PE (t)</option>
                  <option value="masuk_pb">Δ Masuk (t-1) vs Δ Harga PB (t)</option>
                  <option value="keluar_pe">Δ Keluar (t-1) vs Δ Harga PE (t)</option>
                  <option value="keluar_pb">Δ Keluar (t-1) vs Δ Harga PB (t)</option>
                </select>
              </div>

              <div className="w-full flex-1" style={{ minHeight: 230 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart margin={{ top: 10, right: 15, bottom: 25, left: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                    <XAxis
                      type="number"
                      dataKey="x"
                      name="Δ Volume (t-1)"
                      tick={{ fontSize: 9, fill: '#64748B' }}
                      label={{
                        value: `Δ Volume ${lagPairMode.startsWith('masuk') ? 'Masuk' : 'Keluar'} Minggu Lalu (t-1)`,
                        position: 'bottom',
                        offset: 8,
                        fontSize: 10,
                        fill: '#475467'
                      }}
                    />
                    <YAxis
                      type="number"
                      dataKey="y"
                      name="Δ Harga (t)"
                      tick={{ fontSize: 9, fill: '#64748B' }}
                      tickFormatter={v => `${(v / 1000).toFixed(1)}K`}
                      label={{
                        value: `Δ Harga ${lagPairMode.endsWith('pe') ? 'PE' : 'PB'} Minggu Ini (t)`,
                        angle: -90,
                        position: 'insideLeft',
                        fontSize: 10,
                        fill: '#475467',
                        dx: -5
                      }}
                    />
                    <ReferenceLine x={0} stroke="#94A3B8" strokeDasharray="4 4" />
                    <ReferenceLine y={0} stroke="#94A3B8" strokeDasharray="4 4" />
                    <Tooltip content={<LagScatterTooltip />} />
                    <Scatter
                      name={selectedParentKom}
                      data={lagScatterData}
                      fill="#0A2E5C"
                      r={5}
                    />
                  </ScatterChart>
                </ResponsiveContainer>
              </div>

              <div className="pt-2 border-t border-[#E4E7EC] text-[10px] text-[#475467] flex items-center justify-between">
                <span>
                  {activeLagCorrValue < -0.25
                    ? '📉 Korelasi negatif: kenaikan pasokan minggu lalu cenderung menahan/menurunkan harga minggu ini.'
                    : activeLagCorrValue > 0.25
                    ? '📈 Korelasi positif: kenaikan arus sejalan dengan tarikan permintaan & harga pasar.'
                    : '⚖️ Korelasi lemah: pergerakan harga minggu ini lebih dipengaruhi faktor non-arus lokal.'}
                </span>
              </div>
            </div>

          </div>

          {/* Tabel 1: Ringkasan Analisis 10 Komoditas Utama (Persis Sheet Dashboard & Analisis di OneDrive) */}
          <div className="clean-card p-4 bg-white border border-[#E2E8F0] space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-[#E4E7EC]">
              <div>
                <h3 className="text-xs sm:text-sm font-bold text-[#101828]">
                  Tabel Rekapitulasi Analisis Harga PIHPS, Arus Perdagangan PB &amp; Proyeksi Mingguan (10 Komoditas Utama)
                </h3>
                <p className="text-[10px] text-[#667085]">
                  Sumber: Sheet <code className="bg-[#F2F4F7] px-1 py-0.5 rounded">Analisis</code> &amp; <code className="bg-[#F2F4F7] px-1 py-0.5 rounded">Dashboard</code> pada OneDrive &bull; Klik baris komoditas untuk memilih grafik di atas.
                </p>
              </div>
              <span className="text-[10px] font-semibold text-[#0D3E77] bg-[#F2F7FD] px-2.5 py-1 rounded-full border border-[#B3D4F2] shrink-0">
                Posisi Akhir: {metaHargaArus?.lastPeriod || '2026-09-21'}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead>
                  <tr className="bg-[#F8FAFC] border-b border-[#E4E7EC] text-[10px] font-bold text-[#475467] uppercase">
                    <th className="py-2.5 px-2.5">Komoditas</th>
                    <th className="py-2.5 px-2 text-center">Satuan</th>
                    <th className="py-2.5 px-2.5 text-right">Harga PE</th>
                    <th className="py-2.5 px-2.5 text-right">Harga PB</th>
                    <th className="py-2.5 px-2.5 text-right">Selisih PE–PB</th>
                    <th className="py-2.5 px-2.5 text-right">Masuk Terakhir</th>
                    <th className="py-2.5 px-2.5 text-right">Keluar Terakhir</th>
                    <th className="py-2.5 px-2.5 text-right">Stok Terakhir</th>
                    <th className="py-2.5 px-2.5 text-right">r(ΔMasuk t-1, ΔPE t)</th>
                    <th className="py-2.5 px-2.5 text-right">Proyeksi PE t+1</th>
                    <th className="py-2.5 px-2.5 text-right">Proyeksi Masuk t+1</th>
                    <th className="py-2.5 px-2.5 text-right">MAE Naif</th>
                    <th className="py-2.5 px-2.5 text-right">Δ PE 4 Minggu</th>
                    <th className="py-2.5 px-2 text-center">Pelapor Kab</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {analisis.map(row => {
                    const isSelected = row.komoditas === selectedParentKom;
                    return (
                      <tr
                        key={row.komoditas}
                        onClick={() => setSelectedParentKom(row.komoditas)}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-[#F2F7FD] font-semibold border-l-3 border-l-[#0A2E5C]' : 'hover:bg-[#F8FAFC]'
                        }`}
                      >
                        <td className="py-2 px-2.5 font-bold text-[#0A2E5C] whitespace-nowrap">
                          {row.komoditas}
                        </td>
                        <td className="py-2 px-2 text-center text-[#667085]">{row.satuan}</td>
                        <td className="py-2 px-2.5 text-right font-mono font-bold text-[#101828]">{fmtRp(row.peTerakhir)}</td>
                        <td className="py-2 px-2.5 text-right font-mono text-[#1E74C7]">{fmtRp(row.pbTerakhir)}</td>
                        <td className="py-2 px-2.5 text-right font-mono text-[#475467]">{fmtRp(row.selisihPePb)}</td>
                        <td className="py-2 px-2.5 text-right font-mono text-[#12B76A] font-semibold">{fmtNum(row.masukTerakhir, 2)}</td>
                        <td className="py-2 px-2.5 text-right font-mono text-[#F97316]">{fmtNum(row.keluarTerakhir, 2)}</td>
                        <td className="py-2 px-2.5 text-right font-mono text-[#344054]">{fmtNum(row.stokTerakhir, 2)}</td>
                        <td className={`py-2 px-2.5 text-right font-mono font-bold ${row.korelasiMasukPe < -0.25 ? 'text-[#12B76A]' : row.korelasiMasukPe > 0.25 ? 'text-[#F04438]' : 'text-[#344054]'}`}>
                          {fmtNum(row.korelasiMasukPe, 3)}
                        </td>
                        <td className="py-2 px-2.5 text-right font-mono font-semibold text-[#0D3E77]">{fmtRp(row.proyeksiPe)}</td>
                        <td className="py-2 px-2.5 text-right font-mono text-[#0D3E77]">{fmtNum(row.proyeksiMasuk, 2)}</td>
                        <td className="py-2 px-2.5 text-right font-mono text-[#667085]">{fmtRp(row.maeNaif)}</td>
                        <td className={`py-2 px-2.5 text-right font-mono font-semibold ${row.perubahanPe4Minggu > 0 ? 'text-[#F04438]' : row.perubahanPe4Minggu < 0 ? 'text-[#12B76A]' : 'text-[#344054]'}`}>
                          {row.perubahanPe4Minggu > 0 ? `+${fmtRp(row.perubahanPe4Minggu)}` : fmtRp(row.perubahanPe4Minggu)}
                        </td>
                        <td className="py-2 px-2 text-center font-mono text-[#475467]">
                          {row.kabKotaPelapor}/5
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Tabel 2: Matriks Historis Harga PIHPS DIY (Bentuk Tabel PIHPS I..X + Sub-Varian Kualitas · 17 Minggu) */}
          <div className="clean-card p-4 bg-white border border-[#E2E8F0] space-y-3">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-2.5 border-b border-[#E4E7EC]">
              <div>
                <h3 className="text-xs sm:text-sm font-bold text-[#101828]">
                  Tabel Matriks Harga Pangan Strategis (PIHPS DIY) — Kelompok Utama (I–X) &amp; 21 Sub-Varian Kualitas
                </h3>
                <p className="text-[10px] text-[#667085]">
                  Disusun menyerupai tabel referensi PIHPS BI (Baris Sumber 2–32) lengkap dengan Expected Price ALPS, Skor ALPS, dan seri harga 17 minggu.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Toggle Level Harga: PE / PB / Selisih */}
                <div className="inline-flex rounded-xl bg-[#F2F4F7] p-1 border border-[#E4E7EC]">
                  {[
                    { id: 'PE', label: 'Pedagang Eceran (PE)' },
                    { id: 'PB', label: 'Pedagang Besar (PB)' },
                    { id: 'MARGIN', label: 'Selisih (PE – PB)' },
                  ].map(opt => (
                    <button
                      key={opt.id}
                      onClick={() => setPihpsMatrixLevel(opt.id)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-colors cursor-pointer ${
                        pihpsMatrixLevel === opt.id
                          ? 'bg-[#0A2E5C] text-white shadow-2xs'
                          : 'text-[#475467] hover:text-[#101828]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {/* Search Input */}
                <input
                  type="text"
                  value={pihpsSearch}
                  onChange={e => setPihpsSearch(e.target.value)}
                  placeholder="Cari komoditas / varian..."
                  className="bg-[#F8FAFC] border border-[#D0D5DD] focus:border-[#1E74C7] rounded-xl px-3 py-1 text-xs text-[#101828] outline-none w-44"
                />
              </div>
            </div>

            <div className="overflow-x-auto max-h-[520px]">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead className="sticky top-0 z-20">
                  <tr className="bg-[#0A2E5C] text-white text-[10px] font-bold uppercase">
                    <th className="py-2.5 px-2 text-center sticky left-0 z-30 bg-[#0A2E5C] w-10">No</th>
                    <th className="py-2.5 px-3 sticky left-10 z-30 bg-[#0A2E5C] min-w-[210px] border-r border-white/15">
                      Komoditas (Rp)
                    </th>
                    <th className="py-2.5 px-2.5 text-right bg-[#0D3E77] border-r border-white/15 whitespace-nowrap">
                      Δ Mgg Terakhir
                    </th>
                    {pihpsWeeks.map(w => (
                      <th key={w} className="py-2.5 px-2 text-right font-mono whitespace-nowrap">
                        {formatShortDate(w)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E7EC]">
                  {filteredPihpsHierarchy.map(row => {
                    const isParent = row.isGroup;
                    const activeStats = pihpsMatrixLevel === 'PB' ? row.statsPB : row.statsPE;
                    const wowPct = pihpsMatrixLevel === 'MARGIN' ? null : activeStats?.wowPct;

                    return (
                      <tr
                        key={row.barisSumber}
                        className={
                          isParent
                            ? 'bg-[#EAF3FC] font-bold text-[#0A2E5C]'
                            : 'bg-white hover:bg-[#F8FAFC] text-[#344054]'
                        }
                      >
                        <td
                          className={`py-2 px-2 text-center font-mono sticky left-0 z-10 ${
                            isParent ? 'bg-[#EAF3FC] font-black text-[#0A2E5C]' : 'bg-white text-[#667085]'
                          }`}
                        >
                          {row.no}
                        </td>
                        <td
                          className={`py-2 px-3 sticky left-10 z-10 border-r border-[#E4E7EC] whitespace-nowrap ${
                            isParent
                              ? 'bg-[#EAF3FC] font-extrabold text-[#0A2E5C]'
                              : 'bg-white pl-6 font-medium text-[#101828]'
                          }`}
                        >
                          {row.komoditas}
                        </td>
                        <td className={`py-2 px-2.5 text-right font-mono text-[10.5px] border-r border-[#E4E7EC] font-semibold ${
                          wowPct > 0 ? 'text-[#D92D20]' : wowPct < 0 ? 'text-[#059669]' : 'text-[#475467]'
                        }`}>
                          {wowPct !== null && wowPct !== undefined ? pct(wowPct, 2) : '-'}
                        </td>
                        {pihpsWeeks.map((w, wIdx) => {
                          const peVal = row.pricesPE?.[w];
                          const pbVal = row.pricesPB?.[w];
                          const cellVal = pihpsMatrixLevel === 'PE'
                            ? peVal
                            : pihpsMatrixLevel === 'PB'
                            ? pbVal
                            : (peVal !== undefined && pbVal !== undefined ? peVal - pbVal : null);

                          const prevW = wIdx > 0 ? pihpsWeeks[wIdx - 1] : null;
                          const prevVal = prevW
                            ? (pihpsMatrixLevel === 'PE'
                                ? row.pricesPE?.[prevW]
                                : pihpsMatrixLevel === 'PB'
                                ? row.pricesPB?.[prevW]
                                : ((row.pricesPE?.[prevW] ?? 0) - (row.pricesPB?.[prevW] ?? 0)))
                            : null;

                          const isUp = prevVal !== null && prevVal !== undefined && cellVal > prevVal;
                          const isDown = prevVal !== null && prevVal !== undefined && cellVal < prevVal;

                          return (
                            <td
                              key={w}
                              className={`py-2 px-2 text-right font-mono whitespace-nowrap ${
                                isUp ? 'text-[#D92D20] font-semibold' : isDown ? 'text-[#059669]' : ''
                              }`}
                            >
                              {cellVal !== null && cellVal !== undefined
                                ? Math.round(cellVal).toLocaleString('id-ID')
                                : '-'}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Ringkasan Metodologi dari Sheet Metode */}
            {metode.length > 0 && (
              <div className="pt-2 border-t border-[#E4E7EC] flex items-start gap-2 text-[10.5px] text-[#475467] bg-[#F8FAFC] p-2.5 rounded-xl">
                <Info className="w-4 h-4 text-[#0D3E77] shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <span className="font-bold text-[#0A2E5C]">Catatan Metodologi Workbook OneDrive &amp; ALPS:</span>
                  <p>
                    Data harga PIHPS (PE &amp; PB) disejajarkan pada tanggal awal minggu yang sama dengan agregasi mingguan Survei Pedagang Besar (17 minggu: 1 Juni – 21 September 2026). Indikator ALPS dihitung melalui model <em>out-of-sample</em> (<em>ALPS = Residual / SD Residual</em>). Skor ALPS merupakan estimasi dashboard, bukan angka resmi workbook.
                  </p>
                </div>
              </div>
            )}
          </div>

        </div>
      )}

    </div>
  );
}
