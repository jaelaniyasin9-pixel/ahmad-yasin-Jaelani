import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  LogIn,
  MessageCircle,
  QrCode,
  Share2,
  Smartphone,
  X,
} from 'lucide-react';
import { APP_BRAND_NAME } from '../data/mockWakanData';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import {
  buildApkInstallLink,
  buildApkInstallWhatsAppUrl,
  getDefaultApkInstallShareUrl,
} from '../utils/notifications';

export const ApkQrModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  url: string;
}> = ({ isOpen, onClose, url }) => {
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen || !url) return;
    let active = true;
    QRCode.toDataURL(url, {
      width: 420,
      margin: 2,
      color: { dark: '#0B3D70', light: '#FFFFFF' },
      errorCorrectionLevel: 'M',
    })
      .then((dataUrl) => {
        if (active) setQrDataUrl(dataUrl);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [isOpen, url]);

  if (!isOpen) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = url;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`QR Code Install ${APP_BRAND_NAME}`}
    >
      <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 bg-gradient-to-r from-[#093461] to-[#08695B] dark:from-[#05142E] dark:to-[#0E3573] text-white flex items-center justify-between gap-3 border-b border-transparent dark:border-[#1B3E78]">
          <div>
            <h3 className="font-display text-sm font-bold">QR Install Aplikasi</h3>
            <p className="text-[11px] text-sky-100 dark:text-sky-200/85">Scan kamera HP untuk buka link /apk</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup QR Code"
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-white/15"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 flex flex-col items-center text-center space-y-3.5">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={`QR Code Install ${APP_BRAND_NAME}`}
              className="w-56 h-56 rounded-xl border border-sky-100 dark:border-[#224E94] p-2 bg-white"
            />
          ) : (
            <div className="w-56 h-56 rounded-xl border border-sky-100 dark:border-[#224E94] bg-[#F5F9FC] dark:bg-[#0E2854] flex items-center justify-center text-xs text-slate-500 dark:text-sky-300/80">
              Menyiapkan QR Code...
            </div>
          )}

          <p className="font-mono text-[11px] text-[#0B3D70] dark:text-sky-200 break-all bg-[#F5F9FC] dark:bg-[#0E2854] border border-sky-100 dark:border-[#224E94] rounded-lg px-3 py-2 w-full">
            {url}
          </p>

          <button
            type="button"
            onClick={handleCopy}
            className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0B3D70] dark:bg-blue-600 text-white text-xs font-bold hover:bg-[#093461] dark:hover:bg-blue-500"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? 'Link Tersalin!' : 'Salin Link Install APK'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface ApkInstallModalProps {
  mode?: 'modal' | 'page';
  isOpen?: boolean;
  onClose?: () => void;
  onContinueToApp?: () => void;
}

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg"
    >
      <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
      <span>Mode Offline — Data tersimpan lokal tetap dapat diakses.</span>
    </div>
  );
};

