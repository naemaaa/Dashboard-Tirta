import React, { useState } from 'react';
import { useDashboardStore } from '../../store/useDashboardStore';
import { useCalculations } from '../../hooks/useCalculations';
import { GlobalFilterBar } from '../common/GlobalFilterBar';
import { ExecutiveIntelligenceBox } from '../executive/ExecutiveIntelligenceBox';
import { FoodFlowMap } from '../maps/FoodFlowMap';
import { formatDecimal, formatPercent } from '../../utils/formatters';
import { MapPin, ArrowRightCircle, ArrowLeftCircle, Scale } from 'lucide-react';

export function Tab5PetaArus() {
  const {
    data,
    selectedPeriode,
    selectedKomoditas,
    selectedWilayah,
    selectedKlaster,
    setSelectedWilayah
  } = useDashboardStore();

  const [mapUnit, setMapUnit] = useState('Ton');
  const isAllKom = !selectedKomoditas || selectedKomoditas === 'Semua' || selectedKomoditas === 'Semua Komoditas' || selectedKomoditas === 'All';

  const {
    currentMetrics = {},
    top5Origins = [],
    top5Destinations = [],
    pctLuarDiy = 0,
    pctLokalKeluar = 0,
    dominantUnit = 'Ton',
    jumlahPeriode = 1
  } = useCalculations({ flowUnit: mapUnit }) || {};

  const activeUnit = isAllKom
    ? mapUnit
    : (dominantUnit === 'Liter' || String(selectedKomoditas).toLowerCase().includes('minyak') ? 'Liter' : 'Ton');
  const unitLabel = activeUnit;
  const topOrigin = top5Origins[0];
  const topDest = top5Destinations[0];
  const neraca = currentMetrics.neracaBersih || 0;

  return (
    <div className="space-y-4">
      
      {/* 1. UNIFIED GLOBAL SLICER BAR */}
      <GlobalFilterBar
        showBadge={true}
        title="Peta Arus Pasokan & Jaringan Spasial DIY"
        subtitle="Pemetaan spasial koridor pasokan lintas daerah dan distribusi antar kabupaten/kota"
      />

      {/* 2. 4-CARD KPI ROW (Streamline-Inspired Consistent Top Hierarchy) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">

        {/* KPI 1: Vibrant Blue Focal Card — Koridor Pemasok Utama */}
        <div className="kpi-blue-card p-5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-blue-100">Koridor Pemasok Utama</span>
            <div className="w-9 h-9 rounded-full bg-white text-[#1D4ED8] flex items-center justify-center shrink-0 shadow-xs">
              <ArrowRightCircle className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xl font-extrabold text-white tracking-tight truncate" title={topOrigin?.name}>
            {topOrigin ? topOrigin.name : 'Belum ada arus'}
          </div>
          <div className="text-[11px] text-blue-100/90 font-medium truncate">
            {topOrigin ? `${formatDecimal(topOrigin.volume, 1)} ${unitLabel} · Luar DIY ${formatPercent(pctLuarDiy, 1)}` : 'Tidak ada pasokan masuk'}
          </div>
        </div>

        {/* KPI 2: Tujuan Distribusi Utama */}
        <div className="clean-card p-5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#64748B]">Tujuan Distribusi Utama</span>
            <div className="w-9 h-9 rounded-full bg-[#0F172A] text-white flex items-center justify-center shrink-0">
              <ArrowLeftCircle className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xl font-extrabold text-[#0F172A] tracking-tight truncate" title={topDest?.name}>
            {topDest ? topDest.name : 'Belum ada arus'}
          </div>
          <div className="text-[11px] text-[#64748B] font-medium truncate">
            {topDest ? `${formatDecimal(topDest.volume, 1)} ${unitLabel} · Internal ${formatPercent(pctLokalKeluar, 1)}` : 'Tidak ada distribusi keluar'}
          </div>
        </div>

        {/* KPI 3: Pangsa Pasokan Luar DIY */}
        <div className="clean-card p-5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#64748B]">Pangsa Pasokan Luar DIY</span>
            <div className="w-9 h-9 rounded-full bg-[#2563EB] text-white flex items-center justify-center shrink-0">
              <Scale className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-[#2563EB] tabular-nums tracking-tight">
            {formatPercent(pctLuarDiy, 1)}
          </div>
          <div className="text-[11px] text-[#64748B] font-medium">
            Serapan internal DIY {formatPercent(pctLokalKeluar, 1)}
          </div>
        </div>

        {/* KPI 4: Fokus Spasial & Neraca */}
        <div className="clean-card p-5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#64748B]">Fokus Spasial &amp; Neraca</span>
            <div className="w-9 h-9 rounded-full bg-[#0F172A] text-white flex items-center justify-center shrink-0">
              <MapPin className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xl font-extrabold text-[#0F172A] tracking-tight truncate">
            {(selectedWilayah || 'Semua Wilayah DIY').replace('Kab. ', '')}
          </div>
          <div className="text-[11px] text-[#64748B] font-medium">
            Neraca: <strong className={neraca >= 0 ? 'text-emerald-600' : 'text-rose-600'}>{neraca > 0 ? `+${formatDecimal(neraca, 2)}` : formatDecimal(neraca, 2)} {unitLabel}</strong>
          </div>
        </div>

      </div>

      {/* 3. EXECUTIVE INTELLIGENCE INSIGHT BOX */}
      <ExecutiveIntelligenceBox tabId="tab5" title="Ringkasan Analisis Spasial Rantai Pasok Pangan DIY" />

      {/* 4. DEDICATED FOOD FLOW MAP */}
      <FoodFlowMap
        dataset={data}
        selectedPeriode={selectedPeriode}
        selectedKomoditas={selectedKomoditas}
        selectedWilayah={selectedWilayah}
        selectedKlaster={selectedKlaster}
        jumlahPeriode={jumlahPeriode}
        flowUnit={activeUnit}
        onChangeFlowUnit={isAllKom ? setMapUnit : undefined}
        onSelectWilayah={setSelectedWilayah}
      />

    </div>
  );
}
