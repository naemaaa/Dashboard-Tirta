// Precision Left Vertical Sidebar Navigation (Matching Reference Dual-Rail + Curved Active Cutout)
// Bank Indonesia KPw DIY · TPID DIY
import React, { useState } from 'react';
import { useDashboardStore } from '../../store/useDashboardStore';
import {
  Landmark,
  RefreshCw,
  LayoutDashboard,
  ArrowLeftRight,
  Coins,
  TrendingUp,
  MapPin,
  AlertOctagon,
  BookOpen,
  Menu,
  X,
  Sun,
  Moon,
  Contrast
} from 'lucide-react';

export function Navbar() {
  const {
    activeTab,
    setActiveTab,
    refreshData,
    isLoading,
    data,
    theme,
    setTheme
  } = useDashboardStore();

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const tabs = [
    { id: 'tab1', label: 'Ringkasan',      icon: LayoutDashboard },
    { id: 'tab2', label: 'Detail Arus',    icon: ArrowLeftRight  },
    { id: 'tab3', label: 'Harga & Marjin', icon: Coins           },
    { id: 'tab4', label: 'Tren',           icon: TrendingUp      },
    { id: 'tab5', label: 'Peta Arus',      icon: MapPin          },
    { id: 'tab7', label: 'Early Warning',  icon: AlertOctagon    },
    { id: 'tab8', label: 'Metadata',       icon: BookOpen        },
  ];

  const pidsInData = new Set(
    (data?.laporan_ringkasan || [])
      .filter(r => !r.is_deleted && (Number(r.volume_ton) > 0 || Number(r.volume_liter) > 0))
      .map(r => r.id_periode)
  );
  const currentPeriod = [...(data?.REF_KALENDER || [])].reverse().find(k => pidsInData.has(k.id_periode))
    || (data?.REF_KALENDER || []).at(-1);
  const periodBadge = currentPeriod?.label_singkat ?? '2026';

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await refreshData();
    setTimeout(() => setIsRefreshing(false), 500);
  };

  return (
    <>
      {/* ── DESKTOP LEFT VERTICAL SIDEBAR (Dual-Tone Rail + Curved Cutout) ── */}
      <aside className="hidden md:flex sticky top-0 h-screen w-[236px] shrink-0 select-none z-40 overflow-hidden bg-[#0B2545] text-white shadow-xl">
        {/* Far-left Slim Lighter-Blue Accent Rail */}
        <div className="w-11 bg-[#143D73] flex flex-col items-center py-5 shrink-0 border-r border-white/5">
          <div className="w-7 h-7 rounded-lg bg-[#38BDF8]/15 text-[#38BDF8] flex items-center justify-center mb-8">
            <Landmark className="w-4 h-4" />
          </div>

          <div className="flex-1 flex flex-col items-center gap-2 w-full">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={`rail-${tab.id}`}
                  onClick={() => setActiveTab(tab.id)}
                  title={tab.label}
                  className={`w-8 h-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#38BDF8]/20 text-[#38BDF8]'
                      : 'text-slate-300/75 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </button>
              );
            })}
          </div>

          <button
            onClick={handleRefresh}
            disabled={isLoading || isRefreshing}
            title="Sinkronkan Data"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-300 hover:text-[#38BDF8] hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${(isRefreshing || isLoading) ? 'animate-spin text-[#38BDF8]' : ''}`} />
          </button>
        </div>

        {/* Main Sidebar Label Panel with Seamless Curved Cutout */}
        <div className="flex-1 flex flex-col justify-between py-5 min-w-0">
          {/* Brand Header */}
          <div className="px-4 mb-6">
            <button
              onClick={() => setActiveTab('tab1')}
              className="text-left cursor-pointer focus:outline-none group"
            >
              <div className="text-[15px] font-bold tracking-tight text-white group-hover:text-[#38BDF8] transition-colors">
                Komoditas DIY
              </div>
              <div className="text-[10.5px] text-slate-300/75 font-medium mt-0.5">
                TPID &bull; BI KPw DIY
              </div>
            </button>
          </div>

          {/* Navigation Items */}
          <nav className="flex-1 flex flex-col gap-1.5 pl-2.5 overflow-y-auto overflow-x-hidden py-1">
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`w-full text-left px-3.5 h-9 text-[12.5px] flex items-center justify-between transition-all cursor-pointer ${
                    isActive
                      ? 'sidebar-nav-active font-bold shadow-xs'
                      : 'text-slate-200/80 hover:text-white hover:bg-white/5 rounded-l-xl font-medium'
                  }`}
                >
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Bottom Controls: Period, Refresh, 3-Mode Theme */}
          <div className="px-3.5 pt-4 border-t border-white/10 space-y-2.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-300/75">Periode</span>
              <span className="font-mono font-semibold text-[#38BDF8] bg-[#38BDF8]/10 px-2 py-0.5 rounded-md">
                {periodBadge}
              </span>
            </div>

            <button
              onClick={handleRefresh}
              disabled={isLoading || isRefreshing}
              className="w-full h-8 px-3 rounded-xl bg-white/8 hover:bg-white/14 border border-white/10 text-[11.5px] font-semibold text-white flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#38BDF8] ${(isRefreshing || isLoading) ? 'animate-spin' : ''}`} />
              <span>{(isRefreshing || isLoading) ? 'Menyinkronkan...' : 'Sinkronkan Data'}</span>
            </button>

            {/* 3-Mode Theme Switcher */}
            <div className="flex items-center justify-between bg-[#071A33] p-1 rounded-xl border border-white/10">
              {[
                { id: 'dark',  icon: Moon,     label: 'Dark' },
                { id: 'slate', icon: Contrast, label: 'Slate' },
                { id: 'light', icon: Sun,      label: 'Light' },
              ].map((m) => {
                const Icon = m.icon;
                const active = theme === m.id;
                return (
                  <button
                    key={m.id}
                    onClick={() => setTheme(m.id)}
                    title={m.label}
                    className={`flex-1 h-6 rounded-lg flex items-center justify-center gap-1 text-[10px] font-semibold transition-all cursor-pointer ${
                      active
                        ? 'bg-[#0EA5E9]/25 text-[#38BDF8]'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Icon className="w-3 h-3" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </aside>

      {/* ── MOBILE TOP BAR (< md) ─────────────────────────────────────────── */}
      <header className="md:hidden sticky top-0 z-50 bg-[#0B2545] text-white border-b border-white/10">
        <div className="px-4 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#38BDF8]/15 text-[#38BDF8] flex items-center justify-center">
              <Landmark className="w-4 h-4" />
            </div>
            <span className="text-sm font-bold tracking-tight">Komoditas DIY</span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono font-semibold text-[#38BDF8] bg-[#38BDF8]/10 px-2 py-0.5 rounded-md">
              {periodBadge}
            </span>
            <button
              onClick={handleRefresh}
              disabled={isLoading || isRefreshing}
              className="p-1.5 rounded-lg bg-white/10 text-white"
            >
              <RefreshCw className={`w-4 h-4 ${(isRefreshing || isLoading) ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={() => setIsMobileMenuOpen(o => !o)}
              className="p-1.5 rounded-lg bg-white/10 text-white"
            >
              {isMobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {isMobileMenuOpen && (
          <div className="border-t border-white/10 px-3 py-2.5 space-y-1 bg-[#071A33]">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => {
                    setActiveTab(tab.id);
                    setIsMobileMenuOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2 text-xs font-semibold rounded-xl flex items-center gap-2.5 transition-colors ${
                    isActive
                      ? 'bg-[#0EA5E9]/20 text-[#38BDF8]'
                      : 'text-slate-300 hover:bg-white/5'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </header>
    </>
  );
}
