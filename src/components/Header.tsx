import React, { useEffect, useRef, useState } from 'react';
import {
  BarChart2,
  Bell,
  BookUser,
  CalendarDays,
  CheckSquare,
  ChevronDown,
  Download,
  LayoutDashboard,
  Lock,
  LogIn,
  LogOut,
  Maximize2,
  Menu,
  Minimize2,
  PanelLeftClose,
  RotateCcw,
  Target,
  UserCircle2,
  Users,
  UserCheck,
  Vote,
  X,
} from 'lucide-react';
import { APP_BRAND_NAME, APP_LOGO_URL, ROLE_PROFILES } from '../data/mockWakanData';
import { ActiveTab, TeamAccount, UserRole } from '../types/campaign';
import {
  getAllowedTabsForRole,
  getDefaultTabForRole,
  getRoleDisplayLabel,
  isFullAccessRole,
} from '../utils/permissions';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { ThemeToggle } from './ThemeToggle';

interface HeaderProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  currentRole: UserRole;
  onChangeRole: (role: UserRole) => void;
  loggedAccount: TeamAccount;
  onLogout: () => void;
  onOpenLoginModal?: () => void;
  unreadCount: number;
  onOpenNotifications: () => void;
  onOpenInstallApk?: () => void;
  quickCountFieldOpen?: boolean;
  onToggleSidebar: () => void;
  isDesktopSidebarOpen: boolean;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
}

