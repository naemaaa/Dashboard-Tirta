// Executive Intelligence Box (Clean, Polished & Tailored per Tab)
// Bank Indonesia KPw DIY · PSEKUIN UPN Veteran Yogyakarta

import React, { useState, useEffect, useMemo } from 'react';
import { useCalculations } from '../../hooks/useCalculations';
import { useDashboardStore } from '../../store/useDashboardStore';
import { AiNarrativeService } from '../../services/aiService';
import { FileText, Copy, Check, ChevronDown, ChevronUp, RefreshCw } from 'lucide-react';

export function ExecutiveIntelligenceBox({ tabId = 'tab1', title = 'Executive Intelligence & Insight Kebijakan', customMetrics = null }) {
  const calculations = useCalculations();
  const { selectedKomoditas, selectedWilayah, selectedPeriode, selectedKlaster } = useDashboardStore();
  const [isGenerating, setIsGenerating] = useState(false);
  const [justUpdated, setJustUpdated] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [groqInsights, setGroqInsights] = useState(null);
  const [refreshCycle, setRefreshCycle] = useState(0);
  const [lastUpdatedTime, setLastUpdatedTime] = useState('');
  const [engineType, setEngineType] = useState('Smart Synthesis');

  const periodeKey = Array.isArray(selectedPeriode) ? selectedPeriode.join(',') : String(selectedPeriode || '');
  const customKey = customMetrics ? `${customMetrics.ewsKomoditas || ''}|${customMetrics.ewsTipeResponden || ''}` : '';

  // Auto-reset cached AI response whenever global/local filters change so insights always stay in sync with data
  useEffect(() => {
    setGroqInsights(null);
    setEngineType('Smart Synthesis');
  }, [selectedKomoditas, selectedWilayah, periodeKey, selectedKlaster, customKey]);

  const globalFilters = useMemo(() => ({
    selectedKomoditas,
    selectedWilayah,
    selectedPeriode,
    selectedKlaster,
  }), [selectedKomoditas, selectedWilayah, selectedPeriode, selectedKlaster]);

  // Generate real-time parametric insights based on tabId, active filters, and refreshCycle
  const fallbackInsights = useMemo(() => {
    const mergedMetrics = customMetrics ? { ...calculations, ...customMetrics } : calculations;
    if (tabId === 'tab2') {
      return AiNarrativeService.generateTab2Insights(mergedMetrics, globalFilters, refreshCycle, lastUpdatedTime);
    } else if (tabId === 'tab3') {
      return AiNarrativeService.generateTab3Insights(mergedMetrics, globalFilters, refreshCycle, lastUpdatedTime);
    } else if (tabId === 'tab4') {
      return AiNarrativeService.generateTab4Insights(mergedMetrics, globalFilters, refreshCycle, lastUpdatedTime);
    } else if (tabId === 'tab5') {
      return AiNarrativeService.generateTab5Insights(mergedMetrics, globalFilters, refreshCycle, lastUpdatedTime);
    } else if (tabId === 'tab7') {
      return AiNarrativeService.generateTab7Insights(mergedMetrics, globalFilters, refreshCycle, lastUpdatedTime);
    }
    return AiNarrativeService.generateExecutiveInsights(mergedMetrics, globalFilters, refreshCycle, lastUpdatedTime);
  }, [tabId, calculations, customMetrics, globalFilters, refreshCycle, lastUpdatedTime]);

  const insights = groqInsights || fallbackInsights;

  const handleRegenerate = async () => {
    // Always open the panel when the user clicks "Perbarui" so they see the updated insights immediately
    setIsCollapsed(false);
    setIsGenerating(true);
    setJustUpdated(false);
    const nowTime = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' WIB';

    try {
      const payload = {
        tabId,
        tabTitle: title,
        selectedKomoditas: selectedKomoditas || 'Semua Komoditas',
        selectedWilayah: selectedWilayah || 'Semua Wilayah DIY',
        selectedPeriode: Array.isArray(selectedPeriode) ? selectedPeriode.join(', ') : (selectedPeriode || ''),
        selectedKlaster: selectedKlaster || 'Semua Responden',
        currentMetrics: calculations.currentMetrics || {},
        deltas: calculations.deltas || {},
        pctLuarDiy: calculations.pctLuarDiy || 0,
        topOrigin: calculations.top5Origins?.[0]?.name || 'Luar DIY',
        topDestination: calculations.top5Destinations?.[0]?.name || 'Dalam DIY',
        dominantUnit: calculations.dominantUnit || 'Ton'
      };

      const res = await fetch('/api/ai-advisor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        const data = await res.json();
        if (data.insights && Array.isArray(data.insights) && data.insights.length > 0) {
          setGroqInsights(data.insights.map(item => ({
            ...item,
            timestamp: `${item.timestamp || 'Groq LPU'} · ${nowTime}`
          })));
          setEngineType('Groq LPU');
          setLastUpdatedTime(nowTime);
          setIsGenerating(false);
          setJustUpdated(true);
          setTimeout(() => setJustUpdated(false), 2000);
          return;
        }
      }
    } catch (e) {
      console.info('[AI Box] Using local Smart Synthesis engine:', e?.message);
    }

    // Local Smart Synthesis update: cycle analytical angle and stamp current time
    setGroqInsights(null);
    setRefreshCycle(c => c + 1);
    setLastUpdatedTime(nowTime);
    setEngineType('Smart Synthesis');
    setTimeout(() => {
      setIsGenerating(false);
      setJustUpdated(true);
      setTimeout(() => setJustUpdated(false), 2000);
    }, 220);
  };

  const handleCopy = (id, text) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <div className="clean-card overflow-hidden transition-all duration-200">
      
      {/* Header */}
      <div 
        onClick={() => setIsCollapsed(!isCollapsed)}
        className={`px-4 py-3 sm:px-5 flex items-center justify-between cursor-pointer select-none transition-colors hover:bg-[#F8FAFC]/60 ${
          !isCollapsed ? 'border-b border-[#E2E8F0]' : ''
        }`}
      >
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-[#0F172A] text-[#38BDF8] flex items-center justify-center shrink-0">
            <FileText className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xs sm:text-[13px] font-bold text-[#101828] m-0 tracking-tight">
                {title}
              </h2>
              <span className="text-[10px] font-semibold text-[#64748B] bg-[#F1F5F9] px-2 py-0.5 rounded-md">
                {engineType}
              </span>
            </div>
            <p className="text-[11px] text-[#64748B] hidden sm:block mt-0.5">
              Klik untuk {isCollapsed ? 'membuka' : 'menutup'} ringkasan neraca &amp; rekomendasi kebijakan TPID DIY
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0" onClick={e => e.stopPropagation()}>
          <button
            onClick={handleRegenerate}
            disabled={isGenerating}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-[11.5px] font-semibold border rounded-full transition-all active:scale-95 cursor-pointer ${
              justUpdated
                ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                : 'text-[#334155] bg-[#F8FAFC] hover:bg-[#F1F5F9] border-[#E2E8F0]'
            }`}
            title="Perbarui analisis & sintesis kebijakan"
          >
            {justUpdated ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span className="hidden sm:inline">Diperbarui</span>
              </>
            ) : (
              <>
                <RefreshCw className={`w-3.5 h-3.5 text-[#2563EB] ${isGenerating ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">{isGenerating ? 'Memperbarui...' : 'Perbarui'}</span>
              </>
            )}
          </button>

          <button
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="p-1.5 text-[#64748B] hover:text-[#101828] hover:bg-[#F1F5F9] rounded-full transition-colors cursor-pointer"
            title={isCollapsed ? "Tampilkan insight" : "Ciutkan insight"}
          >
            {isCollapsed ? <ChevronDown className="w-4 h-4 text-[#2563EB]" /> : <ChevronUp className="w-4 h-4 text-[#64748B]" />}
          </button>
        </div>
      </div>

      {/* 3 Insight Columns */}
      {!isCollapsed && (
        <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
          {insights.map((card) => {
            let badgeStyle = 'text-emerald-700 bg-emerald-50 border-emerald-200';
            if (card.badgeColor === 'red') {
              badgeStyle = 'text-rose-700 bg-rose-50 border-rose-200';
            } else if (card.badgeColor === 'amber' || card.badgeColor === 'yellow') {
              badgeStyle = 'text-amber-700 bg-amber-50 border-amber-200';
            } else if (card.badgeColor === 'blue') {
              badgeStyle = 'text-[#1D4ED8] bg-[#F0F9FF] border-[#BAE6FD]';
            } else if (card.badgeColor === 'purple') {
              badgeStyle = 'text-[#0D9488] bg-teal-50 border-teal-200';
            }

            return (
              <div 
                key={card.id} 
                className="bg-[#F8FAFC] hover:bg-[#F0F9FF]/60 border border-[#E2E8F0] rounded-2xl p-4 flex flex-col justify-between transition-all duration-200"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2.5">
                    <span className="text-[11px] font-bold text-[#101828] uppercase tracking-wider leading-tight">
                      {card.category}
                    </span>
                    <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border shrink-0 ${badgeStyle}`}>
                      {card.status}
                    </span>
                  </div>

                  <p className="text-xs text-[#334155] leading-relaxed font-normal">
                    {card.content}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 mt-3 border-t border-[#E2E8F0] text-[10px]">
                  <span className="font-medium text-[#64748B] truncate min-w-0 pr-1">
                    {card.timestamp}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(card.id, `${card.category}: ${card.content}`)}
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[#64748B] hover:text-[#1D4ED8] hover:bg-white border border-transparent hover:border-[#CBD5E1] transition-all font-semibold shrink-0 cursor-pointer"
                  >
                    {copiedId === card.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span className="text-emerald-600">Tersalin</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Salin</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

    </div>
  );
}
