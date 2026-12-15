import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  Treemap,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, Grid2X2, PieChart as PieChartIcon, Search } from 'lucide-react';
import { useIsMobile } from '../hooks/useIsMobile';
import { DusunAggregate, TpsAggregate } from '../utils/campaignStats';
import { formatNumberID } from '../utils/notifications';
import { useTheme } from '../contexts/ThemeContext';

interface VoteDistributionChartsProps {
  byDusun: DusunAggregate[];
  byTps: TpsAggregate[];
  suaraTerkunci: number;
  pemilihMengambang: number;
  belumMenentukan: number;
  suaraKompetitor: number;
  belumTerdata: number;
}

type ChartScope = 'tps' | 'dusun-bar' | 'dusun-map' | 'komposisi';
type MetricView = 'sebaran' | 'target';

interface TooltipPayloadEntry {
  payload?: {
    labelTitle?: string;
    subTitle?: string;
    dpt?: number;
    targetSuara?: number;
    pasti?: number;
    ragu?: number;
    belumMenentukan?: number;
    kompetitor?: number;
    belum?: number;
    persenTarget?: number;
    name?: string;
    value?: number;
  };
}

const CustomChartTooltip: React.FC<{
  active?: boolean;
  payload?: TooltipPayloadEntry[];
}> = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const data = payload[0]?.payload;
  if (!data) return null;

  if (data.name && typeof data.value === 'number' && data.dpt === undefined) {
    return (
      <div className="rounded-xl bg-white dark:bg-[#081A3A] border border-sky-100 dark:border-[#224E94] shadow-lg px-3.5 py-2.5 text-xs">
        <p className="font-display font-bold text-[#0B3D70] dark:text-[#EFF6FF]">{data.name}</p>
        <p className="font-mono font-semibold text-slate-800 dark:text-sky-200 mt-1 tabular-nums">
          {formatNumberID(data.value)} pemilih
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-white dark:bg-[#081A3A] border border-sky-100 dark:border-[#224E94] shadow-xl p-3.5 text-xs min-w-[210px]">
      <p className="font-display font-bold text-[#0B3D70] dark:text-[#EFF6FF] text-sm">
        {data.labelTitle || data.name}
      </p>
      {data.subTitle && <p className="text-[11px] text-slate-500 dark:text-sky-300/80 mt-0.5">{data.subTitle}</p>}

      <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-[#1B3E78] space-y-1 font-mono tabular-nums">
        <div className="flex justify-between gap-4">
          <span className="font-sans text-slate-600 dark:text-sky-200/85">DPT Wilayah</span>
          <strong className="text-slate-900 dark:text-[#EFF6FF]">{formatNumberID(data.dpt || 0)}</strong>
        </div>
        {typeof data.targetSuara === 'number' && (
          <div className="flex justify-between gap-4">
            <span className="font-sans text-[#0B3D70] dark:text-sky-300 font-medium">Target Menang</span>
            <strong className="text-[#0B3D70] dark:text-sky-300">{formatNumberID(data.targetSuara)}</strong>
          </div>
        )}
        <div className="flex justify-between gap-4">
          <span className="font-sans text-emerald-700 dark:text-sky-300 font-medium">Pasti Mendukung</span>
          <strong className="text-emerald-700 dark:text-sky-300">{formatNumberID(data.pasti || 0)}</strong>
        </div>
        <div className="flex justify-between gap-4">
          <span className="font-sans text-sky-700 dark:text-sky-300 font-medium">Ragu-ragu</span>
          <strong className="text-sky-700 dark:text-sky-300">{formatNumberID(data.ragu || 0)}</strong>
        </div>
        <div className="flex justify-between gap-4">
          <span className="font-sans text-amber-700 dark:text-amber-300 font-medium">Belum Menentukan</span>
          <strong className="text-amber-700 dark:text-amber-300">{formatNumberID(data.belumMenentukan || 0)}</strong>
        </div>
        <div className="flex justify-between gap-4">
          <span className="font-sans text-rose-700 dark:text-rose-300 font-medium">Kandidat Lain</span>
          <strong className="text-rose-700 dark:text-rose-300">{formatNumberID(data.kompetitor || 0)}</strong>
        </div>
        <div className="flex justify-between gap-4">
          <span className="font-sans text-slate-500 dark:text-sky-300/75">Belum Terdata</span>
          <strong className="text-slate-700 dark:text-sky-100">{formatNumberID(data.belum || 0)}</strong>
        </div>
        {typeof data.persenTarget === 'number' && (
          <div className="flex justify-between gap-4 pt-1 border-t border-slate-100 dark:border-[#1B3E78]">
            <span className="font-sans text-slate-600 dark:text-sky-200/85">Capaian vs Target</span>
            <strong className="text-emerald-700 dark:text-sky-300">{data.persenTarget}%</strong>
          </div>
        )}
      </div>
    </div>
  );
};

interface TreemapCellProps {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  depth?: number;
  name?: string;
  tps?: string;
  pasti?: number;
  dpt?: number;
  persenTarget?: number;
  isDark?: boolean;
}

const CustomTreemapNode: React.FC<TreemapCellProps> = ({
  x = 0,
  y = 0,
  width = 0,
  height = 0,
  depth = 0,
  name,
  tps,
  persenTarget = 0,
  isDark = false,
}) => {
  if (depth !== 1 || width <= 4 || height <= 4) return null;

  const fill = isDark
    ? persenTarget >= 80
      ? '#2563EB'
      : persenTarget >= 72
      ? '#0284C7'
      : persenTarget >= 65
      ? '#0EA5E9'
      : '#163A75'
    : persenTarget >= 80
    ? '#047857' // Kuat (Hijau Zamrud Tua)
    : persenTarget >= 72
    ? '#059669' // Unggul (Hijau Zamrud)
    : persenTarget >= 65
    ? '#0284C7' // Perlu Penguatan (Biru Cerah)
    : '#0B3D70'; // Prioritas Garap (Biru Tua)

  const showFullText = width >= 84 && height >= 46;
  const showCompactText = !showFullText && width >= 54 && height >= 28;

  return (
    <g>
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        rx={6}
        ry={6}
        fill={fill}
        stroke={isDark ? '#061530' : '#FFFFFF'}
        strokeWidth={2}
      />
      {showFullText && (
        <>
          <text
            x={x + 8}
            y={y + 18}
            fill="#FFFFFF"
            fontSize={11}
            fontWeight={700}
            fontFamily="Plus Jakarta Sans, sans-serif"
          >
            {name && name.length > 14 ? `${name.slice(0, 12)}…` : name}
          </text>
          <text
            x={x + 8}
            y={y + 33}
            fill={isDark ? '#DBEAFE' : '#DBEAFE'}
            fontSize={10}
            fontFamily="JetBrains Mono, monospace"
          >
            {tps} · {persenTarget}%
          </text>
        </>
      )}
      {showCompactText && (
        <text
          x={x + 6}
          y={y + 16}
          fill="#FFFFFF"
          fontSize={10}
          fontWeight={600}
          fontFamily="Plus Jakarta Sans, sans-serif"
        >
          {name && name.length > 8 ? `${name.slice(0, 7)}…` : name}
        </text>
      )}
    </g>
  );
};

export const VoteDistributionCharts: React.FC<VoteDistributionChartsProps> = ({
  byDusun,
  byTps,
  suaraTerkunci,
  pemilihMengambang,
  belumMenentukan,
  suaraKompetitor,
  belumTerdata,
}) => {
  const isMobile = useIsMobile();
  const { isDark } = useTheme();
  const [scope, setScope] = useState<ChartScope>('tps');
  const [metricView, setMetricView] = useState<MetricView>('sebaran');
  const [dusunSearch, setDusunSearch] = useState('');

  const c = {
    grid: isDark ? '#184082' : '#E2E8F0',
    axisLine: isDark ? '#224E94' : '#CBD5E1',
    tickPrimary: isDark ? '#DBEAFE' : '#334155',
    tickAxisName: isDark ? '#EFF6FF' : '#0B3D70',
    tickSecondary: isDark ? '#7DD3FC' : '#64748B',
    pasti: isDark ? '#3B82F6' : '#059669',
    ragu: isDark ? '#38BDF8' : '#0284C7',
    belumMemilih: isDark ? '#FBBF24' : '#F59E0B',
    kompetitor: isDark ? '#F43F5E' : '#E11D48',
    belumTerdata: isDark ? '#1E4B8F' : '#CBD5E1',
    targetStroke: isDark ? '#93C5FD' : '#0B3D70',
    dotStroke: isDark ? '#091C3D' : '#FFFFFF',
    targetBar: isDark ? '#224E94' : '#0B3D70',
  };

  const tpsChartData = useMemo(
    () =>
      byTps.map((t) => ({
        name: t.nomor.replace('TPS ', 'T'),
        labelTitle: t.nomor,
        subTitle: `${t.dusuns.join(' & ')} · ${t.lokasi || 'Lokasi TPS belum diisi'}`,
        dpt: t.dpt,
        targetSuara: t.targetSuara,
        pasti: t.pasti,
        ragu: t.ragu,
        belumMenentukan: t.belumMenentukan,
        kompetitor: t.kompetitor,
        belum: t.belum,
        persenTarget: t.targetSuara > 0 ? Math.round((t.pasti / t.targetSuara) * 100) : 0,
      })),
    [byTps]
  );

  const dusunChartData = useMemo(() => {
    const q = dusunSearch.toLowerCase().trim();
    return byDusun
      .filter((d) => !q || d.dusun.toLowerCase().includes(q) || d.tps.toLowerCase().includes(q))
      .map((d) => ({
        name: d.dusun,
        shortName: d.dusun.length > 11 ? `${d.dusun.slice(0, 10)}…` : d.dusun,
        labelTitle: `Dusun ${d.dusun}`,
        subTitle: `Wilayah ${d.tps}`,
        tps: d.tps,
        dpt: d.dpt,
        targetSuara: d.targetSuara,
        pasti: d.pasti,
        ragu: d.ragu,
        belumMenentukan: d.belumMenentukan,
        kompetitor: d.kompetitor,
        belum: d.belum,
        persenTarget: d.persenCapaianTarget,
      }));
  }, [byDusun, dusunSearch]);

  const treemapData = useMemo(
    () =>
      byDusun.map((d) => ({
        name: d.dusun,
        size: Math.max(1, d.dpt),
        labelTitle: `Dusun ${d.dusun}`,
        subTitle: `Wilayah ${d.tps}`,
        tps: d.tps,
        dpt: d.dpt,
        targetSuara: d.targetSuara,
        pasti: d.pasti,
        ragu: d.ragu,
        belumMenentukan: d.belumMenentukan,
        kompetitor: d.kompetitor,
        belum: d.belum,
        persenTarget: d.persenCapaianTarget,
      })),
    [byDusun]
  );

  const pieData = useMemo(
    () => [
      { name: 'Pasti Mendukung', value: suaraTerkunci, color: c.pasti },
      { name: 'Ragu-ragu', value: pemilihMengambang, color: c.ragu },
      { name: 'Belum Menentukan Pilihan', value: belumMenentukan, color: c.belumMemilih },
      { name: 'Kandidat Lain', value: suaraKompetitor, color: c.kompetitor },
      { name: 'Belum Terdata', value: belumTerdata, color: c.belumTerdata },
    ],
    [suaraTerkunci, pemilihMengambang, belumMenentukan, suaraKompetitor, belumTerdata, isDark]
  );

  const totalVotes =
    suaraTerkunci + pemilihMengambang + belumMenentukan + suaraKompetitor + belumTerdata;
  const dusunChartHeight = Math.max(
    260,
    dusunChartData.length * (isMobile ? 38 : 34) + 32
  );

  const legendItems =
    metricView === 'sebaran'
      ? [
          { label: 'Pasti Mendukung', color: c.pasti },
          { label: 'Ragu-ragu', color: c.ragu },
          { label: 'Belum Memilih', color: c.belumMemilih },
          { label: 'Kandidat Lain', color: c.kompetitor },
          { label: 'Belum Terdata', color: c.belumTerdata },
        ]
      : [
          { label: 'Suara Terkunci (Pasti)', color: c.pasti },
          ...(scope === 'tps'
            ? [
                { label: 'Pemilih Ragu-ragu', color: c.ragu },
                { label: 'Target Suara TPS', color: c.targetStroke, isLine: true },
              ]
            : [{ label: 'Target Menang Dusun', color: c.targetBar }]),
        ];

  return (
    <section className="rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs p-4 sm:p-6 space-y-4 sm:space-y-5">
      {/* Header & Main Mode Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base sm:text-lg font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
            Peta Sebaran Suara 24 Dusun &amp; 12 TPS
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-sky-200/85 mt-0.5">
            Visualisasi interaktif kekuatan suara, target kemenangan, dan cakupan wilayah Desa Wakan
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[#F5F9FC] dark:bg-[#0E2854] border border-sky-100 dark:border-[#1B3E78] w-full lg:w-auto">
          <button
            type="button"
            onClick={() => setScope('tps')}
            className={`min-h-[38px] inline-flex items-center justify-center sm:justify-start gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              scope === 'tps'
                ? 'bg-[#0B3D70] dark:bg-blue-600 text-white'
                : 'text-slate-700 dark:text-sky-200 hover:text-[#0B3D70] dark:hover:text-white'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5 shrink-0" />
            Grafik {byTps.length} TPS
          </button>

          <button
            type="button"
            onClick={() => setScope('dusun-map')}
            className={`min-h-[38px] inline-flex items-center justify-center sm:justify-start gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              scope === 'dusun-map'
                ? 'bg-[#0B3D70] dark:bg-blue-600 text-white'
                : 'text-slate-700 dark:text-sky-200 hover:text-[#0B3D70] dark:hover:text-white'
            }`}
          >
            <Grid2X2 className="w-3.5 h-3.5 shrink-0" />
            Blok {byDusun.length} Dusun
          </button>

          <button
            type="button"
            onClick={() => setScope('dusun-bar')}
            className={`min-h-[38px] inline-flex items-center justify-center sm:justify-start gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              scope === 'dusun-bar'
                ? 'bg-[#0B3D70] dark:bg-blue-600 text-white'
                : 'text-slate-700 dark:text-sky-200 hover:text-[#0B3D70] dark:hover:text-white'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5 shrink-0" />
            Batang {byDusun.length} Dusun
          </button>

          <button
            type="button"
            onClick={() => setScope('komposisi')}
            className={`min-h-[38px] inline-flex items-center justify-center sm:justify-start gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              scope === 'komposisi'
                ? 'bg-[#0B3D70] dark:bg-blue-600 text-white'
                : 'text-slate-700 dark:text-sky-200 hover:text-[#0B3D70] dark:hover:text-white'
            }`}
          >
            <PieChartIcon className="w-3.5 h-3.5 shrink-0" />
            Komposisi
          </button>
        </div>
      </div>

      {/* Sub-controls for TPS or Dusun Bar views */}
      {(scope === 'tps' || scope === 'dusun-bar') && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <div className="inline-flex p-1 rounded-lg bg-[#F5F9FC] dark:bg-[#0E2854] border border-sky-100 dark:border-[#1B3E78] self-start">
            <button
              type="button"
              onClick={() => setMetricView('sebaran')}
              className={`min-h-[34px] px-3 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                metricView === 'sebaran'
                  ? 'bg-emerald-600 dark:bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-sky-200 hover:text-[#0B3D70] dark:hover:text-white'
              }`}
            >
              Sebaran Status Dukungan
            </button>
            <button
              type="button"
              onClick={() => setMetricView('target')}
              className={`min-h-[34px] px-3 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                metricView === 'target'
                  ? 'bg-emerald-600 dark:bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-sky-200 hover:text-[#0B3D70] dark:hover:text-white'
              }`}
            >
              Target vs Terkunci
            </button>
          </div>

          {scope === 'dusun-bar' && byDusun.length > 4 && (
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 dark:text-sky-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={dusunSearch}
                onChange={(e) => setDusunSearch(e.target.value)}
                placeholder="Filter nama dusun atau TPS..."
                className="w-full min-h-[38px] rounded-lg border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#0E2854] pl-9 pr-3 text-xs text-slate-900 dark:text-[#EFF6FF] dark:placeholder:text-sky-400/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A82] dark:focus-visible:ring-sky-400"
              />
            </div>
          )}
        </div>
      )}

      {/* Clean HTML Legend above TPS/Dusun Bar charts */}
      {(scope === 'tps' || scope === 'dusun-bar') && (
        <div className="rounded-xl bg-[#F5F9FC] dark:bg-[#0E2854] border border-sky-100 dark:border-[#1B3E78] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs text-slate-700 dark:text-sky-100">
          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5">
            {legendItems.map((item) => (
              <span key={item.label} className="inline-flex items-center gap-1.5 font-medium">
                {'isLine' in item && item.isLine ? (
                  <span
                    className="w-3.5 h-0.5 inline-block shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                ) : (
                  <span
                    className="w-2.5 h-2.5 rounded-xs shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                )}
                {item.label}
              </span>
            ))}
          </div>
          {scope === 'tps' && tpsChartData.length > 6 && (
            <span className="text-[11px] font-medium text-sky-700 dark:text-sky-300 sm:hidden">
              Geser grafik →
            </span>
          )}
        </div>
      )}

      {/* VIEW 1: 12 TPS Bar / Composed Chart */}
      {scope === 'tps' && (
        <div className="overflow-x-auto pb-1">
          <div
            className="h-[300px] sm:h-[340px]"
            style={{
              minWidth:
                isMobile && tpsChartData.length > 6
                  ? `${Math.max(480, tpsChartData.length * 44)}px`
                  : '100%',
            }}
          >
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              {metricView === 'sebaran' ? (
                <BarChart
                  data={tpsChartData}
                  margin={{ top: 10, right: 12, left: 0, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={c.grid} vertical={false} />
                  <XAxis
                    dataKey="name"
                    interval={0}
                    tick={{ fill: c.tickPrimary, fontSize: 11, fontWeight: 600 }}
                    axisLine={{ stroke: c.axisLine }}
                    tickLine={false}
                  />
                  <YAxis
                    width={isMobile ? 36 : 44}
                    tick={{ fill: c.tickSecondary, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<CustomChartTooltip />} />
                  <Bar
                    dataKey="pasti"
                    name="Pasti Mendukung"
                    stackId="dpt"
                    fill={c.pasti}
                    radius={[0, 0, 0, 0]}
                  />
                  <Bar
                    dataKey="ragu"
                    name="Ragu-ragu"
                    stackId="dpt"
                    fill={c.ragu}
                  />
                  <Bar
                    dataKey="belumMenentukan"
                    name="Belum Menentukan Pilihan"
                    stackId="dpt"
                    fill={c.belumMemilih}
                  />
                  <Bar
                    dataKey="kompetitor"
                    name="Kandidat Lain"
                    stackId="dpt"
                    fill={c.kompetitor}
                  />
                  <Bar
                    dataKey="belum"
                    name="Belum Terdata"
                    stackId="dpt"
                    fill={c.belumTerdata}
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              ) : (
                <ComposedChart
                  data={tpsChartData}
                  margin={{ top: 10, right: 12, left: 0, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={c.grid} vertical={false} />
                  <XAxis
                    dataKey="name"
                    interval={0}
                    tick={{ fill: c.tickPrimary, fontSize: 11, fontWeight: 600 }}
                    axisLine={{ stroke: c.axisLine }}
                    tickLine={false}
                  />
                  <YAxis
                    width={isMobile ? 36 : 44}
                    tick={{ fill: c.tickSecondary, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<CustomChartTooltip />} />
                  <Bar
                    dataKey="pasti"
                    name="Suara Terkunci (Pasti)"
                    fill={c.pasti}
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="ragu"
                    name="Pemilih Ragu-ragu"
                    fill={c.ragu}
                    radius={[4, 4, 0, 0]}
                  />
                  <Line
                    type="monotone"
                    dataKey="targetSuara"
                    name="Target Suara TPS"
                    stroke={c.targetStroke}
                    strokeWidth={2.5}
                    dot={{ r: 3.5, fill: c.targetStroke, stroke: c.dotStroke, strokeWidth: 1.5 }}
                    activeDot={{ r: 5 }}
                  />
                </ComposedChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* VIEW 2: Peta Blok Kekuatan 24 Dusun (Recharts Treemap + Mobile Cards) */}
      {scope === 'dusun-map' && (
        <div className="space-y-3">
          <div className="w-full h-[290px] sm:h-[420px]">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <Treemap
                data={treemapData}
                dataKey="size"
                nameKey="name"
                stroke={c.dotStroke}
                content={<CustomTreemapNode isDark={isDark} />}
              >
                <Tooltip content={<CustomChartTooltip />} />
              </Treemap>
            </ResponsiveContainer>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600 dark:text-sky-200/85 pt-1">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-[#047857] dark:bg-[#2563EB]" />
              Basis Kuat (&ge; 80% Target)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-[#059669] dark:bg-[#0284C7]" />
              Unggul (72%–79%)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-[#0284C7] dark:bg-[#0EA5E9]" />
              Perlu Penguatan (65%–71%)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-[#0B3D70] dark:bg-[#163A75]" />
              Prioritas Pendekatan (&lt; 65%)
            </span>
          </div>

          {/* Mobile-friendly clear numeric & percentage grid below Treemap */}
          <div className="grid grid-cols-2 gap-2 sm:hidden pt-1">
            {byDusun.map((d) => {
              const badgeColor =
                d.persenCapaianTarget >= 80
                  ? 'text-[#047857] dark:text-blue-300'
                  : d.persenCapaianTarget >= 72
                  ? 'text-[#059669] dark:text-sky-300'
                  : d.persenCapaianTarget >= 65
                  ? 'text-[#0284C7] dark:text-sky-200'
                  : 'text-[#0B3D70] dark:text-sky-100';
              return (
                <div
                  key={d.dusun}
                  className="rounded-xl border border-sky-100 dark:border-[#1B3E78] bg-[#F5F9FC] dark:bg-[#0E2854] px-3 py-2 flex items-center justify-between gap-2 min-w-0"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#0B3D70] dark:text-[#EFF6FF] truncate">{d.dusun}</p>
                    <p className="text-[11px] text-slate-500 dark:text-sky-300/80 font-mono tabular-nums">
                      {d.tps} · {formatNumberID(d.pasti)}/{formatNumberID(d.targetSuara)}
                    </p>
                  </div>
                  <span className={`font-mono text-xs font-bold tabular-nums shrink-0 ${badgeColor}`}>
                    {d.persenCapaianTarget}%
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* VIEW 3: 24 Dusun Horizontal BarChart */}
      {scope === 'dusun-bar' && (
        <div className="max-h-[460px] overflow-y-auto pr-1">
          {dusunChartData.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-sky-300/80 py-8 text-center">
              Tidak ada dusun yang cocok dengan pencarian.
            </p>
          ) : (
            <div style={{ width: '100%', height: dusunChartHeight }}>
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                {metricView === 'sebaran' ? (
                  <BarChart
                    data={dusunChartData}
                    layout="vertical"
                    margin={{ top: 6, right: 16, left: 0, bottom: 6 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={c.grid} horizontal={false} />
                    <XAxis
                      type="number"
                      tick={{ fill: c.tickSecondary, fontSize: 11 }}
                      axisLine={{ stroke: c.axisLine }}
                    />
                    <YAxis
                      type="category"
                      dataKey={isMobile ? 'shortName' : 'name'}
                      width={isMobile ? 96 : 122}
                      interval={0}
                      tick={{ fill: c.tickAxisName, fontSize: 11, fontWeight: 600 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip content={<CustomChartTooltip />} />
                    <Bar dataKey="pasti" name="Pasti Mendukung" stackId="dpt" fill={c.pasti} />
                    <Bar dataKey="ragu" name="Ragu-ragu" stackId="dpt" fill={c.ragu} />
                    <Bar
                      dataKey="belumMenentukan"
                      name="Belum Menentukan Pilihan"
                      stackId="dpt"
                      fill={c.belumMemilih}
                    />
                    <Bar dataKey="kompetitor" name="Kandidat Lain" stackId="dpt" fill={c.kompetitor} />
                    <Bar
                      dataKey="belum"
                      name="Belum Terdata"
                      stackId="dpt"
                      fill={c.belumTerdata}
                      radius={[0, 4, 4, 0]}
                    />
                  </BarChart>
                ) : (
                  <BarChart
                    data={dusunChartData}
                    layout="vertical"
                    margin={{ top: 6, right: 16, left: 0, bottom: 6 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={c.grid} horizontal={false} />
                    <XAxis
                      type="number"
                      tick={{ fill: c.tickSecondary, fontSize: 11 }}
                      axisLine={{ stroke: c.axisLine }}
                    />
                    <YAxis
                      type="category"
                      dataKey={isMobile ? 'shortName' : 'name'}
                      width={isMobile ? 96 : 122}
                      interval={0}
                      tick={{ fill: c.tickAxisName, fontSize: 11, fontWeight: 600 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip content={<CustomChartTooltip />} />
                    <Bar
                      dataKey="pasti"
                      name="Suara Terkunci"
                      fill={c.pasti}
                      radius={[0, 4, 4, 0]}
                    />
                    <Bar
                      dataKey="targetSuara"
                      name="Target Menang Dusun"
                      fill={c.targetBar}
                      radius={[0, 4, 4, 0]}
                    />
                  </BarChart>
                )}
              </ResponsiveContainer>
            </div>
          )}
        </div>
      )}

      {/* VIEW 4: Komposisi Dukungan Donut PieChart */}
      {scope === 'komposisi' && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 sm:gap-6 items-center">
          <div className="md:col-span-6 h-[240px] sm:h-[290px] relative">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <PieChart>
                <Pie
                  data={pieData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={isMobile ? 52 : 64}
                  outerRadius={isMobile ? 88 : 106}
                  paddingAngle={2}
                >
                  {pieData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} stroke={c.dotStroke} strokeWidth={2} />
                  ))}
                </Pie>
                <Tooltip content={<CustomChartTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-[11px] font-medium text-slate-500 dark:text-sky-300/80">Total Pemilih</span>
              <span className="font-mono text-lg sm:text-xl font-bold text-[#0B3D70] dark:text-[#EFF6FF] tabular-nums">
                {formatNumberID(totalVotes)}
              </span>
            </div>
          </div>

          <div className="md:col-span-6 space-y-2.5 sm:space-y-3">
            {pieData.map((item) => {
              const pct =
                totalVotes > 0 ? ((item.value / totalVotes) * 100).toFixed(1) : '0.0';
              return (
                <div
                  key={item.name}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-100 dark:border-[#1B3E78] bg-slate-50/70 dark:bg-[#0E2854]"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-3.5 h-3.5 rounded-xs shrink-0"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-[#EFF6FF] truncate">
                      {item.name}
                    </span>
                  </div>
                  <div className="text-right font-mono tabular-nums shrink-0">
                    <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-[#EFF6FF]">
                      {formatNumberID(item.value)}
                    </span>
                    <span className="text-xs font-semibold text-[#0B3D70] dark:text-sky-300 ml-1.5">
                      ({pct}%)
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};
