import React, { useState } from 'react';
import {
  AlertCircle,
  KeyRound,
  LogIn,
  MapPin,
  Users,
  X,
} from 'lucide-react';
import { TeamAccount, TpsConfig } from '../types/campaign';

interface QuickLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  accounts: TeamAccount[];
  tpsConfigs: TpsConfig[];
  currentAccount: TeamAccount;
  onLoginSuccess: (account: TeamAccount, selectedTps: string | 'SEMUA') => void;
}

export const QuickLoginModal: React.FC<QuickLoginModalProps> = ({
  isOpen,
  onClose,
  accounts,
  tpsConfigs,
  currentAccount,
  onLoginSuccess,
}) => {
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
          ? 'Calon Kades — Akses Penuh'
          : matched?.namaKetua || item.label,
        username: matched?.username || item.username,
        aktif: matched ? matched.aktif : true,
      };
    });
  }, [accounts]);

  const [selectedTarget, setSelectedTarget] = useState<string>('ADMIN_UTAMA');
  const [username, setUsername] = useState('');
  const [pin, setPin] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const pinInputRef = React.useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const handleTargetChange = (value: string) => {
    setSelectedTarget(value);
    setErrorMsg(null);
    const matchedOpt = loginTargetOptions.find((o) => o.value === value);
    if (matchedOpt) {
      setUsername(matchedOpt.username);
      setPin('');
      window.setTimeout(() => pinInputRef.current?.focus(), 20);
    } else {
      const wasPreset = loginTargetOptions.some(
        (o) => o.username.toLowerCase() === username.trim().toLowerCase()
      );
      if (wasPreset) setUsername('');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const normUser = username.trim().toLowerCase();
    const account = accounts.find((a) => a.username.toLowerCase() === normUser);

    if (!account) {
      setErrorMsg('Username atau kode akun tidak ditemukan.');
      return;
    }
    if (!account.aktif) {
      setErrorMsg(`Akun "${account.namaTim}" sedang dinonaktifkan oleh Admin Pusat.`);
      return;
    }
    if (account.pin !== pin.trim()) {
      setErrorMsg('PIN akses tidak sesuai. Periksa kembali PIN akun Anda.');
      return;
    }

    setErrorMsg(null);
    setUsername('');
    setPin('');
    setSelectedTarget('ADMIN_UTAMA');
    onLoginSuccess(account, account.assignedTps);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 dark:bg-black/75 backdrop-blur-xs sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Login atau Ganti Akun Tim"
    >
      <div className="w-full sm:max-w-lg max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#091C3D] border border-slate-200 dark:border-[#1B3E78] shadow-2xl overflow-hidden">
        <div className="px-5 py-4 bg-gradient-to-r from-[#093461] to-[#08695B] dark:from-[#05142E] dark:to-[#0E3573] text-white flex items-center justify-between gap-3 shrink-0 border-b border-transparent dark:border-[#1B3E78]">
          <div className="flex items-center gap-2.5">
            <LogIn className="w-5 h-5 text-emerald-300 dark:text-sky-300 shrink-0" />
            <div>
              <h2 className="font-display text-base font-bold">
                Login / Ganti Akun Tim
              </h2>
              <p className="text-[11px] text-sky-100 dark:text-sky-200/85">
                Saat ini masuk sebagai: <strong className="text-emerald-300 dark:text-sky-300">{currentAccount.namaTim}</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal login"
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg hover:bg-white/15"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-2 p-3 rounded-xl bg-red-50 dark:bg-rose-950/70 border border-red-200 dark:border-rose-700/60 text-xs text-red-800 dark:text-rose-200"
              >
                <AlertCircle className="w-4 h-4 text-red-600 dark:text-rose-400 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div>
              <label htmlFor="ql-target" className="block text-xs font-semibold text-slate-700 dark:text-sky-200 mb-1">
                Pilih Login Sebagai
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-slate-400 dark:text-sky-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  id="ql-target"
                  value={selectedTarget}
                  onChange={(e) => handleTargetChange(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-[#224E94] bg-white dark:bg-[#0E2854] pl-9 pr-3 text-xs sm:text-sm font-medium text-slate-900 dark:text-[#EFF6FF]"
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
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="ql-user" className="block text-xs font-semibold text-slate-700 dark:text-sky-200 mb-1">
                  Username Akun
                </label>
                <div className="relative">
                  <Users className="w-4 h-4 text-slate-400 dark:text-sky-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="ql-user"
                    type="text"
                    required
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      setErrorMsg(null);
                    }}
                    placeholder="Contoh: admin.input1"
                    className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-[#224E94] dark:bg-[#0E2854] dark:text-[#EFF6FF] dark:placeholder:text-sky-400/60 pl-9 pr-3 text-sm"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="ql-pin" className="block text-xs font-semibold text-slate-700 dark:text-sky-200 mb-1">
                  PIN Akses
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 dark:text-sky-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    ref={pinInputRef}
                    id="ql-pin"
                    type="password"
                    required
                    value={pin}
                    onChange={(e) => {
                      setPin(e.target.value);
                      setErrorMsg(null);
                    }}
                    placeholder="Masukkan PIN"
                    className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-[#224E94] dark:bg-[#0E2854] dark:text-[#EFF6FF] dark:placeholder:text-sky-400/60 pl-9 pr-3 text-sm font-mono"
                  />
                </div>
              </div>
            </div>

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 min-h-[44px] rounded-xl border border-slate-300 dark:border-[#285DAD] dark:bg-[#0E2854] text-sm font-semibold text-slate-700 dark:text-sky-100 hover:bg-slate-50 dark:hover:bg-[#13356E]"
              >
                Batal
              </button>
              <button
                type="submit"
                className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0B3D70] to-[#08695B] dark:from-blue-600 dark:to-sky-700 text-white text-sm font-bold hover:opacity-95"
              >
                <LogIn className="w-4 h-4" />
                Login Akun Ini
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
