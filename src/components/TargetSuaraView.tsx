import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookUser,
  Calculator,
  CheckCircle2,
  RotateCcw,
  Save,
  Target,
  TrendingUp,
  Users,
} from 'lucide-react';
import { CANDIDATE_INFO, DEFAULT_TARGET_CONFIG } from '../data/mockWakanData';
import { ActiveTab, DptEntry, TpsConfig, Voter } from '../types/campaign';
import { formatNumberID } from '../utils/notifications';

interface TargetSuaraViewProps {
  dptList: DptEntry[];
  tpsConfigs: TpsConfig[];
  voters: Voter[];
  onSaveOverallTarget: (payload: { totalDpt: number; targetSuara: number }) => void;
  onNavigate?: (tab: ActiveTab) => void;
}

function calcRemainderTarget(dpt: number, calonCount: number, basePerCalon: number): number {
  if (dpt <= 0) return 0;
  const safeCalon = Math.max(2, calonCount);
  const safeBase = Math.max(0, basePerCalon);
  const totalBase = safeCalon * safeBase;
  if (totalBase <= dpt) {
    const sisa = dpt - totalBase;
    return Math.min(dpt, safeBase + sisa);
  }
  return Math.min(dpt, Math.floor(dpt / safeCalon) + 1);
}

