import { UserRole } from '../types/campaign';
import { isFullAccessRole } from './permissions';

export async function registerCampaignServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  try {
    const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    return reg;
  } catch {
    return null;
  }
}

export async function requestPushPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'granted') {
    return 'granted';
  }
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return 'denied';
  }
}

export async function triggerBrowserPushNotification(
  title: string,
  body: string,
  tag = 'pilkades-gaspoll-wakan'
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }

  const iconUrl = '/assets/aistudio/Logo_Kampanye_Pilkades_Gaspoll_54f5b199.png';

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, {
          body,
          icon: iconUrl,
          badge: iconUrl,
          tag,
        });
        return true;
      }
    }
    new Notification(title, {
      body,
      icon: iconUrl,
      tag,
    });
    return true;
  } catch {
    return false;
  }
}

export function formatRelativeTimeID(isoString: string | null): string {
  if (!isoString) return 'Belum diperbarui';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Baru saja';

  const now = Date.now();
  const diffMs = now - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);

  if (diffMins < 1) return 'Baru saja';
  if (diffMins < 60) return `${diffMins} menit lalu`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours} jam lalu`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Kemarin';
  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatNumberID(val: number): string {
  return new Intl.NumberFormat('id-ID').format(val);
}

export function buildWhatsAppLink(phone: string, nama: string, jabatan: string): string {
  const cleanPhone = phone.replace(/[^0-9]/g, '');
  const normalized = cleanPhone.startsWith('0') ? `62${cleanPhone.slice(1)}` : cleanPhone;
  const message = encodeURIComponent(
    `Assalamualaikum ${nama} (${jabatan}), mohon koordinasi update laporan lapangan Tim Pemenangan Desa Wakan 2027.`
  );
  return `https://wa.me/${normalized}?text=${message}`;
}

export const APP_LINK_SLUG = 'PilkadesGaspollWakan2027';

export const SHARED_APP_URL =
  `https://ais-pre-o5fjd32ntugzm3wopjkzyq-536870179434.asia-east1.run.app/${APP_LINK_SLUG}`;

export function getDefaultShareBaseUrl(): string {
  if (typeof window === 'undefined') return SHARED_APP_URL;
  const origin = window.location.origin;
  if (origin.includes('ais-dev-') || origin.includes('localhost') || origin.includes('127.0.0.1')) {
    return SHARED_APP_URL;
  }
  return `${origin}/${APP_LINK_SLUG}`;
}

export function getShortTeamCode(username: string): string {
  const clean = username.trim().toLowerCase();
  if (clean === 'admin.wakan') return 'admin';
  if (clean === 'calon.kades') return 'cakades';
  if (clean.startsWith('tim.')) return clean.slice(4);
  return clean;
}

export interface ResolvedInviteLink {
  code: string;
  tpsParam: string;
  pinParam: string;
  matchedAccount?: {
    id: string;
    username: string;
    namaTim: string;
    namaKetua: string;
    pin: string;
    peran: UserRole;
    assignedTps: string | 'SEMUA';
    aktif: boolean;
  };
  autoLoginReady: boolean;
}

export function resolveInviteFromLocation<
  T extends {
    id: string;
    username: string;
    namaTim: string;
    namaKetua: string;
    pin: string;
    peran: UserRole;
    assignedTps: string | 'SEMUA';
    aktif: boolean;
  }
