import React, { useState } from 'react';
import { BellRing, CheckCheck, Send, ShieldAlert, X } from 'lucide-react';
import { PushNotificationItem, UserRole } from '../types/campaign';
import { formatRelativeTimeID } from '../utils/notifications';
import { isFullAccessRole } from '../utils/permissions';

interface PushNotificationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: PushNotificationItem[];
  onMarkAllRead: () => void;
  pushPermission: NotificationPermission | 'unsupported';
  onEnablePush: () => Promise<void>;
  onSendBroadcast: (judul: string, pesan: string) => void;
  currentRole: UserRole;
}

export const PushNotificationDrawer: React.FC<PushNotificationDrawerProps> = ({
  isOpen,
  onClose,
  notifications,
  onMarkAllRead,
  pushPermission,
  onEnablePush,
  onSendBroadcast,
  currentRole,
}) => {
  const [judul, setJudul] = useState('');
  const [pesan, setPesan] = useState('');
  const [showComposer, setShowComposer] = useState(false);

  if (!isOpen) return null;

  const canBroadcast = isFullAccessRole(currentRole);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!judul.trim() || !pesan.trim()) return;
    onSendBroadcast(judul.trim(), pesan.trim());
    setJudul('');
    setPesan('');
    setShowComposer(false);
  };

  const categoryLabel = (kat: PushNotificationItem['kategori']) => {
    switch (kat) {
      case 'real-count':
        return 'Real Count TPS';
      case 'agenda':
        return 'Agenda Kampanye';
      case 'pemilih':
        return 'Pendataan Pemilih';
      case 'siaran':
        return 'Siaran Resmi Posko';
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 dark:bg-black/75 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Pusat Notifikasi Push Real-Time"
    >
      <div className="w-full max-w-md bg-white dark:bg-[#091C3D] h-full flex flex-col border-l border-sky-100 dark:border-[#1B3E78] shadow-2xl">
        {/* Top bar */}
        <div className="px-5 py-4 bg-gradient-to-r from-[#093461] to-[#08695B] dark:from-[#05142E] dark:to-[#0E3573] text-white flex items-center justify-between gap-4 shrink-0 border-b border-transparent dark:border-[#1B3E78]">
          <div>
            <h2 className="font-display text-base font-bold">Pusat Notifikasi Real-Time</h2>
            <p className="text-xs text-sky-100 dark:text-sky-200/85 mt-0.5">
              Pembaruan langsung untuk tim &amp; warga Desa Wakan
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel notifikasi"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Web Push Permission Status */}
        <div className="px-5 py-3.5 bg-[#F5F9FC] dark:bg-[#0E2854] border-b border-sky-100 dark:border-[#1B3E78] flex flex-col gap-2.5 shrink-0">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <BellRing className="w-4 h-4 text-[#0B3D70] dark:text-sky-300 shrink-0" />
              <div className="text-xs">
                <p className="font-semibold text-slate-900 dark:text-[#EFF6FF]">
                  {pushPermission === 'granted'
                    ? 'Push Notifikasi Perangkat Aktif'
                    : pushPermission === 'denied'
                    ? 'Izin Push Diblokir Browser'
                    : pushPermission === 'unsupported'
                    ? 'Notifikasi In-App Real-Time Aktif'
                    : 'Aktifkan Push Notifikasi Perangkat'}
                </p>
                <p className="text-slate-600 dark:text-sky-200/80">
                  {pushPermission === 'granted'
                    ? 'Setiap update TPS & siaran muncul otomatis di layar HP.'
                    : 'Terima pemberitahuan langsung saat hasil TPS atau agenda masuk.'}
                </p>
              </div>
            </div>
            {pushPermission === 'default' && (
              <button
                type="button"
                onClick={onEnablePush}
                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-emerald-600 dark:bg-blue-600 text-white text-xs font-semibold hover:bg-emerald-700 dark:hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0"
              >
                Aktifkan
              </button>
            )}
          </div>

          {pushPermission === 'denied' && (
            <div className="flex items-center gap-2 text-xs text-sky-900 dark:text-sky-200 bg-sky-50 dark:bg-[#102E60] border border-sky-200 dark:border-blue-700/60 rounded-lg px-3 py-2">
              <ShieldAlert className="w-4 h-4 shrink-0 text-[#0B4A82] dark:text-sky-300" />
              <span>Buka pengaturan situs di browser untuk mengizinkan notifikasi perangkat.</span>
            </div>
          )}

          {/* Action Row */}
          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={onMarkAllRead}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-sky-200 hover:text-[#0B3D70] dark:hover:text-white py-1"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              Tandai Semua Dibaca
            </button>

            {canBroadcast && (
              <button
                type="button"
                onClick={() => setShowComposer((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B3D70] dark:bg-blue-600 text-white text-xs font-semibold hover:bg-[#12508C] dark:hover:bg-blue-500 transition-colors whitespace-nowrap"
              >
                <Send className="w-3.5 h-3.5" />
                {showComposer ? 'Tutup Form Siaran' : 'Kirim Siaran Push'}
              </button>
            )}
          </div>
        </div>

        {/* Broadcast Composer */}
        {showComposer && canBroadcast && (
          <form
            onSubmit={handleSubmit}
            className="px-5 py-4 bg-gradient-to-r from-sky-50 to-emerald-50/70 dark:from-[#0A1F44] dark:to-[#102E60] border-b border-sky-200 dark:border-[#224E94] space-y-3 shrink-0"
          >
            <p className="text-xs font-semibold text-[#0B3D70] dark:text-[#EFF6FF]">
              Kirim Pengumuman Push ke Warga &amp; Relawan
            </p>
            <div>
              <label htmlFor="push-judul" className="block text-xs font-medium text-slate-700 dark:text-sky-200 mb-1">
                Judul Pengumuman
              </label>
              <input
                id="push-judul"
                type="text"
                required
                value={judul}
                onChange={(e) => setJudul(e.target.value)}
                placeholder="Contoh: Jadwal Kerja Bakti Irigasi Wakan Timur"
                className="w-full rounded-lg border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#091C3D] px-3 py-2 text-sm text-slate-900 dark:text-[#EFF6FF] dark:placeholder:text-sky-400/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A82] dark:focus-visible:ring-sky-500"
              />
            </div>
            <div>
              <label htmlFor="push-pesan" className="block text-xs font-medium text-slate-700 dark:text-sky-200 mb-1">
                Isi Pesan Singkat
              </label>
              <textarea
                id="push-pesan"
                rows={2}
                required
                value={pesan}
                onChange={(e) => setPesan(e.target.value)}
                placeholder="Tulis informasi resmi yang jelas untuk warga desa..."
                className="w-full rounded-lg border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#091C3D] px-3 py-2 text-sm text-slate-900 dark:text-[#EFF6FF] dark:placeholder:text-sky-400/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A82] dark:focus-visible:ring-sky-500"
              />
            </div>
            <button
              type="submit"
              className="w-full min-h-[42px] rounded-lg bg-emerald-600 dark:bg-blue-600 text-white text-sm font-semibold hover:bg-emerald-700 dark:hover:bg-blue-500 transition-colors"
            >
              Siarkan Sekarang
            </button>
          </form>
        )}

        {/* Notifications List */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-[#1B3E78]/70">
          {notifications.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-sky-300/80">
              Belum ada notifikasi pembaruan.
            </div>
          ) : (
            notifications.map((item) => (
              <div
                key={item.id}
                className={`px-5 py-4 transition-colors ${
                  item.dibaca
                    ? 'bg-white dark:bg-[#091C3D]'
                    : 'bg-emerald-50/40 dark:bg-blue-950/60'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-sky-300/80 mb-1">
                  <span className="font-semibold text-[#0B3D70] dark:text-sky-300">
                    {categoryLabel(item.kategori)}
                  </span>
                  <span className="tabular-nums">{formatRelativeTimeID(item.waktu)}</span>
                </div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-[#EFF6FF] leading-snug">{item.judul}</h3>
                <p className="text-xs text-slate-600 dark:text-sky-200/85 mt-1 leading-relaxed">{item.pesan}</p>
                <p className="text-[11px] text-slate-500 dark:text-sky-400/80 mt-2">Oleh: {item.pengirim}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
