import React, { useMemo, useState } from 'react';
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  LabelList,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useIsMobile } from '../hooks/useIsMobile';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  MapPin,
  Plus,
  Search,
  TrendingUp,
} from 'lucide-react';
import { ActiveTab } from '../types/campaign';
import { DusunAggregate } from '../utils/campaignStats';
import { formatNumberID } from '../utils/notifications';
import { useTheme } from '../contexts/ThemeContext';

interface PetaSuaraChartProps {
  byDusun: DusunAggregate[];
  onNavigate?: (tab: ActiveTab) => void;
  onQuickAddVoter?: () => void;
}

type SupportTier = 'butuh_dukungan' | 'perlu_penguatan' | 'tercapai' | 'belum_diatur';
type TierFilter = 'semua' | 'butuh_dukungan' | 'perlu_penguatan' | 'tercapai';
type SortOption = 'defisit' | 'persen_terendah' | 'wilayah';
type ChartLayout = 'vertical' | 'horizontal';

interface EnrichedDusunRow extends DusunAggregate {
  shortName: string;
  defisit: number;
  surplus: number;
  potensiKonversi: number;
  tier: SupportTier;
  tierLabel: string;
  barColor: string;
}

const TIER_META: Record<
  SupportTier,
  { label: string; color: string; textClass: string; bgClass: string; borderClass: string }
> = {
  butuh_dukungan: {
    label: 'Butuh Dukungan Ekstra',
    color: '#E11D48',
    textClass: 'text-rose-700 dark:text-rose-300',
    bgClass: 'bg-rose-50 dark:bg-rose-950/65',
    borderClass: 'border-rose-200 dark:border-rose-700/60',
  },
  perlu_penguatan: {
    label: 'Perlu Penguatan',
    color: '#0284C7',
    textClass: 'text-sky-700 dark:text-sky-300',
    bgClass: 'bg-sky-50 dark:bg-[#102E60]',
    borderClass: 'border-sky-200 dark:border-[#224E94]',
  },
  tercapai: {
    label: 'Target Tercapai',
    color: '#059669',
    textClass: 'text-emerald-700 dark:text-sky-300',
    bgClass: 'bg-emerald-50 dark:bg-blue-950/75',
    borderClass: 'border-emerald-200 dark:border-blue-700/60',
  },
  belum_diatur: {
    label: 'Target Belum Diatur',
    color: '#94A3B8',
    textClass: 'text-slate-600 dark:text-sky-300/80',
    bgClass: 'bg-slate-50 dark:bg-[#0E2854]',
    borderClass: 'border-slate-200 dark:border-[#1B3E78]',
  },
};

function classifyDusun(d: DusunAggregate): SupportTier {
  if (d.targetSuara <= 0) return 'belum_diatur';
  if (d.persenCapaianTarget >= 100) return 'tercapai';
  if (d.persenCapaianTarget >= 65) return 'perlu_penguatan';
  return 'butuh_dukungan';
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload?: EnrichedDusunRow }>;
}

