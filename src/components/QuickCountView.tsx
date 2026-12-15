import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BarChart2,
  Check,
  CheckCircle2,
  Database,
  Layers,
  Lock,
  Minus,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  Trash2,
  Trophy,
  Users,
  Vote,
} from 'lucide-react';
import {
  Bar,
  BarChart,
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
import { useTheme } from '../contexts/ThemeContext';
import { CANDIDATE_INFO, E_VOTE_CANDIDATES, TPS_CONFIGS } from '../data/mockWakanData';
import {
  DptEntry,
  EVoteBallot,
  TeamAccount,
  TpsConfig,
  TpsResult,
  UserRole,
} from '../types/campaign';
import { formatNumberID, formatRelativeTimeID } from '../utils/notifications';
import { isFullAccessRole } from '../utils/permissions';

interface QuickCountViewProps {
  currentRole: UserRole;
  loggedAccount: TeamAccount;
  tpsResults: TpsResult[];
  tpsConfigs?: TpsConfig[];
  dptList?: DptEntry[];
  eVoteBallots?: EVoteBallot[];
  onSaveTpsResult: (
    tpsNomor: string,
    payload: {
      suaraKita: number;
      suaraKompetitor: number;
      suaraTidakSah: number;
      suaraPerCalon?: Record<string, number>;
      saksiNama: string;
      catatan: string;
      fotoC1Url: string | null;
      fotoC1Nama: string | null;
    }
  ) => void;
  onClearSingleTpsResult?: (tpsNomor: string) => void;
  onResetAllTpsResults?: () => void;
  onNavigateToDpt?: () => void;
  onOpenWilayahEditor?: () => void;
  quickCountFieldOpen?: boolean;
  onToggleQuickCountFieldOpen?: (nextOpen: boolean) => void;
}

type SelectionMode = 'all' | 'reported' | 'custom';
type ChartViewMode = 'per_candidate' | 'per_tps';

const CANDIDATE_STYLE: Record<
  string,
  {
    color: string;
    darkColor: string;
    softBg: string;
    border: string;
    text: string;
    badgeBg: string;
  }
> = {
  '01': {
    color: '#6366F1',
    darkColor: '#A5B4FC',
    softBg: 'bg-indigo-50/45 dark:bg-indigo-950/45',
    border: 'border-indigo-200 dark:border-indigo-500/40',
    text: 'text-indigo-900 dark:text-indigo-200',
    badgeBg: 'bg-indigo-600',
  },
  '02': {
    color: '#0284C7',
    darkColor: '#7DD3FC',
    softBg: 'bg-sky-50/45 dark:bg-sky-950/45',
    border: 'border-sky-200 dark:border-sky-500/40',
    text: 'text-sky-900 dark:text-sky-200',
    badgeBg: 'bg-sky-600',
  },
  '03': {
    color: '#059669',
    darkColor: '#60A5FA',
    softBg: 'bg-emerald-50/45 dark:bg-blue-950/60',
    border: 'border-emerald-200 dark:border-blue-500/50',
    text: 'text-emerald-900 dark:text-sky-200',
    badgeBg: 'bg-emerald-600',
  },
  '04': {
    color: '#D97706',
    darkColor: '#FCD34D',
    softBg: 'bg-amber-50/45 dark:bg-amber-950/40',
    border: 'border-amber-200 dark:border-amber-500/40',
    text: 'text-amber-900 dark:text-amber-200',
    badgeBg: 'bg-amber-600',
  },
  '05': {
    color: '#E11D48',
    darkColor: '#FDA4AF',
    softBg: 'bg-rose-50/45 dark:bg-rose-950/45',
    border: 'border-rose-200 dark:border-rose-500/40',
    text: 'text-rose-900 dark:text-rose-200',
    badgeBg: 'bg-rose-600',
  },
};

const getCandidateStyle = (nomorUrut: string) =>
  CANDIDATE_STYLE[nomorUrut] || {
    color: '#64748B',
    darkColor: '#BAE6FD',
    softBg: 'bg-slate-50 dark:bg-[#0E2854]',
    border: 'border-slate-200 dark:border-[#224E94]',
    text: 'text-slate-800 dark:text-sky-100',
    badgeBg: 'bg-slate-600',
  };

const getShortCandidateName = (nama: string) => {
  const withoutTitle = nama.split(',')[0]?.trim() || nama;
  return withoutTitle.split(/\s+/).slice(0, 2).join(' ');
};

interface SyncedTpsRow {
  tps: string;
  shortName: string;
  dusuns: string[];
  lokasi: string;
  dptEntriesCount: number;
  dptL: number;
  dptP: number;
  effectiveDpt: number;
  eVoteTotal: number;
  eVotePerCalon: Record<string, number>;
  perCalon: Record<string, number>;
  calon01: number;
  calon02: number;
  calon03: number;
  calon04: number;
  calon05: number;
  unallocatedKompetitor: number;
  suaraKita: number;
  suaraKompetitor: number;
  suaraTidakSah: number;
  totalSah: number;
  totalMasuk: number;
  partisipasiPersen: number;
  overDpt: boolean;
  terlaporkan: boolean;
  saksiNama: string;
  catatan: string;
  fotoC1Url: string | null;
  fotoC1Nama: string | null;
  updatedAt: string | null;
}

interface CandidateAggregate {
  nomorUrut: string;
  nama: string;
  shortName: string;
  axisLabel: string;
  votes: number;
  pct: number;
  proyeksiDesa: number;
  color: string;
  isLeading: boolean;
  rank: number;
}

const QuickCountTpsTooltip: React.FC<{
  active?: boolean;
  payload?: Array<{ payload?: SyncedTpsRow }>;
  isDark?: boolean;
}> = ({ active, payload, isDark }) => {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  return (
    <div className="rounded-xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#224E94] shadow-xl p-3.5 text-xs min-w-[260px]">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-display font-bold text-[#0B3D70] dark:text-[#EFF6FF] text-sm">{row.tps}</p>
          <p className="text-[11px] text-slate-500 dark:text-sky-300/80 mt-0.5">{row.dusuns.join(' & ')}</p>
        </div>
        <span
          className={`text-[11px] font-semibold ${
            row.overDpt
              ? 'text-rose-700 dark:text-rose-300'
              : row.terlaporkan
              ? 'text-emerald-700 dark:text-sky-300'
              : 'text-slate-500 dark:text-sky-300/75'
          }`}
        >
          {row.overDpt ? 'Melebihi DPT' : row.terlaporkan ? 'Masuk' : 'Belum Masuk'}
        </span>
      </div>

      <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-[#1B3E78] space-y-1 font-mono tabular-nums">
        <div className="flex justify-between gap-4 pb-1 border-b border-slate-100 dark:border-[#1B3E78]">
          <span className="font-sans text-[#0B3D70] dark:text-sky-200 font-semibold">DPT Tersinkron</span>
          <strong className="text-[#0B3D70] dark:text-[#EFF6FF]">{formatNumberID(row.effectiveDpt)}</strong>
        </div>

        {E_VOTE_CANDIDATES.map((cand) => {
          const votes = row.perCalon[cand.nomorUrut] ?? 0;
          const pct = row.totalSah > 0 ? ((votes / row.totalSah) * 100).toFixed(1) : '0.0';
          const style = getCandidateStyle(cand.nomorUrut);
          return (
            <div key={cand.nomorUrut} className="flex items-center justify-between gap-3">
              <span className="font-sans text-slate-700 dark:text-sky-100 flex items-center gap-1.5 min-w-0">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: isDark ? style.darkColor : style.color }}
                />
                <span className="truncate">
                  {cand.nomorUrut}. {getShortCandidateName(cand.nama)}
                </span>
              </span>
              <strong style={{ color: isDark ? style.darkColor : style.color }}>
                {formatNumberID(votes)} ({pct}%)
              </strong>
            </div>
          );
        })}

        {row.unallocatedKompetitor > 0 && (
          <div className="flex justify-between gap-4 text-slate-600 dark:text-sky-200">
            <span className="font-sans">Belum Dirinci</span>
            <strong>{formatNumberID(row.unallocatedKompetitor)}</strong>
          </div>
        )}

        <div className="flex justify-between gap-4 pt-1 border-t border-slate-100 dark:border-[#1B3E78]">
          <span className="font-sans text-slate-600 dark:text-sky-200/85">Tidak Sah</span>
          <strong className="text-slate-700 dark:text-sky-100">{formatNumberID(row.suaraTidakSah)}</strong>
        </div>
        <div className="flex justify-between gap-4">
          <span className="font-sans text-slate-600 dark:text-sky-200/85">Partisipasi vs DPT</span>
          <strong className="text-slate-900 dark:text-[#EFF6FF]">{row.partisipasiPersen}%</strong>
        </div>
      </div>
    </div>
  );
};

const CandidateBarTooltip: React.FC<{
  active?: boolean;
  payload?: Array<{ payload?: CandidateAggregate & { isUnallocated?: boolean } }>;
  showProjection: boolean;
  isDark?: boolean;
}> = ({ active, payload, showProjection, isDark }) => {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;
  const style = getCandidateStyle(item.nomorUrut);

  return (
    <div className="rounded-xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#224E94] shadow-xl p-3.5 text-xs min-w-[230px]">
      <div className="flex items-center gap-2">
        <span
          className="w-2.5 h-2.5 rounded-full shrink-0"
          style={{ backgroundColor: item.color }}
        />
        <p className="font-display font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
          {item.isUnallocated ? item.nama : `No. ${item.nomorUrut} · ${item.nama}`}
        </p>
      </div>
      <div className="mt-2 pt-2 border-t border-slate-100 dark:border-[#1B3E78] space-y-1 font-mono tabular-nums">
        <div className="flex justify-between gap-4">
          <span className="font-sans text-slate-600 dark:text-sky-200/85">Perolehan Suara</span>
          <strong style={{ color: isDark && !item.isUnallocated ? style.darkColor : item.color }}>
            {formatNumberID(item.votes)} suara
          </strong>
        </div>
        <div className="flex justify-between gap-4">
          <span className="font-sans text-slate-600 dark:text-sky-200/85">Persentase Sah</span>
          <strong className="text-slate-900 dark:text-[#EFF6FF]">{item.pct}%</strong>
        </div>
        {showProjection && !item.isUnallocated && (
          <div className="flex justify-between gap-4 pt-1 border-t border-slate-100 dark:border-[#1B3E78]">
            <span className="font-sans text-emerald-700 dark:text-sky-300">Proyeksi Desa</span>
            <strong className="text-emerald-700 dark:text-sky-300">
              {formatNumberID(item.proyeksiDesa)} suara
            </strong>
          </div>
        )}
      </div>
    </div>
  );
};

const createEmptyCandidateStrings = (): Record<string, string> => {
  const map: Record<string, string> = {};
  E_VOTE_CANDIDATES.forEach((c) => {
    map[c.nomorUrut] = '';
  });
  return map;
};

export const QuickCountView: React.FC<QuickCountViewProps> = ({
  currentRole,
  loggedAccount,
  tpsResults,
  tpsConfigs = TPS_CONFIGS,
  dptList = [],
  eVoteBallots = [],
  onSaveTpsResult,
  onClearSingleTpsResult,
  onResetAllTpsResults,
  onNavigateToDpt,
  onOpenWilayahEditor,
  quickCountFieldOpen = false,
  onToggleQuickCountFieldOpen,
}) => {
  const isFullAccess =
    loggedAccount.assignedTps === 'SEMUA' && isFullAccessRole(currentRole);
  const isFieldInputOnly = !isFullAccess;
  const isTpsLockedToAccount = loggedAccount.assignedTps !== 'SEMUA';
  const inputSectionRef = useRef<HTMLElement | null>(null);

  const syncedRows = useMemo<SyncedTpsRow[]>(() => {
    return tpsConfigs.map((cfg) => {
      const res = tpsResults.find((r) => r.tps === cfg.nomor);
      const dptInTps = dptList.filter((d) => d.tps === cfg.nomor);
      const dptEntriesCount = dptInTps.length;
      const dptL = dptInTps.filter((d) => d.jenisKelamin === 'L').length;
      const dptP = dptInTps.filter((d) => d.jenisKelamin === 'P').length;
      const effectiveDpt = Math.max(cfg.dpt, dptEntriesCount);

      const ballotsInTps = eVoteBallots.filter((b) => b.tps === cfg.nomor);
      const eVotePerCalon: Record<string, number> = {};
      E_VOTE_CANDIDATES.forEach((cand) => {
        eVotePerCalon[cand.nomorUrut] = ballotsInTps.filter(
          (b) => b.candidateNomor === cand.nomorUrut
        ).length;
      });

      const perCalon: Record<string, number> = {};
      E_VOTE_CANDIDATES.forEach((cand) => {
        if (res?.suaraPerCalon) {
          perCalon[cand.nomorUrut] =
            res.suaraPerCalon[cand.nomorUrut] ??
            (cand.nomorUrut === CANDIDATE_INFO.nomorUrut ? res.suaraKita ?? 0 : 0);
        } else {
          perCalon[cand.nomorUrut] =
            cand.nomorUrut === CANDIDATE_INFO.nomorUrut ? res?.suaraKita ?? 0 : 0;
        }
      });

      const sumOtherCandidates = E_VOTE_CANDIDATES.filter(
        (c) => c.nomorUrut !== CANDIDATE_INFO.nomorUrut
      ).reduce((sum, c) => sum + (perCalon[c.nomorUrut] ?? 0), 0);

      const suaraKita = perCalon[CANDIDATE_INFO.nomorUrut] ?? res?.suaraKita ?? 0;
      const suaraKompetitor = res?.suaraPerCalon
        ? Math.max(res.suaraKompetitor ?? 0, sumOtherCandidates)
        : res?.suaraKompetitor ?? 0;
      const unallocatedKompetitor = Math.max(0, suaraKompetitor - sumOtherCandidates);
      const suaraTidakSah = res?.suaraTidakSah ?? 0;
      const totalSah = suaraKita + suaraKompetitor;
      const totalMasuk = totalSah + suaraTidakSah;
      const partisipasiPersen =
        effectiveDpt > 0 ? Number(((totalMasuk / effectiveDpt) * 100).toFixed(1)) : 0;
      const overDpt = effectiveDpt > 0 && totalMasuk > effectiveDpt;

      return {
        tps: cfg.nomor,
        shortName: cfg.nomor.replace('TPS ', 'T'),
        dusuns: cfg.dusuns,
        lokasi: cfg.lokasi,
        dptEntriesCount,
        dptL,
        dptP,
        effectiveDpt,
        eVoteTotal: ballotsInTps.length,
        eVotePerCalon,
        perCalon,
        calon01: perCalon['01'] ?? 0,
        calon02: perCalon['02'] ?? 0,
        calon03: perCalon['03'] ?? 0,
        calon04: perCalon['04'] ?? 0,
        calon05: perCalon['05'] ?? 0,
        unallocatedKompetitor,
        suaraKita,
        suaraKompetitor,
        suaraTidakSah,
        totalSah,
        totalMasuk,
        partisipasiPersen,
        overDpt,
        terlaporkan: Boolean(res?.terlaporkan),
        saksiNama: res?.saksiNama || '',
        catatan: res?.catatan || '',
        fotoC1Url: res?.fotoC1Url || null,
        fotoC1Nama: res?.fotoC1Nama || null,
        updatedAt: res?.updatedAt || null,
      };
    });
  }, [tpsConfigs, tpsResults, dptList, eVoteBallots]);

  const isMobile = useIsMobile();
  const { isDark } = useTheme();
  const [selectionMode, setSelectionMode] = useState<SelectionMode>('all');
  const [customSelectedTps, setCustomSelectedTps] = useState<string[]>(() =>
    tpsConfigs.map((t) => t.nomor)
  );
  const [activeInputTps, setActiveInputTps] = useState<string>(() =>
    loggedAccount.assignedTps !== 'SEMUA'
      ? loggedAccount.assignedTps
      : tpsConfigs[0]?.nomor || 'TPS 01'
  );
  const [chartViewMode, setChartViewMode] = useState<ChartViewMode>('per_candidate');
  const [confirmResetMode, setConfirmResetMode] = useState<'all' | string | null>(null);

  useEffect(() => {
    if (isTpsLockedToAccount) {
      if (activeInputTps !== loggedAccount.assignedTps) {
        setActiveInputTps(loggedAccount.assignedTps);
      }
      return;
    }
    if (!syncedRows.some((r) => r.tps === activeInputTps) && syncedRows[0]) {
      setActiveInputTps(syncedRows[0].tps);
    }
  }, [syncedRows, activeInputTps, isTpsLockedToAccount, loggedAccount.assignedTps]);

  const selectedRows = useMemo(() => {
    if (selectionMode === 'reported') {
      return syncedRows.filter((r) => r.terlaporkan);
    }
    if (selectionMode === 'custom') {
      const set = new Set(customSelectedTps);
      return syncedRows.filter((r) => set.has(r.tps));
    }
    return syncedRows;
  }, [syncedRows, selectionMode, customSelectedTps]);

  const selectedStats = useMemo(() => {
    const totalDptSemua = syncedRows.reduce((s, r) => s + r.effectiveDpt, 0);
    const totalDptTerpilih = selectedRows.reduce((s, r) => s + r.effectiveDpt, 0);
    const totalDptEntriesTerpilih = selectedRows.reduce((s, r) => s + r.dptEntriesCount, 0);
    const kita = selectedRows.reduce((s, r) => s + r.suaraKita, 0);
    const komp = selectedRows.reduce((s, r) => s + r.suaraKompetitor, 0);
    const unallocatedKompetitor = selectedRows.reduce(
      (s, r) => s + r.unallocatedKompetitor,
      0
    );
    const tidakSah = selectedRows.reduce((s, r) => s + r.suaraTidakSah, 0);
    const totalSah = kita + komp;
    const totalMasuk = totalSah + tidakSah;
    const reportedInSelection = selectedRows.filter((r) => r.terlaporkan).length;
    const reportedGlobal = syncedRows.filter((r) => r.terlaporkan).length;
    const overDptCount = selectedRows.filter((r) => r.overDpt).length;

    const partisipasiPersen =
      totalDptTerpilih > 0
        ? Number(((totalMasuk / totalDptTerpilih) * 100).toFixed(1))
        : 0;
    const sisaDpt = totalDptTerpilih > 0 ? Math.max(0, totalDptTerpilih - totalMasuk) : 0;
    const cakupanDptDesa =
      totalDptSemua > 0 ? Number(((totalDptTerpilih / totalDptSemua) * 100).toFixed(1)) : 0;

    const estimasiTotalSuaraSahDesa =
      totalDptTerpilih > 0 && totalDptSemua > 0 && totalMasuk > 0
        ? Math.round((totalSah / totalDptTerpilih) * totalDptSemua)
        : totalSah;

    const rawTotals = E_VOTE_CANDIDATES.map((cand) => {
      const votes = selectedRows.reduce(
        (s, r) => s + (r.perCalon[cand.nomorUrut] ?? 0),
        0
      );
      const pct = totalSah > 0 ? Number(((votes / totalSah) * 100).toFixed(1)) : 0;
      const proyeksiDesa = Math.round((pct / 100) * estimasiTotalSuaraSahDesa);
      return {
        nomorUrut: cand.nomorUrut,
        nama: cand.nama,
        shortName: getShortCandidateName(cand.nama),
        axisLabel: `${cand.nomorUrut}. ${getShortCandidateName(cand.nama)}`,
        votes,
        pct,
        proyeksiDesa,
        color: getCandidateStyle(cand.nomorUrut).color,
      };
    });

    const sortedVoteCounts = [...rawTotals].sort((a, b) => b.votes - a.votes);
    const maxVotes = sortedVoteCounts[0]?.votes ?? 0;
    const candidateTotals: CandidateAggregate[] = rawTotals.map((c) => {
      const rank =
        c.votes > 0
          ? sortedVoteCounts.findIndex((item) => item.votes === c.votes) + 1
          : 0;
      return {
        ...c,
        isLeading: maxVotes > 0 && c.votes === maxVotes,
        rank,
      };
    });

    const unallocatedPct =
      totalSah > 0 ? Number(((unallocatedKompetitor / totalSah) * 100).toFixed(1)) : 0;

    return {
      tpsTerpilihCount: selectedRows.length,
      totalTpsSemua: syncedRows.length,
      reportedInSelection,
      reportedGlobal,
      overDptCount,
      totalDptTerpilih,
      totalDptEntriesTerpilih,
      unallocatedKompetitor,
      unallocatedPct,
      tidakSah,
      totalSah,
      totalMasuk,
      partisipasiPersen,
      sisaDpt,
      cakupanDptDesa,
      candidateTotals,
    };
  }, [syncedRows, selectedRows]);

  const candidateChartData = useMemo(() => {
    const items: Array<CandidateAggregate & { isUnallocated?: boolean }> = [
      ...selectedStats.candidateTotals,
    ];
    if (selectedStats.unallocatedKompetitor > 0) {
      items.push({
        nomorUrut: 'XX',
        nama: 'Belum Dirinci',
        shortName: 'Belum Dirinci',
        axisLabel: 'Belum Dirinci',
        votes: selectedStats.unallocatedKompetitor,
        pct: selectedStats.unallocatedPct,
        proyeksiDesa: 0,
        color: '#64748B',
        isLeading: false,
        rank: 0,
        isUnallocated: true,
      });
    }
    return items;
  }, [selectedStats]);

  const activeRow = useMemo(
    () => syncedRows.find((r) => r.tps === activeInputTps) || syncedRows[0],
    [syncedRows, activeInputTps]
  );

  const [candidateInputs, setCandidateInputs] = useState<Record<string, string>>(
    createEmptyCandidateStrings
  );
  const [inputTidakSah, setInputTidakSah] = useState('');
  const [inputSaksi, setInputSaksi] = useState('');
  const [inputCatatan, setInputCatatan] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!activeRow) return;
    if (isFieldInputOnly || !activeRow.terlaporkan) {
      setCandidateInputs(createEmptyCandidateStrings());
      setInputTidakSah('');
      setInputSaksi('');
      setInputCatatan('');
      setFormError(null);
      return;
    }
    const nextMap: Record<string, string> = {};
    E_VOTE_CANDIDATES.forEach((c) => {
      const val = activeRow.perCalon[c.nomorUrut] ?? 0;
      nextMap[c.nomorUrut] = val > 0 ? String(val) : '';
    });
    setCandidateInputs(nextMap);
    setInputTidakSah(activeRow.suaraTidakSah > 0 ? String(activeRow.suaraTidakSah) : '');
    setInputSaksi(activeRow.saksiNama || '');
    setInputCatatan(activeRow.catatan || '');
    setFormError(null);
  }, [
    isFieldInputOnly,
    activeRow?.tps,
    activeRow?.terlaporkan,
    activeRow?.calon01,
    activeRow?.calon02,
    activeRow?.calon03,
    activeRow?.calon04,
    activeRow?.calon05,
    activeRow?.suaraTidakSah,
    activeRow?.saksiNama,
    activeRow?.catatan,
  ]);

  const draftPerCalon = useMemo(() => {
    const map: Record<string, number> = {};
    E_VOTE_CANDIDATES.forEach((c) => {
      map[c.nomorUrut] = Math.max(0, Number(candidateInputs[c.nomorUrut]) || 0);
    });
    return map;
  }, [candidateInputs]);

  const draftKita = draftPerCalon[CANDIDATE_INFO.nomorUrut] ?? 0;
  const draftKomp = E_VOTE_CANDIDATES.filter(
    (c) => c.nomorUrut !== CANDIDATE_INFO.nomorUrut
  ).reduce((sum, c) => sum + (draftPerCalon[c.nomorUrut] ?? 0), 0);
  const draftTidakSah = Math.max(0, Number(inputTidakSah) || 0);
  const draftSah = draftKita + draftKomp;
  const draftTotal = draftSah + draftTidakSah;
  const draftOverDpt = Boolean(
    activeRow && activeRow.effectiveDpt > 0 && draftTotal > activeRow.effectiveDpt
  );
  const draftPartisipasi =
    activeRow && activeRow.effectiveDpt > 0
      ? Number(((draftTotal / activeRow.effectiveDpt) * 100).toFixed(1))
      : 0;

  const toggleTpsInCustom = (tpsNomor: string) => {
    setSelectionMode('custom');
    setCustomSelectedTps((prev) => {
      const base = selectionMode === 'custom' ? prev : syncedRows.map((r) => r.tps);
      if (base.includes(tpsNomor)) {
        return base.filter((x) => x !== tpsNomor);
      }
      return [...base, tpsNomor];
    });
  };

  const adjustCandidateDraft = (nomorUrut: string, delta: number) => {
    setFormError(null);
    setSavedNotice(null);
    setCandidateInputs((prev) => {
      const current = Math.max(0, Number(prev[nomorUrut]) || 0);
      const next = Math.max(0, current + delta);
      return {
        ...prev,
        [nomorUrut]: next > 0 ? String(next) : '',
      };
    });
  };

  const adjustTidakSahDraft = (delta: number) => {
    setFormError(null);
    setSavedNotice(null);
    const next = Math.max(0, draftTidakSah + delta);
    setInputTidakSah(next > 0 ? String(next) : '');
  };

  const handleResetDraft = () => {
    setCandidateInputs(createEmptyCandidateStrings());
    setInputTidakSah('');
    setFormError(null);
    setSavedNotice(null);
  };

  const handlePullEVotingForTps = () => {
    if (!activeRow) return;
    const nextMap: Record<string, string> = {};
    E_VOTE_CANDIDATES.forEach((c) => {
      const val = activeRow.eVotePerCalon[c.nomorUrut] ?? 0;
      nextMap[c.nomorUrut] = val > 0 ? String(val) : '';
    });
    setCandidateInputs(nextMap);
    setInputTidakSah('');
    setInputCatatan(
      `Disinkronkan dari ${activeRow.eVoteTotal} suara E-Voting semua calon di ${activeRow.tps}.`
    );
    setFormError(null);
    setSavedNotice(null);
  };

  const handleSaveQuickCount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRow) return;
    if (draftTotal === 0) {
      setFormError('Masukkan minimal 1 suara pada salah satu calon atau suara tidak sah.');
      return;
    }
    if (activeRow.effectiveDpt > 0 && draftTotal > activeRow.effectiveDpt) {
      setFormError(
        `Total suara (${formatNumberID(draftTotal)}) melebihi DPT ${activeRow.tps} (${formatNumberID(
          activeRow.effectiveDpt
        )} pemilih).`
      );
      return;
    }

    onSaveTpsResult(activeRow.tps, {
      suaraKita: draftKita,
      suaraKompetitor: draftKomp,
      suaraTidakSah: draftTidakSah,
      suaraPerCalon: draftPerCalon,
      saksiNama: inputSaksi.trim() || loggedAccount.namaKetua,
      catatan:
        inputCatatan.trim() ||
        `Quick Count semua calon ${activeRow.tps} tersinkron DPT (${formatNumberID(activeRow.effectiveDpt)} pemilih).`,
      fotoC1Url: activeRow.fotoC1Url,
      fotoC1Nama: activeRow.fotoC1Nama,
    });

    setFormError(null);
    if (isFieldInputOnly) {
      setCandidateInputs(createEmptyCandidateStrings());
      setInputTidakSah('');
      setInputCatatan('');
      setSavedNotice(
        `Suara ${activeRow.tps} berhasil dikirim ke Posko Pusat. Hasil perolehan suara hanya tampil di dashboard Admin & Calon Kades.`
      );
    } else {
      setSavedNotice(
        `Perolehan suara semua calon di ${activeRow.tps} berhasil disimpan & disinkronkan.`
      );
    }
    window.setTimeout(() => setSavedNotice(null), 4500);
  };

  const handleSelectAndFocusTps = (tpsNomor: string) => {
    setActiveInputTps(tpsNomor);
    if (selectionMode === 'custom' && !customSelectedTps.includes(tpsNomor)) {
      setCustomSelectedTps((prev) => [...prev, tpsNomor]);
    }
    inputSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const showProjection =
    selectedStats.tpsTerpilihCount < selectedStats.totalTpsSemua &&
    selectedStats.totalMasuk > 0;
  const hasAnyUnallocated = selectedRows.some((r) => r.unallocatedKompetitor > 0);

  const renderInputCard = (standalone: boolean) => (
    <section
      ref={inputSectionRef}
      aria-label="Form Input Perolehan Suara Semua Calon"
      className={`${
        standalone ? 'w-full max-w-2xl mx-auto' : 'lg:col-span-5'
      } rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs p-5 sm:p-6 space-y-4 scroll-mt-20`}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-base sm:text-lg font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
            Input Perolehan Suara Semua Calon (01–05)
          </h2>
          <p className="text-xs text-slate-600 dark:text-sky-200/85 mt-0.5">
            {isFieldInputOnly
              ? 'Isi jumlah perolehan suara seluruh calon hasil penghitungan di TPS Anda sebagai Saksi TPS, lalu kirim ke Posko Pusat.'
              : 'Sumber resmi dari inputan Saksi TPS & dokumen C1 (bukan dari pendataan door-to-door); otomatis tervalidasi terhadap DPT.'}
          </p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {!isFieldInputOnly && isFullAccess && activeRow?.terlaporkan && onClearSingleTpsResult && (
            <button
              type="button"
              onClick={() => setConfirmResetMode(activeRow.tps)}
              title={`Kosongkan data ${activeRow.tps} di Firestore`}
              className="min-h-[32px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-200 dark:border-rose-600/60 bg-rose-50/70 dark:bg-rose-950/60 text-[11px] font-semibold text-rose-700 dark:text-rose-200 hover:bg-rose-100 dark:hover:bg-rose-900/70"
            >
              <Trash2 className="w-3 h-3" />
              Kosongkan TPS
            </button>
          )}
          <button
            type="button"
            onClick={handleResetDraft}
            title="Kosongkan form draft"
            className="min-h-[32px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-[#285DAD] dark:bg-[#0E2854] text-[11px] font-semibold text-slate-600 dark:text-sky-200 hover:bg-slate-50 dark:hover:bg-[#13356E]"
          >
            <RotateCcw className="w-3 h-3" />
            Reset
          </button>
        </div>
      </div>

      {activeRow && (
        <form onSubmit={handleSaveQuickCount} className="space-y-4">
          <div>
            <label htmlFor="qc-tps-select" className="block text-xs font-semibold text-slate-700 dark:text-sky-200 mb-1">
              {isTpsLockedToAccount ? 'TPS Tugas Anda (Terkunci)' : 'Pilih TPS yang Diinput'}
            </label>
            {isTpsLockedToAccount ? (
              <div className="w-full min-h-[42px] rounded-xl border border-sky-200 dark:border-[#224E94] bg-[#F5F9FC] dark:bg-[#0E2854] px-3 py-2 text-sm font-semibold text-[#0B3D70] dark:text-[#EFF6FF] flex items-center justify-between gap-2">
                <span>
                  {activeRow.tps} — {activeRow.dusuns.join(' & ')}
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-mono text-slate-600 dark:text-sky-200 shrink-0">
                  <Lock className="w-3.5 h-3.5 text-[#0B4A82] dark:text-sky-300" />
                  DPT {formatNumberID(activeRow.effectiveDpt)}
                </span>
              </div>
            ) : (
              <select
                id="qc-tps-select"
                value={activeRow.tps}
                onChange={(e) => setActiveInputTps(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-sky-200 dark:border-[#224E94] bg-[#F5F9FC] dark:bg-[#0E2854] px-3 text-sm font-semibold text-[#0B3D70] dark:text-[#EFF6FF] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A82] dark:focus-visible:ring-sky-500"
              >
                {syncedRows.map((r) => (
                  <option key={r.tps} value={r.tps}>
                    {r.tps} — {r.dusuns.join(' & ')} (DPT: {formatNumberID(r.effectiveDpt)})
                  </option>
                ))}
              </select>
            )}
          </div>

          {isFieldInputOnly && activeRow.terlaporkan && (
            <div className="rounded-xl bg-sky-50 dark:bg-[#102E60] border border-sky-200 dark:border-blue-700/60 px-3.5 py-2.5 text-xs text-[#0B3D70] dark:text-sky-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-sky-300 shrink-0" />
              <span>
                Laporan {activeRow.tps} sudah tercatat masuk ({formatRelativeTimeID(activeRow.updatedAt)}). Pengiriman baru akan memperbarui data di Posko Pusat.
              </span>
            </div>
          )}

          {/* Synchronized DPT Capacity Strip (without leaking results in field mode) */}
          <div className="rounded-xl bg-[#F5F9FC] dark:bg-[#0E2854] border border-sky-100 dark:border-[#224E94] p-3.5 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[#0B3D70] dark:text-[#EFF6FF] flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-emerald-600 dark:text-sky-400" />
                Validasi Kapasitas DPT {activeRow.tps}
              </span>
              <span className="font-mono font-bold text-[#0B3D70] dark:text-sky-200 tabular-nums">
                {formatNumberID(activeRow.effectiveDpt)} Pemilih
              </span>
            </div>
            {!isFieldInputOnly && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-sky-200/80 tabular-nums">
                <span>
                  DPT Terdaftar: <strong>{formatNumberID(activeRow.dptEntriesCount)}</strong> (L:{' '}
                  {activeRow.dptL} / P: {activeRow.dptP})
                </span>
                <span>
                  Sumber Saksi:{' '}
                  <strong className={activeRow.terlaporkan ? 'text-emerald-700 dark:text-sky-300' : 'text-slate-600 dark:text-sky-200/80'}>
                    {activeRow.terlaporkan
                      ? `${activeRow.saksiNama || 'Saksi TPS'}${activeRow.fotoC1Nama ? ' · C1 Terlampir' : ''}`
                      : 'Menunggu input Saksi TPS'}
                  </strong>
                </span>
              </div>
            )}
            <div className="h-2 rounded-full bg-slate-200 dark:bg-[#071834] overflow-hidden">
              <div
                style={{
                  width: `${Math.min(100, draftPartisipasi)}%`,
                }}
                className={`h-full rounded-full transition-all ${
                  draftOverDpt ? 'bg-rose-600' : 'bg-emerald-600 dark:bg-blue-600'
                }`}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
              <span className={draftOverDpt ? 'text-rose-700 dark:text-rose-300 font-bold' : 'text-slate-600 dark:text-sky-200/85'}>
                Total Diinput: {formatNumberID(draftTotal)} /{' '}
                {formatNumberID(activeRow.effectiveDpt)}
              </span>
              {!isFieldInputOnly && (
                <span className="font-semibold text-[#0B3D70] dark:text-sky-200">
                  Partisipasi {draftPartisipasi}%
                </span>
              )}
            </div>
          </div>

          {!isFieldInputOnly && activeRow.eVoteTotal > 0 && (
            <div className="rounded-xl bg-emerald-50/70 dark:bg-blue-950/60 border border-emerald-200 dark:border-blue-700/60 p-3 flex items-center justify-between gap-2 text-xs">
              <div className="min-w-0">
                <p className="font-semibold text-emerald-900 dark:text-sky-200 flex items-center gap-1.5">
                  <Vote className="w-3.5 h-3.5 text-emerald-600 dark:text-sky-300 shrink-0" />
                  <span>Tersedia {formatNumberID(activeRow.eVoteTotal)} suara E-Voting</span>
                </p>
                <p className="text-[11px] text-emerald-800/90 dark:text-sky-300/90 tabular-nums truncate">
                  {E_VOTE_CANDIDATES.map(
                    (c) => `No.${c.nomorUrut}: ${activeRow.eVotePerCalon[c.nomorUrut] ?? 0}`
                  ).join(' · ')}
                </p>
              </div>
              <button
                type="button"
                onClick={handlePullEVotingForTps}
                className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 dark:bg-blue-600 text-white text-[11px] font-bold hover:bg-emerald-700 dark:hover:bg-blue-500 shrink-0"
              >
                <RefreshCw className="w-3 h-3" />
                Tarik E-Voting
              </button>
            </div>
          )}

          {!isFieldInputOnly && activeRow.unallocatedKompetitor > 0 && (
            <div className="rounded-xl bg-amber-50 dark:bg-[#1B2336]/90 border border-amber-200 dark:border-amber-600/50 p-3 text-[11px] text-amber-900 dark:text-amber-200">
              TPS ini masih memiliki <strong>{formatNumberID(activeRow.unallocatedKompetitor)} suara</strong> calon lain yang belum dirinci. Silakan isi ke Calon No. 01, 02, 04, atau 05 lalu klik Simpan.
            </div>
          )}

          {formError && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/70 border border-rose-200 dark:border-rose-700/60 text-xs text-rose-800 dark:text-rose-200">
              <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          {savedNotice && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-emerald-50 dark:bg-blue-950/75 border border-emerald-200 dark:border-blue-700/60 text-xs text-emerald-900 dark:text-sky-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-sky-300 shrink-0 mt-0.5" />
              <span>{savedNotice}</span>
            </div>
          )}

          {/* Uniform Vote Inputs for All 5 Candidates */}
          <div className="space-y-2.5">
            {E_VOTE_CANDIDATES.map((cand) => {
              const style = getCandidateStyle(cand.nomorUrut);
              const votes = draftPerCalon[cand.nomorUrut] ?? 0;
              const pct =
                draftSah > 0 ? `${((votes / draftSah) * 100).toFixed(1)}%` : '0%';

              return (
                <div
                  key={cand.nomorUrut}
                  className={`rounded-xl border p-3 space-y-2 ${style.border} ${style.softBg}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor={`qc-cand-${cand.nomorUrut}`}
                      className={`text-xs font-bold flex items-center gap-1.5 min-w-0 ${style.text}`}
                    >
                      <span
                        className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono font-bold text-white shrink-0 ${style.badgeBg}`}
                      >
                        No. {cand.nomorUrut}
                      </span>
                      <span className="truncate">{cand.nama}</span>
                    </label>
                    {!isFieldInputOnly && (
                      <span
                        className="font-mono text-xs font-bold tabular-nums shrink-0"
                        style={{ color: isDark ? style.darkColor : style.color }}
                      >
                        {pct}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => adjustCandidateDraft(cand.nomorUrut, -1)}
                      aria-label={`Kurangi 1 suara ${cand.nama}`}
                      className="min-h-[38px] px-2 rounded-lg border border-slate-300 dark:border-[#285DAD] bg-white dark:bg-[#091C3D] text-slate-700 dark:text-sky-100 hover:bg-slate-100 dark:hover:bg-[#13356E] shrink-0"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <input
                      id={`qc-cand-${cand.nomorUrut}`}
                      type="number"
                      min={0}
                      max={activeRow.effectiveDpt > 0 ? activeRow.effectiveDpt : undefined}
                      placeholder="0"
                      value={candidateInputs[cand.nomorUrut] ?? ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCandidateInputs((prev) => ({
                          ...prev,
                          [cand.nomorUrut]: val,
                        }));
                        setFormError(null);
                        setSavedNotice(null);
                      }}
                      className="flex-1 min-w-0 min-h-[38px] rounded-lg border border-slate-300 dark:border-[#285DAD] bg-white dark:bg-[#091C3D] px-2.5 text-sm font-mono font-bold text-slate-900 dark:text-[#EFF6FF] dark:placeholder:text-sky-400/50 text-center"
                    />
                    <button
                      type="button"
                      onClick={() => adjustCandidateDraft(cand.nomorUrut, 1)}
                      className={`min-h-[38px] px-2.5 rounded-lg text-white text-xs font-bold inline-flex items-center gap-0.5 hover:opacity-90 shrink-0 ${style.badgeBg}`}
                    >
                      <Plus className="w-3 h-3" />1
                    </button>
                    <button
                      type="button"
                      onClick={() => adjustCandidateDraft(cand.nomorUrut, 10)}
                      className="min-h-[38px] px-2.5 rounded-lg bg-[#0B3D70] dark:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-0.5 hover:bg-[#093461] dark:hover:bg-blue-600 shrink-0"
                    >
                      <Plus className="w-3 h-3" />10
                    </button>
                  </div>
                </div>
              );
            })}

            <div className="rounded-xl border border-slate-200 dark:border-[#224E94] bg-slate-50/70 dark:bg-[#0E2854] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="qc-tidaksah" className="text-xs font-bold text-slate-700 dark:text-sky-200">
                  Suara Tidak Sah
                </label>
                {!isFieldInputOnly && (
                  <span className="text-[11px] text-slate-500 dark:text-sky-300/80 font-mono tabular-nums">
                    Total Sah: {formatNumberID(draftSah)}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => adjustTidakSahDraft(-1)}
                  aria-label="Kurangi 1 suara tidak sah"
                  className="min-h-[38px] px-2 rounded-lg border border-slate-300 dark:border-[#285DAD] bg-white dark:bg-[#091C3D] text-slate-700 dark:text-sky-100 hover:bg-slate-100 dark:hover:bg-[#13356E] shrink-0"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <input
                  id="qc-tidaksah"
                  type="number"
                  min={0}
                  max={activeRow.effectiveDpt > 0 ? activeRow.effectiveDpt : undefined}
                  placeholder="0"
                  value={inputTidakSah}
                  onChange={(e) => {
                    setInputTidakSah(e.target.value);
                    setFormError(null);
                  }}
                  className="flex-1 min-w-0 min-h-[38px] rounded-lg border border-slate-300 dark:border-[#285DAD] bg-white dark:bg-[#091C3D] px-2.5 text-sm font-mono font-bold text-slate-900 dark:text-[#EFF6FF] dark:placeholder:text-sky-400/50 text-center"
                />
                <button
                  type="button"
                  onClick={() => adjustTidakSahDraft(1)}
                  className="min-h-[38px] px-2.5 rounded-lg bg-slate-700 dark:bg-[#13356E] border border-transparent dark:border-[#285DAD] text-white dark:text-sky-100 text-xs font-bold hover:bg-slate-800 dark:hover:bg-[#184185] shrink-0"
                >
                  +1
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="qc-saksi" className="block text-xs font-semibold text-slate-700 dark:text-sky-200 mb-1">
                Petugas / Saksi TPS
              </label>
              <input
                id="qc-saksi"
                type="text"
                value={inputSaksi}
                onChange={(e) => setInputSaksi(e.target.value)}
                placeholder="Nama petugas TPS"
                className="w-full min-h-[40px] rounded-xl border border-slate-300 dark:border-[#224E94] dark:bg-[#0E2854] dark:text-[#EFF6FF] dark:placeholder:text-sky-400/60 px-3 text-xs sm:text-sm"
              />
            </div>
            <div>
              <label htmlFor="qc-catatan" className="block text-xs font-semibold text-slate-700 dark:text-sky-200 mb-1">
                Catatan Hitung Cepat
              </label>
              <input
                id="qc-catatan"
                type="text"
                value={inputCatatan}
                onChange={(e) => setInputCatatan(e.target.value)}
                placeholder="Opsional..."
                className="w-full min-h-[40px] rounded-xl border border-slate-300 dark:border-[#224E94] dark:bg-[#0E2854] dark:text-[#EFF6FF] dark:placeholder:text-sky-400/60 px-3 text-xs sm:text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={draftOverDpt}
            className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0B3D70] to-[#059669] dark:from-blue-600 dark:to-sky-700 text-white text-sm font-bold hover:opacity-95 disabled:opacity-50 transition-opacity shadow-xs"
          >
            <Send className="w-4 h-4" />
            <span>
              {isFieldInputOnly
                ? `Kirim Suara Quick Count (${activeRow.tps})`
                : `Simpan Suara Semua Calon (${activeRow.tps})`}
            </span>
          </button>
        </form>
      )}
    </section>
  );

  if (isFieldInputOnly && !quickCountFieldOpen) {
    return (
      <div className="max-w-2xl mx-auto">
        <section className="rounded-2xl bg-white dark:bg-[#091C3D] border border-amber-200 dark:border-amber-600/50 shadow-xs p-6 sm:p-8 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-[#1B2336] border border-amber-200 dark:border-amber-600/50 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6 text-amber-700 dark:text-amber-300" />
          </div>
          <h1 className="font-display text-lg sm:text-xl font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
            Penginputan Quick Count Ditutup Sementara
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-sky-200/85 leading-relaxed max-w-lg mx-auto">
            Menu penginputan <strong>Quick Count</strong> untuk akun <strong>Saksi TPS</strong> saat ini sedang dinonaktifkan sementara oleh Admin Posko. Gunakan menu <strong>Saksi TPS</strong> atau tunggu hingga diaktifkan kembali oleh Admin.
          </p>
        </section>
      </div>
    );
  }

  if (isFieldInputOnly) {
    return (
      <div className="space-y-5">
        <div className="max-w-2xl mx-auto space-y-2">
          <div className="flex items-center gap-2">
            <BarChart2 className="w-5 h-5 text-emerald-600 dark:text-sky-400 shrink-0" />
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
              Menu Input Suara Quick Count Saksi TPS
            </h1>
          </div>
          <div className="rounded-xl bg-sky-50 dark:bg-[#102E60] border border-sky-200 dark:border-[#224E94] px-4 py-3 flex items-start gap-2.5 text-xs text-[#0B3D70] dark:text-sky-100">
            <Lock className="w-4 h-4 text-[#0B4A82] dark:text-sky-300 shrink-0 mt-0.5" />
            <span>
              <strong>Akses Saksi TPS ({loggedAccount.namaTim}):</strong> Anda menginput perolehan suara hasil penghitungan resmi di TPS Anda ke Posko Pusat (terpisah dari pendataan door-to-door). Rekap hasil keseluruhan hanya ditampilkan pada dashboard Admin dan Calon Kades.
            </span>
          </div>
        </div>

        {renderInputCard(true)}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <BarChart2 className="w-5 h-5 text-emerald-600 dark:text-sky-400 shrink-0" />
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
              Quick Count &amp; Real Count Saksi TPS (Tersinkron DPT)
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-sky-200/85 mt-1">
            Data Quick Count dan Real Count seluruh calon (No. Urut 01 – 05) bersumber langsung dari <strong>inputan Saksi TPS &amp; C1</strong> (bukan dari pendataan door-to-door) dan tervalidasi otomatis dengan data <strong>DPT 2027</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
          <button
            type="button"
            onClick={() =>
              inputSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            }
            className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 dark:bg-blue-600 text-white text-xs font-bold hover:bg-emerald-700 dark:hover:bg-blue-500 transition-colors shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            Input Suara Semua Calon
          </button>
          {onNavigateToDpt && (
            <button
              type="button"
              onClick={onNavigateToDpt}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-sky-200 dark:border-[#285DAD] bg-white dark:bg-[#13356E] text-[#0B3D70] dark:text-sky-100 text-xs font-semibold hover:bg-sky-50 dark:hover:bg-[#184185] transition-colors"
            >
              <Database className="w-3.5 h-3.5 text-emerald-600 dark:text-sky-400" />
              Sinkron DPT ({formatNumberID(dptList.length)})
            </button>
          )}
          {isFullAccess && onResetAllTpsResults && (
            <button
              type="button"
              onClick={() => setConfirmResetMode('all')}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-200 dark:border-rose-600/60 bg-rose-50/70 dark:bg-rose-950/60 text-rose-700 dark:text-rose-200 text-xs font-semibold hover:bg-rose-100 dark:hover:bg-rose-900/70 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {selectedStats.reportedGlobal > 0
                ? `Kosongkan Input TPS (${selectedStats.reportedGlobal})`
                : 'Kosongkan Input TPS'}
            </button>
          )}
          {isFullAccess && onOpenWilayahEditor && (
            <button
              type="button"
              onClick={onOpenWilayahEditor}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-sky-200 dark:border-[#285DAD] bg-white dark:bg-[#13356E] text-[#0B3D70] dark:text-sky-100 text-xs font-semibold hover:bg-sky-50 dark:hover:bg-[#184185] transition-colors"
            >
              <Layers className="w-3.5 h-3.5" />
              Atur TPS &amp; DPT
            </button>
          )}
        </div>
      </div>

      {/* Admin Control for Field Quick Count Input */}
      {isFullAccess && onToggleQuickCountFieldOpen && (
        <section
          aria-label="Kontrol Akses Quick Count Saksi TPS"
          className={`rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs ${
            quickCountFieldOpen
              ? 'bg-emerald-50/70 dark:bg-blue-950/70 border-emerald-200 dark:border-blue-700/60'
              : 'bg-amber-50/75 dark:bg-[#1B2336]/90 border-amber-200 dark:border-amber-600/50'
          }`}
        >
          <div className="space-y-0.5">
            <p className="font-display text-sm font-bold text-[#0B3D70] dark:text-[#EFF6FF] flex items-center gap-2">
              <Lock className={`w-4 h-4 shrink-0 ${quickCountFieldOpen ? 'text-emerald-600 dark:text-sky-400' : 'text-amber-700 dark:text-amber-300'}`} />
              <span>
                Menu Quick Count Akun Saksi TPS:{' '}
                <strong className={quickCountFieldOpen ? 'text-emerald-700 dark:text-sky-300' : 'text-amber-800 dark:text-amber-300'}>
                  {quickCountFieldOpen ? 'Aktif (Dibuka)' : 'Ditutup Sementara'}
                </strong>
              </span>
            </p>
            <p className="text-xs text-slate-600 dark:text-sky-200/85">
              {quickCountFieldOpen
                ? 'Hanya akun Saksi TPS (serta Admin & Calon Kades) yang dapat mengirim input suara Quick Count. Akun Kordus & Relawan khusus pendataan door-to-door.'
                : 'Penginputan Quick Count via menu ini untuk akun Saksi TPS ditutup sementara; akun Kordus & Relawan tetap khusus pendataan pemilih door-to-door.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onToggleQuickCountFieldOpen(!quickCountFieldOpen)}
            className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
              quickCountFieldOpen
                ? 'bg-white dark:bg-[#13356E] border border-amber-300 dark:border-amber-500/60 text-amber-900 dark:text-amber-200 hover:bg-amber-50 dark:hover:bg-[#184185]'
                : 'bg-emerald-600 dark:bg-blue-600 text-white hover:bg-emerald-700 dark:hover:bg-blue-500 shadow-xs'
            }`}
          >
            {quickCountFieldOpen
              ? 'Tutup Sementara Quick Count Saksi'
              : 'Aktifkan Quick Count Saksi TPS'}
          </button>
        </section>
      )}

      {/* TPS Selector Strip ("TPS yang terpilih") */}
      <section
        aria-label="Pemilihan TPS untuk Quick Count"
        className="rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs p-4 sm:p-5 space-y-3.5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-sm sm:text-base font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
              Filter &amp; Pilih TPS Hitung Cepat
            </h2>
            <p className="text-xs text-slate-600 dark:text-sky-200/85 mt-0.5">
              Menampilkan{' '}
              <strong className="text-[#0B3D70] dark:text-[#EFF6FF]">
                {selectedStats.tpsTerpilihCount} dari {selectedStats.totalTpsSemua} TPS
              </strong>{' '}
              · Total DPT terpilih:{' '}
              <strong className="text-[#0B3D70] dark:text-[#EFF6FF] tabular-nums">
                {formatNumberID(selectedStats.totalDptTerpilih)} pemilih
              </strong>{' '}
              ({selectedStats.cakupanDptDesa}% DPT desa)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[#F5F9FC] dark:bg-[#0E2854] border border-sky-100 dark:border-[#224E94] self-start sm:self-auto">
            <button
              type="button"
              onClick={() => {
                setSelectionMode('all');
                setCustomSelectedTps(syncedRows.map((r) => r.tps));
              }}
              className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                selectionMode === 'all'
                  ? 'bg-[#0B3D70] dark:bg-blue-600 text-white'
                  : 'text-slate-700 dark:text-sky-200 hover:text-[#0B3D70] dark:hover:text-white'
              }`}
            >
              Semua TPS ({syncedRows.length})
            </button>
            <button
              type="button"
              onClick={() => setSelectionMode('reported')}
              className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                selectionMode === 'reported'
                  ? 'bg-emerald-600 dark:bg-blue-600 text-white'
                  : 'text-slate-700 dark:text-sky-200 hover:text-[#0B3D70] dark:hover:text-white'
              }`}
            >
              TPS Masuk ({selectedStats.reportedGlobal})
            </button>
            <button
              type="button"
              onClick={() => setSelectionMode('custom')}
              className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                selectionMode === 'custom'
                  ? 'bg-[#0284C7] dark:bg-blue-600 text-white'
                  : 'text-slate-700 dark:text-sky-200 hover:text-[#0B3D70] dark:hover:text-white'
              }`}
            >
              Pilih TPS ({selectionMode === 'custom' ? customSelectedTps.length : syncedRows.length})
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {syncedRows.map((row) => {
            const isSelected =
              selectionMode === 'all' ||
              (selectionMode === 'reported' && row.terlaporkan) ||
              (selectionMode === 'custom' && customSelectedTps.includes(row.tps));
            const isActiveInput = row.tps === activeInputTps;

            return (
              <button
                key={row.tps}
                type="button"
                onClick={() => {
                  toggleTpsInCustom(row.tps);
                  setActiveInputTps(row.tps);
                }}
                title={`${row.tps} · ${row.dusuns.join(' & ')} · DPT ${formatNumberID(row.effectiveDpt)}`}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-left transition-colors flex items-center gap-2 ${
                  isSelected
                    ? isActiveInput
                      ? 'bg-[#0B3D70] dark:bg-blue-600 text-white border-[#0B3D70] dark:border-sky-500'
                      : 'bg-sky-50 dark:bg-[#102E60] text-[#0B3D70] dark:text-[#EFF6FF] border-[#0B4A82]/50 dark:border-sky-500/50 hover:bg-sky-100/70 dark:hover:bg-[#13356E]'
                    : 'bg-white dark:bg-[#071834] text-slate-500 dark:text-sky-300/70 border-slate-200 dark:border-[#1B3E78] hover:border-sky-200 dark:hover:border-[#285DAD] hover:text-slate-800 dark:hover:text-sky-100'
                }`}
              >
                <span
                  className={`w-4 h-4 rounded-md flex items-center justify-center border shrink-0 ${
                    isSelected
                      ? isActiveInput
                        ? 'bg-emerald-400 dark:bg-sky-400 border-emerald-400 dark:border-sky-400 text-[#093461]'
                        : 'bg-emerald-600 dark:bg-blue-600 border-emerald-600 dark:border-blue-600 text-white'
                      : 'border-slate-300 dark:border-[#285DAD] bg-white dark:bg-[#0E2854]'
                  }`}
                >
                  {isSelected && <Check className="w-3 h-3" />}
                </span>
                <span className="text-xs font-bold whitespace-nowrap">{row.tps}</span>
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    isSelected && isActiveInput ? 'text-sky-100 dark:text-sky-100' : 'text-slate-500 dark:text-sky-300/80'
                  }`}
                >
                  DPT {formatNumberID(row.effectiveDpt)}
                </span>
                {row.terlaporkan && (
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      isSelected && isActiveInput ? 'bg-emerald-300' : 'bg-emerald-500 dark:bg-sky-400'
                    }`}
                    title="Sudah ada suara masuk"
                  />
                )}
              </button>
            );
          })}
        </div>

        {selectionMode === 'custom' && (
          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
            <button
              type="button"
              onClick={() => setCustomSelectedTps(syncedRows.map((r) => r.tps))}
              className="font-semibold text-[#0B4A82] dark:text-sky-300 hover:underline"
            >
              Pilih Semua TPS
            </button>
            <span className="text-slate-300 dark:text-sky-700">·</span>
            <button
              type="button"
              onClick={() => setCustomSelectedTps([])}
              className="font-semibold text-slate-600 dark:text-sky-200/85 hover:text-rose-700 dark:hover:text-rose-300 hover:underline"
            >
              Kosongkan Pilihan
            </button>
          </div>
        )}
      </section>

      {/* Main Hero Banner: Hasil Perolehan Suara Semua Calon (01 - 05) */}
      <section className="rounded-2xl bg-gradient-to-br from-[#093461] via-[#0B4A82] to-[#08695B] dark:from-[#05142E] dark:via-[#09224D] dark:to-[#0E3573] text-white border border-sky-800/30 dark:border-[#224E94] shadow-md p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-white/15 dark:border-blue-700/40 pb-3.5">
          <div>
            <p className="text-xs font-semibold text-emerald-300 dark:text-sky-300">
              Hasil Perolehan Suara Semua Calon ({selectedStats.tpsTerpilihCount} TPS Terpilih ·{' '}
              {selectedStats.reportedInSelection} TPS Sudah Masuk)
            </p>
            <p className="text-xs text-sky-100 dark:text-sky-100/90 mt-0.5 tabular-nums">
              DPT Tersinkron:{' '}
              <strong className="text-white">{formatNumberID(selectedStats.totalDptTerpilih)}</strong>{' '}
              pemilih · Suara Sah:{' '}
              <strong className="text-white">{formatNumberID(selectedStats.totalSah)}</strong> · Tidak Sah:{' '}
              <strong className="text-white">{formatNumberID(selectedStats.tidakSah)}</strong>
            </p>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 text-xs font-mono tabular-nums w-full lg:w-auto">
            <span className="bg-white/10 border border-white/20 dark:border-sky-500/30 px-3 py-1.5 rounded-xl text-center sm:text-left">
              Partisipasi:{' '}
              <strong className="text-emerald-300 dark:text-sky-300">{selectedStats.partisipasiPersen}%</strong>
            </span>
            <span className="bg-white/10 border border-white/20 dark:border-sky-500/30 px-3 py-1.5 rounded-xl text-center sm:text-left">
              Sisa DPT:{' '}
              <strong className="text-sky-200 dark:text-sky-200">{formatNumberID(selectedStats.sisaDpt)}</strong>
            </span>
          </div>
        </div>

        {/* All 5 Candidates Live Scoreboard Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 sm:gap-3">
          {selectedStats.candidateTotals.map((cand) => (
            <div
              key={cand.nomorUrut}
              className={`rounded-xl border p-3 sm:p-3.5 flex flex-col justify-between gap-2 sm:gap-2.5 transition-colors min-w-0 ${
                cand.isLeading
                  ? 'bg-white/18 dark:bg-blue-800/35 border-emerald-300/70 dark:border-sky-400/70'
                  : 'bg-white/10 dark:bg-white/5 border-white/15 dark:border-blue-700/40'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-1.5">
                  <span
                    className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-mono font-bold text-white"
                    style={{ backgroundColor: cand.color }}
                  >
                    Calon {cand.nomorUrut}
                  </span>
                  {cand.isLeading ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-300 dark:text-sky-300">
                      <Trophy className="w-3 h-3" />
                      Peringkat 1
                    </span>
                  ) : cand.rank > 0 ? (
                    <span className="text-[11px] text-sky-200 dark:text-sky-200/85 font-mono">
                      Peringkat {cand.rank}
                    </span>
                  ) : (
                    <span className="text-[11px] text-sky-200/80 dark:text-sky-300/70">Belum ada</span>
                  )}
                </div>
                <p className="font-display text-xs sm:text-sm font-bold text-white leading-snug line-clamp-2 sm:min-h-[2.2rem]">
                  {cand.nama}
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2 tabular-nums">
                  <span className="font-mono text-xl sm:text-2xl font-bold text-white">
                    {cand.pct}%
                  </span>
                  <span className="font-mono text-xs text-sky-100 dark:text-sky-100/90 shrink-0">
                    {formatNumberID(cand.votes)} suara
                  </span>
                </div>

                <div className="h-2 w-full rounded-full bg-white/15 overflow-hidden">
                  <div
                    style={{
                      width: `${cand.pct}%`,
                      backgroundColor: cand.color,
                    }}
                    className="h-full rounded-full transition-all duration-300"
                  />
                </div>

                {showProjection && (
                  <p className="text-[11px] text-emerald-200 dark:text-sky-200 tabular-nums">
                    Proyeksi desa:{' '}
                    <strong className="font-mono">{formatNumberID(cand.proyeksiDesa)}</strong>
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Segmented Multi-Candidate Share Bar */}
        <div className="space-y-1.5">
          <div className="h-3.5 w-full rounded-full bg-white/15 overflow-hidden flex">
            {selectedStats.candidateTotals.map((cand) => (
              <div
                key={cand.nomorUrut}
                style={{
                  width: `${cand.pct}%`,
                  backgroundColor: cand.color,
                }}
                title={`No. ${cand.nomorUrut} (${cand.nama}): ${formatNumberID(cand.votes)} suara (${cand.pct}%)`}
                className="h-full transition-all duration-300"
              />
            ))}
            {selectedStats.unallocatedKompetitor > 0 && (
              <div
                style={{
                  width: `${selectedStats.unallocatedPct}%`,
                  backgroundColor: '#94A3B8',
                }}
                title={`Belum Dirinci: ${formatNumberID(
                  selectedStats.unallocatedKompetitor
                )} suara (${selectedStats.unallocatedPct}%)`}
                className="h-full transition-all duration-300"
              />
            )}
          </div>
          {selectedStats.unallocatedKompetitor > 0 && (
            <p className="text-[11px] text-amber-200">
              Catatan: ada{' '}
              <strong className="font-mono">
                {formatNumberID(selectedStats.unallocatedKompetitor)} suara ({selectedStats.unallocatedPct}%)
              </strong>{' '}
              dari input gabungan lama yang belum dirinci ke No. 01, 02, 04, atau 05. Perbarui lewat form input TPS di bawah.
            </p>
          )}
        </div>
      </section>

      {selectedStats.overDptCount > 0 && (
        <div className="rounded-xl bg-rose-50 dark:bg-rose-950/70 border border-rose-200 dark:border-rose-700/60 px-4 py-3 flex items-start gap-2.5 text-xs text-rose-900 dark:text-rose-200">
          <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
          <span>
            Perhatian: terdapat <strong>{selectedStats.overDptCount} TPS</strong> pada pilihan ini yang total suaranya melebihi jumlah DPT tersinkron. Periksa kembali angka DPT atau input suara TPS terkait.
          </span>
        </div>
      )}

      {/* Main Split: Input Perolehan Suara Semua Calon (Left) + Recharts Comparison Chart (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Input Perolehan Suara Semua Calon (01 - 05) */}
        {renderInputCard(false)}

        {/* Right: Recharts Quick Count Comparison Chart */}
        <section className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
                {chartViewMode === 'per_candidate'
                  ? 'Grafik Perolehan Suara Semua Calon (01 – 05)'
                  : 'Grafik Suara per TPS vs Kapasitas DPT'}
              </h2>
              <p className="text-xs text-slate-600 dark:text-sky-200/85 mt-0.5">
                {chartViewMode === 'per_candidate'
                  ? `Akumulasi suara sah seluruh calon di ${selectedStats.tpsTerpilihCount} TPS terpilih`
                  : 'Rincian suara semua calon di setiap TPS terpilih terhadap garis kapasitas DPT'}
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F5F9FC] dark:bg-[#0E2854] border border-sky-100 dark:border-[#224E94] self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setChartViewMode('per_candidate')}
                className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  chartViewMode === 'per_candidate'
                    ? 'bg-[#0B3D70] dark:bg-blue-600 text-white'
                    : 'text-slate-700 dark:text-sky-200 hover:text-[#0B3D70] dark:hover:text-white'
                }`}
              >
                Per Calon (01–05)
              </button>
              <button
                type="button"
                onClick={() => setChartViewMode('per_tps')}
                className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  chartViewMode === 'per_tps'
                    ? 'bg-[#0B3D70] dark:bg-blue-600 text-white'
                    : 'text-slate-700 dark:text-sky-200 hover:text-[#0B3D70] dark:hover:text-white'
                }`}
              >
                Per TPS Terpilih
              </button>
            </div>
          </div>

          {selectedRows.length === 0 ? (
            <div className="h-[360px] rounded-xl border border-dashed border-sky-200 dark:border-[#224E94] bg-[#F5F9FC] dark:bg-[#061530] flex flex-col items-center justify-center text-center p-6 space-y-2.5">
              <p className="text-sm font-semibold text-[#0B3D70] dark:text-[#EFF6FF]">
                Belum ada TPS yang dipilih
              </p>
              <p className="text-xs text-slate-600 dark:text-sky-200/85 max-w-sm">
                Pilih minimal satu TPS pada filter di atas atau tekan tombol Semua TPS untuk menampilkan grafik Quick Count.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectionMode('all');
                  setCustomSelectedTps(syncedRows.map((r) => r.tps));
                }}
                className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#0B3D70] dark:bg-blue-600 text-white text-xs font-bold hover:bg-[#093461] dark:hover:bg-blue-500"
              >
                Tampilkan Semua TPS
              </button>
            </div>
          ) : chartViewMode === 'per_candidate' ? (
            isMobile ? (
              <div className="h-[290px] w-full">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <BarChart
                    layout="vertical"
                    data={candidateChartData.map((c) => ({
                      ...c,
                      displayValue: `${formatNumberID(c.votes)} (${c.pct}%)`,
                    }))}
                    margin={{ top: 8, right: 86, left: 0, bottom: 8 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke={isDark ? '#1B3E78' : '#E2E8F0'}
                      horizontal={false}
                    />
                    <XAxis type="number" hide />
                    <YAxis
                      type="category"
                      dataKey="axisLabel"
                      width={102}
                      interval={0}
                      tick={{ fill: isDark ? '#EFF6FF' : '#0B3D70', fontSize: 11, fontWeight: 700 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip content={<CandidateBarTooltip showProjection={showProjection} isDark={isDark} />} />
                    <Bar
                      dataKey="votes"
                      name="Perolehan Suara"
                      radius={[0, 8, 8, 0]}
                      barSize={24}
                    >
                      {candidateChartData.map((entry) => (
                        <Cell key={entry.nomorUrut} fill={entry.color} />
                      ))}
                      <LabelList
                        dataKey="displayValue"
                        position="right"
                        style={{
                          fill: isDark ? '#EFF6FF' : '#0B3D70',
                          fontSize: 11,
                          fontWeight: 700,
                          fontFamily: 'JetBrains Mono, monospace',
                        }}
                      />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-[380px] w-full">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <BarChart
                    data={candidateChartData}
                    margin={{ top: 24, right: 16, left: 0, bottom: 18 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke={isDark ? '#1B3E78' : '#E2E8F0'}
                      vertical={false}
                    />
                    <XAxis
                      dataKey="axisLabel"
                      tick={{ fill: isDark ? '#DBEAFE' : '#334155', fontSize: 11, fontWeight: 600 }}
                      axisLine={{ stroke: isDark ? '#224E94' : '#CBD5E1' }}
                      tickLine={false}
                      interval={0}
                    />
                    <YAxis
                      width={44}
                      tick={{ fill: isDark ? '#BAE6FD' : '#64748B', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      allowDecimals={false}
                    />
                    <Tooltip content={<CandidateBarTooltip showProjection={showProjection} isDark={isDark} />} />
                    <Bar dataKey="votes" name="Perolehan Suara" radius={[8, 8, 0, 0]} maxBarSize={56}>
                      {candidateChartData.map((entry) => (
                        <Cell key={entry.nomorUrut} fill={entry.color} />
                      ))}
                      <LabelList
                        dataKey="pct"
                        position="top"
                        formatter={(val) => `${val ?? 0}%`}
                        style={{
                          fill: isDark ? '#EFF6FF' : '#0B3D70',
                          fontSize: 11,
                          fontWeight: 700,
                          fontFamily: 'JetBrains Mono, monospace',
                        }}
                      />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )
          ) : (
            <div className="space-y-3">
              {/* HTML Legend outside scroll container so it never overlaps axis labels */}
              <div className="rounded-xl bg-[#F5F9FC] dark:bg-[#0E2854] border border-sky-100 dark:border-[#224E94] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-700 dark:text-sky-100">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  {E_VOTE_CANDIDATES.map((c) => (
                    <span key={c.nomorUrut} className="inline-flex items-center gap-1 font-medium">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: getCandidateStyle(c.nomorUrut).color }}
                      />
                      {c.nomorUrut}. {getShortCandidateName(c.nama)}
                    </span>
                  ))}
                  {hasAnyUnallocated && (
                    <span className="inline-flex items-center gap-1 font-medium">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#64748B] shrink-0" />
                      Belum Dirinci
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 font-medium">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[#94A3B8] shrink-0" />
                    Tidak Sah
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-[#0B3D70] dark:text-sky-300">
                    <span className="w-3.5 h-0.5 bg-[#0B3D70] dark:bg-sky-400 inline-block shrink-0" />
                    DPT Tersinkron
                  </span>
                </div>
                {selectedRows.length > 5 && (
                  <span className="text-[11px] font-medium text-sky-700 dark:text-sky-300 sm:hidden">
                    Geser grafik →
                  </span>
                )}
              </div>

              <div className="overflow-x-auto pb-1">
                <div
                  className="h-[310px] sm:h-[360px]"
                  style={{
                    minWidth:
                      isMobile && selectedRows.length > 5
                        ? `${Math.max(480, selectedRows.length * 46)}px`
                        : selectedRows.length > 8
                        ? `${Math.max(540, selectedRows.length * 52)}px`
                        : '100%',
                  }}
                >
                  <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                    <ComposedChart
                      data={selectedRows}
                      margin={{ top: 12, right: 14, left: 0, bottom: 8 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke={isDark ? '#1B3E78' : '#E2E8F0'}
                        vertical={false}
                      />
                      <XAxis
                        dataKey="shortName"
                        interval={0}
                        tick={{ fill: isDark ? '#DBEAFE' : '#334155', fontSize: 11, fontWeight: 600 }}
                        axisLine={{ stroke: isDark ? '#224E94' : '#CBD5E1' }}
                        tickLine={false}
                      />
                      <YAxis
                        width={isMobile ? 38 : 44}
                        tick={{ fill: isDark ? '#BAE6FD' : '#64748B', fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip content={<QuickCountTpsTooltip isDark={isDark} />} />
                      <Bar
                        dataKey="calon01"
                        name="01. Sarijul"
                        stackId="suara"
                        fill={CANDIDATE_STYLE['01'].color}
                        maxBarSize={28}
                      />
                      <Bar
                        dataKey="calon02"
                        name="02. Jumawal"
                        stackId="suara"
                        fill={CANDIDATE_STYLE['02'].color}
                        maxBarSize={28}
                      />
                      <Bar
                        dataKey="calon03"
                        name="03. Muhrim"
                        stackId="suara"
                        fill={CANDIDATE_STYLE['03'].color}
                        maxBarSize={28}
                      />
                      <Bar
                        dataKey="calon04"
                        name="04. Jusnul"
                        stackId="suara"
                        fill={CANDIDATE_STYLE['04'].color}
                        maxBarSize={28}
                      />
                      <Bar
                        dataKey="calon05"
                        name="05. Indar Jaya"
                        stackId="suara"
                        fill={CANDIDATE_STYLE['05'].color}
                        maxBarSize={28}
                      />
                      {hasAnyUnallocated && (
                        <Bar
                          dataKey="unallocatedKompetitor"
                          name="Belum Dirinci"
                          stackId="suara"
                          fill="#64748B"
                          maxBarSize={28}
                        />
                      )}
                      <Bar
                        dataKey="suaraTidakSah"
                        name="Tidak Sah"
                        stackId="suara"
                        fill="#94A3B8"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={28}
                      />
                      <Line
                        type="monotone"
                        dataKey="effectiveDpt"
                        name="DPT Tersinkron"
                        stroke={isDark ? '#38BDF8' : '#0B3D70'}
                        strokeWidth={2.5}
                        dot={{
                          r: 3.5,
                          fill: isDark ? '#38BDF8' : '#0B3D70',
                          stroke: isDark ? '#061530' : '#FFFFFF',
                          strokeWidth: 1.5,
                        }}
                        activeDot={{ r: 5 }}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Synchronized TPS & DPT Quick Count Breakdown Table */}
      <section className="rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-sky-100 dark:border-[#1B3E78] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
              Tabel Hasil Semua Calon per TPS &amp; Sinkronisasi DPT ({selectedRows.length} TPS Terpilih)
            </h2>
            <p className="text-xs text-slate-600 dark:text-sky-200/85 mt-0.5">
              Klik &ldquo;Input / Edit&rdquo; pada TPS mana saja untuk langsung mengisi atau memperbarui perolehan suara semua calon (01–05).
            </p>
          </div>
        </div>

        {selectedRows.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500 dark:text-sky-300/80">
            Tidak ada TPS yang dipilih pada filter saat ini.
          </div>
        ) : (
          <>
            {/* Mobile Card List */}
            <div className="md:hidden divide-y divide-slate-100 dark:divide-[#1B3E78]">
              {selectedRows.map((row) => (
                <div key={row.tps} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-display text-sm font-bold text-[#0B3D70] dark:text-[#EFF6FF]">{row.tps}</p>
                      <p className="text-xs text-slate-600 dark:text-sky-200/85">
                        {row.dusuns.join(' & ')} · DPT {formatNumberID(row.effectiveDpt)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSelectAndFocusTps(row.tps)}
                      className="min-h-[34px] px-3 py-1 rounded-lg bg-[#0B3D70] dark:bg-blue-600 text-white text-xs font-bold hover:opacity-95"
                    >
                      Input / Edit
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs font-mono tabular-nums">
                    {E_VOTE_CANDIDATES.map((cand) => {
                      const votes = row.perCalon[cand.nomorUrut] ?? 0;
                      const pct =
                        row.totalSah > 0
                          ? Number(((votes / row.totalSah) * 100).toFixed(1))
                          : 0;
                      const style = getCandidateStyle(cand.nomorUrut);
                      return (
                        <div
                          key={cand.nomorUrut}
                          className={`rounded-lg border px-2.5 py-1.5 ${style.border} ${style.softBg}`}
                        >
                          <span className="block font-sans text-[10px] text-slate-700 dark:text-sky-100 truncate">
                            {cand.nomorUrut}. {getShortCandidateName(cand.nama)}
                          </span>
                          <strong style={{ color: isDark ? style.darkColor : style.color }}>
                            {formatNumberID(votes)} ({pct}%)
                          </strong>
                        </div>
                      );
                    })}
                    <div className="rounded-lg bg-slate-50 dark:bg-[#0E2854] border border-slate-200 dark:border-[#224E94] px-2.5 py-1.5">
                      <span className="block font-sans text-[10px] text-slate-600 dark:text-sky-200/80">
                        Tidak Sah · Partisipasi
                      </span>
                      <strong className={row.overDpt ? 'text-rose-700 dark:text-rose-300' : 'text-slate-900 dark:text-[#EFF6FF]'}>
                        {formatNumberID(row.suaraTidakSah)} · {row.partisipasiPersen}%
                      </strong>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F5F9FC] dark:bg-[#0E2854] border-b border-sky-100 dark:border-[#224E94] text-[11px] font-semibold text-[#0B3D70] dark:text-sky-200 uppercase tracking-wide">
                    <th className="py-3 px-4">TPS &amp; Dusun</th>
                    <th className="py-3 px-2.5 text-right">DPT</th>
                    {E_VOTE_CANDIDATES.map((cand) => {
                      const style = getCandidateStyle(cand.nomorUrut);
                      return (
                        <th key={cand.nomorUrut} className="py-3 px-2.5 text-right whitespace-nowrap">
                          <span style={{ color: isDark ? style.darkColor : style.color }}>
                            {cand.nomorUrut}. {getShortCandidateName(cand.nama)}
                          </span>
                        </th>
                      );
                    })}
                    {hasAnyUnallocated && (
                      <th className="py-3 px-2.5 text-right whitespace-nowrap">Belum Dirinci</th>
                    )}
                    <th className="py-3 px-2.5 text-right whitespace-nowrap">Tidak Sah</th>
                    <th className="py-3 px-3">Partisipasi vs DPT</th>
                    <th className="py-3 px-2.5">Status</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1B3E78]">
                  {selectedRows.map((row) => (
                    <tr
                      key={row.tps}
                      className={`hover:bg-sky-50/40 dark:hover:bg-[#102E60] transition-colors ${
                        row.tps === activeInputTps ? 'bg-sky-50/60 dark:bg-[#102E60]/85' : ''
                      }`}
                    >
                      <td className="py-3 px-4">
                        <p className="font-display font-bold text-[#0B3D70] dark:text-[#EFF6FF]">{row.tps}</p>
                        <p className="text-[11px] text-slate-500 dark:text-sky-300/80">
                          {row.dusuns.join(' & ')} · {formatRelativeTimeID(row.updatedAt)}
                        </p>
                      </td>
                      <td className="py-3 px-2.5 text-right font-mono tabular-nums">
                        <strong className="text-[#0B3D70] dark:text-[#EFF6FF]">{formatNumberID(row.effectiveDpt)}</strong>
                        {row.dptEntriesCount > 0 && (
                          <span className="block text-[10px] text-slate-500 dark:text-sky-300/75">
                            {formatNumberID(row.dptEntriesCount)} DPT
                          </span>
                        )}
                      </td>
                      {E_VOTE_CANDIDATES.map((cand) => {
                        const votes = row.perCalon[cand.nomorUrut] ?? 0;
                        const pct =
                          row.totalSah > 0
                            ? Number(((votes / row.totalSah) * 100).toFixed(1))
                            : 0;
                        const style = getCandidateStyle(cand.nomorUrut);
                        return (
                          <td key={cand.nomorUrut} className="py-3 px-2.5 text-right font-mono tabular-nums">
                            <strong style={{ color: isDark ? style.darkColor : style.color }}>{formatNumberID(votes)}</strong>
                            <span className="block text-[10px] text-slate-500 dark:text-sky-300/75">{pct}%</span>
                          </td>
                        );
                      })}
                      {hasAnyUnallocated && (
                        <td className="py-3 px-2.5 text-right font-mono tabular-nums text-amber-700 dark:text-amber-300">
                          {row.unallocatedKompetitor > 0
                            ? formatNumberID(row.unallocatedKompetitor)
                            : '0'}
                        </td>
                      )}
                      <td className="py-3 px-2.5 text-right font-mono tabular-nums text-slate-700 dark:text-sky-100">
                        {formatNumberID(row.suaraTidakSah)}
                      </td>
                      <td className="py-3 px-3 min-w-[130px]">
                        <div className="flex items-center justify-between text-[11px] font-mono tabular-nums mb-1">
                          <span className="text-slate-700 dark:text-sky-100">
                            {formatNumberID(row.totalMasuk)}/{formatNumberID(row.effectiveDpt)}
                          </span>
                          <strong className={row.overDpt ? 'text-rose-700 dark:text-rose-300' : 'text-[#0B3D70] dark:text-[#EFF6FF]'}>
                            {row.partisipasiPersen}%
                          </strong>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-100 dark:bg-[#061530] overflow-hidden">
                          <div
                            style={{ width: `${Math.min(100, row.partisipasiPersen)}%` }}
                            className={`h-full rounded-full ${
                              row.overDpt ? 'bg-rose-600 dark:bg-rose-500' : 'bg-emerald-600 dark:bg-blue-500'
                            }`}
                          />
                        </div>
                      </td>
                      <td className="py-3 px-2.5 whitespace-nowrap">
                        <span
                          className={`font-semibold text-[11px] ${
                            row.overDpt
                              ? 'text-rose-700 dark:text-rose-300'
                              : row.terlaporkan
                              ? 'text-emerald-700 dark:text-sky-300'
                              : 'text-slate-500 dark:text-sky-300/70'
                          }`}
                        >
                          {row.overDpt ? 'Melebihi DPT' : row.terlaporkan ? 'Masuk' : 'Menunggu'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleSelectAndFocusTps(row.tps)}
                          className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
                            row.tps === activeInputTps
                              ? 'bg-[#0B3D70] dark:bg-blue-600 text-white'
                              : 'border border-sky-200 dark:border-[#285DAD] bg-white dark:bg-[#13356E] text-[#0B3D70] dark:text-sky-100 hover:bg-sky-50 dark:hover:bg-[#184185]'
                          }`}
                        >
                          {row.tps === activeInputTps ? 'Aktif Diinput' : 'Input / Edit'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {confirmResetMode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Konfirmasi Kosongkan Input TPS"
        >
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/70 border border-rose-200 dark:border-rose-700/60 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5 text-rose-600 dark:text-rose-300" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
                  {confirmResetMode === 'all'
                    ? 'Kosongkan Semua Input TPS?'
                    : `Kosongkan Data ${confirmResetMode}?`}
                </h3>
                <p className="text-xs text-slate-600 dark:text-sky-200/85 mt-1 leading-relaxed">
                  {confirmResetMode === 'all'
                    ? 'Seluruh angka perolehan suara (Calon 01–05 & Tidak Sah), nama saksi, catatan, dan lampiran C1 di semua TPS akan direset ke 0/kosong. Data DPT, Target Suara, Pemilih, Tim, dan Akun tetap aman.'
                    : `Angka perolehan suara, nama saksi, catatan, dan foto C1 pada ${confirmResetMode} akan dikembalikan ke 0/kosong agar siap diisi ulang.`}
                </p>
              </div>
            </div>

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setConfirmResetMode(null)}
                className="flex-1 min-h-[42px] rounded-xl border border-sky-200 dark:border-[#285DAD] dark:bg-[#0E2854] text-xs font-semibold text-slate-700 dark:text-sky-100 hover:bg-sky-50 dark:hover:bg-[#13356E]"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  const mode = confirmResetMode;
                  setConfirmResetMode(null);
                  if (mode === 'all') {
                    onResetAllTpsResults?.();
                  } else {
                    onClearSingleTpsResult?.(mode);
                  }
                }}
                className="flex-1 min-h-[42px] rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors"
              >
                Ya, Kosongkan Sekarang
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
