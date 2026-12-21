import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart2,
  ClipboardCheck,
  Lock,
  MapPin,
  Plus,
  Users,
} from 'lucide-react';
import {
  CANDIDATE_INFO,
  DUSUN_LIST,
  E_VOTE_CANDIDATES,
  ROLE_PROFILES,
  TPS_CONFIGS,
} from '../data/mockWakanData';
import {
  ActiveTab,
  DptEntry,
  DusunName,
  TeamAccount,
  TeamMember,
  TpsConfig,
  TpsResult,
  UserRole,
  Voter,
} from '../types/campaign';
import { computeCampaignStats } from '../utils/campaignStats';
import { formatNumberID } from '../utils/notifications';
import { isFullAccessRole } from '../utils/permissions';
import { AnalisisPeluangCard } from './AnalisisPeluangCard';
import { PetaSuaraChart } from './PetaSuaraChart';
import { VoteDistributionCharts } from './VoteDistributionCharts';

interface DashboardViewProps {
  currentRole: UserRole;
  loggedAccount: TeamAccount;
  voters: Voter[];
  dptList?: DptEntry[];
  team: TeamMember[];
  tpsResults: TpsResult[];
  tpsConfigs?: TpsConfig[];
  dusunList?: DusunName[];
  onNavigate: (tab: ActiveTab) => void;
  onQuickAddVoter: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  currentRole,
  loggedAccount,
  voters,
  dptList = [],
  team,
  tpsResults,
  tpsConfigs = TPS_CONFIGS,
  dusunList = DUSUN_LIST,
  onNavigate,
  onQuickAddVoter,
}) => {
  const roleProfile = ROLE_PROFILES[currentRole] || ROLE_PROFILES.admin;
  const isTpsLocked = loggedAccount.assignedTps !== 'SEMUA';
  const lockedTpsConfig = isTpsLocked
    ? tpsConfigs.find((t) => t.nomor === loggedAccount.assignedTps)
    : undefined;

  const filterTps = isTpsLocked ? loggedAccount.assignedTps : undefined;
  const scopeDusun: DusunName | undefined =
    !isTpsLocked && currentRole === 'kordus' ? roleProfile.scopeDusun : undefined;

  const stats = useMemo(
    () =>
      computeCampaignStats(
        voters,
        tpsResults,
        filterTps,
        scopeDusun,
        tpsConfigs,
        dusunList,
        dptList
      ),
    [voters, tpsResults, filterTps, scopeDusun, tpsConfigs, dusunList, dptList]
  );

  const globalStats = useMemo(
    () =>
      computeCampaignStats(
        voters,
        tpsResults,
        undefined,
        undefined,
        tpsConfigs,
        dusunList,
        dptList
      ),
    [voters, tpsResults, tpsConfigs, dusunList, dptList]
  );

  const [bannerImgFailed, setBannerImgFailed] = useState(false);
  const [avatarImgFailed, setAvatarImgFailed] = useState(false);

  const activeVolunteers = useMemo(() => {
    const filtered = isTpsLocked
      ? team.filter((m) => m.aktif && (m.tps === loggedAccount.assignedTps || m.dusun === 'Semua Dusun'))
      : scopeDusun
      ? team.filter((m) => m.aktif && (m.dusun === scopeDusun || m.dusun === 'Semua Dusun'))
      : team.filter((m) => m.aktif);
    return filtered.length;
  }, [team, isTpsLocked, loggedAccount.assignedTps, scopeDusun]);

  const kordusRtList = useMemo(() => {
    if (currentRole !== 'kordus' || !scopeDusun) return [];
    return team.filter(
      (m) =>
        m.dusun === scopeDusun &&
        (m.peran === 'Koordinator RT' || m.peran === 'Penggalang Tokoh' || m.peran === 'Koordinator Dusun')
    );
  }, [team, currentRole, scopeDusun]);

  const competitorBreakdown = useMemo(() => {
    const scoped = voters.filter((v) => {
      if (v.status !== 'kompetitor') return false;
      if (filterTps && v.tps !== filterTps) return false;
      if (scopeDusun && v.dusun !== scopeDusun) return false;
      return true;
    });
    const counts = new Map<string, number>();
    for (const v of scoped) {
      const no = v.kandidatLainNomor?.trim();
      const nm = v.kandidatLainNama?.trim();
      const key =
        no && nm
          ? `No. ${no} ${nm}`
          : no
          ? `Calon No. ${no}`
          : nm
          ? nm
          : 'Belum dirinci';
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count);
  }, [voters, filterTps, scopeDusun]);

  const realCountPerCalon = useMemo(() => {
    const reported = tpsResults.filter((r) => r.terlaporkan);
    const totalSah = globalStats.realCount.totalSuaraSah;
    return E_VOTE_CANDIDATES.map((cand) => {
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
  }, [tpsResults, globalStats.realCount.totalSuaraSah]);

  const primaryAction = () => {
    if (currentRole === 'saksi') {
      onNavigate('saksi');
    } else {
      onQuickAddVoter();
    }
  };

  const primaryActionLabel =
    currentRole === 'saksi'
      ? 'Input Rekap TPS Hari-H'
      : currentRole === 'relawan'
      ? 'Catat Pemilih Door-to-Door'
      : 'Tambah Data Pemilih';



  return (
    <div className="space-y-6">
      {/* Command Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-[#093461] dark:bg-[#071A3A] text-white border border-sky-800/40 dark:border-blue-700/50 shadow-sm">
        {!bannerImgFailed && (
          <img
            src="/src/assets/images/banner_desa_wakan_1795847599133.jpg"
            alt="Pemandangan Desa Wakan"
            referrerPolicy="no-referrer"
            onError={() => setBannerImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-30"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-[#093461]/95 via-[#0B4A82]/90 to-[#08695B]/90 dark:from-[#041229]/95 dark:via-[#092046]/92 dark:to-[#11346E]/92" />

        <div className="relative px-5 py-7 sm:px-8 sm:py-9 flex flex-col items-center text-center">
          <div className="w-36 h-44 sm:w-44 sm:h-52 lg:w-48 lg:h-56 rounded-2xl overflow-hidden border-2 border-emerald-300/85 dark:border-sky-300/85 bg-[#0B3D70] dark:bg-[#09224D] shrink-0 flex items-center justify-center shadow-xl">
            {!avatarImgFailed ? (
              <img
                src={CANDIDATE_INFO.fotoUrl}
                alt={CANDIDATE_INFO.nama}
                referrerPolicy="no-referrer"
                onError={() => setAvatarImgFailed(true)}
                className="w-full h-full object-cover object-top"
              />
            ) : (
              <span className="font-display font-bold text-4xl text-emerald-300 dark:text-sky-300">
                {CANDIDATE_INFO.nomorUrut}
              </span>
            )}
          </div>

          <div className="mt-4 max-w-2xl mx-auto">
            <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-white text-balance">
              {CANDIDATE_INFO.nama}
            </h1>
            <p className="text-sm sm:text-base font-bold tracking-wider text-emerald-300 dark:text-sky-300 mt-1.5">
              {CANDIDATE_INFO.slogan}
            </p>
            <p className="text-xs sm:text-sm text-sky-100 dark:text-sky-100/90 mt-0.5 leading-relaxed">
              {CANDIDATE_INFO.sloganKepanjangan}
            </p>

            <p className="text-xs font-medium text-emerald-200/95 dark:text-sky-200/95 mt-3">
              Pilkades {CANDIDATE_INFO.desa} {CANDIDATE_INFO.tahun} · Nomor Urut {CANDIDATE_INFO.nomorUrut} · {dusunList.length} Dusun · {tpsConfigs.length} TPS
            </p>
            <p className="text-xs text-sky-100/90 dark:text-sky-200/90 mt-1.5 inline-flex flex-wrap items-center justify-center gap-1.5">
              {isTpsLocked && <Lock className="w-3.5 h-3.5 text-emerald-300 dark:text-sky-300 shrink-0" />}
              <span>
                Login Aktif: <strong className="text-white">{loggedAccount.namaTim}</strong> (
                {isTpsLocked && lockedTpsConfig
                  ? `${loggedAccount.assignedTps} · Dusun ${lockedTpsConfig.dusuns.join(' & ')}`
                  : roleProfile.jabatan}
                )
              </span>
            </p>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={primaryAction}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 dark:bg-blue-500 text-white text-sm font-bold hover:bg-emerald-400 dark:hover:bg-blue-400 transition-colors whitespace-nowrap shadow-sm"
            >
              <Plus className="w-4 h-4" />
              {primaryActionLabel}
            </button>
          </div>
        </div>
      </section>

      {/* Setup Readiness Banner when initial data is empty */}
      {isFullAccessRole(currentRole) && stats.totalDpt === 0 && team.length === 0 && voters.length === 0 && (
        <section className="rounded-2xl bg-gradient-to-r from-sky-50 via-white to-emerald-50 dark:from-[#091C3D] dark:via-[#0D2550] dark:to-[#113166] border border-sky-200 dark:border-[#224E94] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xs">
          <div className="space-y-1">
            <h2 className="font-display text-sm sm:text-base font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
              Aplikasi Siap Pakai · Data Awal Masih Kosong
            </h2>
            <p className="text-xs sm:text-sm text-slate-700 dark:text-sky-100/90 leading-relaxed">
              Silakan lengkapi data resmi melalui menu <strong>DPT 2027</strong> (tambah/impor DPT &amp; atur lokasi TPS), lalu buat akun <strong>Kordus</strong> (khusus input pemilih) dan <strong>Saksi TPS</strong> (khusus input hasil suara TPS) di menu <strong>Tim &amp; Akun</strong>.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('dpt')}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white dark:bg-[#13356E] border border-sky-200 dark:border-[#285DAD] text-xs font-bold text-[#0B3D70] dark:text-sky-100 hover:bg-sky-50 dark:hover:bg-[#184185] transition-colors"
            >
              Isi DPT &amp; Lokasi TPS
            </button>
            <button
              type="button"
              onClick={() => onNavigate('tim')}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#0B4A82] to-[#059669] dark:from-[#1D4ED8] dark:to-[#0284C7] text-white text-xs font-bold hover:from-[#093461] hover:to-[#047857] transition-colors"
            >
              Buat Akun Tim / Saksi
            </button>
          </div>
        </section>
      )}

      {/* 5 Main Summary KPI Cards */}
      <section aria-label="Ringkasan Statistik Pemenangan">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-4">
          <div className="rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs p-3.5 sm:p-5 min-w-0">
            <p className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-sky-300/85">
              {isTpsLocked
                ? `DPT ${loggedAccount.assignedTps}`
                : scopeDusun
                ? `DPT ${scopeDusun}`
                : 'Total DPT Desa'}
            </p>
            <p className="font-mono text-xl sm:text-3xl font-bold text-[#0B3D70] dark:text-[#EFF6FF] mt-1 sm:mt-1.5 tabular-nums">
              {formatNumberID(stats.totalDpt)}
            </p>
            <p className="text-[11px] sm:text-xs text-slate-600 dark:text-sky-200/80 mt-1 sm:mt-1.5 tabular-nums">
              {stats.totalDpt > 0
                ? `${stats.byTps.length} TPS · ${stats.byDusun.length} Dusun`
                : 'Menunggu impor DPT'}
            </p>
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs p-3.5 sm:p-5 min-w-0">
            <div className="flex items-center justify-between gap-1">
              <p className="text-[11px] sm:text-xs font-medium text-[#0B4A82] dark:text-sky-300 truncate">
                Target Menang Muhrim
              </p>
              {isFullAccessRole(currentRole) && !isTpsLocked && (
                <button
                  type="button"
                  onClick={() => onNavigate('target')}
                  className="text-[10px] font-bold text-[#0284C7] dark:text-sky-300 hover:underline shrink-0"
                >
                  Ubah
                </button>
              )}
            </div>
            <p className="font-mono text-xl sm:text-3xl font-bold text-[#0284C7] dark:text-sky-400 mt-1 sm:mt-1.5 tabular-nums">
              {formatNumberID(stats.targetMenang)}
            </p>
            <p className="text-[11px] sm:text-xs text-slate-600 dark:text-sky-200/80 mt-1 sm:mt-1.5 tabular-nums">
              {stats.totalDpt > 0
                ? `${stats.persenTargetDariDpt}% dari Total DPT`
                : 'Belum diatur'}
            </p>
          </div>

          <div className="rounded-2xl bg-emerald-50/55 dark:bg-blue-950/75 border border-emerald-200/80 dark:border-blue-700/60 shadow-xs p-3.5 sm:p-5 min-w-0">
            <p className="text-[11px] sm:text-xs font-medium text-emerald-700 dark:text-sky-300">Suara Terkunci (Pasti)</p>
            <p className="font-mono text-xl sm:text-3xl font-bold text-emerald-700 dark:text-sky-300 mt-1 sm:mt-1.5 tabular-nums">
              {formatNumberID(stats.suaraTerkunci)}
            </p>
            <p className="text-[11px] sm:text-xs text-emerald-800/80 dark:text-sky-200/85 mt-1 sm:mt-1.5 tabular-nums">
              {stats.persenDariTargetMenang}% dari target menang
            </p>
          </div>

          <div className="rounded-2xl bg-sky-50/55 dark:bg-[#0E2854] border border-sky-200/80 dark:border-[#224E94] shadow-xs p-3.5 sm:p-5 min-w-0">
            <p className="text-[11px] sm:text-xs font-medium text-sky-800 dark:text-sky-200">Pemilih Mengambang</p>
            <p className="font-mono text-xl sm:text-3xl font-bold text-[#0B3D70] dark:text-[#EFF6FF] mt-1 sm:mt-1.5 tabular-nums">
              {formatNumberID(stats.pemilihMengambang)}
            </p>
            <p className="text-[11px] sm:text-xs text-slate-600 dark:text-sky-300/80 mt-1 sm:mt-1.5">
              Ragu-ragu · Perlu pendekatan
            </p>
          </div>

          <div className="col-span-2 md:col-span-1 rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs p-3.5 sm:p-5 min-w-0">
            <p className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-sky-300/85">Relawan Aktif</p>
            <p className="font-mono text-xl sm:text-3xl font-bold text-[#0B3D70] dark:text-[#EFF6FF] mt-1 sm:mt-1.5 tabular-nums">
              {formatNumberID(activeVolunteers)}
            </p>
            <p className="text-[11px] sm:text-xs text-slate-600 dark:text-sky-200/80 mt-1 sm:mt-1.5">
              Personel terverifikasi lapangan
            </p>
          </div>
        </div>
      </section>

      {/* Door-to-Door Progress Indicator */}
      <section className="rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-4">
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
              Progres Pendataan Pintu ke Pintu (Door-to-Door)
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-sky-200/85 mt-0.5">
              {formatNumberID(stats.totalTerdata)} dari {formatNumberID(stats.totalDpt)} pemilih sudah terpetakan dukungannya (khusus pemetaan relawan/kordus, terpisah dari Real Count &amp; Quick Count saksi TPS)
            </p>
          </div>
          <div className="text-left sm:text-right">
            <span className="font-mono text-2xl font-bold text-[#0B3D70] dark:text-sky-300 tabular-nums">
              {stats.persenDoorToDoor}%
            </span>
            <span className="block text-xs text-slate-500 dark:text-sky-300/80">Cakupan Pendataan</span>
          </div>
        </div>

        <div
          className="h-4 w-full rounded-full bg-slate-100 dark:bg-[#0E2854] overflow-hidden flex"
          role="img"
          aria-label={`Pasti ${stats.suaraTerkunci}, Ragu-ragu ${stats.pemilihMengambang}, Belum menentukan pilihan ${stats.belumMenentukan}, Kandidat lain ${stats.suaraKompetitor}, Belum terdata ${stats.belumTerdata}`}
        >
          <div
            style={{ width: `${(stats.suaraTerkunci / Math.max(1, stats.totalDpt)) * 100}%` }}
            className="bg-emerald-600 dark:bg-blue-500 transition-all duration-300"
          />
          <div
            style={{ width: `${(stats.pemilihMengambang / Math.max(1, stats.totalDpt)) * 100}%` }}
            className="bg-sky-500 dark:bg-sky-400 transition-all duration-300"
          />
          <div
            style={{ width: `${(stats.belumMenentukan / Math.max(1, stats.totalDpt)) * 100}%` }}
            className="bg-amber-500 transition-all duration-300"
          />
          <div
            style={{ width: `${(stats.suaraKompetitor / Math.max(1, stats.totalDpt)) * 100}%` }}
            className="bg-rose-500 transition-all duration-300"
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mt-4 pt-4 border-t border-slate-100 dark:border-[#1B3E78] text-xs">
          {[
            { label: 'Pasti Mendukung', value: stats.suaraTerkunci, color: 'bg-emerald-600 dark:bg-blue-500' },
            { label: 'Ragu-ragu', value: stats.pemilihMengambang, color: 'bg-sky-500 dark:bg-sky-400' },
            { label: 'Belum Menentukan', value: stats.belumMenentukan, color: 'bg-amber-500' },
            { label: 'Kandidat Lain', value: stats.suaraKompetitor, color: 'bg-rose-500' },
            { label: 'Belum Terdata', value: stats.belumTerdata, color: 'bg-slate-300 dark:bg-[#224E94]' },
          ].map((item) => {
            const pct =
              stats.totalDpt > 0 ? ((item.value / stats.totalDpt) * 100).toFixed(1) : '0.0';
            return (
              <div key={item.label} className="flex items-start gap-2 min-w-0">
                <span className={`w-3 h-3 rounded-sm ${item.color} shrink-0 mt-0.5`} />
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900 dark:text-[#EFF6FF] leading-snug">{item.label}</p>
                  <p className="font-mono text-[11px] sm:text-xs text-slate-600 dark:text-sky-200/85 tabular-nums mt-0.5">
                    {formatNumberID(item.value)} ({pct}%)
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {competitorBreakdown.length > 0 && (
          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-[#1B3E78] flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold text-rose-800 dark:text-rose-300">Rincian Pilihan Kandidat Lain:</span>
            {competitorBreakdown.map((item) => (
              <span
                key={item.label}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-700/60 text-rose-900 dark:text-rose-200 font-medium tabular-nums"
              >
                <span>{item.label}</span>
                <strong className="font-mono">({formatNumberID(item.count)})</strong>
              </span>
            ))}
          </div>
        )}
      </section>

      {/* Main Split: Peta Sebaran Suara 24 Dusun & 12 TPS + Live Real Count Snapshot (directly below Door-to-Door) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8">
          <VoteDistributionCharts
            byDusun={stats.byDusun}
            byTps={stats.byTps}
            suaraTerkunci={stats.suaraTerkunci}
            pemilihMengambang={stats.pemilihMengambang}
            belumMenentukan={stats.belumMenentukan}
            suaraKompetitor={stats.suaraKompetitor}
            belumTerdata={stats.belumTerdata}
          />
        </div>

        {/* Right Column */}
        <div className="lg:col-span-4 space-y-6">
          <section className="rounded-2xl bg-gradient-to-br from-[#093461] via-[#0B4A82] to-[#08695B] dark:from-[#05142E] dark:via-[#09224D] dark:to-[#0E3573] text-white border border-sky-800/30 dark:border-blue-700/50 shadow-sm p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="font-display text-base font-bold">Real Count 12 TPS</h2>
              <span className="font-mono text-xs text-emerald-300 dark:text-sky-300 tabular-nums">
                {globalStats.realCount.tpsMasuk} / {globalStats.realCount.totalTps} TPS
              </span>
            </div>
            <p className="text-xs text-sky-100 dark:text-sky-200/85">
              Bersumber murni dari inputan resmi Saksi TPS &amp; formulir C1 di 12 TPS Desa Wakan (bukan dari pendataan door-to-door).
            </p>

            <div className="mt-4 space-y-3">
              {realCountPerCalon.map((cand) => (
                <div key={cand.nomorUrut}>
                  <div className="flex flex-wrap items-baseline justify-between text-xs mb-1 gap-x-2 gap-y-0.5">
                    <span className="font-semibold text-white min-w-0 break-words">
                      {cand.nomorUrut}. {cand.nama}
                    </span>
                    <span className="font-mono font-bold text-emerald-300 dark:text-sky-300 tabular-nums shrink-0">
                      {cand.pct}% · {formatNumberID(cand.votes)} suara
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-white/15 overflow-hidden">
                    <div
                      style={{ width: `${cand.pct}%` }}
                      className="h-full bg-emerald-400 dark:bg-sky-400 rounded-full transition-all duration-300"
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 pt-4 border-t border-white/15 flex items-center justify-between text-xs text-sky-100 dark:text-sky-200/90 tabular-nums">
              <span>Tidak Sah: {formatNumberID(globalStats.realCount.suaraTidakSah)}</span>
              <span>Total Sah: {formatNumberID(globalStats.realCount.totalSuaraSah)}</span>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => onNavigate('quickcount')}
                className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 dark:bg-blue-500 text-white text-xs sm:text-sm font-bold hover:bg-emerald-400 dark:hover:bg-blue-400 transition-colors shadow-xs"
              >
                <BarChart2 className="w-4 h-4" />
                Input &amp; Hasil Quick Count Semua Calon
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('saksi')}
                className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 rounded-xl bg-white/12 border border-white/20 text-white text-xs font-semibold hover:bg-white/20 transition-colors"
              >
                <ClipboardCheck className="w-4 h-4" />
                Buka Tabulasi 12 TPS
              </button>
            </div>
          </section>

          {currentRole === 'kordus' && kordusRtList.length > 0 && (
            <section className="rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs p-5">
              <div className="flex items-center gap-2 mb-3">
                <Users className="w-4 h-4 text-[#0B3D70] dark:text-sky-400" />
                <h2 className="font-display text-base font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
                  Kinerja Tim Dusun {scopeDusun}
                </h2>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-[#1B3E78]">
                {kordusRtList.map((member) => {
                  const pct =
                    member.targetCapaian > 0
                      ? Math.min(100, Math.round((member.capaianSaatIni / member.targetCapaian) * 100))
                      : 0;
                  return (
                    <div key={member.id} className="py-3 first:pt-0 last:pb-0">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-900 dark:text-[#EFF6FF]">{member.nama}</span>
                        <span className="font-mono text-emerald-700 dark:text-sky-300 font-semibold tabular-nums">
                          {member.capaianSaatIni}/{member.targetCapaian} ({pct}%)
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-sky-300/80 mt-0.5">{member.jabatanDetail}</p>
                      <div className="h-1.5 bg-slate-100 dark:bg-[#0E2854] rounded-full overflow-hidden mt-1.5">
                        <div
                          style={{ width: `${pct}%` }}
                          className="h-full bg-emerald-600 dark:bg-blue-500 rounded-full"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          <section className="rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs p-5">
            <h2 className="font-display text-sm font-bold text-[#0B3D70] dark:text-[#EFF6FF] mb-3">
              Akses Cepat Lapangan
            </h2>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => onNavigate('pemilih')}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-sky-100 dark:border-[#1B3E78] hover:border-[#0B4A82] dark:hover:border-sky-500/60 hover:bg-sky-50/60 dark:hover:bg-[#0E2854] flex items-center justify-between text-sm font-medium text-slate-800 dark:text-sky-100 transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <MapPin className="w-4 h-4 text-emerald-600 dark:text-sky-400" />
                  Pemetaan Suara 24 Dusun
                </span>
                <ArrowRight className="w-4 h-4 text-slate-400 dark:text-sky-400" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('quickcount')}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-sky-100 dark:border-[#1B3E78] hover:border-[#0B4A82] dark:hover:border-sky-500/60 hover:bg-sky-50/60 dark:hover:bg-[#0E2854] flex items-center justify-between text-sm font-medium text-slate-800 dark:text-sky-100 transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <BarChart2 className="w-4 h-4 text-[#0284C7] dark:text-sky-400" />
                  Quick Count &amp; Real Count (Inputan Saksi TPS)
                </span>
                <ArrowRight className="w-4 h-4 text-slate-400 dark:text-sky-400" />
              </button>
            </div>
          </section>
        </div>
      </div>

      {/* Peta Suara Dusun: Target vs Capaian */}
      <PetaSuaraChart
        byDusun={stats.byDusun}
        onNavigate={onNavigate}
        onQuickAddVoter={currentRole === 'saksi' ? undefined : onQuickAddVoter}
      />

      {/* Analisis Peluang Kemenangan per Dusun (Pasti vs Total DPT) */}
      <AnalisisPeluangCard byDusun={stats.byDusun} onNavigate={onNavigate} />
    </div>
  );
};
