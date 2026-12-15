import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, Award, BarChart3, Search, TrendingUp } from 'lucide-react';
import { useIsMobile } from '../hooks/useIsMobile';
import { ActiveTab } from '../types/campaign';
import { DusunAggregate } from '../utils/campaignStats';
import { formatNumberID } from '../utils/notifications';
import { useTheme } from '../contexts/ThemeContext';

interface AnalisisPeluangCardProps {
  byDusun: DusunAggregate[];
  onNavigate?: (tab: ActiveTab) => void;
}

type PeluangSort = 'tertinggi' | 'terendah' | 'wilayah';
type PeluangTier = 'unggul' | 'kompetitif' | 'perlu_dukungan';

interface PeluangDusunRow {
  dusun: string;
  shortName: string;
  tps: string;
  dpt: number;
  pasti: number;
  estimasiPersen: number;
  ambangMayoritas: number;
  selisihMayoritas: number;
  tier: PeluangTier;
  tierLabel: string;
  barColor: string;
}

const TIER_CONFIG: Record<
  PeluangTier,
  { label: string; color: string; textClass: string }
> = {
  unggul: {
    label: 'Unggul (>50% DPT)',
    color: '#059669',
    textClass: 'text-emerald-700 dark:text-sky-300',
  },
  kompetitif: {
    label: 'Kompetitif (30%–50%)',
    color: '#0284C7',
    textClass: 'text-sky-700 dark:text-sky-300',
  },
  perlu_dukungan: {
    label: 'Perlu Penggalangan (<30%)',
    color: '#F59E0B',
    textClass: 'text-amber-700 dark:text-amber-300',
  },
};

function classifyPeluang(persen: number): PeluangTier {
  if (persen > 50) return 'unggul';
  if (persen >= 30) return 'kompetitif';
  return 'perlu_dukungan';
}

interface TooltipProps {
  active?: boolean;
  payload?: Array<{ payload?: PeluangDusunRow }>;
}

