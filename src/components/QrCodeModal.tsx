import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, QrCode, ShieldCheck, X, Zap } from 'lucide-react';
import { TeamAccount } from '../types/campaign';
import { buildTeamInviteLink, getShortTeamCode } from '../utils/notifications';
import { isFullAccessRole } from '../utils/permissions';

interface QrCodeModalProps {
  account: TeamAccount | null;
  baseUrl: string;
  dusuns?: string[];
  defaultAutoLogin: boolean;
  onClose: () => void;
}

export const QrCodeModal: React.FC<QrCodeModalProps> = ({
  account,
  baseUrl,
  dusuns,
  defaultAutoLogin,
  onClose,
}) => {
  const [autoLogin, setAutoLogin] = useState(defaultAutoLogin);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setAutoLogin(defaultAutoLogin);
  }, [defaultAutoLogin, account?.id]);

  const isFieldTeam = Boolean(account && !isFullAccessRole(account.peran));
  const effectiveAuto = isFieldTeam && autoLogin;

  const targetUrl = account
    ? buildTeamInviteLink(baseUrl, account.username, {
        pin: account.pin,
        autoLogin: effectiveAuto,
        peran: account.peran,
      })
    : '';

  useEffect(() => {
    if (!targetUrl) return;
    let active = true;
    QRCode.toDataURL(targetUrl, {
      width: 480,
      margin: 2,
      color: {
        dark: '#0B3D70',
        light: '#FFFFFF',
      },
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
  }, [targetUrl]);

  if (!account) return null;

  const shortCode = getShortTeamCode(account.username);
  const wilayahLabel =
    account.assignedTps === 'SEMUA'
      ? 'Posko Induk Pusat (Akses Penuh)'
      : `${account.assignedTps}${dusuns?.length ? ` · ${dusuns.join(' & ')}` : ''}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(targetUrl);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = targetUrl;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadCard = () => {
    if (!qrDataUrl) return;
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 780;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // White card background
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Blue-to-green top header
      const grad = ctx.createLinearGradient(0, 0, canvas.width, 130);
      grad.addColorStop(0, '#093461');
      grad.addColorStop(1, '#08695B');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, 130);

      ctx.fillStyle = '#7DD3FC';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PILKADESGASPOLLWAKAN2027 · CALON NO. 03', 320, 46);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 28px sans-serif';
      ctx.fillText(account.namaTim, 320, 88);

      ctx.fillStyle = '#E0F2FE';
      ctx.font = '18px sans-serif';
      ctx.fillText(wilayahLabel, 320, 116);

      // QR Code
      ctx.drawImage(img, 100, 155, 440, 440);

      // Footer info
      ctx.fillStyle = '#0B3D70';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText(`Koordinator: ${account.namaKetua}`, 320, 635);

      ctx.fillStyle = '#047857';
      ctx.font = 'bold 19px monospace';
      ctx.fillText(
        effectiveAuto
          ? `Scan QR untuk Masuk Langsung 1-Klik (${shortCode})`
          : `User: ${account.username} | PIN: ${account.pin}`,
        320,
        672
      );

      ctx.fillStyle = '#475569';
      ctx.font = '14px monospace';
      ctx.fillText(
        targetUrl.length > 68 ? `${targetUrl.slice(0, 65)}...` : targetUrl,
        320,
        712
      );

      ctx.fillStyle = '#94A3B8';
      ctx.font = '13px sans-serif';
      ctx.fillText('Arahkan kamera HP / Google Lens ke QR Code untuk membuka aplikasi', 320, 746);

      const pngUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = pngUrl;
      link.download = `QR-Login-${shortCode}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    };
    img.src = qrDataUrl;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 dark:bg-black/75 backdrop-blur-xs sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`QR Code Login ${account.namaTim}`}
    >
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-2xl overflow-hidden">
        <div className="px-5 py-4 bg-gradient-to-r from-[#093461] to-[#08695B] dark:from-[#05142E] dark:to-[#0E3573] text-white flex items-center justify-between gap-3 border-b border-transparent dark:border-[#1B3E78]">
          <div className="flex items-center gap-2.5 min-w-0">
            <QrCode className="w-5 h-5 text-emerald-300 dark:text-sky-300 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold truncate">
                QR Akses Cepat Tim
              </h2>
              <p className="text-[11px] text-emerald-200 dark:text-sky-200 truncate">{wilayahLabel}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup QR Code"
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg hover:bg-white/15"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="text-center">
            <p className="font-display text-base font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
              {account.namaTim}
            </p>
            <p className="text-xs text-slate-600 dark:text-sky-200/85 mt-0.5">
              Ketua: <strong>{account.namaKetua}</strong> · Kode:{' '}
              <code className="font-mono bg-sky-50 dark:bg-[#0E2854] text-[#0B3D70] dark:text-sky-300 px-1.5 py-0.5 rounded border border-transparent dark:border-[#224E94]">
                ?t={shortCode}
              </code>
            </p>
          </div>

          {isFieldTeam && (
            <label className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 dark:border-blue-700/60 bg-emerald-50/70 dark:bg-blue-950/60 px-3.5 py-2.5 cursor-pointer select-none">
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-emerald-700 dark:text-sky-300 shrink-0" />
                <div className="text-xs">
                  <p className="font-bold text-emerald-950 dark:text-sky-100">Masuk Langsung 1-Klik</p>
                  <p className="text-[11px] text-emerald-800 dark:text-sky-300/90">
                    Scan QR langsung masuk ke {account.assignedTps} tanpa ketik PIN
                  </p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={autoLogin}
                onChange={(e) => setAutoLogin(e.target.checked)}
                className="w-4 h-4 rounded border-emerald-400 text-emerald-700"
              />
            </label>
          )}

          {!isFieldTeam && (
            <div className="flex items-center gap-2 rounded-xl border border-sky-200 dark:border-blue-700/60 bg-sky-50 dark:bg-[#102E60] px-3.5 py-2 text-xs text-sky-900 dark:text-sky-200">
              <ShieldCheck className="w-4 h-4 text-[#0B4A82] dark:text-sky-300 shrink-0" />
              <span>Akun Calon Kades &amp; Admin Pusat tetap mewajibkan PIN saat login demi keamanan.</span>
            </div>
          )}

          <div className="flex justify-center">
            <div className="p-3 rounded-2xl border-2 border-sky-100 dark:border-[#224E94] bg-white shadow-inner">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`QR Code untuk ${account.namaTim}`}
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
            <p className="text-[10px] font-semibold text-slate-500 dark:text-sky-300/80 mb-0.5">
              Link Singkat:
            </p>
            <p className="font-mono text-[11px] text-[#0B3D70] dark:text-sky-200 break-all select-all">
              {targetUrl}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleCopy}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-sky-200 dark:border-[#285DAD] bg-white dark:bg-[#0E2854] text-xs sm:text-sm font-semibold text-[#0B3D70] dark:text-sky-100 hover:bg-sky-50 dark:hover:bg-[#13356E]"
            >
              {copied ? (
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
              onClick={handleDownloadCard}
              disabled={!qrDataUrl}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0B4A82] to-[#059669] dark:from-blue-600 dark:to-sky-700 text-white text-xs sm:text-sm font-semibold hover:from-[#093461] hover:to-[#047857] disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              <span>Unduh Kartu QR</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
