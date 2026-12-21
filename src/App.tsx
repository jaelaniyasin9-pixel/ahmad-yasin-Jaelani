import React, { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { Bell, RotateCcw, X } from 'lucide-react';
import { AgendaLogisticsView } from './components/AgendaLogisticsView';
import { ApkInstallModal, OfflineIndicator } from './components/ApkInstallModal';
import { DashboardView } from './components/DashboardView';
import { DptView } from './components/DptView';
import { EVotingView } from './components/EVotingView';
import { AppSidebar, Header } from './components/Header';
import { LoginGate } from './components/LoginGate';
import { PushNotificationDrawer } from './components/PushNotificationDrawer';
import { QuickCountView } from './components/QuickCountView';
import { QuickLoginModal } from './components/QuickLoginModal';
import { TargetSuaraView } from './components/TargetSuaraView';
import { TeamView } from './components/TeamView';
import { TpsTabulationView } from './components/TpsTabulationView';
import { VotersView } from './components/VotersView';
import { WilayahTpsEditorModal } from './components/WilayahTpsEditorModal';
import {
  CANDIDATE_INFO,
  DUSUN_LIST,
  E_VOTE_CANDIDATES,
  INITIAL_AGENDA,
  INITIAL_DPT_2027,
  INITIAL_EVOTE_BALLOTS,
  INITIAL_EVOTE_CONFIG,
  INITIAL_LOGISTICS,
  INITIAL_NOTIFICATIONS,
  INITIAL_TEAM,
  INITIAL_TEAM_ACCOUNTS,
  INITIAL_TPS_RESULTS,
  INITIAL_VOTERS,
  ROLE_PROFILES,
  TPS_CONFIGS,
} from './data/mockWakanData';
import { auth, signInWithGooglePopup, signOutFirebase } from './firebase';
import {
  ActiveTab,
  AgendaEvent,
  AgendaStatus,
  DptEntry,
  DusunName,
  EVoteBallot,
  EVoteConfig,
  LogisticsItem,
  PushNotificationItem,
  TeamAccount,
  TeamMember,
  TpsConfig,
  TpsResult,
  UserRole,
  Voter,
  VoterLock,
} from './types/campaign';
import {
  addAgendaToFirestore,
  addDptEntryToFirestore,
  addLogisticsToFirestore,
  addNotificationToFirestore,
  addTeamAccountToFirestore,
  addTeamMemberToFirestore,
  addVoterToFirestore,
  castEVoteBallotInFirestore,
  clearSingleTpsResultInFirestore,
  deleteTeamAccountInFirestore,
  deleteVoterInFirestore,
  distributeLogisticsInFirestore,
  importDptEntriesToFirestore,
  markAllNotificationsReadInFirestore,
  resetAllCampaignDataInFirestore,
  resetAllTpsResultsInFirestore,
  resetEVoteBallotsInFirestore,
  saveTpsResultToFirestore,
  saveWilayahToFirestore,
  subscribeToCampaignFirestore,
  updateAgendaStatusInFirestore,
  updateDptEntryInFirestore,
  updateEVoteConfigInFirestore,
  updateQuickCountFieldOpenInFirestore,
  updateTeamAccountInFirestore,
  updateVoterInFirestore,
  VoterMutationResult,
} from './utils/firestoreService';
import {
  registerCampaignServiceWorker,
  requestPushPermission,
  resolveApkInstallFromLocation,
  resolveEVoteFromLocation,
  resolveInviteFromLocation,
  triggerBrowserPushNotification,
} from './utils/notifications';
import {
  canAccessTab,
  getDefaultTabForRole,
  isFullAccessRole,
} from './utils/permissions';

const TEAM_SESSION_STORAGE_KEY = 'simkades_wakan_2027_team_session_v1';
const QC_FIELD_OPEN_STORAGE_KEY = 'simkades_wakan_2027_qc_field_open_v1';

interface PersistedTeamSession {
  firebaseUid: string | null;
  accountId: string;
  account: TeamAccount;
  role: UserRole;
  activeTab: ActiveTab;
  savedAt: string;
}

function sanitizeAccountForStorage(
  account: Omit<TeamAccount, 'lastLoginAt'> & { lastLoginAt?: string | null }
): TeamAccount {
  return {
    ...account,
    lastLoginAt: account.lastLoginAt ?? null,
    pin: '',
  };
}

function readPersistedTeamSession(): PersistedTeamSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw =
      window.localStorage.getItem(TEAM_SESSION_STORAGE_KEY) ||
      window.sessionStorage.getItem(TEAM_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedTeamSession>;
    if (!parsed || !parsed.accountId || !parsed.account || !parsed.role) {
      return null;
    }
    return {
      firebaseUid: typeof parsed.firebaseUid === 'string' ? parsed.firebaseUid : null,
      accountId: String(parsed.accountId),
      account: sanitizeAccountForStorage(parsed.account as TeamAccount),
      role: parsed.role as UserRole,
      activeTab: (parsed.activeTab as ActiveTab) || 'dashboard',
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

function writePersistedTeamSession(session: PersistedTeamSession): void {
  if (typeof window === 'undefined') return;
  try {
    const serialized = JSON.stringify({
      ...session,
      account: sanitizeAccountForStorage(session.account),
    });
    window.localStorage.setItem(TEAM_SESSION_STORAGE_KEY, serialized);
    window.sessionStorage.setItem(TEAM_SESSION_STORAGE_KEY, serialized);
  } catch {
    // Ignore storage quota / private mode errors
  }
}

function clearPersistedTeamSession(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(TEAM_SESSION_STORAGE_KEY);
    window.sessionStorage.removeItem(TEAM_SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

function readCachedQuickCountFieldOpen(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(QC_FIELD_OPEN_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

function writeCachedQuickCountFieldOpen(isOpen: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(QC_FIELD_OPEN_STORAGE_KEY, isOpen ? 'true' : 'false');
  } catch {
    // Ignore storage errors
  }
}

export default function App() {
  const [initialSession] = useState<PersistedTeamSession | null>(() =>
    readPersistedTeamSession()
  );
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [firebaseAuthReady, setFirebaseAuthReady] = useState(false);

  const [accounts, setAccounts] = useState<TeamAccount[]>(INITIAL_TEAM_ACCOUNTS);
  const [accountsLoadedFromFirestore, setAccountsLoadedFromFirestore] = useState(false);
  const [authAccessDenied, setAuthAccessDenied] = useState(false);
  const [loggedAccountId, setLoggedAccountId] = useState<string | null>(
    () => initialSession?.accountId ?? null
  );
  const [cachedLoggedAccount, setCachedLoggedAccount] = useState<TeamAccount | null>(
    () => initialSession?.account ?? null
  );

  const liveAccountMatch = loggedAccountId
    ? accounts.find((a) => a.id === loggedAccountId) || null
    : null;

  const loggedAccount: TeamAccount | null = liveAccountMatch
    ? liveAccountMatch.aktif
      ? liveAccountMatch
      : null
    : !accountsLoadedFromFirestore &&
      cachedLoggedAccount &&
      cachedLoggedAccount.id === loggedAccountId &&
      cachedLoggedAccount.aktif
    ? cachedLoggedAccount
    : null;

  const [quickCountFieldOpen, setQuickCountFieldOpen] = useState<boolean>(() =>
    readCachedQuickCountFieldOpen()
  );
  const [currentRole, setCurrentRole] = useState<UserRole>(
    () => initialSession?.role ?? initialSession?.account?.peran ?? 'calon_kades'
  );
  const [activeTab, setActiveTab] = useState<ActiveTab>(() => {
    const initRole = initialSession?.role ?? initialSession?.account?.peran ?? 'calon_kades';
    const initQcOpen = readCachedQuickCountFieldOpen();
    if (
      initialSession?.activeTab &&
      canAccessTab(initRole, initialSession.activeTab, { quickCountFieldOpen: initQcOpen })
    ) {
      return initialSession.activeTab;
    }
    return getDefaultTabForRole(initRole, { quickCountFieldOpen: initQcOpen });
  });

  const [voters, setVoters] = useState<Voter[]>(INITIAL_VOTERS);
  const [voterLocks, setVoterLocks] = useState<VoterLock[]>([]);
  const [dptList, setDptList] = useState<DptEntry[]>(INITIAL_DPT_2027);
  const [tpsConfigs, setTpsConfigs] = useState<TpsConfig[]>(TPS_CONFIGS);
  const [dusunList, setDusunList] = useState<DusunName[]>(DUSUN_LIST);
  const [team, setTeam] = useState<TeamMember[]>(INITIAL_TEAM);
  const [agenda, setAgenda] = useState<AgendaEvent[]>(INITIAL_AGENDA);
  const [logistics, setLogistics] = useState<LogisticsItem[]>(INITIAL_LOGISTICS);
  const [tpsResults, setTpsResults] = useState<TpsResult[]>(INITIAL_TPS_RESULTS);
  const [notifications, setNotifications] = useState<PushNotificationItem[]>(INITIAL_NOTIFICATIONS);
  const [eVoteBallots, setEVoteBallots] = useState<EVoteBallot[]>(INITIAL_EVOTE_BALLOTS);
  const [eVoteConfig, setEVoteConfig] = useState<EVoteConfig>(INITIAL_EVOTE_CONFIG);

  const [isDedicatedEVoteRoute] = useState<boolean>(() => resolveEVoteFromLocation());
  const [isEVoteBoothOpen, setIsEVoteBoothOpen] = useState<boolean>(() =>
    resolveEVoteFromLocation()
  );
  const [isApkInstallPageOpen, setIsApkInstallPageOpen] = useState<boolean>(
    () => !resolveEVoteFromLocation() && resolveApkInstallFromLocation()
  );
  const [isApkInstallModalOpen, setIsApkInstallModalOpen] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isWilayahEditorOpen, setIsWilayahEditorOpen] = useState(false);
  const [isQuickLoginOpen, setIsQuickLoginOpen] = useState(false);
  const [pushPermission, setPushPermission] = useState<NotificationPermission | 'unsupported'>(
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported'
  );
  const [toast, setToast] = useState<{ title: string; body: string } | null>(null);
  const [openAddVoterTrigger, setOpenAddVoterTrigger] = useState(false);
  const [prefillDptForVoter, setPrefillDptForVoter] = useState<DptEntry | null>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isDesktopSidebarOpen, setIsDesktopSidebarOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  const [isResettingData, setIsResettingData] = useState(false);

  useEffect(() => {
    const syncFullscreenState = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', syncFullscreenState);
    return () => document.removeEventListener('fullscreenchange', syncFullscreenState);
  }, []);

  const handleToggleSidebar = () => {
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
      setIsDesktopSidebarOpen((prev) => !prev);
    } else {
      setIsMobileMenuOpen((prev) => !prev);
    }
  };

  const handleToggleFullscreen = () => {
    if (typeof document === 'undefined') return;
    if (!document.fullscreenElement) {
      setIsDesktopSidebarOpen(false);
      setIsMobileMenuOpen(false);
      document.documentElement.requestFullscreen?.().catch(() => {
        setIsFullscreen((prev) => !prev);
      });
    } else {
      document.exitFullscreen?.().catch(() => {
        setIsFullscreen(false);
      });
    }
  };

  const isFullAccessView =
    Boolean(loggedAccount && loggedAccount.assignedTps === 'SEMUA') &&
    isFullAccessRole(currentRole);

  const isFullAccessViewRef = useRef<boolean>(isFullAccessView);
  isFullAccessViewRef.current = isFullAccessView;

  const autoInviteHandledRef = useRef(false);
  const loggedAccountIdRef = useRef<string | null>(loggedAccountId);
  loggedAccountIdRef.current = loggedAccountId;
  const quickCountFieldOpenRef = useRef<boolean>(quickCountFieldOpen);
  quickCountFieldOpenRef.current = quickCountFieldOpen;

  useEffect(() => {
    registerCampaignServiceWorker();
    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setFirebaseAuthReady(true);
      if (!user) {
        setLoggedAccountId(null);
        setCachedLoggedAccount(null);
        setAccountsLoadedFromFirestore(false);
        setAuthAccessDenied(false);
        setVoterLocks([]);
        clearPersistedTeamSession();
      } else {
        setAuthAccessDenied(false);
        const persisted = readPersistedTeamSession();
        if (persisted?.firebaseUid && persisted.firebaseUid !== user.uid) {
          setLoggedAccountId(null);
          setCachedLoggedAccount(null);
          clearPersistedTeamSession();
        }
      }
    });
    return () => unsubscribeAuth();
  }, []);

  useEffect(() => {
    if (!firebaseAuthReady || !firebaseUser || !firebaseUser.emailVerified) {
      return;
    }

    const unsubscribeFirestore = subscribeToCampaignFirestore(firebaseUser, {
      onAuthProfileResolved: ({ isAdmin, officerAccount }) => {
        if (!isAdmin && !officerAccount) {
          setAuthAccessDenied(true);
          setAccounts([]);
          setAccountsLoadedFromFirestore(true);
          setLoggedAccountId(null);
          setCachedLoggedAccount(null);
          clearPersistedTeamSession();
        } else {
          setAuthAccessDenied(false);
        }
      },
      onWilayah: (nextConfigs, nextDusuns) => {
        setTpsConfigs(nextConfigs);
        setDusunList(nextDusuns);
      },
      onEVoteConfig: (nextCfg) => {
        setEVoteConfig(nextCfg);
      },
      onQuickCountFieldOpen: (isOpen) => {
        setQuickCountFieldOpen(isOpen);
        writeCachedQuickCountFieldOpen(isOpen);
      },
      onTpsResults: (nextResults) => {
        setTpsResults(nextResults);
      },
      onAccounts: (nextAccounts) => {
        setAuthAccessDenied(false);
        setAccounts(nextAccounts);
        setAccountsLoadedFromFirestore(true);

        if (!autoInviteHandledRef.current && typeof window !== 'undefined') {
          const invite = resolveInviteFromLocation(nextAccounts);
          if (invite?.autoLoginReady && invite.matchedAccount) {
            autoInviteHandledRef.current = true;
            const acc = invite.matchedAccount;
            const nextTab = getDefaultTabForRole(acc.peran, {
              quickCountFieldOpen: quickCountFieldOpenRef.current,
            });
            setLoggedAccountId(acc.id);
            setCachedLoggedAccount(sanitizeAccountForStorage(acc));
            setCurrentRole(acc.peran);
            setActiveTab(nextTab);
            writePersistedTeamSession({
              firebaseUid: firebaseUser.uid,
              accountId: acc.id,
              account: sanitizeAccountForStorage(acc),
              role: acc.peran,
              activeTab: nextTab,
              savedAt: new Date().toISOString(),
            });
            const url = new URL(window.location.href);
            url.searchParams.delete('k');
            url.searchParams.delete('pin');
            window.history.replaceState({}, '', url.pathname + url.search + url.hash);
            setToast({
              title: `Masuk Otomatis 1-Klik (${
                acc.assignedTps === 'SEMUA' ? 'Posko Pusat' : acc.assignedTps
              })`,
              body: `Selamat bertugas, ${acc.namaTim} — ${acc.namaKetua}.`,
            });
            return;
          }
        }

        const currentId = loggedAccountIdRef.current;
        if (currentId) {
          const matched = nextAccounts.find((a) => a.id === currentId);
          if (!matched || !matched.aktif) {
            setLoggedAccountId(null);
            setCachedLoggedAccount(null);
            clearPersistedTeamSession();
            if (matched && !matched.aktif) {
              setToast({
                title: 'Akun Dinonaktifkan',
                body: `Akun "${matched.namaTim}" sedang dinonaktifkan oleh Admin Pusat.`,
              });
            }
          } else {
            setCachedLoggedAccount(sanitizeAccountForStorage(matched));
          }
        }
      },
      onTeam: (nextTeam) => {
        setTeam(nextTeam);
      },
      onDptList: (nextDpt) => {
        setDptList(nextDpt);
      },
      onVoters: (nextVoters) => {
        setVoters(nextVoters);
      },
      onVoterLocks: (nextLocks) => {
        setVoterLocks(nextLocks);
      },
      onAgenda: (nextAgenda) => {
        setAgenda(nextAgenda);
      },
      onLogistics: (nextLogistics) => {
        setLogistics(nextLogistics);
      },
      onNotifications: (nextNotifications, newlyAdded) => {
        setNotifications(nextNotifications);
        if (newlyAdded.length > 0) {
          const latest = newlyAdded[0];
          if (latest.kategori === 'real-count' && !isFullAccessViewRef.current) {
            return;
          }
          setToast({ title: latest.judul, body: latest.pesan });
          triggerBrowserPushNotification(latest.judul, latest.pesan, latest.kategori);
        }
      },
      onEVoteBallots: (nextBallots) => {
        setEVoteBallots(nextBallots);
      },
    });

    return () => {
      unsubscribeFirestore();
    };
  }, [firebaseAuthReady, firebaseUser]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.title = isEVoteBoothOpen
      ? 'E-Voting PilkadesGaspollWakan2027 — Bilik Suara Resmi'
      : 'PilkadesGaspollWakan2027 — Desa Wakan';
  }, [isEVoteBoothOpen]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!canAccessTab(currentRole, activeTab, { quickCountFieldOpen })) {
      setActiveTab(getDefaultTabForRole(currentRole, { quickCountFieldOpen }));
    }
  }, [currentRole, activeTab, quickCountFieldOpen]);

  useEffect(() => {
    if (!firebaseUser || !loggedAccount) return;
    writePersistedTeamSession({
      firebaseUid: firebaseUser.uid,
      accountId: loggedAccount.id,
      account: sanitizeAccountForStorage(loggedAccount),
      role: currentRole,
      activeTab,
      savedAt: new Date().toISOString(),
    });
  }, [firebaseUser, loggedAccount, currentRole, activeTab]);

  const requireAuthUid = (): string | null => {
    if (!firebaseUser) {
      setToast({
        title: 'Akun Google Belum Terhubung',
        body: 'Silakan masuk dengan akun Google terlebih dahulu untuk menyinkronkan ke Firestore.',
      });
      return null;
    }
    return firebaseUser.uid;
  };

  const handleSignInGoogle = async () => {
    const cred = await signInWithGooglePopup();
    if (cred.user) {
      setToast({
        title: 'Firebase Firestore Terhubung',
        body: `Akun Google ${cred.user.email || ''} aktif. Silakan masuk dengan akun tim.`,
      });
    }
  };

  const handleSignOutGoogle = async () => {
    await signOutFirebase();
    setLoggedAccountId(null);
    setCachedLoggedAccount(null);
    setAccountsLoadedFromFirestore(false);
    setAuthAccessDenied(false);
    setVoterLocks([]);
    clearPersistedTeamSession();
    setIsNotifOpen(false);
    setToast(null);
  };

  const dispatchPushUpdate = (
    judul: string,
    pesan: string,
    kategori: PushNotificationItem['kategori'],
    pengirim: string
  ) => {
    const uid = requireAuthUid();
    if (!uid) return;
    void addNotificationToFirestore(uid, judul, pesan, kategori, pengirim);

    if (kategori === 'real-count' && !isFullAccessView) {
      setToast({
        title: 'Suara Berhasil Dikirim',
        body: 'Laporan perolehan suara telah diterima Posko Pusat. Hasil rekap hanya tampil di dashboard Admin & Calon Kades.',
      });
      return;
    }

    setToast({ title: judul, body: pesan });
    triggerBrowserPushNotification(judul, pesan, kategori);
  };

  const handleLoginSuccess = (account: TeamAccount, selectedTps: string | 'SEMUA') => {
    const nowIso = new Date().toISOString();
    const nextTab = getDefaultTabForRole(account.peran, { quickCountFieldOpen });
    const sanitized = sanitizeAccountForStorage(account);
    setLoggedAccountId(account.id);
    setCachedLoggedAccount(sanitized);
    setCurrentRole(account.peran);
    setActiveTab(nextTab);
    writePersistedTeamSession({
      firebaseUid: firebaseUser?.uid ?? null,
      accountId: account.id,
      account: sanitized,
      role: account.peran,
      activeTab: nextTab,
      savedAt: nowIso,
    });

    if (firebaseUser) {
      void updateTeamAccountInFirestore(account, { lastLoginAt: nowIso }).catch(() => {
        // Ignore non-critical lastLoginAt write failure for officers without direct account update access
      });
    }

    setToast({
      title: `Login Berhasil (${selectedTps === 'SEMUA' ? 'Posko Pusat' : selectedTps})`,
      body: `Selamat bertugas, ${account.namaTim} — ${account.namaKetua}.`,
    });
  };

  const handleLogout = () => {
    setLoggedAccountId(null);
    setCachedLoggedAccount(null);
    clearPersistedTeamSession();
    setIsNotifOpen(false);
    setToast(null);
  };

  const handleRoleChange = (newRole: UserRole) => {
    setCurrentRole(newRole);
    setActiveTab(getDefaultTabForRole(newRole, { quickCountFieldOpen }));
    const profile = ROLE_PROFILES[newRole];
    setToast({
      title: `Mode Simulasi: ${profile.label}`,
      body: `Tampilan disimulasikan sebagai ${profile.namaPengguna}.`,
    });
  };

  const handleEnablePush = async () => {
    const result = await requestPushPermission();
    setPushPermission(result);
    if (result === 'granted') {
      await triggerBrowserPushNotification(
        'PilkadesGaspollWakan2027 Aktif',
        'Notifikasi push real-time Desa Wakan telah diaktifkan di perangkat Anda.'
      );
      setToast({
        title: 'Push Notifikasi Aktif',
        body: 'Pembaruan 12 TPS dan agenda akan muncul otomatis di perangkat Anda.',
      });
    }
  };

  // Voter CRUD handlers (Firestore)
  const handleAddVoter = async (
    payload: Omit<Voter, 'id' | 'updatedAt'>
  ): Promise<VoterMutationResult> => {
    const uid = requireAuthUid();
    if (!uid) {
      return {
        ok: false,
        reason: 'error',
        errorMessage: 'Akun Google belum terhubung. Silakan login ulang.',
      };
    }
    const result = await addVoterToFirestore(uid, payload);
    if (!result.ok) {
      if (result.reason === 'duplicate') {
        setToast({
          title: 'Ditolak: Data Sudah Diinput',
          body: `${result.existingNama || payload.nama} (${result.existingTps || payload.tps}) sudah diinput oleh ${result.existingPerekrut || 'petugas lain'}.`,
        });
      } else {
        setToast({
          title: 'Gagal Menyimpan Pemilih',
          body: result.errorMessage || 'Terjadi kendala saat menyimpan ke Firestore.',
        });
      }
      return result;
    }

    if (payload.status === 'pasti') {
      setToast({
        title: `Dukungan Baru di Dusun ${payload.dusun}`,
        body: `${payload.nama} (RT ${payload.rt} · ${payload.tps}) terdata Pasti Mendukung.`,
      });
    } else {
      setToast({
        title: 'Data Pemilih Tersimpan (Sudah Diinput)',
        body: `${payload.nama} (${payload.dusun} · ${payload.tps}) disinkronkan real-time.`,
      });
    }
    return result;
  };

  const handleUpdateVoter = async (
    id: string,
    updates: Omit<Voter, 'id' | 'updatedAt'>
  ): Promise<VoterMutationResult> => {
    const uid = requireAuthUid();
    if (!uid) {
      return {
        ok: false,
        reason: 'error',
        errorMessage: 'Akun Google belum terhubung. Silakan login ulang.',
      };
    }
    const previousVoter = voters.find((v) => v.id === id);
    const result = await updateVoterInFirestore(
      uid,
      id,
      updates,
      previousVoter,
      isFullAccessRole(currentRole)
    );
    if (!result.ok) {
      setToast({
        title:
          result.reason === 'duplicate'
            ? 'Ditolak: Data Sudah Diinput'
            : 'Gagal Memperbarui Pemilih',
        body:
          result.reason === 'duplicate'
            ? `${result.existingNama || updates.nama} sudah tercatat oleh ${result.existingPerekrut || 'petugas lain'}.`
            : result.errorMessage || 'Terjadi kendala saat memperbarui Firestore.',
      });
      return result;
    }
    setToast({
      title: 'Data Pemilih Diperbarui',
      body: `Status dukungan ${updates.nama} berhasil disimpan di Firestore.`,
    });
    return result;
  };

  const handleDeleteVoter = (id: string) => {
    if (!requireAuthUid()) return;
    const targetVoter = voters.find((v) => v.id === id);
    void deleteVoterInFirestore(id, targetVoter);
    setToast({
      title: 'Data Pemilih Dihapus',
      body: 'Rekapitulasi suara wilayah dan kunci anti-duplikasi telah disesuaikan.',
    });
  };

  // DPT 2027 handlers (Firestore)
  const handleAddDptEntry = (entry: Omit<DptEntry, 'id'>) => {
    const uid = requireAuthUid();
    if (!uid) return;
    void addDptEntryToFirestore(uid, entry);
    setToast({
      title: 'Warga Ditambahkan ke DPT 2027',
      body: `${entry.nama} (Dusun ${entry.dusun} · ${entry.tps}) tersimpan di Firestore.`,
    });
  };

  const handleUpdateDptEntry = (id: string, updates: Omit<DptEntry, 'id'>) => {
    if (!requireAuthUid()) return;
    void updateDptEntryInFirestore(id, updates, voters);
    setToast({
      title: 'Data DPT 2027 Diperbarui',
      body: `${updates.nama} kini tercatat di Dusun ${updates.dusun} · ${updates.tps}.`,
    });
  };

  const handleImportDptEntries = (entries: Omit<DptEntry, 'id'>[]) => {
    const uid = requireAuthUid();
    if (!uid) return;
    void importDptEntriesToFirestore(uid, entries);
    setToast({
      title: 'Impor DPT 2027 Berhasil',
      body: `${entries.length} data warga berhasil disimpan ke Firebase Firestore.`,
    });
  };

  const handleSelectDptToVoter = (entry: DptEntry) => {
    setPrefillDptForVoter(entry);
    setActiveTab('pemilih');
  };

  // Simpan satu target suara keseluruhan berdasarkan total DPT (Firestore)
  const handleSaveOverallTarget = (payload: { totalDpt: number; targetSuara: number }) => {
    const uid = requireAuthUid();
    if (!uid) return;
    if (tpsConfigs.length === 0) return;

    const distributeExact = (total: number, weights: number[]): number[] => {
      const safeTotal = Math.max(0, Math.round(total));
      const n = weights.length;
      if (n === 0) return [];
      const sumW = weights.reduce((acc, w) => acc + Math.max(0, w), 0);
      const effectiveWeights = sumW > 0 ? weights.map((w) => Math.max(0, w)) : weights.map(() => 1);
      const totalWeight = effectiveWeights.reduce((acc, w) => acc + w, 0);

      const raw = effectiveWeights.map((w, idx) => {
        const exact = (safeTotal * w) / totalWeight;
        const floor = Math.floor(exact);
        return { idx, floor, rem: exact - floor };
      });
      let remainder = safeTotal - raw.reduce((acc, r) => acc + r.floor, 0);
      const byRem = [...raw].sort((a, b) => b.rem - a.rem || a.idx - b.idx);
      for (let i = 0; i < remainder; i += 1) {
        raw[byRem[i % n].idx].floor += 1;
      }
      return raw.map((r) => r.floor);
    };

    const dptWeights = tpsConfigs.map((cfg) => {
      const listed = dptList.filter((d) => d.tps === cfg.nomor).length;
      return listed > 0 ? listed : cfg.dpt > 0 ? cfg.dpt : Math.max(1, cfg.dusuns.length);
    });
    const distributedDpt = distributeExact(payload.totalDpt, dptWeights);
    const distributedTarget = distributeExact(payload.targetSuara, distributedDpt);

    const nextConfigs: TpsConfig[] = tpsConfigs.map((cfg, idx) => ({
      ...cfg,
      dpt: distributedDpt[idx],
      targetSuara: distributedTarget[idx],
    }));

    const nextTpsResults: TpsResult[] = tpsResults.map((res) => {
      const matched = nextConfigs.find((c) => c.nomor === res.tps);
      return matched ? { ...res, dpt: matched.dpt } : res;
    });

    setTpsConfigs(nextConfigs);
    setTpsResults(nextTpsResults);
    void saveWilayahToFirestore(uid, nextConfigs, dusunList, nextTpsResults);

    const pct =
      payload.totalDpt > 0
        ? Number(((payload.targetSuara / payload.totalDpt) * 100).toFixed(1))
        : 0;
    setToast({
      title: 'Target Suara Keseluruhan Disimpan',
      body: `Target ${payload.targetSuara.toLocaleString('id-ID')} suara (${pct}% dari ${payload.totalDpt.toLocaleString('id-ID')} DPT) aktif di Dashboard.`,
    });
  };

  // Wilayah & Penggabungan TPS handlers (Firestore)
  const handleSaveTpsConfig = (
    originalId: string | null,
    payload: {
      nomor: string;
      lokasi: string;
      dpt: number;
      targetSuara: number;
      dusuns: DusunName[];
    }
  ): string | null => {
    const uid = requireAuthUid();
    if (!uid) return 'Akun Google belum terhubung ke Firestore.';
    const trimmedNomor = payload.nomor.trim();
    if (!trimmedNomor) return 'No. TPS wajib diisi.';
    const dupNomor = tpsConfigs.find(
      (t) =>
        t.id !== originalId &&
        t.nomor.trim().toLowerCase() === trimmedNomor.toLowerCase()
    );
    if (dupNomor) {
      return `Nomor "${trimmedNomor}" sudah digunakan TPS lain.`;
    }

    const oldCfg = originalId ? tpsConfigs.find((t) => t.id === originalId) : undefined;
    const selectedSet = new Set(payload.dusuns);
    const oldNomor = oldCfg?.nomor;

    const nextConfigs =
      originalId && oldCfg
        ? tpsConfigs.map((t) =>
            t.id === originalId
              ? {
                  ...t,
                  nomor: trimmedNomor,
                  lokasi: payload.lokasi,
                  dpt: payload.dpt,
                  targetSuara: payload.targetSuara,
                  dusuns: [...payload.dusuns],
                }
              : {
                  ...t,
                  dusuns: t.dusuns.filter((d) => !selectedSet.has(d)),
                }
          )
        : [
            ...tpsConfigs.map((t) => ({
              ...t,
              dusuns: t.dusuns.filter((d) => !selectedSet.has(d)),
            })),
            {
              id: `tps-cfg-${Date.now()}`,
              nomor: trimmedNomor,
              lokasi: payload.lokasi,
              dpt: payload.dpt,
              targetSuara: payload.targetSuara,
              baselinePasti: 0,
              baselineRagu: 0,
              baselineKompetitor: 0,
              dusuns: [...payload.dusuns],
            },
          ];

    const hasExistingResult = oldNomor ? tpsResults.some((r) => r.tps === oldNomor) : false;
    const updatedResults = tpsResults.map((r) => {
      if (oldNomor && r.tps === oldNomor) {
        return {
          ...r,
          tps: trimmedNomor,
          dusuns: [...payload.dusuns],
          dpt: payload.dpt,
        };
      }
      return {
        ...r,
        dusuns: r.dusuns.filter((d) => !selectedSet.has(d)),
      };
    });
    const nextTpsResults: TpsResult[] = hasExistingResult
      ? updatedResults
      : [
          ...updatedResults,
          {
            tps: trimmedNomor,
            dusuns: [...payload.dusuns],
            dpt: payload.dpt,
            suaraKita: 0,
            suaraKompetitor: 0,
            suaraTidakSah: 0,
            terlaporkan: false,
            saksiNama: '',
            fotoC1Url: null,
            fotoC1Nama: null,
            catatan: '',
            updatedAt: null,
          },
        ];

    void saveWilayahToFirestore(uid, nextConfigs, dusunList, nextTpsResults);
    setToast({
      title: `${trimmedNomor} Diperbarui`,
      body: `Penggabungan ${payload.dusuns.length} dusun ke ${trimmedNomor} otomatis tersimpan di Firestore.`,
    });
    return null;
  };

  const handleDeleteTpsConfig = (tpsId: string) => {
    const uid = requireAuthUid();
    if (!uid) return;
    const target = tpsConfigs.find((t) => t.id === tpsId);
    if (!target || tpsConfigs.length <= 1) return;
    const remaining = tpsConfigs.filter((t) => t.id !== tpsId);
    const nextResults = tpsResults.filter((r) => r.tps !== target.nomor);
    void saveWilayahToFirestore(uid, remaining, dusunList, nextResults);
    setToast({
      title: `${target.nomor} Dihapus`,
      body: `Daftar TPS kini berjumlah ${remaining.length} TPS.`,
    });
  };

  const handleRenameDusun = (oldName: DusunName, newName: DusunName): string | null => {
    const uid = requireAuthUid();
    if (!uid) return 'Akun Google belum terhubung ke Firestore.';
    const trimmed = newName.trim();
    if (!trimmed) return 'Nama dusun tidak boleh kosong.';
    const dup = dusunList.find(
      (d) => d !== oldName && d.toLowerCase() === trimmed.toLowerCase()
    );
    if (dup) {
      return `Nama dusun "${trimmed}" sudah ada di daftar.`;
    }

    const nextDusuns = dusunList.map((d) => (d === oldName ? trimmed : d));
    const nextConfigs = tpsConfigs.map((cfg) => ({
      ...cfg,
      dusuns: cfg.dusuns.map((d) => (d === oldName ? trimmed : d)),
    }));
    const nextResults = tpsResults.map((r) => ({
      ...r,
      dusuns: r.dusuns.map((d) => (d === oldName ? trimmed : d)),
    }));

    void saveWilayahToFirestore(uid, nextConfigs, nextDusuns, nextResults);
    setToast({
      title: 'Nama Dusun Diperbarui',
      body: `Dusun "${oldName}" resmi diganti menjadi "${trimmed}" di Firestore.`,
    });
    return null;
  };

  const handleAssignDusunToTps = (dusun: DusunName, targetTpsNomor: string) => {
    const uid = requireAuthUid();
    if (!uid) return;
    const nextConfigs = tpsConfigs.map((cfg) => {
      const cleaned = cfg.dusuns.filter((d) => d !== dusun);
      return cfg.nomor === targetTpsNomor
        ? { ...cfg, dusuns: [...cleaned, dusun] }
        : { ...cfg, dusuns: cleaned };
    });
    const nextResults = tpsResults.map((r) => {
      const cleaned = r.dusuns.filter((d) => d !== dusun);
      return r.tps === targetTpsNomor
        ? { ...r, dusuns: [...cleaned, dusun] }
        : { ...r, dusuns: cleaned };
    });
    void saveWilayahToFirestore(uid, nextConfigs, dusunList, nextResults);
    setToast({
      title: 'Dusun Digabungkan ke TPS',
      body: `Dusun ${dusun} dipindah ke ${targetTpsNomor} di Firestore.`,
    });
  };

  const handleAddDusun = (namaDusun: DusunName, targetTpsNomor: string): string | null => {
    const uid = requireAuthUid();
    if (!uid) return 'Akun Google belum terhubung ke Firestore.';
    const trimmed = namaDusun.trim();
    if (!trimmed) return 'Nama dusun wajib diisi.';
    if (dusunList.some((d) => d.toLowerCase() === trimmed.toLowerCase())) {
      return `Dusun "${trimmed}" sudah ada di daftar.`;
    }
    const nextDusuns = [...dusunList, trimmed];
    const nextConfigs = tpsConfigs.map((cfg) =>
      cfg.nomor === targetTpsNomor ? { ...cfg, dusuns: [...cfg.dusuns, trimmed] } : cfg
    );
    const nextResults = tpsResults.map((r) =>
      r.tps === targetTpsNomor ? { ...r, dusuns: [...r.dusuns, trimmed] } : r
    );
    void saveWilayahToFirestore(uid, nextConfigs, nextDusuns, nextResults);
    setToast({
      title: 'Dusun Baru Ditambahkan',
      body: `Dusun ${trimmed} bergabung ke ${targetTpsNomor}.`,
    });
    return null;
  };

  // Team & Account handlers (Firestore)
  const handleAddTeamMember = (member: Omit<TeamMember, 'id'>) => {
    const uid = requireAuthUid();
    if (!uid) return;
    void addTeamMemberToFirestore(uid, member);
    setToast({
      title: 'Anggota Tim Ditambahkan',
      body: `${member.nama} bergabung sebagai ${member.peran}.`,
    });
  };

  const handleAddAccount = (account: Omit<TeamAccount, 'id' | 'lastLoginAt'>) => {
    const uid = requireAuthUid();
    if (!uid) return;
    void addTeamAccountToFirestore(uid, account);
    setToast({
      title: 'Akun Tim Dibuat',
      body: `${account.namaTim} ditetapkan login khusus di ${account.assignedTps}.`,
    });
  };

  const handleUpdateAccountTps = (accountId: string, assignedTps: string | 'SEMUA') => {
    if (!requireAuthUid()) return;
    const target = accounts.find((a) => a.id === accountId);
    if (!target) return;
    void updateTeamAccountInFirestore(target, { assignedTps });
    setToast({
      title: 'Penetapan TPS Diperbarui',
      body: `${target.namaTim} kini hanya dapat login di ${assignedTps}.`,
    });
  };

  const handleUpdateAccountDetails = (
    accountId: string,
    updates: { namaTim: string; namaKetua: string; pin: string; googleEmail: string }
  ) => {
    if (!requireAuthUid()) return;
    const target = accounts.find((a) => a.id === accountId);
    if (!target) return;
    const cleanEmail = updates.googleEmail.trim().toLowerCase();
    void updateTeamAccountInFirestore(target, {
      namaTim: updates.namaTim.trim(),
      namaKetua: updates.namaKetua.trim(),
      pin: updates.pin.trim(),
      googleEmail: cleanEmail,
    });
    setToast({
      title: 'Akun Tim Diperbarui',
      body: cleanEmail
        ? `${updates.namaTim.trim()} kini terhubung ke ${cleanEmail} di Firestore.`
        : `PIN & profil ${updates.namaTim.trim()} berhasil diperbarui.`,
    });
  };

  const handleToggleAccountActive = (accountId: string) => {
    if (!requireAuthUid()) return;
    if (accountId === 'acc-admin' || accountId === 'acc-cakades') return;
    const target = accounts.find((a) => a.id === accountId);
    if (!target) return;
    void updateTeamAccountInFirestore(target, { aktif: !target.aktif });
  };

  const handleDeleteAccount = (accountId: string) => {
    if (!requireAuthUid()) return;
    if (accountId === 'acc-admin' || accountId === 'acc-cakades' || accountId === loggedAccountId) {
      return;
    }
    const target = accounts.find((a) => a.id === accountId);
    if (!target) return;
    void deleteTeamAccountInFirestore(target);
    setToast({
      title: 'Akun Tim Dihapus',
      body: `Akun ${target.namaTim} (${target.username}) telah dihapus dari Firestore.`,
    });
  };

  // Agenda & Logistics handlers (Firestore)
  const handleAddAgenda = (item: Omit<AgendaEvent, 'id'>) => {
    const uid = requireAuthUid();
    if (!uid) return;
    void addAgendaToFirestore(uid, item, loggedAccount?.namaKetua || 'Posko Induk');
    setToast({
      title: `Agenda Baru: ${item.judul}`,
      body: `${item.dusun} pada ${item.tanggal} pukul ${item.waktu} WITA.`,
    });
  };

  const handleUpdateAgendaStatus = (id: string, status: AgendaStatus) => {
    const uid = requireAuthUid();
    if (!uid) return;
    const target = agenda.find((a) => a.id === id);
    void updateAgendaStatusInFirestore(uid, target, id, status);
  };

  const handleAddLogistics = (item: Omit<LogisticsItem, 'id'>) => {
    const uid = requireAuthUid();
    if (!uid) return;
    void addLogisticsToFirestore(uid, item);
    setToast({
      title: 'Stok APK Ditambahkan',
      body: `${item.namaBarang} (${item.stokTotal} ${item.satuan}) siap didistribusikan ke dusun.`,
    });
  };

  const handleDistributeLogistics = (id: string, dusun: DusunName, jumlah: number) => {
    if (!requireAuthUid()) return;
    const item = logistics.find((l) => l.id === id);
    if (!item) return;
    void distributeLogisticsInFirestore(item, dusun, jumlah);
    setToast({
      title: 'Distribusi APK Dicatat',
      body: `${jumlah} unit telah didistribusikan ke Dusun ${dusun}.`,
    });
  };

  // TPS Quick Count / Real Count handler (Firestore real-time)
  const handleSaveTpsResult = (
    tpsNomor: string,
    payload: {
      suaraKita: number;
      suaraKompetitor: number;
      suaraTidakSah: number;
      suaraPerCalon?: Record<string, number>;
      saksiNama: string;
      catatan: string;
      fotoC1Url: string | null;
      fotoC1Nama: string | null;
    }
  ) => {
    const uid = requireAuthUid();
    if (!uid) return;

    const tpsCfg = tpsConfigs.find((c) => c.nomor === tpsNomor);
    const summaryText = payload.suaraPerCalon
      ? E_VOTE_CANDIDATES.map(
          (c) => `No.${c.nomorUrut}: ${payload.suaraPerCalon?.[c.nomorUrut] ?? 0}`
        ).join(' · ')
      : `Calon ${CANDIDATE_INFO.nomorUrut}: ${payload.suaraKita} vs Kompetitor: ${payload.suaraKompetitor}`;

    const judul = `Hasil Masuk ${tpsNomor}`;
    const pesan = `${summaryText} (${payload.suaraTidakSah} tidak sah).`;
    const pengirim = `${payload.saksiNama || 'Petugas'} (Saksi ${tpsNomor})`;

    void saveTpsResultToFirestore(uid, tpsNomor, tpsCfg, payload, {
      judul,
      pesan,
      pengirim,
    });

    if (!isFullAccessView) {
      setToast({
        title: 'Suara Berhasil Dikirim ke Firestore',
        body: 'Laporan perolehan suara telah tersimpan real-time untuk Posko Pusat.',
      });
    } else {
      setToast({ title: judul, body: pesan });
      triggerBrowserPushNotification(judul, pesan, 'real-count');
    }
  };

  const handleClearSingleTpsResult = (tpsNomor: string) => {
    const uid = requireAuthUid();
    if (!uid) return;
    const tpsCfg = tpsConfigs.find((c) => c.nomor === tpsNomor);
    const zeroPerCalon: Record<string, number> = {
      '01': 0,
      '02': 0,
      '03': 0,
      '04': 0,
      '05': 0,
    };

    setTpsResults((prev) =>
      prev.map((row) =>
        row.tps === tpsNomor
          ? {
              ...row,
              suaraKita: 0,
              suaraKompetitor: 0,
              suaraTidakSah: 0,
              suaraPerCalon: zeroPerCalon,
              saksiNama: '',
              fotoC1Url: null,
              fotoC1Nama: null,
              catatan: '',
              terlaporkan: false,
              updatedAt: null,
            }
          : row
      )
    );

    void clearSingleTpsResultInFirestore(uid, tpsNomor, tpsCfg);
    setToast({
      title: `Input ${tpsNomor} Dikosongkan`,
      body: `Data perolehan suara dan C1 ${tpsNomor} telah dikosongkan dan siap diisi ulang.`,
    });
  };

  const handleResetAllTpsResults = () => {
    const uid = requireAuthUid();
    if (!uid) return;
    const zeroPerCalon: Record<string, number> = {
      '01': 0,
      '02': 0,
      '03': 0,
      '04': 0,
      '05': 0,
    };

    setTpsResults(
      tpsConfigs.map((cfg) => ({
        tps: cfg.nomor,
        dusuns: [...cfg.dusuns],
        dpt: cfg.dpt,
        suaraKita: 0,
        suaraKompetitor: 0,
        suaraTidakSah: 0,
        suaraPerCalon: { ...zeroPerCalon },
        saksiNama: '',
        fotoC1Url: null,
        fotoC1Nama: null,
        catatan: '',
        terlaporkan: false,
        updatedAt: null,
      }))
    );

    void resetAllTpsResultsInFirestore(uid, tpsConfigs);
    setToast({
      title: 'Semua Input TPS Dikosongkan',
      body: 'Seluruh data perolehan suara TPS direset ke 0 (DPT, Target Suara, Pemilih, dan Akun Tim tetap aman).',
    });
  };

  const handleCastEVoteBallot = (payload: Omit<EVoteBallot, 'id' | 'votedAt'>) => {
    const uid = requireAuthUid();
    if (!uid) return;
    const normalizeKey = (val: string) =>
      val.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
    const normIncomingName = normalizeKey(payload.voterName);
    const cleanIncomingNik = (payload.nikSuffix || '').replace(/[^0-9]/g, '').slice(0, 4);

    const isDuplicate = eVoteBallots.some((existing) => {
      if (payload.dptId && existing.dptId && existing.dptId === payload.dptId) {
        return true;
      }
      const existingNik = (existing.nikSuffix || '').replace(/[^0-9]/g, '').slice(0, 4);
      const existingName = normalizeKey(existing.voterName);
      if (cleanIncomingNik && existingNik && cleanIncomingNik === existingNik) {
        if (existing.dusun === payload.dusun || existingName === normIncomingName) {
          return true;
        }
      }
      if (existing.dusun === payload.dusun && existingName === normIncomingName) {
        return true;
      }
      return false;
    });

    if (isDuplicate) return;

    const cand = E_VOTE_CANDIDATES.find((c) => c.nomorUrut === payload.candidateNomor);
    void castEVoteBallotInFirestore(uid, payload, cand?.nama);
  };

  const handleUpdateEVoteConfig = (next: EVoteConfig) => {
    const uid = requireAuthUid();
    if (!uid) return;
    void updateEVoteConfigInFirestore(uid, next);
    setToast({
      title: 'Pengaturan E-Voting Diperbarui',
      body: `Status bilik: ${next.isOpen ? 'Dibuka' : 'Ditutup'} · Kunci perangkat: ${next.lockDeviceAfterVote !== false ? 'Aktif (1x Vote)' : 'Nonaktif'}.`,
    });
  };

  const handleResetEVoteBallots = () => {
    const uid = requireAuthUid();
    if (!uid) return;
    void resetEVoteBallotsInFirestore(uid, eVoteConfig);
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem('simkades_wakan_2027_evote_device_lock_v1');
      window.sessionStorage.removeItem('simkades_wakan_2027_evote_device_lock_v1');
    }
    setToast({
      title: 'Suara E-Voting Dikosongkan',
      body: 'Seluruh suara dan kunci sesi E-Voting telah direset di Firestore.',
    });
  };

  const handleExitPublicEVoteBooth = () => {
    if (isDedicatedEVoteRoute && !loggedAccount) return;
    setIsEVoteBoothOpen(false);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('evote');
      url.searchParams.delete('mode');
      window.history.replaceState({}, '', url.pathname + url.search);
    }
  };

  const handleConfirmResetAllData = async () => {
    const uid = requireAuthUid();
    if (!uid || isResettingData) return;
    setIsResettingData(true);
    try {
      await resetAllCampaignDataInFirestore(uid);
      if (typeof window !== 'undefined') {
        window.localStorage.removeItem('simkades_wakan_2027_evote_device_lock_v1');
        window.sessionStorage.removeItem('simkades_wakan_2027_evote_device_lock_v1');
      }
      setVoters(INITIAL_VOTERS);
      setVoterLocks([]);
      setDptList(INITIAL_DPT_2027);
      setTpsConfigs(TPS_CONFIGS);
      setDusunList(DUSUN_LIST);
      setTeam(INITIAL_TEAM);
      setAgenda(INITIAL_AGENDA);
      setLogistics(INITIAL_LOGISTICS);
      setTpsResults(INITIAL_TPS_RESULTS);
      setNotifications(INITIAL_NOTIFICATIONS);
      setEVoteBallots(INITIAL_EVOTE_BALLOTS);
      setEVoteConfig(INITIAL_EVOTE_CONFIG);
      setAccounts(INITIAL_TEAM_ACCOUNTS);
      setQuickCountFieldOpen(false);
      writeCachedQuickCountFieldOpen(false);
      setIsResetConfirmOpen(false);
      setToast({
        title: 'Semua Data Input Dikosongkan',
        body: 'Seluruh data pemilih, hasil TPS, E-Voting, DPT, tim, agenda, dan notifikasi di Firestore telah dikosongkan. Aplikasi siap dipakai.',
      });
    } catch {
      setToast({
        title: 'Gagal Mengosongkan Sebagian Data',
        body: 'Periksa koneksi internet Anda lalu coba tekan tombol kosongkan data lagi.',
      });
    } finally {
      setIsResettingData(false);
    }
  };

  const handleToggleQuickCountFieldOpen = (nextOpen: boolean) => {
    const uid = requireAuthUid();
    if (!uid) return;
    setQuickCountFieldOpen(nextOpen);
    writeCachedQuickCountFieldOpen(nextOpen);
    void updateQuickCountFieldOpenInFirestore(uid, nextOpen);
    setToast({
      title: nextOpen
        ? 'Menu Quick Count Saksi TPS Diaktifkan'
        : 'Menu Quick Count Saksi TPS Ditutup Sementara',
      body: nextOpen
        ? 'Akun Saksi TPS kini dapat membuka menu input Quick Count. Akun Kordus & Relawan tetap khusus pendataan door-to-door.'
        : 'Penginputan Quick Count untuk akun Saksi TPS ditutup sementara; gunakan tabulasi Saksi TPS atau tunggu diaktifkan Admin.',
    });
  };

  if (isEVoteBoothOpen) {
    const strictVoterOnly = isDedicatedEVoteRoute || !loggedAccount;
    return (
      <EVotingView
        mode="public"
        strictVoterOnly={strictVoterOnly}
        candidates={E_VOTE_CANDIDATES}
        ballots={eVoteBallots}
        config={eVoteConfig}
        dusunList={dusunList}
        tpsConfigs={tpsConfigs}
        dptList={dptList}
        onCastBallot={handleCastEVoteBallot}
        onExitPublicBooth={strictVoterOnly ? undefined : handleExitPublicEVoteBooth}
      />
    );
  }

  if (isApkInstallPageOpen) {
    return (
      <>
        <ApkInstallModal
          mode="page"
          onContinueToApp={() => {
            setIsApkInstallPageOpen(false);
            if (typeof window !== 'undefined') {
              const url = new URL(window.location.href);
              url.searchParams.delete('apk');
              url.searchParams.delete('install');
              const cleanedPath = url.pathname.replace(/\/(apk|install)\/?$/i, '') || '/';
              window.history.replaceState({}, '', cleanedPath + url.search);
            }
          }}
        />
        <OfflineIndicator />
      </>
    );
  }

  if (!firebaseAuthReady) {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center bg-[#F5F9FC] dark:bg-[#040E21] text-slate-800 dark:text-[#EFF6FF] px-6 text-center">
        <div className="w-12 h-12 rounded-2xl border-4 border-sky-200 dark:border-[#1B3E78] border-t-[#0B3D70] dark:border-t-sky-400 animate-spin mb-4" />
        <p className="font-display text-base font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
          Menyambungkan Sesi Aplikasi...
        </p>
        <p className="text-xs text-slate-500 dark:text-sky-300/80 mt-1">
          Memulihkan akun login &amp; sinkronisasi Firebase Firestore
        </p>
      </div>
    );
  }

  if (!loggedAccount || !firebaseUser) {
    return (
      <>
        <LoginGate
          accounts={accounts}
          tpsConfigs={tpsConfigs}
          onLoginSuccess={handleLoginSuccess}
          allowEVoting={eVoteConfig.allowPublicAccess && eVoteConfig.isOpen}
          onOpenEVoting={() => setIsEVoteBoothOpen(true)}
          onOpenInstallApk={() => setIsApkInstallModalOpen(true)}
          firebaseUser={
            firebaseUser
              ? { email: firebaseUser.email, displayName: firebaseUser.displayName }
              : null
          }
          firebaseAuthReady={firebaseAuthReady}
          authAccessDenied={authAccessDenied}
          onSignInGoogle={handleSignInGoogle}
          onSignOutGoogle={handleSignOutGoogle}
        />
        <ApkInstallModal
          mode="modal"
          isOpen={isApkInstallModalOpen}
          onClose={() => setIsApkInstallModalOpen(false)}
        />
        <OfflineIndicator />
      </>
    );
  }

  const visibleNotifications = isFullAccessView
    ? notifications
    : notifications.filter((n) => n.kategori !== 'real-count');
  const unreadCount = visibleNotifications.filter((n) => !n.dibaca).length;
  const resolvedTab = canAccessTab(currentRole, activeTab, { quickCountFieldOpen })
    ? activeTab
    : getDefaultTabForRole(currentRole, { quickCountFieldOpen });

  return (
    <div className="min-h-screen w-full flex flex-col bg-[#F5F9FC] dark:bg-[#040E21] text-slate-900 dark:text-[#EFF6FF] transition-colors duration-200 overflow-x-hidden">
      <Header
        activeTab={resolvedTab}
        onSelectTab={setActiveTab}
        currentRole={currentRole}
        onChangeRole={handleRoleChange}
        loggedAccount={loggedAccount}
        onLogout={handleLogout}
        onOpenLoginModal={() => setIsQuickLoginOpen(true)}
        unreadCount={unreadCount}
        onOpenNotifications={() => setIsNotifOpen(true)}
        onOpenInstallApk={() => setIsApkInstallModalOpen(true)}
        quickCountFieldOpen={quickCountFieldOpen}
        onToggleSidebar={handleToggleSidebar}
        isDesktopSidebarOpen={isDesktopSidebarOpen}
        isFullscreen={isFullscreen}
        onToggleFullscreen={handleToggleFullscreen}
      />

      <div className="flex-1 flex w-full min-w-0">
        <AppSidebar
          activeTab={resolvedTab}
          onSelectTab={setActiveTab}
          currentRole={currentRole}
          loggedAccount={loggedAccount}
          quickCountFieldOpen={quickCountFieldOpen}
          isMobileOpen={isMobileMenuOpen}
          onCloseMobile={() => setIsMobileMenuOpen(false)}
          isDesktopOpen={isDesktopSidebarOpen}
          isFullscreen={isFullscreen}
          onToggleFullscreen={handleToggleFullscreen}
          onLogout={handleLogout}
          onRequestResetData={() => setIsResetConfirmOpen(true)}
        />

        <div className="flex-1 flex flex-col min-w-0 w-full">
          <main className="flex-1 w-full px-3 sm:px-5 lg:px-6 pt-4 sm:pt-5 pb-8">
        {resolvedTab === 'dashboard' && (
          <DashboardView
            currentRole={currentRole}
            loggedAccount={loggedAccount}
            voters={voters}
            dptList={dptList}
            team={team}
            tpsResults={tpsResults}
            tpsConfigs={tpsConfigs}
            dusunList={dusunList}
            onNavigate={setActiveTab}
            onQuickAddVoter={() => {
              setOpenAddVoterTrigger(true);
              setActiveTab('pemilih');
            }}
          />
        )}

        {resolvedTab === 'dpt' && (
          <DptView
            currentRole={currentRole}
            loggedAccount={loggedAccount}
            dptList={dptList}
            voters={voters}
            voterLocks={voterLocks}
            eVoteBallots={eVoteBallots}
            tpsConfigs={tpsConfigs}
            dusunList={dusunList}
            onAddDptEntry={handleAddDptEntry}
            onUpdateDptEntry={handleUpdateDptEntry}
            onImportDptEntries={handleImportDptEntries}
            onSelectDptToVoter={handleSelectDptToVoter}
            onOpenWilayahEditor={() => setIsWilayahEditorOpen(true)}
          />
        )}

        {resolvedTab === 'target' && (
          <TargetSuaraView
            dptList={dptList}
            tpsConfigs={tpsConfigs}
            voters={voters}
            onSaveOverallTarget={handleSaveOverallTarget}
            onNavigate={setActiveTab}
          />
        )}

        {resolvedTab === 'pemilih' && (
          <VotersView
            currentRole={currentRole}
            loggedAccount={loggedAccount}
            voters={voters}
            voterLocks={voterLocks}
            dptList={dptList}
            tpsConfigs={tpsConfigs}
            dusunList={dusunList}
            onAddVoter={handleAddVoter}
            onUpdateVoter={handleUpdateVoter}
            onDeleteVoter={handleDeleteVoter}
            openAddOnMount={openAddVoterTrigger}
            onConsumeOpenAdd={() => setOpenAddVoterTrigger(false)}
            prefillFromDpt={prefillDptForVoter}
            onConsumePrefillDpt={() => setPrefillDptForVoter(null)}
            currentUserUid={firebaseUser.uid}
            isAdminRole={isFullAccessRole(currentRole)}
          />
        )}

        {resolvedTab === 'tim' && (
          <TeamView
            currentRole={currentRole}
            loggedAccount={loggedAccount}
            team={team}
            accounts={accounts}
            tpsConfigs={tpsConfigs}
            dusunList={dusunList}
            onAddMember={handleAddTeamMember}
            onAddAccount={handleAddAccount}
            onUpdateAccountTps={handleUpdateAccountTps}
            onUpdateAccountDetails={handleUpdateAccountDetails}
            onToggleAccountActive={handleToggleAccountActive}
            onDeleteAccount={handleDeleteAccount}
            onOpenWilayahEditor={() => setIsWilayahEditorOpen(true)}
            quickCountFieldOpen={quickCountFieldOpen}
            onToggleQuickCountFieldOpen={handleToggleQuickCountFieldOpen}
            eVoteOpen={eVoteConfig.isOpen}
            onToggleEVoteOpen={(nextOpen) =>
              handleUpdateEVoteConfig({ ...eVoteConfig, isOpen: nextOpen })
            }
          />
        )}

        {resolvedTab === 'agenda' && (
          <AgendaLogisticsView
            currentRole={currentRole}
            agenda={agenda}
            logistics={logistics}
            dusunList={dusunList}
            onAddAgenda={handleAddAgenda}
            onUpdateAgendaStatus={handleUpdateAgendaStatus}
            onAddLogistics={handleAddLogistics}
            onDistributeLogistics={handleDistributeLogistics}
          />
        )}

        {resolvedTab === 'quickcount' && (
          <QuickCountView
            currentRole={currentRole}
            loggedAccount={loggedAccount}
            tpsResults={tpsResults}
            tpsConfigs={tpsConfigs}
            dptList={dptList}
            eVoteBallots={eVoteBallots}
            onSaveTpsResult={handleSaveTpsResult}
            onClearSingleTpsResult={handleClearSingleTpsResult}
            onResetAllTpsResults={handleResetAllTpsResults}
            onNavigateToDpt={() => setActiveTab('dpt')}
            onOpenWilayahEditor={() => setIsWilayahEditorOpen(true)}
            quickCountFieldOpen={quickCountFieldOpen}
            onToggleQuickCountFieldOpen={handleToggleQuickCountFieldOpen}
          />
        )}

        {resolvedTab === 'saksi' && (
          <TpsTabulationView
            currentRole={currentRole}
            loggedAccount={loggedAccount}
            tpsResults={tpsResults}
            tpsConfigs={tpsConfigs}
            dptList={dptList}
            voters={voters}
            onSaveTpsResult={handleSaveTpsResult}
            onClearSingleTpsResult={handleClearSingleTpsResult}
            onResetAllTpsResults={handleResetAllTpsResults}
            onOpenWilayahEditor={() => setIsWilayahEditorOpen(true)}
          />
        )}

        {resolvedTab === 'evoting' && (
          <EVotingView
            mode="admin"
            candidates={E_VOTE_CANDIDATES}
            ballots={eVoteBallots}
            config={eVoteConfig}
            dusunList={dusunList}
            tpsConfigs={tpsConfigs}
            dptList={dptList}
            onCastBallot={handleCastEVoteBallot}
            onUpdateConfig={handleUpdateEVoteConfig}
            onResetBallots={handleResetEVoteBallots}
            onOpenPublicBooth={() => setIsEVoteBoothOpen(true)}
          />
        )}
          </main>

          <footer className="hidden lg:block border-t border-sky-100 dark:border-[#1B3E78] bg-white dark:bg-[#091C3D]">
            <div className="w-full px-5 lg:px-6 py-3.5 flex items-center justify-between text-xs text-slate-500 dark:text-sky-300/80">
              <p>
                PilkadesGaspollWakan2027 · {dusunList.length} Dusun &amp; {tpsConfigs.length} TPS Desa Wakan, Kec. Jerowaru, Lombok Timur, NTB
              </p>
              {isFullAccessRole(currentRole) && loggedAccount.assignedTps === 'SEMUA' && (
                <button
                  type="button"
                  onClick={() => setIsResetConfirmOpen(true)}
                  className="inline-flex items-center gap-1.5 text-slate-600 dark:text-sky-200 hover:text-[#0B3D70] dark:hover:text-sky-400 font-medium"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Kosongkan Semua Data Input
                </button>
              )}
            </div>
          </footer>
        </div>
      </div>

      {isResetConfirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 dark:bg-black/75 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-confirm-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-2xl p-5 space-y-4">
            <div className="space-y-1.5">
              <h2
                id="reset-confirm-title"
                className="font-display text-base sm:text-lg font-bold text-[#0B3D70] dark:text-[#EFF6FF]"
              >
                Kosongkan Semua Data Input?
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-sky-200/85 leading-relaxed">
                Tindakan ini akan menghapus seluruh data pemilih door-to-door, pengunci anti-ganda, input suara TPS/C1 saksi, suara E-Voting, DPT, daftar anggota tim/akun petugas, agenda, logistik, dan notifikasi di Firestore sehingga aplikasi kembali bersih siap pakai.
              </p>
            </div>
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
              <button
                type="button"
                disabled={isResettingData}
                onClick={() => setIsResetConfirmOpen(false)}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-[#1B3E78] text-xs sm:text-sm font-semibold text-slate-700 dark:text-sky-100 hover:bg-slate-50 dark:hover:bg-[#0E2854] disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isResettingData}
                onClick={() => void handleConfirmResetAllData()}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-bold disabled:opacity-60"
              >
                {isResettingData ? 'Sedang Mengosongkan...' : 'Ya, Kosongkan Sekarang'}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 sm:bottom-6 right-3 left-3 sm:left-auto sm:w-96 z-50 rounded-2xl bg-gradient-to-r from-[#093461] to-[#08695B] dark:from-[#05142E] dark:to-[#0E3573] text-white border border-emerald-400/40 dark:border-sky-400/45 shadow-2xl p-4 flex items-start gap-3"
        >
          <span className="w-8 h-8 rounded-lg bg-emerald-500/25 dark:bg-sky-500/25 border border-emerald-300/40 dark:border-sky-300/45 flex items-center justify-center shrink-0">
            <Bell className="w-4 h-4 text-emerald-200 dark:text-sky-200" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-display text-sm font-bold text-white leading-snug">
              {toast.title}
            </p>
            <p className="text-xs text-slate-200 dark:text-sky-100/90 mt-0.5 leading-relaxed">{toast.body}</p>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Tutup pemberitahuan"
            className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg text-slate-300 dark:text-sky-200 hover:bg-white/10 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <PushNotificationDrawer
        isOpen={isNotifOpen}
        onClose={() => setIsNotifOpen(false)}
        notifications={visibleNotifications}
        onMarkAllRead={() => void markAllNotificationsReadInFirestore(notifications)}
        pushPermission={pushPermission}
        onEnablePush={handleEnablePush}
        onSendBroadcast={(judul, pesan) =>
          dispatchPushUpdate(
            judul,
            pesan,
            'siaran',
            `${loggedAccount.namaKetua} (${loggedAccount.namaTim})`
          )
        }
        currentRole={currentRole}
      />

      <WilayahTpsEditorModal
        isOpen={isWilayahEditorOpen}
        onClose={() => setIsWilayahEditorOpen(false)}
        tpsConfigs={tpsConfigs}
        dusunList={dusunList}
        onSaveTpsConfig={handleSaveTpsConfig}
        onDeleteTpsConfig={handleDeleteTpsConfig}
        onRenameDusun={handleRenameDusun}
        onAssignDusunToTps={handleAssignDusunToTps}
        onAddDusun={handleAddDusun}
      />

      <QuickLoginModal
        isOpen={isQuickLoginOpen}
        onClose={() => setIsQuickLoginOpen(false)}
        accounts={accounts}
        tpsConfigs={tpsConfigs}
        currentAccount={loggedAccount}
        onLoginSuccess={handleLoginSuccess}
      />

      <ApkInstallModal
        mode="modal"
        isOpen={isApkInstallModalOpen}
        onClose={() => setIsApkInstallModalOpen(false)}
      />

      <OfflineIndicator />
    </div>
  );
}