const AnalisisPeluangTooltip: React.FC<TooltipProps> = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  const meta = TIER_CONFIG[row.tier];

  return (
    <div className="rounded-xl bg-white dark:bg-[#081A3A] border border-sky-100 dark:border-[#224E94] shadow-xl p-3.5 text-xs min-w-[235px]">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-display font-bold text-[#0B3D70] dark:text-[#EFF6FF] text-sm">Dusun {row.dusun}</p>
          <p className="text-[11px] text-slate-500 dark:text-sky-300/80 mt-0.5">{row.tps}</p>
        </div>
        <span className={`font-semibold text-[11px] ${meta.textClass}`}>{meta.label}</span>
      </div>

      <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-[#1B3E78] space-y-1 font-mono tabular-nums">
        <div className="flex justify-between gap-4">
          <span className="font-sans text-slate-600 dark:text-sky-200/85">Estimasi Kemenangan</span>
          <strong className={meta.textClass}>{row.estimasiPersen.toFixed(1)}%</strong>
        </div>
        <div className="flex justify-between gap-4">
          <span className="font-sans text-emerald-700 dark:text-sky-300 font-medium">Pemilih Pasti</span>
          <strong className="text-emerald-700 dark:text-sky-300">{formatNumberID(row.pasti)}</strong>
        </div>
        <div className="flex justify-between gap-4">
          <span className="font-sans text-slate-600 dark:text-sky-200/85">Total DPT Dusun</span>
          <strong className="text-[#0B3D70] dark:text-[#EFF6FF]">{formatNumberID(row.dpt)}</strong>
        </div>
        <div className="flex justify-between gap-4 pt-1 border-t border-slate-100 dark:border-[#1B3E78]">
          <span className="font-sans text-slate-600 dark:text-sky-200/85">Ambang 50% + 1 DPT</span>
          <strong className="text-slate-900 dark:text-[#EFF6FF]">{formatNumberID(row.ambangMayoritas)}</strong>
        </div>
        {row.selisihMayoritas > 0 ? (
          <div className="flex justify-between gap-4">
            <span className="font-sans text-amber-700 dark:text-amber-300">Butuh Tambahan Pasti</span>
            <strong className="text-amber-700 dark:text-amber-300">+{formatNumberID(row.selisihMayoritas)}</strong>
          </div>
        ) : (
          row.dpt > 0 && (
            <div className="flex justify-between gap-4">
              <span className="font-sans text-emerald-700 dark:text-sky-300">Status Mayoritas</span>
              <strong className="text-emerald-700 dark:text-sky-300">Melampaui 50%+1</strong>
            </div>
          )
        )}
      </div>
    </div>
  );
};

export const AnalisisPeluangCard: React.FC<AnalisisPeluangCardProps> = ({
  byDusun,
  onNavigate,
}) => {
  const isMobile = useIsMobile();
  const { isDark } = useTheme();
  const [sortBy, setSortBy] = useState<PeluangSort>('tertinggi');
  const [searchQuery, setSearchQuery] = useState('');
  const [chartLayout, setChartLayout] = useState<'vertical' | 'horizontal'>(() =>
    typeof window !== 'undefined' && window.innerWidth < 640 ? 'horizontal' : 'vertical'
  );

  const chartColors = {
    grid: isDark ? '#184082' : '#E2E8F0',
    axisLine: isDark ? '#224E94' : '#CBD5E1',
    tickPrimary: isDark ? '#DBEAFE' : '#334155',
    tickSecondary: isDark ? '#7DD3FC' : '#64748B',
    refLine: isDark ? '#93C5FD' : '#0B3D70',
    labelFill: isDark ? '#DBEAFE' : '#0B3D70',
    unggul: isDark ? '#3B82F6' : '#059669',
    kompetitif: isDark ? '#38BDF8' : '#0284C7',
    perluDukungan: isDark ? '#FBBF24' : '#F59E0B',
  };

  const rows = useMemo<PeluangDusunRow[]>(() => {
    return byDusun.map((d) => {
      const estimasiPersen =
        d.dpt > 0 ? Number(Math.min(100, (d.pasti / d.dpt) * 100).toFixed(1)) : 0;
      const ambangMayoritas = d.dpt > 0 ? Math.floor(d.dpt / 2) + 1 : 0;
      const selisihMayoritas = Math.max(0, ambangMayoritas - d.pasti);
      const tier = classifyPeluang(estimasiPersen);
      const barColor =
        tier === 'unggul'
          ? chartColors.unggul
          : tier === 'kompetitif'
          ? chartColors.kompetitif
          : chartColors.perluDukungan;
      return {
        dusun: d.dusun,
        shortName: d.dusun.length > 12 ? `${d.dusun.slice(0, 11)}…` : d.dusun,
        tps: d.tps,
        dpt: d.dpt,
        pasti: d.pasti,
        estimasiPersen,
        ambangMayoritas,
        selisihMayoritas,
        tier,
        tierLabel: TIER_CONFIG[tier].label,
        barColor,
      };
    });
  }, [byDusun, isDark]);

  const summary = useMemo(() => {
    const totalDpt = rows.reduce((sum, r) => sum + r.dpt, 0);
    const totalPasti = rows.reduce((sum, r) => sum + r.pasti, 0);
    const overallPersen =
      totalDpt > 0 ? Number(Math.min(100, (totalPasti / totalDpt) * 100).toFixed(1)) : 0;
    const unggulCount = rows.filter((r) => r.tier === 'unggul').length;
    const kompetitifCount = rows.filter((r) => r.tier === 'kompetitif').length;

    const withDpt = rows.filter((r) => r.dpt > 0);
    const sortedByPct = [...withDpt].sort((a, b) => b.estimasiPersen - a.estimasiPersen);
    const best = sortedByPct[0] || null;
    const lowest = sortedByPct[sortedByPct.length - 1] || null;

    return {
      totalDpt,
      totalPasti,
      overallPersen,
      unggulCount,
      kompetitifCount,
      totalDusun: rows.length,
      best,
      lowest,
    };
  }, [rows]);

  const displayedRows = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const filtered = rows.filter(
      (r) => !q || r.dusun.toLowerCase().includes(q) || r.tps.toLowerCase().includes(q)
    );
    const copy = [...filtered];
    if (sortBy === 'tertinggi') {
      copy.sort((a, b) => b.estimasiPersen - a.estimasiPersen || b.pasti - a.pasti);
    } else if (sortBy === 'terendah') {
      copy.sort((a, b) => a.estimasiPersen - b.estimasiPersen || b.dpt - a.dpt);
    }
    return copy;
  }, [rows, searchQuery, sortBy]);

  return (
    <section
      aria-label="Analisis Peluang Kemenangan per Dusun"
      className="rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs p-5 sm:p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-[#0284C7] dark:text-sky-400 shrink-0" />
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
              Analisis Peluang
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-sky-200/85 mt-1">
            Estimasi persentase kemenangan berdasarkan jumlah pemilih{' '}
            <strong className="text-emerald-700 dark:text-sky-300">Pasti Mendukung</strong> dibandingkan total{' '}
            <strong className="text-[#0B3D70] dark:text-[#EFF6FF]">DPT</strong> di setiap dusun.
          </p>
        </div>

        <div className="rounded-xl bg-gradient-to-r from-[#093461] to-[#0B4A82] dark:from-[#05142E] dark:to-[#0E3573] border border-transparent dark:border-sky-500/40 text-white px-4 py-2.5 flex items-center gap-3 w-full sm:w-auto shrink-0">
          <TrendingUp className="w-5 h-5 text-emerald-300 dark:text-sky-300 shrink-0" />
          <div className="min-w-0">
            <p className="text-[11px] text-sky-100 dark:text-sky-200/90">Estimasi Peluang Total</p>
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 mt-0.5 tabular-nums">
              <span className="font-mono text-lg sm:text-xl font-bold text-emerald-300 dark:text-sky-300 leading-tight">
                {summary.overallPersen.toFixed(1)}%
              </span>
              <span className="text-xs text-sky-100 dark:text-sky-200/85 font-mono">
                ({formatNumberID(summary.totalPasti)} / {formatNumberID(summary.totalDpt)} DPT)
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl bg-emerald-50/70 dark:bg-blue-950/75 border border-emerald-200/80 dark:border-blue-700/60 px-3.5 py-3">
          <p className="text-xs font-medium text-emerald-900 dark:text-sky-200">Dusun Unggul (&gt;50% DPT)</p>
          <p className="font-mono text-xl font-bold text-emerald-700 dark:text-sky-300 mt-1 tabular-nums">
            {summary.unggulCount}{' '}
            <span className="text-sm font-sans font-semibold text-emerald-800 dark:text-sky-200">
              dari {summary.totalDusun} Dusun
            </span>
          </p>
          <p className="text-xs text-emerald-800/80 dark:text-sky-200/80 mt-0.5 tabular-nums">
            {summary.kompetitifCount} dusun di zona kompetitif (30%–50%)
          </p>
        </div>

        <div className="rounded-xl bg-[#F5F9FC] dark:bg-[#0E2854] border border-sky-100 dark:border-[#1B3E78] px-3.5 py-3">
          <p className="text-xs font-medium text-slate-600 dark:text-sky-200/85">Peluang Tertinggi</p>
          {summary.best ? (
            <>
              <p className="font-display text-base font-bold text-[#0B3D70] dark:text-[#EFF6FF] mt-1 truncate">
                Dusun {summary.best.dusun}
              </p>
              <p className="font-mono text-xs font-semibold text-emerald-700 dark:text-sky-300 mt-0.5 tabular-nums">
                {summary.best.estimasiPersen.toFixed(1)}% ({formatNumberID(summary.best.pasti)} /{' '}
                {formatNumberID(summary.best.dpt)} DPT)
              </p>
            </>
          ) : (
            <p className="text-xs text-slate-500 dark:text-sky-300/75 mt-1.5">Belum ada data DPT</p>
          )}
        </div>

        <div className="rounded-xl bg-[#F5F9FC] dark:bg-[#0E2854] border border-sky-100 dark:border-[#1B3E78] px-3.5 py-3">
          <p className="text-xs font-medium text-slate-600 dark:text-sky-200/85">Peluang Terendah</p>
          {summary.lowest ? (
            <>
              <p className="font-display text-base font-bold text-[#0B3D70] dark:text-[#EFF6FF] mt-1 truncate">
                Dusun {summary.lowest.dusun}
              </p>
              <p className="font-mono text-xs font-semibold text-amber-700 dark:text-amber-300 mt-0.5 tabular-nums">
                {summary.lowest.estimasiPersen.toFixed(1)}% ({formatNumberID(summary.lowest.pasti)} /{' '}
                {formatNumberID(summary.lowest.dpt)} DPT)
              </p>
            </>
          ) : (
            <p className="text-xs text-slate-500 dark:text-sky-300/75 mt-1.5">Belum ada data DPT</p>
          )}
        </div>
      </div>

      {summary.totalDpt === 0 ? (
        <div className="rounded-xl border border-dashed border-sky-200 dark:border-[#224E94] bg-[#F5F9FC] dark:bg-[#0E2854] p-6 text-center space-y-3">
          <p className="text-sm font-semibold text-[#0B3D70] dark:text-[#EFF6FF]">
            Data DPT per Dusun Belum Tersedia
          </p>
          <p className="text-xs text-slate-600 dark:text-sky-200/85 max-w-md mx-auto">
            Tambahkan data DPT pada menu DPT 2027 agar persentase kemenangan pemilih pasti terhadap total DPT di setiap dusun dapat dihitung otomatis.
          </p>
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('dpt')}
              className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0B3D70] dark:bg-blue-600 text-white text-xs font-bold hover:bg-[#093461] dark:hover:bg-blue-500 transition-colors"
            >
              Buka Data DPT 2027
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Search, Layout & Sort Toolbar */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600 dark:text-sky-200/85">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#059669] dark:bg-[#3B82F6]" />
                Unggul (&gt;50% DPT)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#0284C7] dark:bg-[#38BDF8]" />
                Kompetitif (30%–50%)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#F59E0B] dark:bg-[#FBBF24]" />
                Perlu Penggalangan (&lt;30%)
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#0B3D70] dark:text-sky-300 font-medium">
                <span className="w-3.5 border-t-2 border-dashed border-[#0B3D70] dark:border-[#93C5FD]" />
                Ambang 50% DPT
              </span>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <div className="inline-flex p-0.5 rounded-lg bg-[#F5F9FC] dark:bg-[#0E2854] border border-sky-100 dark:border-[#1B3E78] self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setChartLayout('vertical')}
                  className={`min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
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
                  className={`min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                    chartLayout === 'horizontal'
                      ? 'bg-[#0B3D70] dark:bg-blue-600 text-white'
                      : 'text-slate-700 dark:text-sky-200 hover:text-[#0B3D70] dark:hover:text-white'
                  }`}
                >
                  <TrendingUp className="w-3.5 h-3.5" />
                  Horizontal
                </button>
              </div>

              {rows.length > 6 && (
                <div className="relative sm:w-48">
                  <Search className="w-4 h-4 text-slate-400 dark:text-sky-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari dusun atau TPS..."
                    aria-label="Cari dusun pada analisis peluang"
                    className="w-full min-h-[36px] rounded-lg border border-sky-200 dark:border-[#224E94] pl-9 pr-3 text-xs text-slate-900 dark:text-[#EFF6FF] bg-white dark:bg-[#0E2854] dark:placeholder:text-sky-400/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A82] dark:focus-visible:ring-sky-400"
                  />
                </div>
              )}

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as PeluangSort)}
                aria-label="Urutkan analisis peluang dusun"
                className="min-h-[36px] rounded-lg border border-sky-200 dark:border-[#224E94] px-3 text-xs font-medium text-slate-800 dark:text-[#EFF6FF] bg-white dark:bg-[#0E2854] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A82] dark:focus-visible:ring-sky-400"
              >
                <option value="tertinggi">Urut: Peluang Tertinggi</option>
                <option value="terendah">Urut: Peluang Terendah</option>
                <option value="wilayah">Urut: Daftar Wilayah</option>
              </select>
            </div>
          </div>

          {/* Recharts BarChart */}
          <div className="rounded-xl border border-sky-100 dark:border-[#1B3E78] bg-[#FBFDFF] dark:bg-[#061530] p-3 sm:p-4">
            {displayedRows.length === 0 ? (
              <div className="h-[260px] flex flex-col items-center justify-center text-center gap-2">
                <p className="text-sm font-semibold text-slate-800 dark:text-sky-100">
                  Dusun tidak ditemukan.
                </p>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="min-h-[34px] px-3 py-1 rounded-lg bg-[#0B3D70] dark:bg-blue-600 text-white text-xs font-semibold hover:bg-[#093461] dark:hover:bg-blue-500"
                >
                  Reset Pencarian
                </button>
              </div>
            ) : chartLayout === 'horizontal' ? (
              <div className="max-h-[460px] overflow-y-auto pr-1">
                <div
                  style={{ height: `${Math.max(260, displayedRows.length * 38 + 32)}px` }}
                  className="w-full"
                >
                  <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                    <BarChart
                      layout="vertical"
                      data={displayedRows}
                      margin={{ top: 8, right: isMobile ? 46 : 52, left: 0, bottom: 8 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} horizontal={false} />
                      <XAxis
                        type="number"
                        domain={[0, 100]}
                        tickFormatter={(val: number) => `${val}%`}
                        tick={{ fill: chartColors.tickSecondary, fontSize: 11 }}
                        axisLine={{ stroke: chartColors.axisLine }}
                        tickLine={false}
                      />
                      <YAxis
                        type="category"
                        dataKey={isMobile ? 'shortName' : 'dusun'}
                        width={isMobile ? 96 : 126}
                        interval={0}
                        tick={{ fill: chartColors.tickPrimary, fontSize: 11, fontWeight: 600 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip content={<AnalisisPeluangTooltip />} />
                      <ReferenceLine
                        x={50}
                        stroke={chartColors.refLine}
                        strokeDasharray="4 4"
                        strokeWidth={1.5}
                      />
                      <Bar
                        dataKey="estimasiPersen"
                        name="Estimasi Kemenangan (%)"
                        radius={[0, 5, 5, 0]}
                        barSize={18}
                      >
                        {displayedRows.map((entry) => (
                          <Cell key={`peluang-h-${entry.dusun}`} fill={entry.barColor} />
                        ))}
                        <LabelList
                          dataKey="estimasiPersen"
                          position="right"
                          formatter={(val) => `${Number(val ?? 0).toFixed(1)}%`}
                          style={{
                            fill: chartColors.labelFill,
                            fontSize: 11,
                            fontWeight: 700,
                            fontFamily: 'JetBrains Mono, monospace',
                          }}
                        />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            ) : (
              <>
                {displayedRows.length > 6 && (
                  <p className="text-[11px] font-medium text-sky-700 dark:text-sky-300 mb-2 sm:hidden">
                    Geser grafik ke samping →
                  </p>
                )}
                <div className="overflow-x-auto pb-1">
                  <div
                    className="h-[340px]"
                    style={{
                      minWidth:
                        displayedRows.length > 6
                          ? `${Math.max(540, displayedRows.length * (isMobile ? 52 : 46))}px`
                          : '100%',
                    }}
                  >
                    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                      <BarChart
                        data={displayedRows}
                        margin={{ top: 22, right: 16, left: 0, bottom: 18 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} vertical={false} />
                        <XAxis
                          dataKey="shortName"
                          interval={0}
                          angle={displayedRows.length > 6 ? -35 : 0}
                          textAnchor={displayedRows.length > 6 ? 'end' : 'middle'}
                          height={displayedRows.length > 6 ? 72 : 34}
                          dy={displayedRows.length > 6 ? 4 : 0}
                          tick={{ fill: chartColors.tickPrimary, fontSize: 11, fontWeight: 600 }}
                          axisLine={{ stroke: chartColors.axisLine }}
                          tickLine={false}
                        />
                        <YAxis
                          width={42}
                          domain={[0, 100]}
                          tickFormatter={(val: number) => `${val}%`}
                          tick={{ fill: chartColors.tickSecondary, fontSize: 11 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip content={<AnalisisPeluangTooltip />} />
                        <ReferenceLine
                          y={50}
                          stroke={chartColors.refLine}
                          strokeDasharray="4 4"
                          strokeWidth={1.5}
                        />
                        <Bar
                          dataKey="estimasiPersen"
                          name="Estimasi Kemenangan (%)"
                          radius={[5, 5, 0, 0]}
                          maxBarSize={28}
                        >
                          {displayedRows.map((entry) => (
                            <Cell key={`peluang-${entry.dusun}`} fill={entry.barColor} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </>
            )}
          </div>
        </>
      )}
    </section>
  );
};