const PetaSuaraTooltip: React.FC<CustomTooltipProps> = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  const meta = TIER_META[row.tier];

  return (
    <div className="rounded-xl bg-white dark:bg-[#081A3A] border border-sky-100 dark:border-[#224E94] shadow-xl p-3.5 text-xs min-w-[230px]">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-display font-bold text-[#0B3D70] dark:text-[#EFF6FF] text-sm">Dusun {row.dusun}</p>
          <p className="text-[11px] text-slate-500 dark:text-sky-300/80 mt-0.5">
            {row.tps} · DPT {formatNumberID(row.dpt)} pemilih
          </p>
        </div>
        <span className={`font-semibold text-[11px] ${meta.textClass}`}>{meta.label}</span>
      </div>

      <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-[#1B3E78] space-y-1 font-mono tabular-nums">
        <div className="flex justify-between gap-4">
          <span className="font-sans text-slate-600 dark:text-sky-200/85">Target Suara</span>
          <strong className="text-[#0B3D70] dark:text-[#EFF6FF]">{formatNumberID(row.targetSuara)}</strong>
        </div>
        <div className="flex justify-between gap-4">
          <span className="font-sans text-emerald-700 dark:text-sky-300 font-medium">Suara Tercapai (Pasti)</span>
          <strong className="text-emerald-700 dark:text-sky-300">{formatNumberID(row.pasti)}</strong>
        </div>
        <div className="flex justify-between gap-4">
          <span className="font-sans text-slate-600 dark:text-sky-200/85">Capaian Target</span>
          <strong className={meta.textClass}>{row.persenCapaianTarget}%</strong>
        </div>
        {row.defisit > 0 ? (
          <div className="flex justify-between gap-4">
            <span className="font-sans text-rose-700 dark:text-rose-300 font-medium">Kekurangan Target</span>
            <strong className="text-rose-700 dark:text-rose-300">-{formatNumberID(row.defisit)} suara</strong>
          </div>
        ) : (
          row.targetSuara > 0 && (
            <div className="flex justify-between gap-4">
              <span className="font-sans text-emerald-700 dark:text-sky-300 font-medium">Surplus Target</span>
              <strong className="text-emerald-700 dark:text-sky-300">+{formatNumberID(row.surplus)} suara</strong>
            </div>
          )
        )}
        <div className="pt-1 border-t border-slate-100 dark:border-[#1B3E78] flex justify-between gap-4">
          <span className="font-sans text-sky-700 dark:text-sky-300">Ragu-ragu</span>
          <strong className="text-sky-700 dark:text-sky-300">{formatNumberID(row.ragu)}</strong>
        </div>
        <div className="flex justify-between gap-4">
          <span className="font-sans text-amber-700 dark:text-amber-300">Belum Menentukan</span>
          <strong className="text-amber-700 dark:text-amber-300">{formatNumberID(row.belumMenentukan)}</strong>
        </div>
        <div className="flex justify-between gap-4">
          <span className="font-sans text-slate-500 dark:text-sky-300/75">Belum Terdata</span>
          <strong className="text-slate-700 dark:text-sky-100">{formatNumberID(row.belum)}</strong>
        </div>
      </div>
    </div>
  );
};

export const PetaSuaraChart: React.FC<PetaSuaraChartProps> = ({
  byDusun,
  onNavigate,
  onQuickAddVoter,
}) => {
  const isMobile = useIsMobile();
  const { isDark } = useTheme();
  const [tierFilter, setTierFilter] = useState<TierFilter>('semua');
  const [sortBy, setSortBy] = useState<SortOption>('defisit');
  const [chartLayout, setChartLayout] = useState<ChartLayout>(() =>
    typeof window !== 'undefined' && window.innerWidth < 640 ? 'horizontal' : 'vertical'
  );
  const [searchQuery, setSearchQuery] = useState('');

  const chartColors = {
    grid: isDark ? '#184082' : '#E2E8F0',
    axisLine: isDark ? '#224E94' : '#CBD5E1',
    tickPrimary: isDark ? '#DBEAFE' : '#334155',
    tickSecondary: isDark ? '#7DD3FC' : '#64748B',
    targetBar: isDark ? '#224E94' : '#CBD5E1',
    lineStroke: isDark ? '#93C5FD' : '#0B3D70',
    lineDotStroke: isDark ? '#081A3A' : '#FFFFFF',
    labelFill: isDark ? '#DBEAFE' : '#0B3D70',
    perluPenguatan: isDark ? '#38BDF8' : '#0284C7',
    tercapai: isDark ? '#3B82F6' : '#059669',
    butuhDukungan: isDark ? '#F43F5E' : '#E11D48',
  };

  const enrichedAll = useMemo<EnrichedDusunRow[]>(() => {
    return byDusun.map((d) => {
      const tier = classifyDusun(d);
      const defisit = Math.max(0, d.targetSuara - d.pasti);
      const surplus = Math.max(0, d.pasti - d.targetSuara);
      const shortName = d.dusun.length > 12 ? `${d.dusun.slice(0, 11)}…` : d.dusun;
      const resolvedBarColor =
        tier === 'butuh_dukungan'
          ? chartColors.butuhDukungan
          : tier === 'perlu_penguatan'
          ? chartColors.perluPenguatan
          : tier === 'tercapai'
          ? chartColors.tercapai
          : TIER_META[tier].color;
      return {
        ...d,
        shortName,
        defisit,
        surplus,
        potensiKonversi: d.ragu + d.belumMenentukan,
        tier,
        tierLabel: TIER_META[tier].label,
        barColor: resolvedBarColor,
      };
    });
  }, [byDusun, isDark]);

  const counts = useMemo(() => {
    let butuhDukungan = 0;
    let perluPenguatan = 0;
    let tercapai = 0;
    let totalTarget = 0;
    let totalPasti = 0;
    let totalDefisit = 0;

    for (const row of enrichedAll) {
      totalTarget += row.targetSuara;
      totalPasti += row.pasti;
      totalDefisit += row.defisit;
      if (row.tier === 'butuh_dukungan') butuhDukungan += 1;
      else if (row.tier === 'perlu_penguatan') perluPenguatan += 1;
      else if (row.tier === 'tercapai') tercapai += 1;
    }

    return {
      total: enrichedAll.length,
      butuhDukungan,
      perluPenguatan,
      tercapai,
      totalTarget,
      totalPasti,
      totalDefisit,
      overallPercent: totalTarget > 0 ? Math.round((totalPasti / totalTarget) * 100) : 0,
    };
  }, [enrichedAll]);

  const filteredAndSorted = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const list = enrichedAll.filter((row) => {
      if (tierFilter !== 'semua' && row.tier !== tierFilter) return false;
      if (q && !row.dusun.toLowerCase().includes(q) && !row.tps.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sortBy === 'defisit') {
      sorted.sort((a, b) => {
        if (b.defisit !== a.defisit) return b.defisit - a.defisit;
        return a.persenCapaianTarget - b.persenCapaianTarget;
      });
    } else if (sortBy === 'persen_terendah') {
      sorted.sort((a, b) => {
        if (a.persenCapaianTarget !== b.persenCapaianTarget) {
          return a.persenCapaianTarget - b.persenCapaianTarget;
        }
        return b.defisit - a.defisit;
      });
    }
    return sorted;
  }, [enrichedAll, tierFilter, searchQuery, sortBy]);

  const priorityDusuns = useMemo(() => {
    return [...enrichedAll]
      .filter((d) => d.defisit > 0 || d.tier === 'butuh_dukungan' || d.tier === 'perlu_penguatan')
      .sort((a, b) => {
        if (b.defisit !== a.defisit) return b.defisit - a.defisit;
        return a.persenCapaianTarget - b.persenCapaianTarget;
      })
      .slice(0, 6);
  }, [enrichedAll]);

  const hasConfiguredTargets = counts.totalTarget > 0;
  const horizontalChartHeight = Math.max(
    280,
    filteredAndSorted.length * (isMobile ? 42 : 38) + 32
  );

  return (
    <section
      aria-label="Peta Suara Dusun: Target vs Suara Tercapai"
      className="rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs p-5 sm:p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <MapPin className="w-5 h-5 text-emerald-600 dark:text-sky-400 shrink-0" />
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
              Peta Suara
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-sky-200/85 mt-1">
            Perbandingan <strong className="text-[#0B3D70] dark:text-[#EFF6FF]">Target Suara</strong> vs{' '}
            <strong className="text-emerald-700 dark:text-sky-300">Suara Tercapai (Pasti)</strong> di setiap Dusun untuk mengidentifikasi wilayah yang membutuhkan dukungan ekstra.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex p-1 rounded-xl bg-[#F5F9FC] dark:bg-[#0E2854] border border-sky-100 dark:border-[#1B3E78]">
            <button
              type="button"
              onClick={() => setChartLayout('vertical')}
              className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                chartLayout === 'vertical'
                  ? 'bg-[#0B3D70] dark:bg-blue-600 text-white'
                  : 'text-slate-700 dark:text-sky-200 hover:text-[#0B3D70] dark:hover:text-white'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              Vertikal
            </button>
            <button
              type="button"
              onClick={() => setChartLayout('horizontal')}
              className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                chartLayout === 'horizontal'
                  ? 'bg-[#0B3D70] dark:bg-blue-600 text-white'
                  : 'text-slate-700 dark:text-sky-200 hover:text-[#0B3D70] dark:hover:text-white'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5" />
              Horizontal
            </button>
          </div>
        </div>
      </div>

      {/* Summary KPI Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        <div className="rounded-xl bg-[#F5F9FC] dark:bg-[#0E2854] border border-sky-100 dark:border-[#1B3E78] p-3 sm:px-3.5 sm:py-3 min-w-0">
          <p className="text-[11px] sm:text-xs font-medium text-slate-600 dark:text-sky-200/85 leading-snug">
            Capaian Target Dusun
          </p>
          <p className="font-mono text-lg sm:text-xl font-bold text-[#0B3D70] dark:text-[#EFF6FF] mt-1 tabular-nums">
            {counts.overallPercent}%
          </p>
          <p className="text-[11px] sm:text-xs text-slate-500 dark:text-sky-300/80 mt-0.5 tabular-nums leading-snug">
            {formatNumberID(counts.totalPasti)} / {formatNumberID(counts.totalTarget)} suara
          </p>
        </div>

        <div className="rounded-xl bg-rose-50/70 dark:bg-rose-950/60 border border-rose-200/80 dark:border-rose-700/60 p-3 sm:px-3.5 sm:py-3 min-w-0">
          <p className="text-[11px] sm:text-xs font-medium text-rose-800 dark:text-rose-200 leading-snug">
            Butuh Dukungan Ekstra
          </p>
          <p className="font-mono text-lg sm:text-xl font-bold text-rose-700 dark:text-rose-300 mt-1 tabular-nums">
            {counts.butuhDukungan}{' '}
            <span className="text-xs sm:text-sm font-sans font-semibold">Dusun</span>
          </p>
          <p className="text-[11px] sm:text-xs text-rose-700/80 dark:text-rose-200/80 mt-0.5 tabular-nums leading-snug">
            Capaian &lt; 65% target
          </p>
        </div>

        <div className="rounded-xl bg-sky-50/70 dark:bg-[#102E60] border border-sky-200/80 dark:border-blue-700/50 p-3 sm:px-3.5 sm:py-3 min-w-0">
          <p className="text-[11px] sm:text-xs font-medium text-sky-900 dark:text-sky-200 leading-snug">
            Perlu Penguatan
          </p>
          <p className="font-mono text-lg sm:text-xl font-bold text-sky-700 dark:text-sky-300 mt-1 tabular-nums">
            {counts.perluPenguatan}{' '}
            <span className="text-xs sm:text-sm font-sans font-semibold">Dusun</span>
          </p>
          <p className="text-[11px] sm:text-xs text-sky-800/80 dark:text-sky-200/80 mt-0.5 tabular-nums leading-snug">
            Capaian 65% – 99%
          </p>
        </div>

        <div className="rounded-xl bg-emerald-50/70 dark:bg-blue-950/75 border border-emerald-200/80 dark:border-blue-700/60 p-3 sm:px-3.5 sm:py-3 min-w-0">
          <p className="text-[11px] sm:text-xs font-medium text-emerald-900 dark:text-sky-200 leading-snug">
            Target Tercapai
          </p>
          <p className="font-mono text-lg sm:text-xl font-bold text-emerald-700 dark:text-sky-300 mt-1 tabular-nums">
            {counts.tercapai}{' '}
            <span className="text-xs sm:text-sm font-sans font-semibold">Dusun</span>
          </p>
          <p className="text-[11px] sm:text-xs text-emerald-800/80 dark:text-sky-200/80 mt-0.5 tabular-nums leading-snug">
            ≥ 100% · Kurang {formatNumberID(counts.totalDefisit)}
          </p>
        </div>
      </div>

      {!hasConfiguredTargets ? (
        <div className="rounded-xl border border-dashed border-sky-200 dark:border-[#224E94] bg-[#F5F9FC] dark:bg-[#0E2854] p-6 text-center space-y-3">
          <AlertTriangle className="w-8 h-8 text-amber-500 dark:text-amber-400 mx-auto" />
          <div className="space-y-1 max-w-lg mx-auto">
            <h3 className="font-display text-base font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
              Target Suara Keseluruhan Belum Diisi
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-sky-200/85">
              Isi target suara keseluruhan berdasarkan total DPT terlebih dahulu agar grafik Peta Suara dapat menampilkan progres dan wilayah prioritas.
            </p>
          </div>
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('target')}
              className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-[#0B4A82] to-[#059669] dark:from-[#1D4ED8] dark:to-[#0284C7] text-white text-xs font-bold hover:from-[#093461] hover:to-[#047857] transition-colors"
            >
              Atur Target Suara Keseluruhan
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Filter & Search Toolbar */}
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'semua', label: `Semua (${counts.total})` },
                  { id: 'butuh_dukungan', label: `Butuh Dukungan Ekstra (${counts.butuhDukungan})` },
                  { id: 'perlu_penguatan', label: `Perlu Penguatan (${counts.perluPenguatan})` },
                  { id: 'tercapai', label: `Target Tercapai (${counts.tercapai})` },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTierFilter(item.id)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                    tierFilter === item.id
                      ? 'bg-[#0B3D70] dark:bg-blue-600 text-white border-[#0B3D70] dark:border-sky-500'
                      : 'bg-white dark:bg-[#0E2854] text-slate-700 dark:text-sky-200 border-sky-100 dark:border-[#224E94] hover:border-[#0B4A82] dark:hover:border-sky-500/60 hover:text-[#0B3D70] dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <div className="relative flex-1 sm:w-56">
                <Search className="w-4 h-4 text-slate-400 dark:text-sky-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama Dusun atau TPS..."
                  aria-label="Cari nama Dusun atau TPS"
                  className="w-full min-h-[38px] rounded-lg border border-sky-200 dark:border-[#224E94] pl-9 pr-3 text-xs text-slate-900 dark:text-[#EFF6FF] bg-white dark:bg-[#0E2854] dark:placeholder:text-sky-400/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A82] dark:focus-visible:ring-sky-400"
                />
              </div>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label="Urutkan Dusun"
                className="min-h-[38px] rounded-lg border border-sky-200 dark:border-[#224E94] px-3 text-xs font-medium text-slate-800 dark:text-[#EFF6FF] bg-white dark:bg-[#0E2854] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A82] dark:focus-visible:ring-sky-400"
              >
                <option value="defisit">Urut: Kekurangan Terbesar</option>
                <option value="persen_terendah">Urut: Capaian Terendah (%)</option>
                <option value="wilayah">Urut: Daftar Wilayah</option>
              </select>
            </div>
          </div>

          {/* Chart + Priority Support Split */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Recharts Visualization */}
            <div className="lg:col-span-8 rounded-xl border border-sky-100 dark:border-[#1B3E78] bg-[#FBFDFF] dark:bg-[#061530] p-3 sm:p-4">
              {filteredAndSorted.length === 0 ? (
                <div className="h-[320px] flex flex-col items-center justify-center text-center px-4 space-y-2.5">
                  <p className="text-sm font-semibold text-slate-800 dark:text-sky-100">
                    Tidak ada Dusun yang cocok dengan filter saat ini.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setTierFilter('semua');
                      setSearchQuery('');
                    }}
                    className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#0B3D70] dark:bg-blue-600 text-white text-xs font-semibold hover:bg-[#093461] dark:hover:bg-blue-500 transition-colors"
                  >
                    Tampilkan Semua Dusun
                  </button>
                </div>
              ) : (
                <>
                  {/* Clean HTML Legend above chart so it never collides with axis labels */}
                  <div className="mb-3 pb-2.5 border-b border-sky-100 dark:border-[#1B3E78] flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs text-slate-700 dark:text-sky-100">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <span className="w-2.5 h-2.5 rounded-xs bg-[#CBD5E1] dark:bg-[#224E94] shrink-0" />
                        Target Suara
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <span className="w-2.5 h-2.5 rounded-xs bg-[#059669] dark:bg-[#3B82F6] shrink-0" />
                        Suara Tercapai (Pasti)
                      </span>
                      {chartLayout === 'vertical' && (
                        <span className="inline-flex items-center gap-1.5 font-medium text-[#0B3D70] dark:text-sky-300">
                          <span className="w-3.5 h-0.5 bg-[#0B3D70] dark:bg-[#93C5FD] inline-block shrink-0" />
                          Garis Potensi Ragu &amp; Belum Memilih
                        </span>
                      )}
                    </div>
                    {chartLayout === 'vertical' && filteredAndSorted.length > 6 && (
                      <span className="text-[11px] font-medium text-sky-700 dark:text-sky-300 sm:hidden">
                        Geser grafik ke samping →
                      </span>
                    )}
                  </div>

                  {chartLayout === 'vertical' ? (
                    <div className="overflow-x-auto pb-2">
                      <div
                        className="h-[340px] sm:h-[370px]"
                        style={{
                          minWidth:
                            filteredAndSorted.length > 6
                              ? `${Math.max(540, filteredAndSorted.length * (isMobile ? 54 : 48))}px`
                              : '100%',
                        }}
                      >
                        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                          <ComposedChart
                            data={filteredAndSorted}
                            margin={{ top: 12, right: 16, left: 0, bottom: 16 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} vertical={false} />
                            <XAxis
                              dataKey="shortName"
                              interval={0}
                              angle={filteredAndSorted.length > 6 ? -35 : 0}
                              textAnchor={filteredAndSorted.length > 6 ? 'end' : 'middle'}
                              height={filteredAndSorted.length > 6 ? 72 : 34}
                              dy={filteredAndSorted.length > 6 ? 4 : 0}
                              tick={{ fill: chartColors.tickPrimary, fontSize: 11, fontWeight: 600 }}
                              axisLine={{ stroke: chartColors.axisLine }}
                              tickLine={false}
                            />
                            <YAxis
                              width={isMobile ? 38 : 44}
                              tick={{ fill: chartColors.tickSecondary, fontSize: 11 }}
                              axisLine={false}
                              tickLine={false}
                            />
                            <Tooltip content={<PetaSuaraTooltip />} />
                            <Bar
                              dataKey="targetSuara"
                              name="Target Suara"
                              fill={chartColors.targetBar}
                              radius={[4, 4, 0, 0]}
                              maxBarSize={20}
                            />
                            <Bar
                              dataKey="pasti"
                              name="Suara Tercapai (Pasti)"
                              fill={chartColors.tercapai}
                              radius={[4, 4, 0, 0]}
                              maxBarSize={20}
                            >
                              {filteredAndSorted.map((entry) => (
                                <Cell key={`cell-${entry.dusun}`} fill={entry.barColor} />
                              ))}
                            </Bar>
                            <Line
                              type="monotone"
                              dataKey="potensiKonversi"
                              name="Potensi Ragu & Belum Memilih"
                              stroke={chartColors.lineStroke}
                              strokeWidth={2.5}
                              dot={{ r: 3.5, fill: chartColors.lineStroke, stroke: chartColors.lineDotStroke, strokeWidth: 1.5 }}
                              activeDot={{ r: 5 }}
                            />
                          </ComposedChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  ) : (
                    <div className="max-h-[460px] overflow-y-auto pr-1">
                      <div style={{ height: `${horizontalChartHeight}px` }} className="w-full">
                        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                          <ComposedChart
                            layout="vertical"
                            data={filteredAndSorted}
                            margin={{ top: 6, right: isMobile ? 42 : 48, left: 0, bottom: 6 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} horizontal={false} />
                            <XAxis
                              type="number"
                              tick={{ fill: chartColors.tickSecondary, fontSize: 11 }}
                              axisLine={{ stroke: chartColors.axisLine }}
                              tickLine={false}
                            />
                            <YAxis
                              type="category"
                              dataKey={isMobile ? 'shortName' : 'dusun'}
                              width={isMobile ? 96 : 124}
                              interval={0}
                              tick={{ fill: chartColors.tickPrimary, fontSize: 11, fontWeight: 600 }}
                              axisLine={false}
                              tickLine={false}
                            />
                            <Tooltip content={<PetaSuaraTooltip />} />
                            <Bar
                              dataKey="targetSuara"
                              name="Target Suara"
                              fill={chartColors.targetBar}
                              radius={[0, 4, 4, 0]}
                              barSize={11}
                            />
                            <Bar
                              dataKey="pasti"
                              name="Suara Tercapai (Pasti)"
                              fill={chartColors.tercapai}
                              radius={[0, 4, 4, 0]}
                              barSize={12}
                            >
                              {filteredAndSorted.map((entry) => (
                                <Cell key={`hcell-${entry.dusun}`} fill={entry.barColor} />
                              ))}
                              <LabelList
                                dataKey="persenCapaianTarget"
                                position="right"
                                formatter={(val) => `${val ?? 0}%`}
                                style={{
                                  fill: chartColors.labelFill,
                                  fontSize: 11,
                                  fontWeight: 700,
                                  fontFamily: 'JetBrains Mono, monospace',
                                }}
                              />
                            </Bar>
                          </ComposedChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* Color Legend for Status Tiers */}
              <div className="mt-3 pt-3 border-t border-sky-100 dark:border-[#1B3E78] flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600 dark:text-sky-200/85">
                <span className="font-semibold text-[#0B3D70] dark:text-[#EFF6FF]">Warna Batang Capaian:</span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#E11D48] dark:bg-[#F43F5E]" />
                  Butuh Dukungan Ekstra (&lt;65%)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#0284C7] dark:bg-[#38BDF8]" />
                  Perlu Penguatan (65%–99%)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#059669] dark:bg-[#3B82F6]" />
                  Target Tercapai (≥100%)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#CBD5E1] dark:bg-[#224E94]" />
                  Target Suara
                </span>
              </div>
            </div>

            {/* Priority Support Panel */}
            <aside className="lg:col-span-4 rounded-xl border border-sky-100 dark:border-[#1B3E78] bg-[#F5F9FC] dark:bg-[#0E2854] p-4 space-y-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-display text-sm font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
                    Prioritas Dukungan Ekstra
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-sky-200/85 mt-0.5">
                    Dusun dengan selisih suara terbesar terhadap target
                  </p>
                </div>
                {priorityDusuns.length > 0 ? (
                  <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-sky-400 shrink-0 mt-0.5" />
                )}
              </div>

              {priorityDusuns.length === 0 ? (
                <div className="rounded-xl bg-white dark:bg-[#091C3D] border border-emerald-200 dark:border-blue-700/60 p-4 text-xs text-emerald-800 dark:text-sky-200 space-y-1">
                  <p className="font-bold">Seluruh Dusun Mencapai Target</p>
                  <p className="text-emerald-700 dark:text-sky-300/90">
                    Pertahankan suara terkunci dan kawal pemilih hingga hari pemungutan suara.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {priorityDusuns.map((d) => {
                    const meta = TIER_META[d.tier];
                    const progressWidth = Math.min(100, d.persenCapaianTarget);
                    return (
                      <div
                        key={d.dusun}
                        className="rounded-xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] p-3 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-display text-xs font-bold text-[#0B3D70] dark:text-[#EFF6FF] truncate">
                              Dusun {d.dusun}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-sky-300/80">
                              {d.tps} · {meta.label}
                            </p>
                          </div>
                          <span
                            className={`font-mono text-xs font-bold tabular-nums shrink-0 ${meta.textClass}`}
                          >
                            {d.persenCapaianTarget}%
                          </span>
                        </div>

                        <div className="h-1.5 rounded-full bg-slate-100 dark:bg-[#0E2854] overflow-hidden">
                          <div
                            style={{ width: `${progressWidth}%`, backgroundColor: d.barColor }}
                            className="h-full rounded-full transition-all duration-300"
                          />
                        </div>

                        <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-700 dark:text-sky-200">
                          <span>
                            {formatNumberID(d.pasti)} / {formatNumberID(d.targetSuara)} suara
                          </span>
                          <span className="font-sans font-semibold text-rose-700 dark:text-rose-300">
                            Kurang {formatNumberID(d.defisit)}
                          </span>
                        </div>

                        {d.potensiKonversi > 0 && (
                          <p className="text-[11px] text-slate-600 dark:text-sky-200/85">
                            Potensi garapan: <strong className="text-[#0B3D70] dark:text-[#EFF6FF]">{formatNumberID(d.ragu)}</strong> ragu-ragu ·{' '}
                            <strong className="text-amber-700 dark:text-amber-300">{formatNumberID(d.belumMenentukan)}</strong> belum memilih
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="pt-1 flex flex-wrap gap-2">
                {onQuickAddVoter && (
                  <button
                    type="button"
                    onClick={onQuickAddVoter}
                    className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 dark:bg-blue-600 text-white text-xs font-bold hover:bg-emerald-500 dark:hover:bg-blue-500 transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Tambah Pemilih
                  </button>
                )}
                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate('pemilih')}
                    className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-[#13356E] border border-sky-200 dark:border-[#285DAD] text-[#0B3D70] dark:text-sky-100 text-xs font-bold hover:bg-sky-50 dark:hover:bg-[#184185] transition-colors whitespace-nowrap"
                  >
                    Pemetaan Suara
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </aside>
          </div>
        </>
      )}
    </section>
  );
};
