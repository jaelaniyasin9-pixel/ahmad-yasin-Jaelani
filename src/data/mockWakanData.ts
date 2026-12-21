import {
  AgendaEvent,
  DptEntry,
  DusunName,
  EVoteBallot,
  EVoteCandidate,
  EVoteConfig,
  LogisticsItem,
  PushNotificationItem,
  RoleSimulationProfile,
  TeamAccount,
  TeamMember,
  TpsConfig,
  TpsResult,
  Voter,
} from '../types/campaign';

export const APP_BRAND_NAME = 'PilkadesGaspollWakan2027';

export const APP_LOGO_URL =
  '/assets/aistudio/Logo_Kampanye_Pilkades_Gaspoll_54f5b199.png';

export const CANDIDATE_INFO = {
  nama: 'MUHRIM, S.Pdi',
  nomorUrut: '03',
  fotoUrl: '/assets/aistudio/IMG-20261121-WA0026_92df17b7.jpg',
  slogan: 'MASMIRAH',
  sloganKepanjangan: '(Maju, Adil, Sejahtera, Mandiri, Ikhlas, Ramah, Aman, Harmonis)',
  desa: 'Desa Wakan',
  kecamatan: 'Kec. Jerowaru, Kab. Lombok Timur, NTB',
  tahun: '2027',
  competitorLabel: 'Kandidat Kompetitor',
};

export const DEFAULT_TARGET_CONFIG = {
  totalDpt: 5732,
  jumlahCalon: 5,
  asumsiPerCalon: 1000,
  sisaSuara: 732,
  targetMenang: 1732,
};

export const DUSUN_LIST: DusunName[] = [
  'Tuping',
  'Sejate',
  'Lingkok Baru',
  'Segaet',
  'Penimpoh Mayung',
  'Pejaik',
  'Pejaik Timur',
  'Saung',
  'Menuri',
  'Swawi',
  'Batu Tambun',
  'Sagik Wakan',
  'Buwuh',
  'Lingkok Lauk',
  'Tangar',
  'Tangar Purnama',
  'Kayuk Perang',
  'Tampok',
  'Selekok',
  'Mampe',
  'Wakan',
  'Kelotok',
  'Ulu',
  'Penalet',
];

export const ROLE_PROFILES: Record<string, RoleSimulationProfile> = {
  calon_kades: {
    role: 'calon_kades',
    label: 'Calon Kades (Akses Penuh)',
    shortLabel: 'Calon Kades',
    namaPengguna: 'MUHRIM, S.Pdi',
    jabatan: 'Calon Kepala Desa No. Urut 03 · Akses Penuh',
  },
  admin: {
    role: 'admin',
    label: 'Admin Posko (Akses Penuh)',
    shortLabel: 'Admin Pusat',
    namaPengguna: 'Admin Tim Pemenangan',
    jabatan: 'Administrator Sistem & Manajemen Tim · Akses Penuh',
  },
  kordus: {
    role: 'kordus',
    label: 'Kordus (Pendataan Door-to-Door)',
    shortLabel: 'Kordus',
    namaPengguna: 'Koordinator Dusun',
    jabatan: 'Akses Terbatas · Pendataan Pemilih Door-to-Door Dusun',
  },
  relawan: {
    role: 'relawan',
    label: 'Relawan (Pendataan Door-to-Door)',
    shortLabel: 'Relawan',
    namaPengguna: 'Relawan Lapangan',
    jabatan: 'Akses Terbatas · Pendataan Pemilih Door-to-Door Lapangan',
  },
  saksi: {
    role: 'saksi',
    label: 'Saksi TPS (Input Quick Count & C1)',
    shortLabel: 'Saksi TPS',
    namaPengguna: 'Saksi Resmi TPS',
    jabatan: 'Akses Terbatas · Input Suara Quick Count, Real Count TPS & Foto C1',
  },
};

