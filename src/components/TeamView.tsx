import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Edit3,
  Eye,
  EyeOff,
  KeyRound,
  Layers,
  Link2,
  Lock,
  Mail,
  MessageCircle,
  Plus,
  QrCode,
  Search,
  Share2,
  Shield,
  Smartphone,
  Trash2,
  Unlock,
  UserCheck,
  Users,
  Vote,
  X,
  Zap,
} from 'lucide-react';
import { DUSUN_LIST, TPS_CONFIGS } from '../data/mockWakanData';
import {
  DusunName,
  TeamAccount,
  TeamLayer,
  TeamMember,
  TpsConfig,
  UserRole,
} from '../types/campaign';
import {
  buildApkInstallLink,
  buildApkInstallWhatsAppUrl,
  buildTeamInviteLink,
  buildTeamInviteWhatsAppUrl,
  buildWhatsAppLink,
  formatNumberID,
  getDefaultShareBaseUrl,
  getShortTeamCode,
} from '../utils/notifications';
import { getRoleDisplayLabel, isFullAccessRole } from '../utils/permissions';
import { ApkQrModal } from './ApkInstallModal';
import { QrCodeModal } from './QrCodeModal';

interface TeamViewProps {
  currentRole: UserRole;
  loggedAccount: TeamAccount;
  team: TeamMember[];
  accounts: TeamAccount[];
  tpsConfigs?: TpsConfig[];
  dusunList?: DusunName[];
  onAddMember: (member: Omit<TeamMember, 'id'>) => void;
  onAddAccount: (account: Omit<TeamAccount, 'id' | 'lastLoginAt'>) => void;
  onUpdateAccountTps: (accountId: string, assignedTps: string | 'SEMUA') => void;
  onUpdateAccountDetails?: (
    accountId: string,
    updates: { namaTim: string; namaKetua: string; pin: string; googleEmail: string }
  ) => void;
  onToggleAccountActive: (accountId: string) => void;
  onDeleteAccount?: (accountId: string) => void;
  onOpenWilayahEditor?: () => void;
  quickCountFieldOpen?: boolean;
  onToggleQuickCountFieldOpen?: (nextOpen: boolean) => void;
  eVoteOpen?: boolean;
  onToggleEVoteOpen?: (nextOpen: boolean) => void;
}

const LAYERS: TeamLayer[] = [
  'Tim Inti',
  'Koordinator Dusun',
  'Koordinator RT',
  'Penggalang Tokoh',
  'Saksi TPS',
];

export function generateTeamUniqueLink(
  account: Pick<TeamAccount, 'username' | 'namaTim' | 'assignedTps'> &
    Partial<Pick<TeamAccount, 'pin' | 'peran'>>,
  baseUrl = getDefaultShareBaseUrl(),
  autoLogin = false
): string {
  return buildTeamInviteLink(baseUrl, account.username, {
    pin: account.pin,
    autoLogin,
    peran: account.peran,
  });
}