export const ApkInstallModal: React.FC<ApkInstallModalProps> = ({
  mode = 'modal',
  isOpen = true,
  onClose,
  onContinueToApp,
}) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [installUrlInput, setInstallUrlInput] = useState<string>(() =>
    getDefaultApkInstallShareUrl()
  );
  const [copied, setCopied] = useState(false);
  const [installFeedback, setInstallFeedback] = useState<string | null>(null);
  const [showQr, setShowQr] = useState(false);

  if (mode === 'modal' && !isOpen) return null;

  const resolvedInstallLink = buildApkInstallLink(installUrlInput);
  const waShareUrl = buildApkInstallWhatsAppUrl(resolvedInstallLink);
  const appOriginForPwaBuilder = (() => {
    try {
      return new URL(resolvedInstallLink).origin;
    } catch {
      return resolvedInstallLink;
    }
  })();
  const pwaBuilderUrl = `https://www.pwabuilder.com/reportcard?site=${encodeURIComponent(
    appOriginForPwaBuilder
  )}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(resolvedInstallLink);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = resolvedInstallLink;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  };

  const handleTriggerInstall = async () => {
    if (!isInstallable) return;
    const accepted = await install();
    if (accepted) {
      setInstallFeedback(
        'Aplikasi berhasil dipasang! Anda kini dapat membukanya langsung dari layar utama HP.'
      );
    } else {
      setInstallFeedback(
        'Pemasangan dibatalkan. Anda dapat menekan Install lagi atau memakai menu Chrome (⋮ → Install aplikasi).'
      );
    }
  };

  const cardBody = (
    <div className="w-full max-w-xl rounded-3xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-2xl overflow-hidden">
      {/* Top Header */}
      <div className="bg-gradient-to-r from-[#093461] via-[#0B4A82] to-[#08695B] dark:from-[#05142E] dark:via-[#09224D] dark:to-[#0E3573] text-white px-5 py-4 flex items-center justify-between gap-3 border-b border-transparent dark:border-[#1B3E78]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-12 h-12 rounded-2xl bg-white p-1.5 shrink-0 flex items-center justify-center shadow-sm">
            <img
              src="/pwa-192x192.png"
              alt={APP_BRAND_NAME}
              className="w-full h-full object-contain rounded-lg"
            />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-emerald-300 dark:text-sky-300 uppercase tracking-wide">
              Aplikasi Mobile Android &amp; iOS
            </p>
            <h2 className="font-display text-base sm:text-lg font-bold truncate">
              Install {APP_BRAND_NAME}
            </h2>
          </div>
        </div>
        {mode === 'modal' && onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela install aplikasi"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-white/15 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      <div className="p-5 sm:p-6 space-y-5 max-h-[82vh] overflow-y-auto">
        {installFeedback && (
          <div className="rounded-xl bg-emerald-50 dark:bg-blue-950/75 border border-emerald-200 dark:border-blue-700/60 px-4 py-3 text-xs sm:text-sm text-emerald-900 dark:text-sky-200 flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-sky-300 shrink-0 mt-0.5" />
            <span>{installFeedback}</span>
          </div>
        )}

        {/* Section 1: Direct Install (WebAPK) */}
        <div className="rounded-2xl bg-[#F5F9FC] dark:bg-[#0E2854] border border-sky-100 dark:border-[#224E94] p-4 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="font-display text-sm font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
                1. Install Langsung ke HP (WebAPK)
              </h3>
              <p className="text-xs text-slate-600 dark:text-sky-200/85 mt-0.5">
                Terpasang seperti aplikasi Android/iPhone dengan ikon layar utama &amp; layar penuh tanpa bilah browser.
              </p>
            </div>
            <Smartphone className="w-5 h-5 text-emerald-600 dark:text-sky-400 shrink-0" />
          </div>

          {isInstalled ? (
            <div className="rounded-xl bg-emerald-50 dark:bg-blue-950/75 border border-emerald-200 dark:border-blue-700/60 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 dark:text-sky-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-sky-300 shrink-0" />
              <span>Aplikasi sudah terpasang di perangkat ini.</span>
            </div>
          ) : isInstallable ? (
            <button
              type="button"
              onClick={handleTriggerInstall}
              className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0B4A82] to-[#059669] dark:from-blue-600 dark:to-sky-700 text-white text-sm font-bold hover:opacity-95 transition-opacity shadow-sm"
            >
              <Download className="w-4 h-4" />
              <span>Install Aplikasi Sekarang</span>
            </button>
          ) : isIOS ? (
            <div className="rounded-xl bg-white dark:bg-[#091C3D] border border-sky-200 dark:border-[#224E94] p-3.5 text-xs text-slate-700 dark:text-sky-100 space-y-1.5">
              <p className="font-bold text-[#0B3D70] dark:text-[#EFF6FF]">Cara Install di iPhone / iPad (Safari):</p>
              <ol className="list-decimal list-inside space-y-1">
                <li>
                  Ketuk ikon <strong>Bagikan (Share)</strong> di bilah bawah/atas Safari.
                </li>
                <li>
                  Gulir ke bawah lalu pilih <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong>.
                </li>
                <li>
                  Ketuk <strong>Tambah (Add)</strong> di pojok kanan atas.
                </li>
              </ol>
            </div>
          ) : (
            <div className="rounded-xl bg-white dark:bg-[#091C3D] border border-sky-200 dark:border-[#224E94] p-3.5 text-xs text-slate-700 dark:text-sky-100 space-y-2">
              <p className="font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
                {isAndroid
                  ? 'Cara Install di Chrome Android (2 Ketukan):'
                  : 'Cara Install Langsung di Browser HP / Desktop:'}
              </p>
              <ol className="list-decimal list-inside space-y-1">
                <li>
                  Pastikan link dibuka langsung di <strong>Google Chrome</strong> (bukan browser pratinjau WhatsApp).
                </li>
                <li>
                  Ketuk ikon titik tiga <strong>(⋮)</strong> di pojok kanan atas Chrome.
                </li>
                <li>
                  Pilih <strong>Install aplikasi</strong> atau <strong>Tambahkan ke layar utama</strong>, lalu ketuk <strong>Install</strong>.
                </li>
              </ol>
              <a
                href={resolvedInstallLink}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 inline-flex items-center gap-1.5 text-xs font-bold text-[#0B4A82] dark:text-sky-300 hover:underline"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Buka Halaman Install di Tab Browser Baru
              </a>
            </div>
          )}
        </div>

        {/* Section 2: Shareable Link APK */}
        <div className="rounded-2xl bg-white dark:bg-[#0E2854] border border-sky-100 dark:border-[#224E94] p-4 space-y-3">
          <div>
            <h3 className="font-display text-sm font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
              2. Bagikan Link Install APK ke Tim &amp; Relawan
            </h3>
            <p className="text-xs text-slate-600 dark:text-sky-200/85 mt-0.5">
              Kirim link khusus <strong>/apk</strong> via WhatsApp atau QR Code agar relawan tinggal klik dan pasang di HP masing-masing.
            </p>
          </div>

          <div>
            <label htmlFor="apk-share-url" className="block text-[11px] font-semibold text-slate-600 dark:text-sky-200 mb-1">
              Alamat Link Install Aplikasi
            </label>
            <input
              id="apk-share-url"
              type="url"
              value={installUrlInput}
              onChange={(e) => setInstallUrlInput(e.target.value)}
              className="w-full min-h-[40px] rounded-xl border border-sky-200 dark:border-[#285DAD] px-3 text-xs font-mono text-[#0B3D70] dark:text-[#EFF6FF] bg-[#F5F9FC] dark:bg-[#091C3D] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A82] dark:focus-visible:ring-sky-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#0B3D70] dark:bg-blue-700 text-white text-xs font-bold hover:bg-[#093461] dark:hover:bg-blue-600 transition-colors"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? 'Link Tersalin!' : 'Salin Link APK'}</span>
            </button>

            <a
              href={waShareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 dark:bg-blue-600 text-white text-xs font-bold hover:bg-emerald-700 dark:hover:bg-blue-500 transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Kirim ke WhatsApp</span>
            </a>

            <button
              type="button"
              onClick={() => setShowQr(true)}
              className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-sky-200 dark:border-[#285DAD] bg-white dark:bg-[#091C3D] text-[#0B3D70] dark:text-sky-100 text-xs font-bold hover:bg-sky-50 dark:hover:bg-[#13356E] transition-colors"
            >
              <QrCode className="w-4 h-4" />
              <span>QR Code APK</span>
            </button>
          </div>
        </div>

        {/* Section 3: Generate Standalone .apk File */}
        <div className="rounded-2xl bg-sky-50/70 dark:bg-[#102E60] border border-sky-200 dark:border-blue-700/60 p-4 space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
                3. Unduh Paket File .APK Android (Opsional via PWABuilder)
              </h3>
              <p className="text-xs text-slate-600 dark:text-sky-200/85 mt-0.5 leading-relaxed">
                Jika Anda membutuhkan file installer <strong>.apk</strong> siap kirim manual, paket Android dapat dibuat otomatis dari URL publik aplikasi ini melalui PWABuilder.
              </p>
            </div>
            <Share2 className="w-4 h-4 text-[#0B4A82] dark:text-sky-300 shrink-0 mt-0.5" />
          </div>

          <a
            href={pwaBuilderUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-white dark:bg-[#091C3D] border border-sky-300 dark:border-[#285DAD] text-[#0B3D70] dark:text-sky-100 text-xs font-bold hover:bg-sky-100/70 dark:hover:bg-[#13356E] transition-colors"
          >
            <Download className="w-4 h-4 text-emerald-600 dark:text-sky-400" />
            <span>Buat File .APK di PWABuilder</span>
            <ExternalLink className="w-3.5 h-3.5 text-slate-400 dark:text-sky-400" />
          </a>
        </div>

        {mode === 'page' && onContinueToApp && (
          <button
            type="button"
            onClick={onContinueToApp}
            className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#0B3D70] dark:bg-blue-600 text-white text-sm font-bold hover:bg-[#093461] dark:hover:bg-blue-500 transition-colors"
          >
            <LogIn className="w-4 h-4" />
            <span>Lanjut Masuk ke Aplikasi</span>
          </button>
        )}
      </div>

      <ApkQrModal
        isOpen={showQr}
        onClose={() => setShowQr(false)}
        url={resolvedInstallLink}
      />
    </div>
  );

  if (mode === 'page') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#F3F8FC] via-white to-emerald-50/40 dark:from-[#040E21] dark:via-[#05142E] dark:to-[#091C3D] flex items-center justify-center p-4 sm:p-6">
        {cardBody}
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-xs sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Install Aplikasi ${APP_BRAND_NAME}`}
    >
      {cardBody}
    </div>
  );
};
