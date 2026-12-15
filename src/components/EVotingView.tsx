import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertCircle,
  ArrowLeft,
  BarChart3,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  KeyRound,
  Lock,
  LogOut,
  MessageCircle,
  QrCode,
  RotateCcw,
  Search,
  Settings2,
  ShieldCheck,
  Trash2,
  Unlock,
  UserCheck,
  Vote,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useIsMobile } from '../hooks/useIsMobile';
import { useTheme } from '../contexts/ThemeContext';
import {
  APP_BRAND_NAME,
  APP_LOGO_URL,
  DUSUN_LIST,
  E_VOTE_CANDIDATES,
  E_VOTE_POSTER_URL,
  TPS_CONFIGS,
} from '../data/mockWakanData';
import {
  DptEntry,
  DusunName,
  EVoteBallot,
  EVoteCandidate,
  EVoteConfig,
  TpsConfig,
} from '../types/campaign';
import {
  buildEVoteLink,
  buildEVoteWhatsAppUrl,
  EVOTE_LINK_SLUG,
  formatNumberID,
  formatRelativeTimeID,
  getDefaultEVoteShareUrl,
} from '../utils/notifications';
import { CandidatePortrait } from './CandidatePortrait';
import { ThemeToggle } from './ThemeToggle';

interface EVotingViewProps {
  mode: 'public' | 'admin';
  strictVoterOnly?: boolean;
  candidates?: EVoteCandidate[];
  ballots: EVoteBallot[];
  config: EVoteConfig;
  dusunList?: DusunName[];
  tpsConfigs?: TpsConfig[];
  dptList?: DptEntry[];
  onCastBallot: (ballot: Omit<EVoteBallot, 'id' | 'votedAt'>) => void;
  onUpdateConfig?: (next: EVoteConfig) => void;
  onResetBallots?: () => void;
  onOpenPublicBooth?: () => void;
  onExitPublicBooth?: () => void;
}

const DEVICE_VOTE_LOCK_KEY = 'simkades_wakan_2027_evote_device_lock_v1';

interface DeviceVoteLock {
  epoch: number;
  receiptId: string;
  voterName: string;
  dusun: string;
  tps: string;
  noUrutDpt?: string;
  isDptVerified: boolean;
  votedAt: string;
}

function readDeviceVoteLock(currentEpoch: number): DeviceVoteLock | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw =
      window.localStorage.getItem(DEVICE_VOTE_LOCK_KEY) ||
      window.sessionStorage.getItem(DEVICE_VOTE_LOCK_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DeviceVoteLock;
    if (!parsed || parsed.epoch !== currentEpoch) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeDeviceVoteLock(lock: DeviceVoteLock): void {
  if (typeof window === 'undefined') return;
  try {
    const serialized = JSON.stringify(lock);
    window.localStorage.setItem(DEVICE_VOTE_LOCK_KEY, serialized);
    window.sessionStorage.setItem(DEVICE_VOTE_LOCK_KEY, serialized);
  } catch {
    // Ignore storage errors
  }
}

function clearDeviceVoteLock(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(DEVICE_VOTE_LOCK_KEY);
    window.sessionStorage.removeItem(DEVICE_VOTE_LOCK_KEY);
  } catch {
    // Ignore storage errors
  }
}

const CANDIDATE_COLORS: Record<string, string> = {
  '01': '#0B4A82',
  '02': '#0284C7',
  '03': '#059669',
  '04': '#0D9488',
  '05': '#2563EB',
};

const DARK_CANDIDATE_COLORS: Record<string, string> = {
  '01': '#60A5FA',
  '02': '#38BDF8',
  '03': '#3B82F6',
  '04': '#0EA5E9',
  '05': '#818CF8',
};

