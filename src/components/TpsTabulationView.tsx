import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  FileDown,
  FileImage,
  Layers,
  Lock,
  RotateCcw,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { CANDIDATE_INFO, E_VOTE_CANDIDATES, ROLE_PROFILES, TPS_CONFIGS } from '../data/mockWakanData';
import { DptEntry, TeamAccount, TpsConfig, TpsResult, UserRole, Voter } from '../types/campaign';
import { formatNumberID, formatRelativeTimeID } from '../utils/notifications';
import { isFullAccessRole } from '../utils/permissions';
import { downloadTabulationAndAdminPdf } from '../utils/tabulationPdfReport';

interface TpsTabulationViewProps {
  currentRole: UserRole;
  loggedAccount: TeamAccount;
  tpsResults: TpsResult[];
  tpsConfigs?: TpsConfig[];
  dptList?: DptEntry[];
  voters?: Voter[];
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
  onOpenWilayahEditor?: () => void;
}

export const TpsTabulationView: React.FC<TpsTabulationViewProps> = ({
  currentRole,
  loggedAccount,
  tpsResults,
  tpsConfigs = TPS_CONFIGS,
  dptList = [],
  voters = [],
  onSaveTpsResult,
  onClearSingleTpsResult,
  onResetAllTpsResults,
  onOpenWilayahEditor,
}) => {
  const roleProfile = ROLE_PROFILES[currentRole] || ROLE_PROFILES.admin;
  const isFullAccess =
    loggedAccount.assignedTps === 'SEMUA' && isFullAccessRole(currentRole);
  const isSaksiRestricted = currentRole === 'saksi';

  const assignedSaksiTps =
    loggedAccount.assignedTps !== 'SEMUA'
      ? loggedAccount.assignedTps
      : roleProfile.scopeTps || tpsResults[0]?.tps || 'TPS 01';

  const visibleTpsResults = useMemo(() => {
    if (isSaksiRestricted) {
      return tpsResults.filter((item) => item.tps === assignedSaksiTps);
    }
    return tpsResults;
  }, [tpsResults, isSaksiRestricted, assignedSaksiTps]);

  const getEffectiveDpt = (tpsNomor: string, fallbackDpt: number) => {
    const cfgDpt = tpsConfigs.find((t) => t.nomor === tpsNomor)?.dpt ?? fallbackDpt;
    const listCount = dptList.filter((d) => d.tps === tpsNomor).length;
    return Math.max(cfgDpt, listCount);
  };

  const [selectedTps, setSelectedTps] = useState<TpsResult | null>(null);
  const [confirmResetMode, setConfirmResetMode] = useState<'all' | string | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const handleDownloadPdf = () => {
    setIsExportingPdf(true);
    try {
      downloadTabulationAndAdminPdf({
        loggedAccount,
        tpsResults,
        tpsConfigs,
        dptList,
        voters,
      });
    } finally {
      window.setTimeout(() => setIsExportingPdf(false), 350);
    }
  };

  // Form states for modal/panel
  const [candidateVotes, setCandidateVotes] = useState<Record<string, string>>({});
  const [suaraTidakSah, setSuaraTidakSah] = useState('');
  const [saksiNama, setSaksiNama] = useState('');
  const [catatan, setCatatan] = useState('');
  const [fotoC1Url, setFotoC1Url] = useState<string | null>(null);
  const [fotoC1Nama, setFotoC1Nama] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const openTpsEditor = (item: TpsResult) => {
    setSelectedTps(item);
    const initialVotes: Record<string, string> = {};
    for (const cand of E_VOTE_CANDIDATES) {
      if (isSaksiRestricted || !item.terlaporkan) {
        initialVotes[cand.nomorUrut] = '';
      } else {
        const val =
          item.suaraPerCalon && typeof item.suaraPerCalon[cand.nomorUrut] === 'number'
            ? item.suaraPerCalon[cand.nomorUrut]
            : cand.nomorUrut === CANDIDATE_INFO.nomorUrut
            ? item.suaraKita
            : 0;
        initialVotes[cand.nomorUrut] = val > 0 ? String(val) : '';
      }
    }
    setCandidateVotes(initialVotes);
    setSuaraTidakSah(
      !isSaksiRestricted && item.terlaporkan && item.suaraTidakSah > 0
        ? String(item.suaraTidakSah)
        : ''
    );
    setSaksiNama(item.saksiNama || '');
    setCatatan(isSaksiRestricted ? '' : item.catatan || '');
    setFotoC1Url(isSaksiRestricted ? null : item.fotoC1Url);
    setFotoC1Nama(isSaksiRestricted ? null : item.fotoC1Nama);
    setFormError(null);
  };

  const summary = useMemo(() => {
    const reported = tpsResults.filter((t) => t.terlaporkan);
    const kita = reported.reduce((a, b) => a + b.suaraKita, 0);
    const komp = reported.reduce((a, b) => a + b.suaraKompetitor, 0);
    const tidakSah = reported.reduce((a, b) => a + b.suaraTidakSah, 0);
    const totalSah = kita + komp;
    const totalMasuk = totalSah + tidakSah;
    const pctKita = totalSah > 0 ? Number(((kita / totalSah) * 100).toFixed(1)) : 0;
    const pctKomp = totalSah > 0 ? Number(((komp / totalSah) * 100).toFixed(1)) : 0;

    const perCalonTotals = E_VOTE_CANDIDATES.map((cand) => {
      const votes = reported.reduce((sum, item) => {
        if (item.suaraPerCalon && typeof item.suaraPerCalon[cand.nomorUrut] === 'number') {
          return sum + item.suaraPerCalon[cand.nomorUrut];
        }
        return sum + (cand.nomorUrut === CANDIDATE_INFO.nomorUrut ? item.suaraKita : 0);
      }, 0);
      const pct = totalSah > 0 ? Number(((votes / totalSah) * 100).toFixed(1)) : 0;
      return {
        nomorUrut: cand.nomorUrut,
        nama: cand.nama,
        votes,
        pct,
      };
    });

    return {
      tpsMasuk: reported.length,
      totalTps: tpsResults.length,
      kita,
      komp,
      tidakSah,
      totalSah,
      totalMasuk,
      pctKita,
      pctKomp,
      selisih: kita - komp,
      perCalonTotals,
    };
  }, [tpsResults]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setFormError('Ukuran foto C1 maksimal 4 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setFotoC1Url(typeof reader.result === 'string' ? reader.result : null);
      setFotoC1Nama(file.name);
      setFormError(null);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTps) return;
    const suaraPerCalon: Record<string, number> = {};
    let nKita = 0;
    let nKomp = 0;

    for (const cand of E_VOTE_CANDIDATES) {
      const val = Math.max(0, Number(candidateVotes[cand.nomorUrut]) || 0);
      suaraPerCalon[cand.nomorUrut] = val;
      if (cand.nomorUrut === CANDIDATE_INFO.nomorUrut) {
        nKita = val;
      } else {
        nKomp += val;
      }
    }

    const nTidakSah = Math.max(0, Number(suaraTidakSah) || 0);
    const total = nKita + nKomp + nTidakSah;

    if (total === 0) {
      setFormError('Masukkan jumlah perolehan suara sah terlebih dahulu.');
      return;
    }
    const effectiveDpt = getEffectiveDpt(selectedTps.tps, selectedTps.dpt);
    if (effectiveDpt > 0 && total > effectiveDpt) {
      setFormError(
        `Total suara (${total}) melebihi jumlah DPT ${selectedTps.tps} (${effectiveDpt} pemilih).`
      );
      return;
    }

    onSaveTpsResult(selectedTps.tps, {
      suaraKita: nKita,
      suaraKompetitor: nKomp,
      suaraTidakSah: nTidakSah,
      suaraPerCalon,
      saksiNama: saksiNama.trim() || selectedTps.saksiNama || loggedAccount.namaKetua,
      catatan: catatan.trim() || 'Rekapitulasi selesai diverifikasi saksi TPS.',
      fotoC1Url,
      fotoC1Nama,
    });
    setSelectedTps(null);
  };

  const canEditTps = (tpsItem: TpsResult) => {
    if (isFullAccess) return true;
    if (loggedAccount.assignedTps !== 'SEMUA') {
      return tpsItem.tps === loggedAccount.assignedTps;
    }
    if (currentRole === 'saksi') {
      return tpsItem.tps === assignedSaksiTps;
    }
    return false;
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
            {isSaksiRestricted
              ? `Input Hasil Suara ${assignedSaksiTps}`
              : `Tabulasi Cepat ${tpsResults.length} TPS Desa Wakan (Hari-H)`}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-sky-200/85 mt-0.5">
            {isSaksiRestricted
              ? `Akses Saksi TPS terbatas: hanya menginput perolehan suara dan C1 di ${assignedSaksiTps} tempat Anda bertugas.`
              : `Input suara sah, tidak sah, dan dokumentasi Formulir C1 untuk ${tpsResults.length} TPS`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {!isSaksiRestricted && (
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={isExportingPdf}
              className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-[#0B3D70] to-[#08695B] dark:from-[#1D4ED8] dark:to-[#0284C7] text-white text-xs font-semibold hover:opacity-95 disabled:opacity-60 transition-opacity shadow-xs"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>{isExportingPdf ? 'Menyusun PDF...' : 'Unduh Laporan PDF'}</span>
            </button>
          )}
          {isFullAccess && onResetAllTpsResults && (
            <button
              type="button"
              onClick={() => setConfirmResetMode('all')}
              className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-600/60 bg-rose-50/70 dark:bg-rose-950/60 text-rose-700 dark:text-rose-200 text-xs font-semibold hover:bg-rose-100 dark:hover:bg-rose-900/70 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {summary.tpsMasuk > 0 ? `Kosongkan Input TPS (${summary.tpsMasuk})` : 'Kosongkan Input TPS'}
            </button>
          )}
          {isFullAccess && onOpenWilayahEditor && (
            <button
              type="button"
              onClick={onOpenWilayahEditor}
              className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-sky-200 dark:border-[#285DAD] bg-white dark:bg-[#0E2854] text-[#0B3D70] dark:text-sky-100 text-xs font-semibold hover:bg-sky-50 dark:hover:bg-[#13356E] transition-colors"
            >
              <Layers className="w-3.5 h-3.5" />
              Edit No. TPS &amp; Lokasi
            </button>
          )}
          {!isSaksiRestricted && (
            <div className="font-mono text-xs font-bold text-[#0B3D70] dark:text-sky-200 bg-sky-50 dark:bg-[#0E2854] border border-sky-200 dark:border-[#224E94] px-3 py-1.5 rounded-lg tabular-nums">
              TPS Masuk: {summary.tpsMasuk} / {summary.totalTps}
            </div>
          )}
        </div>
      </div>

      {isSaksiRestricted && (
        <div className="rounded-xl bg-sky-50 dark:bg-[#102E60] border border-sky-200 dark:border-blue-700/60 px-4 py-3 flex items-center gap-2.5 text-xs text-sky-950 dark:text-sky-200">
          <Lock className="w-4 h-4 text-[#0B4A82] dark:text-sky-300 shrink-0" />
          <span>
            <strong>Akses Khusus Saksi TPS ({assignedSaksiTps}):</strong> Anda hanya dapat menginput dan memperbarui hasil penghitungan suara di TPS tugas Anda.
          </span>
        </div>
      )}

      {/* Live Real Count Banner (Hanya untuk Calon Kades & Admin) */}
      {!isSaksiRestricted && (
      <section className="rounded-2xl bg-gradient-to-br from-[#093461] via-[#0B4A82] to-[#08695B] dark:from-[#05142E] dark:via-[#09224D] dark:to-[#0E3573] text-white border border-sky-800/30 dark:border-[#1B3E78] shadow-md p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/15 pb-3 text-xs">
          <span className="font-semibold text-emerald-300 dark:text-sky-300">
            Rekapitulasi Perolehan Suara Semua Calon ({summary.tpsMasuk}/{summary.totalTps} TPS Masuk)
          </span>
          <div className="font-mono text-sky-100 dark:text-sky-200 tabular-nums">
            Total Sah: <strong className="text-white">{formatNumberID(summary.totalSah)}</strong> · Tidak Sah:{' '}
            <strong className="text-white">{formatNumberID(summary.tidakSah)}</strong>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 sm:gap-3">
          {summary.perCalonTotals.map((cand, idx) => (
            <div
              key={cand.nomorUrut}
              className={`rounded-xl bg-white/10 dark:bg-[#0E2856]/70 border border-white/15 dark:border-[#285DAD]/70 p-3 space-y-1.5 min-w-0 ${
                idx === summary.perCalonTotals.length - 1 ? 'col-span-2 sm:col-span-1' : ''
              }`}
            >
              <p className="text-[11px] font-semibold text-sky-100 dark:text-sky-200 truncate">
                No. {cand.nomorUrut} · {cand.nama}
              </p>
              <div className="flex items-baseline justify-between gap-2 tabular-nums">
                <span className="font-mono text-lg sm:text-xl font-bold text-white">{cand.pct}%</span>
                <span className="font-mono text-xs text-emerald-300 dark:text-sky-300 shrink-0">
                  {formatNumberID(cand.votes)} suara
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
                <div
                  style={{ width: `${cand.pct}%` }}
                  className="h-full bg-emerald-400 dark:bg-sky-400 rounded-full transition-all duration-300"
                />
              </div>
            </div>
          ))}
        </div>
      </section>
      )}

      {/* TPS Grid */}
      <div
        className={`grid gap-4 ${
          isSaksiRestricted
            ? 'grid-cols-1 max-w-lg'
            : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-4'
        }`}
      >
        {visibleTpsResults.map((item) => {
          const tpsCfg = tpsConfigs.find((t) => t.nomor === item.tps);
          const effectiveDpt = getEffectiveDpt(item.tps, item.dpt);
          const isMyAssignedTps =
            loggedAccount.assignedTps === item.tps ||
            (currentRole === 'saksi' && item.tps === assignedSaksiTps);
          const totalTpsVotes = item.suaraKita + item.suaraKompetitor + item.suaraTidakSah;
          const sah = item.suaraKita + item.suaraKompetitor;

          return (
            <article
              key={item.tps}
              className={`rounded-2xl bg-white dark:bg-[#091C3D] border shadow-xs p-4 flex flex-col justify-between gap-3 ${
                isMyAssignedTps
                  ? 'border-[#0B4A82] ring-1 ring-[#0B4A82] dark:border-sky-400 dark:ring-sky-400/70'
                  : 'border-sky-100 dark:border-[#1B3E78]'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
                      {item.tps}
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-sky-200/85 mt-0.5">
                      {item.dusuns.join(' & ')} · DPT {formatNumberID(effectiveDpt)}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-sky-300/80 mt-0.5 truncate">
                      Lokasi: {tpsCfg?.lokasi || 'Belum diisi'}
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[11px] font-semibold border shrink-0 ${
                      item.terlaporkan
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-blue-950/75 dark:border-blue-700/60 dark:text-sky-200'
                        : 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-[#102E60] dark:border-blue-700/60 dark:text-sky-200'
                    }`}
                  >
                    {item.terlaporkan ? 'Masuk' : 'Menunggu'}
                  </span>
                </div>

                {item.terlaporkan ? (
                  isSaksiRestricted ? (
                    <div className="mt-3 pt-3 border-t border-sky-100/70 dark:border-[#1B3E78] space-y-1.5 text-xs">
                      <p className="font-semibold text-emerald-700 dark:text-sky-300 flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>Laporan suara &amp; C1 sudah terkirim ke Posko Pusat.</span>
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-sky-300/80">
                        Hasil perolehan suara dirahasiakan dan hanya tampil pada dashboard Admin &amp; Calon Kades.
                      </p>
                      {item.fotoC1Nama && (
                        <p className="flex items-center gap-1.5 text-[11px] text-emerald-600 dark:text-sky-300 pt-0.5">
                          <FileImage className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{item.fotoC1Nama}</span>
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="mt-3 pt-3 border-t border-sky-100/70 dark:border-[#1B3E78] space-y-1 text-xs tabular-nums">
                      {E_VOTE_CANDIDATES.map((cand) => {
                        const votes =
                          item.suaraPerCalon && typeof item.suaraPerCalon[cand.nomorUrut] === 'number'
                            ? item.suaraPerCalon[cand.nomorUrut]
                            : cand.nomorUrut === CANDIDATE_INFO.nomorUrut
                            ? item.suaraKita
                            : 0;
                        const pct = sah > 0 ? Math.round((votes / sah) * 100) : 0;
                        const isOurs = cand.nomorUrut === CANDIDATE_INFO.nomorUrut;
                        return (
                          <div key={cand.nomorUrut} className="flex justify-between gap-2">
                            <span className="text-slate-600 dark:text-sky-200/85 truncate">
                              {cand.nomorUrut}. {cand.nama.split(',')[0]}
                            </span>
                            <strong
                              className={`font-mono shrink-0 ${
                                isOurs
                                  ? 'text-emerald-600 dark:text-sky-300'
                                  : 'text-slate-900 dark:text-[#EFF6FF]'
                              }`}
                            >
                              {votes} ({pct}%)
                            </strong>
                          </div>
                        );
                      })}
                      <div className="flex justify-between pt-1 border-t border-slate-100 dark:border-[#1B3E78]">
                        <span className="text-slate-500 dark:text-sky-300/80">Tidak Sah / Total</span>
                        <span className="font-mono text-slate-600 dark:text-sky-200">
                          {item.suaraTidakSah} / {totalTpsVotes}
                        </span>
                      </div>
                      {item.fotoC1Nama && (
                        <p className="flex items-center gap-1.5 text-[11px] text-emerald-600 dark:text-sky-300 pt-1">
                          <FileImage className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{item.fotoC1Nama}</span>
                        </p>
                      )}
                    </div>
                  )
                ) : (
                  <p className="mt-3 pt-3 border-t border-sky-100/70 dark:border-[#1B3E78] text-xs text-slate-500 dark:text-sky-300/80">
                    {isSaksiRestricted
                      ? 'Belum ada laporan suara dikirim dari TPS ini.'
                      : item.catatan || 'Belum ada laporan hasil suara masuk.'}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <p className="text-[11px] text-slate-500 dark:text-sky-300/80 truncate">
                  Saksi: {item.saksiNama || 'Belum ditetapkan'} · {formatRelativeTimeID(item.updatedAt)}
                </p>

                {canEditTps(item) ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openTpsEditor(item)}
                      className={`flex-1 min-h-[42px] rounded-xl text-xs font-semibold transition-colors ${
                        item.terlaporkan
                          ? 'border border-sky-200 dark:border-[#285DAD] dark:bg-[#0E2854] text-[#0B3D70] dark:text-sky-100 hover:bg-sky-50 dark:hover:bg-[#13356E]'
                          : 'bg-emerald-600 dark:bg-blue-600 text-white hover:bg-emerald-700 dark:hover:bg-blue-500'
                      }`}
                    >
                      {item.terlaporkan ? 'Perbarui Data & Foto C1' : 'Input Hasil Suara TPS'}
                    </button>
                    {isFullAccess && item.terlaporkan && onClearSingleTpsResult && (
                      <button
                        type="button"
                        onClick={() => setConfirmResetMode(item.tps)}
                        title={`Kosongkan data ${item.tps}`}
                        aria-label={`Kosongkan data ${item.tps}`}
                        className="min-h-[42px] min-w-[42px] inline-flex items-center justify-center rounded-xl border border-rose-200 dark:border-rose-600/60 bg-rose-50/70 dark:bg-rose-950/60 text-rose-700 dark:text-rose-200 hover:bg-rose-100 dark:hover:bg-rose-900/70 transition-colors shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400 dark:text-sky-400/75 py-2">
                    <Lock className="w-3 h-3" />
                    <span>Khusus Tim {item.tps}</span>
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {/* Modal Input Suara Saksi TPS */}
      {selectedTps && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 dark:bg-black/75 backdrop-blur-xs sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Input Suara ${selectedTps.tps}`}
        >
          <div className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-2xl">
            <div className="sticky top-0 bg-[#F5F9FC] dark:bg-[#0E2854] px-5 py-4 border-b border-sky-100 dark:border-[#1B3E78] flex items-center justify-between z-10">
              <div>
                <h2 className="font-display text-lg font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
                  Input Rekap {selectedTps.tps} · {selectedTps.dusuns.join(' & ')}
                </h2>
                <p className="text-xs text-slate-500 dark:text-sky-200/80 tabular-nums">
                  {(() => {
                    const effDpt = getEffectiveDpt(selectedTps.tps, selectedTps.dpt);
                    return effDpt > 0
                      ? `Kapasitas DPT maksimal: ${formatNumberID(effDpt)} pemilih`
                      : 'DPT belum ditetapkan (bebas input sesuai berita acara KPPS)';
                  })()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTps(null)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-sky-100/70 dark:hover:bg-[#13356E] text-[#0B3D70] dark:text-sky-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              {formError && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/70 border border-rose-200 dark:border-rose-700/60 text-xs text-rose-800 dark:text-rose-200">
                  <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="space-y-2.5">
                <span className="block text-xs font-semibold text-slate-700 dark:text-sky-200">
                  Perolehan Suara Setiap Calon (01 – 05)
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {E_VOTE_CANDIDATES.map((cand) => {
                    const isOurs = cand.nomorUrut === CANDIDATE_INFO.nomorUrut;
                    const effDpt = getEffectiveDpt(selectedTps.tps, selectedTps.dpt);
                    return (
                      <div
                        key={cand.nomorUrut}
                        className={`rounded-xl border p-2.5 ${
                          isOurs
                            ? 'border-emerald-300 bg-emerald-50/40 dark:border-blue-600/70 dark:bg-blue-950/55'
                            : 'border-slate-200 bg-slate-50/40 dark:border-[#224E94] dark:bg-[#0E2854]'
                        }`}
                      >
                        <label
                          htmlFor={`tps-cand-${cand.nomorUrut}`}
                          className={`block text-[11px] font-semibold mb-1 truncate ${
                            isOurs
                              ? 'text-emerald-800 dark:text-sky-200'
                              : 'text-slate-700 dark:text-sky-100'
                          }`}
                        >
                          No. {cand.nomorUrut} · {cand.nama}
                        </label>
                        <input
                          id={`tps-cand-${cand.nomorUrut}`}
                          type="number"
                          min={0}
                          max={effDpt > 0 ? effDpt : undefined}
                          placeholder="0"
                          value={candidateVotes[cand.nomorUrut] ?? ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setCandidateVotes((prev) => ({ ...prev, [cand.nomorUrut]: val }));
                            setFormError(null);
                          }}
                          className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-[#285DAD] bg-white dark:bg-[#091C3D] px-3 text-sm font-mono font-bold text-slate-900 dark:text-[#EFF6FF] dark:placeholder:text-sky-400/50"
                        />
                      </div>
                    );
                  })}

                  <div className="rounded-xl border border-amber-200 bg-amber-50/40 dark:border-amber-600/50 dark:bg-[#1B2336]/80 p-2.5">
                    <label
                      htmlFor="tps-tidaksah"
                      className="block text-[11px] font-semibold text-amber-900 dark:text-amber-200 mb-1"
                    >
                      Suara Tidak Sah
                    </label>
                    <input
                      id="tps-tidaksah"
                      type="number"
                      min={0}
                      max={(() => {
                        const effDpt = getEffectiveDpt(selectedTps.tps, selectedTps.dpt);
                        return effDpt > 0 ? effDpt : undefined;
                      })()}
                      placeholder="0"
                      value={suaraTidakSah}
                      onChange={(e) => {
                        setSuaraTidakSah(e.target.value);
                        setFormError(null);
                      }}
                      className="w-full min-h-[42px] rounded-lg border border-amber-300 dark:border-amber-600/60 bg-white dark:bg-[#091C3D] px-3 text-sm font-mono font-bold text-slate-900 dark:text-[#EFF6FF] dark:placeholder:text-amber-300/40"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label htmlFor="tps-saksi" className="block text-xs font-semibold text-slate-700 dark:text-sky-200 mb-1">
                  Nama Saksi Bertugas
                </label>
                <input
                  id="tps-saksi"
                  type="text"
                  placeholder={`Masukkan nama saksi (default: ${loggedAccount.namaKetua})`}
                  value={saksiNama}
                  onChange={(e) => setSaksiNama(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-[#224E94] dark:bg-[#0E2854] dark:text-[#EFF6FF] dark:placeholder:text-sky-400/55 px-3 text-sm"
                />
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-semibold text-slate-700 dark:text-sky-200">
                  Bukti Foto Formulir C1 / Plano TPS
                </span>

                <label className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-dashed border-[#0B4A82] dark:border-sky-500/70 bg-[#F5F9FC] dark:bg-[#0E2854] text-xs font-semibold text-[#0B3D70] dark:text-sky-200 hover:bg-sky-100/60 dark:hover:bg-[#13356E] cursor-pointer">
                  <Camera className="w-4 h-4" />
                  <span>Pilih / Foto Formulir C1</span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handleFileChange}
                    className="sr-only"
                  />
                </label>

                {fotoC1Nama && (
                  <div className="rounded-xl border border-emerald-200 dark:border-blue-700/60 bg-emerald-50/50 dark:bg-blue-950/60 p-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-sky-300 shrink-0" />
                      <span className="text-xs font-medium text-emerald-900 dark:text-sky-100 truncate">
                        {fotoC1Nama}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setFotoC1Nama(null);
                        setFotoC1Url(null);
                      }}
                      className="text-xs text-slate-500 dark:text-sky-300 hover:text-rose-600 dark:hover:text-rose-300"
                    >
                      Hapus
                    </button>
                  </div>
                )}

                {fotoC1Url && (
                  <img
                    src={fotoC1Url}
                    alt={`Pratinjau C1 ${selectedTps.tps}`}
                    className="w-full max-h-48 object-contain rounded-xl border border-sky-100 dark:border-[#224E94] bg-[#F5F9FC] dark:bg-[#0E2854]"
                  />
                )}
              </div>

              <div>
                <label htmlFor="tps-cat" className="block text-xs font-semibold text-slate-700 dark:text-sky-200 mb-1">
                  Catatan Saksi / Berita Acara
                </label>
                <textarea
                  id="tps-cat"
                  rows={2}
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                  className="w-full rounded-xl border border-sky-200 dark:border-[#224E94] dark:bg-[#0E2854] dark:text-[#EFF6FF] p-3 text-sm"
                />
              </div>

              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedTps(null)}
                  className="flex-1 min-h-[44px] rounded-xl border border-sky-200 dark:border-[#285DAD] dark:bg-[#0E2854] text-sm font-semibold text-slate-700 dark:text-sky-100 hover:bg-sky-50 dark:hover:bg-[#13356E]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 dark:bg-blue-600 text-white text-sm font-semibold hover:bg-emerald-700 dark:hover:bg-blue-500 transition-colors"
                >
                  <Send className="w-4 h-4" />
                  Kirim &amp; Hitung Real-Time
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Pengosongan Input TPS */}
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
