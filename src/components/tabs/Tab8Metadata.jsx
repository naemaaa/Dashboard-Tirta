// Tab8Metadata.jsx
// Informasi Metadata, Metodologi Kajian, Spesifikasi Komoditas, & QC System
// Bank Indonesia KPw DIY · PSEKUIN UPN Veteran Yogyakarta · Dashboard TIRTA 2026

import React, { useMemo, useState } from 'react';
import { useDashboardStore } from '../../store/useDashboardStore';
import {
  BookOpen,
  Users,
  Building2,
  PieChart,
  ShieldCheck,
  Scale,
  Calculator,
  CheckCircle2,
  AlertTriangle,
  Info,
  MapPin,
  Search,
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
  Cpu,
  Layers,
  ArrowRightLeft
} from 'lucide-react';

export function Tab8Metadata() {
  const [activeSection, setActiveSection] = useState('responden');
  const [searchCommodity, setSearchCommodity] = useState('');
  const [selectedKlasterTable, setSelectedKlasterTable] = useState('pedagang_besar');

  const data = useDashboardStore(state => state.data);
  const theme = useDashboardStore(state => state.theme);
  const isOnDarkCanvas = theme === 'dark' || theme === 'slate';

  // Hitungan sampel diambil langsung dari laporan_ringkasan (bukan angka statis laporan kajian).
  // Responden unik = id_responden + tipe_responden (id yang sama bisa dipakai PB & Produsen).
  const sampleStats = useMemo(() => {
    const rows = data?.laporan_ringkasan || [];
    const groups = ['Beras', 'Daging Sapi', 'Daging Ayam Ras', 'Telur Ayam Ras', 'Bawang Merah', 'Bawang Putih',
      'Cabai Merah Besar', 'Cabai Merah Keriting', 'Cabai Rawit Hijau', 'Cabai Rawit Merah', 'Minyak Goreng', 'Gula Pasir'];
    const kabKey = (kab = '') => {
      const k = kab.toLowerCase();
      if (k.includes('bantul')) return 'bantul';
      if (k.includes('gunung')) return 'gunungkidul';
      if (k.includes('yogya')) return 'yogyakarta';
      if (k.includes('kulon')) return 'kulonprogo';
      if (k.includes('sleman')) return 'sleman';
      return null;
    };
    const kabs = ['bantul', 'gunungkidul', 'yogyakarta', 'kulonprogo', 'sleman'];
    const respKey = r => `${r.id_responden || r.nama_responden}|${r.tipe_responden}`;

    const buildTable = (tipe) => {
      const tipeRows = rows.filter(r => r.tipe_responden === tipe);
      const table = groups.map(g => {
        const gRows = tipeRows.filter(r => (r.komoditas || '').startsWith(g));
        const row = { komoditas: g };
        kabs.forEach(k => { row[k] = new Set(gRows.filter(r => kabKey(r.kab_kota) === k).map(respKey)).size; });
        row.total = new Set(gRows.map(respKey)).size;
        return row;
      });
      const totals = {};
      kabs.forEach(k => { totals[k] = new Set(tipeRows.filter(r => kabKey(r.kab_kota) === k).map(respKey)).size; });
      totals.total = new Set(tipeRows.map(respKey)).size;
      return { table, totals };
    };

    const pb = buildTable('pedagang_besar');
    const prod = buildTable('produsen');
    const nonDeleted = rows.filter(r => !r.is_deleted).length;
    return {
      pb, prod,
      totalResponden: pb.totals.total + prod.totals.total,
      jumlahKomoditas: new Set(rows.map(r => r.komoditas).filter(Boolean)).size,
      jumlahKab: new Set(rows.map(r => kabKey(r.kab_kota)).filter(Boolean)).size,
      pctLolos: rows.length > 0 ? (nonDeleted / rows.length) * 100 : 0,
      jumlahDitandai: rows.length - nonDeleted,
    };
  }, [data]);

  const fmtPct = (v) => v.toLocaleString('id-ID', { maximumFractionDigits: 1 });
  const activeSample = selectedKlasterTable === 'pedagang_besar' ? sampleStats.pb : sampleStats.prod;

  const komoditasSpecs = [
    {
      id: 1,
      nama: 'Beras',
      spesifikasi: '6 Jenis varian terbanyak dikonsumsi: 2 Kualitas Bawah (Bawah I & II), 2 Kualitas Medium (Medium I & II), dan 2 Kualitas Premium/Super (Super I & II).',
      satuan: 'kg / ton',
      pemasokUtama: 'Produsen & Pengepul Lokal/Regional (Sleman, Klaten, Sragen)',
      karakteristik: 'Kebutuhan utama rumah tangga; segmen Medium I & II paling dominan dalam volume transaksi.'
    },
    {
      id: 2,
      nama: 'Bawang Merah',
      spesifikasi: 'Bawang merah lokal kualitas sedang (segar).',
      satuan: 'kg / ton',
      pemasokUtama: 'Bima (NTB), Brebes, Nganjuk, Demak',
      karakteristik: 'Ketergantungan pasokan luar DIY tinggi (88.9%). Memiliki aktivitas transit/redistribusi besar.'
    },
    {
      id: 3,
      nama: 'Bawang Putih',
      spesifikasi: 'Bawang putih bonggol kualitas sedang.',
      satuan: 'kg / ton',
      pemasokUtama: 'Importir / Distributor Utama via Semarang & Surabaya',
      karakteristik: 'Ketergantungan luar DIY tertinggi (99.4%) dengan konsentrasi simpul asal sangat tinggi (HHI tinggi).'
    },
    {
      id: 4,
      nama: 'Cabai Merah (Besar & Keriting)',
      spesifikasi: 'Cabai merah besar & cabai merah keriting kualitas segar.',
      satuan: 'kg / ton',
      pemasokUtama: 'Produsen Lokal Sleman/Bantul & Pengepul Magelang/Banyuwangi',
      karakteristik: 'Pergerakan harga sangat volatil, daya simpan pendek, rentan gangguan cuaca dan musim.'
    },
    {
      id: 5,
      nama: 'Cabai Rawit (Merah & Hijau)',
      spesifikasi: 'Cabai rawit merah & cabai rawit hijau kualitas segar.',
      satuan: 'kg / ton',
      pemasokUtama: 'Pengepul & Pasar Induk (Sleman, Kediri, Blitar)',
      karakteristik: 'Didominasi saluran pengepul (55.4%); sensitivitas pasokan tinggi terhadap harga eceran.'
    },
    {
      id: 6,
      nama: 'Daging Sapi',
      spesifikasi: 'Daging sapi segar jenis has luar (sirloin) dan has dalam (tenderloin).',
      satuan: 'kg / ton',
      pemasokUtama: 'Peternak Lokal, RPH, & Distributor Daging Beku/Segar',
      karakteristik: 'Didominasi produsen/RPH langsung (92.9%); pergerakan arus relatif berimbang.'
    },
    {
      id: 7,
      nama: 'Daging Ayam Ras',
      spesifikasi: 'Daging ayam ras karkas/potongan segar.',
      satuan: 'kg / ekor / ton',
      pemasokUtama: 'Peternak Kemitraan & RPU Bantul/Sleman',
      karakteristik: 'Ditopang produksi lokal DIY (88% internal DIY); perputaran barang sangat cepat harian.'
    },
    {
      id: 8,
      nama: 'Telur Ayam Ras',
      spesifikasi: 'Telur ayam ras segar grade konsumsi.',
      satuan: 'kg / ton',
      pemasokUtama: 'Peternak Layer Sleman & Kulon Progo, Pasokan Blitar',
      karakteristik: 'Didominasi produsen langsung (97.9%); Sleman menjadi simpul pasokan terbesar.'
    },
    {
      id: 9,
      nama: 'Gula Pasir',
      spesifikasi: 'Gula pasir curah/kuning lokal dan gula pasir kemasan premium.',
      satuan: 'kg / ton',
      pemasokUtama: 'Pabrikan / Distributor Resmi via Surabaya & Central Java',
      karakteristik: 'Ketergantungan luar DIY tinggi (80.1%); rantai pasok terstruktur via distributor/agen.'
    },
    {
      id: 10,
      nama: 'Minyak Goreng',
      spesifikasi: 'Minyak goreng curah & kemasan premium/MinyaKita sesuai klasifikasi.',
      satuan: 'liter / ton (Konversi khusus)',
      pemasokUtama: 'Distributor Resmi Pabrikan (Semarang, Surabaya, D.I.Y)',
      karakteristik: 'Faktor konversi densitas khusus diperhitungkan; rantai pasok didominasi distributor & grosir.'
    }
  ];

  const filteredSpecs = komoditasSpecs.filter(c =>
    c.nama.toLowerCase().includes(searchCommodity.toLowerCase()) ||
    c.spesifikasi.toLowerCase().includes(searchCommodity.toLowerCase())
  );

  return (
    <div className="space-y-4 pb-12">
      
      {/* 1. Page Title (Consistent with Tab 1–7) */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pt-1">
        <div>
          <h1 className={`text-2xl sm:text-[26px] font-extrabold tracking-tight leading-tight ${isOnDarkCanvas ? 'text-white' : 'text-[#0F172A]'}`}>
            Metadata, Metodologi Kajian &amp; QC System
          </h1>
          <p className={`text-xs mt-1 ${isOnDarkCanvas ? 'text-slate-300' : 'text-[#64748B]'}`}>
            Landasan metodologis, struktur sampel {sampleStats.totalResponden} responden panel, spesifikasi {komoditasSpecs.length} kelompok komoditas, serta protokol mutu data TPID DIY
          </p>
        </div>
        <span className="h-8 px-3.5 rounded-full bg-white border border-[#E2E8F0] shadow-2xs flex items-center gap-1.5 text-xs font-semibold text-[#334155] self-start sm:self-auto shrink-0">
          <BookOpen className="w-3.5 h-3.5 text-[#2563EB]" />
          <span>Kajian TIRTA DIY 2026</span>
        </span>
      </div>

      {/* 2. 4-CARD KPI ROW (Streamline-Inspired Consistent Top Hierarchy!) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">

        {/* KPI 1: Vibrant Blue Focal Card */}
        <div className="kpi-blue-card p-5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-blue-100">Total Responden Panel</span>
            <div className="w-9 h-9 rounded-full bg-white text-[#1D4ED8] flex items-center justify-center shrink-0 shadow-xs">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-white tabular-nums tracking-tight">
            {sampleStats.totalResponden} <span className="text-xs font-semibold text-blue-100">Panel</span>
          </div>
          <div className="text-[11px] text-blue-100/90 font-medium">
            {sampleStats.prod.totals.total} Produsen · {sampleStats.pb.totals.total} Pedagang Besar
          </div>
        </div>

        {/* KPI 2: Kelompok Komoditas */}
        <div className="clean-card p-5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#64748B]">Kelompok Komoditas</span>
            <div className="w-9 h-9 rounded-full bg-[#0F172A] text-white flex items-center justify-center shrink-0">
              <Building2 className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-[#0F172A] tabular-nums tracking-tight">
            {komoditasSpecs.length} <span className="text-xs font-semibold text-[#64748B]">Kelompok</span>
          </div>
          <div className="text-[11px] text-[#64748B] font-medium">
            {sampleStats.jumlahKomoditas} varian strategis dipantau
          </div>
        </div>

        {/* KPI 3: Kabupaten / Kota */}
        <div className="clean-card p-5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#64748B]">Cakupan Wilayah</span>
            <div className="w-9 h-9 rounded-full bg-[#2563EB] text-white flex items-center justify-center shrink-0">
              <MapPin className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-[#2563EB] tabular-nums tracking-tight">
            {sampleStats.jumlahKab} <span className="text-xs font-semibold text-[#64748B]">Kab/Kota</span>
          </div>
          <div className="text-[11px] text-[#64748B] font-medium">
            Koridor intra &amp; ekstra DIY
          </div>
        </div>

        {/* KPI 4: Data Lolos Validasi */}
        <div className="clean-card p-5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#64748B]">Data Lolos Validasi</span>
            <div className="w-9 h-9 rounded-full bg-[#0F172A] text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-emerald-600 tabular-nums tracking-tight">
            {fmtPct(sampleStats.pctLolos)}%
          </div>
          <div className="text-[11px] text-[#64748B] font-medium truncate">
            {sampleStats.jumlahDitandai} baris ditandai tidak aktif
          </div>
        </div>

      </div>

      {/* 3. Segmented Pill Sub-Tab Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-full bg-[#E2E8F0]/70 border border-[#E2E8F0]">
          {[
            { id: 'responden', icon: Users, label: '1. Cakupan Responden & Sampel' },
            { id: 'komoditas', icon: FileSpreadsheet, label: `2. Spesifikasi ${komoditasSpecs.length} Komoditas` },
            { id: 'metode', icon: Calculator, label: '3. Formula EWS & Neraca' },
            { id: 'qc', icon: ShieldCheck, label: '4. Quality Control & Audit' },
          ].map(sec => {
            const Icon = sec.icon;
            const active = activeSection === sec.id;
            return (
              <button
                key={sec.id}
                onClick={() => setActiveSection(sec.id)}
                aria-pressed={active}
                className={`flex items-center gap-2 h-8 px-3.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                  active
                    ? 'bg-white text-[#0F172A] shadow-2xs'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#2563EB]' : 'text-[#94A3B8]'}`} />
                <span>{sec.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* SECTION 1: RESPONDEN & STRATEGI SAMPLING */}
      {activeSection === 'responden' && (
        <div className="space-y-4">
          <div className="clean-card p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#F1F5F9]">
              <div>
                <h2 className="text-sm font-bold text-[#101828] uppercase tracking-wider flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#2563EB]" />
                  Distribusi Responden Panel Mingguan DIY (Tahun 2026)
                </h2>
                <p className="text-[11px] text-[#64748B] mt-0.5">
                  Rincian sebaran sampel produsen dan pedagang besar di 5 Kabupaten/Kota DIY
                </p>
              </div>

              {/* Toggle Klaster Table */}
              <div className="inline-flex items-center gap-1 bg-[#E2E8F0]/70 p-1 rounded-full border border-[#E2E8F0]">
                <button
                  onClick={() => setSelectedKlasterTable('pedagang_besar')}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-full transition-all cursor-pointer ${
                    selectedKlasterTable === 'pedagang_besar'
                      ? 'bg-white text-[#0F172A] shadow-2xs'
                      : 'text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  Pedagang Besar ({sampleStats.pb.totals.total} PB)
                </button>
                <button
                  onClick={() => setSelectedKlasterTable('produsen')}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-full transition-all cursor-pointer ${
                    selectedKlasterTable === 'produsen'
                      ? 'bg-white text-[#0F172A] shadow-2xs'
                      : 'text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  Produsen ({sampleStats.prod.totals.total} Usaha)
                </button>
              </div>
            </div>

            {/* Table Display */}
            <div className="overflow-x-auto border border-[#E2E8F0] rounded-xl">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-[#F8FAFC] text-[#334155] font-semibold text-[10.5px] border-b border-[#E2E8F0]">
                    <th className="py-2.5 px-4">Komoditas Strategis</th>
                    <th className="py-2.5 px-3 text-center">Bantul</th>
                    <th className="py-2.5 px-3 text-center">Gunungkidul</th>
                    <th className="py-2.5 px-3 text-center">Yogyakarta</th>
                    <th className="py-2.5 px-3 text-center">Kulon Progo</th>
                    <th className="py-2.5 px-3 text-center">Sleman</th>
                    <th className="py-2.5 px-4 text-center bg-[#F0F9FF] text-[#1D4ED8] font-bold">Total Responden</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9] text-[#334155]">
                  {activeSample.table.map((row, idx) => (
                    <tr key={idx} className="hover:bg-[#F8FAFC] transition-colors">
                      <td className="py-2 px-4 font-semibold text-[#101828]">{row.komoditas}</td>
                      <td className="py-2 px-3 text-center font-mono">{row.bantul}</td>
                      <td className="py-2 px-3 text-center font-mono">{row.gunungkidul}</td>
                      <td className="py-2 px-3 text-center font-mono">{row.yogyakarta}</td>
                      <td className="py-2 px-3 text-center font-mono">{row.kulonprogo}</td>
                      <td className="py-2 px-3 text-center font-mono">{row.sleman}</td>
                      <td className="py-2 px-4 text-center font-mono font-bold bg-[#F8FAFC] text-[#1D4ED8]">{row.total}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-[#0F172A] text-white font-bold text-[11px]">
                    <td className="py-2.5 px-4">TOTAL RESPONDEN UNIK {selectedKlasterTable === 'pedagang_besar' ? 'PB' : 'PRODUSEN'}</td>
                    <td className="py-2.5 px-3 text-center font-mono">{activeSample.totals.bantul}</td>
                    <td className="py-2.5 px-3 text-center font-mono">{activeSample.totals.gunungkidul}</td>
                    <td className="py-2.5 px-3 text-center font-mono">{activeSample.totals.yogyakarta}</td>
                    <td className="py-2.5 px-3 text-center font-mono">{activeSample.totals.kulonprogo}</td>
                    <td className="py-2.5 px-3 text-center font-mono">{activeSample.totals.sleman}</td>
                    <td className="py-2.5 px-4 text-center font-mono bg-[#2563EB] text-white">
                      {activeSample.totals.total}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <div className="p-4 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-xs text-[#334155] space-y-1">
              <div className="font-bold text-[#0F172A] flex items-center gap-1.5">
                <Info className="w-4 h-4 text-[#2563EB]" />
                Ketentuan Operasional Sampel (ToR Bank Indonesia KPw DIY)
              </div>
              <p className="text-[#475569] leading-relaxed">
                • <strong>Produsen</strong>: Minimal 3 data kuantitas per komoditas pada sentra produksi utama dengan target cakupan &ge; 80% volume produksi kabupaten/kota.<br />
                • <strong>Pedagang Besar (PB)</strong>: Minimal 3 data kuantitas per komoditas pada masing-masing kabupaten/kota tempat aktivitas komoditas tersedia.
              </p>
            </div>
          </div>

          {/* Sampling Strategy Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="clean-card p-5 space-y-2.5">
              <div className="flex items-center gap-2.5 text-[#0F172A] font-bold text-xs uppercase tracking-wider">
                <div className="w-8 h-8 rounded-full bg-[#2563EB] flex items-center justify-center text-white">
                  <Scale className="w-4 h-4" />
                </div>
                Certainty Selection (Pelaku Dominan)
              </div>
              <p className="text-xs text-[#475569] leading-relaxed">
                Digunakan untuk pelaku usaha skala besar dan distributor utama yang menguasai mayoritas arus barang. Certainty selection memastikan volume perdagangan utama tercakup penuh (&gt;80% pangsa pasar) sehingga tidak terlewat dalam estimasi agregat.
              </p>
            </div>

            <div className="clean-card p-5 space-y-2.5">
              <div className="flex items-center gap-2.5 text-[#0F172A] font-bold text-xs uppercase tracking-wider">
                <div className="w-8 h-8 rounded-full bg-[#0F172A] flex items-center justify-center text-white">
                  <Layers className="w-4 h-4" />
                </div>
                Stratified &amp; Snowball Sampling
              </div>
              <p className="text-xs text-[#475569] leading-relaxed">
                Digunakan untuk pelaku skala menengah dan kecil guna menangkap variasi saluran pemasaran, jaringan lokal, serta keragaman harga beli/jual di simpul-simpul distribusi sekunder di 5 Kabupaten/Kota.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: SPESIFIKASI 10 KOMODITAS */}
      {activeSection === 'komoditas' && (
        <div className="space-y-4">
          <div className="clean-card p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-[#101828] uppercase tracking-wider">Spesifikasi Operasional 10 Komoditas Strategis</h2>
                <p className="text-[11px] text-[#64748B]">Definisi baku komoditas, pemasok utama, dan satuan pencatatan dalam Kajian TIRTA DIY 2026</p>
              </div>

              {/* Search Bar */}
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Cari komoditas..."
                  value={searchCommodity}
                  onChange={(e) => setSearchCommodity(e.target.value)}
                  className="w-full h-9 pl-9 pr-4 bg-[#F8FAFC] border border-[#E2E8F0] rounded-full text-xs text-[#101828] focus:outline-none focus:border-[#0EA5E9]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              {filteredSpecs.map((item) => (
                <div key={item.id} className="p-4 bg-[#F8FAFC] rounded-2xl border border-[#E2E8F0] space-y-2 hover:border-[#93C5FD] transition-all">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-sm text-[#0F172A]">{item.nama}</span>
                    <span className="text-[10px] font-semibold bg-white border border-[#E2E8F0] text-[#334155] px-2.5 py-0.5 rounded-full">
                      {item.satuan}
                    </span>
                  </div>
                  <p className="text-xs text-[#334155] leading-relaxed">
                    <strong>Spesifikasi:</strong> {item.spesifikasi}
                  </p>
                  <div className="text-[11px] text-[#475569] bg-white p-3 rounded-xl border border-[#E2E8F0] space-y-1">
                    <div><strong className="text-[#0F172A]">Sentra / Asal Utama:</strong> {item.pemasokUtama}</div>
                    <div className="text-[#64748B]"><strong className="text-[#334155]">Karakteristik Arus:</strong> {item.karakteristik}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 3: FORMULA EWS & NERACA TATANIAGA */}
      {activeSection === 'metode' && (
        <div className="space-y-4">
          {/* Neraca Tataniaga Box */}
          <div className="clean-card p-6 space-y-4">
            <h2 className="text-sm font-bold text-[#101828] uppercase tracking-wider flex items-center gap-2">
              <Calculator className="w-4 h-4 text-[#2563EB]" />
              Kerangka Persamaan Neraca Tataniaga (Supply-Utilization Balance)
            </h2>
            <p className="text-[11px] text-[#64748B]">
              Persamaan akuntansi fisik komoditas mingguan yang menghubungkan sumber pasokan dan penggunaan di wilayah DIY
            </p>

            <div className="p-4 bg-[#0F172A] text-white rounded-2xl font-mono text-xs text-center leading-relaxed shadow-xs overflow-x-auto">
              <span className="text-[#FBBF24] font-bold">PRODUKSI</span> + <span className="text-[#38BDF8] font-bold">ARUS MASUK</span> + <span className="text-[#34D399] font-bold">STOK AWAL</span> = <span className="text-[#F472B6] font-bold">PENGGUNAAN LOKAL</span> + <span className="text-[#FB923C] font-bold">ARUS KELUAR</span> + <span className="text-[#A78BFA] font-bold">SUSUT</span> + <span className="text-[#34D399] font-bold">STOK AKHIR</span> + <span className="text-[#F87171] font-bold">RESIDUAL</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-4 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl space-y-1.5">
                <div className="font-bold text-[#0F172A]">Arti &amp; Fungsi Residual Neraca</div>
                <p className="text-[#475569] leading-relaxed">
                  Residual menunjukkan selisih pasokan dan pemanfaatan yang belum terjelaskan (misal: akibat unobserved trade, transaksi terhitung ganda, atau perbedaan konversi). Residual berfungsi sebagai <strong>Quality Gate</strong> akurasi data dashboard.
                </p>
              </div>

              <div className="p-4 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl space-y-1.5">
                <div className="font-bold text-emerald-700">Formula Selisih Neto (Net Flow)</div>
                <p className="text-[#475569] leading-relaxed">
                  <code className="bg-white border border-[#E2E8F0] px-1.5 py-0.5 rounded font-bold text-[#2563EB]">Net Flow_t = Inflow_t - Outflow_t</code><br />
                  Nilai positif menunjukkan wilayah berfungsi sebagai penerima bersih (net absorber), sedangkan nilai negatif menunjukkan penyalur bersih (net distributor).
                </p>
              </div>
            </div>
          </div>

          {/* Formulasi EWS Alert Levels — BASED ON DATASET EWS (Database 2) */}
          <div className="clean-card p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#F1F5F9] pb-3">
              <div>
                <h2 className="text-sm font-bold text-[#101828] uppercase tracking-wider flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-[#F59E0B]" />
                  Dokumentasi Rumus ALPS &amp; Simulasi (Metodologi EWS)
                </h2>
                <p className="text-[11px] text-[#64748B] mt-0.5">
                  Formulasi baku perhitungan indikator ALPS (Approach of Limiting Prices and Supplies), deviasi harga, dan simulasi shock prospektif
                </p>
              </div>
              <span className="bg-[#0F172A] text-white text-[10.5px] font-mono px-3 py-1 rounded-full font-bold self-start sm:self-auto">
                Model ETS 12-Bulan
              </span>
            </div>

            {/* Official ALPS Formula Table (From Kajian Document) */}
            <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-[#F8FAFC] text-[#334155] font-semibold text-[10.5px] border-b border-[#E2E8F0]">
                    <th className="py-2.5 px-4 w-1/5">Variabel</th>
                    <th className="py-2.5 px-4 w-2/5">Formula Konsep</th>
                    <th className="py-2.5 px-3 text-center w-1/6 bg-[#F0F9FF] text-[#1D4ED8] font-bold">Contoh Hasil</th>
                    <th className="py-2.5 px-4 w-1/3">Interpretasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9] bg-white text-[#334155]">
                  <tr className="hover:bg-[#F8FAFC]">
                    <td className="py-2 px-4 font-bold text-[#101828]">Harga Aktual</td>
                    <td className="py-2 px-4">Harga observasi PIHPS</td>
                    <td className="py-2 px-3 text-center font-mono font-semibold bg-[#F8FAFC]">Rp 14.450</td>
                    <td className="py-2 px-4 text-[#64748B]">Tautan langsung ke database sumber.</td>
                  </tr>
                  <tr className="hover:bg-[#F8FAFC]">
                    <td className="py-2 px-4 font-bold text-[#101828]">Harga Expected</td>
                    <td className="py-2 px-4">Forecast exponential smoothing musiman berdasarkan observasi historis sebelum periode t</td>
                    <td className="py-2 px-3 text-center font-mono font-semibold bg-[#F8FAFC]">Rp 14.552</td>
                    <td className="py-2 px-4 text-[#64748B]">Harga normal/expected berbasis ETS dengan musim 12 bulan.</td>
                  </tr>
                  <tr className="hover:bg-[#F8FAFC]">
                    <td className="py-2 px-4 font-bold text-[#101828]">Residual</td>
                    <td className="py-2 px-4 font-mono font-semibold text-[#2563EB]">Actual - Expected</td>
                    <td className="py-2 px-3 text-center font-mono font-semibold text-rose-600 bg-[#F8FAFC]">-Rp 102</td>
                    <td className="py-2 px-4 text-[#64748B]">Deviasi harga aktual dari harga normal.</td>
                  </tr>
                  <tr className="hover:bg-[#F8FAFC]">
                    <td className="py-2 px-4 font-bold text-[#101828]">Residual SD</td>
                    <td className="py-2 px-4 font-mono">STDEV.S residual historis rolling window</td>
                    <td className="py-2 px-3 text-center font-mono font-semibold bg-[#F8FAFC]">Rp 368</td>
                    <td className="py-2 px-4 text-[#64748B]">Skala volatilitas/error normal model.</td>
                  </tr>
                  <tr className="bg-amber-50/70">
                    <td className="py-2.5 px-4 font-extrabold text-amber-800">ALPS</td>
                    <td className="py-2.5 px-4 font-mono font-bold text-amber-800">Residual / Residual SD</td>
                    <td className="py-2.5 px-3 text-center font-mono font-extrabold text-amber-800 bg-amber-100/70">-0,278</td>
                    <td className="py-2.5 px-4 font-semibold text-amber-800">Standardized price deviation.</td>
                  </tr>
                  <tr className="hover:bg-[#F8FAFC]">
                    <td className="py-2 px-4 font-bold text-[#101828]">Status ALPS</td>
                    <td className="py-2 px-4">Threshold enam tingkat</td>
                    <td className="py-2 px-3 text-center bg-[#F8FAFC]">
                      <span className="bg-emerald-600 text-white px-2.5 py-0.5 rounded-full font-bold text-[10.5px]">Normal</span>
                    </td>
                    <td className="py-2 px-4 text-[#64748B]">Sangat Rendah, Rendah, Normal, Waspada, Tinggi, Sangat Tinggi.</td>
                  </tr>
                  <tr className="hover:bg-[#F8FAFC]">
                    <td className="py-2 px-4 font-bold text-[#101828]">Harga Simulasi</td>
                    <td className="py-2 px-4 font-mono">Basis × (1+Shock); berantai hingga horizon terpilih</td>
                    <td className="py-2 px-3 text-center font-mono font-semibold bg-[#F8FAFC]">Rp 25.250</td>
                    <td className="py-2 px-4 text-[#64748B]">Harga prospektif; shock pengguna berlaku pada bulan +1 s.d. +3.</td>
                  </tr>
                  <tr className="hover:bg-[#F8FAFC]">
                    <td className="py-2 px-4 font-bold text-[#101828]">Expected Future</td>
                    <td className="py-2 px-4 font-mono">FORECAST.ETS ke tanggal future hingga 1-12 bulan</td>
                    <td className="py-2 px-3 text-center font-mono font-semibold bg-[#F8FAFC]">Rp 22.537</td>
                    <td className="py-2 px-4 text-[#64748B]">Baseline harga normal ETS untuk horizon yang dipilih.</td>
                  </tr>
                  <tr className="bg-rose-50/70">
                    <td className="py-2.5 px-4 font-extrabold text-rose-700">ALPS Future</td>
                    <td className="py-2.5 px-4 font-mono font-bold text-rose-700">(Harga Simulasi - Expected Future) / Residual SD terakhir</td>
                    <td className="py-2.5 px-3 text-center font-mono font-extrabold text-rose-700 bg-rose-100/70">1,438</td>
                    <td className="py-2.5 px-4 font-semibold text-rose-700">Sinyal risiko prospektif jika shock harga terjadi.</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* ALPS Thresholds */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div className="p-3.5 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-emerald-700">NORMAL</span>
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                </div>
                <p className="text-[11px] text-[#334155] leading-relaxed">
                  Perubahan harga <strong>&le; 10%</strong> pada pelaku terpilih
                </p>
              </div>

              <div className="p-3.5 bg-amber-50/70 border border-amber-200 rounded-xl space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-amber-800">WATCH (Waspada)</span>
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                </div>
                <p className="text-[11px] text-[#334155] leading-relaxed">
                  Perubahan harga <strong>&gt; 10% s.d. 20%</strong>
                </p>
              </div>

              <div className="p-3.5 bg-orange-50/70 border border-orange-200 rounded-xl space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-orange-700">WARNING (Siaga)</span>
                  <span className="w-2.5 h-2.5 rounded-full bg-orange-500" />
                </div>
                <p className="text-[11px] text-[#334155] leading-relaxed">
                  Perubahan harga <strong>&gt; 20% s.d. 50%</strong>
                </p>
              </div>

              <div className="p-3.5 bg-rose-50/70 border border-rose-200 rounded-xl space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-rose-700">CRITICAL (Awas)</span>
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-600" />
                </div>
                <p className="text-[11px] text-[#334155] leading-relaxed">
                  Perubahan harga <strong>&gt; 50%</strong>
                </p>
              </div>
            </div>

            {/* Worst-case aggregation & Dynamic recalculation */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-4 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl space-y-1.5">
                <div className="font-bold text-[#0F172A]">Mode "All" — Worst-Case Aggregation</div>
                <p className="text-[#475569] leading-relaxed">
                  Pada mode default (Semua Pelaku), status ALPS <strong>dibaca langsung</strong> dari kolom ALPS di Dataset EWS. Jika tidak tersedia, sistem mengambil <strong>nilai tertinggi (terburuk)</strong> dari Heatmap_PB, Heatmap_PE, dan Heatmap_PROD untuk memastikan risiko tidak terlewat.
                </p>
              </div>

              <div className="p-4 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl space-y-1.5">
                <div className="font-bold text-emerald-700">Rekalkulasi Dinamis per Pelaku</div>
                <p className="text-[#475569] leading-relaxed">
                  Jika pengguna memilih tipe pelaku tertentu (PB / PE / PROD), status ALPS <strong>dihitung ulang otomatis</strong> hanya berdasarkan nilai heatmap pelaku yang dipilih.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 4: QUALITY CONTROL & AUDIT TRAIL */}
      {activeSection === 'qc' && (
        <div className="space-y-4">
          <div className="clean-card p-6 space-y-4">
            <h2 className="text-sm font-bold text-[#101828] uppercase tracking-wider flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              Protokol Pengendalian Mutu Data (10 Rules of Quality Control)
            </h2>
            <p className="text-[11px] text-[#64748B]">
              Standar operasional pengolahan data untuk menjamin integritas, konsistensi, dan keandalan indikator dashboard
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              {[
                { title: '1. Kelengkapan Variabel', desc: 'Seluruh variabel transaksi wajib terisi penuh atau menggunakan kode missing yang sah.' },
                { title: '2. Validasi Rentang (Range Check)', desc: 'Volume dan harga tidak boleh bernilai negatif; lonjakan ekstrem >50% ditandai otomatis.' },
                { title: '3. Balance Stok Aritmetika', desc: 'Stok Awal + Perolehan - Penjualan - Susut harus mendekati Stok Akhir secara matematis.' },
                { title: '4. Batas Kapasitas Wajar', desc: 'Volume penjualan mingguan tidak boleh melebihi kapasitas gudang/usaha tanpa catatan khusus.' },
                { title: '5. Dokumentasi Konversi Satuan', desc: 'Satuan asli lokal dicatat bersama faktor konversi baku (misal minyak goreng liter-ke-kg).' },
                { title: '6. Master Kode Wilayah', desc: 'Nama kabupaten/kota dan provinsi mengikuti kode referensi BPS/BI secara terstandar.' },
                { title: '7. Anti-Duplikasi Record', desc: 'Sistem menolak duplikasi ID Responden - Komoditas - Minggu.' },
                { title: '8. Back-Check Supervisor', desc: 'Minimal 10% responden dikonfirmasi ulang via telepon/kunjungan oleh supervisor.' },
                { title: '9. Witnessing Acak Lapangan', desc: 'Pengamatan langsung proses wawancara secara acak minimal 1x dalam setahun per kab/kota.' },
                { title: '10. Audit Trail Koreksi Data', desc: 'Setiap perbaikan data memiliki rekam jejak (tanggal, alasan, dan penanggung jawab).' },
              ].map((rule, idx) => (
                <div key={idx} className="p-3.5 bg-[#F8FAFC] rounded-xl border border-[#E2E8F0] flex items-start gap-3">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-xs text-[#101828]">{rule.title}</div>
                    <div className="text-[11px] text-[#64748B] leading-relaxed mt-0.5">{rule.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 5. Footer Information / Citation Box */}
      <div className="clean-card p-5 text-xs text-[#334155] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="font-bold text-xs uppercase tracking-wider text-[#0F172A]">Sumber &amp; Referensi Resmi Kajian</div>
          <div className="text-[#64748B] text-[11.5px]">
            Dokumen Laporan Akhir Kajian Arus Perdagangan 10 Komoditas Strategis D.I. Yogyakarta Tahun 2026 — Kerjasama <strong className="text-[#0F172A]">KPw Bank Indonesia DIY</strong> &amp; <strong className="text-[#0F172A]">PSEKUIN UPN "Veteran" Yogyakarta</strong>.
          </div>
        </div>
        <div className="shrink-0 bg-[#F8FAFC] px-3 py-1.5 rounded-full border border-[#E2E8F0] text-[11px] font-mono font-semibold text-[#475569]">
          Metadata v1.0 · 2026
        </div>
      </div>

    </div>
  );
}

export default Tab8Metadata;