>(accounts: T[]): ResolvedInviteLink | null {
  if (typeof window === 'undefined') return null;

  const sp = new URLSearchParams(window.location.search);
  let code = (sp.get('t') || sp.get('tim') || '').trim();
  const tpsParam = (sp.get('tps') || '').trim();
  const pinParam = (sp.get('k') || sp.get('pin') || '').trim();

  if (!code && window.location.hash) {
    const rawHash = window.location.hash.replace(/^#\/?/, '').trim();
    if (
      rawHash &&
      !rawHash.includes('=') &&
      rawHash.toLowerCase() !== APP_LINK_SLUG.toLowerCase() &&
      rawHash.toLowerCase() !== 'simkadeswakan2027'
    ) {
      code = decodeURIComponent(rawHash);
    }
  }

  if (!code && window.location.pathname && window.location.pathname !== '/') {
    let segs = window.location.pathname.split('/').filter(Boolean);
    if (
      segs.length > 0 &&
      (segs[0].toLowerCase() === APP_LINK_SLUG.toLowerCase() ||
        segs[0].toLowerCase() === 'simkadeswakan2027')
    ) {
      segs = segs.slice(1);
    }
    if (segs.length === 2 && segs[0].toLowerCase() === 't') {
      code = decodeURIComponent(segs[1]);
    } else if (
      segs.length === 1 &&
      segs[0] !== 'index.html' &&
      segs[0].toLowerCase() !== 'evotingwakan2027' &&
      segs[0].toLowerCase() !== 'evoting' &&
      segs[0].toLowerCase() !== 'evote' &&
      segs[0].toLowerCase() !== 'apk' &&
      segs[0].toLowerCase() !== 'install'
    ) {
      code = decodeURIComponent(segs[0]);
    }
  }

  if (!code && !tpsParam) return null;

  const norm = code.toLowerCase();
  const normDigits = norm.replace(/[^0-9]/g, '');

  const matchedAccount = code
    ? accounts.find((a) => a.username.toLowerCase() === norm) ||
      accounts.find((a) => getShortTeamCode(a.username).toLowerCase() === norm) ||
      accounts.find((a) => a.username.toLowerCase() === `tim.${norm}`) ||
      accounts.find(
        (a) =>
          a.namaTim.toLowerCase() === norm || a.namaKetua.toLowerCase() === norm
      ) ||
      (normDigits
        ? accounts.find((a) => {
            const tpsDigits = a.assignedTps.replace(/[^0-9]/g, '');
            return (
              a.assignedTps !== 'SEMUA' &&
              tpsDigits.length > 0 &&
              Number(tpsDigits) === Number(normDigits)
            );
          })
        : undefined)
    : undefined;

  const autoLoginReady = Boolean(
    matchedAccount &&
      matchedAccount.aktif &&
      !isFullAccessRole(matchedAccount.peran) &&
      pinParam &&
      matchedAccount.pin === pinParam
  );

  return {
    code,
    tpsParam,
    pinParam,
    matchedAccount,
    autoLoginReady,
  };
}

export function buildTeamInviteLink(
  baseUrl: string,
  username: string,
  options?: {
    pin?: string;
    autoLogin?: boolean;
    peran?: UserRole;
  }
): string {
  const cleanBase = (baseUrl || SHARED_APP_URL).trim().replace(/\/+$/, '');
  const shortCode = getShortTeamCode(username);
  const hasPathSlug = cleanBase.replace(/^https?:\/\//i, '').includes('/');
  const sep = cleanBase.includes('?') ? '&' : hasPathSlug ? '?' : '/?';

  if (
    options?.autoLogin &&
    options.pin &&
    !(options.peran && isFullAccessRole(options.peran))
  ) {
    return `${cleanBase}${sep}t=${encodeURIComponent(shortCode)}&k=${encodeURIComponent(
      options.pin
    )}`;
  }
  return `${cleanBase}${sep}t=${encodeURIComponent(shortCode)}`;
}

export function buildTeamInviteWhatsAppUrl(params: {
  baseUrl: string;
  namaTim: string;
  namaKetua: string;
  username: string;
  pin: string;
  peran?: UserRole;
  assignedTps: string | 'SEMUA';
  dusuns?: string[];
  includePin?: boolean;
  autoLogin?: boolean;
}): string {
  const link = buildTeamInviteLink(params.baseUrl, params.username, {
    pin: params.pin,
    autoLogin: params.autoLogin,
    peran: params.peran,
  });
  const isAuto = Boolean(
    params.autoLogin && !(params.peran && isFullAccessRole(params.peran))
  );
  const wilayah =
    params.assignedTps === 'SEMUA'
      ? 'Posko Induk Pusat'
      : `${params.assignedTps}${params.dusuns?.length ? ` (${params.dusuns.join(' & ')})` : ''}`;

  const lines = [
    `*${APP_LINK_SLUG}*`,
    `Assalamualaikum ${params.namaKetua} (*${params.namaTim}*), silakan klik link di bawah ini untuk buka aplikasi:`,
    ``,
    `📍 Wilayah: ${wilayah}`,
    ...(isAuto
      ? [`🔗 *Link Masuk Langsung (1-Klik):*`, link, ``, `Cukup sentuh link di atas dari HP, langsung masuk tanpa ketik PIN.`]
      : [
          `👤 User: ${params.username}`,
          ...(params.includePin ? [`🔑 PIN: ${params.pin}`] : []),
          `🔗 *Link Login Singkat:*`,
          link,
          ``,
          `Sentuh link di atas lalu masukkan PIN untuk mulai bekerja.`,
        ]),
  ];
  return `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`;
}

export const EVOTE_LINK_SLUG = 'evotingwakan2027';

export const SHARED_EVOTE_URL =
  `https://ais-pre-o5fjd32ntugzm3wopjkzyq-536870179434.asia-east1.run.app/${EVOTE_LINK_SLUG}`;

export function getDefaultEVoteShareUrl(): string {
  if (typeof window === 'undefined') return SHARED_EVOTE_URL;
  const origin = window.location.origin;
  if (origin.includes('ais-dev-') || origin.includes('localhost') || origin.includes('127.0.0.1')) {
    return SHARED_EVOTE_URL;
  }
  return `${origin}/${EVOTE_LINK_SLUG}`;
}

export function resolveEVoteFromLocation(): boolean {
  if (typeof window === 'undefined') return false;
  const sp = new URLSearchParams(window.location.search);
  const evoteParam = (sp.get('evote') || sp.get('mode') || '').trim().toLowerCase();
  if (
    evoteParam === '1' ||
    evoteParam === 'true' ||
    evoteParam === 'evoting' ||
    evoteParam === EVOTE_LINK_SLUG
  ) {
    return true;
  }
  const hash = window.location.hash.replace(/^#\/?/, '').trim().toLowerCase();
  if (hash === EVOTE_LINK_SLUG || hash === 'evoting' || hash === 'evote') return true;
  const segs = window.location.pathname.split('/').filter(Boolean);
  return segs.some((s) => {
    const lower = s.toLowerCase();
    return lower === EVOTE_LINK_SLUG || lower === 'evoting' || lower === 'evote';
  });
}

export function buildEVoteLink(baseUrl: string): string {
  const raw = (baseUrl || SHARED_EVOTE_URL).trim();
  try {
    const parsed = new URL(raw);
    const segs = parsed.pathname.split('/').filter(Boolean);
    if (
      segs.length > 0 &&
      (segs[segs.length - 1].toLowerCase() === APP_LINK_SLUG.toLowerCase() ||
        segs[segs.length - 1].toLowerCase() === 'simkadeswakan2027' ||
        segs[segs.length - 1].toLowerCase() === 'evoting' ||
        segs[segs.length - 1].toLowerCase() === 'evote')
    ) {
      segs.pop();
    }
    if (segs[segs.length - 1]?.toLowerCase() !== EVOTE_LINK_SLUG) {
      segs.push(EVOTE_LINK_SLUG);
    }
    return `${parsed.origin}/${segs.join('/')}`;
  } catch {
    const cleanBase = raw
      .replace(/\/+$/, '')
      .replace(new RegExp(`/${APP_LINK_SLUG}$`, 'i'), '')
      .replace(/\/simkadeswakan2027$/i, '')
      .replace(new RegExp(`/${EVOTE_LINK_SLUG}$`, 'i'), '');
    return `${cleanBase}/${EVOTE_LINK_SLUG}`;
  }
}

export function buildEVoteWhatsAppUrl(baseUrl: string, accessPin?: string): string {
  const link = buildEVoteLink(baseUrl);
  const lines = [
    `*E-VOTING CALON KEPALA DESA WAKAN 2027*`,
    `Silakan gunakan hak pilih Anda untuk memilih 1 dari 5 Calon Kepala Desa Wakan melalui link khusus bilik suara berikut (1 pemilih hanya dapat memilih 1 kali):`,
    ``,
    `🗳️ *Link Khusus E-Voting:*`,
    link,
    ...(accessPin?.trim() ? [`🔑 Kode Akses Bilik: *${accessPin.trim()}*`] : []),
    ``,
    `Masukkan data diri Anda, pilih 1 calon kandidat, lalu tekan Simpan & Keluar.`,
  ];
  return `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`;
}

export const INSTALL_APP_SLUG = 'apk';

export const SHARED_APK_INSTALL_URL =
  `https://ais-pre-o5fjd32ntugzm3wopjkzyq-536870179434.asia-east1.run.app/${INSTALL_APP_SLUG}`;

export function getDefaultApkInstallShareUrl(): string {
  if (typeof window === 'undefined') return SHARED_APK_INSTALL_URL;
  const origin = window.location.origin;
  if (origin.includes('ais-dev-') || origin.includes('localhost') || origin.includes('127.0.0.1')) {
    return SHARED_APK_INSTALL_URL;
  }
  return `${origin}/${INSTALL_APP_SLUG}`;
}

export function resolveApkInstallFromLocation(): boolean {
  if (typeof window === 'undefined') return false;
  const sp = new URLSearchParams(window.location.search);
  const param = (sp.get('apk') || sp.get('install') || '').trim().toLowerCase();
  if (param === '1' || param === 'true' || param === 'apk' || param === 'install') {
    return true;
  }
  const hash = window.location.hash.replace(/^#\/?/, '').trim().toLowerCase();
  if (hash === INSTALL_APP_SLUG || hash === 'install') return true;
  const segs = window.location.pathname.split('/').filter(Boolean);
  return segs.some((s) => {
    const lower = s.toLowerCase();
    return lower === INSTALL_APP_SLUG || lower === 'install';
  });
}

export function buildApkInstallLink(baseUrl: string): string {
  const raw = (baseUrl || SHARED_APK_INSTALL_URL).trim();
  try {
    const parsed = new URL(raw);
    const segs = parsed.pathname.split('/').filter(Boolean);
    if (
      segs.length > 0 &&
      (segs[segs.length - 1].toLowerCase() === APP_LINK_SLUG.toLowerCase() ||
        segs[segs.length - 1].toLowerCase() === 'simkadeswakan2027' ||
        segs[segs.length - 1].toLowerCase() === 'evotingwakan2027' ||
        segs[segs.length - 1].toLowerCase() === 'evoting' ||
        segs[segs.length - 1].toLowerCase() === 'evote' ||
        segs[segs.length - 1].toLowerCase() === 'install')
    ) {
      segs.pop();
    }
    if (segs[segs.length - 1]?.toLowerCase() !== INSTALL_APP_SLUG) {
      segs.push(INSTALL_APP_SLUG);
    }
    return `${parsed.origin}/${segs.join('/')}`;
  } catch {
    const cleanBase = raw
      .replace(/\/+$/, '')
      .replace(new RegExp(`/${APP_LINK_SLUG}$`, 'i'), '')
      .replace(/\/simkadeswakan2027$/i, '')
      .replace(new RegExp(`/${INSTALL_APP_SLUG}$`, 'i'), '');
    return `${cleanBase}/${INSTALL_APP_SLUG}`;
  }
}

export function buildApkInstallWhatsAppUrl(installUrl: string): string {
  const link = buildApkInstallLink(installUrl);
  const lines = [
    `*INSTALL APLIKASI ${APP_LINK_SLUG}*`,
    `Silakan buka link di bawah ini melalui browser Chrome (Android) atau Safari (iPhone) untuk memasang aplikasi langsung di layar utama HP Anda:`,
    ``,
    `📲 *Link Install Aplikasi (APK / WebAPK):*`,
    link,
    ``,
    `Setelah terbuka, ketuk tombol *Install Aplikasi Sekarang* (atau menu Chrome ⋮ → *Install aplikasi*).`,
  ];
  return `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`;
}


