import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  Unsubscribe,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  DUSUN_LIST,
  INITIAL_EVOTE_CONFIG,
  INITIAL_TEAM_ACCOUNTS,
  INITIAL_TPS_RESULTS,
  TPS_CONFIGS,
} from '../data/mockWakanData';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  AgendaEvent,
  AgendaStatus,
  DptEntry,
  DusunName,
  EVoteBallot,
  EVoteConfig,
  LogisticsItem,
  PushNotificationItem,
  SupportStatus,
  TeamAccount,
  TeamMember,
  TpsConfig,
  TpsResult,
  UserRole,
  Voter,
  VoterLock,
} from '../types/campaign';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'jaelaniyasin9@gmail.com';

export function normalizeId(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
  return cleaned || `id-${Date.now()}`;
}

export function tpsNomorToDocId(tpsNomor: string): string {
  return normalizeId(tpsNomor);
}

export function createFirestoreId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}-${Date.now()}-${rand}`;
}

export function normalizeVoterKeyText(val: string): string {
  return String(val ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function fnv1aHex(input: string, seed: number): string {
  let h = seed >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

export function buildVoterLockId(nama: string, dusun: string, tps: string): string {
  const normNama = normalizeVoterKeyText(nama);
  const normDusun = normalizeVoterKeyText(dusun);
  const normTps = normalizeVoterKeyText(tps);
  const canonical = `${normNama}|${normDusun}|${normTps}`;
  const hash = `${fnv1aHex(canonical, 0x811c9dc5)}${fnv1aHex(canonical, 0x9e3779b1)}`;
  const slug = `${normNama}-${normTps}`
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `vl-${hash}${slug ? `-${slug}` : ''}`.slice(0, 120);
}

export interface VoterMutationResult {
  ok: boolean;
  reason?: 'duplicate' | 'error';
  existingNama?: string;
  existingPerekrut?: string;
  existingTps?: string;
  existingDusun?: string;
  existingStatus?: SupportStatus;
  errorMessage?: string;
}

function clampStr(val: unknown, maxLen: number): string {
  return String(val ?? '').slice(0, maxLen);
}

function clampInt(val: unknown, maxVal = 200000): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(Math.floor(n), maxVal);
}

function tsToIso(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (typeof val === 'string') return val;
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'object' && val !== null && 'toDate' in val) {
    try {
      return (val as { toDate: () => Date }).toDate().toISOString();
    } catch {
      return new Date().toISOString();
    }
  }
  return new Date().toISOString();
}

function tsToNullableIso(val: unknown): string | null {
  if (!val) return null;
  if (typeof val === 'string') return val;
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'object' && val !== null && 'toDate' in val) {
    try {
      return (val as { toDate: () => Date }).toDate().toISOString();
    } catch {
      return null;
    }
  }
  return null;
}

export async function compressC1DataUrl(dataUrl: string | null): Promise<string | null> {
  if (!dataUrl) return null;
  if (!dataUrl.startsWith('data:image/')) {
    return dataUrl.slice(0, 340000);
  }
  if (dataUrl.length <= 280000 || typeof document === 'undefined') {
    return dataUrl.slice(0, 340000);
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const maxDim = 900;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', 0.62);
        resolve(compressed.length <= 340000 ? compressed : null);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

export interface FirestoreSyncCallbacks {
  onWilayah: (tpsConfigs: TpsConfig[], dusunList: DusunName[]) => void;
  onEVoteConfig: (config: EVoteConfig) => void;
  onQuickCountFieldOpen?: (isOpen: boolean) => void;
  onTpsResults: (results: TpsResult[]) => void;
  onAccounts: (accounts: TeamAccount[]) => void;
  onTeam: (members: TeamMember[]) => void;
  onDptList: (entries: DptEntry[]) => void;
  onVoters: (voters: Voter[]) => void;
  onVoterLocks?: (locks: VoterLock[]) => void;
  onAgenda: (agenda: AgendaEvent[]) => void;
  onLogistics: (logistics: LogisticsItem[]) => void;
  onNotifications: (notifications: PushNotificationItem[], newlyAdded: PushNotificationItem[]) => void;
  onEVoteBallots: (ballots: EVoteBallot[]) => void;
  onAuthProfileResolved?: (info: { isAdmin: boolean; officerAccount?: TeamAccount | null }) => void;
}

function isTransientOfflineError(error: unknown): boolean {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code).toLowerCase()
      : '';
  const msg = (error instanceof Error ? error.message : String(error)).toLowerCase();
  return (
    code === 'unavailable' ||
    msg.includes('the client is offline') ||
    msg.includes('could not reach cloud firestore backend') ||
    msg.includes('unavailable')
  );
}

function handleSnapshotError(
  error: unknown,
  operationType: OperationType,
  path: string
): void {
  if (isTransientOfflineError(error)) {
    console.warn(`Firestore listener (${path}) menunggu koneksi jaringan kembali.`);
    return;
  }
  handleFirestoreError(error, operationType, path);
}

export async function ensureInitialFirestoreSeed(uid: string): Promise<void> {
  try {
    const wilayahRef = doc(db, 'campaign_config', 'wilayah');
    const evoteRef = doc(db, 'campaign_config', 'evote');
    const quickCountRef = doc(db, 'campaign_config', 'quickcount');
    const adminAccRef = doc(db, 'team_accounts', 'acc-admin');
    const firstTpsRef = doc(db, 'tps_results', 'tps-01');

    const [wilayahSnap, evoteSnap, quickCountSnap, adminAccSnap, firstTpsSnap] =
      await Promise.all([
        getDoc(wilayahRef),
        getDoc(evoteRef),
        getDoc(quickCountRef),
        getDoc(adminAccRef),
        getDoc(firstTpsRef),
      ]);

    const batch = writeBatch(db);
    let hasWrites = false;

    if (!wilayahSnap.exists()) {
      batch.set(wilayahRef, {
        tpsConfigs: TPS_CONFIGS,
        dusunList: DUSUN_LIST,
        updatedByUid: uid,
        updatedAt: serverTimestamp(),
      });
      hasWrites = true;
    }

    if (!evoteSnap.exists()) {
      batch.set(evoteRef, {
        ...INITIAL_EVOTE_CONFIG,
        updatedByUid: uid,
        updatedAt: serverTimestamp(),
      });
      hasWrites = true;
    }

    if (!quickCountSnap.exists()) {
      batch.set(quickCountRef, {
        fieldInputOpen: false,
        updatedByUid: uid,
        updatedAt: serverTimestamp(),
      });
      hasWrites = true;
    }

    if (!adminAccSnap.exists()) {
      for (const acc of INITIAL_TEAM_ACCOUNTS) {
        batch.set(doc(db, 'team_accounts', acc.id), {
          namaTim: acc.namaTim,
          namaKetua: acc.namaKetua,
          username: acc.username,
          pin: acc.pin,
          peran: acc.peran,
          assignedTps: acc.assignedTps,
          googleEmail: acc.googleEmail || '',
          aktif: acc.aktif,
          lastLoginAt: acc.lastLoginAt || '',
          createdByUid: uid,
          updatedAt: serverTimestamp(),
        });
      }
      hasWrites = true;
    } else {
      const extraAccounts = INITIAL_TEAM_ACCOUNTS.filter(
        (acc) => acc.id !== 'acc-admin' && acc.id !== 'acc-cakades'
      );
      const extraSnaps = await Promise.all(
        extraAccounts.map((acc) => getDoc(doc(db, 'team_accounts', acc.id)))
      );
      extraAccounts.forEach((acc, idx) => {
        if (!extraSnaps[idx].exists()) {
          batch.set(doc(db, 'team_accounts', acc.id), {
            namaTim: acc.namaTim,
            namaKetua: acc.namaKetua,
            username: acc.username,
            pin: acc.pin,
            peran: acc.peran,
            assignedTps: acc.assignedTps,
            googleEmail: acc.googleEmail || '',
            aktif: acc.aktif,
            lastLoginAt: acc.lastLoginAt || '',
            createdByUid: uid,
            updatedAt: serverTimestamp(),
          });
          hasWrites = true;
        }
      });
    }

    if (!firstTpsSnap.exists()) {
      for (const res of INITIAL_TPS_RESULTS) {
        batch.set(doc(db, 'tps_results', tpsNomorToDocId(res.tps)), {
          tps: res.tps,
          dusuns: res.dusuns,
          dpt: res.dpt,
          suaraKita: res.suaraKita,
          suaraKompetitor: res.suaraKompetitor,
          suaraTidakSah: res.suaraTidakSah,
          suaraPerCalon: { '01': 0, '02': 0, '03': 0, '04': 0, '05': 0 },
          saksiNama: res.saksiNama,
          fotoC1Url: res.fotoC1Url,
          fotoC1Nama: res.fotoC1Nama,
          catatan: res.catatan,
          terlaporkan: res.terlaporkan,
          submittedByUid: uid,
          updatedAt: serverTimestamp(),
        });
      }
      hasWrites = true;
    }

    if (hasWrites) {
      await batch.commit();
    }
  } catch (error) {
    if (isTransientOfflineError(error)) {
      console.warn('Firestore sedang offline; inisialisasi awal akan dilanjutkan otomatis saat terhubung.');
      return;
    }
    handleFirestoreError(error, OperationType.WRITE, 'campaign_config/wilayah');
  }
}

export function subscribeToCampaignFirestore(
  user: User,
  callbacks: FirestoreSyncCallbacks
): () => void {
  const unsubscribers: Unsubscribe[] = [];
  let disposed = false;

  const isBootstrappedAdmin =
    Boolean(user.emailVerified) &&
    user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();

  let seenNotifIds = new Set<string>();
  let notifInitialDone = false;
  let voterLocksBackfillDone = false;

  const startListeners = async () => {
    let isAdmin = isBootstrappedAdmin;
    let officerAccountId: string | null = null;

    if (!isAdmin) {
      try {
        const adminDoc = await getDoc(doc(db, 'admins', user.uid));
        if (adminDoc.exists()) {
          isAdmin = true;
        }
      } catch {
        isAdmin = false;
      }
    }

    if (!isAdmin && user.email) {
      try {
        const authEmailDoc = await getDoc(doc(db, 'authorized_emails', user.email));
        if (authEmailDoc.exists()) {
          const data = authEmailDoc.data() as { accountId?: string; aktif?: boolean };
          if (data.aktif && data.accountId) {
            officerAccountId = data.accountId;
          }
        }
      } catch {
        officerAccountId = null;
      }
    }

    if (disposed) return;

    if (isAdmin) {
      void ensureInitialFirestoreSeed(user.uid).catch((err) => {
        console.warn('Firestore initial seed deferred:', err);
      });
    }

    if (disposed) return;

    let resolvedOfficerAccount: TeamAccount | null = null;
    if (officerAccountId) {
      try {
        const accDoc = await getDoc(doc(db, 'team_accounts', officerAccountId));
        if (accDoc.exists()) {
          const d = accDoc.data();
          resolvedOfficerAccount = {
            id: accDoc.id,
            namaTim: String(d.namaTim || ''),
            namaKetua: String(d.namaKetua || ''),
            username: String(d.username || ''),
            pin: String(d.pin || ''),
            peran: d.peran as UserRole,
            assignedTps: String(d.assignedTps || 'TPS 01'),
            googleEmail: d.googleEmail ? String(d.googleEmail) : undefined,
            aktif: Boolean(d.aktif),
            lastLoginAt: d.lastLoginAt ? String(d.lastLoginAt) : null,
          };
          callbacks.onAccounts([resolvedOfficerAccount]);
        }
      } catch {
        resolvedOfficerAccount = null;
      }
    }

    callbacks.onAuthProfileResolved?.({ isAdmin, officerAccount: resolvedOfficerAccount });

    // 1. Wilayah config (TPS & Dusun)
    unsubscribers.push(
      onSnapshot(
        doc(db, 'campaign_config', 'wilayah'),
        (snap) => {
          if (!snap.exists()) return;
          const data = snap.data();
          const tpsConfigs = Array.isArray(data.tpsConfigs)
            ? (data.tpsConfigs as TpsConfig[])
            : TPS_CONFIGS;
          const dusunList = Array.isArray(data.dusunList)
            ? (data.dusunList as DusunName[])
            : DUSUN_LIST;
          callbacks.onWilayah(tpsConfigs, dusunList);
        },
        (error) => handleSnapshotError(error, OperationType.GET, 'campaign_config/wilayah')
      )
    );

    // 2. E-Voting config
    unsubscribers.push(
      onSnapshot(
        doc(db, 'campaign_config', 'evote'),
        (snap) => {
          if (!snap.exists()) return;
          const data = snap.data();
          callbacks.onEVoteConfig({
            isOpen: Boolean(data.isOpen),
            allowPublicAccess: Boolean(data.allowPublicAccess),
            requireDptMatch: Boolean(data.requireDptMatch),
            lockDeviceAfterVote: data.lockDeviceAfterVote !== false,
            sessionEpoch: clampInt(data.sessionEpoch || 1, 1000000),
            accessPin: String(data.accessPin || ''),
            title: String(data.title || INITIAL_EVOTE_CONFIG.title),
          });
        },
        (error) => handleSnapshotError(error, OperationType.GET, 'campaign_config/evote')
      )
    );

    // 2b. Quick Count field input config (closed by default for non-admin/non-calon_kades)
    unsubscribers.push(
      onSnapshot(
        doc(db, 'campaign_config', 'quickcount'),
        (snap) => {
          if (!snap.exists()) {
            callbacks.onQuickCountFieldOpen?.(false);
            return;
          }
          const data = snap.data();
          callbacks.onQuickCountFieldOpen?.(Boolean(data.fieldInputOpen));
        },
        (error) => handleSnapshotError(error, OperationType.GET, 'campaign_config/quickcount')
      )
    );

    // 3. TPS Results (Quick Count & Saksi)
    const tpsQuery = isBootstrappedAdmin
      ? collection(db, 'tps_results')
      : query(collection(db, 'tps_results'), where('submittedByUid', '==', user.uid));

    unsubscribers.push(
      onSnapshot(
        tpsQuery,
        (snapshot) => {
          const mapByTps = new Map<string, TpsResult>();
          for (const base of INITIAL_TPS_RESULTS) {
            mapByTps.set(base.tps, { ...base });
          }
          snapshot.forEach((docSnap) => {
            const d = docSnap.data();
            const item: TpsResult = {
              tps: String(d.tps || ''),
              dusuns: Array.isArray(d.dusuns) ? (d.dusuns as string[]) : [],
              dpt: clampInt(d.dpt),
              suaraKita: clampInt(d.suaraKita),
              suaraKompetitor: clampInt(d.suaraKompetitor),
              suaraTidakSah: clampInt(d.suaraTidakSah),
              ...(d.suaraPerCalon && typeof d.suaraPerCalon === 'object'
                ? { suaraPerCalon: d.suaraPerCalon as Record<string, number> }
                : {}),
              saksiNama: String(d.saksiNama || ''),
              fotoC1Url: d.fotoC1Url ? String(d.fotoC1Url) : null,
              fotoC1Nama: d.fotoC1Nama ? String(d.fotoC1Nama) : null,
              catatan: String(d.catatan || ''),
              terlaporkan: Boolean(d.terlaporkan),
              updatedAt: tsToNullableIso(d.updatedAt),
            };
            if (item.tps) {
              mapByTps.set(item.tps, item);
            }
          });
          callbacks.onTpsResults(Array.from(mapByTps.values()));
        },
        (error) => handleSnapshotError(error, OperationType.LIST, 'tps_results')
      )
    );

    // 4. Voters (shared view/edit for the 5 Admin Input operators)
    const isAdminInputOperator =
      Boolean(resolvedOfficerAccount) &&
      ['kordus', 'relawan', 'admin', 'calon_kades'].includes(resolvedOfficerAccount!.peran) &&
      resolvedOfficerAccount!.assignedTps === 'SEMUA' &&
      [
        'acc-admin-input-1',
        'acc-admin-input-2',
        'acc-admin-input-3',
        'acc-admin-input-4',
        'acc-admin-input-5',
      ].includes(resolvedOfficerAccount!.id);

    const votersQuery =
      isBootstrappedAdmin || isAdminInputOperator
        ? collection(db, 'voters')
        : query(collection(db, 'voters'), where('createdByUid', '==', user.uid));

    unsubscribers.push(
      onSnapshot(
        votersQuery,
        (snapshot) => {
          const list: Voter[] = [];
          snapshot.forEach((docSnap) => {
            const d = docSnap.data();
            list.push({
              id: docSnap.id,
              ...(d.dptId ? { dptId: String(d.dptId) } : {}),
              nama: String(d.nama || ''),
              usia: clampInt(d.usia, 130),
              dusun: String(d.dusun || ''),
              rt: String(d.rt || ''),
              tps: String(d.tps || ''),
              kategori: d.kategori as Voter['kategori'],
              status: d.status as Voter['status'],
              ...(d.kandidatLainNomor
                ? { kandidatLainNomor: String(d.kandidatLainNomor) }
                : {}),
              ...(d.kandidatLainNama ? { kandidatLainNama: String(d.kandidatLainNama) } : {}),
              aspirasi: String(d.aspirasi || ''),
              perekrut: String(d.perekrut || ''),
              ...(d.operatorInput ? { operatorInput: String(d.operatorInput) } : {}),
              ...(d.updatedByOperator ? { updatedByOperator: String(d.updatedByOperator) } : {}),
              ...(d.createdByUid ? { createdByUid: String(d.createdByUid) } : {}),
              updatedAt: tsToIso(d.updatedAt),
            });
          });
          list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
          callbacks.onVoters(list);

          if (
            isBootstrappedAdmin &&
            !voterLocksBackfillDone &&
            !snapshot.metadata.fromCache &&
            list.length > 0
          ) {
            voterLocksBackfillDone = true;
            void (async () => {
              try {
                const existingLocksSnap = await getDocs(collection(db, 'voter_locks'));
                const existingLockIds = new Set(existingLocksSnap.docs.map((d) => d.id));
                const missing = list.filter(
                  (v) => v.nama && v.dusun && v.tps && !existingLockIds.has(buildVoterLockId(v.nama, v.dusun, v.tps))
                );
                if (missing.length > 0) {
                  for (let i = 0; i < missing.length; i += 400) {
                    const batch = writeBatch(db);
                    missing.slice(i, i + 400).forEach((v) => {
                      const lockId = buildVoterLockId(v.nama, v.dusun, v.tps);
                      batch.set(doc(db, 'voter_locks', lockId), {
                        voterId: v.id,
                        ...(v.dptId ? { dptId: clampStr(v.dptId, 128) } : {}),
                        nama: clampStr(v.nama, 140),
                        dusun: clampStr(v.dusun, 80),
                        tps: clampStr(v.tps, 40),
                        status: v.status,
                        perekrut: clampStr(v.perekrut, 120),
                        createdByUid: user.uid,
                        updatedAt: serverTimestamp(),
                      });
                    });
                    await batch.commit();
                  }
                }
              } catch {
                voterLocksBackfillDone = false;
              }
            })();
          }
        },
        (error) => handleSnapshotError(error, OperationType.LIST, 'voters')
      )
    );

    // 4b. Voter Anti-Duplication Locks (shared across Kordus & Relawan in scope)
    const voterLocksQuery = isBootstrappedAdmin
      ? collection(db, 'voter_locks')
      : resolvedOfficerAccount
      ? resolvedOfficerAccount.assignedTps === 'SEMUA'
        ? collection(db, 'voter_locks')
        : query(
            collection(db, 'voter_locks'),
            where('tps', '==', resolvedOfficerAccount.assignedTps)
          )
      : query(collection(db, 'voter_locks'), where('createdByUid', '==', user.uid));

    unsubscribers.push(
      onSnapshot(
        voterLocksQuery,
        (snapshot) => {
          const locks: VoterLock[] = [];
          snapshot.forEach((docSnap) => {
            const d = docSnap.data();
            locks.push({
              id: docSnap.id,
              voterId: String(d.voterId || ''),
              ...(d.dptId ? { dptId: String(d.dptId) } : {}),
              nama: String(d.nama || ''),
              dusun: String(d.dusun || ''),
              tps: String(d.tps || ''),
              status: (d.status as SupportStatus) || 'pasti',
              perekrut: String(d.perekrut || ''),
              createdByUid: String(d.createdByUid || ''),
              updatedAt: tsToIso(d.updatedAt),
            });
          });
          locks.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
          callbacks.onVoterLocks?.(locks);
        },
        (error) => handleSnapshotError(error, OperationType.LIST, 'voter_locks')
      )
    );

    // 4c. DPT Entries (shared read-only for Admin Input, Kordus & Relawan in TPS scope)
    const dptQuery = isBootstrappedAdmin
      ? collection(db, 'dpt_entries')
      : resolvedOfficerAccount &&
        ['kordus', 'relawan', 'admin', 'calon_kades'].includes(resolvedOfficerAccount.peran)
      ? resolvedOfficerAccount.assignedTps === 'SEMUA'
        ? collection(db, 'dpt_entries')
        : query(
            collection(db, 'dpt_entries'),
            where('tps', '==', resolvedOfficerAccount.assignedTps)
          )
      : query(collection(db, 'dpt_entries'), where('createdByUid', '==', user.uid));

    unsubscribers.push(
      onSnapshot(
        dptQuery,
        (snapshot) => {
          const list: DptEntry[] = [];
          snapshot.forEach((docSnap) => {
            const d = docSnap.data();
            list.push({
              id: docSnap.id,
              noUrutDpt: String(d.noUrutDpt || ''),
              nikSuffix: String(d.nikSuffix || ''),
              nama: String(d.nama || ''),
              jenisKelamin: (d.jenisKelamin === 'P' ? 'P' : 'L') as 'L' | 'P',
              usia: clampInt(d.usia, 130),
              dusun: String(d.dusun || ''),
              rt: String(d.rt || ''),
              tps: String(d.tps || ''),
              ...(d.alamat ? { alamat: String(d.alamat) } : {}),
            });
          });
          callbacks.onDptList(list);
        },
        (error) => handleSnapshotError(error, OperationType.LIST, 'dpt_entries')
      )
    );

    // 5. Notifications (real-time incoming feed across monitors)
    const notifQuery = isBootstrappedAdmin
      ? collection(db, 'notifications')
      : query(collection(db, 'notifications'), where('createdByUid', '==', user.uid));

    unsubscribers.push(
      onSnapshot(
        notifQuery,
        (snapshot) => {
          const list: PushNotificationItem[] = [];
          const newlyAdded: PushNotificationItem[] = [];
          snapshot.forEach((docSnap) => {
            const d = docSnap.data();
            const item: PushNotificationItem = {
              id: docSnap.id,
              judul: String(d.judul || ''),
              pesan: String(d.pesan || ''),
              kategori: d.kategori as PushNotificationItem['kategori'],
              waktu: tsToIso(d.createdAt),
              dibaca: Boolean(d.dibaca),
              pengirim: String(d.pengirim || ''),
            };
            list.push(item);
            if (notifInitialDone && !seenNotifIds.has(docSnap.id)) {
              newlyAdded.push(item);
            }
            seenNotifIds.add(docSnap.id);
          });
          notifInitialDone = true;
          list.sort((a, b) => b.waktu.localeCompare(a.waktu));
          callbacks.onNotifications(list, newlyAdded);
        },
        (error) => handleSnapshotError(error, OperationType.LIST, 'notifications')
      )
    );

    // 6. E-Vote Ballots
    const ballotsQuery = isBootstrappedAdmin
      ? collection(db, 'evote_ballots')
      : query(collection(db, 'evote_ballots'), where('createdByUid', '==', user.uid));

    unsubscribers.push(
      onSnapshot(
        ballotsQuery,
        (snapshot) => {
          const list: EVoteBallot[] = [];
          snapshot.forEach((docSnap) => {
            const d = docSnap.data();
            list.push({
              id: docSnap.id,
              ...(d.dptId ? { dptId: String(d.dptId) } : {}),
              ...(d.noUrutDpt ? { noUrutDpt: String(d.noUrutDpt) } : {}),
              candidateNomor: String(d.candidateNomor || ''),
              voterName: String(d.voterName || ''),
              ...(d.nikSuffix ? { nikSuffix: String(d.nikSuffix) } : {}),
              dusun: String(d.dusun || ''),
              tps: String(d.tps || ''),
              votedAt: tsToIso(d.votedAt),
              channel: (d.channel as EVoteBallot['channel']) || 'mandiri',
            });
          });
          list.sort((a, b) => b.votedAt.localeCompare(a.votedAt));
          callbacks.onEVoteBallots(list);
        },
        (error) => handleSnapshotError(error, OperationType.LIST, 'evote_ballots')
      )
    );

    if (isBootstrappedAdmin) {
      // 7. Team Accounts
      unsubscribers.push(
        onSnapshot(
          collection(db, 'team_accounts'),
          (snapshot) => {
            const list: TeamAccount[] = [];
            snapshot.forEach((docSnap) => {
              const d = docSnap.data();
              list.push({
                id: docSnap.id,
                namaTim: String(d.namaTim || ''),
                namaKetua: String(d.namaKetua || ''),
                username: String(d.username || ''),
                pin: String(d.pin || ''),
                peran: d.peran as UserRole,
                assignedTps: String(d.assignedTps || 'SEMUA'),
                ...(d.googleEmail ? { googleEmail: String(d.googleEmail) } : {}),
                aktif: Boolean(d.aktif),
                lastLoginAt: d.lastLoginAt ? String(d.lastLoginAt) : null,
              });
            });
            callbacks.onAccounts(list.length > 0 ? list : INITIAL_TEAM_ACCOUNTS);
          },
          (error) => handleSnapshotError(error, OperationType.LIST, 'team_accounts')
        )
      );

      // 8. Team Members
      unsubscribers.push(
        onSnapshot(
          collection(db, 'team_members'),
          (snapshot) => {
            const list: TeamMember[] = [];
            snapshot.forEach((docSnap) => {
              const d = docSnap.data();
              list.push({
                id: docSnap.id,
                nama: String(d.nama || ''),
                peran: d.peran as TeamMember['peran'],
                jabatanDetail: String(d.jabatanDetail || ''),
                dusun: String(d.dusun || ''),
                ...(d.rt ? { rt: String(d.rt) } : {}),
                ...(d.tps ? { tps: String(d.tps) } : {}),
                whatsapp: String(d.whatsapp || ''),
                targetCapaian: clampInt(d.targetCapaian, 50000),
                capaianSaatIni: clampInt(d.capaianSaatIni, 50000),
                aktif: Boolean(d.aktif),
              });
            });
            callbacks.onTeam(list);
          },
          (error) => handleSnapshotError(error, OperationType.LIST, 'team_members')
        )
      );

      // 9. Agenda Events
      unsubscribers.push(
        onSnapshot(
          collection(db, 'agenda_events'),
          (snapshot) => {
            const list: AgendaEvent[] = [];
            snapshot.forEach((docSnap) => {
              const d = docSnap.data();
              list.push({
                id: docSnap.id,
                judul: String(d.judul || ''),
                jenis: d.jenis as AgendaEvent['jenis'],
                tanggal: String(d.tanggal || ''),
                waktu: String(d.waktu || ''),
                dusun: String(d.dusun || ''),
                lokasiDetail: String(d.lokasiDetail || ''),
                penanggungJawab: String(d.penanggungJawab || ''),
                estimasiMassa: clampInt(d.estimasiMassa, 100000),
                status: d.status as AgendaStatus,
              });
            });
            callbacks.onAgenda(list);
          },
          (error) => handleSnapshotError(error, OperationType.LIST, 'agenda_events')
        )
      );

      // 11. Logistics Items
      unsubscribers.push(
        onSnapshot(
          collection(db, 'logistics_items'),
          (snapshot) => {
            const list: LogisticsItem[] = [];
            snapshot.forEach((docSnap) => {
              const d = docSnap.data();
              list.push({
                id: docSnap.id,
                namaBarang: String(d.namaBarang || ''),
                jenis: d.jenis as LogisticsItem['jenis'],
                satuan: String(d.satuan || ''),
                stokTotal: clampInt(d.stokTotal, 1000000),
                distribusiPerDusun:
                  (d.distribusiPerDusun as Record<DusunName, number>) || {},
              });
            });
            callbacks.onLogistics(list);
          },
          (error) => handleSnapshotError(error, OperationType.LIST, 'logistics_items')
        )
      );
    }
  };

  void startListeners();

  return () => {
    disposed = true;
    for (const unsub of unsubscribers) {
      unsub();
    }
  };
}

// ---------------------------------------------------------------------------
// Firestore Mutation Helpers (Strictly synchronized with firestore.rules)
// ---------------------------------------------------------------------------

export async function saveTpsResultToFirestore(
  uid: string,
  tpsNomor: string,
  tpsCfg: TpsConfig | undefined,
  payload: {
    suaraKita: number;
    suaraKompetitor: number;
    suaraTidakSah: number;
    suaraPerCalon?: Record<string, number>;
    saksiNama: string;
    catatan: string;
    fotoC1Url: string | null;
    fotoC1Nama: string | null;
  },
  notifSummary: { judul: string; pesan: string; pengirim: string }
): Promise<void> {
  const docId = tpsNomorToDocId(tpsNomor);
  const path = `tps_results/${docId}`;
  const compressedC1 = await compressC1DataUrl(payload.fotoC1Url);

  const sanitizedPerCalon: Record<string, number> | undefined = payload.suaraPerCalon
    ? Object.fromEntries(
        Object.entries(payload.suaraPerCalon)
          .slice(0, 12)
          .map(([k, v]) => [clampStr(k, 10), clampInt(v)])
      )
    : undefined;

  try {
    const tpsRef = doc(db, 'tps_results', docId);
    const existingSnap = await getDoc(tpsRef);

    const writeData = {
      tps: clampStr(tpsNomor, 40),
      dusuns: (tpsCfg?.dusuns || []).slice(0, 20),
      dpt: clampInt(tpsCfg?.dpt || 0),
      suaraKita: clampInt(payload.suaraKita),
      suaraKompetitor: clampInt(payload.suaraKompetitor),
      suaraTidakSah: clampInt(payload.suaraTidakSah),
      ...(sanitizedPerCalon ? { suaraPerCalon: sanitizedPerCalon } : {}),
      saksiNama: clampStr(payload.saksiNama, 120),
      fotoC1Url: compressedC1,
      fotoC1Nama: payload.fotoC1Nama ? clampStr(payload.fotoC1Nama, 180) : null,
      catatan: clampStr(payload.catatan, 500),
      terlaporkan: true,
      submittedByUid: uid,
      updatedAt: serverTimestamp(),
    };

    const batch = writeBatch(db);
    if (existingSnap.exists()) {
      batch.update(tpsRef, {
        suaraKita: writeData.suaraKita,
        suaraKompetitor: writeData.suaraKompetitor,
        suaraTidakSah: writeData.suaraTidakSah,
        ...(sanitizedPerCalon ? { suaraPerCalon: sanitizedPerCalon } : {}),
        saksiNama: writeData.saksiNama,
        fotoC1Url: writeData.fotoC1Url,
        fotoC1Nama: writeData.fotoC1Nama,
        catatan: writeData.catatan,
        terlaporkan: true,
        submittedByUid: uid,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(tpsRef, writeData);
    }

    const notifId = createFirestoreId('notif');
    batch.set(doc(db, 'notifications', notifId), {
      judul: clampStr(notifSummary.judul, 180),
      pesan: clampStr(notifSummary.pesan, 600),
      kategori: 'real-count',
      dibaca: false,
      pengirim: clampStr(notifSummary.pengirim || 'Saksi TPS', 140),
      createdByUid: uid,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function clearSingleTpsResultInFirestore(
  uid: string,
  tpsNomor: string,
  tpsCfg?: TpsConfig
): Promise<void> {
  const docId = tpsNomorToDocId(tpsNomor);
  const path = `tps_results/${docId}`;
  const zeroPerCalon: Record<string, number> = {
    '01': 0,
    '02': 0,
    '03': 0,
    '04': 0,
    '05': 0,
  };

  try {
    const tpsRef = doc(db, 'tps_results', docId);
    const existingSnap = await getDoc(tpsRef);

    if (existingSnap.exists()) {
      await updateDoc(tpsRef, {
        suaraKita: 0,
        suaraKompetitor: 0,
        suaraTidakSah: 0,
        suaraPerCalon: zeroPerCalon,
        saksiNama: '',
        fotoC1Url: null,
        fotoC1Nama: null,
        catatan: '',
        terlaporkan: false,
        submittedByUid: uid,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(tpsRef, {
        tps: clampStr(tpsNomor, 40),
        dusuns: (tpsCfg?.dusuns || []).slice(0, 20),
        dpt: clampInt(tpsCfg?.dpt || 0),
        suaraKita: 0,
        suaraKompetitor: 0,
        suaraTidakSah: 0,
        suaraPerCalon: zeroPerCalon,
        saksiNama: '',
        fotoC1Url: null,
        fotoC1Nama: null,
        catatan: '',
        terlaporkan: false,
        submittedByUid: uid,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function resetAllTpsResultsInFirestore(
  uid: string,
  tpsConfigs: TpsConfig[]
): Promise<void> {
  const zeroPerCalon: Record<string, number> = {
    '01': 0,
    '02': 0,
    '03': 0,
    '04': 0,
    '05': 0,
  };

  try {
    const existingSnap = await getDocs(collection(db, 'tps_results'));
    const validDocIds = new Set(tpsConfigs.map((cfg) => tpsNomorToDocId(cfg.nomor)));

    const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];

    existingSnap.docs.forEach((docSnap) => {
      if (!validDocIds.has(docSnap.id)) {
        ops.push((batch) => batch.delete(docSnap.ref));
      }
    });

    tpsConfigs.forEach((cfg) => {
      const ref = doc(db, 'tps_results', tpsNomorToDocId(cfg.nomor));
      const payload = {
        tps: clampStr(cfg.nomor, 40),
        dusuns: (cfg.dusuns || []).slice(0, 20),
        dpt: clampInt(cfg.dpt || 0),
        suaraKita: 0,
        suaraKompetitor: 0,
        suaraTidakSah: 0,
        suaraPerCalon: zeroPerCalon,
        saksiNama: '',
        fotoC1Url: null,
        fotoC1Nama: null,
        catatan: '',
        terlaporkan: false,
        submittedByUid: uid,
        updatedAt: serverTimestamp(),
      };
      ops.push((batch) => batch.set(ref, payload));
    });

    for (let i = 0; i < ops.length; i += 400) {
      const batch = writeBatch(db);
      ops.slice(i, i + 400).forEach((apply) => apply(batch));
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'tps_results');
  }
}

export async function addNotificationToFirestore(
  uid: string,
  judul: string,
  pesan: string,
  kategori: PushNotificationItem['kategori'],
  pengirim: string
): Promise<void> {
  const notifId = createFirestoreId('notif');
  const path = `notifications/${notifId}`;
  try {
    await setDoc(doc(db, 'notifications', notifId), {
      judul: clampStr(judul, 180),
      pesan: clampStr(pesan, 600),
      kategori,
      dibaca: false,
      pengirim: clampStr(pengirim || 'Posko Pusat', 140),
      createdByUid: uid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function markAllNotificationsReadInFirestore(
  notifications: PushNotificationItem[]
): Promise<void> {
  const unread = notifications.filter((n) => !n.dibaca);
  if (unread.length === 0) return;
  try {
    const batch = writeBatch(db);
    for (const item of unread.slice(0, 400)) {
      batch.update(doc(db, 'notifications', item.id), { dibaca: true });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'notifications');
  }
}

class DuplicateVoterLockError extends Error {
  lockData: {
    nama?: string;
    perekrut?: string;
    tps?: string;
    dusun?: string;
    status?: SupportStatus;
  };
  constructor(lockData: {
    nama?: string;
    perekrut?: string;
    tps?: string;
    dusun?: string;
    status?: SupportStatus;
  }) {
    super('DUPLICATE_VOTER_LOCK');
    this.lockData = lockData;
  }
}

export async function addVoterToFirestore(
  uid: string,
  payload: Omit<Voter, 'id' | 'updatedAt'>
): Promise<VoterMutationResult> {
  const voterId = createFirestoreId('v');
  const lockId = buildVoterLockId(payload.nama, payload.dusun, payload.tps);
  const voterRef = doc(db, 'voters', voterId);
  const lockRef = doc(db, 'voter_locks', lockId);

  try {
    await runTransaction(db, async (tx) => {
      const existingLock = await tx.get(lockRef);
      if (existingLock.exists()) {
        const d = existingLock.data() as {
          nama?: string;
          perekrut?: string;
          tps?: string;
          dusun?: string;
          status?: SupportStatus;
        };
        throw new DuplicateVoterLockError(d);
      }

      tx.set(voterRef, {
        ...(payload.dptId ? { dptId: clampStr(payload.dptId, 128) } : {}),
        nama: clampStr(payload.nama, 140),
        usia: clampInt(payload.usia, 130),
        dusun: clampStr(payload.dusun, 80),
        rt: clampStr(payload.rt, 16),
        tps: clampStr(payload.tps, 40),
        kategori: clampStr(payload.kategori, 60),
        status: payload.status,
        ...(payload.kandidatLainNomor
          ? { kandidatLainNomor: clampStr(payload.kandidatLainNomor, 16) }
          : {}),
        ...(payload.kandidatLainNama
          ? { kandidatLainNama: clampStr(payload.kandidatLainNama, 140) }
          : {}),
        aspirasi: clampStr(payload.aspirasi, 500),
        perekrut: clampStr(payload.perekrut, 120),
        ...(payload.operatorInput ? { operatorInput: clampStr(payload.operatorInput, 120) } : {}),
        createdByUid: uid,
        updatedAt: serverTimestamp(),
      });

      tx.set(lockRef, {
        voterId,
        ...(payload.dptId ? { dptId: clampStr(payload.dptId, 128) } : {}),
        nama: clampStr(payload.nama, 140),
        dusun: clampStr(payload.dusun, 80),
        tps: clampStr(payload.tps, 40),
        status: payload.status,
        perekrut: clampStr(payload.perekrut, 120),
        createdByUid: uid,
        updatedAt: serverTimestamp(),
      });

      if (payload.status === 'pasti') {
        const notifId = createFirestoreId('notif');
        tx.set(doc(db, 'notifications', notifId), {
          judul: clampStr(`Dukungan Baru di Dusun ${payload.dusun}`, 180),
          pesan: clampStr(
            `${payload.nama} (RT ${payload.rt} · ${payload.tps}) terdata Pasti Mendukung.`,
            600
          ),
          kategori: 'pemilih',
          dibaca: false,
          pengirim: clampStr(payload.perekrut || 'Tim Lapangan', 140),
          createdByUid: uid,
          createdAt: serverTimestamp(),
        });
      }
    });

    return { ok: true };
  } catch (error) {
    if (error instanceof DuplicateVoterLockError) {
      return {
        ok: false,
        reason: 'duplicate',
        existingNama: error.lockData.nama || payload.nama,
        existingPerekrut: error.lockData.perekrut || 'Petugas Tim Lain',
        existingTps: error.lockData.tps || payload.tps,
        existingDusun: error.lockData.dusun || payload.dusun,
        existingStatus: error.lockData.status,
      };
    }

    const errCode =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code)
        : '';

    if (errCode === 'permission-denied' || errCode === 'already-exists') {
      try {
        const snap = await getDoc(lockRef);
        if (snap.exists()) {
          const d = snap.data() as {
            nama?: string;
            perekrut?: string;
            tps?: string;
            dusun?: string;
            status?: SupportStatus;
          };
          return {
            ok: false,
            reason: 'duplicate',
            existingNama: d.nama || payload.nama,
            existingPerekrut: d.perekrut || 'Petugas Tim Lain',
            existingTps: d.tps || payload.tps,
            existingDusun: d.dusun || payload.dusun,
            existingStatus: d.status,
          };
        }
      } catch {
        // Ignore secondary lookup errors
      }
    }

    return {
      ok: false,
      reason: 'error',
      errorMessage:
        error instanceof Error
          ? error.message
          : 'Gagal menyimpan data pemilih ke Firestore.',
    };
  }
}

export async function updateVoterInFirestore(
  uid: string,
  id: string,
  updates: Omit<Voter, 'id' | 'updatedAt'>,
  previousVoter?: Voter,
  canDeleteAnyLock = false
): Promise<VoterMutationResult> {
  const newLockId = buildVoterLockId(updates.nama, updates.dusun, updates.tps);
  const oldLockId = previousVoter
    ? buildVoterLockId(previousVoter.nama, previousVoter.dusun, previousVoter.tps)
    : newLockId;
  const voterRef = doc(db, 'voters', id);
  const newLockRef = doc(db, 'voter_locks', newLockId);
  const oldLockRef = doc(db, 'voter_locks', oldLockId);

  try {
    const newLockSnap = await getDoc(newLockRef);
    if (newLockSnap.exists()) {
      const existingData = newLockSnap.data() as {
        voterId?: string;
        nama?: string;
        perekrut?: string;
        tps?: string;
        dusun?: string;
        status?: SupportStatus;
      };
      if (existingData.voterId && existingData.voterId !== id) {
        return {
          ok: false,
          reason: 'duplicate',
          existingNama: existingData.nama || updates.nama,
          existingPerekrut: existingData.perekrut || 'Petugas Tim Lain',
          existingTps: existingData.tps || updates.tps,
          existingDusun: existingData.dusun || updates.dusun,
          existingStatus: existingData.status,
        };
      }
    }

    const batch = writeBatch(db);
    batch.update(voterRef, {
      ...(updates.dptId ? { dptId: clampStr(updates.dptId, 128) } : {}),
      nama: clampStr(updates.nama, 140),
      usia: clampInt(updates.usia, 130),
      dusun: clampStr(updates.dusun, 80),
      rt: clampStr(updates.rt, 16),
      tps: clampStr(updates.tps, 40),
      kategori: clampStr(updates.kategori, 60),
      status: updates.status,
      ...(updates.kandidatLainNomor
        ? { kandidatLainNomor: clampStr(updates.kandidatLainNomor, 16) }
        : {}),
      ...(updates.kandidatLainNama
        ? { kandidatLainNama: clampStr(updates.kandidatLainNama, 140) }
        : {}),
      aspirasi: clampStr(updates.aspirasi, 500),
      perekrut: clampStr(updates.perekrut, 120),
      ...(updates.updatedByOperator
        ? { updatedByOperator: clampStr(updates.updatedByOperator, 120) }
        : {}),
      updatedAt: serverTimestamp(),
    });

    if (oldLockId !== newLockId) {
      const oldLockSnap = await getDoc(oldLockRef);
      if (oldLockSnap.exists()) {
        const oldLockOwner = (oldLockSnap.data() as { createdByUid?: string }).createdByUid;
        if (canDeleteAnyLock || oldLockOwner === uid) {
          batch.delete(oldLockRef);
        }
      }
      batch.set(newLockRef, {
        voterId: id,
        ...(updates.dptId ? { dptId: clampStr(updates.dptId, 128) } : {}),
        nama: clampStr(updates.nama, 140),
        dusun: clampStr(updates.dusun, 80),
        tps: clampStr(updates.tps, 40),
        status: updates.status,
        perekrut: clampStr(updates.perekrut, 120),
        createdByUid: uid,
        updatedAt: serverTimestamp(),
      });
    } else if (newLockSnap.exists()) {
      batch.update(newLockRef, {
        ...(updates.dptId ? { dptId: clampStr(updates.dptId, 128) } : {}),
        nama: clampStr(updates.nama, 140),
        dusun: clampStr(updates.dusun, 80),
        tps: clampStr(updates.tps, 40),
        status: updates.status,
        perekrut: clampStr(updates.perekrut, 120),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(newLockRef, {
        voterId: id,
        ...(updates.dptId ? { dptId: clampStr(updates.dptId, 128) } : {}),
        nama: clampStr(updates.nama, 140),
        dusun: clampStr(updates.dusun, 80),
        tps: clampStr(updates.tps, 40),
        status: updates.status,
        perekrut: clampStr(updates.perekrut, 120),
        createdByUid: uid,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      reason: 'error',
      errorMessage:
        error instanceof Error
          ? error.message
          : 'Gagal memperbarui data pemilih di Firestore.',
    };
  }
}

export async function deleteVoterInFirestore(id: string, voter?: Voter): Promise<void> {
  const path = `voters/${id}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'voters', id));
    if (voter) {
      const lockId = buildVoterLockId(voter.nama, voter.dusun, voter.tps);
      const lockRef = doc(db, 'voter_locks', lockId);
      const lockSnap = await getDoc(lockRef);
      if (lockSnap.exists()) {
        batch.delete(lockRef);
      }
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function addDptEntryToFirestore(
  uid: string,
  entry: Omit<DptEntry, 'id'>
): Promise<void> {
  const entryId = createFirestoreId('dpt');
  const path = `dpt_entries/${entryId}`;
  try {
    await setDoc(doc(db, 'dpt_entries', entryId), {
      noUrutDpt: clampStr(entry.noUrutDpt, 32),
      nikSuffix: clampStr(entry.nikSuffix || '0000', 16),
      nama: clampStr(entry.nama, 140),
      jenisKelamin: entry.jenisKelamin,
      usia: clampInt(entry.usia, 130),
      dusun: clampStr(entry.dusun, 80),
      rt: clampStr(entry.rt, 16),
      tps: clampStr(entry.tps, 40),
      ...(entry.alamat ? { alamat: clampStr(entry.alamat, 200) } : {}),
      createdByUid: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateDptEntryInFirestore(
  id: string,
  updates: Omit<DptEntry, 'id'>,
  linkedVoters: Voter[]
): Promise<void> {
  const path = `dpt_entries/${id}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'dpt_entries', id), {
      noUrutDpt: clampStr(updates.noUrutDpt, 32),
      nikSuffix: clampStr(updates.nikSuffix || '0000', 16),
      nama: clampStr(updates.nama, 140),
      jenisKelamin: updates.jenisKelamin,
      usia: clampInt(updates.usia, 130),
      dusun: clampStr(updates.dusun, 80),
      rt: clampStr(updates.rt, 16),
      tps: clampStr(updates.tps, 40),
      ...(updates.alamat ? { alamat: clampStr(updates.alamat, 200) } : {}),
      updatedAt: serverTimestamp(),
    });
    for (const v of linkedVoters) {
      if (v.dptId === id) {
        batch.update(doc(db, 'voters', v.id), {
          nama: clampStr(updates.nama, 140),
          usia: clampInt(updates.usia, 130),
          dusun: clampStr(updates.dusun, 80),
          rt: clampStr(updates.rt, 16),
          tps: clampStr(updates.tps, 40),
          updatedAt: serverTimestamp(),
        });
      }
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function importDptEntriesToFirestore(
  uid: string,
  entries: Omit<DptEntry, 'id'>[]
): Promise<void> {
  const chunkSize = 400;
  try {
    for (let i = 0; i < entries.length; i += chunkSize) {
      const chunk = entries.slice(i, i + chunkSize);
      const batch = writeBatch(db);
      const baseTime = Date.now();
      chunk.forEach((entry, idx) => {
        const entryId = `dpt-${baseTime}-${i + idx}`;
        batch.set(doc(db, 'dpt_entries', entryId), {
          noUrutDpt: clampStr(entry.noUrutDpt, 32),
          nikSuffix: clampStr(entry.nikSuffix || '0000', 16),
          nama: clampStr(entry.nama, 140),
          jenisKelamin: entry.jenisKelamin,
          usia: clampInt(entry.usia, 130),
          dusun: clampStr(entry.dusun, 80),
          rt: clampStr(entry.rt, 16),
          tps: clampStr(entry.tps, 40),
          ...(entry.alamat ? { alamat: clampStr(entry.alamat, 200) } : {}),
          createdByUid: uid,
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'dpt_entries');
  }
}

export async function saveWilayahToFirestore(
  uid: string,
  tpsConfigs: TpsConfig[],
  dusunList: DusunName[],
  updatedTpsResults?: TpsResult[]
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'campaign_config', 'wilayah'), {
      tpsConfigs: tpsConfigs.slice(0, 30),
      dusunList: dusunList.slice(0, 60),
      updatedByUid: uid,
      updatedAt: serverTimestamp(),
    });
    if (updatedTpsResults) {
      for (const r of updatedTpsResults) {
        const docId = tpsNomorToDocId(r.tps);
        batch.set(doc(db, 'tps_results', docId), {
          tps: clampStr(r.tps, 40),
          dusuns: r.dusuns.slice(0, 20),
          dpt: clampInt(r.dpt),
          suaraKita: clampInt(r.suaraKita),
          suaraKompetitor: clampInt(r.suaraKompetitor),
          suaraTidakSah: clampInt(r.suaraTidakSah),
          ...(r.suaraPerCalon ? { suaraPerCalon: r.suaraPerCalon } : {}),
          saksiNama: clampStr(r.saksiNama, 120),
          fotoC1Url: r.fotoC1Url ? clampStr(r.fotoC1Url, 340000) : null,
          fotoC1Nama: r.fotoC1Nama ? clampStr(r.fotoC1Nama, 180) : null,
          catatan: clampStr(r.catatan, 500),
          terlaporkan: Boolean(r.terlaporkan),
          submittedByUid: uid,
          updatedAt: serverTimestamp(),
        });
      }
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'campaign_config/wilayah');
  }
}

export async function addTeamMemberToFirestore(
  uid: string,
  member: Omit<TeamMember, 'id'>
): Promise<void> {
  const memberId = createFirestoreId('t');
  try {
    await setDoc(doc(db, 'team_members', memberId), {
      nama: clampStr(member.nama, 120),
      peran: clampStr(member.peran, 60),
      jabatanDetail: clampStr(member.jabatanDetail, 120),
      dusun: clampStr(member.dusun, 80),
      ...(member.rt ? { rt: clampStr(member.rt, 16) } : {}),
      ...(member.tps ? { tps: clampStr(member.tps, 40) } : {}),
      whatsapp: clampStr(member.whatsapp, 32),
      targetCapaian: clampInt(member.targetCapaian, 50000),
      capaianSaatIni: clampInt(member.capaianSaatIni, 50000),
      aktif: Boolean(member.aktif),
      createdByUid: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `team_members/${memberId}`);
  }
}

export async function addTeamAccountToFirestore(
  uid: string,
  account: Omit<TeamAccount, 'id' | 'lastLoginAt'>
): Promise<void> {
  const accountId = createFirestoreId('acc');
  const cleanEmail = (account.googleEmail || '').trim().toLowerCase();
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'team_accounts', accountId), {
      namaTim: clampStr(account.namaTim, 120),
      namaKetua: clampStr(account.namaKetua, 120),
      username: clampStr(account.username, 64),
      pin: clampStr(account.pin, 32),
      peran: account.peran,
      assignedTps: clampStr(account.assignedTps, 40),
      ...(cleanEmail ? { googleEmail: clampStr(cleanEmail, 200) } : {}),
      aktif: Boolean(account.aktif),
      lastLoginAt: null,
      createdByUid: uid,
      updatedAt: serverTimestamp(),
    });
    if (cleanEmail) {
      batch.set(doc(db, 'authorized_emails', cleanEmail), {
        email: cleanEmail,
        peran: account.peran,
        assignedTps: clampStr(account.assignedTps, 40),
        aktif: Boolean(account.aktif),
        accountId,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `team_accounts/${accountId}`);
  }
}

export async function updateTeamAccountInFirestore(
  account: TeamAccount,
  updates: Partial<
    Pick<
      TeamAccount,
      'namaTim' | 'namaKetua' | 'pin' | 'googleEmail' | 'assignedTps' | 'aktif' | 'lastLoginAt'
    >
  >
): Promise<void> {
  const oldEmail = (account.googleEmail || '').trim().toLowerCase();
  const hasEmailUpdate = updates.googleEmail !== undefined;
  const nextEmail = hasEmailUpdate
    ? (updates.googleEmail || '').trim().toLowerCase()
    : oldEmail;
  const nextTps = clampStr(updates.assignedTps ?? account.assignedTps, 40);
  const nextAktif = updates.aktif ?? account.aktif;

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'team_accounts', account.id), {
      ...(updates.namaTim !== undefined ? { namaTim: clampStr(updates.namaTim, 120) } : {}),
      ...(updates.namaKetua !== undefined ? { namaKetua: clampStr(updates.namaKetua, 120) } : {}),
      ...(updates.pin !== undefined ? { pin: clampStr(updates.pin, 32) } : {}),
      ...(hasEmailUpdate ? { googleEmail: clampStr(nextEmail, 200) } : {}),
      ...(updates.assignedTps !== undefined ? { assignedTps: nextTps } : {}),
      ...(updates.aktif !== undefined ? { aktif: Boolean(updates.aktif) } : {}),
      ...(updates.lastLoginAt !== undefined
        ? { lastLoginAt: updates.lastLoginAt ? clampStr(updates.lastLoginAt, 64) : null }
        : {}),
      updatedAt: serverTimestamp(),
    });

    if (hasEmailUpdate && oldEmail && oldEmail !== nextEmail) {
      batch.delete(doc(db, 'authorized_emails', oldEmail));
    }

    if (
      nextEmail &&
      (hasEmailUpdate || updates.assignedTps !== undefined || updates.aktif !== undefined)
    ) {
      batch.set(
        doc(db, 'authorized_emails', nextEmail),
        {
          email: nextEmail,
          peran: account.peran,
          assignedTps: nextTps,
          aktif: nextAktif,
          accountId: account.id,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `team_accounts/${account.id}`);
  }
}

export async function deleteTeamAccountInFirestore(account: TeamAccount): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'team_accounts', account.id));
    if (account.googleEmail) {
      batch.delete(doc(db, 'authorized_emails', account.googleEmail.trim().toLowerCase()));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `team_accounts/${account.id}`);
  }
}

export async function addAgendaToFirestore(
  uid: string,
  item: Omit<AgendaEvent, 'id'>,
  pengirim: string
): Promise<void> {
  const agendaId = createFirestoreId('ag');
  const notifId = createFirestoreId('notif');
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'agenda_events', agendaId), {
      judul: clampStr(item.judul, 160),
      jenis: clampStr(item.jenis, 60),
      tanggal: clampStr(item.tanggal, 32),
      waktu: clampStr(item.waktu, 32),
      dusun: clampStr(item.dusun, 80),
      lokasiDetail: clampStr(item.lokasiDetail, 200),
      penanggungJawab: clampStr(item.penanggungJawab, 120),
      estimasiMassa: clampInt(item.estimasiMassa, 100000),
      status: item.status,
      createdByUid: uid,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'notifications', notifId), {
      judul: clampStr(`Agenda Baru: ${item.judul}`, 180),
      pesan: clampStr(`${item.dusun} pada ${item.tanggal} pukul ${item.waktu} WITA.`, 600),
      kategori: 'agenda',
      dibaca: false,
      pengirim: clampStr(pengirim || 'Posko Induk', 140),
      createdByUid: uid,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `agenda_events/${agendaId}`);
  }
}

export async function updateAgendaStatusInFirestore(
  uid: string,
  target: AgendaEvent | undefined,
  id: string,
  status: AgendaStatus
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'agenda_events', id), {
      status,
      updatedAt: serverTimestamp(),
    });
    if (target && status === 'Terlaksana') {
      const notifId = createFirestoreId('notif');
      batch.set(doc(db, 'notifications', notifId), {
        judul: clampStr(`Kegiatan Terlaksana: ${target.judul}`, 180),
        pesan: clampStr(
          `Lokasi ${target.dusun} selesai dilaksanakan dengan estimasi ${target.estimasiMassa} warga.`,
          600
        ),
        kategori: 'agenda',
        dibaca: false,
        pengirim: clampStr(target.penanggungJawab || 'Posko Induk', 140),
        createdByUid: uid,
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `agenda_events/${id}`);
  }
}

export async function addLogisticsToFirestore(
  uid: string,
  item: Omit<LogisticsItem, 'id'>
): Promise<void> {
  const logisticsId = createFirestoreId('log');
  try {
    await setDoc(doc(db, 'logistics_items', logisticsId), {
      namaBarang: clampStr(item.namaBarang, 140),
      jenis: clampStr(item.jenis, 60),
      satuan: clampStr(item.satuan, 40),
      stokTotal: clampInt(item.stokTotal, 1000000),
      distribusiPerDusun: item.distribusiPerDusun || {},
      createdByUid: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `logistics_items/${logisticsId}`);
  }
}

export async function distributeLogisticsInFirestore(
  item: LogisticsItem,
  dusun: DusunName,
  jumlah: number
): Promise<void> {
  try {
    const nextDist = {
      ...item.distribusiPerDusun,
      [dusun]: (item.distribusiPerDusun[dusun] || 0) + clampInt(jumlah, 1000000),
    };
    await updateDoc(doc(db, 'logistics_items', item.id), {
      distribusiPerDusun: nextDist,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `logistics_items/${item.id}`);
  }
}

export async function castEVoteBallotInFirestore(
  uid: string,
  payload: Omit<EVoteBallot, 'id' | 'votedAt'>,
  candidateName?: string
): Promise<void> {
  const ballotId = createFirestoreId('ev');
  const notifId = createFirestoreId('notif');
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'evote_ballots', ballotId), {
      ...(payload.dptId ? { dptId: clampStr(payload.dptId, 128) } : {}),
      ...(payload.noUrutDpt ? { noUrutDpt: clampStr(payload.noUrutDpt, 32) } : {}),
      candidateNomor: clampStr(payload.candidateNomor, 16),
      voterName: clampStr(payload.voterName, 140),
      ...(payload.nikSuffix ? { nikSuffix: clampStr(payload.nikSuffix, 16) } : {}),
      dusun: clampStr(payload.dusun, 80),
      tps: clampStr(payload.tps, 40),
      channel: payload.channel,
      createdByUid: uid,
      votedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'notifications', notifId), {
      judul: clampStr(`Suara E-Voting Masuk (${payload.tps})`, 180),
      pesan: clampStr(
        `Pemilih ${payload.noUrutDpt ? `DPT #${payload.noUrutDpt} ` : ''}dari Dusun ${payload.dusun} telah menyalurkan suara untuk Calon No. ${payload.candidateNomor}${candidateName ? ` (${candidateName})` : ''}.`,
        600
      ),
      kategori: 'real-count',
      dibaca: false,
      pengirim: clampStr(`Bilik E-Voting ${payload.tps}`, 140),
      createdByUid: uid,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `evote_ballots/${ballotId}`);
  }
}

export async function updateEVoteConfigInFirestore(
  uid: string,
  config: EVoteConfig
): Promise<void> {
  try {
    await setDoc(doc(db, 'campaign_config', 'evote'), {
      isOpen: Boolean(config.isOpen),
      allowPublicAccess: Boolean(config.allowPublicAccess),
      requireDptMatch: Boolean(config.requireDptMatch),
      lockDeviceAfterVote: config.lockDeviceAfterVote !== false,
      sessionEpoch: clampInt(config.sessionEpoch, 1000000),
      accessPin: clampStr(config.accessPin, 32),
      title: clampStr(config.title, 160),
      updatedByUid: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'campaign_config/evote');
  }
}

export async function updateQuickCountFieldOpenInFirestore(
  uid: string,
  fieldInputOpen: boolean
): Promise<void> {
  try {
    await setDoc(doc(db, 'campaign_config', 'quickcount'), {
      fieldInputOpen: Boolean(fieldInputOpen),
      updatedByUid: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'campaign_config/quickcount');
  }
}

export async function resetEVoteBallotsInFirestore(
  uid: string,
  currentConfig: EVoteConfig
): Promise<void> {
  try {
    const ballotsSnap = await getDocs(collection(db, 'evote_ballots'));
    const batch = writeBatch(db);
    ballotsSnap.forEach((docSnap) => {
      batch.delete(docSnap.ref);
    });
    batch.set(doc(db, 'campaign_config', 'evote'), {
      ...currentConfig,
      sessionEpoch: clampInt((currentConfig.sessionEpoch ?? 1) + 1, 1000000),
      updatedByUid: uid,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'evote_ballots');
  }
}

export async function resetAllCampaignDataInFirestore(uid: string): Promise<void> {
  const collectionsToClear = [
    'voters',
    'voter_locks',
    'dpt_entries',
    'team_members',
    'agenda_events',
    'logistics_items',
    'notifications',
    'evote_ballots',
    'authorized_emails',
  ];

  try {
    for (const colName of collectionsToClear) {
      const snap = await getDocs(collection(db, colName));
      const docs = snap.docs;
      for (let i = 0; i < docs.length; i += 400) {
        const batch = writeBatch(db);
        docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
    }

    const accSnap = await getDocs(collection(db, 'team_accounts'));
    const accBatch = writeBatch(db);
    accSnap.docs.forEach((d) => accBatch.delete(d.ref));
    for (const acc of INITIAL_TEAM_ACCOUNTS) {
      accBatch.set(doc(db, 'team_accounts', acc.id), {
        namaTim: acc.namaTim,
        namaKetua: acc.namaKetua,
        username: acc.username,
        pin: acc.pin,
        peran: acc.peran,
        assignedTps: acc.assignedTps,
        googleEmail: acc.googleEmail || '',
        aktif: acc.aktif,
        lastLoginAt: null,
        createdByUid: uid,
        updatedAt: serverTimestamp(),
      });
    }
    await accBatch.commit();

    const tpsSnap = await getDocs(collection(db, 'tps_results'));
    const tpsBatch = writeBatch(db);
    tpsSnap.docs.forEach((d) => tpsBatch.delete(d.ref));
    for (const res of INITIAL_TPS_RESULTS) {
      tpsBatch.set(doc(db, 'tps_results', tpsNomorToDocId(res.tps)), {
        tps: res.tps,
        dusuns: res.dusuns,
        dpt: res.dpt,
        suaraKita: 0,
        suaraKompetitor: 0,
        suaraTidakSah: 0,
        suaraPerCalon: { '01': 0, '02': 0, '03': 0, '04': 0, '05': 0 },
        saksiNama: '',
        fotoC1Url: null,
        fotoC1Nama: null,
        catatan: '',
        terlaporkan: false,
        submittedByUid: uid,
        updatedAt: serverTimestamp(),
      });
    }
    await tpsBatch.commit();

    const cfgBatch = writeBatch(db);
    cfgBatch.set(doc(db, 'campaign_config', 'wilayah'), {
      tpsConfigs: TPS_CONFIGS,
      dusunList: DUSUN_LIST,
      updatedByUid: uid,
      updatedAt: serverTimestamp(),
    });
    cfgBatch.set(doc(db, 'campaign_config', 'evote'), {
      ...INITIAL_EVOTE_CONFIG,
      updatedByUid: uid,
      updatedAt: serverTimestamp(),
    });
    cfgBatch.set(doc(db, 'campaign_config', 'quickcount'), {
      fieldInputOpen: false,
      updatedByUid: uid,
      updatedAt: serverTimestamp(),
    });
    await cfgBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'reset_all');
  }
}
