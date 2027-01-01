import React, { useEffect } from 'react';
import { useDashboardStore } from './store/useDashboardStore';
import { Navbar } from './components/layout/Navbar';
import { Tab1RingkasanUtama } from './components/tabs/Tab1RingkasanUtama';
import { Tab2DetailArus } from './components/tabs/Tab2DetailArus';
import { Tab3HargaMarjin } from './components/tabs/Tab3HargaMarjin';
import { Tab4TrenAntarwaktu } from './components/tabs/Tab4TrenAntarwaktu';
import { Tab5PetaArus } from './components/tabs/Tab5PetaArus';
import { Tab5KualitasData } from './components/tabs/Tab5KualitasData';
import { Tab7EarlyWarningSystem } from './components/tabs/Tab7EarlyWarningSystem';
import { Tab8Metadata } from './components/tabs/Tab8Metadata';
import { DataModal } from './components/common/DataModal';
import { AlertCircle, Landmark, RefreshCw } from 'lucide-react';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('[Dashboard Error Boundary]', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-8 bg-white border border-[#FECDCA] rounded-2xl shadow-sm my-6 text-center space-y-4 max-w-2xl mx-auto">
          <div className="w-12 h-12 rounded-full bg-[#FEF3F2] text-[#F04438] flex items-center justify-center mx-auto">
            <AlertCircle className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base font-bold text-[#101828]">Terjadi Kesalahan Render pada Komponen</h3>
            <p className="text-xs text-[#667085] mt-1 font-mono bg-[#F9FAFB] p-3 rounded-lg border border-[#E4E7EC] text-left overflow-auto max-h-32">
              {this.state.error?.toString()}
            </p>
          </div>
          <button
            onClick={() => {
              this.setState({ hasError: false, error: null });
              window.location.reload();
            }}
            className="px-4 py-2 bg-[#0D3E77] text-white text-xs font-semibold rounded-xl hover:bg-[#071D3D] transition-colors cursor-pointer"
          >
            Muat Ulang Komponen
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export function App() {
  const { activeTab, loadInitialData, error, theme, isLoading, lastSyncTime } = useDashboardStore();

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  const isDarkNav = theme === 'dark' || theme === 'slate';
  const isInitialBoot = isLoading && !lastSyncTime;
  const hasLoadFailure = !isLoading && Boolean(error) && !lastSyncTime;

  return (
    <div
      data-theme={theme}
      className="min-h-screen bg-[var(--surface-bg)] flex flex-col md:flex-row selection:bg-[#0EA5E9] selection:text-white transition-colors duration-200"
    >
      
      {/* 1. Left Vertical Sidebar Navigation */}
      <Navbar />

      {/* 2. Right Workspace (Top HeaderBar + Main Content + Footer) */}
      <div className="flex-1 min-w-0 flex flex-col">
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        
        {/* Live Sync Banner when refreshing after initial boot */}
        {isLoading && lastSyncTime && (
          <div className="mb-4 px-4 py-2.5 bg-[#EFF8FF] border border-[#B2DDFF] rounded-2xl text-xs text-[#175CD3] flex items-center gap-2.5 shadow-2xs">
            <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#2563EB] shrink-0" />
            <span className="font-semibold">Menarik &amp; menyinkronkan dataset terbaru dari OneDrive...</span>
          </div>
        )}

        {/* Error Alert if any */}
        {error && (
          <div className="mb-6 p-4 bg-[#FEF3F2] border border-[#FECDCA] rounded-2xl text-xs text-[#B42318] flex items-center justify-between shadow-2xs">
            <div className="flex items-center gap-2.5 font-medium">
              <AlertCircle className="w-4 h-4 text-[#F04438] shrink-0" />
              <span>{error}</span>
            </div>
            <button
              onClick={() => loadInitialData()}
              className="px-3 py-1.5 rounded-xl bg-[#B42318] text-white font-semibold hover:bg-[#912018] transition-colors cursor-pointer shrink-0"
            >
              Coba Lagi
            </button>
          </div>
        )}

        {/* Initial Reload Skeleton or Error Screen — never show mock/empty numbers */}
        {isInitialBoot ? (
          <div className="space-y-4 animate-pulse">
            <div className="flex items-center gap-2.5 px-4 py-3 bg-white border border-[#E2E8F0] rounded-2xl shadow-2xs text-xs text-[#334155]">
              <RefreshCw className="w-4 h-4 animate-spin text-[#2563EB] shrink-0" />
              <span className="font-semibold">Memuat dataset terbaru dari server OneDrive BI KPw DIY...</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="h-28 rounded-2xl bg-blue-600/20" />
              <div className="h-28 rounded-2xl bg-white border border-[#E2E8F0]" />
              <div className="h-28 rounded-2xl bg-white border border-[#E2E8F0]" />
              <div className="h-28 rounded-2xl bg-white border border-[#E2E8F0]" />
            </div>
            <div className="h-24 rounded-2xl bg-white border border-[#E2E8F0]" />
            <div className="h-80 rounded-2xl bg-white border border-[#E2E8F0]" />
          </div>
        ) : hasLoadFailure ? (
          <div className="p-10 bg-white border border-[#FECDCA] rounded-2xl shadow-sm my-6 text-center space-y-4 max-w-xl mx-auto">
            <div className="w-12 h-12 rounded-full bg-[#FEF3F2] text-[#F04438] flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#101828]">Data gagal dimuat</h2>
              <p className="text-xs text-[#64748B] mt-1">
                {error || 'Tidak dapat terhubung ke server data. Tidak ada angka contoh yang ditampilkan.'}
              </p>
            </div>
            <button
              onClick={() => loadInitialData()}
              className="px-4 py-2 bg-[#0D3E77] text-white text-xs font-semibold rounded-xl hover:bg-[#071D3D] transition-colors cursor-pointer"
            >
              Coba Lagi
            </button>
          </div>
        ) : (
          /* Page Views with Internal Slicers & Error Boundary Protection */
          <ErrorBoundary key={activeTab}>
            {activeTab === 'tab1' && <Tab1RingkasanUtama />}
            {activeTab === 'tab2' && <Tab2DetailArus />}
            {activeTab === 'tab3' && <Tab3HargaMarjin />}
            {activeTab === 'tab4' && <Tab4TrenAntarwaktu />}
            {activeTab === 'tab5' && <Tab5PetaArus />}
            {activeTab === 'tab7' && <Tab7EarlyWarningSystem />}
            {activeTab === 'tab8' && <Tab8Metadata />}
          </ErrorBoundary>
        )}

      </main>

      {/* 3. Footer */}
      <footer className={`border-t mt-10 py-5 text-xs transition-colors ${
        isDarkNav
          ? 'bg-[#071A33]/80 border-white/10 text-slate-300'
          : 'bg-white/80 border-[#E2E8F0] text-[#64748B]'
      }`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-6 h-6 rounded-lg bg-[#0B2545] flex items-center justify-center text-[#38BDF8] shrink-0">
              <Landmark className="w-3.5 h-3.5" />
            </div>
            <span className={`font-semibold ${isDarkNav ? 'text-white' : 'text-[#0F172A]'}`}>
              Kajian Aliran Komoditas Strategis DIY 2026
            </span>
            <span className="opacity-40">&bull;</span>
            <span>TPID DIY &bull; Kantor Perwakilan Bank Indonesia DIY</span>
          </div>

          <div className="flex items-center gap-3 text-[11px]">
            <span>Mitra Riset: <strong className={isDarkNav ? 'text-slate-100' : 'text-[#334155]'}>PSEKUIN UPN Veteran Yogyakarta</strong></span>
          </div>
        </div>
      </footer>
      </div>

      {/* 4. Excel Upload & OneDrive Modal */}
      <DataModal />

    </div>
  );
}

export default App;