// Struktur dasar 12 TPS & 24 Dusun Desa Wakan (lokasi & angka DPT dikosongkan untuk diisi Admin)
export const TPS_CONFIGS: TpsConfig[] = [
  {
    id: 'tps-01',
    nomor: 'TPS 01',
    dusuns: ['Tuping', 'Sejate'],
    lokasi: '',
    dpt: 0,
    targetSuara: 0,
    baselinePasti: 0,
    baselineRagu: 0,
    baselineKompetitor: 0,
  },
  {
    id: 'tps-02',
    nomor: 'TPS 02',
    dusuns: ['Lingkok Baru', 'Segaet'],
    lokasi: '',
    dpt: 0,
    targetSuara: 0,
    baselinePasti: 0,
    baselineRagu: 0,
    baselineKompetitor: 0,
  },
  {
    id: 'tps-03',
    nomor: 'TPS 03',
    dusuns: ['Penimpoh Mayung', 'Pejaik'],
    lokasi: '',
    dpt: 0,
    targetSuara: 0,
    baselinePasti: 0,
    baselineRagu: 0,
    baselineKompetitor: 0,
  },
  {
    id: 'tps-04',
    nomor: 'TPS 04',
    dusuns: ['Pejaik Timur', 'Saung'],
    lokasi: '',
    dpt: 0,
    targetSuara: 0,
    baselinePasti: 0,
    baselineRagu: 0,
    baselineKompetitor: 0,
  },
  {
    id: 'tps-05',
    nomor: 'TPS 05',
    dusuns: ['Menuri', 'Swawi'],
    lokasi: '',
    dpt: 0,
    targetSuara: 0,
    baselinePasti: 0,
    baselineRagu: 0,
    baselineKompetitor: 0,
  },
  {
    id: 'tps-06',
    nomor: 'TPS 06',
    dusuns: ['Batu Tambun', 'Sagik Wakan'],
    lokasi: '',
    dpt: 0,
    targetSuara: 0,
    baselinePasti: 0,
    baselineRagu: 0,
    baselineKompetitor: 0,
  },
  {
    id: 'tps-07',
    nomor: 'TPS 07',
    dusuns: ['Buwuh', 'Lingkok Lauk'],
    lokasi: '',
    dpt: 0,
    targetSuara: 0,
    baselinePasti: 0,
    baselineRagu: 0,
    baselineKompetitor: 0,
  },
  {
    id: 'tps-08',
    nomor: 'TPS 08',
    dusuns: ['Tangar', 'Tangar Purnama'],
    lokasi: '',
    dpt: 0,
    targetSuara: 0,
    baselinePasti: 0,
    baselineRagu: 0,
    baselineKompetitor: 0,
  },
  {
    id: 'tps-09',
    nomor: 'TPS 09',
    dusuns: ['Kayuk Perang', 'Tampok'],
    lokasi: '',
    dpt: 0,
    targetSuara: 0,
    baselinePasti: 0,
    baselineRagu: 0,
    baselineKompetitor: 0,
  },
  {
    id: 'tps-10',
    nomor: 'TPS 10',
    dusuns: ['Selekok', 'Mampe'],
    lokasi: '',
    dpt: 0,
    targetSuara: 0,
    baselinePasti: 0,
    baselineRagu: 0,
    baselineKompetitor: 0,
  },
  {
    id: 'tps-11',
    nomor: 'TPS 11',
    dusuns: ['Wakan', 'Kelotok'],
    lokasi: '',
    dpt: 0,
    targetSuara: 0,
    baselinePasti: 0,
    baselineRagu: 0,
    baselineKompetitor: 0,
  },
  {
    id: 'tps-12',
    nomor: 'TPS 12',
    dusuns: ['Ulu', 'Penalet'],
    lokasi: '',
    dpt: 0,
    targetSuara: 0,
    baselinePasti: 0,
    baselineRagu: 0,
    baselineKompetitor: 0,
  },
];

