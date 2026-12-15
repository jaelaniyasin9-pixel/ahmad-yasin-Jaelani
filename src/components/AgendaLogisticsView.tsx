import React, { useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  MapPin,
  Package,
  Plus,
  Users,
  X,
} from 'lucide-react';
import { DUSUN_LIST, ROLE_PROFILES } from '../data/mockWakanData';
import {
  AgendaEvent,
  AgendaStatus,
  DusunName,
  LogisticsItem,
  UserRole,
} from '../types/campaign';
import { formatNumberID } from '../utils/notifications';

interface AgendaLogisticsViewProps {
  currentRole: UserRole;
  agenda: AgendaEvent[];
  logistics: LogisticsItem[];
  dusunList?: DusunName[];
  onAddAgenda: (item: Omit<AgendaEvent, 'id'>) => void;
  onUpdateAgendaStatus: (id: string, status: AgendaStatus) => void;
  onDistributeLogistics: (id: string, dusun: DusunName, jumlah: number) => void;
  onAddLogistics?: (item: Omit<LogisticsItem, 'id'>) => void;
}

export const AgendaLogisticsView: React.FC<AgendaLogisticsViewProps> = ({
  currentRole,
  agenda,
  logistics,
  dusunList = DUSUN_LIST,
  onAddAgenda,
  onUpdateAgendaStatus,
  onDistributeLogistics,
  onAddLogistics,
}) => {
  const roleProfile = ROLE_PROFILES[currentRole] || ROLE_PROFILES.admin;
  const [subTab, setSubTab] = useState<'agenda' | 'logistik'>('agenda');
  const [statusFilter, setStatusFilter] = useState<AgendaStatus | 'Semua'>('Semua');
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);
  const [isAgendaModalOpen, setIsAgendaModalOpen] = useState(false);

  // Add Agenda form state
  const [judul, setJudul] = useState('');
  const [jenis, setJenis] = useState<AgendaEvent['jenis']>('Blusukan');
  const [tanggal, setTanggal] = useState('2026-12-02');
  const [waktu, setWaktu] = useState('15:30');
  const [dusun, setDusun] = useState<DusunName | 'Balai Desa / Pusat'>(
    roleProfile.scopeDusun || dusunList[0]
  );
  const [lokasiDetail, setLokasiDetail] = useState('');
  const [penanggungJawab, setPenanggungJawab] = useState(roleProfile.namaPengguna);
  const [estimasiMassa, setEstimasiMassa] = useState('50');

  // Distribute APK modal state
  const [distItem, setDistItem] = useState<LogisticsItem | null>(null);
  const [distDusun, setDistDusun] = useState<DusunName>(
    roleProfile.scopeDusun || dusunList[0]
  );
  const [distQty, setDistQty] = useState('1');
  const [distError, setDistError] = useState<string | null>(null);

  // Add APK stock modal state
  const [isAddLogOpen, setIsAddLogOpen] = useState(false);
  const [logNama, setLogNama] = useState('');
  const [logJenis, setLogJenis] = useState<LogisticsItem['jenis']>('Baliho');
  const [logSatuan, setLogSatuan] = useState('lembar');
  const [logStok, setLogStok] = useState('50');

  const filteredAgenda = agenda.filter((ev) =>
    statusFilter === 'Semua' ? true : ev.status === statusFilter
  );

  const handleCreateAgenda = (e: React.FormEvent) => {
    e.preventDefault();
    if (!judul.trim()) return;
    onAddAgenda({
      judul: judul.trim(),
      jenis,
      tanggal,
      waktu,
      dusun,
      lokasiDetail: lokasiDetail.trim() || `Wilayah ${dusun}`,
      penanggungJawab: penanggungJawab.trim() || roleProfile.namaPengguna,
      estimasiMassa: Math.max(5, Number(estimasiMassa) || 30),
      status: 'Rencana',
    });
    setJudul('');
    setLokasiDetail('');
    setIsAgendaModalOpen(false);
  };

  const handleDistributeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!distItem) return;
    const totalDistributed = Object.values(distItem.distribusiPerDusun).reduce(
      (a, b) => a + b,
      0
    );
    const remaining = distItem.stokTotal - totalDistributed;
    const qtyNum = Math.max(1, Number(distQty) || 0);
    if (qtyNum > remaining) {
      setDistError(`Jumlah melebihi sisa stok pusat (${formatNumberID(remaining)} ${distItem.satuan}).`);
      return;
    }
    onDistributeLogistics(distItem.id, distDusun, qtyNum);
    setDistItem(null);
    setDistError(null);
  };

  const handleCreateLogistics = (e: React.FormEvent) => {
    e.preventDefault();
    if (!logNama.trim() || !onAddLogistics) return;
    const distMap: Record<DusunName, number> = {};
    for (const d of dusunList) distMap[d] = 0;
    onAddLogistics({
      namaBarang: logNama.trim(),
      jenis: logJenis,
      satuan: logSatuan.trim() || 'unit',
      stokTotal: Math.max(1, Number(logStok) || 1),
      distribusiPerDusun: distMap,
    });
    setLogNama('');
    setLogStok('50');
    setIsAddLogOpen(false);
  };

  const formatTanggalID = (dateStr: string) => {
    const d = new Date(`${dateStr}T00:00:00`);
    if (Number.isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('id-ID', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  return (
    <div className="space-y-5">
      {/* Header & Sub-tab switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
            Agenda Kampanye &amp; Logistik APK
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-sky-200/80 mt-0.5">
            Penjadwalan tatap muka warga &amp; distribusi alat peraga kampanye di {dusunList.length} Dusun Desa Wakan
          </p>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-[#F5F9FC] dark:bg-[#0E2854] border border-sky-200 dark:border-[#224E94] self-start sm:self-auto gap-1">
          <button
            type="button"
            onClick={() => setSubTab('agenda')}
            className={`min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
              subTab === 'agenda'
                ? 'bg-[#0B3D70] dark:bg-blue-600 text-white shadow-xs'
                : 'text-slate-700 dark:text-sky-200 hover:text-[#0B3D70] dark:hover:text-[#EFF6FF]'
            }`}
          >
            <Calendar className="w-4 h-4" />
            Jadwal Kegiatan ({agenda.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('logistik')}
            className={`min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
              subTab === 'logistik'
                ? 'bg-[#0B3D70] dark:bg-blue-600 text-white shadow-xs'
                : 'text-slate-700 dark:text-sky-200 hover:text-[#0B3D70] dark:hover:text-[#EFF6FF]'
            }`}
          >
            <Package className="w-4 h-4" />
            Logistik APK ({logistics.length})
          </button>
        </div>
      </div>

      {subTab === 'agenda' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {(['Semua', 'Rencana', 'Berjalan', 'Terlaksana'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                    statusFilter === st
                      ? 'bg-[#0B3D70] dark:bg-blue-600 text-white border-[#0B3D70] dark:border-sky-500'
                      : 'bg-white dark:bg-[#091C3D] text-slate-700 dark:text-sky-100 border-sky-200 dark:border-[#224E94] hover:bg-sky-50 dark:hover:bg-[#0E2854]'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setIsAgendaModalOpen(true)}
              className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 dark:bg-blue-600 text-white text-sm font-semibold hover:bg-emerald-700 dark:hover:bg-blue-500 transition-colors whitespace-nowrap shadow-xs"
            >
              <Plus className="w-4 h-4" />
              Tambah Jadwal Kegiatan
            </button>
          </div>

          {filteredAgenda.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs p-10 text-center space-y-2">
              <Calendar className="w-8 h-8 text-[#0B4A82]/60 dark:text-sky-400/70 mx-auto" />
              <p className="font-display text-base font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
                Belum ada jadwal kegiatan kampanye
              </p>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-sky-200/80">
                Tambahkan jadwal blusukan, tatap muka warga, atau konsolidasi tim lapangan.
              </p>
            </div>
          ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredAgenda.map((ev) => {
              const statusTone =
                ev.status === 'Terlaksana'
                  ? 'text-emerald-800 bg-emerald-50 border-emerald-200 dark:text-sky-200 dark:bg-blue-950/75 dark:border-blue-700/60'
                  : ev.status === 'Berjalan'
                  ? 'text-sky-900 bg-sky-50 border-sky-200 dark:text-sky-200 dark:bg-[#102E60] dark:border-blue-700/60'
                  : 'text-[#0B3D70] bg-[#F5F9FC] border-sky-200 dark:text-sky-100 dark:bg-[#0E2854] dark:border-[#224E94]';

              return (
                <article
                  key={ev.id}
                  className="rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#0B3D70] dark:text-sky-300">{ev.jenis}</span>
                      <span
                        className={`px-2.5 py-0.5 rounded-md border text-[11px] font-semibold ${statusTone}`}
                      >
                        {ev.status}
                      </span>
                    </div>

                    <h2 className="font-display text-base font-bold text-slate-900 dark:text-[#EFF6FF] mt-2 leading-snug">
                      {ev.judul}
                    </h2>

                    <div className="mt-3 space-y-1.5 text-xs text-slate-600 dark:text-sky-200/85">
                      <p className="flex items-center gap-2">
                        <Clock className="w-3.5 h-3.5 text-slate-400 dark:text-sky-400 shrink-0" />
                        <span className="tabular-nums">
                          {formatTanggalID(ev.tanggal)} · Pukul {ev.waktu} WITA
                        </span>
                      </p>
                      <p className="flex items-center gap-2">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 dark:text-sky-400 shrink-0" />
                        <span>
                          {ev.dusun} — {ev.lokasiDetail}
                        </span>
                      </p>
                      <p className="flex items-center gap-2">
                        <Users className="w-3.5 h-3.5 text-slate-400 dark:text-sky-400 shrink-0" />
                        <span className="tabular-nums">
                          PJ: {ev.penanggungJawab} · Estimasi {ev.estimasiMassa} warga
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-sky-100/70 dark:border-[#1B3E78] flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-500 dark:text-sky-300/75">Perbarui status:</span>
                    <div className="flex items-center gap-1.5">
                      {(['Rencana', 'Berjalan', 'Terlaksana'] as AgendaStatus[]).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => onUpdateAgendaStatus(ev.id, st)}
                          className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                            ev.status === st
                              ? 'bg-[#0B3D70] dark:bg-blue-600 text-white border-[#0B3D70] dark:border-sky-500'
                              : 'bg-white dark:bg-[#0E2854] text-slate-600 dark:text-sky-100 border-sky-200 dark:border-[#224E94] hover:bg-sky-50 dark:hover:bg-[#13356E]'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          )}
        </div>
      ) : (
        /* Logistik APK Sub-tab */
        <div className="space-y-4">
          <div className="rounded-xl bg-gradient-to-r from-sky-50 to-emerald-50 dark:from-[#0A1F42] dark:to-[#102D5E] border border-sky-200 dark:border-[#224E94] px-4 py-3 text-xs text-slate-700 dark:text-sky-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-sky-400 shrink-0" />
              <span>
                Inventaris logistik hanya mencakup Alat Peraga Kampanye (APK) sah sesuai tata tertib Pilkades Desa Wakan 2027.
              </span>
            </div>
            {onAddLogistics && (
              <button
                type="button"
                onClick={() => setIsAddLogOpen(true)}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 dark:bg-blue-600 text-white text-xs font-semibold hover:bg-emerald-700 dark:hover:bg-blue-500 whitespace-nowrap shrink-0 self-start sm:self-auto"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Stok APK
              </button>
            )}
          </div>

          {logistics.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs p-10 text-center space-y-2">
              <Package className="w-8 h-8 text-[#0B4A82]/60 dark:text-sky-400/70 mx-auto" />
              <p className="font-display text-base font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
                Belum ada stok logistik APK tercatat
              </p>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-sky-200/80">
                Klik &ldquo;Tambah Stok APK&rdquo; untuk mencatat pengadaan baliho, spanduk, kalender, atau stiker.
              </p>
            </div>
          ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {logistics.map((item) => {
              const totalDist = Object.values(item.distribusiPerDusun).reduce(
                (a, b) => a + b,
                0
              );
              const sisa = Math.max(0, item.stokTotal - totalDist);
              const distPct =
                item.stokTotal > 0
                  ? Math.min(100, Math.round((totalDist / item.stokTotal) * 100))
                  : 0;
              const isExpanded = expandedLogId === item.id;
              const visibleDusuns = isExpanded ? dusunList : dusunList.slice(0, 6);

              return (
                <article
                  key={item.id}
                  className="rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs p-5 space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-[#0B4A82] dark:text-sky-400">{item.jenis}</p>
                      <h2 className="font-display text-base font-bold text-[#0B3D70] dark:text-[#EFF6FF] mt-0.5">
                        {item.namaBarang}
                      </h2>
                    </div>
                    <button
                      type="button"
                      disabled={sisa === 0}
                      onClick={() => {
                        setDistItem(item);
                        setDistQty('1');
                        setDistError(null);
                      }}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#0B4A82] to-[#059669] dark:from-[#1D4ED8] dark:to-[#0284C7] text-white text-xs font-semibold hover:opacity-95 disabled:opacity-40 transition-opacity whitespace-nowrap shrink-0"
                    >
                      Catat Distribusi
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-xs bg-[#F5F9FC] dark:bg-[#0E2854] border border-sky-100 dark:border-[#1B3E78] rounded-xl p-3 tabular-nums">
                    <div>
                      <span className="text-slate-500 dark:text-sky-300/75 block">Total Pengadaan</span>
                      <strong className="font-mono text-sm text-slate-900 dark:text-[#EFF6FF]">
                        {formatNumberID(item.stokTotal)} {item.satuan}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-sky-300/75 block">Terdistribusi</span>
                      <strong className="font-mono text-sm text-emerald-600 dark:text-sky-300">
                        {formatNumberID(totalDist)} {item.satuan}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-sky-300/75 block">Sisa Posko</span>
                      <strong className="font-mono text-sm text-[#0B4A82] dark:text-sky-300">
                        {formatNumberID(sisa)} {item.satuan}
                      </strong>
                    </div>
                  </div>

                  <div className="h-2 rounded-full bg-sky-100 dark:bg-[#13356E] overflow-hidden">
                    <div
                      style={{ width: `${distPct}%` }}
                      className="h-full bg-emerald-600 dark:bg-blue-500 rounded-full"
                    />
                  </div>

                  <div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                      {visibleDusuns.map((d) => (
                        <div key={d} className="border border-sky-100 dark:border-[#1B3E78] bg-[#F5F9FC]/60 dark:bg-[#0E2854]/75 rounded-lg px-2.5 py-2">
                          <p className="text-[11px] text-slate-500 dark:text-sky-300/75 truncate">{d}</p>
                          <p className="font-mono font-bold text-[#0B3D70] dark:text-[#EFF6FF] tabular-nums mt-0.5">
                            {formatNumberID(item.distribusiPerDusun[d] || 0)}
                          </p>
                        </div>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => setExpandedLogId(isExpanded ? null : item.id)}
                      className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-[#0B3D70] dark:text-sky-300 hover:underline"
                    >
                      {isExpanded ? (
                        <>
                          <ChevronUp className="w-3.5 h-3.5" />
                          Ringkas tampilan dusun
                        </>
                      ) : (
                        <>
                          <ChevronDown className="w-3.5 h-3.5" />
                          Lihat semua {dusunList.length} dusun
                        </>
                      )}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
          )}
        </div>
      )}

      {/* Modal Tambah Agenda */}
      {isAgendaModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 dark:bg-black/75 backdrop-blur-xs sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-2xl">
            <div className="px-5 py-4 border-b border-sky-100 dark:border-[#1B3E78] bg-[#F5F9FC] dark:bg-[#0E2854] flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
                Tambah Jadwal Kampanye
              </h2>
              <button
                type="button"
                onClick={() => setIsAgendaModalOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-sky-100/70 dark:hover:bg-[#13356E] text-[#0B3D70] dark:text-sky-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateAgenda} className="p-5 space-y-3.5">
              <div>
                <label htmlFor="ag-judul" className="block text-xs font-semibold text-slate-700 dark:text-sky-100 mb-1">
                  Nama Kegiatan
                </label>
                <input
                  id="ag-judul"
                  type="text"
                  required
                  value={judul}
                  onChange={(e) => setJudul(e.target.value)}
                  placeholder="Contoh: Silaturahmi Warga Dusun Penalet"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-[#224E94] bg-white dark:bg-[#0E2854] px-3 text-sm text-slate-900 dark:text-[#EFF6FF] dark:placeholder:text-sky-400/60"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ag-jenis" className="block text-xs font-semibold text-slate-700 dark:text-sky-100 mb-1">
                    Jenis Kegiatan
                  </label>
                  <select
                    id="ag-jenis"
                    value={jenis}
                    onChange={(e) => setJenis(e.target.value as AgendaEvent['jenis'])}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-[#224E94] px-2.5 text-sm bg-white dark:bg-[#0E2854] text-slate-900 dark:text-[#EFF6FF]"
                  >
                    <option value="Blusukan">Blusukan</option>
                    <option value="Pertemuan Tokoh">Pertemuan Tokoh</option>
                    <option value="Tatap Muka Warga">Tatap Muka Warga</option>
                    <option value="Konsolidasi Tim">Konsolidasi Tim</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="ag-dusun" className="block text-xs font-semibold text-slate-700 dark:text-sky-100 mb-1">
                    Lokasi Dusun
                  </label>
                  <select
                    id="ag-dusun"
                    value={dusun}
                    onChange={(e) => setDusun(e.target.value as DusunName | 'Balai Desa / Pusat')}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-[#224E94] px-2.5 text-sm bg-white dark:bg-[#0E2854] text-slate-900 dark:text-[#EFF6FF]"
                  >
                    {dusunList.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                    <option value="Balai Desa / Pusat">Balai Desa / Pusat</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ag-tgl" className="block text-xs font-semibold text-slate-700 dark:text-sky-100 mb-1">
                    Tanggal
                  </label>
                  <input
                    id="ag-tgl"
                    type="date"
                    required
                    value={tanggal}
                    onChange={(e) => setTanggal(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-[#224E94] bg-white dark:bg-[#0E2854] px-3 text-sm text-slate-900 dark:text-[#EFF6FF]"
                  />
                </div>
                <div>
                  <label htmlFor="ag-jam" className="block text-xs font-semibold text-slate-700 dark:text-sky-100 mb-1">
                    Waktu (WITA)
                  </label>
                  <input
                    id="ag-jam"
                    type="time"
                    required
                    value={waktu}
                    onChange={(e) => setWaktu(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-[#224E94] bg-white dark:bg-[#0E2854] px-3 text-sm text-slate-900 dark:text-[#EFF6FF]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="ag-loc" className="block text-xs font-semibold text-slate-700 dark:text-sky-100 mb-1">
                  Detail Lokasi / Titik Kumpul
                </label>
                <input
                  id="ag-loc"
                  type="text"
                  required
                  value={lokasiDetail}
                  onChange={(e) => setLokasiDetail(e.target.value)}
                  placeholder="Contoh: Halaman Masjid Pejaik"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-[#224E94] bg-white dark:bg-[#0E2854] px-3 text-sm text-slate-900 dark:text-[#EFF6FF] dark:placeholder:text-sky-400/60"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ag-pj" className="block text-xs font-semibold text-slate-700 dark:text-sky-100 mb-1">
                    Penanggung Jawab
                  </label>
                  <input
                    id="ag-pj"
                    type="text"
                    required
                    value={penanggungJawab}
                    onChange={(e) => setPenanggungJawab(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-[#224E94] bg-white dark:bg-[#0E2854] px-3 text-sm text-slate-900 dark:text-[#EFF6FF]"
                  />
                </div>
                <div>
                  <label htmlFor="ag-massa" className="block text-xs font-semibold text-slate-700 dark:text-sky-100 mb-1">
                    Estimasi Peserta
                  </label>
                  <input
                    id="ag-massa"
                    type="number"
                    min={5}
                    required
                    value={estimasiMassa}
                    onChange={(e) => setEstimasiMassa(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-[#224E94] bg-white dark:bg-[#0E2854] px-3 text-sm font-mono text-slate-900 dark:text-[#EFF6FF]"
                  />
                </div>
              </div>

              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => setIsAgendaModalOpen(false)}
                  className="flex-1 min-h-[44px] rounded-xl border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#0E2854] text-sm font-semibold text-slate-700 dark:text-sky-100 hover:bg-sky-50 dark:hover:bg-[#13356E]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[44px] rounded-xl bg-emerald-600 dark:bg-blue-600 text-white text-sm font-semibold hover:bg-emerald-700 dark:hover:bg-blue-500 transition-colors"
                >
                  Simpan Jadwal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Distribusi Logistik */}
      {distItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 dark:bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
                Distribusi APK ke Dusun
              </h2>
              <button
                type="button"
                onClick={() => setDistItem(null)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-sky-50 dark:hover:bg-[#13356E] text-[#0B3D70] dark:text-sky-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-sky-200/80">{distItem.namaBarang}</p>

            {distError && (
              <p className="text-xs text-rose-700 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/70 border border-rose-200 dark:border-rose-700/60 rounded-lg p-2.5">
                {distError}
              </p>
            )}

            <form onSubmit={handleDistributeSubmit} className="space-y-3">
              <div>
                  <label htmlFor="dist-dusun" className="block text-xs font-semibold text-slate-700 dark:text-sky-100 mb-1">
                    Dusun Tujuan ({dusunList.length} Dusun)
                  </label>
                  <select
                    id="dist-dusun"
                    value={distDusun}
                    onChange={(e) => setDistDusun(e.target.value as DusunName)}
                    className="w-full min-h-[44px] rounded-xl border border-sky-200 dark:border-[#224E94] px-3 text-sm bg-white dark:bg-[#0E2854] text-slate-900 dark:text-[#EFF6FF]"
                  >
                    {dusunList.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
              </div>

              <div>
                <label htmlFor="dist-qty" className="block text-xs font-semibold text-slate-700 dark:text-sky-100 mb-1">
                  Jumlah ({distItem.satuan})
                </label>
                <input
                  id="dist-qty"
                  type="number"
                  min={1}
                  required
                  value={distQty}
                  onChange={(e) => {
                    setDistQty(e.target.value);
                    setDistError(null);
                  }}
                  className="w-full min-h-[44px] rounded-xl border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#0E2854] px-3 text-sm font-mono text-slate-900 dark:text-[#EFF6FF]"
                />
              </div>

              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setDistItem(null)}
                  className="flex-1 min-h-[42px] rounded-xl border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#0E2854] text-sm font-semibold text-slate-700 dark:text-sky-100 hover:bg-sky-50 dark:hover:bg-[#13356E]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[42px] rounded-xl bg-emerald-600 dark:bg-blue-600 text-white text-sm font-semibold hover:bg-emerald-700 dark:hover:bg-blue-500 transition-colors"
                >
                  Catat Keluar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Tambah Stok APK */}
      {isAddLogOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 dark:bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
                Tambah Stok Logistik APK
              </h2>
              <button
                type="button"
                onClick={() => setIsAddLogOpen(false)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-sky-50 dark:hover:bg-[#13356E] text-[#0B3D70] dark:text-sky-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateLogistics} className="space-y-3">
              <div>
                <label htmlFor="log-nama" className="block text-xs font-semibold text-slate-700 dark:text-sky-100 mb-1">
                  Nama Barang APK
                </label>
                <input
                  id="log-nama"
                  type="text"
                  required
                  value={logNama}
                  onChange={(e) => setLogNama(e.target.value)}
                  placeholder="Contoh: Baliho Visi-Misi 3x4 m"
                  className="w-full min-h-[42px] rounded-xl border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#0E2854] px-3 text-sm text-slate-900 dark:text-[#EFF6FF] dark:placeholder:text-sky-400/60"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="log-jenis" className="block text-xs font-semibold text-slate-700 dark:text-sky-100 mb-1">
                    Jenis
                  </label>
                  <select
                    id="log-jenis"
                    value={logJenis}
                    onChange={(e) => setLogJenis(e.target.value as LogisticsItem['jenis'])}
                    className="w-full min-h-[42px] rounded-xl border border-sky-200 dark:border-[#224E94] px-2.5 text-sm bg-white dark:bg-[#0E2854] text-slate-900 dark:text-[#EFF6FF]"
                  >
                    <option value="Baliho">Baliho</option>
                    <option value="Spanduk">Spanduk</option>
                    <option value="Kalender">Kalender</option>
                    <option value="Kaos Tim">Kaos Tim</option>
                    <option value="Stiker Visi-Misi">Stiker Visi-Misi</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="log-satuan" className="block text-xs font-semibold text-slate-700 dark:text-sky-100 mb-1">
                    Satuan
                  </label>
                  <input
                    id="log-satuan"
                    type="text"
                    required
                    value={logSatuan}
                    onChange={(e) => setLogSatuan(e.target.value)}
                    placeholder="lembar / pcs"
                    className="w-full min-h-[42px] rounded-xl border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#0E2854] px-3 text-sm text-slate-900 dark:text-[#EFF6FF] dark:placeholder:text-sky-400/60"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="log-stok" className="block text-xs font-semibold text-slate-700 dark:text-sky-100 mb-1">
                  Jumlah Pengadaan Awal
                </label>
                <input
                  id="log-stok"
                  type="number"
                  min={1}
                  required
                  value={logStok}
                  onChange={(e) => setLogStok(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#0E2854] px-3 text-sm font-mono text-slate-900 dark:text-[#EFF6FF]"
                />
              </div>
              <div className="pt-1 flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddLogOpen(false)}
                  className="flex-1 min-h-[42px] rounded-xl border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#0E2854] text-sm font-semibold text-slate-700 dark:text-sky-100 hover:bg-sky-50 dark:hover:bg-[#13356E]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[42px] rounded-xl bg-emerald-600 dark:bg-blue-600 text-white text-sm font-semibold hover:bg-emerald-700 dark:hover:bg-blue-500 transition-colors"
                >
                  Simpan Stok
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