export const NAV_ITEMS: {
  id: ActiveTab;
  label: string;
  shortLabel: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    shortLabel: 'Beranda',
    subtitle: 'Ringkasan & peta suara',
    icon: LayoutDashboard,
  },
  {
    id: 'dpt',
    label: 'DPT 2027',
    shortLabel: 'DPT',
    subtitle: 'Basis data pemilih tetap',
    icon: BookUser,
  },
  {
    id: 'target',
    label: 'Target Suara',
    shortLabel: 'Target',
    subtitle: 'Target suara total dari DPT',
    icon: Target,
  },
  {
    id: 'pemilih',
    label: 'Data Pemilih',
    shortLabel: 'Pemilih',
    subtitle: 'Pendataan door-to-door',
    icon: UserCheck,
  },
  {
    id: 'tim',
    label: 'Tim & Akun',
    shortLabel: 'Tim',
    subtitle: 'Koordinator, relawan & akses',
    icon: Users,
  },
  {
    id: 'agenda',
    label: 'Agenda & APK',
    shortLabel: 'Agenda',
    subtitle: 'Jadwal & logistik kampanye',
    icon: CalendarDays,
  },
  {
    id: 'quickcount',
    label: 'Quick Count',
    shortLabel: 'Quick',
    subtitle: 'Hitung cepat inputan Saksi TPS',
    icon: BarChart2,
  },
  {
    id: 'saksi',
    label: 'Saksi TPS',
    shortLabel: 'Saksi',
    subtitle: 'Tabulasi C1 & input Saksi TPS',
    icon: CheckSquare,
  },
  {
    id: 'evoting',
    label: 'E-Voting',
    shortLabel: 'E-Vote',
    subtitle: 'Kontrol & hasil e-voting',
    icon: Vote,
  },
];

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onSelectTab,
  currentRole,
  onChangeRole,
  loggedAccount,
  onLogout,
  onOpenLoginModal,
  unreadCount,
  onOpenNotifications,
  onOpenInstallApk,
  quickCountFieldOpen = false,
  onToggleSidebar,
  isDesktopSidebarOpen,
  isFullscreen,
  onToggleFullscreen,
}) => {
  const { isInstalled } = usePWAInstall();
  const canSwitchRole =
    loggedAccount.assignedTps === 'SEMUA' && isFullAccessRole(loggedAccount.peran);
  const activeNavItem = NAV_ITEMS.find((item) => item.id === activeTab);

  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isAccountMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsAccountMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsAccountMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [isAccountMenuOpen]);

  return (
    <header className="sticky top-0 z-40 h-[56px] lg:h-16 w-full bg-gradient-to-r from-[#093461] via-[#0B4A82] to-[#08695B] dark:from-[#05142E] dark:via-[#09224D] dark:to-[#0E3573] text-white border-b border-white/15 dark:border-sky-500/30 shadow-sm">
      <div className="w-full h-full px-3 sm:px-5 flex items-center justify-between gap-2 sm:gap-4">
        {/* Zone 1: Menu Drawer Toggle, Brand Logo, Theme Mode Toggle & Active Page Title */}
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label={isDesktopSidebarOpen ? 'Sembunyikan menu navigasi' : 'Buka menu navigasi'}
            title="Buka / Tutup Menu Aplikasi"
            className="min-h-[38px] px-2.5 flex items-center justify-center gap-1.5 rounded-xl bg-white/12 hover:bg-white/22 border border-white/20 text-white text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 shrink-0"
          >
            {isDesktopSidebarOpen ? (
              <>
                <PanelLeftClose className="hidden lg:block w-4 h-4 text-emerald-200 dark:text-sky-200" />
                <Menu className="lg:hidden w-4 h-4 text-emerald-200 dark:text-sky-200" />
              </>
            ) : (
              <Menu className="w-4 h-4 text-emerald-200 dark:text-sky-200" />
            )}
            <span className="hidden sm:inline">Menu</span>
          </button>

          <button
            type="button"
            onClick={() =>
              onSelectTab(getDefaultTabForRole(currentRole, { quickCountFieldOpen }))
            }
            className="flex items-center gap-2 text-left whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 rounded-xl py-1"
          >
            <span className="h-8 sm:h-9 px-2 rounded-xl bg-white border border-white/60 flex items-center justify-center shrink-0 shadow-xs">
              <img
                src={APP_LOGO_URL}
                alt={APP_BRAND_NAME}
                referrerPolicy="no-referrer"
                className="h-6 sm:h-7 w-auto object-contain"
              />
            </span>
            <span className="hidden md:inline font-display font-bold tracking-tight text-sm xl:text-base text-white">
              {APP_BRAND_NAME}
            </span>
          </button>

          <ThemeToggle variant="header" />

          {activeNavItem && (
            <div className="hidden lg:flex items-center gap-2 pl-2 ml-1 border-l border-white/20 text-xs font-semibold text-sky-100/95 truncate">
              <activeNavItem.icon className="w-4 h-4 text-emerald-300 dark:text-sky-300 shrink-0" />
              <span className="truncate">{activeNavItem.label}</span>
            </div>
          )}
        </div>

        {/* Zone 2: Role Switcher + Install APK + Fullscreen + Notifications + Account Menu */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {canSwitchRole ? (
            <>
              <label htmlFor="role-switcher" className="sr-only">
                Simulasi Peran Pengguna
              </label>
              <select
                id="role-switcher"
                value={currentRole}
                onChange={(e) => onChangeRole(e.target.value as UserRole)}
                className="h-9 max-w-[118px] sm:max-w-[195px] rounded-xl bg-white/12 border border-white/25 px-2.5 text-xs font-medium text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 cursor-pointer truncate backdrop-blur-xs"
                title="Uji / Simulasi Hak Akses Pengguna"
              >
                {Object.values(ROLE_PROFILES).map((profile) => (
                  <option
                    key={profile.role}
                    value={profile.role}
                    className="bg-[#093461] dark:bg-[#081C3E] text-white"
                  >
                    {profile.label}
                  </option>
                ))}
              </select>
            </>
          ) : (
            <div className="h-9 px-2.5 rounded-xl bg-white/12 border border-emerald-300/40 dark:border-sky-300/45 flex items-center gap-1.5 text-xs font-semibold text-emerald-200 dark:text-sky-200 whitespace-nowrap shrink-0">
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span>
                {loggedAccount.assignedTps === 'SEMUA'
                  ? ROLE_PROFILES[currentRole]?.shortLabel || 'Terbatas'
                  : loggedAccount.assignedTps}
              </span>
            </div>
          )}

          {!isInstalled && onOpenInstallApk && (
            <button
              type="button"
              onClick={onOpenInstallApk}
              aria-label="Install Aplikasi APK ke HP"
              title="Install Aplikasi / Link APK"
              className="min-h-[38px] px-2.5 flex items-center gap-1.5 rounded-xl bg-emerald-500/90 dark:bg-blue-500/95 hover:bg-emerald-400 dark:hover:bg-blue-400 text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0 shadow-xs"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden xl:inline">Install APK</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label={isFullscreen ? 'Keluar dari layar penuh' : 'Tampilkan layar penuh'}
            title={isFullscreen ? 'Keluar Layar Penuh' : 'Mode Layar Penuh (Fullscreen)'}
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl bg-white/12 border border-white/20 hover:bg-white/22 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 shrink-0"
          >
            {isFullscreen ? (
              <Minimize2 className="w-4 h-4 text-emerald-200 dark:text-sky-200" />
            ) : (
              <Maximize2 className="w-4 h-4 text-emerald-200 dark:text-sky-200" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label={`Buka notifikasi push (${unreadCount} belum dibaca)`}
            className="relative min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl bg-white/12 border border-white/20 hover:bg-white/20 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 shrink-0"
          >
            <Bell className="w-4 h-4 text-emerald-200 dark:text-sky-200" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-500 dark:bg-blue-500 text-[10px] font-mono font-bold text-white flex items-center justify-center border border-[#093461] dark:border-[#05142E] tabular-nums">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {/* Menu Login & Logout di Pojok Kanan Atas */}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setIsAccountMenuOpen((prev) => !prev)}
              aria-expanded={isAccountMenuOpen}
              aria-haspopup="menu"
              aria-label="Menu Akun Login dan Logout"
              className="min-h-[38px] px-2.5 flex items-center gap-1.5 rounded-xl bg-white/12 hover:bg-white/22 border border-white/20 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
            >
              <UserCircle2 className="w-4 h-4 text-emerald-300 dark:text-sky-300 shrink-0" />
              <span className="hidden sm:inline max-w-[110px] truncate">
                {loggedAccount.username}
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-sky-200 transition-transform ${
                  isAccountMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {isAccountMenuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-72 rounded-2xl bg-white dark:bg-[#091C3D] text-slate-900 dark:text-[#EFF6FF] border border-sky-100 dark:border-[#1B3E78] shadow-2xl overflow-hidden z-50"
              >
                <div className="px-4 py-3 bg-gradient-to-r from-sky-50 to-emerald-50/70 dark:from-[#0E2854] dark:to-[#12336B] border-b border-slate-200 dark:border-[#1B3E78]">
                  <p className="text-[11px] font-semibold text-emerald-700 dark:text-sky-300 uppercase tracking-wide">
                    {getRoleDisplayLabel(loggedAccount.peran)} ·{' '}
                    {loggedAccount.assignedTps === 'SEMUA'
                      ? 'Posko Pusat'
                      : loggedAccount.assignedTps}
                  </p>
                  <p className="font-display text-sm font-bold text-[#0B3D70] dark:text-[#EFF6FF] mt-0.5 truncate">
                    {loggedAccount.namaTim}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-sky-200/80 truncate">
                    {loggedAccount.namaKetua} ({loggedAccount.username})
                  </p>
                </div>

                <div className="p-2 space-y-1">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsAccountMenuOpen(false);
                      if (onOpenLoginModal) {
                        onOpenLoginModal();
                      } else {
                        onLogout();
                      }
                    }}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl flex items-center gap-2.5 text-left text-xs sm:text-sm font-semibold text-[#0B3D70] dark:text-sky-100 hover:bg-sky-50 dark:hover:bg-[#13356E] transition-colors"
                  >
                    <LogIn className="w-4 h-4 text-emerald-600 dark:text-sky-400 shrink-0" />
                    <div>
                      <p>Login / Ganti Akun</p>
                      <p className="text-[11px] font-normal text-slate-500 dark:text-sky-300/75">
                        Masuk menggunakan akun Calon Kades, Admin, Kordus, atau Saksi
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsAccountMenuOpen(false);
                      onLogout();
                    }}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl flex items-center gap-2.5 text-left text-xs sm:text-sm font-semibold text-red-700 dark:text-rose-300 hover:bg-red-50 dark:hover:bg-rose-950/60 transition-colors"
                  >
                    <LogOut className="w-4 h-4 text-red-600 dark:text-rose-400 shrink-0" />
                    <div>
                      <p>Logout (Keluar)</p>
                      <p className="text-[11px] font-normal text-red-600/80 dark:text-rose-300/80">
                        Akhiri sesi dan kembali ke halaman login
                      </p>
                    </div>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};

interface AppSidebarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  currentRole: UserRole;
  loggedAccount: TeamAccount;
  quickCountFieldOpen?: boolean;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
  isDesktopOpen: boolean;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onLogout: () => void;
  onRequestResetData?: () => void;
}

export const AppSidebar: React.FC<AppSidebarProps> = ({
  activeTab,
  onSelectTab,
  currentRole,
  loggedAccount,
  quickCountFieldOpen = false,
  isMobileOpen,
  onCloseMobile,
  isDesktopOpen,
  isFullscreen,
  onToggleFullscreen,
  onLogout,
  onRequestResetData,
}) => {
  const allowedTabs = getAllowedTabsForRole(currentRole, { quickCountFieldOpen });
  const visibleItems = NAV_ITEMS.filter((item) => allowedTabs.includes(item.id));

  useEffect(() => {
    if (!isMobileOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [isMobileOpen, onCloseMobile]);

  const renderNavList = (closeAfterClick: boolean) => (
    <div className="flex flex-col h-full">
      <div className="px-3.5 py-3 border-b border-sky-100 dark:border-[#1B3E78] bg-gradient-to-r from-sky-50/90 to-emerald-50/50 dark:from-[#0A1F44] dark:to-[#0E2B5E]">
        <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-sky-300">
          {getRoleDisplayLabel(currentRole)} ·{' '}
          {loggedAccount.assignedTps === 'SEMUA' ? 'Posko Pusat' : loggedAccount.assignedTps}
        </p>
        <p className="font-display text-sm font-bold text-[#0B3D70] dark:text-[#EFF6FF] truncate mt-0.5">
          {loggedAccount.namaTim}
        </p>
        <p className="text-[11px] text-slate-500 dark:text-sky-300/75 truncate">
          {loggedAccount.namaKetua}
        </p>
      </div>

      <nav
        aria-label="Menu Navigasi Utama"
        className="flex-1 overflow-y-auto px-2.5 py-3 space-y-1"
      >
        <p className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-sky-400/70">
          Menu Aplikasi
        </p>
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectTab(item.id);
                if (closeAfterClick) onCloseMobile();
              }}
              className={`w-full min-h-[46px] px-3 py-2 rounded-xl flex items-center gap-3 text-left transition-all border ${
                isActive
                  ? 'bg-gradient-to-r from-[#093461] to-[#0B4A82] dark:from-[#1D4ED8] dark:to-[#0284C7] text-white border-[#093461] dark:border-sky-400/60 shadow-sm'
                  : 'bg-transparent border-transparent text-slate-700 dark:text-sky-100 hover:bg-sky-50 dark:hover:bg-[#0E2854] hover:border-sky-100 dark:hover:border-[#1B3E78]'
              }`}
            >
              <span
                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                  isActive
                    ? 'bg-white/15 text-emerald-300 dark:text-white'
                    : 'bg-sky-50 dark:bg-[#0E2854] text-[#0B4A82] dark:text-sky-300'
                }`}
              >
                <Icon className="w-4 h-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p
                  className={`text-sm leading-tight truncate ${
                    isActive ? 'font-bold text-white' : 'font-semibold text-[#0B3D70] dark:text-[#EFF6FF]'
                  }`}
                >
                  {item.label}
                </p>
                <p
                  className={`text-[11px] leading-tight truncate mt-0.5 ${
                    isActive ? 'text-sky-100/85' : 'text-slate-500 dark:text-sky-300/70'
                  }`}
                >
                  {item.subtitle}
                </p>
              </div>
            </button>
          );
        })}
      </nav>

      <div className="p-2.5 border-t border-sky-100 dark:border-[#1B3E78] space-y-1.5 bg-[#F8FBFE] dark:bg-[#061633]">
        <button
          type="button"
          onClick={() => {
            onToggleFullscreen();
            if (closeAfterClick) onCloseMobile();
          }}
          className="w-full min-h-[40px] px-3 py-2 rounded-xl flex items-center gap-2.5 text-xs font-semibold text-[#0B3D70] dark:text-sky-200 hover:bg-sky-100/70 dark:hover:bg-[#0E2854] transition-colors"
        >
          {isFullscreen ? (
            <Minimize2 className="w-4 h-4 text-[#0B4A82] dark:text-sky-400 shrink-0" />
          ) : (
            <Maximize2 className="w-4 h-4 text-[#0B4A82] dark:text-sky-400 shrink-0" />
          )}
          <span>{isFullscreen ? 'Keluar Layar Penuh' : 'Mode Layar Penuh'}</span>
        </button>

        {onRequestResetData &&
          isFullAccessRole(currentRole) &&
          loggedAccount.assignedTps === 'SEMUA' && (
            <button
              type="button"
              onClick={() => {
                if (closeAfterClick) onCloseMobile();
                onRequestResetData();
              }}
              className="w-full min-h-[40px] px-3 py-2 rounded-xl flex items-center gap-2.5 text-xs font-semibold text-amber-800 dark:text-amber-200 hover:bg-amber-50 dark:hover:bg-amber-950/50 transition-colors"
            >
              <RotateCcw className="w-4 h-4 text-amber-600 dark:text-amber-300 shrink-0" />
              <span>Kosongkan Semua Data Input</span>
            </button>
          )}

        <button
          type="button"
          onClick={() => {
            if (closeAfterClick) onCloseMobile();
            onLogout();
          }}
          className="w-full min-h-[40px] px-3 py-2 rounded-xl flex items-center gap-2.5 text-xs font-semibold text-red-700 dark:text-rose-300 hover:bg-red-50 dark:hover:bg-rose-950/60 transition-colors"
        >
          <LogOut className="w-4 h-4 text-red-600 dark:text-rose-400 shrink-0" />
          <span>Logout (Keluar)</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Collapsible Vertical Sidebar */}
      {isDesktopOpen && (
        <aside className="hidden lg:block w-64 shrink-0 border-r border-sky-100 dark:border-[#1B3E78] bg-white dark:bg-[#071938] sticky top-16 h-[calc(100vh-4rem)] z-30">
          {renderNavList(false)}
        </aside>
      )}

      {/* Mobile & Tablet Slide-Out Navigation Drawer */}
      {isMobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex"
          role="dialog"
          aria-modal="true"
          aria-label="Menu Navigasi Aplikasi"
        >
          <button
            type="button"
            aria-label="Tutup menu navigasi"
            onClick={onCloseMobile}
            className="fixed inset-0 bg-slate-950/55 dark:bg-black/75 backdrop-blur-xs"
          />
          <aside className="relative z-10 w-[280px] max-w-[85vw] h-full bg-white dark:bg-[#071938] border-r border-sky-100 dark:border-[#1B3E78] shadow-2xl flex flex-col">
            <div className="h-[56px] px-3.5 flex items-center justify-between gap-2 bg-gradient-to-r from-[#093461] via-[#0B4A82] to-[#08695B] dark:from-[#05142E] dark:via-[#09224D] dark:to-[#0E3573] text-white shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <span className="h-8 px-2 rounded-lg bg-white flex items-center justify-center shrink-0">
                  <img
                    src={APP_LOGO_URL}
                    alt={APP_BRAND_NAME}
                    referrerPolicy="no-referrer"
                    className="h-5 w-auto object-contain"
                  />
                </span>
                <span className="font-display font-bold text-xs truncate">
                  {APP_BRAND_NAME}
                </span>
              </div>
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Tutup menu"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl bg-white/12 hover:bg-white/25 text-white shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0">{renderNavList(true)}</div>
          </aside>
        </div>
      )}
    </>
  );
};
