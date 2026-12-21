import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookUser,
  Check,
  CheckCircle2,
  ChevronDown,
  Download,
  Edit3,
  Lock,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  CANDIDATE_INFO,
  DUSUN_LIST,
  E_VOTE_CANDIDATES,
  ROLE_PROFILES,
  TPS_CONFIGS,
} from '../data/mockWakanData';
import {
  DptEntry,
  DusunName,
  SupportStatus,
  TeamAccount,
  TpsConfig,
  UserRole,
  Voter,
  VoterCategory,
  VoterLock,
} from '../types/campaign';
import {
  buildVoterLockId,
  normalizeVoterKeyText,
  VoterMutationResult,
} from '../utils/firestoreService';
import { isFullAccessRole } from '../utils/permissions';
import {
  AGE_RANGE_PRESETS,
  AgeRangePreset,
  isAgeFilterActive,
  matchesAgeRange,
} from '../utils/ageFilter';

interface VotersViewProps {
  currentRole: UserRole;
  loggedAccount: TeamAccount;
  voters: Voter[];
  voterLocks?: VoterLock[];
  dptList: DptEntry[];
  tpsConfigs?: TpsConfig[];
  dusunList?: DusunName[];
  onAddVoter: (voter: Omit<Voter, 'id' | 'updatedAt'>) => Promise<VoterMutationResult> | void;
  onUpdateVoter: (
    id: string,
    updates: Omit<Voter, 'id' | 'updatedAt'>
  ) => Promise<VoterMutationResult> | void;
  onDeleteVoter: (id: string) => void;
  openAddOnMount?: boolean;
  onConsumeOpenAdd?: () => void;
  prefillFromDpt?: DptEntry | null;
  onConsumePrefillDpt?: () => void;
  currentUserUid?: string;
  isAdminRole?: boolean;
}

const CATEGORIES: VoterCategory[] = [
  'Petani',
  'Pemuda',
  'Majelis Taklim',
  'Pedagang',
  'Tokoh Masyarakat',
  'Ibu Rumah Tangga',
];

const STATUS_META: Record<
  SupportStatus,
  { label: string; short: string; barColor: string; textColor: string; bgTint: string }
> = {
  pasti: {
    label: 'Pasti Mendukung',
    short: 'Pasti',
    barColor: 'bg-emerald-600 dark:bg-blue-500',
    textColor: 'text-emerald-800 dark:text-sky-200',
    bgTint: 'bg-emerald-50 border-emerald-200 dark:bg-blue-950/75 dark:border-blue-700/60',
  },
  ragu: {
    label: 'Ragu-ragu / Perlu Pendekatan',
    short: 'Ragu-ragu',
    barColor: 'bg-sky-500 dark:bg-sky-400',
    textColor: 'text-sky-900 dark:text-sky-200',
    bgTint: 'bg-sky-50 border-sky-200 dark:bg-[#102E60] dark:border-blue-700/60',
  },
  belum_menentukan: {
    label: 'Belum Menentukan Pilihan',
    short: 'Belum Menentukan',
    barColor: 'bg-amber-500',
    textColor: 'text-amber-800 dark:text-amber-200',
    bgTint: 'bg-amber-50 border-amber-200 dark:bg-[#1B2336]/90 dark:border-amber-600/50',
  },
  kompetitor: {
    label: 'Pendukung Kandidat Lain',
    short: 'Kandidat Lain',
    barColor: 'bg-rose-600 dark:bg-rose-500',
    textColor: 'text-rose-800 dark:text-rose-200',
    bgTint: 'bg-rose-50 border-rose-200 dark:bg-rose-950/65 dark:border-rose-700/60',
  },
  belum: {
    label: 'Belum Terdata',
    short: 'Belum Terdata',
    barColor: 'bg-slate-400 dark:bg-sky-400',
    textColor: 'text-slate-700 dark:text-sky-200',
    bgTint: 'bg-slate-100 border-slate-200 dark:bg-[#0E2854] dark:border-[#224E94]',
  },
};

const DOOR_TO_DOOR_STATUSES: SupportStatus[] = [
  'pasti',
  'ragu',
  'belum_menentukan',
  'kompetitor',
];

function formatCompetitorLabel(voter: Pick<Voter, 'kandidatLainNomor' | 'kandidatLainNama'>): string {
  const no = voter.kandidatLainNomor?.trim();
  const nm = voter.kandidatLainNama?.trim();
  if (no && nm) return `No. ${no} · ${nm}`;
  if (no) return `Calon No. ${no}`;
  if (nm) return nm;
  return '';
}

const ADMIN_INPUT_LABELS = [
  'Admin Input 1',
  'Admin Input 2',
  'Admin Input 3',
  'Admin Input 4',
  'Admin Input 5',
];

function getVoterOperator(voter: Voter): string {
  return voter.operatorInput?.trim() || voter.perekrut?.trim() || 'Admin / Petugas';
}