// 2 akun utama (akses penuh) + 5 akun Admin Input (wewenang setara tim/relawan: khusus input data pemilih semua Dusun/TPS)
export const INITIAL_TEAM_ACCOUNTS: TeamAccount[] = [
  {
    id: 'acc-cakades',
    namaTim: 'Calon Kepala Desa No. 03',
    namaKetua: 'MUHRIM, S.Pdi',
    username: 'calon.kades',
    pin: '0327',
    peran: 'calon_kades',
    assignedTps: 'SEMUA',
    aktif: true,
    lastLoginAt: null,
  },
  {
    id: 'acc-admin',
    namaTim: 'Administrator Posko Pusat',
    namaKetua: 'Admin Tim Pemenangan',
    username: 'admin.wakan',
    pin: '2027',
    peran: 'admin',
    assignedTps: 'SEMUA',
    aktif: true,
    lastLoginAt: null,
  },
  {
    id: 'acc-admin-input-1',
    namaTim: 'Admin Input Data 1',
    namaKetua: 'Admin Input 1',
    username: 'admin.input1',
    pin: '1001',
    peran: 'relawan',
    assignedTps: 'SEMUA',
    aktif: true,
    lastLoginAt: null,
  },
  {
    id: 'acc-admin-input-2',
    namaTim: 'Admin Input Data 2',
    namaKetua: 'Admin Input 2',
    username: 'admin.input2',
    pin: '1002',
    peran: 'relawan',
    assignedTps: 'SEMUA',
    aktif: true,
    lastLoginAt: null,
  },
  {
    id: 'acc-admin-input-3',
    namaTim: 'Admin Input Data 3',
    namaKetua: 'Admin Input 3',
    username: 'admin.input3',
    pin: '1003',
    peran: 'relawan',
    assignedTps: 'SEMUA',
    aktif: true,
    lastLoginAt: null,
  },
  {
    id: 'acc-admin-input-4',
    namaTim: 'Admin Input Data 4',
    namaKetua: 'Admin Input 4',
    username: 'admin.input4',
    pin: '1004',
    peran: 'relawan',
    assignedTps: 'SEMUA',
    aktif: true,
    lastLoginAt: null,
  },
  {
    id: 'acc-admin-input-5',
    namaTim: 'Admin Input Data 5',
    namaKetua: 'Admin Input 5',
    username: 'admin.input5',
    pin: '1005',
    peran: 'relawan',
    assignedTps: 'SEMUA',
    aktif: true,
    lastLoginAt: null,
  },
];

export const INITIAL_VOTERS: Voter[] = [];

export const INITIAL_TEAM: TeamMember[] = [];

export const INITIAL_AGENDA: AgendaEvent[] = [];

export const INITIAL_LOGISTICS: LogisticsItem[] = [];

export const INITIAL_TPS_RESULTS: TpsResult[] = TPS_CONFIGS.map((cfg) => ({
  tps: cfg.nomor,
  dusuns: [...cfg.dusuns],
  dpt: cfg.dpt,
  suaraKita: 0,
  suaraKompetitor: 0,
  suaraTidakSah: 0,
  saksiNama: '',
  fotoC1Url: null,
  fotoC1Nama: null,
  catatan: '',
  terlaporkan: false,
  updatedAt: null,
}));

export const INITIAL_NOTIFICATIONS: PushNotificationItem[] = [];

export const INITIAL_DPT_2027: DptEntry[] = [];

export const E_VOTE_POSTER_URL =
  '/assets/aistudio/Poster_Resmi_Calon_Kepala_Desa_Wakan_98f43d26.png';

export const E_VOTE_CANDIDATES: EVoteCandidate[] = [
  {
    nomorUrut: '01',
    nama: 'SARIJUL BASRI, M.Pd.I.',
    posterCrop: { x: 48, y: 356, width: 263, height: 332 },
  },
  {
    nomorUrut: '02',
    nama: 'JUMAWAL',
    posterCrop: { x: 348, y: 356, width: 259, height: 332 },
  },
  {
    nomorUrut: '03',
    nama: 'MUHRIM, S.Pd.I.',
    tagline: 'MASMIRAH (Maju, Adil, Sejahtera, Mandiri, Ikhlas, Ramah, Aman, Harmonis)',
    posterCrop: { x: 643, y: 354, width: 254, height: 334 },
  },
  {
    nomorUrut: '04',
    nama: 'JUSNUL AIN, S.Pd.I.',
    posterCrop: { x: 934, y: 356, width: 255, height: 332 },
  },
  {
    nomorUrut: '05',
    nama: 'INDAR JAYA, S.Pd.I.',
    posterCrop: { x: 1227, y: 356, width: 260, height: 332 },
  },
];

export const INITIAL_EVOTE_CONFIG: EVoteConfig = {
  isOpen: true,
  allowPublicAccess: false,
  requireDptMatch: false,
  lockDeviceAfterVote: true,
  sessionEpoch: 1,
  accessPin: '',
  title: 'E-Voting Pemilihan Kepala Desa Wakan 2027',
};

export const INITIAL_EVOTE_BALLOTS: EVoteBallot[] = [];