export const TeamView: React.FC<TeamViewProps> = ({
  currentRole,
  loggedAccount,
  team,
  accounts,
  tpsConfigs = TPS_CONFIGS,
  dusunList = DUSUN_LIST,
  onAddMember,
  onAddAccount,
  onUpdateAccountTps,
  onUpdateAccountDetails,
  onToggleAccountActive,
  onDeleteAccount,
  onOpenWilayahEditor,
  quickCountFieldOpen = false,
  onToggleQuickCountFieldOpen,
  eVoteOpen = true,
  onToggleEVoteOpen,
}) => {
  const isAdmin = loggedAccount.assignedTps === 'SEMUA' && isFullAccessRole(currentRole);
  const [subTab, setSubTab] = useState<'direktori' | 'link' | 'akun'>(
    isAdmin ? 'akun' : 'direktori'
  );

  const [selectedLayer, setSelectedLayer] = useState<TeamLayer | 'Semua'>('Semua');
  const [selectedDusun, setSelectedDusun] = useState<string>('Semua');
  const [search, setSearch] = useState('');

  // Add Member modal
  const [isAddMemberOpen, setIsAddMemberOpen] = useState(false);
  const [nama, setNama] = useState('');
  const [peran, setPeran] = useState<TeamLayer>('Koordinator RT');
  const [jabatanDetail, setJabatanDetail] = useState('');
  const [dusun, setDusun] = useState<DusunName | 'Semua Dusun'>(dusunList[0] || 'Tuping');
  const [whatsapp, setWhatsapp] = useState('6285');
  const [targetCapaian, setTargetCapaian] = useState('150');

  // Add Team Login Account modal
  const [isAddAccOpen, setIsAddAccOpen] = useState(false);
  const [accNamaTim, setAccNamaTim] = useState('');
  const [accNamaKetua, setAccNamaKetua] = useState('');
  const [accUsername, setAccUsername] = useState('');
  const [accPin, setAccPin] = useState('1234');
  const [accPeran, setAccPeran] = useState<UserRole>('kordus');
  const [accTps, setAccTps] = useState<string>(tpsConfigs[0]?.nomor || 'TPS 01');
  const [accGoogleEmail, setAccGoogleEmail] = useState('');
  const [accError, setAccError] = useState<string | null>(null);

  // Edit Existing Account modal (Email Google, PIN & Profil)
  const [editingAccount, setEditingAccount] = useState<TeamAccount | null>(null);
  const [editNamaTim, setEditNamaTim] = useState('');
  const [editNamaKetua, setEditNamaKetua] = useState('');
  const [editPin, setEditPin] = useState('');
  const [editShowPin, setEditShowPin] = useState(false);
  const [editGoogleEmail, setEditGoogleEmail] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  const openEditAccount = (acc: TeamAccount) => {
    setEditingAccount(acc);
    setEditNamaTim(acc.namaTim);
    setEditNamaKetua(acc.namaKetua);
    setEditPin(acc.pin);
    setEditShowPin(false);
    setEditGoogleEmail(acc.googleEmail || '');
    setEditError(null);
  };

  const handleEditAccountSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAccount || !onUpdateAccountDetails) return;
    const cleanNamaTim = editNamaTim.trim();
    const cleanNamaKetua = editNamaKetua.trim();
    const cleanPin = editPin.trim();
    const cleanEmail = editGoogleEmail.trim().toLowerCase();

    if (!cleanNamaTim || !cleanNamaKetua) {
      setEditError('Nama tim dan nama ketua/operator wajib diisi.');
      return;
    }
    if (cleanPin.length < 4 || cleanPin.length > 32) {
      setEditError('PIN akses harus terdiri dari 4 hingga 32 karakter.');
      return;
    }
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setEditError('Format email Google tidak valid. Contoh: petugas@gmail.com');
      return;
    }
    if (
      cleanEmail &&
      accounts.some(
        (a) =>
          a.id !== editingAccount.id &&
          (a.googleEmail || '').trim().toLowerCase() === cleanEmail
      )
    ) {
      setEditError('Email Google tersebut sudah dipakai oleh akun tim lain.');
      return;
    }

    onUpdateAccountDetails(editingAccount.id, {
      namaTim: cleanNamaTim,
      namaKetua: cleanNamaKetua,
      pin: cleanPin,
      googleEmail: cleanEmail,
    });
    setEditingAccount(null);
    setEditError(null);
  };

  // Shareable link state
  const [shareBaseUrl, setShareBaseUrl] = useState<string>(() => getDefaultShareBaseUrl());
  const [includePinInWa, setIncludePinInWa] = useState(true);
  const [autoLoginLink, setAutoLoginLink] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [qrAccount, setQrAccount] = useState<TeamAccount | null>(null);
  const [showApkQr, setShowApkQr] = useState(false);

  const canManageTeam = isAdmin || currentRole === 'kordus';

  const copyToClipboard = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 2200);
  };

  const handleCopyAllTpsLinks = () => {
    const lines = [
      '*LINK SINGKAT TIM TPS — PilkadesGaspollWakan2027*',
      'Calon Kades No. 03: MUHRIM, S.Pdi',
      autoLoginLink
        ? '_Mode 1-Klik Aktif: sentuh link langsung masuk tanpa ketik PIN_'
        : '_Masukkan PIN tim masing-masing setelah membuka link_',
      '',
      ...accounts
        .filter((a) => a.aktif && a.assignedTps !== 'SEMUA')
        .map((acc) => {
          const cfg = tpsConfigs.find((t) => t.nomor === acc.assignedTps);
          const dusunStr = cfg ? ` (${cfg.dusuns.join(' & ')})` : '';
          const link = generateTeamUniqueLink(acc, shareBaseUrl, autoLoginLink);
          return `• *${acc.assignedTps}${dusunStr}* — ${acc.namaTim}${
            !autoLoginLink && includePinInWa ? ` | PIN: ${acc.pin}` : ''
          }\n  ${link}`;
        }),
    ];
    copyToClipboard(lines.join('\n'), 'all-links');
  };

  const shareableAccounts = useMemo(() => {
    if (loggedAccount.assignedTps === 'SEMUA') {
      return accounts.filter((a) => a.aktif);
    }
    return accounts.filter(
      (a) => a.aktif && a.assignedTps === loggedAccount.assignedTps
    );
  }, [accounts, loggedAccount.assignedTps]);

  const filteredTeam = useMemo(() => {
    const q = search.toLowerCase().trim();
    return team.filter((m) => {
      if (
        loggedAccount.assignedTps !== 'SEMUA' &&
        m.tps &&
        m.tps !== loggedAccount.assignedTps
      ) {
        return false;
      }
      if (selectedLayer !== 'Semua' && m.peran !== selectedLayer) return false;
      if (
        selectedDusun !== 'Semua' &&
        m.dusun !== selectedDusun &&
        m.dusun !== 'Semua Dusun'
      ) {
        return false;
      }
      if (q) {
        const hay = `${m.nama} ${m.jabatanDetail} ${m.dusun}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [team, selectedLayer, selectedDusun, search, loggedAccount.assignedTps]);

  const handleSubmitMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nama.trim()) return;
    onAddMember({
      nama: nama.trim(),
      peran,
      jabatanDetail: jabatanDetail.trim() || `${peran} · ${dusun}`,
      dusun,
      tps: loggedAccount.assignedTps !== 'SEMUA' ? loggedAccount.assignedTps : undefined,
      whatsapp: whatsapp.trim(),
      targetCapaian: Math.max(1, Number(targetCapaian) || 100),
      capaianSaatIni: 0,
      aktif: true,
    });
    setNama('');
    setJabatanDetail('');
    setIsAddMemberOpen(false);
  };

  const handleSubmitAccount = (e: React.FormEvent) => {
    e.preventDefault();
    const normUser = accUsername.trim().toLowerCase();
    if (!accNamaTim.trim() || !normUser || !accPin.trim()) return;

    if (accounts.some((a) => a.username.toLowerCase() === normUser)) {
      setAccError(`Username "${normUser}" sudah digunakan tim lain.`);
      return;
    }

    const finalAssignedTps = isFullAccessRole(accPeran)
      ? 'SEMUA'
      : accPeran === 'kordus'
      ? accTps
      : accTps === 'SEMUA'
      ? tpsConfigs[0]?.nomor || 'TPS 01'
      : accTps;

    onAddAccount({
      namaTim: accNamaTim.trim(),
      namaKetua: accNamaKetua.trim() || accNamaTim.trim(),
      username: normUser,
      pin: accPin.trim(),
      peran: accPeran,
      assignedTps: finalAssignedTps,
      ...(accGoogleEmail.trim() ? { googleEmail: accGoogleEmail.trim().toLowerCase() } : {}),
      aktif: true,
    });
    setAccNamaTim('');
    setAccNamaKetua('');
    setAccUsername('');
    setAccPin('1234');
    setAccGoogleEmail('');
    setAccError(null);
    setIsAddAccOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Header & Sub-tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
            Struktur Tim &amp; Akun Login TPS
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-sky-200/80 mt-0.5">
            Koordinasi personel {dusunList.length} dusun serta pengelolaan hak login tim per TPS oleh Admin
          </p>
        </div>

        <div className="inline-flex flex-wrap p-1 rounded-xl bg-[#F5F9FC] dark:bg-[#0E2854] border border-sky-200 dark:border-[#224E94] self-start sm:self-auto gap-1">
          <button
            type="button"
            onClick={() => setSubTab('direktori')}
            className={`min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
              subTab === 'direktori'
                ? 'bg-[#0B3D70] dark:bg-blue-600 text-white shadow-xs'
                : 'text-slate-700 dark:text-sky-200 hover:text-[#0B3D70] dark:hover:text-[#EFF6FF]'
            }`}
          >
            <Users className="w-4 h-4" />
            Direktori Tim ({filteredTeam.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('link')}
            className={`min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
              subTab === 'link'
                ? 'bg-[#0B3D70] dark:bg-blue-600 text-white shadow-xs'
                : 'text-slate-700 dark:text-sky-200 hover:text-[#0B3D70] dark:hover:text-[#EFF6FF]'
            }`}
          >
            <Link2 className="w-4 h-4" />
            Link Login Tim ({shareableAccounts.length})
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setSubTab('akun')}
              className={`min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                subTab === 'akun'
                  ? 'bg-[#0B3D70] dark:bg-blue-600 text-white shadow-xs'
                  : 'text-slate-700 dark:text-sky-200 hover:text-[#0B3D70] dark:hover:text-[#EFF6FF]'
              }`}
            >
              <KeyRound className="w-4 h-4" />
              Akun &amp; Penetapan TPS ({accounts.length})
            </button>
          )}
        </div>
      </div>

      {subTab === 'link' ? (
        /* Tab Khusus Link Singkat & QR Code untuk Koordinator Lapangan & Relawan */
        <div className="space-y-4">
          <section className="rounded-2xl bg-gradient-to-r from-[#093461] via-[#0B4A82] to-[#08695B] dark:from-[#05142E] dark:via-[#09224D] dark:to-[#0E3573] border border-transparent dark:border-[#224E94] text-white p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-md">
            <div>
              <p className="text-xs font-semibold text-emerald-300 dark:text-sky-300">
                Link Aplikasi Resmi: /PilkadesGaspollWakan2027 (?t=kode)
              </p>
              <h2 className="font-display text-lg font-bold mt-0.5">
                Link PilkadesGaspollWakan2027 &amp; QR Code per Akun Tim
              </h2>
              <p className="text-xs text-sky-100 dark:text-sky-100/85 mt-1">
                Format tautan dipersingkat agar rapi di WhatsApp, bisa masuk langsung 1-klik tanpa ketik PIN, atau cukup scan QR Code dari kamera HP relawan.
              </p>
            </div>
            {loggedAccount.assignedTps === 'SEMUA' && (
              <button
                type="button"
                onClick={handleCopyAllTpsLinks}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 dark:bg-blue-500 text-white text-xs sm:text-sm font-bold hover:bg-emerald-400 dark:hover:bg-blue-400 transition-colors whitespace-nowrap shrink-0 shadow-xs"
              >
                {copiedKey === 'all-links' ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Semua {tpsConfigs.length} Link Tersalin!</span>
                  </>
                ) : (
                  <>
                    <Share2 className="w-4 h-4" />
                    <span>Salin Semua Link {tpsConfigs.length} TPS</span>
                  </>
                )}
              </button>
            )}
          </section>

          <section className="rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs p-4 grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
            <div className="lg:col-span-6">
              <label htmlFor="coord-share-base-url" className="block text-[11px] font-semibold text-slate-600 dark:text-sky-200/80 mb-1">
                Link Aplikasi (PilkadesGaspollWakan2027)
              </label>
              <input
                id="coord-share-base-url"
                type="url"
                value={shareBaseUrl}
                onChange={(e) => setShareBaseUrl(e.target.value)}
                className="w-full min-h-[40px] rounded-xl border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#0E2854] px-3 text-xs font-mono text-slate-800 dark:text-[#EFF6FF] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A82] dark:focus-visible:ring-sky-400"
              />
            </div>
            <div className="lg:col-span-6 flex flex-wrap items-center gap-4 lg:pt-5">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-900 dark:text-sky-100 bg-emerald-50 dark:bg-blue-950/70 border border-emerald-200 dark:border-blue-700/60 px-3 py-2 rounded-xl cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={autoLoginLink}
                  onChange={(e) => setAutoLoginLink(e.target.checked)}
                  className="w-4 h-4 rounded border-emerald-400 text-emerald-600"
                />
                <Zap className="w-3.5 h-3.5 text-emerald-600 dark:text-sky-400" />
                <span>Masuk Langsung 1-Klik (Tanpa Ketik PIN)</span>
              </label>

              {!autoLoginLink && (
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-sky-100 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={includePinInWa}
                    onChange={(e) => setIncludePinInWa(e.target.checked)}
                    className="w-4 h-4 rounded border-sky-300 dark:border-blue-600 text-[#0B3D70] dark:text-sky-500"
                  />
                  <span>Sertakan PIN di WA</span>
                </label>
              )}
            </div>
          </section>

          {/* Link Khusus Install APK / Aplikasi HP */}
          {(() => {
            const apkInstallLink = buildApkInstallLink(shareBaseUrl);
            const apkWaUrl = buildApkInstallWhatsAppUrl(apkInstallLink);
            return (
              <section className="rounded-2xl bg-gradient-to-r from-emerald-50 via-white to-sky-50 dark:from-[#0B2248] dark:via-[#091C3D] dark:to-[#102D5E] border border-emerald-200 dark:border-[#224E94] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xs">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <Smartphone className="w-4 h-4 text-emerald-600 dark:text-sky-400 shrink-0" />
                    <h3 className="font-display text-sm sm:text-base font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
                      Link Install Aplikasi di HP (APK / WebAPK Android &amp; iPhone)
                    </h3>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-sky-200/80">
                    Bagikan tautan ini agar relawan dan saksi TPS bisa memasang aplikasi langsung di layar utama HP tanpa perlu mencari di Play Store.
                  </p>
                  <p className="font-mono text-xs font-semibold text-[#0B4A82] dark:text-sky-300 break-all pt-1">
                    {apkInstallLink}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => copyToClipboard(apkInstallLink, 'apk-install-link')}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0B3D70] dark:bg-[#13356E] border border-transparent dark:border-[#285DAD] text-white text-xs font-bold hover:bg-[#093461] dark:hover:bg-[#184185] transition-colors"
                  >
                    {copiedKey === 'apk-install-link' ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Link APK Tersalin!</span>
                      </>
                    ) : (
                      <>
                        <Download className="w-3.5 h-3.5" />
                        <span>Salin Link APK</span>
                      </>
                    )}
                  </button>

                  <a
                    href={apkWaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 dark:bg-blue-600 text-white text-xs font-bold hover:bg-emerald-700 dark:hover:bg-blue-500 transition-colors"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>Kirim via WA</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => setShowApkQr(true)}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#0E2854] text-[#0B3D70] dark:text-sky-100 text-xs font-bold hover:bg-sky-50 dark:hover:bg-[#13356E] transition-colors"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>QR APK</span>
                  </button>
                </div>
              </section>
            );
          })()}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {shareableAccounts.map((acc) => {
              const tpsMeta = tpsConfigs.find((t) => t.nomor === acc.assignedTps);
              const shortCode = getShortTeamCode(acc.username);
              const uniqueLink = generateTeamUniqueLink(acc, shareBaseUrl, autoLoginLink);
              const waInviteUrl = buildTeamInviteWhatsAppUrl({
                baseUrl: shareBaseUrl,
                namaTim: acc.namaTim,
                namaKetua: acc.namaKetua,
                username: acc.username,
                pin: acc.pin,
                peran: acc.peran,
                assignedTps: acc.assignedTps,
                dusuns: tpsMeta?.dusuns,
                includePin: includePinInWa,
                autoLogin: autoLoginLink,
              });

              return (
                <article
                  key={acc.id}
                  className="rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-semibold text-emerald-600 dark:text-sky-400 uppercase tracking-wide">
                          {acc.assignedTps === 'SEMUA'
                            ? 'Posko Induk Pusat'
                            : `${acc.assignedTps} · ${tpsMeta?.dusuns.join(' & ') || ''}`}
                        </p>
                        <h3 className="font-display text-base font-bold text-[#0B3D70] dark:text-[#EFF6FF] mt-0.5">
                          {acc.namaTim}
                        </h3>
                        <p className="text-xs text-slate-600 dark:text-sky-200/80">
                          Koordinator: <strong className="dark:text-sky-100">{acc.namaKetua}</strong> · Kode:{' '}
                          <code className="font-mono bg-[#F5F9FC] dark:bg-[#0E2854] border border-sky-100 dark:border-[#224E94] px-1.5 py-0.5 rounded font-semibold text-[#0B3D70] dark:text-sky-200">
                            ?t={shortCode}
                          </code>
                        </p>
                      </div>
                      <span className="px-2.5 py-1 rounded-md bg-[#F5F9FC] dark:bg-[#0E2854] border border-sky-100 dark:border-[#224E94] text-[11px] font-semibold text-[#0B3D70] dark:text-sky-200 shrink-0">
                        {getRoleDisplayLabel(acc.peran)}
                      </span>
                    </div>

                    <div className="rounded-xl bg-[#F5F9FC] dark:bg-[#0E2854] border border-sky-100 dark:border-[#1B3E78] p-2.5">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <p className="text-[10px] font-semibold text-slate-500 dark:text-sky-300/75">
                          {autoLoginLink && !isFullAccessRole(acc.peran)
                            ? 'Link Singkat Masuk 1-Klik:'
                            : 'Link Singkat Login Tim:'}
                        </p>
                        {autoLoginLink && !isFullAccessRole(acc.peran) && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 dark:text-sky-400">
                            <Zap className="w-3 h-3" />
                            Auto-Login
                          </span>
                        )}
                      </div>
                      <p className="font-mono text-[11px] text-[#0B3D70] dark:text-sky-200 break-all select-all">
                        {uniqueLink}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => copyToClipboard(uniqueLink, `card-link-${acc.id}`)}
                      className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#0E2854] text-xs font-semibold text-[#0B3D70] dark:text-sky-100 hover:bg-sky-50 dark:hover:bg-[#13356E]"
                    >
                      {copiedKey === `card-link-${acc.id}` ? (
                        <>
                          <Check className="w-4 h-4 text-emerald-600 dark:text-sky-400" />
                          <span className="text-emerald-700 dark:text-sky-300">Tersalin</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4" />
                          <span>Salin</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setQrAccount(acc)}
                      className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border border-sky-200 dark:border-[#224E94] bg-[#F5F9FC] dark:bg-[#0E2854] text-xs font-semibold text-[#0B3D70] dark:text-sky-100 hover:bg-sky-100/70 dark:hover:bg-[#13356E]"
                    >
                      <QrCode className="w-4 h-4" />
                      <span>QR Code</span>
                    </button>
                    <a
                      href={waInviteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-emerald-600 dark:bg-blue-600 text-white text-xs font-semibold hover:bg-emerald-700 dark:hover:bg-blue-500 transition-colors"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>Kirim WA</span>
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      ) : subTab === 'akun' && isAdmin ? (
        /* Admin Multi-Team TPS Assignment Panel */
        <div className="space-y-4">
          <div className="rounded-2xl bg-gradient-to-r from-[#093461] via-[#0B4A82] to-[#08695B] dark:from-[#05142E] dark:via-[#09224D] dark:to-[#0E3573] border border-transparent dark:border-[#224E94] text-white p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-md">
            <div>
              <p className="text-xs font-semibold text-emerald-300 dark:text-sky-300">
                Kontrol Akses Multi-Tim ({tpsConfigs.length} TPS · {dusunList.length} Dusun)
              </p>
              <h2 className="font-display text-lg font-bold mt-0.5">
                Penetapan TPS Login per Tim Lapangan
              </h2>
              <p className="text-xs text-sky-100 dark:text-sky-100/85 mt-1">
                Setiap tim hanya dapat login menggunakan TPS yang ditetapkan di tabel ini. Ubah penetapan TPS atau penggabungan dusun kapan saja secara langsung.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {onOpenWilayahEditor && (
                <button
                  type="button"
                  onClick={onOpenWilayahEditor}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-emerald-300/60 dark:border-sky-300/60 bg-white/10 text-white text-xs sm:text-sm font-semibold hover:bg-white/20 transition-colors whitespace-nowrap"
                >
                  <Layers className="w-4 h-4 text-emerald-300 dark:text-sky-300" />
                  Edit No. TPS &amp; Gabung Dusun
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsAddAccOpen(true)}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 dark:bg-blue-500 text-white text-sm font-bold hover:bg-emerald-400 dark:hover:bg-blue-400 transition-colors whitespace-nowrap shadow-xs"
              >
                <Plus className="w-4 h-4" />
                Buat Akun Tim Baru
              </button>
            </div>
          </div>

          {onToggleQuickCountFieldOpen && (
            <section
              aria-label="Pengaturan Akses Quick Count Akun Saksi TPS"
              className={`rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs ${
                quickCountFieldOpen
                  ? 'bg-emerald-50/70 dark:bg-blue-950/60 border-emerald-200 dark:border-blue-700/60'
                  : 'bg-amber-50/75 dark:bg-[#1B2336]/90 border-amber-200 dark:border-amber-600/50'
              }`}
            >
              <div className="space-y-0.5">
                <h3 className="font-display text-sm sm:text-base font-bold text-[#0B3D70] dark:text-[#EFF6FF] flex items-center gap-2">
                  <Lock className={`w-4 h-4 shrink-0 ${quickCountFieldOpen ? 'text-emerald-600 dark:text-sky-400' : 'text-amber-700 dark:text-amber-300'}`} />
                  <span>
                    Penginputan Quick Count Akun Saksi TPS:{' '}
                    <span className={quickCountFieldOpen ? 'text-emerald-700 dark:text-sky-300' : 'text-amber-800 dark:text-amber-300'}>
                      {quickCountFieldOpen ? 'Aktif' : 'Ditutup Sementara'}
                    </span>
                  </span>
                </h3>
                <p className="text-xs text-slate-600 dark:text-sky-200/80">
                  {quickCountFieldOpen
                    ? 'Hanya akun Saksi TPS (serta Admin & Calon Kades) yang dapat mengakses penginputan Quick Count. Akun Kordus & Relawan tetap khusus pendataan pemilih door-to-door.'
                    : 'Saat ini menu penginputan Quick Count pada akun Saksi TPS ditutup sementara. Akun Kordus & Relawan tetap khusus pendataan pemilih door-to-door.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onToggleQuickCountFieldOpen(!quickCountFieldOpen)}
                className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                  quickCountFieldOpen
                    ? 'bg-white dark:bg-[#0E2854] border border-amber-300 dark:border-amber-600/60 text-amber-900 dark:text-amber-200 hover:bg-amber-50 dark:hover:bg-[#13356E]'
                    : 'bg-emerald-600 dark:bg-blue-600 text-white hover:bg-emerald-700 dark:hover:bg-blue-500 shadow-xs'
                }`}
              >
                {quickCountFieldOpen
                  ? 'Tutup Sementara Quick Count Saksi'
                  : 'Aktifkan Quick Count Saksi TPS'}
              </button>
            </section>
          )}

          {onToggleEVoteOpen && (
            <section
              aria-label="Kontrol Buka Tutup Bilik E-Voting"
              className={`rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs ${
                eVoteOpen
                  ? 'bg-emerald-50/70 dark:bg-blue-950/60 border-emerald-200 dark:border-blue-700/60'
                  : 'bg-rose-50/75 dark:bg-rose-950/45 border-rose-200 dark:border-rose-700/60'
              }`}
            >
              <div className="space-y-0.5">
                <h3 className="font-display text-sm sm:text-base font-bold text-[#0B3D70] dark:text-[#EFF6FF] flex items-center gap-2">
                  <Vote className={`w-4 h-4 shrink-0 ${eVoteOpen ? 'text-emerald-600 dark:text-sky-400' : 'text-rose-700 dark:text-rose-300'}`} />
                  <span>
                    Status Bilik E-Voting:{' '}
                    <span className={eVoteOpen ? 'text-emerald-700 dark:text-sky-300' : 'text-rose-700 dark:text-rose-300'}>
                      {eVoteOpen ? 'Dibuka' : 'Ditutup'}
                    </span>
                  </span>
                </h3>
                <p className="text-xs text-slate-600 dark:text-sky-200/80">
                  {eVoteOpen
                    ? 'Saat ini pemilih dapat membuka bilik suara dan menyalurkan pilihan melalui E-Voting.'
                    : 'Saat ini bilik suara E-Voting ditutup. Pemilih tidak dapat mengisi suara sampai dibuka kembali oleh Admin.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onToggleEVoteOpen(!eVoteOpen)}
                aria-pressed={eVoteOpen}
                className={`min-h-[40px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  eVoteOpen
                    ? 'bg-rose-600 hover:bg-rose-500 text-white shadow-xs'
                    : 'bg-emerald-600 dark:bg-blue-600 text-white hover:bg-emerald-700 dark:hover:bg-blue-500 shadow-xs'
                }`}
              >
                {eVoteOpen ? <Lock className="w-3.5 h-3.5 shrink-0" /> : <Unlock className="w-3.5 h-3.5 shrink-0" />}
                <span>{eVoteOpen ? 'Tutup E-Voting' : 'Buka E-Voting'}</span>
              </button>
            </section>
          )}

          {/* Shareable App Links Panel */}
          <section className="rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs p-4 sm:p-5 space-y-3">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-sm sm:text-base font-bold text-[#0B3D70] dark:text-[#EFF6FF] flex items-center gap-2">
                  <Link2 className="w-4 h-4 text-emerald-600 dark:text-sky-400" />
                  Bagikan Link Aplikasi per Tim TPS
                </h3>
                <p className="text-xs text-slate-600 dark:text-sky-200/80 mt-0.5">
                  Setiap tim mendapat link khusus yang otomatis mengisi Username dan mengunci TPS tugas mereka saat dibuka di HP.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => copyToClipboard(shareBaseUrl.trim(), 'base-url')}
                  className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#0E2854] text-xs font-semibold text-[#0B3D70] dark:text-sky-100 hover:bg-sky-50 dark:hover:bg-[#13356E]"
                >
                  {copiedKey === 'base-url' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-sky-400" />
                      <span className="text-emerald-700 dark:text-sky-300">Link Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Salin Link PilkadesGaspollWakan2027</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleCopyAllTpsLinks}
                  className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 dark:bg-blue-600 text-white text-xs font-semibold hover:bg-emerald-700 dark:hover:bg-blue-500 transition-colors"
                >
                  {copiedKey === 'all-links' ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Semua {tpsConfigs.length} Link Tersalin!</span>
                    </>
                  ) : (
                    <>
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Salin Daftar Link {tpsConfigs.length} TPS</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center pt-1">
              <div className="lg:col-span-6">
                <label htmlFor="share-base-url" className="block text-[11px] font-semibold text-slate-600 dark:text-sky-200/80 mb-1">
                  Link Aplikasi (PilkadesGaspollWakan2027)
                </label>
                <input
                  id="share-base-url"
                  type="url"
                  value={shareBaseUrl}
                  onChange={(e) => setShareBaseUrl(e.target.value)}
                  className="w-full min-h-[40px] rounded-xl border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#0E2854] px-3 text-xs font-mono text-slate-800 dark:text-[#EFF6FF] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A82] dark:focus-visible:ring-sky-400"
                />
              </div>
              <div className="lg:col-span-6 flex flex-wrap items-center gap-3 lg:pt-5">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-900 dark:text-sky-100 bg-emerald-50 dark:bg-blue-950/70 border border-emerald-200 dark:border-blue-700/60 px-3 py-2 rounded-xl cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={autoLoginLink}
                    onChange={(e) => setAutoLoginLink(e.target.checked)}
                    className="w-4 h-4 rounded border-emerald-400 text-emerald-600"
                  />
                  <Zap className="w-3.5 h-3.5 text-emerald-600 dark:text-sky-400" />
                  <span>Link Masuk 1-Klik</span>
                </label>
                {!autoLoginLink && (
                  <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-sky-100 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={includePinInWa}
                      onChange={(e) => setIncludePinInWa(e.target.checked)}
                      className="w-4 h-4 rounded border-sky-300 dark:border-blue-600 text-[#0B3D70] dark:text-sky-500"
                    />
                    <span>Sertakan PIN di WA</span>
                  </label>
                )}
              </div>
            </div>
          </section>

          <div className="rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F5F9FC] dark:bg-[#0E2854] border-b border-sky-100 dark:border-[#1B3E78] text-xs font-semibold text-[#0B3D70] dark:text-sky-200">
                    <th className="py-3.5 px-4">Nama Tim &amp; Ketua</th>
                    <th className="py-3.5 px-4">Kredensial Login</th>
                    <th className="py-3.5 px-4">Peran</th>
                    <th className="py-3.5 px-4">Penetapan TPS Login</th>
                    <th className="py-3.5 px-4">Link Singkat &amp; QR</th>
                    <th className="py-3.5 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sky-100/70 dark:divide-[#1B3E78]/70 text-sm">
                  {accounts.map((acc) => {
                    const tpsMeta = tpsConfigs.find((t) => t.nomor === acc.assignedTps);
                    const isMasterFullAccess =
                      acc.id === 'acc-admin' ||
                      acc.id === 'acc-cakades' ||
                      isFullAccessRole(acc.peran);
                    const isProtectedMaster = acc.id === 'acc-admin' || acc.id === 'acc-cakades';
                    const inviteLink = generateTeamUniqueLink(acc, shareBaseUrl, autoLoginLink);
                    const waInviteUrl = buildTeamInviteWhatsAppUrl({
                      baseUrl: shareBaseUrl,
                      namaTim: acc.namaTim,
                      namaKetua: acc.namaKetua,
                      username: acc.username,
                      pin: acc.pin,
                      peran: acc.peran,
                      assignedTps: acc.assignedTps,
                      dusuns: tpsMeta?.dusuns,
                      includePin: includePinInWa,
                      autoLogin: autoLoginLink,
                    });

                    return (
                      <tr key={acc.id} className="hover:bg-sky-50/40 dark:hover:bg-[#0F2A58]/60 transition-colors">
                        <td className="py-3.5 px-4">
                          <p className="font-semibold text-slate-900 dark:text-[#EFF6FF]">{acc.namaTim}</p>
                          <p className="text-xs text-slate-500 dark:text-sky-300/75">Ketua: {acc.namaKetua}</p>
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-slate-700 dark:text-sky-100 whitespace-nowrap">
                          <p>User: <strong className="dark:text-[#EFF6FF]">{acc.username}</strong></p>
                          <p className="text-slate-500 dark:text-sky-300/75">PIN: {acc.pin}</p>
                          {acc.googleEmail ? (
                            <p className="mt-1 inline-flex items-center gap-1 font-sans text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                              <Mail className="w-3 h-3 shrink-0" />
                              <span>{acc.googleEmail}</span>
                            </p>
                          ) : (
                            <p className="mt-1 font-sans text-[10px] text-amber-700 dark:text-amber-300/80">
                              Belum ada email Google
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-xs font-medium text-slate-700 dark:text-sky-100 whitespace-nowrap">
                          <span className="inline-flex px-2 py-0.5 rounded-md bg-[#F5F9FC] dark:bg-[#0E2854] border border-sky-100 dark:border-[#224E94] font-semibold text-[#0B3D70] dark:text-sky-200">
                            {getRoleDisplayLabel(acc.peran)}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          {isMasterFullAccess ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B3D70] dark:text-sky-300">
                              <Lock className="w-3.5 h-3.5" />
                              Semua {tpsConfigs.length} TPS (Akses Penuh)
                            </span>
                          ) : (
                            <div>
                              <select
                                aria-label={`Tetapkan TPS untuk ${acc.namaTim}`}
                                value={acc.assignedTps}
                                onChange={(e) => onUpdateAccountTps(acc.id, e.target.value)}
                                className="min-h-[38px] rounded-lg border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#0E2854] px-2.5 text-xs font-semibold text-[#0B3D70] dark:text-[#EFF6FF]"
                              >
                                {acc.peran === 'kordus' && (
                                  <option value="SEMUA">Semua TPS (Seluruh Desa)</option>
                                )}
                                {tpsConfigs.map((t) => (
                                  <option key={t.id} value={t.nomor}>
                                    {t.nomor} ({t.dusuns.join(' & ')})
                                  </option>
                                ))}
                              </select>
                              {tpsMeta && (
                                <p className="text-[11px] text-slate-500 dark:text-sky-300/75 mt-1">
                                  Dusun: {tpsMeta.dusuns.join(', ')}
                                </p>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => copyToClipboard(inviteLink, `link-${acc.id}`)}
                              className="min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#0E2854] text-xs font-semibold text-[#0B3D70] dark:text-sky-100 hover:bg-sky-50 dark:hover:bg-[#13356E]"
                            >
                              {copiedKey === `link-${acc.id}` ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-sky-400" />
                                  <span className="text-emerald-700 dark:text-sky-300">Tersalin</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5" />
                                  <span>Salin</span>
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => setQrAccount(acc)}
                              aria-label={`QR Code ${acc.namaTim}`}
                              className="min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-sky-200 dark:border-[#224E94] bg-[#F5F9FC] dark:bg-[#0E2854] text-xs font-semibold text-[#0B3D70] dark:text-sky-100 hover:bg-sky-100/70 dark:hover:bg-[#13356E]"
                            >
                              <QrCode className="w-3.5 h-3.5" />
                              <span>QR</span>
                            </button>
                            <a
                              href={waInviteUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 dark:bg-blue-600 text-white text-xs font-semibold hover:bg-emerald-700 dark:hover:bg-blue-500"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>WA</span>
                            </a>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {onUpdateAccountDetails && (
                              <button
                                type="button"
                                onClick={() => openEditAccount(acc)}
                                aria-label={`Edit akun ${acc.namaTim}`}
                                className="min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#0E2854] text-xs font-semibold text-[#0B3D70] dark:text-sky-100 hover:bg-sky-50 dark:hover:bg-[#13356E]"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>Edit</span>
                              </button>
                            )}
                            {isProtectedMaster ? (
                              <span className="text-xs font-semibold text-emerald-600 dark:text-sky-400">Aktif Utama</span>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => onToggleAccountActive(acc.id)}
                                  className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold border transition-colors ${
                                    acc.aktif
                                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100 dark:bg-blue-950/75 dark:text-sky-200 dark:border-blue-700/60 dark:hover:bg-blue-900/75'
                                      : 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100 dark:bg-rose-950/65 dark:text-rose-200 dark:border-rose-700/60 dark:hover:bg-rose-900/65'
                                  }`}
                                >
                                  {acc.aktif ? 'Aktif' : 'Nonaktif'}
                                </button>
                                {onDeleteAccount && acc.id !== loggedAccount.id && (
                                  <button
                                    type="button"
                                    onClick={() => onDeleteAccount(acc.id)}
                                    aria-label={`Hapus akun ${acc.namaTim}`}
                                    className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-sky-200 dark:border-[#224E94] text-slate-500 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/60 hover:text-rose-700 dark:hover:text-rose-200"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                )}
                              </>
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
        </div>
      ) : (
        /* Direktori Tim Lapangan */
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSelectedLayer('Semua')}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                  selectedLayer === 'Semua'
                    ? 'bg-[#0B3D70] dark:bg-blue-600 text-white border-[#0B3D70] dark:border-sky-500'
                    : 'bg-white dark:bg-[#091C3D] text-slate-700 dark:text-sky-100 border-sky-200 dark:border-[#224E94] hover:bg-sky-50 dark:hover:bg-[#0E2854]'
                }`}
              >
                Semua Lapisan ({team.length})
              </button>
              {LAYERS.map((layer) => {
                const count = team.filter((t) => t.peran === layer).length;
                const active = selectedLayer === layer;
                return (
                  <button
                    key={layer}
                    type="button"
                    onClick={() => setSelectedLayer(layer)}
                    className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#0B3D70] dark:bg-blue-600 text-white border-[#0B3D70] dark:border-sky-500'
                        : 'bg-white dark:bg-[#091C3D] text-slate-700 dark:text-sky-100 border-sky-200 dark:border-[#224E94] hover:bg-sky-50 dark:hover:bg-[#0E2854]'
                    }`}
                  >
                    {layer} ({count})
                  </button>
                );
              })}
            </div>

            {canManageTeam && (
              <button
                type="button"
                onClick={() => setIsAddMemberOpen(true)}
                className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 dark:bg-blue-600 text-white text-xs sm:text-sm font-semibold hover:bg-emerald-700 dark:hover:bg-blue-500 transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                Tambah Personel
              </button>
            )}
          </div>

          <section className="rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs p-4 grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-7 relative">
              <Search className="w-4 h-4 text-slate-400 dark:text-sky-400/80 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama relawan, jabatan, atau dusun..."
                className="w-full min-h-[44px] rounded-xl border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#0E2854] pl-10 pr-3 text-sm text-slate-900 dark:text-[#EFF6FF] dark:placeholder:text-sky-400/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A82] dark:focus-visible:ring-sky-400"
              />
            </div>
            <div className="sm:col-span-5">
              <select
                aria-label="Filter Dusun Tim"
                value={selectedDusun}
                onChange={(e) => setSelectedDusun(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#0E2854] px-3 text-sm text-slate-900 dark:text-[#EFF6FF]"
              >
                <option value="Semua">Semua {dusunList.length} Dusun</option>
                {dusunList.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </section>

          {filteredTeam.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs p-10 text-center space-y-3">
              <Users className="w-8 h-8 text-[#0B4A82]/60 dark:text-sky-400/70 mx-auto" />
              <div>
                <p className="font-display font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
                  {team.length === 0
                    ? 'Data Personel Tim & Relawan Masih Kosong'
                    : 'Belum ada anggota tim di filter ini'}
                </p>
                <p className="text-xs text-slate-500 dark:text-sky-200/80 mt-1">
                  {team.length === 0
                    ? 'Admin dapat menambahkan koordinator dusun, relawan RT, maupun saksi TPS secara langsung.'
                    : 'Ubah filter lapisan atau dusun untuk melihat anggota lainnya.'}
                </p>
              </div>
              {canManageTeam && (
                <button
                  type="button"
                  onClick={() => setIsAddMemberOpen(true)}
                  className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-[#0B4A82] to-[#059669] dark:from-[#1D4ED8] dark:to-[#0284C7] text-white text-xs sm:text-sm font-semibold hover:opacity-95"
                >
                  <Plus className="w-4 h-4" />
                  Tambah Personel Sekarang
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredTeam.map((member) => {
                const isSaksi = member.peran === 'Saksi TPS';
                const pct =
                  member.targetCapaian > 0
                    ? Math.min(100, Math.round((member.capaianSaatIni / member.targetCapaian) * 100))
                    : 0;
                const waUrl = buildWhatsAppLink(member.whatsapp, member.nama, member.jabatanDetail);

                return (
                  <article
                    key={member.id}
                    className="rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs p-5 flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-sky-300/75">
                        <span className="font-semibold text-[#0B3D70] dark:text-sky-300">{member.peran}</span>
                        <span>{member.tps ? `${member.dusun} · ${member.tps}` : member.dusun}</span>
                      </div>

                      <h2 className="font-display text-base font-bold text-slate-900 dark:text-[#EFF6FF] mt-1">
                        {member.nama}
                      </h2>
                      <p className="text-xs text-slate-600 dark:text-sky-200/80 mt-0.5">{member.jabatanDetail}</p>

                      <div className="mt-4 pt-3 border-t border-sky-100/70 dark:border-[#1B3E78]">
                        <div className="flex items-baseline justify-between text-xs mb-1.5">
                          <span className="text-slate-600 dark:text-sky-200/80">
                            {isSaksi ? 'Kesiapan Pengawalan TPS' : 'Capaian Suara Terkunci'}
                          </span>
                          <span className="font-mono font-bold text-[#0B3D70] dark:text-sky-300 tabular-nums">
                            {isSaksi
                              ? `${member.capaianSaatIni} / ${member.targetCapaian} TPS`
                              : `${formatNumberID(member.capaianSaatIni)} / ${formatNumberID(
                                  member.targetCapaian
                                )} (${pct}%)`}
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-sky-100 dark:bg-[#13356E] overflow-hidden">
                          <div
                            style={{ width: `${pct}%` }}
                            className={`h-full rounded-full ${
                              pct >= 80
                                ? 'bg-emerald-600 dark:bg-blue-500'
                                : pct >= 50
                                ? 'bg-sky-500 dark:bg-sky-400'
                                : 'bg-[#0B3D70] dark:bg-blue-700'
                            }`}
                          />
                        </div>
                      </div>
                    </div>

                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 dark:bg-blue-600 text-white text-sm font-semibold hover:bg-emerald-700 dark:hover:bg-blue-500 transition-colors"
                    >
                      <MessageCircle className="w-4 h-4" />
                      Hubungi via WhatsApp
                    </a>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Modal Tambah Anggota Direktori */}
      {isAddMemberOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 dark:bg-black/75 backdrop-blur-xs sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-sky-100 dark:border-[#1B3E78] bg-[#F5F9FC] dark:bg-[#0E2854] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-[#0B4A82] dark:text-sky-300" />
                <h2 className="font-display text-base font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
                  Tambah Anggota Tim Relawan
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsAddMemberOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-sky-100/70 dark:hover:bg-[#13356E] text-[#0B3D70] dark:text-sky-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitMember} className="p-5 space-y-3.5">
              <div>
                <label htmlFor="tm-nama" className="block text-xs font-semibold text-slate-700 dark:text-sky-200 mb-1">
                  Nama Lengkap
                </label>
                <input
                  id="tm-nama"
                  type="text"
                  required
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  placeholder="Contoh: Suparman, S.Kom."
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-[#224E94] dark:bg-[#0E2854] dark:text-[#EFF6FF] dark:placeholder:text-sky-400/60 px-3 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="tm-peran" className="block text-xs font-semibold text-slate-700 dark:text-sky-200 mb-1">
                    Lapisan Struktur
                  </label>
                  <select
                    id="tm-peran"
                    value={peran}
                    onChange={(e) => setPeran(e.target.value as TeamLayer)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-[#224E94] px-2.5 text-sm bg-white dark:bg-[#0E2854] dark:text-[#EFF6FF]"
                  >
                    {LAYERS.map((l) => (
                      <option key={l} value={l}>
                        {l}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="tm-dusun" className="block text-xs font-semibold text-slate-700 dark:text-sky-200 mb-1">
                    Wilayah Dusun
                  </label>
                  <select
                    id="tm-dusun"
                    value={dusun}
                    onChange={(e) => setDusun(e.target.value as DusunName | 'Semua Dusun')}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-[#224E94] px-2.5 text-sm bg-white dark:bg-[#0E2854] dark:text-[#EFF6FF]"
                  >
                    <option value="Semua Dusun">Semua Dusun</option>
                    {dusunList.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="tm-jabatan" className="block text-xs font-semibold text-slate-700 dark:text-sky-200 mb-1">
                  Keterangan Tugas
                </label>
                <input
                  id="tm-jabatan"
                  type="text"
                  value={jabatanDetail}
                  onChange={(e) => setJabatanDetail(e.target.value)}
                  placeholder="Contoh: Koordinator RT 02 · Pejaik"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-[#224E94] dark:bg-[#0E2854] dark:text-[#EFF6FF] dark:placeholder:text-sky-400/60 px-3 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="tm-wa" className="block text-xs font-semibold text-slate-700 dark:text-sky-200 mb-1">
                    Nomor WhatsApp
                  </label>
                  <input
                    id="tm-wa"
                    type="tel"
                    required
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-[#224E94] dark:bg-[#0E2854] dark:text-[#EFF6FF] px-3 text-sm font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="tm-target" className="block text-xs font-semibold text-slate-700 dark:text-sky-200 mb-1">
                    Target Suara
                  </label>
                  <input
                    id="tm-target"
                    type="number"
                    min={1}
                    required
                    value={targetCapaian}
                    onChange={(e) => setTargetCapaian(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-[#224E94] dark:bg-[#0E2854] dark:text-[#EFF6FF] px-3 text-sm font-mono"
                  />
                </div>
              </div>

              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => setIsAddMemberOpen(false)}
                  className="flex-1 min-h-[44px] rounded-xl border border-sky-200 dark:border-[#285DAD] dark:bg-[#0E2854] text-sm font-semibold text-slate-700 dark:text-sky-100 hover:bg-sky-50 dark:hover:bg-[#13356E]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[44px] rounded-xl bg-emerald-600 dark:bg-blue-600 text-white text-sm font-semibold hover:bg-emerald-700 dark:hover:bg-blue-500 transition-colors"
                >
                  Simpan Anggota
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Buat Akun Login Tim Baru */}
      {isAddAccOpen && isAdmin && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 dark:bg-black/75 backdrop-blur-xs sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-sky-100 dark:border-[#1B3E78] bg-[#F5F9FC] dark:bg-[#0E2854] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-[#0B4A82] dark:text-sky-300" />
                <h2 className="font-display text-base font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
                  Buat Akun Login Tim Baru
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsAddAccOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-sky-100/70 dark:hover:bg-[#13356E] text-[#0B3D70] dark:text-sky-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitAccount} className="p-5 space-y-3.5">
              {accError && (
                <p className="text-xs text-red-700 dark:text-rose-200 bg-red-50 dark:bg-rose-950/70 border border-red-200 dark:border-rose-700/60 rounded-xl p-3">
                  {accError}
                </p>
              )}

              <div>
                <label htmlFor="acc-tim" className="block text-xs font-semibold text-slate-700 dark:text-sky-200 mb-1">
                  Nama Tim
                </label>
                <input
                  id="acc-tim"
                  type="text"
                  required
                  value={accNamaTim}
                  onChange={(e) => setAccNamaTim(e.target.value)}
                  placeholder="Contoh: Tim Relawan Muda Pejaik"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-[#224E94] dark:bg-[#0E2854] dark:text-[#EFF6FF] dark:placeholder:text-sky-400/60 px-3 text-sm"
                />
              </div>

              <div>
                <label htmlFor="acc-ketua" className="block text-xs font-semibold text-slate-700 dark:text-sky-200 mb-1">
                  Nama Ketua / Penanggung Jawab
                </label>
                <input
                  id="acc-ketua"
                  type="text"
                  required
                  value={accNamaKetua}
                  onChange={(e) => setAccNamaKetua(e.target.value)}
                  placeholder="Contoh: Lalu Rahman"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-[#224E94] dark:bg-[#0E2854] dark:text-[#EFF6FF] dark:placeholder:text-sky-400/60 px-3 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="acc-user" className="block text-xs font-semibold text-slate-700 dark:text-sky-200 mb-1">
                    Username Login
                  </label>
                  <input
                    id="acc-user"
                    type="text"
                    required
                    value={accUsername}
                    onChange={(e) => {
                      setAccUsername(e.target.value);
                      setAccError(null);
                    }}
                    placeholder="tim.pejaik02"
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-[#224E94] dark:bg-[#0E2854] dark:text-[#EFF6FF] dark:placeholder:text-sky-400/60 px-3 text-sm font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="acc-pin" className="block text-xs font-semibold text-slate-700 dark:text-sky-200 mb-1">
                    PIN Akses
                  </label>
                  <input
                    id="acc-pin"
                    type="text"
                    required
                    value={accPin}
                    onChange={(e) => setAccPin(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-[#224E94] dark:bg-[#0E2854] dark:text-[#EFF6FF] px-3 text-sm font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="acc-peran" className="block text-xs font-semibold text-slate-700 dark:text-sky-200 mb-1">
                    Peran &amp; Hak Akses
                  </label>
                  <select
                    id="acc-peran"
                    value={accPeran}
                    onChange={(e) => {
                      const nextRole = e.target.value as UserRole;
                      setAccPeran(nextRole);
                      if (isFullAccessRole(nextRole)) {
                        setAccTps('SEMUA');
                      } else if (accTps === 'SEMUA' && nextRole !== 'kordus') {
                        setAccTps(tpsConfigs[0]?.nomor || 'TPS 01');
                      }
                    }}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-[#224E94] px-2.5 text-sm bg-white dark:bg-[#0E2854] dark:text-[#EFF6FF]"
                  >
                    <option value="kordus">Kordus (Input Pemilih Saja)</option>
                    <option value="saksi">Saksi TPS (Input Suara TPS Saja)</option>
                    <option value="relawan">Relawan (Input Pemilih Saja)</option>
                    <option value="admin">Admin Posko (Akses Penuh)</option>
                    <option value="calon_kades">Calon Kades (Akses Penuh)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="acc-tps" className="block text-xs font-semibold text-slate-700 dark:text-sky-200 mb-1">
                    Tetapkan ke TPS
                  </label>
                  <select
                    id="acc-tps"
                    disabled={isFullAccessRole(accPeran)}
                    value={isFullAccessRole(accPeran) ? 'SEMUA' : accTps}
                    onChange={(e) => setAccTps(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-[#224E94] px-2.5 text-sm bg-white dark:bg-[#0E2854] dark:text-[#EFF6FF] disabled:bg-slate-100 dark:disabled:bg-[#071834] dark:disabled:text-sky-300/60"
                  >
                    {(isFullAccessRole(accPeran) || accPeran === 'kordus') && (
                      <option value="SEMUA">Semua TPS (Seluruh Desa)</option>
                    )}
                    {!isFullAccessRole(accPeran) &&
                      tpsConfigs.map((t) => (
                        <option key={t.id} value={t.nomor}>
                          {t.nomor} ({t.dusuns.join(' & ')})
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="acc-google-email" className="block text-xs font-semibold text-slate-700 dark:text-sky-200 mb-1">
                  Email Google Petugas (Opsional · Untuk Sinkron Firestore)
                </label>
                <input
                  id="acc-google-email"
                  type="email"
                  value={accGoogleEmail}
                  onChange={(e) => setAccGoogleEmail(e.target.value)}
                  placeholder="petugas.tps01@gmail.com"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-[#224E94] dark:bg-[#0E2854] dark:text-[#EFF6FF] dark:placeholder:text-sky-400/60 px-3 text-sm"
                />
              </div>

              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => setIsAddAccOpen(false)}
                  className="flex-1 min-h-[44px] rounded-xl border border-sky-200 dark:border-[#285DAD] dark:bg-[#0E2854] text-sm font-semibold text-slate-700 dark:text-sky-100 hover:bg-sky-50 dark:hover:bg-[#13356E]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[44px] rounded-xl bg-emerald-600 dark:bg-blue-600 text-white text-sm font-semibold hover:bg-emerald-700 dark:hover:bg-blue-500 transition-colors"
                >
                  Simpan Akun Tim
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Edit Akun Tim (Email Google, PIN & Profil) */}
      {editingAccount && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 dark:bg-black/75 backdrop-blur-xs sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Edit Akun Tim"
        >
          <div className="w-full sm:max-w-lg max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-gradient-to-r from-[#093461] to-[#08695B] dark:from-[#05142E] dark:to-[#0E3573] text-white flex items-center justify-between shrink-0 border-b border-transparent dark:border-[#1B3E78]">
              <div>
                <h2 className="font-display text-base font-bold">
                  Edit Email Google &amp; PIN Akun
                </h2>
                <p className="text-[11px] text-sky-100 dark:text-sky-200/80">
                  Username: <strong className="font-mono">{editingAccount.username}</strong> · {getRoleDisplayLabel(editingAccount.peran)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingAccount(null);
                  setEditError(null);
                }}
                aria-label="Tutup form edit akun"
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg hover:bg-white/15"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleEditAccountSubmit} className="p-5 overflow-y-auto space-y-4">
              {editError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-red-50 dark:bg-rose-950/70 border border-red-200 dark:border-rose-700/60 text-xs text-red-800 dark:text-rose-200"
                >
                  {editError}
                </div>
              )}

              <div>
                <label
                  htmlFor="edit-acc-nama-tim"
                  className="block text-xs font-semibold text-slate-700 dark:text-sky-200 mb-1"
                >
                  Nama Tim
                </label>
                <input
                  id="edit-acc-nama-tim"
                  type="text"
                  required
                  maxLength={120}
                  value={editNamaTim}
                  onChange={(e) => {
                    setEditNamaTim(e.target.value);
                    setEditError(null);
                  }}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-[#224E94] dark:bg-[#0E2854] dark:text-[#EFF6FF] px-3 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="edit-acc-ketua"
                    className="block text-xs font-semibold text-slate-700 dark:text-sky-200 mb-1"
                  >
                    Nama Ketua / Operator
                  </label>
                  <input
                    id="edit-acc-ketua"
                    type="text"
                    required
                    maxLength={120}
                    value={editNamaKetua}
                    onChange={(e) => {
                      setEditNamaKetua(e.target.value);
                      setEditError(null);
                    }}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-[#224E94] dark:bg-[#0E2854] dark:text-[#EFF6FF] px-3 text-sm"
                  />
                </div>

                <div>
                  <label
                    htmlFor="edit-acc-pin"
                    className="block text-xs font-semibold text-slate-700 dark:text-sky-200 mb-1"
                  >
                    PIN Akses (Min. 4 Karakter)
                  </label>
                  <div className="relative">
                    <input
                      id="edit-acc-pin"
                      type={editShowPin ? 'text' : 'password'}
                      required
                      minLength={4}
                      maxLength={32}
                      value={editPin}
                      onChange={(e) => {
                        setEditPin(e.target.value);
                        setEditError(null);
                      }}
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-[#224E94] dark:bg-[#0E2854] dark:text-[#EFF6FF] pl-3 pr-10 text-sm font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setEditShowPin((prev) => !prev)}
                      aria-label={editShowPin ? 'Sembunyikan PIN' : 'Tampilkan PIN'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-sky-200"
                    >
                      {editShowPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label
                  htmlFor="edit-acc-google-email"
                  className="block text-xs font-semibold text-slate-700 dark:text-sky-200 mb-1"
                >
                  Email Google Petugas (Untuk Login &amp; Sinkron Firestore)
                </label>
                <input
                  id="edit-acc-google-email"
                  type="email"
                  maxLength={200}
                  value={editGoogleEmail}
                  onChange={(e) => {
                    setEditGoogleEmail(e.target.value);
                    setEditError(null);
                  }}
                  placeholder="contoh: operator1@gmail.com"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-[#224E94] dark:bg-[#0E2854] dark:text-[#EFF6FF] dark:placeholder:text-sky-400/60 px-3 text-sm"
                />
                <p className="text-[11px] text-slate-500 dark:text-sky-300/75 mt-1">
                  Email ini otomatis didaftarkan ke daftar petugas resmi di Firestore. Kosongkan jika ingin mencabut akses email Google akun ini.
                </p>
              </div>

              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setEditingAccount(null);
                    setEditError(null);
                  }}
                  className="flex-1 min-h-[44px] rounded-xl border border-sky-200 dark:border-[#285DAD] dark:bg-[#0E2854] text-sm font-semibold text-slate-700 dark:text-sky-100 hover:bg-sky-50 dark:hover:bg-[#13356E]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[44px] rounded-xl bg-emerald-600 dark:bg-blue-600 text-white text-sm font-semibold hover:bg-emerald-700 dark:hover:bg-blue-500 transition-colors"
                >
                  Simpan Perubahan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <QrCodeModal
        account={qrAccount}
        baseUrl={shareBaseUrl}
        dusuns={
          qrAccount
            ? tpsConfigs.find((t) => t.nomor === qrAccount.assignedTps)?.dusuns
            : undefined
        }
        defaultAutoLogin={autoLoginLink}
        onClose={() => setQrAccount(null)}
      />

      <ApkQrModal
        isOpen={showApkQr}
        onClose={() => setShowApkQr(false)}
        url={buildApkInstallLink(shareBaseUrl)}
      />
    </div>
  );
};