export const VotersView: React.FC<VotersViewProps> = ({
  currentRole,
  loggedAccount,
  voters,
  voterLocks = [],
  dptList,
  tpsConfigs = TPS_CONFIGS,
  dusunList = DUSUN_LIST,
  onAddVoter,
  onUpdateVoter,
  onDeleteVoter,
  openAddOnMount,
  onConsumeOpenAdd,
  prefillFromDpt,
  onConsumePrefillDpt,
  currentUserUid,
  isAdminRole = false,
}) => {
  const roleProfile = ROLE_PROFILES[currentRole];
  const canDeleteVoter = (voter: Voter) =>
    isAdminRole ||
    !voter.createdByUid ||
    !currentUserUid ||
    voter.createdByUid === currentUserUid;
  const isTpsLocked = loggedAccount.assignedTps !== 'SEMUA';
  const lockedTpsConfig = isTpsLocked
    ? tpsConfigs.find((t) => t.nomor === loggedAccount.assignedTps)
    : undefined;

  const allowedDusuns =
    lockedTpsConfig && lockedTpsConfig.dusuns.length > 0 ? lockedTpsConfig.dusuns : dusunList;
  const allowedTpsList = lockedTpsConfig ? [lockedTpsConfig] : tpsConfigs;

  const [search, setSearch] = useState('');
  const [filterDusun, setFilterDusun] = useState<string>('Semua');
  const [filterTps, setFilterTps] = useState<string>(
    isTpsLocked ? loggedAccount.assignedTps : 'Semua'
  );
  const [filterStatus, setFilterStatus] = useState<SupportStatus | 'Semua'>('Semua');
  const [filterOperator, setFilterOperator] = useState<string>('Semua');
  const [filterAgeRange, setFilterAgeRange] = useState<AgeRangePreset>('Semua');
  const [ageMin, setAgeMin] = useState('');
  const [ageMax, setAgeMax] = useState('');
  const [showOperatorRecap, setShowOperatorRecap] = useState(true);
  const [showTeamLocksList, setShowTeamLocksList] = useState(false);

  const [isModalOpen, setIsModalOpen] = useState(Boolean(openAddOnMount));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [exportSuccess, setExportSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form state
  const [selectedDptId, setSelectedDptId] = useState<string | undefined>(undefined);
  const [nama, setNama] = useState('');
  const [usia, setUsia] = useState('35');
  const [dusun, setDusun] = useState<DusunName>(allowedDusuns[0] || dusunList[0]);
  const [rt, setRt] = useState('-');
  const [tps, setTps] = useState(allowedTpsList[0]?.nomor || 'TPS 01');
  const [kategori, setKategori] = useState<VoterCategory>('Petani');
  const [status, setStatus] = useState<SupportStatus>('pasti');
  const [kandidatLainNomor, setKandidatLainNomor] = useState('');
  const [kandidatLainNama, setKandidatLainNama] = useState('');
  const [aspirasi, setAspirasi] = useState('');
  const [perekrut, setPerekrut] = useState(loggedAccount.namaKetua);
  const [duplicateError, setDuplicateError] = useState<string | null>(null);

  const competitorOptions = useMemo(
    () => E_VOTE_CANDIDATES.filter((c) => c.nomorUrut !== CANDIDATE_INFO.nomorUrut),
    []
  );

  React.useEffect(() => {
    if (openAddOnMount) {
      openCreateModal();
      onConsumeOpenAdd?.();
    }
  }, [openAddOnMount]);

  React.useEffect(() => {
    if (prefillFromDpt) {
      setEditingId(null);
      setSelectedDptId(prefillFromDpt.id);
      setNama(prefillFromDpt.nama);
      setUsia(String(prefillFromDpt.usia));
      setDusun(prefillFromDpt.dusun);
      setRt(prefillFromDpt.rt || '-');
      setTps(prefillFromDpt.tps);
      setKategori('Petani');
      setStatus('pasti');
      setKandidatLainNomor('');
      setKandidatLainNama('');
      setAspirasi('');
      setPerekrut(!isFullAccessRole(currentRole) ? loggedAccount.namaKetua : roleProfile.namaPengguna);
      setDuplicateError(null);
      setIsModalOpen(true);
      onConsumePrefillDpt?.();
    }
  }, [prefillFromDpt]);

  const availableTpsForDusun = useMemo(() => {
    const matching = allowedTpsList.filter((t) => t.dusuns.includes(dusun));
    if (isTpsLocked) {
      return matching.length > 0 ? matching : allowedTpsList;
    }
    const others = allowedTpsList.filter((t) => !t.dusuns.includes(dusun));
    return [...matching, ...others];
  }, [dusun, allowedTpsList, isTpsLocked]);

  const dptCandidatesForSelectedArea = useMemo(() => {
    return dptList
      .filter((d) => d.dusun === dusun && d.tps === tps)
      .map((d) => {
        const normDptName = normalizeVoterKeyText(d.nama);
        const lockId = buildVoterLockId(d.nama, d.dusun, d.tps);
        const matchedVoter = voters.find(
          (v) =>
            v.id !== editingId &&
            ((v.dptId && v.dptId === d.id) ||
              (normalizeVoterKeyText(v.nama) === normDptName &&
                v.dusun === d.dusun &&
                v.tps === d.tps))
        );
        const matchedLock = voterLocks.find(
          (l) =>
            l.voterId !== editingId &&
            (l.id === lockId ||
              (l.dptId && l.dptId === d.id) ||
              (normalizeVoterKeyText(l.nama) === normDptName &&
                l.dusun === d.dusun &&
                l.tps === d.tps))
        );
        const enteredPerekrut = matchedVoter?.perekrut || matchedLock?.perekrut || '';
        const alreadyInVoters = Boolean(matchedVoter || matchedLock);
        return { dpt: d, alreadyInVoters, enteredPerekrut };
      });
  }, [dptList, dusun, tps, voters, voterLocks, editingId]);

  const matchedDptRecord = useMemo(() => {
    if (selectedDptId) {
      return dptList.find((d) => d.id === selectedDptId);
    }
    const normName = normalizeVoterKeyText(nama);
    if (!normName) return undefined;
    return dptList.find(
      (d) => normalizeVoterKeyText(d.nama) === normName && d.dusun === dusun && d.tps === tps
    );
  }, [selectedDptId, nama, dusun, tps, dptList]);

  const liveDuplicateMatch = useMemo(() => {
    const trimmed = nama.trim();
    const normInput = normalizeVoterKeyText(trimmed);
    if (!normInput && !selectedDptId) return null;

    const targetLockId =
      normInput && dusun && tps ? buildVoterLockId(trimmed, dusun, tps) : '';

    // 1. Cek di data pemilih lokal (termasuk DPT ID dan area yang sama)
    const dupLocalSameArea = voters.find((v) => {
      if (v.id === editingId) return false;
      if (selectedDptId && v.dptId && v.dptId === selectedDptId) return true;
      return (
        Boolean(normInput) &&
        normalizeVoterKeyText(v.nama) === normInput &&
        v.dusun === dusun &&
        v.tps === tps
      );
    });
    if (dupLocalSameArea) {
      return {
        scope: 'area' as const,
        nama: dupLocalSameArea.nama,
        dusun: dupLocalSameArea.dusun,
        tps: dupLocalSameArea.tps,
        perekrut: dupLocalSameArea.perekrut || 'Petugas Tim',
        status: dupLocalSameArea.status,
      };
    }

    // 2. Cek di kunci anti-duplikasi lintas petugas (voter_locks dari Kordus/Relawan lain)
    const dupLockSameArea = voterLocks.find((l) => {
      if (l.voterId === editingId) return false;
      if (selectedDptId && l.dptId && l.dptId === selectedDptId) return true;
      if (targetLockId && l.id === targetLockId) return true;
      return (
        Boolean(normInput) &&
        normalizeVoterKeyText(l.nama) === normInput &&
        l.dusun === dusun &&
        l.tps === tps
      );
    });
    if (dupLockSameArea) {
      return {
        scope: 'area' as const,
        nama: dupLockSameArea.nama,
        dusun: dupLockSameArea.dusun,
        tps: dupLockSameArea.tps,
        perekrut: dupLockSameArea.perekrut || 'Petugas Tim Lain',
        status: dupLockSameArea.status,
      };
    }

    // 3. Cek nama persis sama di dusun/TPS lain pada daftar lokal atau kunci tim
    if (normInput) {
      const dupVillageVoter = voters.find(
        (v) => v.id !== editingId && normalizeVoterKeyText(v.nama) === normInput
      );
      if (dupVillageVoter) {
        return {
          scope: 'village' as const,
          nama: dupVillageVoter.nama,
          dusun: dupVillageVoter.dusun,
          tps: dupVillageVoter.tps,
          perekrut: dupVillageVoter.perekrut || 'Petugas Tim',
          status: dupVillageVoter.status,
        };
      }

      const dupVillageLock = voterLocks.find(
        (l) => l.voterId !== editingId && normalizeVoterKeyText(l.nama) === normInput
      );
      if (dupVillageLock) {
        return {
          scope: 'village' as const,
          nama: dupVillageLock.nama,
          dusun: dupVillageLock.dusun,
          tps: dupVillageLock.tps,
          perekrut: dupVillageLock.perekrut || 'Petugas Tim Lain',
          status: dupVillageLock.status,
        };
      }
    }

    return null;
  }, [nama, dusun, tps, selectedDptId, voters, voterLocks, editingId]);

  const openCreateModal = () => {
    setEditingId(null);
    setSelectedDptId(undefined);
    setNama('');
    setUsia('35');
    const defaultDusun = allowedDusuns[0] || dusunList[0];
    setDusun(defaultDusun);
    setRt('-');
    const firstTps =
      allowedTpsList.find((t) => t.dusuns.includes(defaultDusun))?.nomor ||
      allowedTpsList[0]?.nomor ||
      'TPS 01';
    setTps(firstTps);
    setKategori('Petani');
    setStatus('pasti');
    setKandidatLainNomor('');
    setKandidatLainNama('');
    setAspirasi('');
    setPerekrut(
      !isFullAccessRole(currentRole) ? loggedAccount.namaKetua : roleProfile.namaPengguna
    );
    setDuplicateError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (voter: Voter) => {
    setEditingId(voter.id);
    setSelectedDptId(voter.dptId);
    setNama(voter.nama);
    setUsia(String(voter.usia));
    setDusun(voter.dusun);
    setRt(voter.rt || '-');
    setTps(voter.tps);
    setKategori(voter.kategori);
    setStatus(voter.status === 'belum' ? 'belum_menentukan' : voter.status);
    setKandidatLainNomor(voter.kandidatLainNomor || '');
    setKandidatLainNama(voter.kandidatLainNama || '');
    setAspirasi(voter.aspirasi);
    setPerekrut(voter.perekrut);
    setDuplicateError(null);
    setIsModalOpen(true);
  };

  const handleDusunChangeInForm = (newDusun: DusunName) => {
    setDusun(newDusun);
    setSelectedDptId(undefined);
    const matchingTps = allowedTpsList.filter((t) => t.dusuns.includes(newDusun));
    if (matchingTps.length > 0) {
      setTps(matchingTps[0].nomor);
    }
  };

  const handlePickDptEntry = (dptId: string) => {
    const found = dptList.find((d) => d.id === dptId);
    if (!found) {
      setSelectedDptId(undefined);
      return;
    }
    setSelectedDptId(found.id);
    setNama(found.nama);
    setUsia(String(found.usia));
    setDusun(found.dusun);
    setRt(found.rt || '-');
    setTps(found.tps);
    setDuplicateError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    const trimmedName = nama.trim();
    if (!trimmedName) return;

    if (liveDuplicateMatch) {
      setDuplicateError(
        liveDuplicateMatch.scope === 'area'
          ? `SUDAH DIINPUT: Data pemilih "${liveDuplicateMatch.nama}" di Dusun ${liveDuplicateMatch.dusun} (${liveDuplicateMatch.tps}) sudah diinput oleh ${liveDuplicateMatch.perekrut}.`
          : `SUDAH DIINPUT: Nama "${liveDuplicateMatch.nama}" sudah tercatat di Dusun ${liveDuplicateMatch.dusun} (${liveDuplicateMatch.tps}) oleh ${liveDuplicateMatch.perekrut}. Tambahkan pembeda jika warga berbeda.`
      );
      return;
    }

    if (status === 'kompetitor' && !kandidatLainNomor.trim() && !kandidatLainNama.trim()) {
      setDuplicateError(
        'Untuk opsi Kandidat Lain, pilih atau isi calon nomor berapa dan/atau atas nama siapa.'
      );
      return;
    }

    const resolvedRt = (matchedDptRecord?.rt || rt || '-').trim() || '-';

    const currentOperatorLabel =
      loggedAccount.namaKetua?.trim() || loggedAccount.username || roleProfile.namaPengguna;

    const payload: Omit<Voter, 'id' | 'updatedAt'> = {
      dptId: matchedDptRecord?.id || selectedDptId,
      nama: trimmedName,
      usia: Math.max(17, Math.min(110, Number(usia) || 30)),
      dusun,
      rt: resolvedRt,
      tps,
      kategori,
      status,
      kandidatLainNomor: status === 'kompetitor' ? kandidatLainNomor.trim() || undefined : undefined,
      kandidatLainNama: status === 'kompetitor' ? kandidatLainNama.trim() || undefined : undefined,
      aspirasi: aspirasi.trim() || 'Tidak ada catatan khusus.',
      perekrut: perekrut.trim() || loggedAccount.namaKetua,
      ...(editingId
        ? { updatedByOperator: currentOperatorLabel }
        : { operatorInput: currentOperatorLabel }),
    };

    setIsSubmitting(true);
    try {
      const result = editingId
        ? await onUpdateVoter(editingId, payload)
        : await onAddVoter(payload);

      if (result && !result.ok) {
        if (result.reason === 'duplicate') {
          setDuplicateError(
            `SUDAH DIINPUT: "${result.existingNama || trimmedName}" (${result.existingTps || tps}) sudah diinput sebelumnya oleh ${result.existingPerekrut || 'petugas lain'}.`
          );
        } else {
          setDuplicateError(
            result.errorMessage || 'Gagal menyimpan data pemilih ke Firestore.'
          );
        }
        return;
      }
      setIsModalOpen(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const scopedVoters = useMemo(() => {
    if (!isTpsLocked) return voters;
    return voters.filter((v) => v.tps === loggedAccount.assignedTps);
  }, [voters, isTpsLocked, loggedAccount.assignedTps]);

  const scopedLocks = useMemo(() => {
    if (!isTpsLocked) return voterLocks;
    return voterLocks.filter((l) => l.tps === loggedAccount.assignedTps);
  }, [voterLocks, isTpsLocked, loggedAccount.assignedTps]);

  const otherOfficerLocks = useMemo(() => {
    const localIds = new Set(scopedVoters.map((v) => v.id));
    const localKeys = new Set(
      scopedVoters.map((v) => buildVoterLockId(v.nama, v.dusun, v.tps))
    );
    return scopedLocks.filter((l) => !localIds.has(l.voterId) && !localKeys.has(l.id));
  }, [scopedVoters, scopedLocks]);

  const totalSudahDiinputScope = scopedVoters.length + otherOfficerLocks.length;

  const filteredOtherLocks = useMemo(() => {
    const q = search.toLowerCase().trim();
    return otherOfficerLocks.filter((l) => {
      if (filterDusun !== 'Semua' && l.dusun !== filterDusun) return false;
      if (filterTps !== 'Semua' && l.tps !== filterTps) return false;
      if (q) {
        const hay = `${l.nama} ${l.dusun} ${l.tps} ${l.perekrut}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [otherOfficerLocks, filterDusun, filterTps, search]);

  const operatorRecap = useMemo(() => {
    const map = new Map<
      string,
      {
        name: string;
        total: number;
        pasti: number;
        ragu: number;
        belum: number;
        kompetitor: number;
      }
    >();

    if (!isTpsLocked) {
      for (const label of ADMIN_INPUT_LABELS) {
        map.set(label, { name: label, total: 0, pasti: 0, ragu: 0, belum: 0, kompetitor: 0 });
      }
    }

    for (const v of scopedVoters) {
      const op = getVoterOperator(v);
      const entry =
        map.get(op) || { name: op, total: 0, pasti: 0, ragu: 0, belum: 0, kompetitor: 0 };
      entry.total += 1;
      if (v.status === 'pasti') entry.pasti += 1;
      else if (v.status === 'ragu') entry.ragu += 1;
      else if (v.status === 'kompetitor') entry.kompetitor += 1;
      else entry.belum += 1;
      map.set(op, entry);
    }

    return Array.from(map.values()).sort((a, b) => {
      if (b.total !== a.total) return b.total - a.total;
      const ai = ADMIN_INPUT_LABELS.indexOf(a.name);
      const bi = ADMIN_INPUT_LABELS.indexOf(b.name);
      if (ai !== -1 && bi !== -1) return ai - bi;
      if (ai !== -1) return -1;
      if (bi !== -1) return 1;
      return a.name.localeCompare(b.name, 'id');
    });
  }, [scopedVoters, isTpsLocked]);

  const filteredVoters = useMemo(() => {
    const q = search.toLowerCase().trim();
    return scopedVoters.filter((v) => {
      if (filterDusun !== 'Semua' && v.dusun !== filterDusun) return false;
      if (filterTps !== 'Semua' && v.tps !== filterTps) return false;
      if (filterOperator !== 'Semua' && getVoterOperator(v) !== filterOperator) return false;
      if (filterStatus !== 'Semua') {
        if (filterStatus === 'belum_menentukan') {
          if (v.status !== 'belum_menentukan' && v.status !== 'belum') return false;
        } else if (v.status !== filterStatus) {
          return false;
        }
      }
      if (!matchesAgeRange(v.usia, filterAgeRange, ageMin, ageMax)) return false;
      if (q) {
        const hay = `${v.nama} ${v.usia} ${v.rt} ${v.tps} ${v.aspirasi} ${v.perekrut} ${v.operatorInput || ''} ${v.updatedByOperator || ''} ${v.kategori} ${v.dusun} ${v.kandidatLainNomor || ''} ${v.kandidatLainNama || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    scopedVoters,
    filterDusun,
    filterTps,
    filterOperator,
    filterStatus,
    filterAgeRange,
    ageMin,
    ageMax,
    search,
  ]);

  const handleExportCsv = () => {
    if (filteredVoters.length === 0) return;

    const escapeCsvCell = (value: string | number): string => {
      const raw = String(value ?? '');
      const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
      return `"${safe.replace(/"/g, '""')}"`;
    };

    const formatTimestamp = (iso: string): string => {
      const date = new Date(iso);
      if (Number.isNaN(date.getTime())) return iso;
      return date.toLocaleString('id-ID', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    };

    const headers = [
      'No',
      'Nama Lengkap',
      'Usia',
      'Dusun',
      'TPS',
      'Kategori Kelompok',
      'Status Dukungan',
      'Detail Kandidat Lain',
      'Aspirasi / Catatan',
      'Relawan Perekrut',
      'Operator Input',
      'Terakhir Diedit Oleh',
      'Terakhir Diperbarui',
    ];

    const rows = filteredVoters.map((voter, index) => [
      index + 1,
      voter.nama,
      voter.usia,
      voter.dusun,
      voter.tps,
      voter.kategori,
      STATUS_META[voter.status].label,
      voter.status === 'kompetitor' ? formatCompetitorLabel(voter) || '-' : '-',
      voter.aspirasi,
      voter.perekrut,
      getVoterOperator(voter),
      voter.updatedByOperator || '-',
      formatTimestamp(voter.updatedAt),
    ]);

    const csvContent =
      '\uFEFF' +
      [headers, ...rows]
        .map((row) => row.map(escapeCsvCell).join(','))
        .join('\r\n');

    const scopePart = isTpsLocked
      ? loggedAccount.assignedTps.toLowerCase().replace(/\s+/g, '-')
      : filterTps !== 'Semua'
      ? filterTps.toLowerCase().replace(/\s+/g, '-')
      : filterDusun !== 'Semua'
      ? filterDusun.toLowerCase().replace(/\s+/g, '-')
      : 'semua-wilayah';

    const today = new Date().toISOString().slice(0, 10);
    const filename = `data-pemilih-wakan-${scopePart}-${today}.csv`;

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setExportSuccess(true);
    window.setTimeout(() => setExportSuccess(false), 2500);
  };

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
            Manajemen Data Pemilih &amp; Pemetaan Suara
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-sky-200/80 mt-0.5">
            {isTpsLocked && lockedTpsConfig
              ? `Wilayah Tugas Terkunci: ${lockedTpsConfig.nomor} (Dusun ${lockedTpsConfig.dusuns.join(' & ')})`
              : `Pendataan pemilih door-to-door di ${dusunList.length} Dusun & ${tpsConfigs.length} TPS Desa Wakan`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredVoters.length === 0}
            aria-label={`Ekspor ${filteredVoters.length} data pemilih ke CSV`}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#091C3D] text-[#0B3D70] dark:text-sky-100 text-sm font-semibold hover:bg-sky-50 dark:hover:bg-[#0E2854] disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
          >
            {exportSuccess ? (
              <>
                <Check className="w-4 h-4 text-emerald-600 dark:text-sky-400" />
                <span className="text-emerald-700 dark:text-sky-300">CSV Terunduh</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>Ekspor CSV ({filteredVoters.length})</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={openCreateModal}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#0B4A82] to-[#059669] dark:from-[#1D4ED8] dark:to-[#0284C7] text-white text-sm font-semibold hover:opacity-95 shadow-xs transition-opacity whitespace-nowrap"
          >
            <UserPlus className="w-4 h-4" />
            Tambah Pemilih Baru
          </button>
        </div>
      </div>

      {!isFullAccessRole(currentRole) && (
        <div className="rounded-xl bg-sky-50 dark:bg-[#0E2854] border border-sky-200 dark:border-[#224E94] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-sky-950 dark:text-sky-100">
          <div className="flex items-start sm:items-center gap-2.5">
            <Lock className="w-4 h-4 text-[#0B4A82] dark:text-sky-400 shrink-0 mt-0.5 sm:mt-0" />
            <span>
              <strong>Akses Khusus {loggedAccount.namaKetua || (currentRole === 'relawan' ? 'Relawan' : 'Kordus')}:</strong>{' '}
              Akun Anda difokuskan untuk penginputan, pembaruan, dan pengecekan data pemilih
              {isTpsLocked ? ` di ${loggedAccount.assignedTps}` : ` di semua Dusun & TPS (${tpsConfigs.length} TPS)`}. Data yang{' '}
              <strong>Sudah Diinput</strong> terkunci otomatis agar tidak terjadi penginputan ganda.
            </span>
          </div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-100/80 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-700/60 text-emerald-800 dark:text-emerald-200 font-semibold whitespace-nowrap self-start sm:self-center">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            {totalSudahDiinputScope} Sudah Diinput
          </span>
        </div>
      )}

      {otherOfficerLocks.length > 0 && (
        <section className="rounded-2xl bg-amber-50/80 dark:bg-[#102752] border border-amber-200 dark:border-[#224E94] px-4 py-3 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-start sm:items-center gap-2.5 text-xs text-amber-950 dark:text-sky-100">
              <Users className="w-4 h-4 text-amber-700 dark:text-sky-300 shrink-0 mt-0.5 sm:mt-0" />
              <span>
                Terdapat <strong>{otherOfficerLocks.length} pemilih</strong> yang{' '}
                <strong className="text-emerald-800 dark:text-emerald-300">Sudah Diinput</strong> oleh
                Kordus/Relawan lain{isTpsLocked ? ` di ${loggedAccount.assignedTps}` : ''} dan otomatis
                diblokir dari penginputan ulang.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowTeamLocksList((prev) => !prev)}
              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white dark:bg-[#091C3D] border border-amber-300 dark:border-[#224E94] text-xs font-semibold text-amber-900 dark:text-sky-200 hover:bg-amber-100/60 dark:hover:bg-[#13356E] whitespace-nowrap self-start sm:self-center"
            >
              {showTeamLocksList
                ? 'Sembunyikan Daftar Tim'
                : `Lihat Daftar Sudah Diinput Tim (${filteredOtherLocks.length})`}
            </button>
          </div>

          {(showTeamLocksList || (search.trim().length > 0 && filteredOtherLocks.length > 0)) && (
            <div className="pt-2 border-t border-amber-200/80 dark:border-[#1B3E78] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {filteredOtherLocks.slice(0, 18).map((lock) => (
                <div
                  key={lock.id}
                  className="rounded-xl bg-white dark:bg-[#091C3D] border border-amber-200/80 dark:border-[#1B3E78] px-3 py-2 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 dark:text-[#EFF6FF] truncate">
                      {lock.nama}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-sky-300/80 truncate">
                      {lock.dusun} · {lock.tps} · Oleh {lock.perekrut || 'Petugas Tim'}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-700/60 text-emerald-800 dark:text-emerald-200 text-[10px] font-semibold shrink-0">
                    <CheckCircle2 className="w-3 h-3" />
                    Sudah Diinput
                  </span>
                </div>
              ))}
              {filteredOtherLocks.length === 0 && (
                <p className="text-xs text-slate-600 dark:text-sky-200/80 col-span-full">
                  Tidak ada data petugas lain yang cocok dengan filter saat ini.
                </p>
              )}
            </div>
          )}
        </section>
      )}

      {/* Rekap Input per Admin / Operator */}
      {!isTpsLocked && operatorRecap.length > 0 && (
        <section className="rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <UserCheck className="w-4 h-4 text-[#0B4A82] dark:text-sky-400 shrink-0" />
              <div className="min-w-0">
                <h2 className="font-display text-sm font-bold text-[#0B3D70] dark:text-[#EFF6FF] leading-tight">
                  Rekap Input per Admin
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-sky-300/80 tabular-nums">
                  {operatorRecap.length} operator · {scopedVoters.length} total data masuk (klik kartu untuk filter)
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowOperatorRecap((prev) => !prev)}
              className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-sky-200 dark:border-[#224E94] bg-[#F5F9FC] dark:bg-[#0E2854] text-xs font-semibold text-[#0B3D70] dark:text-sky-200 hover:bg-sky-50 dark:hover:bg-[#13356E] shrink-0"
            >
              <span>{showOperatorRecap ? 'Sembunyikan' : 'Tampilkan'}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${showOperatorRecap ? 'rotate-180' : ''}`}
              />
            </button>
          </div>

          {showOperatorRecap && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
              {operatorRecap.map((op) => {
                const isSelected = filterOperator === op.name;
                return (
                  <button
                    key={op.name}
                    type="button"
                    onClick={() =>
                      setFilterOperator((prev) => (prev === op.name ? 'Semua' : op.name))
                    }
                    className={`rounded-xl border p-3 text-left transition-colors ${
                      isSelected
                        ? 'border-[#0B3D70] dark:border-sky-400 bg-sky-50 dark:bg-[#13356E]'
                        : 'border-sky-100 dark:border-[#1B3E78] bg-[#F8FBFF] dark:bg-[#0C224A] hover:bg-sky-50/70 dark:hover:bg-[#102B5C]'
                    }`}
                  >
                    <p className="text-xs font-semibold text-[#0B3D70] dark:text-[#EFF6FF] truncate">
                      {op.name}
                    </p>
                    <p className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-[#EFF6FF] tabular-nums leading-none">
                      {op.total}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-x-2 gap-y-0.5 text-[10px] font-medium tabular-nums">
                      <span className="text-emerald-700 dark:text-emerald-300">
                        Pasti {op.pasti}
                      </span>
                      <span className="text-amber-700 dark:text-amber-300">
                        Ragu {op.ragu}
                      </span>
                      <span className="text-slate-600 dark:text-sky-200/80">
                        Belum {op.belum}
                      </span>
                      {op.kompetitor > 0 && (
                        <span className="text-rose-700 dark:text-rose-300">
                          Lain {op.kompetitor}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Filter & Search Bar */}
      <section className="rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4 relative">
            <Search className="w-4 h-4 text-slate-400 dark:text-sky-400/80 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama, dusun, perekrut, atau operator..."
              aria-label="Cari pemilih"
              className="w-full min-h-[44px] rounded-xl border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#0E2854] pl-10 pr-3 text-sm text-slate-900 dark:text-[#EFF6FF] dark:placeholder:text-sky-400/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A82] dark:focus-visible:ring-sky-400"
            />
          </div>

          <div className="md:col-span-8 grid grid-cols-2 sm:grid-cols-3 gap-2">
            <select
              aria-label="Filter Dusun"
              value={filterDusun}
              onChange={(e) => setFilterDusun(e.target.value)}
              className="min-h-[44px] rounded-xl border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#0E2854] px-2.5 text-xs sm:text-sm text-slate-800 dark:text-[#EFF6FF] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A82] dark:focus-visible:ring-sky-400"
            >
              <option value="Semua">
                {isTpsLocked ? 'Semua Dusun TPS' : `Semua ${dusunList.length} Dusun`}
              </option>
              {allowedDusuns.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter TPS"
              disabled={isTpsLocked}
              value={filterTps}
              onChange={(e) => setFilterTps(e.target.value)}
              className="min-h-[44px] rounded-xl border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#0E2854] px-2.5 text-xs sm:text-sm text-slate-800 dark:text-[#EFF6FF] disabled:bg-slate-100 dark:disabled:bg-[#071834]"
            >
              {!isTpsLocked && <option value="Semua">Semua {tpsConfigs.length} TPS</option>}
              {allowedTpsList.map((t) => (
                <option key={t.id} value={t.nomor}>
                  {t.nomor}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter Operator Input"
              value={filterOperator}
              onChange={(e) => setFilterOperator(e.target.value)}
              className="col-span-2 sm:col-span-1 min-h-[44px] rounded-xl border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#0E2854] px-2.5 text-xs sm:text-sm text-slate-800 dark:text-[#EFF6FF] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A82] dark:focus-visible:ring-sky-400"
            >
              <option value="Semua">Semua Operator Input</option>
              {operatorRecap.map((op) => (
                <option key={op.name} value={op.name}>
                  {op.name} ({op.total})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Filter Lanjutan: Rentang Usia */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2 pt-2 border-t border-sky-100/80 dark:border-[#1B3E78]">
          <div className="lg:col-span-4">
            <label htmlFor="v-filter-age" className="block text-[11px] font-semibold text-slate-600 dark:text-sky-300/80 mb-1">
              Rentang Usia
            </label>
            <select
              id="v-filter-age"
              aria-label="Filter Rentang Usia Pemilih"
              value={filterAgeRange}
              onChange={(e) => setFilterAgeRange(e.target.value as AgeRangePreset)}
              className="w-full min-h-[42px] rounded-xl border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#0E2854] px-2.5 text-xs sm:text-sm text-slate-800 dark:text-[#EFF6FF] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A82] dark:focus-visible:ring-sky-400"
            >
              {AGE_RANGE_PRESETS.map((preset) => (
                <option key={preset.value} value={preset.value}>
                  {preset.label}
                </option>
              ))}
            </select>
          </div>

          {filterAgeRange === 'custom' && (
            <div className="lg:col-span-5 flex items-end gap-2">
              <div className="flex-1">
                <label htmlFor="v-age-min" className="block text-[11px] font-semibold text-slate-600 dark:text-sky-300/80 mb-1">
                  Usia Min (th)
                </label>
                <input
                  id="v-age-min"
                  type="number"
                  min={17}
                  max={120}
                  value={ageMin}
                  onChange={(e) => setAgeMin(e.target.value)}
                  placeholder="17"
                  className="w-full min-h-[42px] rounded-xl border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#0E2854] px-3 text-sm text-slate-900 dark:text-[#EFF6FF] tabular-nums"
                />
              </div>
              <span className="pb-2.5 text-xs font-semibold text-slate-500 dark:text-sky-300/80">
                s/d
              </span>
              <div className="flex-1">
                <label htmlFor="v-age-max" className="block text-[11px] font-semibold text-slate-600 dark:text-sky-300/80 mb-1">
                  Usia Maks (th)
                </label>
                <input
                  id="v-age-max"
                  type="number"
                  min={17}
                  max={120}
                  value={ageMax}
                  onChange={(e) => setAgeMax(e.target.value)}
                  placeholder="80"
                  className="w-full min-h-[42px] rounded-xl border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#0E2854] px-3 text-sm text-slate-900 dark:text-[#EFF6FF] tabular-nums"
                />
              </div>
            </div>
          )}
        </div>

        {/* Status Segmented Filter */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => setFilterStatus('Semua')}
            className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
              filterStatus === 'Semua'
                ? 'bg-[#0B3D70] dark:bg-blue-600 text-white border-[#0B3D70] dark:border-sky-500'
                : 'bg-white dark:bg-[#0E2854] text-slate-700 dark:text-sky-100 border-sky-200 dark:border-[#224E94] hover:bg-sky-50 dark:hover:bg-[#13356E]'
            }`}
          >
            Semua ({scopedVoters.length})
          </button>
          {DOOR_TO_DOOR_STATUSES.map((st) => {
            const meta = STATUS_META[st];
            const isSelected = filterStatus === st;
            const count = scopedVoters.filter((v) =>
              st === 'belum_menentukan'
                ? v.status === 'belum_menentukan' || v.status === 'belum'
                : v.status === st
            ).length;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setFilterStatus(st)}
                className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                  isSelected
                    ? 'bg-[#0B3D70] dark:bg-blue-600 text-white border-[#0B3D70] dark:border-sky-500'
                    : 'bg-white dark:bg-[#0E2854] text-slate-700 dark:text-sky-100 border-sky-200 dark:border-[#224E94] hover:bg-sky-50 dark:hover:bg-[#13356E]'
                }`}
              >
                <span className={`w-2.5 h-2.5 rounded-sm ${meta.barColor}`} />
                {meta.short} ({count})
              </button>
            );
          })}
        </div>
      </section>

      {/* Results Count */}
      <div className="flex items-center justify-between text-xs text-slate-600 dark:text-sky-200/80 px-1">
        <span className="tabular-nums">
          Menampilkan <strong className="dark:text-[#EFF6FF]">{filteredVoters.length}</strong> data pemilih terverifikasi
        </span>
        {(filterDusun !== 'Semua' ||
          (!isTpsLocked && filterTps !== 'Semua') ||
          filterOperator !== 'Semua' ||
          filterStatus !== 'Semua' ||
          isAgeFilterActive(filterAgeRange, ageMin, ageMax) ||
          search) && (
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setFilterDusun('Semua');
              if (!isTpsLocked) setFilterTps('Semua');
              setFilterOperator('Semua');
              setFilterStatus('Semua');
              setFilterAgeRange('Semua');
              setAgeMin('');
              setAgeMax('');
            }}
            className="font-semibold text-[#0B3D70] dark:text-sky-300 hover:underline"
          >
            Reset Filter
          </button>
        )}
      </div>

      {/* Empty State */}
      {filteredVoters.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs p-10 text-center">
          <p className="font-display text-base font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
            Tidak ada data pemilih yang cocok
          </p>
          <p className="text-sm text-slate-600 dark:text-sky-200/80 mt-1">
            Ubah kata kunci pencarian atau tambahkan data pemilih baru hasil kunjungan lapangan.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="mt-4 min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-[#0B4A82] to-[#059669] dark:from-[#1D4ED8] dark:to-[#0284C7] text-white text-sm font-semibold hover:opacity-95"
          >
            <Plus className="w-4 h-4" />
            Input Pemilih Baru
          </button>
        </div>
      ) : (
        <>
          {/* Mobile Card List (< md) */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {filteredVoters.map((voter) => {
              const meta = STATUS_META[voter.status];
              const compLabel =
                voter.status === 'kompetitor' ? formatCompetitorLabel(voter) : '';
              return (
                <article
                  key={voter.id}
                  className="rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs p-4 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-base font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
                        {voter.nama}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-sky-300/80 mt-0.5 tabular-nums">
                        {voter.usia} thn · {voter.kategori} · {voter.dusun} · {voter.tps}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100/80 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-700/60 text-emerald-800 dark:text-emerald-200 text-[10px] font-semibold">
                        <CheckCircle2 className="w-3 h-3" />
                        Sudah Diinput
                      </span>
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] font-semibold ${meta.bgTint} ${meta.textColor}`}
                      >
                        <span className={`w-2 h-2 rounded-xs ${meta.barColor}`} />
                        {meta.short}
                      </span>
                      {compLabel && (
                        <span className="text-[11px] font-semibold text-rose-800 dark:text-rose-300">
                          {compLabel}
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="text-xs text-slate-700 dark:text-sky-100/90 leading-relaxed">
                    Aspirasi: {voter.aspirasi}
                  </p>

                  <div className="pt-2 border-t border-sky-100/70 dark:border-[#1B3E78] flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-sky-300/80">
                    <div className="min-w-0 space-y-0.5">
                      <p className="truncate">Perekrut: {voter.perekrut}</p>
                      <p className="text-[11px] text-slate-600 dark:text-sky-200/80 truncate">
                        Input: <strong className="text-[#0B3D70] dark:text-sky-100">{getVoterOperator(voter)}</strong>
                        {voter.updatedByOperator && voter.updatedByOperator !== getVoterOperator(voter)
                          ? ` · Diedit: ${voter.updatedByOperator}`
                          : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(voter)}
                        aria-label={`Edit ${voter.nama}`}
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-600 dark:text-sky-200 hover:bg-sky-50 dark:hover:bg-[#13356E] hover:text-[#0B3D70] dark:hover:text-[#EFF6FF]"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      {canDeleteVoter(voter) && (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(voter.id)}
                          aria-label={`Hapus ${voter.nama}`}
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/60 hover:text-rose-700 dark:hover:text-rose-200"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Desktop Table (>= md) */}
          <div className="hidden md:block rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F5F9FC] dark:bg-[#0E2854] border-b border-sky-100 dark:border-[#1B3E78] text-xs font-semibold text-[#0B3D70] dark:text-sky-200">
                    <th className="py-3.5 px-4">Nama &amp; Usia</th>
                    <th className="py-3.5 px-4">Dusun / TPS</th>
                    <th className="py-3.5 px-4">Kelompok</th>
                    <th className="py-3.5 px-4">Status Dukungan</th>
                    <th className="py-3.5 px-4">Aspirasi / Catatan</th>
                    <th className="py-3.5 px-4">Perekrut</th>
                    <th className="py-3.5 px-4">Operator Input</th>
                    <th className="py-3.5 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sky-100/70 dark:divide-[#1B3E78]/70 text-sm">
                  {filteredVoters.map((voter) => {
                    const meta = STATUS_META[voter.status];
                    const compLabel =
                      voter.status === 'kompetitor' ? formatCompetitorLabel(voter) : '';
                    return (
                      <tr key={voter.id} className="hover:bg-sky-50/40 dark:hover:bg-[#0F2A58]/60 transition-colors">
                        <td className="py-3 px-4">
                          <p className="font-semibold text-slate-900 dark:text-[#EFF6FF]">{voter.nama}</p>
                          <p className="text-xs text-slate-500 dark:text-sky-300/75 tabular-nums">{voter.usia} tahun</p>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-700 dark:text-sky-200/85 tabular-nums whitespace-nowrap">
                          <p className="font-medium text-slate-900 dark:text-[#EFF6FF]">{voter.dusun}</p>
                          <p className="text-slate-500 dark:text-sky-300/80">{voter.tps}</p>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-700 dark:text-sky-100/90 whitespace-nowrap">
                          {voter.kategori}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex flex-col items-start gap-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-semibold ${meta.bgTint} ${meta.textColor}`}
                              >
                                <span className={`w-2 h-2 rounded-xs ${meta.barColor}`} />
                                {meta.short}
                              </span>
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100/80 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-700/60 text-emerald-800 dark:text-emerald-200 text-[11px] font-semibold">
                                <CheckCircle2 className="w-3 h-3" />
                                Sudah Diinput
                              </span>
                            </div>
                            {compLabel && (
                              <span className="text-[11px] font-semibold text-rose-800 dark:text-rose-300">
                                {compLabel}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 dark:text-sky-200/80 max-w-xs">
                          <p className="line-clamp-2">{voter.aspirasi}</p>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-700 dark:text-sky-100 whitespace-nowrap">
                          {voter.perekrut}
                        </td>
                        <td className="py-3 px-4 text-xs whitespace-nowrap">
                          <p className="font-semibold text-[#0B3D70] dark:text-sky-100">
                            {getVoterOperator(voter)}
                          </p>
                          {voter.updatedByOperator &&
                            voter.updatedByOperator !== getVoterOperator(voter) && (
                              <p className="text-[11px] text-slate-500 dark:text-sky-300/75">
                                Diedit: {voter.updatedByOperator}
                              </p>
                            )}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditModal(voter)}
                              aria-label={`Edit ${voter.nama}`}
                              className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-slate-600 dark:text-sky-200 hover:bg-sky-50 dark:hover:bg-[#13356E] hover:text-[#0B3D70] dark:hover:text-[#EFF6FF]"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            {canDeleteVoter(voter) && (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(voter.id)}
                                aria-label={`Hapus ${voter.nama}`}
                                className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-slate-500 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/60 hover:text-rose-700 dark:hover:text-rose-200"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Confirm Delete Modal */}
      {confirmDeleteId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 dark:bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#091C3D] p-5 border border-slate-200 dark:border-[#1B3E78] shadow-xl space-y-4">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-[#EFF6FF]">
              Hapus Data Pemilih?
            </h3>
            <p className="text-sm text-slate-600 dark:text-sky-200/80">
              Data pemilih yang dihapus akan otomatis mengurangi rekapitulasi suara dusun dan TPS terkait.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-300 dark:border-[#224E94] bg-white dark:bg-[#0E2854] text-sm font-semibold text-slate-700 dark:text-sky-100 hover:bg-slate-50 dark:hover:bg-[#13356E]"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteVoter(confirmDeleteId);
                  setConfirmDeleteId(null);
                }}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-red-600 text-white text-sm font-semibold hover:bg-red-700"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Voter Modal */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 dark:bg-black/75 backdrop-blur-xs sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={editingId ? 'Edit Data Pemilih' : 'Tambah Data Pemilih'}
        >
          <div className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-2xl">
            <div className="sticky top-0 bg-[#F5F9FC] dark:bg-[#0E2854] px-5 py-4 border-b border-sky-100 dark:border-[#1B3E78] flex items-center justify-between gap-3 z-10">
              <div>
                <h2 className="font-display text-lg font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
                  {editingId ? 'Perbarui Data Pemilih' : 'Input Pemilih Door-to-Door'}
                </h2>
                {isTpsLocked && (
                  <p className="text-[11px] text-[#0B4A82] dark:text-sky-300 flex items-center gap-1 mt-0.5 font-medium">
                    <Lock className="w-3 h-3" />
                    Terkunci pada wilayah {loggedAccount.assignedTps}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="Tutup form"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-sky-100/70 dark:hover:bg-[#13356E] text-[#0B3D70] dark:text-sky-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              {duplicateError && (
                <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 dark:bg-rose-950/70 border border-red-200 dark:border-rose-700/60 text-xs text-red-800 dark:text-rose-200">
                  <AlertTriangle className="w-4 h-4 text-red-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  <span>{duplicateError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="v-dusun" className="block text-xs font-semibold text-slate-700 dark:text-sky-100 mb-1">
                    Dusun
                  </label>
                  <select
                    id="v-dusun"
                    value={dusun}
                    onChange={(e) => handleDusunChangeInForm(e.target.value as DusunName)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-[#224E94] px-2.5 text-xs sm:text-sm text-slate-900 dark:text-[#EFF6FF] bg-white dark:bg-[#0E2854]"
                  >
                    {allowedDusuns.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="v-tps" className="block text-xs font-semibold text-slate-700 dark:text-sky-100 mb-1">
                    Nomor TPS
                  </label>
                  <select
                    id="v-tps"
                    disabled={isTpsLocked}
                    value={tps}
                    onChange={(e) => {
                      setTps(e.target.value);
                      setSelectedDptId(undefined);
                    }}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-[#224E94] px-2.5 text-xs sm:text-sm text-slate-900 dark:text-[#EFF6FF] bg-white dark:bg-[#0E2854] disabled:bg-slate-100 dark:disabled:bg-[#071834]"
                  >
                    {availableTpsForDusun.map((t) => (
                      <option key={t.id} value={t.nomor}>
                        {t.nomor}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Integrasi DPT Desa Wakan 2027 sesuai Dusun & TPS */}
              <div className="rounded-xl bg-[#F5F9FC] dark:bg-[#0E2854] border border-sky-100 dark:border-[#224E94] p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="v-dpt-pick"
                    className="text-xs font-semibold text-[#0B3D70] dark:text-[#EFF6FF] flex items-center gap-1.5"
                  >
                    <BookUser className="w-3.5 h-3.5 text-emerald-600 dark:text-sky-400" />
                    Ambil dari DPT 2027 ({dusun} · {tps})
                  </label>
                  <span className="text-[11px] font-mono text-slate-500 dark:text-sky-300/80">
                    {dptCandidatesForSelectedArea.filter((x) => !x.alreadyInVoters).length} belum ·{' '}
                    {dptCandidatesForSelectedArea.filter((x) => x.alreadyInVoters).length} sudah diinput
                  </span>
                </div>
                <select
                  id="v-dpt-pick"
                  value={matchedDptRecord?.id || ''}
                  onChange={(e) => handlePickDptEntry(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#091C3D] px-3 text-xs sm:text-sm text-slate-900 dark:text-[#EFF6FF]"
                >
                  <option value="">
                    {dptCandidatesForSelectedArea.length === 0
                      ? `-- Belum ada DPT ${dusun} (${tps}), ketik manual di bawah --`
                      : `-- Pilih nama warga dari DPT ${dusun} (${tps}) --`}
                  </option>
                  {dptCandidatesForSelectedArea.map(
                    ({ dpt, alreadyInVoters, enteredPerekrut }) => (
                      <option key={dpt.id} value={dpt.id} disabled={alreadyInVoters}>
                        #{dpt.noUrutDpt} · {dpt.nama} ({dpt.usia} thn)
                        {alreadyInVoters
                          ? ` [Sudah Diinput${enteredPerekrut ? ` · ${enteredPerekrut}` : ''}]`
                          : ''}
                      </option>
                    )
                  )}
                </select>
                {matchedDptRecord && (
                  <p className="text-[11px] text-emerald-800 dark:text-sky-300 flex items-center gap-1 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-sky-400 shrink-0" />
                    Terintegrasi DPT 2027 (#{matchedDptRecord.noUrutDpt} · Dusun{' '}
                    {matchedDptRecord.dusun} · {matchedDptRecord.tps})
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label htmlFor="v-nama" className="block text-xs font-semibold text-slate-700 dark:text-sky-100 mb-1">
                    Nama Lengkap Pemilih
                  </label>
                  <input
                    id="v-nama"
                    type="text"
                    required
                    value={nama}
                    onChange={(e) => {
                      setNama(e.target.value);
                      setSelectedDptId(undefined);
                      setDuplicateError(null);
                    }}
                    placeholder="Pilih dari DPT di atas atau ketik nama..."
                    className={`w-full min-h-[44px] rounded-xl border bg-white dark:bg-[#0E2854] px-3 text-sm text-slate-900 dark:text-[#EFF6FF] dark:placeholder:text-sky-400/60 focus:outline-none focus-visible:ring-2 ${
                      liveDuplicateMatch
                        ? 'border-amber-500 dark:border-amber-500 focus-visible:ring-amber-500'
                        : 'border-sky-200 dark:border-[#224E94] focus-visible:ring-[#0B4A82] dark:focus-visible:ring-sky-400'
                    }`}
                  />
                </div>
                <div>
                  <label htmlFor="v-usia" className="block text-xs font-semibold text-slate-700 dark:text-sky-100 mb-1">
                    Usia (Tahun)
                  </label>
                  <input
                    id="v-usia"
                    type="number"
                    min={17}
                    max={110}
                    required
                    value={usia}
                    onChange={(e) => setUsia(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#0E2854] px-3 text-sm font-mono text-slate-900 dark:text-[#EFF6FF] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A82] dark:focus-visible:ring-sky-400"
                  />
                </div>
              </div>

              {liveDuplicateMatch && (
                <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-600/60 text-xs text-amber-950 dark:text-amber-100">
                  <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center px-2 py-0.5 rounded bg-amber-600 text-white text-[10px] font-bold tracking-wide">
                        SUDAH DIINPUT
                      </span>
                      <span className="font-semibold">
                        {liveDuplicateMatch.nama} ({liveDuplicateMatch.dusun} · {liveDuplicateMatch.tps})
                      </span>
                    </div>
                    <p className="leading-relaxed">
                      {liveDuplicateMatch.scope === 'area'
                        ? `Data warga ini sudah diinput sebelumnya oleh ${liveDuplicateMatch.perekrut} (Status: ${STATUS_META[liveDuplicateMatch.status].short}). Penginputan ganda diblokir otomatis.`
                        : `Nama yang sama persis sudah diinput di Dusun ${liveDuplicateMatch.dusun} (${liveDuplicateMatch.tps}) oleh ${liveDuplicateMatch.perekrut}. Tambahkan pembeda nama (mis. nama panggilan/bin) jika orang berbeda.`}
                    </p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="v-kat" className="block text-xs font-semibold text-slate-700 dark:text-sky-100 mb-1">
                    Kategori Tokoh / Kelompok
                  </label>
                  <select
                    id="v-kat"
                    value={kategori}
                    onChange={(e) => setKategori(e.target.value as VoterCategory)}
                    className="w-full min-h-[44px] rounded-xl border border-sky-200 dark:border-[#224E94] px-3 text-sm text-slate-900 dark:text-[#EFF6FF] bg-white dark:bg-[#0E2854]"
                  >
                    {CATEGORIES.map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="v-perekrut" className="block text-xs font-semibold text-slate-700 dark:text-sky-100 mb-1">
                    Relawan Perekrut
                  </label>
                  <input
                    id="v-perekrut"
                    type="text"
                    required
                    value={perekrut}
                    onChange={(e) => setPerekrut(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#0E2854] px-3 text-sm text-slate-900 dark:text-[#EFF6FF]"
                  />
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-sky-300/75">
                    {editingId
                      ? `Perubahan dicatat oleh: ${loggedAccount.namaKetua || loggedAccount.username}`
                      : `Operator input tercatat otomatis: ${loggedAccount.namaKetua || loggedAccount.username}`}
                  </p>
                </div>
              </div>

              <div>
                <span className="block text-xs font-semibold text-slate-700 dark:text-sky-100 mb-1.5">
                  Klasifikasi Status Dukungan
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {DOOR_TO_DOOR_STATUSES.map((st) => {
                    const meta = STATUS_META[st];
                    const active = status === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => {
                          setStatus(st);
                          setDuplicateError(null);
                        }}
                        className={`min-h-[44px] flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-semibold text-left transition-colors ${
                          active
                            ? 'border-[#0B3D70] dark:border-sky-500 bg-[#0B3D70] dark:bg-blue-600 text-white'
                            : 'border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#0E2854] text-slate-700 dark:text-sky-100 hover:bg-sky-50 dark:hover:bg-[#13356E]'
                        }`}
                      >
                        <span className={`w-3 h-3 rounded-xs shrink-0 ${meta.barColor}`} />
                        <span>{meta.label}</span>
                      </button>
                    );
                  })}
                </div>

                {status === 'kompetitor' && (
                  <div className="mt-3 rounded-xl border border-rose-200 dark:border-rose-700/60 bg-rose-50/60 dark:bg-rose-950/45 p-3.5 space-y-3">
                    <div>
                      <p className="text-xs font-bold text-rose-900 dark:text-rose-200">
                        Detail Kandidat Lain yang Didukung
                      </p>
                      <p className="text-[11px] text-rose-800/80 dark:text-rose-200/80 mt-0.5">
                        Pilih nomor urut calon atau ketik manual nomor &amp; nama kandidat pilihan pemilih.
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {competitorOptions.map((cand) => {
                        const isPicked =
                          kandidatLainNomor.trim() === cand.nomorUrut &&
                          kandidatLainNama.trim().toLowerCase() === cand.nama.toLowerCase();
                        return (
                          <button
                            key={cand.nomorUrut}
                            type="button"
                            onClick={() => {
                              setKandidatLainNomor(cand.nomorUrut);
                              setKandidatLainNama(cand.nama);
                              setDuplicateError(null);
                            }}
                            className={`min-h-[36px] px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold text-left transition-colors ${
                              isPicked
                                ? 'bg-rose-700 text-white border-rose-700'
                                : 'bg-white dark:bg-[#0E2854] text-rose-900 dark:text-rose-200 border-rose-200 dark:border-rose-700/60 hover:bg-rose-100/70 dark:hover:bg-rose-950/70'
                            }`}
                          >
                            No. {cand.nomorUrut} · {cand.nama}
                          </button>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label
                          htmlFor="v-komp-no"
                          className="block text-[11px] font-semibold text-rose-950 dark:text-rose-200 mb-1"
                        >
                          Calon Nomor Berapa?
                        </label>
                        <input
                          id="v-komp-no"
                          type="text"
                          value={kandidatLainNomor}
                          onChange={(e) => {
                            setKandidatLainNomor(e.target.value);
                            setDuplicateError(null);
                          }}
                          placeholder="Misal: 01, 02, 04"
                          className="w-full min-h-[42px] rounded-xl border border-rose-200 dark:border-rose-700/60 bg-white dark:bg-[#0E2854] px-3 text-xs sm:text-sm font-mono text-slate-900 dark:text-[#EFF6FF] dark:placeholder:text-rose-300/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label
                          htmlFor="v-komp-nama"
                          className="block text-[11px] font-semibold text-rose-950 dark:text-rose-200 mb-1"
                        >
                          Atas Nama Siapa?
                        </label>
                        <input
                          id="v-komp-nama"
                          type="text"
                          value={kandidatLainNama}
                          onChange={(e) => {
                            setKandidatLainNama(e.target.value);
                            setDuplicateError(null);
                          }}
                          placeholder="Ketik nama calon yang didukung"
                          className="w-full min-h-[42px] rounded-xl border border-rose-200 dark:border-rose-700/60 bg-white dark:bg-[#0E2854] px-3 text-xs sm:text-sm text-slate-900 dark:text-[#EFF6FF] dark:placeholder:text-rose-300/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="v-aspirasi" className="block text-xs font-semibold text-slate-700 dark:text-sky-100 mb-1">
                  Catatan Aspirasi / Kebutuhan Warga
                </label>
                <textarea
                  id="v-aspirasi"
                  rows={2}
                  value={aspirasi}
                  onChange={(e) => setAspirasi(e.target.value)}
                  placeholder="Contoh: Butuh perbaikan saluran air pertanian..."
                  className="w-full rounded-xl border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#0E2854] p-3 text-sm text-slate-900 dark:text-[#EFF6FF] dark:placeholder:text-sky-400/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A82] dark:focus-visible:ring-sky-400"
                />
              </div>

              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 min-h-[44px] rounded-xl border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#0E2854] text-sm font-semibold text-slate-700 dark:text-sky-100 hover:bg-sky-50 dark:hover:bg-[#13356E]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || Boolean(liveDuplicateMatch)}
                  className="flex-1 min-h-[44px] rounded-xl bg-emerald-600 dark:bg-blue-600 text-white text-sm font-semibold hover:bg-emerald-700 dark:hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {isSubmitting
                    ? 'Menyimpan...'
                    : liveDuplicateMatch
                    ? 'Sudah Diinput (Diblokir)'
                    : editingId
                    ? 'Simpan Perubahan'
                    : 'Simpan Data Pemilih'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
