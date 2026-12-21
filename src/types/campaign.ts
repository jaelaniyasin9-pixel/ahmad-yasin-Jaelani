export type UserRole = 'calon_kades' | 'admin' | 'kordus' | 'relawan' | 'saksi';

export type ActiveTab =
  | 'dashboard'
  | 'dpt'
  | 'target'
  | 'pemilih'
  | 'tim'
  | 'agenda'
  | 'quickcount'
  | 'saksi'
  | 'evoting';

export type SupportStatus = 'pasti' | 'ragu' | 'belum_menentukan' | 'kompetitor' | 'belum';

export type VoterCategory =
  | 'Petani'
  | 'Pemuda'
  | 'Majelis Taklim'
  | 'Pedagang'
  | 'Tokoh Masyarakat'
  | 'Ibu Rumah Tangga';

export type DusunName = string;

export interface TpsConfig {
  id: string;
  nomor: string; // e.g., "TPS 01" .. "TPS 12"
  dusuns: DusunName[]; // 2 dusun per TPS
  lokasi: string;
  dpt: number;
  targetSuara: number;
  baselinePasti: number;
  baselineRagu: number;
  baselineKompetitor: number;
}

export interface Voter {
  id: string;
  dptId?: string;
  nama: string;
  usia: number;
  dusun: DusunName;
  rt: string;
  tps: string;
  kategori: VoterCategory;
  status: SupportStatus;
  kandidatLainNomor?: string;
  kandidatLainNama?: string;
  aspirasi: string;
  perekrut: string;
  operatorInput?: string;
  updatedByOperator?: string;
  createdByUid?: string;
  updatedAt: string;
}

export interface VoterLock {
  id: string;
  voterId: string;
  dptId?: string;
  nama: string;
  dusun: DusunName;
  tps: string;
  status: SupportStatus;
  perekrut: string;
  createdByUid: string;
  updatedAt: string;
}

export interface DptEntry {
  id: string;
  noUrutDpt: string;
  nikSuffix: string;
  nama: string;
  jenisKelamin: 'L' | 'P';
  usia: number;
  dusun: DusunName;
  rt: string;
  tps: string;
  alamat?: string;
}

export type TeamLayer =
  | 'Tim Inti'
  | 'Koordinator Dusun'
  | 'Koordinator RT'
  | 'Penggalang Tokoh'
  | 'Saksi TPS';

export interface TeamMember {
  id: string;
  nama: string;
  peran: TeamLayer;
  jabatanDetail: string;
  dusun: DusunName | 'Semua Dusun';
  rt?: string;
  tps?: string;
  whatsapp: string;
  targetCapaian: number;
  capaianSaatIni: number;
  aktif: boolean;
}

export interface TeamAccount {
  id: string;
  namaTim: string;
  namaKetua: string;
  username: string;
  pin: string;
  peran: UserRole;
  assignedTps: string | 'SEMUA';
  googleEmail?: string;
  aktif: boolean;
  lastLoginAt: string | null;
}

export type AgendaStatus = 'Rencana' | 'Berjalan' | 'Terlaksana';

export interface AgendaEvent {
  id: string;
  judul: string;
  jenis: 'Blusukan' | 'Pertemuan Tokoh' | 'Tatap Muka Warga' | 'Konsolidasi Tim';
  tanggal: string;
  waktu: string;
  dusun: DusunName | 'Balai Desa / Pusat';
  lokasiDetail: string;
  penanggungJawab: string;
  estimasiMassa: number;
  status: AgendaStatus;
}

export interface LogisticsItem {
  id: string;
  namaBarang: string;
  jenis: 'Baliho' | 'Spanduk' | 'Kalender' | 'Kaos Tim' | 'Stiker Visi-Misi';
  satuan: string;
  stokTotal: number;
  distribusiPerDusun: Record<DusunName, number>;
}

export interface TpsResult {
  tps: string;
  dusuns: DusunName[];
  dpt: number;
  suaraKita: number;
  suaraKompetitor: number;
  suaraTidakSah: number;
  suaraPerCalon?: Record<string, number>;
  saksiNama: string;
  fotoC1Url: string | null;
  fotoC1Nama: string | null;
  catatan: string;
  terlaporkan: boolean;
  updatedAt: string | null;
}

export interface PushNotificationItem {
  id: string;
  judul: string;
  pesan: string;
  kategori: 'real-count' | 'agenda' | 'pemilih' | 'siaran';
  waktu: string;
  dibaca: boolean;
  pengirim: string;
}

export interface RoleSimulationProfile {
  role: UserRole;
  label: string;
  shortLabel: string;
  namaPengguna: string;
  jabatan: string;
  scopeDusun?: DusunName;
  scopeRt?: string;
  scopeTps?: string;
}

export interface EVoteCandidate {
  nomorUrut: string;
  nama: string;
  tagline?: string;
  posterCrop: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

export interface EVoteBallot {
  id: string;
  dptId?: string;
  noUrutDpt?: string;
  candidateNomor: string;
  voterName: string;
  nikSuffix?: string;
  dusun: DusunName;
  tps: string;
  votedAt: string;
  channel: 'mandiri' | 'bilik_admin';
}

export interface EVoteConfig {
  isOpen: boolean;
  allowPublicAccess: boolean;
  requireDptMatch: boolean;
  lockDeviceAfterVote: boolean;
  sessionEpoch: number;
  accessPin: string;
  title: string;
}
