import React, { useState } from 'react';
import {
  AlertCircle,
  Download,
  KeyRound,
  LogIn,
  MapPin,
  ShieldCheck,
  Users,
  Vote,
} from 'lucide-react';
import { APP_BRAND_NAME, APP_LOGO_URL, TPS_CONFIGS } from '../data/mockWakanData';
import { TeamAccount, TpsConfig } from '../types/campaign';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { resolveInviteFromLocation } from '../utils/notifications';
import { ThemeToggle } from './ThemeToggle';

interface LoginGateProps {
  accounts: TeamAccount[];
  tpsConfigs?: TpsConfig[];
  onLoginSuccess: (account: TeamAccount, selectedTps: string | 'SEMUA') => void;
  allowEVoting?: boolean;
  onOpenEVoting?: () => void;
  onOpenInstallApk?: () => void;
  firebaseUser?: { email: string | null; displayName: string | null } | null;
  firebaseAuthReady?: boolean;
  authAccessDenied?: boolean;
  onSignInGoogle?: () => Promise<void>;
  onSignOutGoogle?: () => Promise<void>;
}

export const LoginGate: React.FC<LoginGateProps> = ({
  accounts,
  tpsConfigs = TPS_CONFIGS,
  onLoginSuccess,
  allowEVoting = false,
  onOpenEVoting,
  onOpenInstallApk,
  firebaseUser,
  firebaseAuthReady = true,
  authAccessDenied = false,
  onSignInGoogle,
  onSignOutGoogle,
}) => {
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleError, setGoogleError] = useState<string | null>(null);
  const { isInstalled } = usePWAInstall();
  const inviteParams = React.useMemo(() => {
    const resolved = resolveInviteFromLocation(accounts);
    if (!resolved) return null;
    return {
      tim: resolved.code,
      tps: resolved.tpsParam,
      matched: resolved.matchedAccount,
    };
  }, [accounts]);

  const loginTargetOptions = React.useMemo(() => {
    const defaultTargets = [
      { id: 'acc-cakades', label: 'Calon Kades — Akses Penuh', username: 'calon.kades', isFull: true },
      { id: 'acc-admin-input-1', label: 'Admin Input 1', username: 'admin.input1', isFull: false },
      { id: 'acc-admin-input-2', label: 'Admin Input 2', username: 'admin.input2', isFull: false },
      { id: 'acc-admin-input-3', label: 'Admin Input 3', username: 'admin.input3', isFull: false },
      { id: 'acc-admin-input-4', label: 'Admin Input 4', username: 'admin.input4', isFull: false },
      { id: 'acc-admin-input-5', label: 'Admin Input 5', username: 'admin.input5', isFull: false },
    ];
    return defaultTargets.map((item) => {
      const matched = accounts.find(
        (a) => a.id === item.id || a.username.toLowerCase() === item.username
      );
      return {
        value: item.id,
        label: item.isFull
          ? `Calon Kades — Akses Penuh`
          : matched?.namaKetua || item.label,
        username: matched?.username || item.username,
        aktif: matched ? matched.aktif : true,
        isFull: item.isFull,
      };
    });
  }, [accounts]);

  const [selectedTps, setSelectedTps] = useState<string>(() => {
    if (inviteParams?.matched) return inviteParams.matched.assignedTps;
    if (inviteParams?.tps) return inviteParams.tps;
    return 'SEMUA';
  });
  const [selectedTarget, setSelectedTarget] = useState<string>(() => {
    if (inviteParams?.matched) {
      const hit = loginTargetOptions.find(
        (o) =>
          o.value === inviteParams.matched?.id ||
          o.username.toLowerCase() === inviteParams.matched?.username.toLowerCase()
      );
      if (hit) return hit.value;
    }
    return 'ADMIN_UTAMA';
  });
  const [username, setUsername] = useState(() => {
    if (inviteParams?.matched) return inviteParams.matched.username;
    if (inviteParams?.tim) return inviteParams.tim;
    return '';
  });
  const [pin, setPin] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const userInputRef = React.useRef<HTMLInputElement | null>(null);
  const pinInputRef = React.useRef<HTMLInputElement | null>(null);

  const handleTargetChange = (value: string) => {
    setSelectedTarget(value);
    setErrorMsg(null);
    const matchedOpt = loginTargetOptions.find((o) => o.value === value);
    if (matchedOpt) {
      setUsername(matchedOpt.username);
      setSelectedTps('SEMUA');
      setPin('');
      window.setTimeout(() => pinInputRef.current?.focus(), 20);
    } else {
      const wasPreset = loginTargetOptions.some(
        (o) => o.username.toLowerCase() === username.trim().toLowerCase()
      );
      if (wasPreset) setUsername('');
      setSelectedTps('SEMUA');
      window.setTimeout(() => userInputRef.current?.focus(), 20);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (authAccessDenied) {
      setErrorMsg(
        'Akun Google ini belum terdaftar sebagai Admin atau Petugas resmi di Posko Pusat. Hubungi Admin Utama untuk mendaftarkan email Anda.'
      );
      return;
    }
    const normUser = username.trim().toLowerCase();
    const account = accounts.find((a) => a.username.toLowerCase() === normUser);

    if (!account) {
      setErrorMsg('Username atau kode akun tidak ditemukan. Periksa kembali data akun Anda.');
      return;
    }

    if (!account.aktif) {
      setErrorMsg(
        `Akun "${account.namaTim}" sedang dinonaktifkan oleh Admin Pusat. Hubungi posko utama.`
      );
      return;
    }

    if (account.pin !== pin.trim()) {
      setErrorMsg('PIN akses tidak sesuai. Silakan periksa kembali PIN akun Anda.');
      return;
    }

    if (inviteParams?.tps && account.assignedTps !== 'SEMUA' && inviteParams.tps !== account.assignedTps) {
      setErrorMsg(
        `Akses ditolak: Akun "${account.namaTim}" ditetapkan Admin hanya untuk ${account.assignedTps}.`
      );
      return;
    }

    setErrorMsg(null);
    const targetTps = account.assignedTps !== 'SEMUA' ? account.assignedTps : selectedTps;
    onLoginSuccess(account, targetTps);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F3F8FC] via-white to-emerald-50/40 dark:from-[#020917] dark:via-[#051228] dark:to-[#0B2248] flex flex-col justify-center py-8 px-4 sm:px-6 transition-colors duration-200">
      <div className="w-full max-w-lg mx-auto">
        <section className="rounded-3xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-lg overflow-hidden">
          <div className="relative bg-white dark:bg-[#0D2550] px-5 sm:px-6 pt-4 sm:pt-6 pb-4 border-b border-sky-100 dark:border-[#1B3E78] flex flex-col items-center text-center">
            <div className="w-full flex justify-end mb-2 sm:mb-0 sm:w-auto sm:absolute sm:top-4 sm:right-4">
              <ThemeToggle variant="surface" />
            </div>
            <div className="rounded-2xl bg-white/95 px-4 py-2 shadow-xs">
              <img
                src={APP_LOGO_URL}
                alt={APP_BRAND_NAME}
                referrerPolicy="no-referrer"
                className="h-20 sm:h-24 w-auto object-contain"
              />
            </div>
          </div>
          <div className="bg-gradient-to-r from-[#093461] via-[#0B4A82] to-[#08695B] dark:from-[#05142E] dark:via-[#09224D] dark:to-[#103D82] text-white px-6 py-3.5 text-center">
            <h1 className="font-display text-base sm:text-lg font-bold tracking-tight text-white">
              {APP_BRAND_NAME}
            </h1>
            <p className="text-xs text-sky-100 dark:text-sky-200 mt-0.5">
              Menu Login Calon Kades, Admin Utama &amp; Admin Input 1–5
            </p>
          </div>

          <div className="p-6 sm:p-7 space-y-5">
            {onSignInGoogle && (
              <div className="rounded-2xl border border-sky-200 dark:border-[#224E94] bg-[#F5F9FC] dark:bg-[#0E2854] p-3.5 space-y-2.5">
                {!firebaseAuthReady ? (
                  <p className="text-xs font-medium text-slate-600 dark:text-sky-200 text-center">
                    Menghubungkan ke layanan Firebase Firestore...
                  </p>
                ) : !firebaseUser ? (
                  <>
                    <div className="text-xs text-slate-700 dark:text-sky-100 leading-relaxed">
                      <p className="font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
                        1. Hubungkan Akun Google (Sinkronisasi Firestore)
                      </p>
                      <p className="text-[11px] text-slate-600 dark:text-sky-200/80 mt-0.5">
                        Masuk dengan akun Google agar seluruh data tersimpan dan tersinkron real-time di Firebase Firestore.
                      </p>
                    </div>
                    {googleError && (
                      <p className="text-[11px] text-red-700 dark:text-rose-200 bg-red-50 dark:bg-rose-950/60 border border-red-200 dark:border-rose-700/60 rounded-lg px-2.5 py-1.5">
                        {googleError}
                      </p>
                    )}
                    <button
                      type="button"
                      disabled={googleLoading}
                      onClick={async () => {
                        setGoogleError(null);
                        setGoogleLoading(true);
                        try {
                          await onSignInGoogle();
                        } catch (err) {
                          setGoogleError(
                            err instanceof Error
                              ? err.message
                              : 'Gagal login Google. Coba lagi.'
                          );
                        } finally {
                          setGoogleLoading(false);
                        }
                      }}
                      className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-white dark:bg-[#13356E] border border-slate-300 dark:border-[#285DAD] hover:bg-slate-50 dark:hover:bg-[#184185] text-slate-900 dark:text-[#EFF6FF] text-xs sm:text-sm font-bold shadow-xs disabled:opacity-60"
                    >
                      <ShieldCheck className="w-4 h-4 text-[#0B3D70] dark:text-sky-400" />
                      <span>
                        {googleLoading ? 'Menghubungkan Google...' : 'Masuk dengan Google (Cloud Firestore)'}
                      </span>
                    </button>
                  </>
                ) : (
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-bold text-emerald-800 dark:text-sky-300 truncate">
                        Cloud Firestore Terhubung
                      </p>
                      <p className="text-[11px] text-slate-600 dark:text-sky-200/80 truncate">
                        {firebaseUser.email || firebaseUser.displayName || 'Akun Google'}
                      </p>
                    </div>
                    {onSignOutGoogle && (
                      <button
                        type="button"
                        onClick={() => void onSignOutGoogle()}
                        className="shrink-0 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#285DAD] bg-white dark:bg-[#13356E] text-[11px] font-semibold text-slate-700 dark:text-sky-100 hover:bg-slate-50 dark:hover:bg-[#184185]"
                      >
                        Ganti Akun
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {inviteParams?.matched && (
                <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-emerald-50 dark:bg-blue-950/75 border border-emerald-200 dark:border-blue-700/60 text-xs sm:text-sm text-emerald-900 dark:text-sky-100">
                  <ShieldCheck className="w-4 h-4 text-emerald-700 dark:text-sky-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">
                      Tautan Login Tim: {inviteParams.matched.namaTim}
                    </p>
                    <p className="text-xs text-emerald-800 dark:text-sky-200 mt-0.5">
                      Wilayah tugas ditetapkan pada{' '}
                      <strong>
                        {inviteParams.matched.assignedTps === 'SEMUA'
                          ? 'Posko Induk Pusat'
                          : inviteParams.matched.assignedTps}
                      </strong>
                      . Masukkan PIN tim Anda untuk melanjutkan.
                    </p>
                  </div>
                </div>
              )}

              {authAccessDenied && firebaseUser && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-700/60 text-xs sm:text-sm text-amber-900 dark:text-amber-100"
                >
                  <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <span>
                    Email Google <strong>{firebaseUser.email}</strong> belum terdaftar sebagai Admin atau Petugas resmi. Silakan klik <strong>Ganti Akun</strong> atau hubungi Admin Utama.
                  </span>
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 dark:bg-rose-950/65 border border-red-200 dark:border-rose-700/60 text-xs sm:text-sm text-red-800 dark:text-rose-200"
                >
                  <AlertCircle className="w-4 h-4 text-red-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="login-role-target"
                  className="block text-xs font-semibold text-slate-700 dark:text-sky-200 mb-1.5"
                >
                  Pilih Login Sebagai
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-slate-400 dark:text-sky-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    id="login-role-target"
                    value={selectedTarget}
                    onChange={(e) => handleTargetChange(e.target.value)}
                    className="w-full min-h-[46px] rounded-xl border border-slate-300 dark:border-[#224E94] bg-white dark:bg-[#0E2854] pl-10 pr-3 text-sm font-medium text-slate-900 dark:text-[#EFF6FF] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B3D70] dark:focus-visible:ring-sky-400"
                  >
                    <option value="ADMIN_UTAMA">
                      Admin Utama / Posko Pusat (Semua {tpsConfigs.length} TPS)
                    </option>
                    {loginTargetOptions.map((opt) => (
                      <option key={opt.value} value={opt.value} disabled={!opt.aktif}>
                        {opt.label} ({opt.username}){!opt.aktif ? ' — Nonaktif' : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-sky-300/80 mt-1.5">
                  {selectedTarget === 'ADMIN_UTAMA' || selectedTarget === 'acc-cakades'
                    ? 'Akses penuh ke seluruh menu, laporan, DPT 2027, dan semua wilayah TPS.'
                    : 'Akses operator input data pemilih (DPT 2027 & Data Pemilih lintas TPS).'}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="login-user"
                    className="block text-xs font-semibold text-slate-700 dark:text-sky-200 mb-1.5"
                  >
                    Username Akun
                  </label>
                  <div className="relative">
                    <Users className="w-4 h-4 text-slate-400 dark:text-sky-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      ref={userInputRef}
                      id="login-user"
                      type="text"
                      required
                      autoFocus={!inviteParams?.matched}
                      value={username}
                      onChange={(e) => {
                        setUsername(e.target.value);
                        setErrorMsg(null);
                      }}
                      placeholder="Contoh: admin.input1"
                      className="w-full min-h-[46px] rounded-xl border border-slate-300 dark:border-[#224E94] bg-white dark:bg-[#0E2854] pl-10 pr-3 text-sm text-slate-900 dark:text-[#EFF6FF] dark:placeholder:text-sky-400/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B3D70] dark:focus-visible:ring-sky-400"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="login-pin"
                    className="block text-xs font-semibold text-slate-700 dark:text-sky-200 mb-1.5"
                  >
                    PIN Akses
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 dark:text-sky-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      ref={pinInputRef}
                      id="login-pin"
                      type="password"
                      required
                      autoFocus={Boolean(inviteParams?.matched)}
                      value={pin}
                      onChange={(e) => {
                        setPin(e.target.value);
                        setErrorMsg(null);
                      }}
                      placeholder="Masukkan PIN"
                      className="w-full min-h-[46px] rounded-xl border border-slate-300 dark:border-[#224E94] bg-white dark:bg-[#0E2854] pl-10 pr-3 text-sm font-mono text-slate-900 dark:text-[#EFF6FF] dark:placeholder:text-sky-400/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B3D70] dark:focus-visible:ring-sky-400"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={Boolean(onSignInGoogle && !firebaseUser) || authAccessDenied}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0B3D70] to-[#08695B] dark:from-[#1D4ED8] dark:to-[#0284C7] text-white text-sm font-bold hover:opacity-95 transition-opacity shadow-sm disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <LogIn className="w-4 h-4" />
                <span>Masuk</span>
              </button>
            </form>

            {(allowEVoting && onOpenEVoting) || (!isInstalled && onOpenInstallApk) ? (
              <div className="pt-4 border-t border-slate-200 dark:border-[#1B3E78] space-y-2.5">
                {allowEVoting && onOpenEVoting && (
                  <button
                    type="button"
                    onClick={onOpenEVoting}
                    className="w-full min-h-[44px] px-4 py-2 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 dark:bg-blue-600 text-white text-xs sm:text-sm font-bold hover:bg-emerald-700 dark:hover:bg-blue-500 transition-colors"
                  >
                    <Vote className="w-4 h-4" />
                    <span>Buka Bilik E-Voting</span>
                  </button>
                )}

                {!isInstalled && onOpenInstallApk && (
                  <button
                    type="button"
                    onClick={onOpenInstallApk}
                    className="w-full min-h-[44px] px-4 py-2 inline-flex items-center justify-center gap-2 rounded-xl border border-sky-200 dark:border-[#224E94] bg-[#F5F9FC] dark:bg-[#0E2854] text-[#0B3D70] dark:text-sky-100 text-xs sm:text-sm font-bold hover:bg-sky-50 dark:hover:bg-[#173F80] transition-colors"
                  >
                    <Download className="w-4 h-4 text-emerald-600 dark:text-sky-400" />
                    <span>Install Aplikasi di HP (Link APK)</span>
                  </button>
                )}
              </div>
            ) : null}
          </div>
        </section>
      </div>
    </div>
  );
};