export const TargetSuaraView: React.FC<TargetSuaraViewProps> = ({
  dptList,
  tpsConfigs,
  voters,
  onSaveOverallTarget,
  onNavigate,
}) => {
  const registeredDptCount = dptList.length;

  const savedDptSum = useMemo(() => {
    const sumConfig = tpsConfigs.reduce((acc, t) => acc + Math.max(0, Number(t.dpt) || 0), 0);
    return Math.max(sumConfig, registeredDptCount);
  }, [tpsConfigs, registeredDptCount]);

  const activeTotalDpt = savedDptSum;

  const savedTargetSum = useMemo(() => {
    return tpsConfigs.reduce((acc, t) => acc + Math.max(0, Number(t.targetSuara) || 0), 0);
  }, [tpsConfigs]);

  const activeTargetSuara = savedTargetSum;

  const suaraPasti = useMemo(() => {
    const baseline = tpsConfigs.reduce(
      (acc, t) => acc + Math.max(0, Number(t.baselinePasti) || 0),
      0
    );
    const added = voters.filter((v) => v.status === 'pasti').length;
    return baseline + added;
  }, [tpsConfigs, voters]);

  const [dptInput, setDptInput] = useState<string>(
    activeTotalDpt > 0 ? String(activeTotalDpt) : ''
  );
  const [jumlahCalonInput, setJumlahCalonInput] = useState<string>(
    String(DEFAULT_TARGET_CONFIG.jumlahCalon)
  );
  const [asumsiPerCalonInput, setAsumsiPerCalonInput] = useState<string>(
    String(DEFAULT_TARGET_CONFIG.asumsiPerCalon)
  );
  const [targetInput, setTargetInput] = useState<string>(
    activeTargetSuara > 0 ? String(activeTargetSuara) : ''
  );
  const [percentInput, setPercentInput] = useState<string>(() =>
    activeTotalDpt > 0 && activeTargetSuara > 0
      ? String(Number(((activeTargetSuara / activeTotalDpt) * 100).toFixed(1)))
      : ''
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  // Sync when Firestore data updates
  useEffect(() => {
    setDptInput(activeTotalDpt > 0 ? String(activeTotalDpt) : '');
    setTargetInput(activeTargetSuara > 0 ? String(activeTargetSuara) : '');
    setPercentInput(
      activeTotalDpt > 0 && activeTargetSuara > 0
        ? String(Number(((activeTargetSuara / activeTotalDpt) * 100).toFixed(1)))
        : ''
    );
  }, [activeTotalDpt, activeTargetSuara]);

  const parsedDpt = Math.max(0, Math.floor(Number(dptInput) || 0));
  const parsedCalon = Math.max(2, Math.min(20, Math.floor(Number(jumlahCalonInput) || 5)));
  const parsedAsumsi = Math.max(0, Math.floor(Number(asumsiPerCalonInput) || 0));
  const parsedTarget = Math.max(0, Math.floor(Number(targetInput) || 0));

  const totalAsumsiSemuaCalon = parsedCalon * parsedAsumsi;
  const totalKompetitorVotes = (parsedCalon - 1) * parsedAsumsi;
  const sisaSuara = Math.max(0, parsedDpt - totalAsumsiSemuaCalon);
  const isAsumsiValid = parsedDpt > 0 && totalAsumsiSemuaCalon <= parsedDpt;
  const simulatedWinnerTarget = calcRemainderTarget(parsedDpt, parsedCalon, parsedAsumsi);

  const effectivePct =
    parsedDpt > 0 ? Number(((parsedTarget / parsedDpt) * 100).toFixed(1)) : 0;
  const progressPct =
    parsedTarget > 0 ? Math.min(100, Math.round((suaraPasti / parsedTarget) * 100)) : 0;
  const remainingVotes = Math.max(0, parsedTarget - suaraPasti);

  const updateTargetAndPct = (nextDpt: number, nextTarget: number) => {
    const safeTarget = nextDpt > 0 ? Math.min(nextDpt, Math.max(0, nextTarget)) : Math.max(0, nextTarget);
    setTargetInput(safeTarget > 0 ? String(safeTarget) : '');
    setPercentInput(
      nextDpt > 0 && safeTarget > 0
        ? String(Number(((safeTarget / nextDpt) * 100).toFixed(1)))
        : ''
    );
  };

  const handleDptChange = (raw: string) => {
    const clean = raw.replace(/[^\d]/g, '');
    setDptInput(clean);
    setFormError(null);
    setSavedNotice(false);
    const nextDpt = Math.floor(Number(clean) || 0);
    if (nextDpt > 0) {
      const nextTarget = calcRemainderTarget(nextDpt, parsedCalon, parsedAsumsi);
      updateTargetAndPct(nextDpt, nextTarget);
    } else {
      setTargetInput('');
      setPercentInput('');
    }
  };

  const handleCalonChange = (raw: string) => {
    const clean = raw.replace(/[^\d]/g, '');
    setJumlahCalonInput(clean);
    setFormError(null);
    setSavedNotice(false);
    const nextCalon = Math.max(2, Math.min(20, Math.floor(Number(clean) || 2)));
    if (parsedDpt > 0 && clean) {
      const nextTarget = calcRemainderTarget(parsedDpt, nextCalon, parsedAsumsi);
      updateTargetAndPct(parsedDpt, nextTarget);
    }
  };

  const handleAsumsiChange = (raw: string) => {
    const clean = raw.replace(/[^\d]/g, '');
    setAsumsiPerCalonInput(clean);
    setFormError(null);
    setSavedNotice(false);
    const nextAsumsi = Math.max(0, Math.floor(Number(clean) || 0));
    if (parsedDpt > 0) {
      const nextTarget = calcRemainderTarget(parsedDpt, parsedCalon, nextAsumsi);
      updateTargetAndPct(parsedDpt, nextTarget);
    }
  };

  const handleTargetChange = (raw: string) => {
    const clean = raw.replace(/[^\d]/g, '');
    setTargetInput(clean);
    setFormError(null);
    setSavedNotice(false);
    const nextTarget = Math.floor(Number(clean) || 0);
    if (parsedDpt > 0 && clean) {
      setPercentInput(String(Number(((nextTarget / parsedDpt) * 100).toFixed(1))));
    } else {
      setPercentInput('');
    }
  };

  const handlePercentChange = (raw: string) => {
    const clean = raw.replace(/[^0-9.]/g, '');
    setPercentInput(clean);
    setFormError(null);
    setSavedNotice(false);
    const pct = Number(clean);
    if (parsedDpt > 0 && Number.isFinite(pct) && pct >= 0) {
      const clampedPct = Math.min(100, pct);
      const nextTarget = Math.min(parsedDpt, Math.round((parsedDpt * clampedPct) / 100));
      setTargetInput(String(nextTarget));
    }
  };

  const handleResetDefault = () => {
    setJumlahCalonInput(String(DEFAULT_TARGET_CONFIG.jumlahCalon));
    setAsumsiPerCalonInput(String(DEFAULT_TARGET_CONFIG.asumsiPerCalon));
    if (registeredDptCount > 0) {
      setDptInput(String(registeredDptCount));
      const nextTarget = calcRemainderTarget(
        registeredDptCount,
        DEFAULT_TARGET_CONFIG.jumlahCalon,
        DEFAULT_TARGET_CONFIG.asumsiPerCalon
      );
      updateTargetAndPct(registeredDptCount, nextTarget);
    } else {
      setDptInput('');
      setTargetInput('');
      setPercentInput('');
    }
    setFormError(null);
    setSavedNotice(false);
  };

  const handleUseRegisteredDpt = () => {
    if (registeredDptCount <= 0) return;
    setDptInput(String(registeredDptCount));
    const nextTarget = calcRemainderTarget(registeredDptCount, parsedCalon, parsedAsumsi);
    updateTargetAndPct(registeredDptCount, nextTarget);
    setFormError(null);
    setSavedNotice(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (parsedDpt <= 0) {
      setFormError('Total DPT Desa harus lebih dari 0.');
      return;
    }
    if (parsedTarget <= 0) {
      setFormError('Target suara keseluruhan harus lebih dari 0.');
      return;
    }
    if (parsedTarget > parsedDpt) {
      setFormError(
        `Target suara (${formatNumberID(parsedTarget)}) tidak boleh melebihi Total DPT (${formatNumberID(parsedDpt)}).`
      );
      return;
    }

    setFormError(null);
    onSaveOverallTarget({
      totalDpt: parsedDpt,
      targetSuara: parsedTarget,
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 4500);
  };

  const quickPresets = [
    {
      label: `${formatNumberID(simulatedWinnerTarget)}`,
      sub: `${formatNumberID(parsedAsumsi)} + sisa ${formatNumberID(sisaSuara)}`,
      votes: simulatedWinnerTarget,
    },
    {
      label: '25%',
      sub: parsedDpt > 0 ? `${formatNumberID(Math.ceil(parsedDpt * 0.25))} suara` : 'Seperempat',
      votes: Math.ceil(parsedDpt * 0.25),
    },
    {
      label: '35%',
      sub: parsedDpt > 0 ? `${formatNumberID(Math.ceil(parsedDpt * 0.35))} suara` : 'Aman 5 Calon',
      votes: Math.ceil(parsedDpt * 0.35),
    },
    {
      label: '40%',
      sub: parsedDpt > 0 ? `${formatNumberID(Math.ceil(parsedDpt * 0.4))} suara` : 'Dominan',
      votes: Math.ceil(parsedDpt * 0.4),
    },
    {
      label: '50% + 1',
      sub: parsedDpt > 0 ? `${formatNumberID(Math.floor(parsedDpt / 2) + 1)} suara` : 'Mutlak',
      votes: parsedDpt > 0 ? Math.floor(parsedDpt / 2) + 1 : 0,
    },
  ];

  const candidateSharePct =
    parsedDpt > 0 ? Math.min(100, Number(((parsedTarget / parsedDpt) * 100).toFixed(1))) : 0;
  const competitorSharePct = Math.max(0, Number((100 - candidateSharePct).toFixed(1)));

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-[#0B3D70] dark:text-[#EFF6FF] flex items-center gap-2">
            <Target className="w-6 h-6 text-emerald-600 dark:text-sky-400 shrink-0" />
            <span>Target Suara Keseluruhan</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-sky-200/80 mt-0.5">
            Atur satu target suara kemenangan {CANDIDATE_INFO.nama} secara keseluruhan berdasarkan total DPT &amp; simulasi {parsedCalon} calon.
          </p>
        </div>

        {onNavigate && (
          <button
            type="button"
            onClick={() => onNavigate('dpt')}
            className="min-h-[40px] self-start sm:self-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#091C3D] text-[#0B3D70] dark:text-sky-100 text-xs sm:text-sm font-semibold hover:bg-sky-50 dark:hover:bg-[#0E2854] transition-colors"
          >
            <BookUser className="w-4 h-4 text-[#0B4A82] dark:text-sky-400" />
            <span>Lihat Data DPT ({formatNumberID(registeredDptCount)})</span>
          </button>
        )}
      </div>

      {/* 3 Ringkasan KPI Keseluruhan */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs p-4 sm:p-5">
          <p className="text-xs text-slate-500 dark:text-sky-300/80 font-medium">
            Total DPT Acuan
          </p>
          <p className="font-mono text-2xl sm:text-3xl font-bold text-[#0B3D70] dark:text-[#EFF6FF] mt-1 tabular-nums">
            {formatNumberID(activeTotalDpt)}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-sky-300/75 mt-1 tabular-nums">
            {savedDptSum > 0
              ? `${formatNumberID(registeredDptCount)} nama terdaftar di menu DPT`
              : 'Menunggu impor data DPT'}
          </p>
        </div>

        <div className="rounded-2xl bg-sky-50/75 dark:bg-[#0E2854] border border-sky-200 dark:border-[#224E94] shadow-xs p-4 sm:p-5">
          <p className="text-xs text-[#0B4A82] dark:text-sky-200 font-medium">
            Target Menang Muhrim
          </p>
          <p className="font-mono text-2xl sm:text-3xl font-bold text-[#0284C7] dark:text-sky-300 mt-1 tabular-nums">
            {formatNumberID(activeTargetSuara)}
          </p>
          <p className="text-[11px] text-slate-600 dark:text-sky-200/80 mt-1 tabular-nums">
            {activeTotalDpt > 0 && activeTargetSuara > 0
              ? `${Number(((activeTargetSuara / activeTotalDpt) * 100).toFixed(1))}% dari total DPT (tersimpan di Firestore)`
              : activeTotalDpt > 0
              ? 'Belum diatur — silakan isi target suara'
              : 'Otomatis dihitung setelah impor DPT'}
          </p>
        </div>

        <div className="rounded-2xl bg-emerald-50/75 dark:bg-blue-950/70 border border-emerald-200 dark:border-blue-700/60 shadow-xs p-4 sm:p-5">
          <p className="text-xs text-emerald-800 dark:text-sky-200 font-medium">
            Suara Pasti Terkunci
          </p>
          <p className="font-mono text-2xl sm:text-3xl font-bold text-emerald-700 dark:text-sky-300 mt-1 tabular-nums">
            {formatNumberID(suaraPasti)}
          </p>
          <p className="text-[11px] text-emerald-800/85 dark:text-sky-200/80 mt-1 tabular-nums">
            {parsedTarget > 0
              ? remainingVotes === 0
                ? 'Target suara sudah tercapai!'
                : `${progressPct}% tercapai · kurang ${formatNumberID(remainingVotes)} suara`
              : 'Menunggu target suara diisi'}
          </p>
        </div>
      </section>

      {/* Satu Form Input Target Suara Keseluruhan */}
      <section className="rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs overflow-hidden max-w-4xl">
        <div className="px-5 py-4 border-b border-sky-100 dark:border-[#1B3E78] bg-[#F5F9FC] dark:bg-[#0E2854] flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
              Form Input Target Suara Keseluruhan (Berdasarkan DPT)
            </h2>
            <p className="text-xs text-slate-600 dark:text-sky-200/80 mt-0.5">
              Satu form untuk seluruh desa tanpa per dusun atau per TPS. Otomatis menghitung sisa suara dari simulasi {parsedCalon} calon.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5">
          {formError && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/70 border border-rose-200 dark:border-rose-700/60 text-xs sm:text-sm text-rose-800 dark:text-rose-200">
              <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          {savedNotice && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-emerald-50 dark:bg-blue-950/75 border border-emerald-200 dark:border-blue-700/60 text-xs sm:text-sm text-emerald-900 dark:text-sky-100">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-sky-400 shrink-0 mt-0.5" />
              <span>
                Target suara keseluruhan berhasil disimpan ({formatNumberID(parsedTarget)} suara /{' '}
                {effectivePct}% dari {formatNumberID(parsedDpt)} DPT) dan tersinkron ke Dashboard.
              </span>
            </div>
          )}

          {/* Row 1: Total DPT, Jumlah Calon, Asumsi Suara per Calon */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <div className="flex items-center justify-between gap-1 mb-1.5">
                <label
                  htmlFor="overall-dpt-input"
                  className="text-xs sm:text-sm font-semibold text-[#0B3D70] dark:text-sky-100"
                >
                  Total DPT Desa
                </label>
                {registeredDptCount > 0 && parsedDpt !== registeredDptCount && (
                  <button
                    type="button"
                    onClick={handleUseRegisteredDpt}
                    className="text-[10px] font-semibold text-[#0B4A82] dark:text-sky-300 hover:underline"
                  >
                    Pakai {formatNumberID(registeredDptCount)}
                  </button>
                )}
              </div>
              <input
                id="overall-dpt-input"
                type="text"
                inputMode="numeric"
                required
                value={dptInput}
                onChange={(e) => handleDptChange(e.target.value)}
                placeholder="Otomatis dari impor DPT"
                className="w-full min-h-[46px] rounded-xl border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#0E2854] px-3.5 text-base font-mono font-bold text-[#0B3D70] dark:text-[#EFF6FF] dark:placeholder:text-sky-400/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A82] dark:focus-visible:ring-sky-400"
              />
            </div>

            <div>
              <label
                htmlFor="jumlah-calon-input"
                className="block text-xs sm:text-sm font-semibold text-[#0B3D70] dark:text-sky-100 mb-1.5"
              >
                Jumlah Calon (Orang)
              </label>
              <input
                id="jumlah-calon-input"
                type="text"
                inputMode="numeric"
                value={jumlahCalonInput}
                onChange={(e) => handleCalonChange(e.target.value)}
                placeholder="5"
                className="w-full min-h-[46px] rounded-xl border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#0E2854] px-3.5 text-base font-mono font-bold text-[#0B3D70] dark:text-[#EFF6FF] dark:placeholder:text-sky-400/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A82] dark:focus-visible:ring-sky-400"
              />
            </div>

            <div>
              <label
                htmlFor="asumsi-calon-input"
                className="block text-xs sm:text-sm font-semibold text-[#0B3D70] dark:text-sky-100 mb-1.5"
              >
                Asumsi Dasar / Calon
              </label>
              <input
                id="asumsi-calon-input"
                type="text"
                inputMode="numeric"
                value={asumsiPerCalonInput}
                onChange={(e) => handleAsumsiChange(e.target.value)}
                placeholder="1000"
                className="w-full min-h-[46px] rounded-xl border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#0E2854] px-3.5 text-base font-mono font-bold text-[#0B3D70] dark:text-[#EFF6FF] dark:placeholder:text-sky-400/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A82] dark:focus-visible:ring-sky-400"
              />
            </div>
          </div>

          {/* Kartu Simulasi Perhitungan 5 Calon */}
          <div className="rounded-2xl border border-sky-200/80 dark:border-[#224E94] bg-gradient-to-br from-[#F5F9FC] to-sky-50/70 dark:from-[#071938] dark:to-[#0C2550] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0B3D70] dark:text-sky-100">
                <Calculator className="w-4 h-4 text-emerald-600 dark:text-sky-400" />
                Simulasi Pembagian Suara ({parsedCalon} Calon)
              </p>
              <span className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-[#0B4A82] dark:text-sky-300">
                <Users className="w-3.5 h-3.5" />
                DPT {formatNumberID(parsedDpt)}
              </span>
            </div>

            {parsedDpt === 0 ? (
              <p className="text-xs text-slate-600 dark:text-sky-200/80">
                Jumlah DPT masih kosong (0). Impor data DPT di menu <strong>DPT 2027</strong> agar jumlah DPT dan simulasi kemenangan terhitung otomatis, atau isi manual Total DPT Desa di atas.
              </p>
            ) : isAsumsiValid ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <div className="rounded-xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] p-3">
                  <p className="text-[11px] text-slate-500 dark:text-sky-300/75">
                    Asumsi {parsedCalon} Calon Merata
                  </p>
                  <p className="font-mono text-sm font-bold text-[#0B3D70] dark:text-[#EFF6FF] mt-0.5 tabular-nums">
                    {formatNumberID(totalAsumsiSemuaCalon)} suara
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-sky-300/70 mt-0.5">
                    {parsedCalon} × {formatNumberID(parsedAsumsi)} suara/calon
                  </p>
                </div>

                <div className="rounded-xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] p-3">
                  <p className="text-[11px] text-slate-500 dark:text-sky-300/75">
                    Sisa Suara Penentu
                  </p>
                  <p className="font-mono text-sm font-bold text-emerald-700 dark:text-sky-300 mt-0.5 tabular-nums">
                    +{formatNumberID(sisaSuara)} suara
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-sky-300/70 mt-0.5">
                    {formatNumberID(parsedDpt)} − {formatNumberID(totalAsumsiSemuaCalon)}
                  </p>
                </div>

                <div className="rounded-xl bg-emerald-50/90 dark:bg-blue-900/40 border border-emerald-200 dark:border-sky-400/50 p-3">
                  <p className="text-[11px] font-semibold text-emerald-800 dark:text-sky-200">
                    Target Menang Muhrim
                  </p>
                  <p className="font-mono text-base font-extrabold text-emerald-700 dark:text-sky-200 mt-0.5 tabular-nums">
                    {formatNumberID(simulatedWinnerTarget)} suara
                  </p>
                  <p className="text-[10px] text-emerald-800/80 dark:text-sky-200/80 mt-0.5">
                    {formatNumberID(parsedAsumsi)} dasar + {formatNumberID(sisaSuara)} sisa
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-xs text-amber-700 dark:text-amber-300">
                Total asumsi ({parsedCalon} × {formatNumberID(parsedAsumsi)} ={' '}
                {formatNumberID(totalAsumsiSemuaCalon)}) melebihi Total DPT ({formatNumberID(parsedDpt)}).
                Target minimal otomatis memakai suara terbanyak: {formatNumberID(simulatedWinnerTarget)} suara.
              </p>
            )}

            {/* Porsi Muhrim vs Kompetitor */}
            {parsedDpt > 0 && (
              <div className="space-y-1.5 pt-1">
                <div className="h-2.5 w-full rounded-full bg-slate-200 dark:bg-[#13356E] overflow-hidden flex">
                  <div
                    style={{ width: `${candidateSharePct}%` }}
                    className="h-full bg-gradient-to-r from-[#0B4A82] to-[#059669] dark:from-[#2563EB] dark:to-[#38BDF8] transition-all duration-300"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-sky-200/80 tabular-nums">
                  <span>
                    Target Muhrim:{' '}
                    <strong className="font-mono text-[#0B3D70] dark:text-[#EFF6FF]">
                      {formatNumberID(parsedTarget)} ({candidateSharePct}%)
                    </strong>
                  </span>
                  <span>
                    {parsedCalon - 1} Calon Lain:{' '}
                    <strong className="font-mono text-slate-700 dark:text-sky-200">
                      {formatNumberID(
                        isAsumsiValid && parsedTarget === simulatedWinnerTarget
                          ? totalKompetitorVotes
                          : Math.max(0, parsedDpt - parsedTarget)
                      )}{' '}
                      ({competitorSharePct}%)
                    </strong>
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Preset Cepat */}
          <div>
            <p className="text-xs font-semibold text-slate-700 dark:text-sky-200 mb-2">
              Pilihan Cepat Target Suara
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {quickPresets.map((preset) => {
                const isSelected = parsedDpt > 0 && parsedTarget === preset.votes;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      if (parsedDpt <= 0) return;
                      updateTargetAndPct(parsedDpt, preset.votes);
                      setFormError(null);
                      setSavedNotice(false);
                    }}
                    className={`min-h-[54px] px-2.5 py-2 rounded-xl border text-center transition-colors ${
                      isSelected
                        ? 'bg-[#0B3D70] dark:bg-blue-600 text-white border-[#0B3D70] dark:border-sky-400 shadow-xs'
                        : 'bg-[#F5F9FC] dark:bg-[#0E2854] text-[#0B3D70] dark:text-sky-100 border-sky-200 dark:border-[#224E94] hover:bg-sky-100/70 dark:hover:bg-[#13356E]'
                    }`}
                  >
                    <p className="font-mono text-sm font-bold leading-tight">{preset.label}</p>
                    <p
                      className={`text-[10px] mt-0.5 leading-tight truncate ${
                        isSelected ? 'text-emerald-200 dark:text-sky-100' : 'text-slate-500 dark:text-sky-300/75'
                      }`}
                    >
                      {preset.sub}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Input Target Suara Final & Persentase (Sinkron Otomatis) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label
                htmlFor="overall-target-input"
                className="block text-xs sm:text-sm font-semibold text-[#0B3D70] dark:text-sky-100 mb-1.5"
              >
                Target Suara Muhrim Keseluruhan (Suara)
              </label>
              <input
                id="overall-target-input"
                type="text"
                inputMode="numeric"
                required
                value={targetInput}
                onChange={(e) => handleTargetChange(e.target.value)}
                placeholder="0"
                className="w-full min-h-[46px] rounded-xl border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#0E2854] px-3.5 text-base font-mono font-bold text-[#0284C7] dark:text-sky-300 dark:placeholder:text-sky-400/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A82] dark:focus-visible:ring-sky-400"
              />
            </div>

            <div>
              <label
                htmlFor="overall-percent-input"
                className="block text-xs sm:text-sm font-semibold text-[#0B3D70] dark:text-sky-100 mb-1.5"
              >
                Persentase DPT (%)
              </label>
              <div className="relative">
                <input
                  id="overall-percent-input"
                  type="text"
                  inputMode="decimal"
                  value={percentInput}
                  onChange={(e) => handlePercentChange(e.target.value)}
                  placeholder="0"
                  className="w-full min-h-[46px] rounded-xl border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#0E2854] pl-3.5 pr-9 text-base font-mono font-bold text-[#0B3D70] dark:text-[#EFF6FF] dark:placeholder:text-sky-400/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A82] dark:focus-visible:ring-sky-400"
                />
                <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-sm font-mono font-bold text-slate-400 dark:text-sky-300/75">
                  %
                </span>
              </div>
            </div>
          </div>

          {/* Preview Progres Suara Pasti terhadap Target */}
          <div className="rounded-xl border border-sky-100 dark:border-[#1B3E78] bg-[#F5F9FC] dark:bg-[#071938] p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#0B3D70] dark:text-sky-100">
                <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-sky-400" />
                Progres Suara Pasti terhadap Target ({formatNumberID(parsedTarget)})
              </span>
              <span className="font-mono font-bold text-emerald-700 dark:text-sky-300 tabular-nums">
                {progressPct}%
              </span>
            </div>
            <div className="h-3 rounded-full bg-sky-100 dark:bg-[#0E2854] overflow-hidden">
              <div
                style={{ width: `${progressPct}%` }}
                className="h-full rounded-full bg-gradient-to-r from-[#0B4A82] to-[#059669] dark:from-[#2563EB] dark:to-[#38BDF8] transition-all duration-300"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-sky-200/80 tabular-nums">
              <span>
                Suara Pasti:{' '}
                <strong className="font-mono text-[#0B3D70] dark:text-[#EFF6FF]">
                  {formatNumberID(suaraPasti)}
                </strong>
              </span>
              <span>
                Target:{' '}
                <strong className="font-mono text-[#0284C7] dark:text-sky-300">
                  {formatNumberID(parsedTarget)}
                </strong>{' '}
                ({parsedDpt > 0 ? `${effectivePct}% dari DPT` : '0%'})
              </span>
              <span>
                Sisa Kebutuhan:{' '}
                <strong className="font-mono text-emerald-700 dark:text-sky-300">
                  {formatNumberID(remainingVotes)} suara
                </strong>
              </span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleResetDefault}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#0E2854] text-xs sm:text-sm font-semibold text-[#0B3D70] dark:text-sky-100 hover:bg-sky-50 dark:hover:bg-[#13356E] transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              <span>
                {registeredDptCount > 0
                  ? `Pakai DPT Impor (${formatNumberID(registeredDptCount)})`
                  : 'Kosongkan Form'}
              </span>
            </button>
            <button
              type="submit"
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#0B4A82] to-[#059669] dark:from-[#1D4ED8] dark:to-[#0284C7] text-white text-xs sm:text-sm font-bold hover:opacity-95 shadow-sm transition-opacity"
            >
              <Save className="w-4 h-4" />
              <span>Simpan Target Suara</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
};
