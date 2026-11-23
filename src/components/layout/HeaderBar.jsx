import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useDashboardStore } from '../../store/useDashboardStore';
import { REF_KOMODITAS } from '../../data/seedData';
import {
  Search,
  RefreshCw,
  Sun,
  Moon,
  Contrast,
  Landmark
} from 'lucide-react';

const NAV_TABS = [
  { id: 'tab1', label: 'Ringkasan Utama' },
  { id: 'tab2', label: 'Detail Arus' },
  { id: 'tab3', label: 'Harga & Marjin' },
  { id: 'tab4', label: 'Tren Antarwaktu' },
  { id: 'tab5', label: 'Peta Arus' },
  { id: 'tab7', label: 'Early Warning System' },
  { id: 'tab8', label: 'Metadata & Metodologi' },
];

export function HeaderBar() {
  const {
    refreshData,
    isLoading,
    data,
    theme,
    setTheme,
    setActiveTab,
    setSelectedKomoditas
  } = useDashboardStore();

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef(null);

  useEffect(() => {
    const onClickOutside = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const pidsInData = new Set(
    (data?.laporan_ringkasan || [])
      .filter(r => !r.is_deleted && (Number(r.volume_ton) > 0 || Number(r.volume_liter) > 0))
      .map(r => r.id_periode)
  );
  const currentPeriod = [...(data?.REF_KALENDER || [])].reverse().find(k => pidsInData.has(k.id_periode))
    || (data?.REF_KALENDER || []).at(-1);
  const periodLabel = currentPeriod?.label_singkat || '2026';

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return { tabs: [], komoditas: [] };
    return {
      tabs: NAV_TABS.filter(t => t.label.toLowerCase().includes(q)).slice(0, 4),
      komoditas: REF_KOMODITAS.filter(k => k.nama_komoditas.toLowerCase().includes(q)).slice(0, 6),
    };
  }, [query]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await refreshData();
    } finally {
      setTimeout(() => setIsRefreshing(false), 500);
    }
  };

  const isDark = theme === 'dark';

  return (
    <div className="hidden md:block sticky top-0 z-30 pt-3.5 pb-1">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <header
          className="h-14 px-4 rounded-full backdrop-blur-md flex items-center justify-between gap-4 transition-colors shadow-xs"
          style={{
            backgroundColor: isDark ? 'rgba(10, 30, 56, 0.92)' : 'rgba(255, 255, 255, 0.95)',
            border: isDark ? '1px solid rgba(56, 189, 248, 0.16)' : '1px solid rgba(226, 232, 240, 0.9)',
          }}
        >

        {/* Left: Quick Search Pill (matching reference header) */}
        <div className="relative w-full max-w-sm" ref={searchRef}>
          <div className={`flex items-center h-9 px-3.5 rounded-full border transition-all ${
            isDark
              ? 'bg-[#0F2747] border-[#38BDF8]/20 text-white'
              : 'bg-[#F8FAFC] border-[#E2E8F0] focus-within:border-[#0EA5E9] focus-within:bg-white text-[#0F172A]'
          }`}>
            <Search className="w-3.5 h-3.5 text-[#94A3B8] shrink-0 mr-2.5" />
            <input
              type="text"
              value={query}
              onFocus={() => setSearchOpen(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setSearchOpen(true);
              }}
              placeholder="Cari komoditas atau modul..."
              className="w-full bg-transparent text-xs outline-none placeholder:text-[#94A3B8]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="text-[10px] text-[#94A3B8] hover:text-[#334155] ml-1.5 cursor-pointer"
              >
                ✕
              </button>
            )}
          </div>

          {/* Search Quick-Jump Dropdown */}
          {searchOpen && query.trim().length > 0 && (
            <div className="absolute left-0 top-full mt-1.5 w-full bg-white border border-[#E2E8F0] rounded-2xl shadow-xl py-2 z-50 text-xs">
              {searchResults.tabs.length === 0 && searchResults.komoditas.length === 0 ? (
                <div className="px-4 py-2 text-[#64748B]">Tidak ditemukan hasil untuk "{query}"</div>
              ) : (
                <>
                  {searchResults.tabs.length > 0 && (
                    <div className="px-3 pb-1">
                      <div className="text-[10px] font-bold text-[#94A3B8] uppercase tracking-wider px-1 mb-1">Modul</div>
                      {searchResults.tabs.map(t => (
                        <button
                          key={t.id}
                          onClick={() => {
                            setActiveTab(t.id);
                            setSearchOpen(false);
                            setQuery('');
                          }}
                          className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[#F1F5F9] text-[#0F172A] font-medium cursor-pointer"
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  )}
                  {searchResults.komoditas.length > 0 && (
                    <div className="px-3 pt-1 border-t border-[#F1F5F9]">
                      <div className="text-[10px] font-bold text-[#94A3B8] uppercase tracking-wider px-1 mb-1">Komoditas</div>
                      {searchResults.komoditas.map(k => (
                        <button
                          key={k.id_komoditas}
                          onClick={() => {
                            setSelectedKomoditas(k.nama_komoditas);
                            setSearchOpen(false);
                            setQuery('');
                          }}
                          className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[#F1F5F9] text-[#0F172A] font-medium flex items-center justify-between cursor-pointer"
                        >
                          <span>{k.nama_komoditas}</span>
                          <span className="text-[10px] text-[#64748B]">{k.satuan_dasar}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {/* Right: Period Pill, Theme Switcher, Refresh & Institution Profile */}
        <div className="flex items-center gap-2.5 shrink-0">

          {/* Active Period Pill */}
          <span className={`text-[11px] font-mono font-semibold px-2.5 py-1 rounded-full border ${
            isDark
              ? 'bg-[#0F2747] border-[#38BDF8]/20 text-[#38BDF8]'
              : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#334155]'
          }`}>
            {periodLabel}
          </span>

          {/* 3-Mode Theme Switcher */}
          <div className={`flex items-center p-0.5 rounded-full border ${
            isDark ? 'bg-[#0F2747] border-[#38BDF8]/20' : 'bg-[#F1F5F9] border-[#E2E8F0]'
          }`}>
            {[
              { id: 'dark',  icon: Moon,     title: 'Dark Navy' },
              { id: 'slate', icon: Contrast, title: 'Slate Executive' },
              { id: 'light', icon: Sun,      title: 'Ice Light' },
            ].map((m) => {
              const Icon = m.icon;
              const active = theme === m.id;
              return (
                <button
                  key={m.id}
                  onClick={() => setTheme(m.id)}
                  title={m.title}
                  className={`w-7 h-7 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                    active
                      ? isDark
                        ? 'bg-[#0EA5E9]/25 text-[#38BDF8]'
                        : 'bg-white text-[#0B2545] shadow-2xs'
                      : 'text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </button>
              );
            })}
          </div>

          {/* Circular Vibrant Blue Refresh Button (matching Streamline blue circle icon) */}
          <button
            onClick={handleRefresh}
            disabled={isLoading || isRefreshing}
            title="Sinkronkan Data Terbaru"
            className="w-9 h-9 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white flex items-center justify-center transition-colors shadow-xs cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${(isRefreshing || isLoading) ? 'animate-spin' : ''}`} />
          </button>

          {/* Institution Profile Pill (matching reference user pill) */}
          <div className="flex items-center gap-2.5 pl-1 pr-2 py-1 rounded-full">
            <div className="w-8 h-8 rounded-full bg-[#0B2545] text-[#38BDF8] flex items-center justify-center shrink-0">
              <Landmark className="w-3.5 h-3.5" />
            </div>
            <div className="leading-tight hidden lg:block">
              <div className={`text-[10px] ${isDark ? 'text-slate-400' : 'text-[#64748B]'}`}>TPID DIY</div>
              <div className={`text-[12px] font-bold ${isDark ? 'text-white' : 'text-[#0F172A]'}`}>
                BI KPw DIY
              </div>
            </div>
          </div>

        </div>

        </header>
      </div>
    </div>
  );
}
