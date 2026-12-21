import { DEFAULT_TARGET_CONFIG, DUSUN_LIST, TPS_CONFIGS } from '../data/mockWakanData';
import { DptEntry, DusunName, TpsConfig, TpsResult, Voter } from '../types/campaign';

export interface DusunAggregate {
  dusun: DusunName;
  tps: string;
  dpt: number;
  targetSuara: number;
  pasti: number;
  ragu: number;
  belumMenentukan: number;
  kompetitor: number;
  belum: number;
  terdata: number;
  persenCapaianTarget: number;
}

export interface TpsAggregate {
  nomor: string;
  dusuns: DusunName[];
  lokasi: string;
  dpt: number;
  targetSuara: number;
  pasti: number;
  ragu: number;
  belumMenentukan: number;
  kompetitor: number;
  belum: number;
  terdata: number;
}

export interface OverallStats {
  totalDpt: number;
  targetMenang: number;
  isCustomTarget: boolean;
  persenTargetDariDpt: number;
  suaraTerkunci: number;
  pemilihMengambang: number;
  belumMenentukan: number;
  suaraKompetitor: number;
  belumTerdata: number;
  totalTerdata: number;
  persenDoorToDoor: number;
  persenDariTargetMenang: number;
  byDusun: DusunAggregate[];
  byTps: TpsAggregate[];
  realCount: {
    tpsMasuk: number;
    totalTps: number;
    suaraKita: number;
    suaraKompetitor: number;
    suaraTidakSah: number;
    totalSuaraSah: number;
    totalSuaraMasuk: number;
    persenKita: number;
    persenKompetitor: number;
  };
}