function normalizeVoterText(val: string): string {
  return val
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function doesBallotMatchDpt(ballot: EVoteBallot, dpt: DptEntry): boolean {
  if (ballot.dptId && ballot.dptId === dpt.id) return true;
  if (ballot.dusun !== dpt.dusun) return false;
  if (normalizeVoterText(ballot.voterName) !== normalizeVoterText(dpt.nama)) return false;
  if (
    ballot.nikSuffix &&
    dpt.nikSuffix &&
    dpt.nikSuffix !== '0000' &&
    ballot.nikSuffix !== dpt.nikSuffix
  ) {
    return false;
  }
  return true;
}

function findDptForBallot(ballot: EVoteBallot, dptList: DptEntry[]): DptEntry | undefined {
  return dptList.find((d) => doesBallotMatchDpt(ballot, d));
}

export const EVotingView: React.FC<EVotingViewProps> = ({
  mode,
  strictVoterOnly = false,
  candidates = E_VOTE_CANDIDATES,
  ballots,
  config,
  dusunList = DUSUN_LIST,
  tpsConfigs = TPS_CONFIGS,
  dptList = [],
  onCastBallot,
  onUpdateConfig,
  onResetBallots,
  onOpenPublicBooth,
  onExitPublicBooth,
}) => {
  const isMobile = useIsMobile();
  const { isDark } = useTheme();
  const sessionEpoch = config.sessionEpoch ?? 1;
  const isStrictVoterPortal = mode === 'public' && strictVoterOnly;
  const shouldLockDevice = config.lockDeviceAfterVote !== false;

  // Public booth states
  const [step, setStep] = useState<'identity' | 'ballot' | 'receipt' | 'exited'>('identity');
  const [voterDusun, setVoterDusun] = useState<DusunName>(dusunList[0] || 'Tuping');
  const [voterName, setVoterName] = useState('');
  const [nikSuffix, setNikSuffix] = useState('');
  const [selectedDptId, setSelectedDptId] = useState<string | null>(null);
  const [verifiedDptEntry, setVerifiedDptEntry] = useState<DptEntry | null>(null);
  const [boothPinInput, setBoothPinInput] = useState('');
  const [identityError, setIdentityError] = useState<string | null>(null);
  const [selectedCandidateNomor, setSelectedCandidateNomor] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deviceLock, setDeviceLock] = useState<DeviceVoteLock | null>(() =>
    readDeviceVoteLock(sessionEpoch)
  );
  const [lastReceipt, setLastReceipt] = useState<{
    receiptId: string;
    voterName: string;
    dusun: string;
    tps: string;
    noUrutDpt?: string;
    isDptVerified: boolean;
    candidateNomor: string;
    candidateName: string;
    votedAt: string;
  } | null>(null);
  const [revealReceiptChoice, setRevealReceiptChoice] = useState(false);
  const [posterModalOpen, setPosterModalOpen] = useState(false);
  const [posterFailed, setPosterFailed] = useState(false);

  // Admin panel states
  const [adminSubTab, setAdminSubTab] = useState<'rekap' | 'akses' | 'riwayat'>('rekap');
  const [shareBaseUrl, setShareBaseUrl] = useState<string>(() => getDefaultEVoteShareUrl());
  const [copiedLink, setCopiedLink] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [historyFilterTps, setHistoryFilterTps] = useState('Semua');
  const [historyFilterDpt, setHistoryFilterDpt] = useState<'Semua' | 'dpt' | 'non_dpt'>('Semua');
  const [historySearch, setHistorySearch] = useState('');

  useEffect(() => {
    setDeviceLock(readDeviceVoteLock(sessionEpoch));
  }, [sessionEpoch]);

  const isDeviceLocked =
    mode === 'public' && shouldLockDevice && Boolean(deviceLock && deviceLock.epoch === sessionEpoch);

  const selectedDptEntry = useMemo(
    () => (selectedDptId ? dptList.find((d) => d.id === selectedDptId) || null : null),
    [dptList, selectedDptId]
  );

  const resolvedTpsForDusun = useMemo(() => {
    if (verifiedDptEntry?.tps) return verifiedDptEntry.tps;
    if (selectedDptEntry?.tps) return selectedDptEntry.tps;
    const found = tpsConfigs.find((t) => t.dusuns.includes(voterDusun));
    return found?.nomor || tpsConfigs[0]?.nomor || 'TPS 01';
  }, [tpsConfigs, voterDusun, selectedDptEntry, verifiedDptEntry]);

  const dptEntriesForDusun = useMemo(() => {
    if (dptList.length === 0) return [];
    return dptList
      .filter((d) => d.dusun === voterDusun)
      .map((entry) => ({
        entry,
        hasVoted: ballots.some((b) => doesBallotMatchDpt(b, entry)),
      }));
  }, [dptList, voterDusun, ballots]);

  const dptDusunStats = useMemo(() => {
    const total = dptEntriesForDusun.length;
    const voted = dptEntriesForDusun.filter((item) => item.hasVoted).length;
    return { total, voted, remaining: Math.max(0, total - voted) };
  }, [dptEntriesForDusun]);

  const dptMatchesForDusun = useMemo(() => {
    const q = normalizeVoterText(voterName);
    return dptEntriesForDusun
      .filter(({ entry }) => {
        if (!q) return true;
        const hay = `${entry.nama} ${entry.noUrutDpt} ${entry.rt} ${entry.nikSuffix}`.toLowerCase();
        return hay.includes(q);
      })
      .slice(0, 12);
  }, [dptEntriesForDusun, voterName]);

  const eVoteLink = useMemo(() => buildEVoteLink(shareBaseUrl), [shareBaseUrl]);
  const eVoteWaUrl = useMemo(
    () => buildEVoteWhatsAppUrl(shareBaseUrl, config.accessPin),
    [shareBaseUrl, config.accessPin]
  );

  useEffect(() => {
    if (!qrModalOpen) return;
    let active = true;
    QRCode.toDataURL(eVoteLink, {
      width: 440,
      margin: 2,
      color: { dark: '#0B3D70', light: '#FFFFFF' },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [qrModalOpen, eVoteLink]);

  // Tally computation
  const candidateTallies = useMemo(() => {
    const total = ballots.length;
    return candidates.map((cand) => {
      const count = ballots.filter((b) => b.candidateNomor === cand.nomorUrut).length;
      const pct = total > 0 ? Math.round((count / total) * 1000) / 10 : 0;
      return {
        ...cand,
        count,
        pct,
        color:
          (isDark ? DARK_CANDIDATE_COLORS[cand.nomorUrut] : CANDIDATE_COLORS[cand.nomorUrut]) ||
          (isDark ? '#38BDF8' : '#0B3D70'),
      };
    });
  }, [candidates, ballots, isDark]);

  const leadingCandidate = useMemo(() => {
    if (ballots.length === 0) return null;
    return [...candidateTallies].sort((a, b) => b.count - a.count)[0] || null;
  }, [candidateTallies, ballots.length]);

  const tpsMatrix = useMemo(() => {
    return tpsConfigs.map((cfg) => {
      const tpsBallots = ballots.filter((b) => b.tps === cfg.nomor);
      const dptRegistered = dptList.filter((d) => d.tps === cfg.nomor).length;
      const dptCapacity = Math.max(cfg.dpt, dptRegistered);
      const countsByCandidate: Record<string, number> = {};
      for (const cand of candidates) {
        countsByCandidate[cand.nomorUrut] = tpsBallots.filter(
          (b) => b.candidateNomor === cand.nomorUrut
        ).length;
      }
      return {
        tps: cfg.nomor,
        dusuns: cfg.dusuns,
        dpt: dptCapacity,
        dptRegistered,
        total: tpsBallots.length,
        countsByCandidate,
      };
    });
  }, [tpsConfigs, ballots, candidates, dptList]);

  const dptVotedCount = useMemo(() => {
    if (dptList.length === 0) return 0;
    return dptList.filter((entry) => ballots.some((b) => doesBallotMatchDpt(b, entry))).length;
  }, [dptList, ballots]);

  const dptVerifiedBallotsCount = useMemo(() => {
    return ballots.filter((b) => Boolean(b.dptId || findDptForBallot(b, dptList))).length;
  }, [ballots, dptList]);

  const filteredBallots = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return ballots.filter((b) => {
      if (historyFilterTps !== 'Semua' && b.tps !== historyFilterTps) return false;
      const matchedDpt = findDptForBallot(b, dptList);
      const isDptVerified = Boolean(b.dptId || matchedDpt);
      if (historyFilterDpt === 'dpt' && !isDptVerified) return false;
      if (historyFilterDpt === 'non_dpt' && isDptVerified) return false;
      if (q) {
        const hay = `${b.voterName} ${b.dusun} ${b.tps} ${b.nikSuffix || ''} ${b.noUrutDpt || matchedDpt?.noUrutDpt || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [ballots, historyFilterTps, historyFilterDpt, historySearch, dptList]);

  const handleCopyEVoteLink = async () => {
    try {
      await navigator.clipboard.writeText(eVoteLink);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = eVoteLink;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 2200);
  };

  const handleDownloadQrCard = () => {
    if (!qrDataUrl) return;
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 760;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const grad = ctx.createLinearGradient(0, 0, canvas.width, 130);
      grad.addColorStop(0, '#093461');
      grad.addColorStop(1, '#08695B');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, 130);

      ctx.fillStyle = '#7DD3FC';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('E-VOTING DESA WAKAN 2027', 320, 48);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 26px sans-serif';
      ctx.fillText('Pemilihan 5 Calon Kepala Desa', 320, 88);

      ctx.fillStyle = '#E0F2FE';
      ctx.font = '16px sans-serif';
      ctx.fillText('Scan QR Code untuk membuka bilik suara', 320, 116);

      ctx.drawImage(img, 100, 155, 440, 440);

      ctx.fillStyle = '#0B3D70';
      ctx.font = 'bold 18px monospace';
      ctx.fillText(
        config.accessPin.trim()
          ? `Kode Akses Bilik: ${config.accessPin.trim()}`
          : 'Akses Langsung Pemilih Desa Wakan',
        320,
        640
      );

      ctx.fillStyle = '#475569';
      ctx.font = '13px monospace';
      ctx.fillText(
        eVoteLink.length > 68 ? `${eVoteLink.slice(0, 65)}...` : eVoteLink,
        320,
        680
      );

      const link = document.createElement('a');
      link.href = canvas.toDataURL('image/png');
      link.download = 'QR-EVoting-Wakan-2027.png';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    };
    img.src = qrDataUrl;
  };

  const handleExportCsv = () => {
    const headers = [
      'Waktu',
      'TPS',
      'Dusun',
      'Status DPT',
      'No Urut DPT',
      'Nama Pemilih',
      '4 Digit NIK',
      'No Urut Calon',
      'Nama Calon Dipilih',
    ];
    const rows = ballots.map((b) => {
      const cand = candidates.find((c) => c.nomorUrut === b.candidateNomor);
      const matchedDpt = findDptForBallot(b, dptList);
      const noUrut = b.noUrutDpt || matchedDpt?.noUrutDpt || '-';
      const dptStatus = b.dptId || matchedDpt ? 'Terverifikasi DPT' : 'Input Manual';
      return [
        b.votedAt,
        b.tps,
        b.dusun,
        dptStatus,
        noUrut,
        `"${b.voterName.replace(/"/g, '""')}"`,
        b.nikSuffix || '-',
        b.candidateNomor,
        `"${(cand?.nama || '-').replace(/"/g, '""')}"`,
      ].join(',');
    });
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `rekap-evoting-wakan-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleStartVoting = (e: React.FormEvent) => {
    e.preventDefault();
    if (isDeviceLocked) {
      setIdentityError('Perangkat ini sudah digunakan untuk memilih pada sesi ini.');
      return;
    }

    const cleanName = voterName.trim();
    const normName = normalizeVoterText(cleanName);
    const cleanNik = nikSuffix.replace(/[^0-9]/g, '').slice(0, 4);

    if (!cleanName || cleanName.length < 3) {
      setIdentityError('Nama lengkap pemilih wajib diisi (minimal 3 huruf).');
      return;
    }

    if (cleanNik.length !== 4) {
      setIdentityError('4 digit akhir NIK wajib diisi lengkap (4 angka) untuk mencegah pengisian voting ganda.');
      return;
    }

    if (config.accessPin.trim() && boothPinInput.trim() !== config.accessPin.trim()) {
      setIdentityError('Kode akses bilik tidak sesuai. Hubungi panitia/admin.');
      return;
    }

    let matchedDpt: DptEntry | undefined;
    if (
      selectedDptEntry &&
      selectedDptEntry.dusun === voterDusun &&
      normalizeVoterText(selectedDptEntry.nama) === normName
    ) {
      matchedDpt = selectedDptEntry;
    } else if (dptList.length > 0) {
      matchedDpt = dptList.find(
        (d) =>
          d.dusun === voterDusun &&
          normalizeVoterText(d.nama) === normName &&
          (!d.nikSuffix || d.nikSuffix === '0000' || d.nikSuffix === cleanNik)
      );
    }

    if (matchedDpt && matchedDpt.nikSuffix && matchedDpt.nikSuffix !== '0000' && matchedDpt.nikSuffix !== cleanNik) {
      setIdentityError('4 digit akhir NIK tidak cocok dengan data DPT 2027 Anda.');
      return;
    }

    if (config.requireDptMatch) {
      if (dptList.length === 0) {
        setIdentityError(
          'Verifikasi Wajib DPT 2027 aktif, namun daftar DPT 2027 masih kosong. Hubungi admin posko untuk menginput/mengimpor DPT terlebih dahulu.'
        );
        return;
      }
      if (!matchedDpt) {
        setIdentityError(
          `Data "${cleanName}" (NIK ****${cleanNik}) di Dusun ${voterDusun} tidak ditemukan pada DPT 2027.`
        );
        return;
      }
    }

    const alreadyVoted = ballots.some((b) => {
      if (matchedDpt && doesBallotMatchDpt(b, matchedDpt)) {
        return true;
      }
      const existingNik = (b.nikSuffix || '').replace(/[^0-9]/g, '').slice(0, 4);
      const existingNormName = normalizeVoterText(b.voterName);
      if (cleanNik && existingNik && existingNik === cleanNik) {
        if (b.dusun === voterDusun || existingNormName === normName) {
          return true;
        }
      }
      return b.dusun === voterDusun && existingNormName === normName;
    });

    if (alreadyVoted) {
      setIdentityError(
        `Pemilih "${matchedDpt?.nama || cleanName}" (NIK ****${cleanNik} · Dusun ${voterDusun}) sudah tercatat memilih. Pengisian ganda tidak diizinkan.`
      );
      return;
    }

    setVerifiedDptEntry(matchedDpt || null);
    setIdentityError(null);
    setSelectedCandidateNomor(null);
    setStep('ballot');
  };

  const handleConfirmVote = () => {
    if (!selectedCandidateNomor || isSubmitting || isDeviceLocked) return;
    const cand = candidates.find((c) => c.nomorUrut === selectedCandidateNomor);
    if (!cand) return;

    setIsSubmitting(true);
    const cleanNik = nikSuffix.replace(/[^0-9]/g, '').slice(0, 4);
    const nowIso = new Date().toISOString();
    const finalName = verifiedDptEntry?.nama || voterName.trim();
    const finalTps = verifiedDptEntry?.tps || resolvedTpsForDusun;
    const finalNik =
      cleanNik ||
      (verifiedDptEntry?.nikSuffix && verifiedDptEntry.nikSuffix !== '0000'
        ? verifiedDptEntry.nikSuffix
        : undefined);
    const receiptId = `EV-${Date.now().toString().slice(-6)}`;

    onCastBallot({
      dptId: verifiedDptEntry?.id,
      noUrutDpt: verifiedDptEntry?.noUrutDpt,
      candidateNomor: cand.nomorUrut,
      voterName: finalName,
      nikSuffix: finalNik,
      dusun: voterDusun,
      tps: finalTps,
      channel: mode === 'public' ? 'mandiri' : 'bilik_admin',
    });

    const lockPayload: DeviceVoteLock = {
      epoch: sessionEpoch,
      receiptId,
      voterName: finalName,
      dusun: voterDusun,
      tps: finalTps,
      noUrutDpt: verifiedDptEntry?.noUrutDpt,
      isDptVerified: Boolean(verifiedDptEntry),
      votedAt: nowIso,
    };

    if (isStrictVoterPortal || shouldLockDevice) {
      writeDeviceVoteLock(lockPayload);
      setDeviceLock(lockPayload);
    }

    setLastReceipt({
      receiptId,
      voterName: finalName,
      dusun: voterDusun,
      tps: finalTps,
      noUrutDpt: verifiedDptEntry?.noUrutDpt,
      isDptVerified: Boolean(verifiedDptEntry),
      candidateNomor: cand.nomorUrut,
      candidateName: cand.nama,
      votedAt: nowIso,
    });
    setConfirmOpen(false);
    setRevealReceiptChoice(false);
    setIsSubmitting(false);
    setStep('receipt');
  };

  const handleSaveAndExit = () => {
    setVoterName('');
    setNikSuffix('');
    setSelectedDptId(null);
    setVerifiedDptEntry(null);
    setBoothPinInput('');
    setSelectedCandidateNomor(null);
    setIdentityError(null);
    setRevealReceiptChoice(false);
    if (!isStrictVoterPortal && onExitPublicBooth) {
      onExitPublicBooth();
      return;
    }
    setStep('exited');
  };

  const handleNextVoter = () => {
    if (isStrictVoterPortal || isDeviceLocked) return;
    setVoterName('');
    setNikSuffix('');
    setSelectedDptId(null);
    setVerifiedDptEntry(null);
    setBoothPinInput('');
    setSelectedCandidateNomor(null);
    setIdentityError(null);
    setLastReceipt(null);
    setStep('identity');
  };

  const selectedCandObj = candidates.find((c) => c.nomorUrut === selectedCandidateNomor) || null;

  // ==========================
  // PUBLIC VOTER BOOTH VIEW
  // ==========================
  if (mode === 'public') {
    return (
      <div className="min-h-screen bg-[#F5F9FC] dark:bg-[#040E21] flex flex-col transition-colors">
        <header className="sticky top-0 z-40 h-[56px] lg:h-16 bg-gradient-to-r from-[#093461] via-[#0B4A82] to-[#08695B] dark:from-[#05142E] dark:via-[#09224D] dark:to-[#0E3573] text-white border-b border-white/15 dark:border-[#224E94] shadow-xs">
          <div className="w-full h-full px-3 sm:px-5 lg:px-6 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
              <span className="h-8 px-2 rounded-lg bg-white border border-white/60 flex items-center justify-center shrink-0">
                <img
                  src={APP_LOGO_URL}
                  alt={APP_BRAND_NAME}
                  referrerPolicy="no-referrer"
                  className="h-6 w-auto object-contain"
                />
              </span>
              <ThemeToggle variant="header" />
              <div className="min-w-0">
                <p className="font-display font-bold text-sm sm:text-base text-white truncate">
                  E-VOTING DESA WAKAN 2027
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setPosterModalOpen(true)}
                className="min-h-[38px] px-3 inline-flex items-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 dark:border-sky-500/35 text-xs font-semibold text-white whitespace-nowrap"
              >
                <Eye className="w-3.5 h-3.5 text-emerald-300 dark:text-sky-300" />
                <span className="hidden sm:inline">Poster 5 Calon</span>
                <span className="sm:hidden">Poster</span>
              </button>
              {!isStrictVoterPortal && onExitPublicBooth && (
                <button
                  type="button"
                  onClick={onExitPublicBooth}
                  className="min-h-[38px] px-3 inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 dark:bg-blue-500 hover:bg-emerald-400 dark:hover:bg-blue-400 text-white text-xs font-bold whitespace-nowrap shadow-xs"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Kembali ke Posko</span>
                </button>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 w-full px-3 sm:px-5 lg:px-6 py-5 space-y-5">
          {!config.isOpen ? (
            <section className="max-w-xl mx-auto rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs p-6 sm:p-8 text-center space-y-4">
              <span className="w-12 h-12 mx-auto rounded-2xl bg-sky-50 dark:bg-[#0E2854] border border-sky-200 dark:border-[#224E94] flex items-center justify-center">
                <Lock className="w-6 h-6 text-[#0B4A82] dark:text-sky-300" />
              </span>
              <h1 className="font-display text-xl font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
                Bilik E-Voting Ditutup Sementara
              </h1>
              <p className="text-sm text-slate-600 dark:text-sky-200/85 leading-relaxed">
                Panitia saat ini menutup akses pemungutan suara E-Voting. Silakan hubungi panitia Desa Wakan untuk informasi jadwal pembukaan bilik.
              </p>
              {!isStrictVoterPortal && onExitPublicBooth && (
                <button
                  type="button"
                  onClick={onExitPublicBooth}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#0B4A82] to-[#059669] dark:from-blue-600 dark:to-sky-700 text-white text-sm font-bold hover:from-[#093461] hover:to-[#047857]"
                >
                  Kembali ke Posko Admin
                </button>
              )}
            </section>
          ) : step === 'exited' || (step === 'identity' && isDeviceLocked) ? (
            <section className="max-w-xl mx-auto rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs p-6 sm:p-8 space-y-5 text-center">
              <span className="w-14 h-14 mx-auto rounded-2xl bg-emerald-50 dark:bg-blue-950/75 border border-emerald-200 dark:border-blue-700/60 flex items-center justify-center">
                <ShieldCheck className="w-8 h-8 text-emerald-700 dark:text-sky-300" />
              </span>

              <div>
                <p className="text-xs font-semibold text-emerald-700 dark:text-sky-300">
                  1 Pemilih · 1 Hak Suara (Terkunci)
                </p>
                <h1 className="font-display text-2xl font-bold text-[#0B3D70] dark:text-[#EFF6FF] mt-1">
                  Hak Pilih Anda Sudah Tersimpan
                </h1>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-sky-200/85 mt-1.5 leading-relaxed">
                  Terima kasih telah menggunakan hak pilih pada Pemilihan Kepala Desa Wakan 2027. Anda telah keluar dari bilik suara dan akses perangkat ini dikunci untuk menghindari pengisian voting ganda.
                </p>
              </div>

              {(lastReceipt || deviceLock) && (
                <div className="rounded-2xl bg-[#F5F9FC] dark:bg-[#0E2854] border border-sky-100 dark:border-[#224E94] p-4 text-left space-y-2 text-xs sm:text-sm">
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500 dark:text-sky-300/80">Kode Bukti</span>
                    <span className="font-mono font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
                      {(lastReceipt || deviceLock)!.receiptId}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500 dark:text-sky-300/80">Nama Pemilih</span>
                    <span className="font-semibold text-slate-900 dark:text-[#EFF6FF]">
                      {(lastReceipt || deviceLock)!.voterName}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500 dark:text-sky-300/80">Wilayah / TPS</span>
                    <span className="font-semibold text-slate-900 dark:text-[#EFF6FF]">
                      Dusun {(lastReceipt || deviceLock)!.dusun} · {(lastReceipt || deviceLock)!.tps}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500 dark:text-sky-300/80">Status</span>
                    <span className="font-semibold text-emerald-700 dark:text-sky-300">
                      Tercatat &amp; Terkunci
                    </span>
                  </div>
                </div>
              )}

              <p className="text-[11px] text-slate-500 dark:text-sky-300/75">
                Anda dapat menutup tab atau jendela browser ini sekarang.
              </p>

              {!isStrictVoterPortal && onExitPublicBooth && (
                <button
                  type="button"
                  onClick={onExitPublicBooth}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-sky-200 dark:border-[#285DAD] bg-white dark:bg-[#13356E] text-sm font-semibold text-[#0B3D70] dark:text-sky-100 hover:bg-sky-50 dark:hover:bg-[#184185]"
                >
                  Kembali ke Posko Admin
                </button>
              )}
            </section>
          ) : step === 'identity' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Left Info + Official Poster Preview */}
              <section className="lg:col-span-5 rounded-2xl bg-gradient-to-br from-[#093461] via-[#0B4A82] to-[#08695B] dark:from-[#05142E] dark:via-[#09224D] dark:to-[#0E3573] text-white p-5 sm:p-6 flex flex-col justify-between gap-5 border border-sky-800/30 dark:border-[#224E94] shadow-sm">
                <div className="space-y-3">
                  <p className="text-xs font-semibold text-emerald-300 dark:text-sky-300">
                    Pemilihan Kepala Desa Wakan · Kec. Jerowaru
                  </p>
                  <h1 className="font-display text-xl sm:text-2xl font-bold leading-snug text-balance">
                    {config.title}
                  </h1>
                  <p className="text-xs sm:text-sm text-sky-100 dark:text-sky-100/90 leading-relaxed">
                    Masukkan data diri Anda di samping untuk membuka surat suara resmi berisi 5 Calon Kepala Desa Wakan. Setiap pemilih hanya dapat memberikan 1 suara.
                  </p>
                </div>

                <div className="rounded-xl overflow-hidden border border-white/20 dark:border-sky-500/30 bg-white/5">
                  {!posterFailed ? (
                    <img
                      src={E_VOTE_POSTER_URL}
                      alt="Poster Resmi 5 Calon Kepala Desa Wakan 2027"
                      referrerPolicy="no-referrer"
                      onError={() => setPosterFailed(true)}
                      className="w-full h-auto object-cover"
                    />
                  ) : (
                    <div className="p-6 text-center text-xs text-sky-100 dark:text-sky-100">
                      5 Calon Kepala Desa Wakan 2027 (No. Urut 01 – 05)
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-white/15 dark:border-blue-700/40 flex items-center justify-between text-xs text-sky-100 dark:text-sky-100 tabular-nums">
                  <span>5 Calon Resmi</span>
                  <span aria-hidden="true">·</span>
                  <span>{tpsConfigs.length} TPS / {dusunList.length} Dusun</span>
                  <span aria-hidden="true">·</span>
                  <span>{isStrictVoterPortal ? '1 Pemilih 1 Suara' : `${formatNumberID(ballots.length)} Suara Masuk`}</span>
                </div>
              </section>

              {/* Right Verification Form */}
              <section className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs p-5 sm:p-7 flex flex-col justify-center">
                <div className="mb-5">
                  <p className="text-xs font-semibold text-emerald-700 dark:text-sky-300">
                    Langkah 1 dari 2 · Input Data Pemilih
                  </p>
                  <h2 className="font-display text-xl font-bold text-[#0B3D70] dark:text-[#EFF6FF] mt-0.5">
                    Masukkan Data Diri Anda
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-sky-200/85 mt-1">
                    Isi dusun domisili, nama lengkap, dan 4 digit akhir NIK Anda. Data hanya digunakan untuk verifikasi 1 hak pilih.
                  </p>
                </div>

                <form onSubmit={handleStartVoting} className="space-y-4">
                  {identityError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 dark:bg-rose-950/75 border border-red-200 dark:border-rose-700/60 text-xs sm:text-sm text-red-800 dark:text-rose-200"
                    >
                      <AlertCircle className="w-4 h-4 text-red-600 dark:text-rose-400 shrink-0 mt-0.5" />
                      <span>{identityError}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label htmlFor="ev-dusun" className="block text-xs font-semibold text-slate-700 dark:text-sky-100 mb-1.5">
                        Dusun Domisili
                      </label>
                      <select
                        id="ev-dusun"
                        value={voterDusun}
                        onChange={(e) => {
                          setVoterDusun(e.target.value);
                          setSelectedDptId(null);
                          setVerifiedDptEntry(null);
                          setIdentityError(null);
                        }}
                        className="w-full min-h-[46px] rounded-xl border border-slate-300 dark:border-[#224E94] bg-white dark:bg-[#0E2854] px-3 text-sm font-medium text-slate-900 dark:text-[#EFF6FF] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A82] dark:focus-visible:ring-sky-400"
                      >
                        {dusunList.map((d) => (
                          <option key={d} value={d}>
                            Dusun {d}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <span className="block text-xs font-semibold text-slate-700 dark:text-sky-100 mb-1.5">
                        TPS Otomatis
                      </span>
                      <div className="min-h-[46px] rounded-xl border border-sky-200 dark:border-[#224E94] bg-[#F5F9FC] dark:bg-[#0E2854] px-3 flex items-center justify-between text-sm font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
                        <span>{resolvedTpsForDusun}</span>
                        <span className="text-xs font-medium text-emerald-700 dark:text-sky-300">
                          {selectedDptEntry ? `DPT #${selectedDptEntry.noUrutDpt}` : 'Terhubung'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <label htmlFor="ev-nama" className="block text-xs font-semibold text-slate-700 dark:text-sky-100">
                        Nama Lengkap Pemilih
                      </label>
                      {config.requireDptMatch && (
                        <span className="text-[11px] font-semibold text-emerald-700 dark:text-sky-300">
                          Wajib Terdaftar DPT 2027
                        </span>
                      )}
                    </div>
                    <input
                      id="ev-nama"
                      type="text"
                      required
                      value={voterName}
                      onChange={(e) => {
                        setVoterName(e.target.value);
                        setSelectedDptId(null);
                        setVerifiedDptEntry(null);
                        setIdentityError(null);
                      }}
                      placeholder={
                        !isStrictVoterPortal && dptList.length > 0
                          ? 'Ketik nama atau pilih dari daftar DPT 2027 di bawah'
                          : 'Ketik nama lengkap sesuai KTP / DPT'
                      }
                      className="w-full min-h-[46px] rounded-xl border border-slate-300 dark:border-[#224E94] dark:bg-[#0E2854] px-3.5 text-sm text-slate-900 dark:text-[#EFF6FF] dark:placeholder:text-sky-400/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A82] dark:focus-visible:ring-sky-400"
                    />

                    {!isStrictVoterPortal && selectedDptEntry && (
                      <div className="mt-2 rounded-xl border border-emerald-200 dark:border-blue-700/60 bg-emerald-50/70 dark:bg-blue-950/70 px-3 py-2 flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 text-emerald-900 dark:text-sky-100 min-w-0">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-sky-400 shrink-0" />
                          <span className="truncate">
                            Terhubung DPT <strong>#{selectedDptEntry.noUrutDpt}</strong> ·{' '}
                            {selectedDptEntry.nama} (RT {selectedDptEntry.rt} · {selectedDptEntry.tps})
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedDptId(null);
                            setVerifiedDptEntry(null);
                            setVoterName('');
                            setNikSuffix('');
                          }}
                          className="text-xs font-semibold text-emerald-800 dark:text-sky-300 hover:underline shrink-0"
                        >
                          Ganti
                        </button>
                      </div>
                    )}

                    {!isStrictVoterPortal && dptList.length > 0 ? (
                      <div className="mt-2 rounded-xl border border-sky-100 dark:border-[#224E94] bg-[#F5F9FC] dark:bg-[#0E2854] p-2.5 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-1.5 px-0.5">
                          <p className="text-[11px] font-semibold text-[#0B3D70] dark:text-[#EFF6FF]">
                            Daftar DPT 2027 · Dusun {voterDusun}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-sky-300/80 tabular-nums">
                            {dptDusunStats.total} warga · {dptDusunStats.voted} sudah memilih
                          </p>
                        </div>

                        {dptMatchesForDusun.length > 0 ? (
                          <div className="max-h-44 overflow-y-auto space-y-1.5 pr-0.5">
                            {dptMatchesForDusun.map(({ entry, hasVoted }) => {
                              const isPicked = selectedDptId === entry.id;
                              return (
                                <button
                                  key={entry.id}
                                  type="button"
                                  disabled={hasVoted}
                                  onClick={() => {
                                    setSelectedDptId(entry.id);
                                    setVoterName(entry.nama);
                                    setNikSuffix(
                                      entry.nikSuffix && entry.nikSuffix !== '0000'
                                        ? entry.nikSuffix
                                        : ''
                                    );
                                    setIdentityError(null);
                                  }}
                                  className={`w-full min-h-[40px] px-3 py-1.5 rounded-lg border text-left flex items-center justify-between gap-2 text-xs transition-colors ${
                                    hasVoted
                                      ? 'bg-slate-100 dark:bg-[#071834] border-slate-200 dark:border-[#1B3E78] text-slate-400 dark:text-sky-400/45 cursor-not-allowed'
                                      : isPicked
                                      ? 'bg-emerald-50 dark:bg-blue-900/60 border-emerald-500 dark:border-sky-400 text-emerald-950 dark:text-[#EFF6FF] font-semibold'
                                      : 'bg-white dark:bg-[#091C3D] border-sky-200 dark:border-[#224E94] hover:border-[#0B4A82] dark:hover:border-sky-400 text-slate-800 dark:text-[#EFF6FF]'
                                  }`}
                                >
                                  <div className="min-w-0">
                                    <p className="truncate font-semibold">
                                      <span className="font-mono text-[11px] text-[#0B4A82] dark:text-sky-300 mr-1.5">
                                        #{entry.noUrutDpt}
                                      </span>
                                      {entry.nama}
                                    </p>
                                    <p className="text-[11px] text-slate-500 dark:text-sky-300/75">
                                      RT {entry.rt} · {entry.tps}
                                      {entry.nikSuffix && entry.nikSuffix !== '0000'
                                        ? ` · NIK ****${entry.nikSuffix}`
                                        : ''}
                                    </p>
                                  </div>
                                  <span
                                    className={`shrink-0 text-[11px] font-semibold px-2 py-0.5 rounded ${
                                      hasVoted
                                        ? 'bg-slate-200 dark:bg-[#0E2854] text-slate-600 dark:text-sky-400/60'
                                        : isPicked
                                        ? 'bg-emerald-600 dark:bg-blue-600 text-white'
                                        : 'bg-sky-50 dark:bg-[#13356E] text-[#0B3D70] dark:text-sky-200'
                                    }`}
                                  >
                                    {hasVoted ? 'Sudah E-Voting' : isPicked ? 'Dipilih' : 'Pilih'}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        ) : (
                          <p className="text-[11px] text-slate-500 dark:text-sky-300/80 px-1 py-1">
                            {dptDusunStats.total === 0
                              ? `Belum ada warga DPT 2027 di Dusun ${voterDusun}.`
                              : `Tidak ada nama "${voterName.trim()}" di DPT Dusun ${voterDusun}.`}
                          </p>
                        )}
                      </div>
                    ) : !isStrictVoterPortal && config.requireDptMatch ? (
                      <p className="mt-2 text-[11px] font-medium text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-[#1B2336] border border-amber-200 dark:border-amber-600/50 rounded-lg px-2.5 py-2">
                        Mode Wajib Cocok DPT aktif, namun DPT 2027 belum diisi admin posko.
                      </p>
                    ) : null}
                  </div>

                  <div className={`grid grid-cols-1 ${config.accessPin.trim() ? 'sm:grid-cols-2' : ''} gap-3.5`}>
                    <div>
                      <label htmlFor="ev-nik" className="block text-xs font-semibold text-slate-700 dark:text-sky-100 mb-1.5">
                        4 Digit Akhir NIK (Wajib)
                      </label>
                      <input
                        id="ev-nik"
                        type="text"
                        inputMode="numeric"
                        required
                        minLength={4}
                        maxLength={4}
                        value={nikSuffix}
                        onChange={(e) => {
                          setNikSuffix(e.target.value.replace(/[^0-9]/g, '').slice(0, 4));
                          setIdentityError(null);
                        }}
                        placeholder="Contoh: 0412"
                        className="w-full min-h-[46px] rounded-xl border border-slate-300 dark:border-[#224E94] dark:bg-[#0E2854] px-3.5 text-sm font-mono text-slate-900 dark:text-[#EFF6FF] dark:placeholder:text-sky-400/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A82] dark:focus-visible:ring-sky-400"
                      />
                      <p className="text-[11px] text-slate-500 dark:text-sky-300/75 mt-1">
                        Digunakan untuk verifikasi 1 pemilih = 1 suara.
                      </p>
                    </div>

                    {config.accessPin.trim() && (
                      <div>
                        <label htmlFor="ev-pin" className="block text-xs font-semibold text-slate-700 dark:text-sky-100 mb-1.5">
                          Kode Akses Bilik
                        </label>
                        <div className="relative">
                          <KeyRound className="w-4 h-4 text-slate-400 dark:text-sky-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            id="ev-pin"
                            type="password"
                            required
                            value={boothPinInput}
                            onChange={(e) => {
                              setBoothPinInput(e.target.value);
                              setIdentityError(null);
                            }}
                            placeholder="Masukkan kode bilik"
                            className="w-full min-h-[46px] rounded-xl border border-slate-300 dark:border-[#224E94] dark:bg-[#0E2854] pl-10 pr-3.5 text-sm font-mono text-slate-900 dark:text-[#EFF6FF] dark:placeholder:text-sky-400/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A82] dark:focus-visible:ring-sky-400"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  <button
                    type="submit"
                    className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0B4A82] to-[#059669] dark:from-blue-600 dark:to-sky-700 text-white text-sm font-bold hover:from-[#093461] hover:to-[#047857] dark:hover:opacity-95 transition-colors shadow-sm"
                  >
                    <Vote className="w-4 h-4 text-emerald-200 dark:text-sky-200" />
                    <span>Buka Surat Suara (5 Calon)</span>
                  </button>
                </form>
              </section>
            </div>
          ) : step === 'ballot' ? (
            <section className="space-y-5">
              <div className="rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-emerald-700 dark:text-sky-300">
                    Langkah 2 dari 2 · Surat Suara Digital Resmi
                  </p>
                  <h1 className="font-display text-lg sm:text-2xl font-bold text-[#0B3D70] dark:text-[#EFF6FF] mt-0.5">
                    Pilih 1 Calon Kepala Desa Wakan 2027
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-sky-200/85 mt-0.5">
                    Pemilih: <strong className="text-slate-900 dark:text-[#EFF6FF]">{verifiedDptEntry?.nama || voterName}</strong> · Dusun{' '}
                    <strong className="text-slate-900 dark:text-[#EFF6FF]">{voterDusun}</strong> ·{' '}
                    <strong className="text-slate-900 dark:text-[#EFF6FF]">{resolvedTpsForDusun}</strong>
                    {verifiedDptEntry && (
                      <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded bg-emerald-50 dark:bg-blue-950/75 border border-emerald-200 dark:border-blue-700/60 text-[11px] font-semibold text-emerald-800 dark:text-sky-200">
                        DPT #{verifiedDptEntry.noUrutDpt}
                      </span>
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setStep('identity')}
                  className="min-h-[42px] px-4 py-2 rounded-xl border border-sky-200 dark:border-[#285DAD] dark:bg-[#13356E] text-xs sm:text-sm font-semibold text-[#0B3D70] dark:text-sky-100 hover:bg-sky-50 dark:hover:bg-[#184185] whitespace-nowrap shrink-0"
                >
                  Ubah Identitas
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
                {candidates.map((cand) => {
                  const isSelected = selectedCandidateNomor === cand.nomorUrut;
                  return (
                    <article
                      key={cand.nomorUrut}
                      onClick={() => setSelectedCandidateNomor(cand.nomorUrut)}
                      className={`cursor-pointer rounded-2xl bg-white dark:bg-[#091C3D] border-2 p-3.5 flex flex-col justify-between gap-3 transition-all ${
                        isSelected
                          ? 'border-emerald-600 dark:border-sky-400 ring-2 ring-emerald-300 dark:ring-sky-500/40 shadow-lg'
                          : 'border-sky-100 dark:border-[#1B3E78] hover:border-sky-300 dark:hover:border-sky-500/60'
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#0B4A82] to-[#08695B] dark:from-[#0E3573] dark:to-sky-600 text-white font-display text-lg font-extrabold flex items-center justify-center border border-emerald-300/60 dark:border-sky-300/60 shrink-0 tabular-nums">
                            {cand.nomorUrut}
                          </span>
                          <span className="text-[11px] font-semibold text-slate-500 dark:text-sky-300/80 text-right">
                            Calon Kades
                          </span>
                        </div>

                        <CandidatePortrait
                          candidate={cand}
                          className="w-full aspect-[3/4] rounded-xl overflow-hidden border border-sky-100 dark:border-[#224E94]"
                        />

                        <div className="text-center space-y-1">
                          <h2 className="font-display text-sm sm:text-base font-bold text-[#0B3D70] dark:text-[#EFF6FF] leading-snug">
                            {cand.nama}
                          </h2>
                          {cand.tagline && (
                            <p className="text-[11px] font-semibold text-emerald-700 dark:text-sky-300 leading-snug">
                              {cand.tagline}
                            </p>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedCandidateNomor(cand.nomorUrut);
                        }}
                        className={`w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl text-xs sm:text-sm font-bold transition-colors ${
                          isSelected
                            ? 'bg-emerald-600 dark:bg-blue-600 text-white'
                            : 'bg-sky-50 dark:bg-[#13356E] text-[#0B3D70] dark:text-sky-100 hover:bg-sky-100 dark:hover:bg-[#184185]'
                        }`}
                      >
                        {isSelected ? (
                          <>
                            <CheckCircle2 className="w-4 h-4" />
                            <span>Dipilih</span>
                          </>
                        ) : (
                          <span>Pilih No. {cand.nomorUrut}</span>
                        )}
                      </button>
                    </article>
                  );
                })}
              </div>

              <div className="rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs sm:text-sm text-slate-700 dark:text-sky-100">
                  {selectedCandObj ? (
                    <span>
                      Pilihan Anda:{' '}
                      <strong className="text-[#0B3D70] dark:text-[#EFF6FF]">
                        Calon No. {selectedCandObj.nomorUrut} — {selectedCandObj.nama}
                      </strong>
                    </span>
                  ) : (
                    <span>Sentuh salah satu kartu calon di atas untuk memilih.</span>
                  )}
                </div>

                <button
                  type="button"
                  disabled={!selectedCandObj}
                  onClick={() => setConfirmOpen(true)}
                  className="min-h-[46px] px-6 py-2.5 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 dark:bg-blue-600 text-white text-sm font-bold hover:bg-emerald-700 dark:hover:bg-blue-500 disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0 shadow-xs"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Konfirmasi &amp; Simpan Pilihan</span>
                </button>
              </div>
            </section>
          ) : (
            <section className="max-w-xl mx-auto rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs p-6 sm:p-8 space-y-5 text-center">
              <span className="w-14 h-14 mx-auto rounded-2xl bg-emerald-50 dark:bg-blue-950/75 border border-emerald-200 dark:border-blue-700/60 flex items-center justify-center">
                <CheckCircle2 className="w-8 h-8 text-emerald-700 dark:text-sky-300" />
              </span>

              <div>
                <p className="text-xs font-semibold text-emerald-700 dark:text-sky-300">
                  Pemungutan Suara Berhasil
                </p>
                <h1 className="font-display text-2xl font-bold text-[#0B3D70] dark:text-[#EFF6FF] mt-1">
                  Terima Kasih Telah Memilih
                </h1>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-sky-200/85 mt-1">
                  Suara Anda untuk Pemilihan Kepala Desa Wakan 2027 telah tersimpan.
                </p>
              </div>

              {lastReceipt && (
                <div className="rounded-2xl bg-[#F5F9FC] dark:bg-[#0E2854] border border-sky-100 dark:border-[#224E94] p-4 text-left space-y-2 text-xs sm:text-sm">
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500 dark:text-sky-300/80">Kode Bukti</span>
                    <span className="font-mono font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
                      {lastReceipt.receiptId}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500 dark:text-sky-300/80">Nama Pemilih</span>
                    <span className="font-semibold text-slate-900 dark:text-[#EFF6FF]">{lastReceipt.voterName}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500 dark:text-sky-300/80">Wilayah / TPS</span>
                    <span className="font-semibold text-slate-900 dark:text-[#EFF6FF]">
                      Dusun {lastReceipt.dusun} · {lastReceipt.tps}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500 dark:text-sky-300/80">Verifikasi DPT</span>
                    <span
                      className={`font-semibold ${
                        lastReceipt.isDptVerified ? 'text-emerald-700 dark:text-sky-300' : 'text-slate-600 dark:text-sky-200'
                      }`}
                    >
                      {lastReceipt.isDptVerified
                        ? `Terdaftar DPT #${lastReceipt.noUrutDpt || '-'}`
                        : 'Input Manual (Non-DPT)'}
                    </span>
                  </div>
                  <div className="flex justify-between items-center gap-2 pt-2 border-t border-sky-100 dark:border-[#1B3E78]">
                    <span className="text-slate-500 dark:text-sky-300/80">Pilihan Tercatat</span>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-[#0B3D70] dark:text-[#EFF6FF]">
                        {revealReceiptChoice
                          ? `No. ${lastReceipt.candidateNomor} (${lastReceipt.candidateName})`
                          : 'Tersimpan (Rahasia)'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setRevealReceiptChoice((v) => !v)}
                        className="text-xs font-semibold text-emerald-700 dark:text-sky-300 hover:underline"
                      >
                        {revealReceiptChoice ? 'Sembunyikan' : 'Lihat'}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleSaveAndExit}
                  className="flex-1 min-h-[46px] px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#0B4A82] to-[#059669] dark:from-blue-600 dark:to-sky-700 text-white text-sm font-bold hover:from-[#093461] hover:to-[#047857] inline-flex items-center justify-center gap-2"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Simpan &amp; Keluar</span>
                </button>
                {!isStrictVoterPortal && !isDeviceLocked && (
                  <button
                    type="button"
                    onClick={handleNextVoter}
                    className="flex-1 min-h-[46px] px-4 py-2.5 rounded-xl border border-sky-200 dark:border-[#285DAD] bg-white dark:bg-[#13356E] text-sm font-semibold text-[#0B3D70] dark:text-sky-100 hover:bg-sky-50 dark:hover:bg-[#184185]"
                  >
                    Pemilih Berikutnya
                  </button>
                )}
              </div>
            </section>
          )}
        </main>

        {/* Vote Confirmation Modal */}
        {confirmOpen && selectedCandObj && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-xs sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Konfirmasi Pilihan E-Voting"
          >
            <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#224E94] shadow-2xl overflow-hidden">
              <div className="px-5 py-4 bg-gradient-to-r from-[#093461] to-[#08695B] dark:from-[#05142E] dark:to-[#0E3573] text-white flex items-center justify-between border-b border-transparent dark:border-[#224E94]">
                <h2 className="font-display text-base font-bold">
                  Konfirmasi Pilihan Anda
                </h2>
                <button
                  type="button"
                  onClick={() => setConfirmOpen(false)}
                  aria-label="Tutup konfirmasi"
                  className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg hover:bg-white/15"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-5 space-y-4">
                <div className="flex items-center gap-4 p-3.5 rounded-xl bg-[#F5F9FC] dark:bg-[#0E2854] border border-sky-100 dark:border-[#224E94]">
                  <div className="w-20 shrink-0">
                    <CandidatePortrait
                      candidate={selectedCandObj}
                      className="w-20 aspect-[3/4] rounded-lg overflow-hidden border border-sky-200 dark:border-[#285DAD]"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-emerald-700 dark:text-sky-300">
                      Calon Kepala Desa No. {selectedCandObj.nomorUrut}
                    </p>
                    <p className="font-display text-base font-bold text-[#0B3D70] dark:text-[#EFF6FF] mt-0.5">
                      {selectedCandObj.nama}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-sky-200/85 mt-1">
                      Pemilih: <strong>{voterName}</strong> ({voterDusun} · {resolvedTpsForDusun})
                    </p>
                  </div>
                </div>

                <p className="text-xs text-slate-600 dark:text-sky-200/85 leading-relaxed">
                  Pastikan pilihan Anda sudah benar. Setelah suara dikirim, pilihan tidak dapat diubah kembali.
                </p>

                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => setConfirmOpen(false)}
                    className="flex-1 min-h-[44px] rounded-xl border border-slate-300 dark:border-[#285DAD] dark:bg-[#13356E] text-sm font-semibold text-slate-700 dark:text-sky-100 hover:bg-slate-50 dark:hover:bg-[#184185]"
                  >
                    Periksa Ulang
                  </button>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleConfirmVote}
                    className="flex-1 min-h-[44px] rounded-xl bg-emerald-600 dark:bg-blue-600 text-white text-sm font-bold hover:bg-emerald-700 dark:hover:bg-blue-500 disabled:opacity-50"
                  >
                    Sah, Simpan Pilihan
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Official Poster Modal */}
        {posterModalOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 dark:bg-black/80 p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Poster Resmi Calon Kepala Desa Wakan 2027"
          >
            <div className="w-full max-w-4xl rounded-2xl bg-white dark:bg-[#091C3D] border border-transparent dark:border-[#224E94] overflow-hidden shadow-2xl">
              <div className="px-4 py-3 bg-gradient-to-r from-[#093461] to-[#08695B] dark:from-[#05142E] dark:to-[#0E3573] text-white flex items-center justify-between border-b border-transparent dark:border-[#224E94]">
                <h2 className="font-display text-sm sm:text-base font-bold">
                  Poster Resmi 5 Calon Kepala Desa Wakan 2027
                </h2>
                <button
                  type="button"
                  onClick={() => setPosterModalOpen(false)}
                  aria-label="Tutup poster"
                  className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg hover:bg-white/15"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-3 bg-[#F5F9FC] dark:bg-[#061530]">
                <img
                  src={E_VOTE_POSTER_URL}
                  alt="Poster Resmi 5 Calon Kepala Desa Wakan 2027"
                  referrerPolicy="no-referrer"
                  className="w-full h-auto rounded-xl object-contain max-h-[78vh]"
                />
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==========================
  // ADMIN / CALON KADES VIEW
  // ==========================
  const totalDpt = tpsConfigs.reduce((sum, t) => sum + Math.max(0, t.dpt), 0);
  const effectiveDpt = Math.max(totalDpt, dptList.length);
  const participationPct =
    effectiveDpt > 0 ? Math.round((ballots.length / effectiveDpt) * 1000) / 10 : 0;

  return (
    <div className="space-y-5">
      {/* Top Hero & Controls */}
      <section className="rounded-2xl bg-gradient-to-r from-[#093461] via-[#0B4A82] to-[#08695B] dark:from-[#05142E] dark:via-[#09224D] dark:to-[#0E3573] text-white p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border border-sky-800/30 dark:border-[#224E94] shadow-sm">
        <div>
          <p className="text-xs font-semibold text-emerald-300 dark:text-sky-300">
            Manajemen E-Voting · 5 Calon Kepala Desa Wakan 2027
          </p>
          <h1 className="font-display text-xl sm:text-2xl font-bold mt-0.5">
            Pusat Kendali &amp; Rekapitulasi E-Voting
          </h1>
          <p className="text-xs sm:text-sm text-sky-100 dark:text-sky-100/90 mt-1">
            Bagikan akses bilik E-Voting kepada pemilih, pantau perolehan suara 5 calon secara langsung, dan ekspor laporan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {onUpdateConfig && (
            <button
              type="button"
              onClick={() => onUpdateConfig({ ...config, isOpen: !config.isOpen })}
              aria-pressed={config.isOpen}
              className={`min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shadow-xs cursor-pointer ${
                config.isOpen
                  ? 'bg-rose-600 hover:bg-rose-500 text-white border border-rose-400/50'
                  : 'bg-emerald-500 dark:bg-blue-500 hover:bg-emerald-400 dark:hover:bg-blue-400 text-white border border-white/25'
              }`}
            >
              {config.isOpen ? <Lock className="w-4 h-4 shrink-0" /> : <Unlock className="w-4 h-4 shrink-0" />}
              <span>{config.isOpen ? 'Tutup E-Voting' : 'Buka E-Voting'}</span>
            </button>
          )}
          {onOpenPublicBooth && (
            <button
              type="button"
              onClick={onOpenPublicBooth}
              className={`min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-white text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shadow-xs ${
                config.isOpen
                  ? 'bg-emerald-500 dark:bg-blue-500 hover:bg-emerald-400 dark:hover:bg-blue-400'
                  : 'bg-white/15 border border-white/25 hover:bg-white/25'
              }`}
            >
              <Vote className="w-4 h-4" />
              <span>{config.isOpen ? 'Buka Bilik E-Voting' : 'Pratinjau Bilik'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setPosterModalOpen(true)}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 border border-white/25 dark:border-sky-500/35 text-white text-xs sm:text-sm font-semibold hover:bg-white/20 transition-colors whitespace-nowrap"
          >
            <Eye className="w-4 h-4 text-emerald-300 dark:text-sky-300" />
            <span>Lihat Poster 5 Calon</span>
          </button>
        </div>
      </section>

      {/* Summary KPI Row */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-sky-300/80">Total Suara E-Voting</p>
          <p className="font-mono text-2xl font-bold text-[#0B3D70] dark:text-[#EFF6FF] mt-1 tabular-nums">
            {formatNumberID(ballots.length)}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-sky-300/75 mt-0.5">Surat suara sah masuk</p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-sky-300/80">Partisipasi vs DPT</p>
          <p className="font-mono text-2xl font-bold text-emerald-700 dark:text-sky-300 mt-1 tabular-nums">
            {effectiveDpt > 0 ? `${participationPct}%` : '-'}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-sky-300/75 mt-0.5 tabular-nums">
            {dptList.length > 0
              ? `${formatNumberID(dptVotedCount)}/${formatNumberID(dptList.length)} warga DPT memilih`
              : effectiveDpt > 0
              ? `Dari ${formatNumberID(effectiveDpt)} kuota DPT`
              : 'DPT belum diisi'}
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs p-4 flex flex-col justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-sky-300/80">Status Akses Bilik</p>
            <div className="mt-1.5 flex items-center justify-between gap-2">
              <p
                className={`font-display text-lg font-bold flex items-center gap-1.5 ${
                  config.isOpen ? 'text-emerald-700 dark:text-sky-300' : 'text-red-700 dark:text-rose-300'
                }`}
              >
                {config.isOpen ? (
                  <>
                    <Unlock className="w-4 h-4 shrink-0" />
                    <span>Dibuka</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4 shrink-0" />
                    <span>Ditutup</span>
                  </>
                )}
              </p>
              {onUpdateConfig && (
                <button
                  type="button"
                  onClick={() => onUpdateConfig({ ...config, isOpen: !config.isOpen })}
                  aria-pressed={config.isOpen}
                  className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                    config.isOpen
                      ? 'bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-700/60 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/60'
                      : 'bg-emerald-600 dark:bg-blue-600 text-white hover:bg-emerald-700 dark:hover:bg-blue-500'
                  }`}
                >
                  {config.isOpen ? 'Tutup' : 'Buka'}
                </button>
              )}
            </div>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-sky-300/75">
            {config.lockDeviceAfterVote !== false
              ? 'Link Khusus · Kunci 1x Vote'
              : 'Mode Kiosk Posko'}
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-sky-300/80">Unggul Sementara</p>
          <p className="font-display text-sm sm:text-base font-bold text-[#0B3D70] dark:text-[#EFF6FF] mt-1.5 truncate">
            {leadingCandidate
              ? `No. ${leadingCandidate.nomorUrut} · ${leadingCandidate.nama}`
              : 'Belum ada suara'}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-sky-300/75 mt-0.5 tabular-nums">
            {leadingCandidate
              ? `${formatNumberID(leadingCandidate.count)} suara (${leadingCandidate.pct}%)`
              : 'Menunggu pemilih masuk'}
          </p>
        </div>
      </section>

      {/* Sub-tab Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-sky-100/70 dark:bg-[#0E2854] border border-transparent dark:border-[#224E94] rounded-xl">
          <button
            type="button"
            onClick={() => setAdminSubTab('rekap')}
            className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              adminSubTab === 'rekap'
                ? 'bg-white dark:bg-blue-600 text-[#0B3D70] dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-sky-200 hover:text-[#0B3D70] dark:hover:text-white'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span>Rekap 5 Calon</span>
          </button>
          <button
            type="button"
            onClick={() => setAdminSubTab('akses')}
            className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              adminSubTab === 'akses'
                ? 'bg-white dark:bg-blue-600 text-[#0B3D70] dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-sky-200 hover:text-[#0B3D70] dark:hover:text-white'
            }`}
          >
            <Settings2 className="w-4 h-4" />
            <span>Akses &amp; Link E-Voting</span>
          </button>
          <button
            type="button"
            onClick={() => setAdminSubTab('riwayat')}
            className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              adminSubTab === 'riwayat'
                ? 'bg-white dark:bg-blue-600 text-[#0B3D70] dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-sky-200 hover:text-[#0B3D70] dark:hover:text-white'
            }`}
          >
            <UserCheck className="w-4 h-4" />
            <span>Suara Masuk ({ballots.length})</span>
          </button>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={ballots.length === 0}
          className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-sky-200 dark:border-[#285DAD] bg-white dark:bg-[#13356E] text-xs font-semibold text-[#0B3D70] dark:text-sky-100 hover:bg-sky-50 dark:hover:bg-[#184185] disabled:opacity-45 whitespace-nowrap"
        >
          <Download className="w-4 h-4" />
          <span>Unduh CSV E-Voting</span>
        </button>
      </div>

      {adminSubTab === 'rekap' && (
        <div className="space-y-5">
          {/* 5 Candidate Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
            {candidateTallies.map((cand) => (
              <article
                key={cand.nomorUrut}
                className="rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#0B4A82] to-[#08695B] dark:from-[#0E3573] dark:to-sky-600 text-white font-display text-base font-extrabold flex items-center justify-center tabular-nums">
                      {cand.nomorUrut}
                    </span>
                    <span className="font-mono text-sm font-bold text-[#0B3D70] dark:text-[#EFF6FF] tabular-nums">
                      {cand.pct}%
                    </span>
                  </div>

                  <CandidatePortrait
                    candidate={cand}
                    className="w-full aspect-[3/4] rounded-xl overflow-hidden border border-sky-100 dark:border-[#224E94]"
                  />

                  <h2 className="font-display text-sm font-bold text-[#0B3D70] dark:text-[#EFF6FF] text-center leading-snug">
                    {cand.nama}
                  </h2>
                </div>

                <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-[#1B3E78]">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500 dark:text-sky-300/80">Perolehan</span>
                    <span className="font-mono font-bold text-[#0B3D70] dark:text-[#EFF6FF] tabular-nums">
                      {formatNumberID(cand.count)} suara
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-[#061530] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.min(100, cand.pct)}%`,
                        backgroundColor: cand.color,
                      }}
                    />
                  </div>
                </div>
              </article>
            ))}
          </div>

          {/* Chart & TPS Matrix */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <section className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs p-5">
              <h3 className="font-display text-base font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
                Grafik Perolehan 5 Calon
              </h3>
              <p className="text-xs text-slate-500 dark:text-sky-300/80 mt-0.5">
                Perbandingan jumlah suara E-Voting per nomor urut
              </p>

              <div className="h-64 mt-4">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  {isMobile ? (
                    <BarChart
                      layout="vertical"
                      data={candidateTallies.map((c) => ({
                        name: `No. ${c.nomorUrut}`,
                        fullName: c.nama,
                        suara: c.count,
                        displayLabel: `${formatNumberID(c.count)} (${c.pct}%)`,
                        color: c.color,
                      }))}
                      margin={{ top: 6, right: 84, left: 0, bottom: 6 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke={isDark ? '#1B3E78' : '#E2E8F0'}
                        horizontal={false}
                      />
                      <XAxis type="number" hide />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={54}
                        interval={0}
                        tick={{ fontSize: 12, fontWeight: 700, fill: isDark ? '#EFF6FF' : '#0B3D70' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        contentStyle={
                          isDark
                            ? {
                                backgroundColor: '#091C3D',
                                borderColor: '#224E94',
                                borderRadius: 12,
                                color: '#EFF6FF',
                                fontSize: 12,
                              }
                            : { borderRadius: 12, fontSize: 12 }
                        }
                        itemStyle={isDark ? { color: '#EFF6FF' } : undefined}
                        labelStyle={isDark ? { color: '#BAE6FD', fontWeight: 700 } : undefined}
                        formatter={(val) => [`${formatNumberID(Number(val ?? 0))} suara`, 'Perolehan']}
                        labelFormatter={(label, payload) => {
                          const row = payload?.[0]?.payload as { fullName?: string } | undefined;
                          return row?.fullName ? `${label} — ${row.fullName}` : String(label);
                        }}
                      />
                      <Bar dataKey="suara" radius={[0, 8, 8, 0]} barSize={22}>
                        {candidateTallies.map((c) => (
                          <Cell key={c.nomorUrut} fill={c.color} />
                        ))}
                        <LabelList
                          dataKey="displayLabel"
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
                  ) : (
                    <BarChart
                      data={candidateTallies.map((c) => ({
                        name: `No. ${c.nomorUrut}`,
                        fullName: c.nama,
                        suara: c.count,
                        pct: c.pct,
                        color: c.color,
                      }))}
                      margin={{ top: 22, right: 14, left: 0, bottom: 5 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke={isDark ? '#1B3E78' : '#E2E8F0'}
                        vertical={false}
                      />
                      <XAxis
                        dataKey="name"
                        tick={{ fontSize: 12, fill: isDark ? '#DBEAFE' : '#334155', fontWeight: 600 }}
                        axisLine={{ stroke: isDark ? '#224E94' : '#CBD5E1' }}
                        tickLine={false}
                      />
                      <YAxis
                        width={40}
                        allowDecimals={false}
                        tick={{ fontSize: 11, fill: isDark ? '#BAE6FD' : '#64748B' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        contentStyle={
                          isDark
                            ? {
                                backgroundColor: '#091C3D',
                                borderColor: '#224E94',
                                borderRadius: 12,
                                color: '#EFF6FF',
                                fontSize: 12,
                              }
                            : { borderRadius: 12, fontSize: 12 }
                        }
                        itemStyle={isDark ? { color: '#EFF6FF' } : undefined}
                        labelStyle={isDark ? { color: '#BAE6FD', fontWeight: 700 } : undefined}
                        formatter={(val) => [`${formatNumberID(Number(val ?? 0))} suara`, 'Perolehan']}
                        labelFormatter={(label, payload) => {
                          const row = payload?.[0]?.payload as { fullName?: string } | undefined;
                          return row?.fullName ? `${label} — ${row.fullName}` : String(label);
                        }}
                      />
                      <Bar dataKey="suara" radius={[8, 8, 0, 0]} maxBarSize={48}>
                        {candidateTallies.map((c) => (
                          <Cell key={c.nomorUrut} fill={c.color} />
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
                  )}
                </ResponsiveContainer>
              </div>
            </section>

            <section className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs p-4 sm:p-5 overflow-hidden">
              <h3 className="font-display text-base font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
                Sebaran Suara E-Voting per TPS
              </h3>
              <p className="text-xs text-slate-500 dark:text-sky-300/80 mt-0.5">
                Rekap suara masuk untuk Calon 01 sampai 05 pada {tpsConfigs.length} TPS
              </p>

              {/* Mobile Card Recap (< md) */}
              <div className="mt-4 space-y-2.5 md:hidden">
                {tpsMatrix.map((row) => {
                  const tpsPct =
                    row.dpt > 0 ? Math.round((row.total / row.dpt) * 1000) / 10 : null;
                  return (
                    <div
                      key={row.tps}
                      className="rounded-xl border border-sky-100 dark:border-[#224E94] bg-[#F5F9FC] dark:bg-[#0E2854] p-3 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-display text-sm font-bold text-[#0B3D70] dark:text-[#EFF6FF]">{row.tps}</p>
                          <p className="text-[11px] text-slate-600 dark:text-sky-200/85 truncate">
                            {row.dusuns.join(' & ')}
                          </p>
                        </div>
                        <div className="text-right font-mono tabular-nums shrink-0">
                          <p className="text-xs font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
                            {row.total} / {row.dpt > 0 ? row.dpt : '-'}
                          </p>
                          {tpsPct !== null && (
                            <p className="text-[11px] font-semibold text-emerald-700 dark:text-sky-300">
                              {tpsPct}% partisipasi
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-5 gap-1.5 text-center font-mono tabular-nums">
                        {candidates.map((c) => {
                          const count = row.countsByCandidate[c.nomorUrut] || 0;
                          return (
                            <div
                              key={c.nomorUrut}
                              className="rounded-lg bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] px-1 py-1.5"
                            >
                              <span className="block text-[10px] text-slate-500 dark:text-sky-300/80">
                                No.{c.nomorUrut}
                              </span>
                              <strong className="text-xs font-bold text-[#0B3D70] dark:text-[#EFF6FF]">{count}</strong>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table (>= md) */}
              <div className="hidden md:block mt-4 overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#F5F9FC] dark:bg-[#0E2854] border-b border-sky-100 dark:border-[#224E94] text-slate-600 dark:text-sky-200 font-semibold">
                      <th className="py-2.5 px-3">TPS &amp; Dusun</th>
                      {candidates.map((c) => (
                        <th key={c.nomorUrut} className="py-2.5 px-2 text-right font-mono">
                          No.{c.nomorUrut}
                        </th>
                      ))}
                      <th className="py-2.5 px-3 text-right">Suara / DPT</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#1B3E78] tabular-nums">
                    {tpsMatrix.map((row) => {
                      const tpsPct =
                        row.dpt > 0 ? Math.round((row.total / row.dpt) * 1000) / 10 : null;
                      return (
                        <tr key={row.tps} className="hover:bg-sky-50/40 dark:hover:bg-[#102E60]">
                          <td className="py-2.5 px-3">
                            <p className="font-semibold text-[#0B3D70] dark:text-[#EFF6FF]">{row.tps}</p>
                            <p className="text-[11px] text-slate-500 dark:text-sky-300/80 truncate max-w-[180px]">
                              {row.dusuns.join(' & ')}
                            </p>
                          </td>
                          {candidates.map((c) => (
                            <td
                              key={c.nomorUrut}
                              className="py-2.5 px-2 text-right font-mono text-slate-800 dark:text-sky-100"
                            >
                              {row.countsByCandidate[c.nomorUrut] || 0}
                            </td>
                          ))}
                          <td className="py-2.5 px-3 text-right">
                            <span className="font-mono font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
                              {row.total}
                            </span>
                            <span className="font-mono text-[11px] text-slate-500 dark:text-sky-300/80 ml-1">
                              / {row.dpt > 0 ? row.dpt : '-'}
                              {tpsPct !== null ? ` (${tpsPct}%)` : ''}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </div>
      )}

      {adminSubTab === 'akses' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Access Settings */}
          <section className="lg:col-span-6 rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs p-5 space-y-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
                Pengaturan Akses Bilik E-Voting
              </h2>
              <p className="text-xs text-slate-600 dark:text-sky-200/85 mt-0.5">
                Atur kapan pemilih dapat mengakses bilik suara dan metode verifikasinya.
              </p>
            </div>

            {onUpdateConfig && (
              <div className="space-y-3">
                <div
                  className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl border transition-colors ${
                    config.isOpen
                      ? 'border-emerald-200 dark:border-blue-600/60 bg-emerald-50/70 dark:bg-blue-950/60'
                      : 'border-rose-200 dark:border-rose-700/60 bg-rose-50/70 dark:bg-rose-950/45'
                  }`}
                >
                  <div>
                    <p className="text-sm font-semibold text-[#0B3D70] dark:text-[#EFF6FF] flex items-center gap-2">
                      {config.isOpen ? (
                        <Unlock className="w-4 h-4 text-emerald-700 dark:text-sky-300 shrink-0" />
                      ) : (
                        <Lock className="w-4 h-4 text-rose-700 dark:text-rose-300 shrink-0" />
                      )}
                      <span>
                        Status E-Voting:{' '}
                        <span className={config.isOpen ? 'text-emerald-700 dark:text-sky-300' : 'text-rose-700 dark:text-rose-300'}>
                          {config.isOpen ? 'Dibuka' : 'Ditutup'}
                        </span>
                      </span>
                    </p>
                    <p className="text-xs text-slate-600 dark:text-sky-300/80 mt-0.5">
                      {config.isOpen
                        ? 'Pemilih dapat membuka surat suara dan mengirim pilihan.'
                        : 'Pemilih tidak dapat mengirim suara baru selama E-Voting ditutup.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={config.isOpen}
                    onClick={() => onUpdateConfig({ ...config, isOpen: !config.isOpen })}
                    className={`min-h-[40px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      config.isOpen
                        ? 'bg-rose-600 hover:bg-rose-500 text-white shadow-xs'
                        : 'bg-emerald-600 dark:bg-blue-600 hover:bg-emerald-700 dark:hover:bg-blue-500 text-white shadow-xs'
                    }`}
                  >
                    {config.isOpen ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                    <span>{config.isOpen ? 'Tutup E-Voting' : 'Buka E-Voting'}</span>
                  </button>
                </div>

                <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-sky-100 dark:border-[#224E94] bg-[#F5F9FC] dark:bg-[#0E2854] cursor-pointer">
                  <div>
                    <p className="text-sm font-semibold text-[#0B3D70] dark:text-[#EFF6FF]">
                      Kunci Perangkat Setelah 1x Voting (Anti Voting Ganda)
                    </p>
                    <p className="text-xs text-slate-500 dark:text-sky-300/80">
                      Pemilih yang sudah memilih lewat link khusus langsung dikunci dan keluar setelah menyimpan pilihan.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.lockDeviceAfterVote !== false}
                    onChange={(e) =>
                      onUpdateConfig({ ...config, lockDeviceAfterVote: e.target.checked })
                    }
                    className="w-5 h-5 rounded border-slate-300 dark:border-[#285DAD] text-emerald-600 accent-emerald-600 dark:accent-blue-500"
                  />
                </label>

                <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-sky-100 dark:border-[#224E94] bg-[#F5F9FC] dark:bg-[#0E2854] cursor-pointer">
                  <div>
                    <p className="text-sm font-semibold text-[#0B3D70] dark:text-[#EFF6FF]">
                      Tampilkan Tombol E-Voting di Halaman Login Tim
                    </p>
                    <p className="text-xs text-slate-500 dark:text-sky-300/80">
                      Biarkan nonaktif agar link utama khusus untuk Tim &amp; Saksi, sedangkan pemilih memakai link khusus E-Voting.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.allowPublicAccess}
                    onChange={(e) =>
                      onUpdateConfig({ ...config, allowPublicAccess: e.target.checked })
                    }
                    className="w-5 h-5 rounded border-slate-300 dark:border-[#285DAD] text-emerald-600 accent-emerald-600 dark:accent-blue-500"
                  />
                </label>

                <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-sky-100 dark:border-[#224E94] bg-[#F5F9FC] dark:bg-[#0E2854] cursor-pointer">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-[#0B3D70] dark:text-[#EFF6FF]">
                        Wajib Cocokkan Nama dengan DPT 2027
                      </p>
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                          dptList.length > 0
                            ? 'bg-emerald-50 dark:bg-blue-950/75 text-emerald-700 dark:text-sky-300 border border-emerald-200 dark:border-blue-700/60'
                            : 'bg-slate-100 dark:bg-[#091C3D] text-slate-600 dark:text-sky-300/75 border border-slate-200 dark:border-[#1B3E78]'
                        }`}
                      >
                        {dptList.length > 0
                          ? `${formatNumberID(dptList.length)} Warga DPT`
                          : 'DPT Kosong'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-sky-300/80 mt-0.5">
                      {dptList.length > 0
                        ? `Pemilih harus mengisi nama dan 4 digit akhir NIK sesuai ${formatNumberID(dptList.length)} data DPT 2027.`
                        : 'Isi/impor data di menu DPT 2027 terlebih dahulu sebelum mengaktifkan pembatasan ini.'}
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.requireDptMatch}
                    onChange={(e) =>
                      onUpdateConfig({ ...config, requireDptMatch: e.target.checked })
                    }
                    className="w-5 h-5 rounded border-slate-300 dark:border-[#285DAD] text-emerald-600 accent-emerald-600 dark:accent-blue-500"
                  />
                </label>

                {config.requireDptMatch && dptList.length === 0 && (
                  <div className="rounded-xl border border-amber-200 dark:border-amber-600/50 bg-amber-50 dark:bg-[#1B2336] px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <span>
                      Perhatian: Mode wajib cocok DPT sedang aktif sementara data DPT 2027 masih kosong. Pemilih publik tidak dapat masuk bilik suara sampai DPT diinput di tab DPT 2027.
                    </span>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="ev-admin-pin"
                    className="block text-xs font-semibold text-slate-700 dark:text-sky-100 mb-1"
                  >
                    Kode Akses Bilik Opsional (Kosongkan jika bebas tanpa kode)
                  </label>
                  <input
                    id="ev-admin-pin"
                    type="text"
                    value={config.accessPin}
                    onChange={(e) => onUpdateConfig({ ...config, accessPin: e.target.value })}
                    placeholder="Contoh: 2027 (atau biarkan kosong)"
                    className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-[#224E94] dark:bg-[#0E2854] px-3 text-sm font-mono text-slate-900 dark:text-[#EFF6FF] dark:placeholder:text-sky-400/60"
                  />
                </div>

                {deviceLock && (
                  <div className="rounded-xl border border-sky-200 dark:border-[#224E94] bg-sky-50/70 dark:bg-[#102E60] p-3 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-[#0B3D70] dark:text-sky-100">
                      Perangkat browser ini memiliki kunci uji coba ({deviceLock.receiptId}).
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        clearDeviceVoteLock();
                        setDeviceLock(null);
                      }}
                      className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white dark:bg-[#13356E] border border-sky-200 dark:border-[#285DAD] text-xs font-semibold text-[#0B3D70] dark:text-sky-100 hover:bg-sky-50 dark:hover:bg-[#184185]"
                    >
                      Buka Kunci Perangkat Ini
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Share Link & QR */}
          <section className="lg:col-span-6 rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs p-5 space-y-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
                Link Khusus &amp; QR Akses E-Voting
              </h2>
              <p className="text-xs text-slate-600 dark:text-sky-200/85 mt-0.5">
                Link khusus <span className="font-mono font-semibold text-[#0B3D70] dark:text-sky-300">/{EVOTE_LINK_SLUG}</span> terpisah dari link utama tim. Warga hanya bisa input data diri, pilih 1 calon, lalu simpan &amp; keluar.
              </p>
            </div>

            <div>
              <label
                htmlFor="ev-base-url"
                className="block text-[11px] font-semibold text-slate-600 dark:text-sky-200 mb-1"
              >
                Domain / Alamat Hosting E-Voting
              </label>
              <input
                id="ev-base-url"
                type="url"
                value={shareBaseUrl}
                onChange={(e) => setShareBaseUrl(e.target.value)}
                className="w-full min-h-[40px] rounded-xl border border-slate-300 dark:border-[#224E94] dark:bg-[#0E2854] px-3 text-xs font-mono text-slate-800 dark:text-[#EFF6FF]"
              />
            </div>

            <div className="rounded-xl bg-[#F5F9FC] dark:bg-[#0E2854] border border-sky-100 dark:border-[#224E94] p-3 space-y-1">
              <p className="text-[11px] font-semibold text-emerald-700 dark:text-sky-300">
                Link Khusus Pemilih E-Voting (Terpisah dari Link Utama):
              </p>
              <p className="font-mono text-xs text-[#0B3D70] dark:text-[#EFF6FF] break-all select-all">
                {eVoteLink}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={handleCopyEVoteLink}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-sky-200 dark:border-[#285DAD] bg-white dark:bg-[#13356E] text-xs font-semibold text-[#0B3D70] dark:text-sky-100 hover:bg-sky-50 dark:hover:bg-[#184185]"
              >
                {copiedLink ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-700 dark:text-sky-300" />
                    <span className="text-emerald-800 dark:text-sky-200">Tersalin!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>Salin Link</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setQrModalOpen(true)}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-sky-200 dark:border-[#285DAD] bg-sky-50/60 dark:bg-[#102E60] text-xs font-semibold text-[#0B3D70] dark:text-sky-100 hover:bg-sky-100/70 dark:hover:bg-[#184185]"
              >
                <QrCode className="w-4 h-4" />
                <span>QR E-Voting</span>
              </button>

              <a
                href={eVoteWaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 dark:bg-blue-600 text-white text-xs font-semibold hover:bg-emerald-700 dark:hover:bg-blue-500"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Kirim WA</span>
              </a>
            </div>
          </section>
        </div>
      )}

      {adminSubTab === 'riwayat' && (
        <section className="rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 flex-1">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-slate-400 dark:text-sky-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  placeholder="Cari nama pemilih, no. DPT, dusun, atau NIK..."
                  className="w-full min-h-[40px] rounded-xl border border-slate-300 dark:border-[#224E94] dark:bg-[#0E2854] dark:text-[#EFF6FF] dark:placeholder:text-sky-400/60 pl-9 pr-3 text-xs sm:text-sm"
                />
              </div>
              <select
                value={historyFilterTps}
                onChange={(e) => setHistoryFilterTps(e.target.value)}
                className="min-h-[40px] rounded-xl border border-slate-300 dark:border-[#224E94] bg-white dark:bg-[#0E2854] dark:text-[#EFF6FF] px-3 text-xs sm:text-sm font-medium"
              >
                <option value="Semua">Semua TPS</option>
                {tpsConfigs.map((t) => (
                  <option key={t.id} value={t.nomor}>
                    {t.nomor}
                  </option>
                ))}
              </select>
              <select
                value={historyFilterDpt}
                onChange={(e) =>
                  setHistoryFilterDpt(e.target.value as 'Semua' | 'dpt' | 'non_dpt')
                }
                aria-label="Filter Verifikasi DPT"
                className="min-h-[40px] rounded-xl border border-slate-300 dark:border-[#224E94] bg-white dark:bg-[#0E2854] dark:text-[#EFF6FF] px-3 text-xs sm:text-sm font-medium"
              >
                <option value="Semua">Semua ({ballots.length})</option>
                <option value="dpt">Terverifikasi DPT ({dptVerifiedBallotsCount})</option>
                <option value="non_dpt">
                  Input Manual ({Math.max(0, ballots.length - dptVerifiedBallotsCount)})
                </option>
              </select>
            </div>

            {onResetBallots && ballots.length > 0 && (
              <div>
                {confirmResetOpen ? (
                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onResetBallots();
                        setConfirmResetOpen(false);
                      }}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Ya, Kosongkan
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmResetOpen(false)}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-300 dark:border-[#285DAD] dark:bg-[#13356E] text-xs font-semibold text-slate-700 dark:text-sky-100"
                    >
                      Batal
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmResetOpen(true)}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl border border-red-200 dark:border-rose-700/60 bg-red-50 dark:bg-rose-950/70 text-xs font-semibold text-red-700 dark:text-rose-200 hover:bg-red-100 dark:hover:bg-rose-900/70 inline-flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset Suara E-Voting
                  </button>
                )}
              </div>
            )}
          </div>

          {filteredBallots.length === 0 ? (
            <div className="rounded-xl border border-dashed border-sky-200 dark:border-[#224E94] dark:bg-[#061530] p-8 text-center space-y-2">
              <p className="font-display text-base font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
                Belum Ada Suara E-Voting Masuk
              </p>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-sky-300/80">
                Bagikan link E-Voting atau buka Bilik E-Voting untuk mulai menerima suara pemilih.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="bg-[#F5F9FC] dark:bg-[#0E2854] border-b border-sky-100 dark:border-[#224E94] text-xs font-semibold text-slate-600 dark:text-sky-200">
                    <th className="py-3 px-3">Pemilih</th>
                    <th className="py-3 px-3">Dusun &amp; TPS</th>
                    <th className="py-3 px-3">Pilihan Calon</th>
                    <th className="py-3 px-3 text-right">Waktu</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1B3E78]">
                  {filteredBallots.map((b) => {
                    const cand = candidates.find((c) => c.nomorUrut === b.candidateNomor);
                    const matchedDpt = findDptForBallot(b, dptList);
                    const noUrut = b.noUrutDpt || matchedDpt?.noUrutDpt;
                    const isDptVerified = Boolean(b.dptId || matchedDpt);
                    return (
                      <tr key={b.id} className="hover:bg-sky-50/40 dark:hover:bg-[#102E60]">
                        <td className="py-3 px-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="font-semibold text-slate-900 dark:text-[#EFF6FF]">{b.voterName}</p>
                            {isDptVerified ? (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-blue-950/75 border border-emerald-200 dark:border-blue-700/60 text-[10px] font-semibold text-emerald-700 dark:text-sky-300 font-mono">
                                DPT {noUrut ? `#${noUrut}` : 'Cocok'}
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#0E2854] border border-slate-200 dark:border-[#224E94] text-[10px] font-medium text-slate-600 dark:text-sky-200">
                                Manual
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] font-mono text-slate-500 dark:text-sky-300/75 mt-0.5">
                            {b.nikSuffix ? `NIK ****${b.nikSuffix}` : 'Tanpa NIK'}
                          </p>
                        </td>
                        <td className="py-3 px-3">
                          <p className="font-semibold text-[#0B3D70] dark:text-[#EFF6FF]">{b.tps}</p>
                          <p className="text-[11px] text-slate-500 dark:text-sky-300/80">Dusun {b.dusun}</p>
                        </td>
                        <td className="py-3 px-3">
                          <span className="font-semibold text-slate-900 dark:text-sky-100">
                            No. {b.candidateNomor} — {cand?.nama || '-'}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right text-xs text-slate-500 dark:text-sky-300/80 whitespace-nowrap">
                          {formatRelativeTimeID(b.votedAt)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Official Poster Modal */}
      {posterModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 dark:bg-black/80 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Poster Resmi Calon Kepala Desa Wakan 2027"
        >
          <div className="w-full max-w-4xl rounded-2xl bg-white dark:bg-[#091C3D] border border-transparent dark:border-[#224E94] overflow-hidden shadow-2xl">
            <div className="px-4 py-3 bg-gradient-to-r from-[#093461] to-[#08695B] dark:from-[#05142E] dark:to-[#0E3573] text-white flex items-center justify-between border-b border-transparent dark:border-[#224E94]">
              <h2 className="font-display text-sm sm:text-base font-bold">
                Poster Resmi 5 Calon Kepala Desa Wakan 2027
              </h2>
              <button
                type="button"
                onClick={() => setPosterModalOpen(false)}
                aria-label="Tutup poster"
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg hover:bg-white/15"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-3 bg-[#F5F9FC] dark:bg-[#061530]">
              <img
                src={E_VOTE_POSTER_URL}
                alt="Poster Resmi 5 Calon Kepala Desa Wakan 2027"
                referrerPolicy="no-referrer"
                className="w-full h-auto rounded-xl object-contain max-h-[78vh]"
              />
            </div>
          </div>
        </div>
      )}

      {/* QR Code Modal for E-Voting */}
      {qrModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-xs sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="QR Code Akses E-Voting"
        >
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#224E94] shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-gradient-to-r from-[#093461] to-[#08695B] dark:from-[#05142E] dark:to-[#0E3573] text-white flex items-center justify-between border-b border-transparent dark:border-[#224E94]">
              <div className="flex items-center gap-2">
                <QrCode className="w-5 h-5 text-emerald-300 dark:text-sky-300" />
                <h2 className="font-display text-base font-bold">
                  QR Code Bilik E-Voting
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setQrModalOpen(false)}
                aria-label="Tutup QR E-Voting"
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg hover:bg-white/15"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="flex justify-center">
                <div className="p-3 rounded-2xl border-2 border-sky-100 dark:border-[#285DAD] bg-white">
                  {qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt="QR Code E-Voting Wakan 2027"
                      className="w-52 h-52 object-contain"
                    />
                  ) : (
                    <div className="w-52 h-52 flex items-center justify-center text-xs text-slate-400">
                      Menyiapkan QR Code...
                    </div>
                  )}
                </div>
              </div>
              <div className="rounded-xl bg-[#F5F9FC] dark:bg-[#0E2854] border border-sky-100 dark:border-[#224E94] p-2.5">
                <p className="font-mono text-[11px] text-[#0B3D70] dark:text-[#EFF6FF] break-all select-all">
                  {eVoteLink}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleCopyEVoteLink}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-sky-200 dark:border-[#285DAD] bg-white dark:bg-[#13356E] text-xs sm:text-sm font-semibold text-[#0B3D70] dark:text-sky-100 hover:bg-sky-50 dark:hover:bg-[#184185]"
                >
                  <Copy className="w-4 h-4" />
                  <span>{copiedLink ? 'Tersalin!' : 'Salin Link'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadQrCard}
                  disabled={!qrDataUrl}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0B4A82] to-[#059669] dark:from-blue-600 dark:to-sky-700 text-white text-xs sm:text-sm font-semibold hover:from-[#093461] hover:to-[#047857] dark:hover:opacity-95 disabled:opacity-50"
                >
                  <Download className="w-4 h-4" />
                  <span>Unduh QR</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
