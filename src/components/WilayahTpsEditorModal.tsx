import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Edit3,
  Layers,
  MapPin,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { DusunName, TpsConfig } from '../types/campaign';

interface WilayahTpsEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  tpsConfigs: TpsConfig[];
  dusunList: DusunName[];
  onSaveTpsConfig: (
    originalId: string | null,
    payload: {
      nomor: string;
      lokasi: string;
      dpt: number;
      targetSuara: number;
      dusuns: DusunName[];
    }
  ) => string | null;
  onDeleteTpsConfig: (tpsId: string) => void;
  onRenameDusun: (oldName: DusunName, newName: DusunName) => string | null;
  onAssignDusunToTps: (dusun: DusunName, targetTpsNomor: string) => void;
  onAddDusun: (namaDusun: DusunName, targetTpsNomor: string) => string | null;
}

export const WilayahTpsEditorModal: React.FC<WilayahTpsEditorModalProps> = ({
  isOpen,
  onClose,
  tpsConfigs,
  dusunList,
  onSaveTpsConfig,
  onDeleteTpsConfig,
  onRenameDusun,
  onAssignDusunToTps,
  onAddDusun,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'tps' | 'dusun'>('tps');

  // Edit / Create TPS state
  const [editingTpsId, setEditingTpsId] = useState<string | 'NEW' | null>(null);
  const [tpsNomor, setTpsNomor] = useState('');
  const [tpsLokasi, setTpsLokasi] = useState('');
  const [tpsDpt, setTpsDpt] = useState('0');
  const [tpsDusuns, setTpsDusuns] = useState<DusunName[]>([]);
  const [tpsError, setTpsError] = useState<string | null>(null);

  // Dusun rename & add state
  const [renamingDusun, setRenamingDusun] = useState<DusunName | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [newDusunName, setNewDusunName] = useState('');
  const [newDusunTps, setNewDusunTps] = useState<string>(tpsConfigs[0]?.nomor || 'TPS 01');
  const [dusunError, setDusunError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  if (!isOpen) return null;

  const startEditTps = (cfg: TpsConfig) => {
    setEditingTpsId(cfg.id);
    setTpsNomor(cfg.nomor);
    setTpsLokasi(cfg.lokasi);
    setTpsDpt(String(cfg.dpt));
    setTpsDusuns([...cfg.dusuns]);
    setTpsError(null);
  };

  const startNewTps = () => {
    setEditingTpsId('NEW');
    setTpsNomor(`TPS ${String(tpsConfigs.length + 1).padStart(2, '0')}`);
    setTpsLokasi('Balai Dusun / Halaman Warga');
    setTpsDpt('0');
    setTpsDusuns([]);
    setTpsError(null);
  };

  const toggleDusunInTps = (dusun: DusunName) => {
    setTpsDusuns((prev) =>
      prev.includes(dusun) ? prev.filter((d) => d !== dusun) : [...prev, dusun]
    );
  };

  const handleSubmitTps = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedNomor = tpsNomor.trim();
    if (!trimmedNomor) {
      setTpsError('No. TPS wajib diisi.');
      return;
    }
    const existingTarget =
      editingTpsId && editingTpsId !== 'NEW'
        ? tpsConfigs.find((t) => t.id === editingTpsId)?.targetSuara ?? 0
        : 0;
    const err = onSaveTpsConfig(editingTpsId === 'NEW' ? null : editingTpsId, {
      nomor: trimmedNomor,
      lokasi: tpsLokasi.trim() || `Lokasi ${trimmedNomor}`,
      dpt: Math.max(0, Number(tpsDpt) || 0),
      targetSuara: existingTarget,
      dusuns: tpsDusuns,
    });
    if (err) {
      setTpsError(err);
      return;
    }
    setEditingTpsId(null);
    setFeedback(
      `Pengaturan ${trimmedNomor} (${tpsDusuns.length} dusun bergabung) disimpan & disinkronkan.`
    );
    window.setTimeout(() => setFeedback(null), 3500);
  };

  const handleConfirmRenameDusun = (oldName: DusunName) => {
    const trimmed = renameValue.trim();
    if (!trimmed || trimmed === oldName) {
      setRenamingDusun(null);
      setDusunError(null);
      return;
    }
    const err = onRenameDusun(oldName, trimmed);
    if (err) {
      setDusunError(err);
      return;
    }
    setRenamingDusun(null);
    setDusunError(null);
    setFeedback(`Nama dusun "${oldName}" diperbarui menjadi "${trimmed}".`);
    window.setTimeout(() => setFeedback(null), 3500);
  };

  const handleAddNewDusun = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newDusunName.trim();
    if (!trimmed) return;
    const err = onAddDusun(trimmed, newDusunTps || tpsConfigs[0]?.nomor || 'TPS 01');
    if (err) {
      setDusunError(err);
      return;
    }
    setNewDusunName('');
    setDusunError(null);
    setFeedback(`Dusun "${trimmed}" ditambahkan ke ${newDusunTps}.`);
    window.setTimeout(() => setFeedback(null), 3500);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 dark:bg-black/75 backdrop-blur-xs sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Pengaturan No. TPS dan Nama Dusun"
    >
      <div className="w-full sm:max-w-4xl max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-2xl overflow-hidden">
        {/* Sticky Modal Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-[#093461] via-[#0B4A82] to-[#08695B] dark:from-[#05142E] dark:via-[#09224D] dark:to-[#0E3573] text-white flex items-center justify-between gap-3 shrink-0 border-b border-transparent dark:border-[#1B3E78]">
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold flex items-center gap-2">
              <Layers className="w-5 h-5 text-emerald-300 dark:text-sky-300" />
              <span>Pengaturan No. TPS &amp; Penggabungan Dusun</span>
            </h2>
            <p className="text-xs text-sky-100 dark:text-sky-200/85 mt-0.5">
              Ubah nomor TPS, edit nama dusun, atau gabungkan beberapa dusun menjadi satu TPS — seluruh data pemilih, DPT, dan grafik otomatis menyesuaikan.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pengaturan TPS dan Dusun"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-white/15 text-white shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sub-tab Switcher */}
        <div className="px-5 py-3 bg-[#F5F9FC] dark:bg-[#0E2854] border-b border-sky-100 dark:border-[#1B3E78] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="inline-flex p-1 rounded-xl bg-sky-100/70 dark:bg-[#091C3D] border border-transparent dark:border-[#1B3E78] gap-1">
            <button
              type="button"
              onClick={() => {
                setActiveSubTab('tps');
                setEditingTpsId(null);
              }}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors ${
                activeSubTab === 'tps'
                  ? 'bg-[#0B3D70] dark:bg-blue-600 text-white'
                  : 'text-slate-700 dark:text-sky-200/85 hover:text-[#0B3D70] dark:hover:text-white'
              }`}
            >
              Edit No. TPS &amp; Gabung Dusun ({tpsConfigs.length} TPS)
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('dusun')}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors ${
                activeSubTab === 'dusun'
                  ? 'bg-[#0B3D70] dark:bg-blue-600 text-white'
                  : 'text-slate-700 dark:text-sky-200/85 hover:text-[#0B3D70] dark:hover:text-white'
              }`}
            >
              Edit Nama Dusun ({dusunList.length} Dusun)
            </button>
          </div>

          {activeSubTab === 'tps' && !editingTpsId && (
            <button
              type="button"
              onClick={startNewTps}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 dark:bg-blue-600 text-white text-xs font-semibold hover:bg-emerald-700 dark:hover:bg-blue-500"
            >
              <Plus className="w-4 h-4" />
              Tambah TPS Baru
            </button>
          )}
        </div>

        {/* Scrollable Content */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {feedback && (
            <div className="rounded-xl bg-emerald-50 dark:bg-blue-950/75 border border-emerald-200 dark:border-blue-700/60 px-3.5 py-2.5 text-xs font-medium text-emerald-900 dark:text-sky-200 flex items-center gap-2">
              <Check className="w-4 h-4 text-emerald-700 dark:text-sky-300 shrink-0" />
              <span>{feedback}</span>
            </div>
          )}

          {activeSubTab === 'tps' ? (
            editingTpsId ? (
              <form
                onSubmit={handleSubmitTps}
                className="rounded-2xl border border-sky-100 dark:border-[#224E94] bg-[#F5F9FC] dark:bg-[#0E2854] p-4 sm:p-5 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-base font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
                    {editingTpsId === 'NEW' ? 'Tambah TPS Baru' : `Edit ${tpsNomor} & Dusun Tergabung`}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setEditingTpsId(null)}
                    className="text-xs font-semibold text-slate-600 dark:text-sky-300 hover:text-slate-900 dark:hover:text-white"
                  >
                    ← Kembali ke Daftar TPS
                  </button>
                </div>

                {tpsError && (
                  <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 dark:bg-rose-950/70 border border-red-200 dark:border-rose-700/60 text-xs text-red-800 dark:text-rose-200">
                    <AlertTriangle className="w-4 h-4 text-red-600 dark:text-rose-400 shrink-0 mt-0.5" />
                    <span>{tpsError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label htmlFor="ed-tps-no" className="block text-xs font-semibold text-slate-700 dark:text-sky-200 mb-1">
                      No. TPS
                    </label>
                    <input
                      id="ed-tps-no"
                      type="text"
                      required
                      value={tpsNomor}
                      onChange={(e) => {
                        setTpsNomor(e.target.value);
                        setTpsError(null);
                      }}
                      placeholder="Contoh: TPS 01"
                      className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-[#285DAD] bg-white dark:bg-[#091C3D] px-3 text-sm font-mono font-semibold text-[#0B3D70] dark:text-[#EFF6FF]"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label htmlFor="ed-tps-lok" className="block text-xs font-semibold text-slate-700 dark:text-sky-200 mb-1">
                      Lokasi Pemungutan Suara
                    </label>
                    <input
                      id="ed-tps-lok"
                      type="text"
                      required
                      value={tpsLokasi}
                      onChange={(e) => setTpsLokasi(e.target.value)}
                      placeholder="Contoh: SDN 1 Wakan"
                      className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-[#285DAD] bg-white dark:bg-[#091C3D] px-3 text-sm dark:text-[#EFF6FF]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="ed-tps-dpt" className="block text-xs font-semibold text-slate-700 dark:text-sky-200 mb-1">
                    Kuota DPT TPS (Opsional)
                  </label>
                  <input
                    id="ed-tps-dpt"
                    type="number"
                    min={0}
                    value={tpsDpt}
                    onChange={(e) => setTpsDpt(e.target.value)}
                    className="w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-[#285DAD] bg-white dark:bg-[#091C3D] px-3 text-sm font-mono dark:text-[#EFF6FF]"
                  />
                  <p className="text-[11px] text-slate-500 dark:text-sky-300/75 mt-1">
                    Target suara kemenangan diatur secara keseluruhan berdasarkan total DPT pada menu <strong>Target Suara</strong>.
                  </p>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-slate-700 dark:text-sky-200">
                      Pilih / Gabungkan Dusun ke {tpsNomor || 'TPS ini'} ({tpsDusuns.length} dusun dipilih)
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-sky-300/80">
                      Dusun yang dipindah otomatis dilepas dari TPS sebelumnya
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-60 overflow-y-auto p-2 rounded-xl bg-white dark:bg-[#091C3D] border border-slate-200 dark:border-[#224E94]">
                    {dusunList.map((d) => {
                      const checked = tpsDusuns.includes(d);
                      const ownerTps = tpsConfigs.find((t) => t.dusuns.includes(d));
                      return (
                        <button
                          key={d}
                          type="button"
                          onClick={() => toggleDusunInTps(d)}
                          className={`min-h-[40px] px-2.5 py-1.5 rounded-lg border text-left text-xs transition-colors flex items-center justify-between gap-1.5 ${
                            checked
                              ? 'bg-[#0B3D70] dark:bg-blue-600 text-white border-[#0B3D70] dark:border-sky-500 font-semibold'
                              : 'bg-slate-50 dark:bg-[#0E2854] text-slate-700 dark:text-sky-100 border-slate-200 dark:border-[#224E94] hover:border-sky-300 dark:hover:border-sky-500'
                          }`}
                        >
                          <span className="truncate">{d}</span>
                          <span
                            className={`text-[10px] font-mono shrink-0 ${
                              checked ? 'text-emerald-200' : 'text-slate-400 dark:text-sky-300/75'
                            }`}
                          >
                            {checked ? '✓' : ownerTps ? ownerTps.nomor : '-'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setEditingTpsId(null)}
                    className="flex-1 min-h-[42px] rounded-xl border border-slate-300 dark:border-[#285DAD] bg-white dark:bg-[#091C3D] text-sm font-semibold text-slate-700 dark:text-sky-100 hover:bg-slate-50 dark:hover:bg-[#13356E]"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="flex-1 min-h-[42px] rounded-xl bg-emerald-600 dark:bg-blue-600 text-white text-sm font-semibold hover:bg-emerald-700 dark:hover:bg-blue-500"
                  >
                    Simpan Pengaturan TPS
                  </button>
                </div>
              </form>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {tpsConfigs.map((cfg) => (
                  <article
                    key={cfg.id}
                    className="rounded-2xl border border-sky-100 dark:border-[#1B3E78] bg-white dark:bg-[#0E2854] p-4 flex flex-col justify-between gap-3 shadow-xs"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#0B3D70] dark:bg-blue-600 text-white font-mono text-xs font-bold">
                            {cfg.nomor}
                          </span>
                          <p className="text-xs text-slate-600 dark:text-sky-200/85 mt-1.5 flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-[#0B4A82] dark:text-sky-300 shrink-0" />
                            <span>{cfg.lokasi}</span>
                          </p>
                        </div>
                        <span className="text-[11px] font-mono text-slate-500 dark:text-sky-300/80 shrink-0">
                          DPT {cfg.dpt}
                        </span>
                      </div>

                      <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-[#1B3E78]">
                        <p className="text-[11px] font-semibold text-slate-500 dark:text-sky-300/80 mb-1.5">
                          Dusun Tergabung ({cfg.dusuns.length}):
                        </p>
                        {cfg.dusuns.length === 0 ? (
                          <p className="text-xs text-sky-700 dark:text-sky-300 italic">
                            Belum ada dusun (siap dihapus atau diisi dusun).
                          </p>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {cfg.dusuns.map((d) => (
                              <span
                                key={d}
                                className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-blue-950/70 border border-emerald-200 dark:border-blue-700/60 text-emerald-900 dark:text-sky-200 text-[11px] font-medium"
                              >
                                {d}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-1">
                      {tpsConfigs.length > 1 && cfg.dusuns.length === 0 && (
                        <button
                          type="button"
                          onClick={() => onDeleteTpsConfig(cfg.id)}
                          className="min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-red-200 dark:border-rose-700/60 bg-red-50 dark:bg-rose-950/70 text-xs font-semibold text-red-700 dark:text-rose-200 hover:bg-red-100 dark:hover:bg-rose-900/70"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Hapus TPS Kosong
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => startEditTps(cfg)}
                        className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border border-sky-200 dark:border-[#285DAD] bg-sky-50/50 dark:bg-[#13356E] text-xs font-semibold text-[#0B3D70] dark:text-sky-100 hover:bg-sky-100/70 dark:hover:bg-[#184185]"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Edit No. TPS &amp; Gabung Dusun
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )
          ) : (
            /* Tab Edit Nama Dusun & Pindah TPS */
            <div className="space-y-4">
              {dusunError && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 dark:bg-rose-950/70 border border-red-200 dark:border-rose-700/60 text-xs text-red-800 dark:text-rose-200">
                  <AlertTriangle className="w-4 h-4 text-red-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  <span>{dusunError}</span>
                </div>
              )}

              <form
                onSubmit={handleAddNewDusun}
                className="rounded-2xl bg-slate-50 dark:bg-[#0E2854] border border-slate-200 dark:border-[#224E94] p-3.5 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
              >
                <div className="sm:col-span-5">
                  <label htmlFor="new-dusun-name" className="block text-[11px] font-semibold text-slate-600 dark:text-sky-200 mb-1">
                    Tambah Nama Dusun Baru
                  </label>
                  <input
                    id="new-dusun-name"
                    type="text"
                    value={newDusunName}
                    onChange={(e) => {
                      setNewDusunName(e.target.value);
                      setDusunError(null);
                    }}
                    placeholder="Nama dusun baru..."
                    className="w-full min-h-[40px] rounded-xl border border-slate-300 dark:border-[#285DAD] bg-white dark:bg-[#091C3D] dark:text-[#EFF6FF] dark:placeholder:text-sky-400/60 px-3 text-xs sm:text-sm"
                  />
                </div>
                <div className="sm:col-span-4">
                  <label htmlFor="new-dusun-tps" className="block text-[11px] font-semibold text-slate-600 dark:text-sky-200 mb-1">
                    Gabungkan ke TPS
                  </label>
                  <select
                    id="new-dusun-tps"
                    value={newDusunTps}
                    onChange={(e) => setNewDusunTps(e.target.value)}
                    className="w-full min-h-[40px] rounded-xl border border-slate-300 dark:border-[#285DAD] bg-white dark:bg-[#091C3D] dark:text-[#EFF6FF] px-2.5 text-xs sm:text-sm"
                  >
                    {tpsConfigs.map((t) => (
                      <option key={t.id} value={t.nomor}>
                        {t.nomor}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <button
                    type="submit"
                    className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0B3D70] dark:bg-blue-600 text-white text-xs font-semibold hover:bg-[#12508C] dark:hover:bg-blue-500"
                  >
                    <Plus className="w-4 h-4" />
                    Tambah Dusun
                  </button>
                </div>
              </form>

              <div className="rounded-2xl border border-sky-100 dark:border-[#1B3E78] overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F5F9FC] dark:bg-[#0E2854] border-b border-sky-100 dark:border-[#1B3E78] text-xs font-semibold text-slate-600 dark:text-sky-200">
                      <th className="py-3 px-4">No</th>
                      <th className="py-3 px-4">Nama Dusun</th>
                      <th className="py-3 px-4">Tergabung di TPS</th>
                      <th className="py-3 px-4 text-right">Ubah Nama</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#1B3E78]/70 text-sm">
                    {dusunList.map((d, idx) => {
                      const assignedCfg = tpsConfigs.find((t) => t.dusuns.includes(d));
                      const isEditing = renamingDusun === d;
                      return (
                        <tr key={d} className="hover:bg-sky-50/40 dark:hover:bg-[#13356E]/60">
                          <td className="py-2.5 px-4 font-mono text-xs text-slate-500 dark:text-sky-300/80">
                            {idx + 1}
                          </td>
                          <td className="py-2.5 px-4">
                            {isEditing ? (
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="text"
                                  value={renameValue}
                                  onChange={(e) => setRenameValue(e.target.value)}
                                  className="min-h-[36px] rounded-lg border border-[#0B4A82] dark:border-sky-500 dark:bg-[#0E2854] px-2.5 text-xs sm:text-sm font-medium text-slate-900 dark:text-[#EFF6FF]"
                                  autoFocus
                                />
                                <button
                                  type="button"
                                  onClick={() => handleConfirmRenameDusun(d)}
                                  className="min-h-[36px] px-2.5 rounded-lg bg-emerald-600 dark:bg-blue-600 text-white text-xs font-semibold"
                                >
                                  Simpan
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRenamingDusun(null);
                                    setDusunError(null);
                                  }}
                                  className="min-h-[36px] px-2 rounded-lg border border-slate-300 dark:border-[#285DAD] text-xs text-slate-600 dark:text-sky-200"
                                >
                                  Batal
                                </button>
                              </div>
                            ) : (
                              <span className="font-semibold text-slate-900 dark:text-[#EFF6FF]">{d}</span>
                            )}
                          </td>
                          <td className="py-2.5 px-4">
                            <select
                              aria-label={`Pilih TPS untuk Dusun ${d}`}
                              value={assignedCfg?.nomor || ''}
                              onChange={(e) => onAssignDusunToTps(d, e.target.value)}
                              className="min-h-[36px] rounded-lg border border-sky-200 dark:border-[#285DAD] bg-white dark:bg-[#0E2854] px-2 text-xs font-semibold text-[#0B3D70] dark:text-[#EFF6FF]"
                            >
                              {!assignedCfg && <option value="">-- Belum Ada TPS --</option>}
                              {tpsConfigs.map((t) => (
                                <option key={t.id} value={t.nomor}>
                                  {t.nomor} ({t.dusuns.length} dusun)
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            {!isEditing && (
                              <button
                                type="button"
                                onClick={() => {
                                  setRenamingDusun(d);
                                  setRenameValue(d);
                                  setDusunError(null);
                                }}
                                className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-[#285DAD] bg-white dark:bg-[#0E2854] text-xs font-semibold text-slate-700 dark:text-sky-100 hover:bg-slate-50 dark:hover:bg-[#13356E]"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                Edit Nama
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
