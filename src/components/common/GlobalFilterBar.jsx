// Unified Precision Pill Filter & Download Toolbar — Bank Indonesia KPw DIY
import React, { useState, useEffect, useRef } from 'react';
import { useDashboardStore } from '../../store/useDashboardStore';
import { useCalculations } from '../../hooks/useCalculations';
import { REF_KOMODITAS, REF_KALENDER, REF_WILAYAH, REF_KLASTER_RESPONDEN } from '../../data/seedData';
import { PageExportButton } from './PageExportButton';
import {
  ChevronDown,
  RotateCcw,
  Scale,
  SlidersHorizontal,
  Calendar,
  Package,
  MapPin,
  Users
} from 'lucide-react';

export function GlobalFilterBar({ showBadge = true, title = null, subtitle = null, hideKomoditas = false, hideWilayah = false }) {
  const {
    data,
    selectedPeriode,
    selectedKomoditas,
    selectedWilayah,
    selectedKlaster,
    activeTab,
    theme,
    setSelectedPeriode,
    togglePeriode,
    setSelectedKomoditas,
    setSelectedWilayah,
    setSelectedKlaster,
    resetFilters,
    syncFailed,
    syncDataDate,
    idValidationStatus
  } = useDashboardStore();

  const { currentMetrics, isMultiPeriode, jumlahPeriode, dominantUnit, availablePeriodeIds, activeReporterInfo, isIncompleteWeek } = useCalculations();

  const [periodeDropdownOpen, setPeriodeDropdownOpen] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const periodeRef = useRef(null);

  const kalenderList = (data?.REF_KALENDER && data.REF_KALENDER.length > 0) ? data.REF_KALENDER : REF_KALENDER;

  useEffect(() => {
    function handleClickOutside(event) {
      if (periodeRef.current && !periodeRef.current.contains(event.target)) {
        setPeriodeDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const isSemuaPeriode = !selectedPeriode || selectedPeriode === 'Semua' || (Array.isArray(selectedPeriode) && selectedPeriode.length === 0);
  const periodeArray = Array.isArray(selectedPeriode)
    ? selectedPeriode.filter(p => p !== 'Semua')
    : selectedPeriode && selectedPeriode !== 'Semua' ? [selectedPeriode] : [];

  const periodeLabel = isSemuaPeriode
    ? 'Semua Periode'
    : periodeArray.length === 1
      ? (kalenderList.find(k => k.id_periode === periodeArray[0])?.label_singkat || periodeArray[0])
      : `${periodeArray.length} Periode`;

  const unitLabel = dominantUnit === 'Mixed' ? 'Ton / Liter' : (dominantUnit || 'Ton');

  const handleReset = () => {
    setIsResetting(true);
    resetFilters();
    setTimeout(() => setIsResetting(false), 500);
  };

  const isSlateCanvas = theme === 'slate';
  const isDarkCanvas = theme === 'dark';

  const neracaVal = currentMetrics?.neracaBersih ?? 0;
  const isPos = neracaVal >= 0;

  return (
    <div className="space-y-3">
      {/* Row 1: Streamline-Style Page Title & Right-Aligned Action Pills */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
        <div>
          {title && (
            <h1 className={`text-2xl sm:text-[26px] font-extrabold tracking-tight leading-tight ${
              isSlateCanvas || isDarkCanvas ? 'text-white' : 'text-[#0F172A]'
            }`}>
              {title}
            </h1>
          )}
          {subtitle && (
            <p className={`text-xs mt-1 ${
              isSlateCanvas ? 'text-slate-200/85' : isDarkCanvas ? 'text-slate-400' : 'text-[#64748B]'
            }`}>
              {subtitle}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
          <PageExportButton />
        </div>
      </div>

      {/* Row 2: Precision Horizontal Filter Pills */}
      <div className="flex flex-wrap items-center justify-between gap-2">

        {/* Left: Filter Pills */}
        <div className="flex flex-wrap items-center gap-2">

          {/* Filter Indicator Pill */}
          <div
            className="h-9 px-3.5 rounded-full bg-white border border-[#E2E8F0] shadow-2xs flex items-center gap-2 text-xs font-semibold text-[#334155] select-none"
            title="Filter"
            aria-label="Filter"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#0EA5E9]" />
            <span>Filter</span>
          </div>

          {/* 1. PERIODE Pill Dropdown */}
          <div className="relative" ref={periodeRef}>
            <button
              type="button"
              onClick={() => setPeriodeDropdownOpen(o => !o)}
              title="Pilih Periode"
              aria-label="Pilih Periode"
              className="h-9 px-3.5 rounded-full bg-white border border-[#E2E8F0] hover:border-[#CBD5E1] shadow-2xs text-xs font-medium text-[#101828] flex items-center gap-2 cursor-pointer transition-all focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]"
            >
              <Calendar className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
              <span className="truncate max-w-[130px]">{periodeLabel}</span>
              {isMultiPeriode && (
                <span className="text-[10px] font-bold text-[#0284C7] bg-[#E0F2FE] px-1.5 py-0.2 rounded-full">
                  ×{jumlahPeriode}
                </span>
              )}
              <ChevronDown className={`w-3.5 h-3.5 text-[#94A3B8] transition-transform ${periodeDropdownOpen ? 'rotate-180' : ''}`} />
            </button>

            {periodeDropdownOpen && (
              <div className="absolute top-full left-0 z-50 mt-1.5 w-64 bg-white border border-[#E2E8F0] rounded-2xl shadow-xl py-2 max-h-64 overflow-y-auto">
                <label className="flex items-center gap-2.5 px-3.5 py-1.5 hover:bg-[#F8FAFC] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isSemuaPeriode}
                    onChange={() => setSelectedPeriode('Semua')}
                    className="accent-[#0EA5E9] rounded"
                  />
                  <span className="text-xs text-[#101828] font-semibold">Semua Periode</span>
                </label>
                <div className="border-t border-[#F1F5F9] my-1.5" />
                {kalenderList.slice().reverse()
                  .filter(k => !availablePeriodeIds || availablePeriodeIds.size === 0 || availablePeriodeIds.has(k.id_periode))
                  .map(k => {
                    const isChecked = !isSemuaPeriode && periodeArray.includes(k.id_periode);
                    return (
                      <label
                        key={k.id_periode}
                        className="flex items-center gap-2.5 px-3.5 py-1.5 cursor-pointer transition-colors hover:bg-[#F8FAFC]"
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => togglePeriode(k.id_periode)}
                          className="accent-[#0EA5E9] rounded"
                        />
                        <span className="text-xs text-[#344054]">{k.label_periode}</span>
                      </label>
                    );
                  })}
              </div>
            )}
          </div>

          {/* 2. KOMODITAS Pill Select */}
          {!hideKomoditas && (
            <div className="relative flex items-center" title="Pilih Komoditas">
              <Package className="w-3.5 h-3.5 text-[#64748B] absolute left-3.5 pointer-events-none" />
              <select
                value={selectedKomoditas}
                onChange={(e) => setSelectedKomoditas(e.target.value)}
                aria-label="Pilih Komoditas"
                className="h-9 pl-9 pr-8 rounded-full bg-white border border-[#E2E8F0] hover:border-[#CBD5E1] shadow-2xs text-xs font-medium text-[#101828] outline-none cursor-pointer transition-all max-w-[200px] truncate"
              >
                {(activeTab === 'tab5' || activeTab === 'peta') && (
                  <option value="Semua">Semua Komoditas</option>
                )}
                {REF_KOMODITAS.map(k => (
                  <option key={k.id_komoditas} value={k.nama_komoditas}>
                    {k.nama_komoditas} ({k.satuan_dasar})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* 3. WILAYAH Pill Select */}
          {!hideWilayah && (
            <div className="relative flex items-center" title="Pilih Wilayah DIY">
              <MapPin className="w-3.5 h-3.5 text-[#64748B] absolute left-3.5 pointer-events-none" />
              <select
                value={selectedWilayah}
                onChange={(e) => setSelectedWilayah(e.target.value)}
                aria-label="Pilih Wilayah DIY"
                className="h-9 pl-9 pr-8 rounded-full bg-white border border-[#E2E8F0] hover:border-[#CBD5E1] shadow-2xs text-xs font-medium text-[#101828] outline-none cursor-pointer transition-all max-w-[180px]"
              >
                <option value="Semua Wilayah DIY">Semua Wilayah DIY</option>
                {REF_WILAYAH.map(w => (
                  <option key={w.id_kab_kota} value={w.nama_kab_kota}>
                    {w.nama_kab_kota}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* 4. RESPONDEN Pill Select */}
          <div className="relative flex items-center" title="Pilih Klaster Responden">
            <Users className="w-3.5 h-3.5 text-[#64748B] absolute left-3.5 pointer-events-none" />
            <select
              value={selectedKlaster}
              onChange={(e) => setSelectedKlaster(e.target.value)}
              aria-label="Pilih Klaster Responden"
              className="h-9 pl-9 pr-8 rounded-full bg-white border border-[#E2E8F0] hover:border-[#CBD5E1] shadow-2xs text-xs font-medium text-[#101828] outline-none cursor-pointer transition-all max-w-[170px]"
            >
              <option value="semua">Semua Responden</option>
              {REF_KLASTER_RESPONDEN.filter(kl => kl.id !== 'semua').map(kl => (
                <option key={kl.id} value={kl.id}>{kl.label}</option>
              ))}
            </select>
          </div>

        </div>

        {/* Right: Reset Pill */}
        <button
          type="button"
          onClick={handleReset}
          title="Reset semua filter ke default"
          aria-label="Reset filter"
          className="h-9 px-3.5 rounded-full bg-white border border-[#E2E8F0] hover:border-[#CBD5E1] shadow-2xs text-xs font-medium text-[#475569] hover:text-[#0F172A] flex items-center gap-1.5 transition-all cursor-pointer shrink-0"
        >
          <RotateCcw className={`w-3.5 h-3.5 ${isResetting ? 'animate-spin text-[#0EA5E9]' : 'text-[#64748B]'}`} />
          <span>Reset</span>
        </button>

      </div>

      {/* Status sinkronisasi gagal & status validasi ID responden */}
      {syncFailed && (
        <div className="bg-[#FEF3F2] border border-[#FECDCA] rounded-xl px-3.5 py-2 flex items-center justify-between gap-2 text-xs text-[#B42318]">
          <span>
            <strong>Gagal sinkron, data per {syncDataDate || '–'}.</strong> Server tidak dapat menarik file Master terbaru dari OneDrive.
          </span>
        </div>
      )}

      {idValidationStatus !== 'checked_ok' && (
        <div className="text-[11px] text-[#B54708] px-1">
          Status validasi ID responden: <strong>ID belum diperiksa</strong> (validasi penuh <code>qRaw</code> hanya dijalankan saat kompilasi lokal).
        </div>
      )}

      {/* M06: Banner minggu belum lengkap + jumlah pelapor */}
      {isIncompleteWeek && activeReporterInfo && (
        <div className="bg-[#FFFAEB] border border-[#FEC84B] rounded-xl px-3.5 py-2 flex items-center justify-between gap-2 text-xs text-[#B54708]">
          <div className="flex items-center gap-2">
            <span>⚠️</span>
            <span>
              <strong>Data belum lengkap:</strong> Baru <strong>{activeReporterInfo.reporterCount} pelapor</strong> mengisi minggu ini
              (median 8 minggu sebelumnya: {activeReporterInfo.medianPrev8} pelapor, batas {activeReporterInfo.threshold}).
              Perubahan mingguan ditampilkan sebagai “–”.
            </span>
          </div>
        </div>
      )}

      {/* Info jumlah pelapor minggu tunggal lengkap */}
      {!isMultiPeriode && !isIncompleteWeek && activeReporterInfo && (
        <div className="text-[11px] text-[#64748B] px-1">
          Cakupan pelapor minggu ini: <strong className="text-[#334155]">{activeReporterInfo.reporterCount} responden aktif</strong>
        </div>
      )}

      {/* Multi-periode disclaimer banner */}
      {isMultiPeriode && (
        <div className="bg-[#EFF8FF] border border-[#B2DDFF] rounded-xl px-3.5 py-2 flex items-center justify-between gap-2 text-xs text-[#175CD3]">
          <div className="flex items-center gap-2">
            <span>ℹ️</span>
            <span>
              <strong>Mode Multi-Periode ({jumlahPeriode} minggu):</strong> Volume masuk, keluar, dan neraca menampilkan{' '}
              <strong>rata-rata per minggu</strong> (bukan penjumlahan kumulatif) agar setara dengan periode tunggal.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSelectedPeriode('Semua')}
            className="text-[11px] font-bold underline hover:no-underline shrink-0 cursor-pointer"
          >
            Reset
          </button>
        </div>
      )}
    </div>
  );
}