export function computeCampaignStats(
  voters: Voter[],
  tpsResults: TpsResult[],
  filterTps?: string,
  filterDusun?: DusunName,
  tpsConfigs: TpsConfig[] = TPS_CONFIGS,
  dusunList: DusunName[] = DUSUN_LIST,
  dptList: DptEntry[] = []
): OverallStats {
  const activeConfigs = tpsConfigs.filter((cfg) => {
    if (filterTps && filterTps !== 'SEMUA' && cfg.nomor !== filterTps) return false;
    if (filterDusun && !cfg.dusuns.includes(filterDusun)) return false;
    return true;
  });

  const byTps: TpsAggregate[] = activeConfigs.map((cfg) => {
    const tpsVoters = voters.filter((v) => v.tps === cfg.nomor);
    const addedPasti = tpsVoters.filter((v) => v.status === 'pasti').length;
    const addedRagu = tpsVoters.filter((v) => v.status === 'ragu').length;
    const addedBelumMenentukan = tpsVoters.filter(
      (v) => v.status === 'belum_menentukan' || v.status === 'belum'
    ).length;
    const addedKomp = tpsVoters.filter((v) => v.status === 'kompetitor').length;

    const dptFromList = dptList.filter((d) => d.tps === cfg.nomor).length;
    const effectiveDpt = dptFromList;

    const rawPasti = cfg.baselinePasti + addedPasti;
    const rawRagu = cfg.baselineRagu + addedRagu;
    const rawKomp = cfg.baselineKompetitor + addedKomp;

    const pasti = effectiveDpt > 0 ? Math.min(effectiveDpt, rawPasti) : rawPasti;
    const ragu =
      effectiveDpt > 0 ? Math.min(Math.max(0, effectiveDpt - pasti), rawRagu) : rawRagu;
    const belumMenentukan =
      effectiveDpt > 0
        ? Math.min(Math.max(0, effectiveDpt - pasti - ragu), addedBelumMenentukan)
        : addedBelumMenentukan;
    const kompetitor =
      effectiveDpt > 0
        ? Math.min(Math.max(0, effectiveDpt - pasti - ragu - belumMenentukan), rawKomp)
        : rawKomp;
    const belum =
      effectiveDpt > 0
        ? Math.max(0, effectiveDpt - pasti - ragu - belumMenentukan - kompetitor)
        : 0;
    const terdata = pasti + ragu + belumMenentukan + kompetitor;

    return {
      nomor: cfg.nomor,
      dusuns: cfg.dusuns,
      lokasi: cfg.lokasi,
      dpt: effectiveDpt,
      targetSuara:
        effectiveDpt > 0
          ? cfg.targetSuara > 0 && cfg.targetSuara <= effectiveDpt
            ? cfg.targetSuara
            : Math.floor(effectiveDpt / 2) + 1
          : 0,
      pasti,
      ragu,
      belumMenentukan,
      kompetitor,
      belum,
      terdata,
    };
  });

  const dusunListToCompute: DusunName[] = filterDusun
    ? [filterDusun]
    : filterTps && filterTps !== 'SEMUA'
    ? activeConfigs.flatMap((c) => c.dusuns)
    : dusunList;

  const byDusun: DusunAggregate[] = dusunListToCompute.map((dusun) => {
    const cfg = tpsConfigs.find((t) => t.dusuns.includes(dusun)) || tpsConfigs[0];
    if (!cfg) {
      return {
        dusun,
        tps: '-',
        dpt: 0,
        targetSuara: 0,
        pasti: 0,
        ragu: 0,
        belumMenentukan: 0,
        kompetitor: 0,
        belum: 0,
        terdata: 0,
        persenCapaianTarget: 0,
      };
    }
    const count = Math.max(1, cfg.dusuns.length);
    const idx = Math.max(0, cfg.dusuns.indexOf(dusun));
    const split = (val: number) => {
      const base = Math.floor(val / count);
      const rem = val % count;
      return base + (idx < rem ? 1 : 0);
    };

    const dusunVoters = voters.filter((v) => v.dusun === dusun);
    const addedPasti = dusunVoters.filter((v) => v.status === 'pasti').length;
    const addedRagu = dusunVoters.filter((v) => v.status === 'ragu').length;
    const addedBelumMenentukan = dusunVoters.filter(
      (v) => v.status === 'belum_menentukan' || v.status === 'belum'
    ).length;
    const addedKomp = dusunVoters.filter((v) => v.status === 'kompetitor').length;

    const dptFromList = dptList.filter((d) => d.dusun === dusun).length;
    const dpt = dptFromList;
    const splitTarget = split(cfg.targetSuara);
    const targetSuara =
      dpt > 0
        ? splitTarget > 0 && splitTarget <= dpt
          ? splitTarget
          : Math.floor(dpt / 2) + 1
        : 0;

    const rawPasti = split(cfg.baselinePasti) + addedPasti;
    const rawRagu = split(cfg.baselineRagu) + addedRagu;
    const rawKomp = split(cfg.baselineKompetitor) + addedKomp;

    const pasti = dpt > 0 ? Math.min(dpt, rawPasti) : rawPasti;
    const ragu = dpt > 0 ? Math.min(Math.max(0, dpt - pasti), rawRagu) : rawRagu;
    const belumMenentukan =
      dpt > 0
        ? Math.min(Math.max(0, dpt - pasti - ragu), addedBelumMenentukan)
        : addedBelumMenentukan;
    const kompetitor =
      dpt > 0
        ? Math.min(Math.max(0, dpt - pasti - ragu - belumMenentukan), rawKomp)
        : rawKomp;
    const belum =
      dpt > 0 ? Math.max(0, dpt - pasti - ragu - belumMenentukan - kompetitor) : 0;
    const terdata = pasti + ragu + belumMenentukan + kompetitor;
    const persenCapaianTarget = targetSuara > 0 ? Math.round((pasti / targetSuara) * 100) : 0;

    return {
      dusun,
      tps: cfg.nomor,
      dpt,
      targetSuara,
      pasti,
      ragu,
      belumMenentukan,
      kompetitor,
      belum,
      terdata,
      persenCapaianTarget,
    };
  });

  const isVillageWide = (!filterTps || filterTps === 'SEMUA') && !filterDusun;
  const rawSumDpt = byTps.reduce((acc, t) => acc + t.dpt, 0);
  const totalDpt = rawSumDpt;
  const configuredTotalTarget = activeConfigs.reduce(
    (acc, cfg) => acc + Math.max(0, Number(cfg.targetSuara) || 0),
    0
  );
  const isCustomTarget =
    totalDpt > 0 && configuredTotalTarget > 0 && configuredTotalTarget <= totalDpt;
  const defaultFiveCandidateTarget =
    totalDpt >= DEFAULT_TARGET_CONFIG.jumlahCalon * DEFAULT_TARGET_CONFIG.asumsiPerCalon
      ? DEFAULT_TARGET_CONFIG.asumsiPerCalon +
        (totalDpt - DEFAULT_TARGET_CONFIG.jumlahCalon * DEFAULT_TARGET_CONFIG.asumsiPerCalon)
      : totalDpt > 0
      ? Math.floor(totalDpt / DEFAULT_TARGET_CONFIG.jumlahCalon) + 1
      : 0;
  const targetMenang =
    totalDpt === 0
      ? 0
      : isCustomTarget
      ? configuredTotalTarget
      : isVillageWide
      ? defaultFiveCandidateTarget
      : Math.floor(totalDpt / DEFAULT_TARGET_CONFIG.jumlahCalon) + 1;
  const persenTargetDariDpt =
    totalDpt > 0 ? Number(((targetMenang / totalDpt) * 100).toFixed(1)) : 0;
  const suaraTerkunci = byTps.reduce((acc, t) => acc + t.pasti, 0);
  const pemilihMengambang = byTps.reduce((acc, t) => acc + t.ragu, 0);
  const belumMenentukan = byTps.reduce((acc, t) => acc + t.belumMenentukan, 0);
  const suaraKompetitor = byTps.reduce((acc, t) => acc + t.kompetitor, 0);
  const totalTerdata = suaraTerkunci + pemilihMengambang + belumMenentukan + suaraKompetitor;
  const belumTerdata =
    rawSumDpt > 0
      ? byTps.reduce((acc, t) => acc + t.belum, 0)
      : Math.max(0, totalDpt - totalTerdata);

  const relevantTpsResults = tpsResults.filter((r) => {
    if (filterTps && filterTps !== 'SEMUA' && r.tps !== filterTps) return false;
    if (filterDusun && !r.dusuns.includes(filterDusun)) return false;
    return true;
  });

  const reportedTps = relevantTpsResults.filter((r) => r.terlaporkan);
  const suaraKita = reportedTps.reduce((acc, r) => acc + r.suaraKita, 0);
  const suaraKompRC = reportedTps.reduce((acc, r) => acc + r.suaraKompetitor, 0);
  const suaraTidakSah = reportedTps.reduce((acc, r) => acc + r.suaraTidakSah, 0);
  const totalSuaraSah = suaraKita + suaraKompRC;
  const totalSuaraMasuk = totalSuaraSah + suaraTidakSah;

  return {
    totalDpt,
    targetMenang,
    isCustomTarget,
    persenTargetDariDpt,
    suaraTerkunci,
    pemilihMengambang,
    belumMenentukan,
    suaraKompetitor,
    belumTerdata,
    totalTerdata,
    persenDoorToDoor: totalDpt > 0 ? Math.round((totalTerdata / totalDpt) * 100) : 0,
    persenDariTargetMenang: targetMenang > 0 ? Math.round((suaraTerkunci / targetMenang) * 100) : 0,
    byDusun,
    byTps,
    realCount: {
      tpsMasuk: reportedTps.length,
      totalTps: relevantTpsResults.length,
      suaraKita,
      suaraKompetitor: suaraKompRC,
      suaraTidakSah,
      totalSuaraSah,
      totalSuaraMasuk,
      persenKita: totalSuaraSah > 0 ? Number(((suaraKita / totalSuaraSah) * 100).toFixed(1)) : 0,
      persenKompetitor:
        totalSuaraSah > 0 ? Number(((suaraKompRC / totalSuaraSah) * 100).toFixed(1)) : 0,
    },
  };
}
