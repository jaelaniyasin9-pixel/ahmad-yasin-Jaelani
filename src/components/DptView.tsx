import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookUser,
  Check,
  CheckCircle2,
  ChevronDown,
  Download,
  Edit3,
  FileSpreadsheet,
  FileText,
  FileType,
  Layers,
  Lock,
  Plus,
  Search,
  Upload,
  UserPlus,
  Vote,
  X,
} from 'lucide-react';
import {
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import mammoth from 'mammoth';
import * as XLSX from 'xlsx';
import { DUSUN_LIST, TPS_CONFIGS } from '../data/mockWakanData';
import {
  DptEntry,
  DusunName,
  EVoteBallot,
  SupportStatus,
  TeamAccount,
  TpsConfig,
  UserRole,
  Voter,
  VoterLock,
} from '../types/campaign';
import { formatNumberID } from '../utils/notifications';
import { isFullAccessRole } from '../utils/permissions';
import {
  AGE_RANGE_PRESETS,
  AgeRangePreset,
  isAgeFilterActive,
  matchesAgeRange,
} from '../utils/ageFilter';

interface DptViewProps {
  currentRole: UserRole;
  loggedAccount: TeamAccount;
  dptList: DptEntry[];
  voters: Voter[];
  voterLocks?: VoterLock[];
  eVoteBallots?: EVoteBallot[];
  tpsConfigs?: TpsConfig[];
  dusunList?: DusunName[];
  onAddDptEntry: (entry: Omit<DptEntry, 'id'>) => void;
  onUpdateDptEntry: (id: string, updates: Omit<DptEntry, 'id'>) => void;
  onImportDptEntries: (entries: Omit<DptEntry, 'id'>[]) => void;
  onSelectDptToVoter: (entry: DptEntry) => void;
  onOpenWilayahEditor?: () => void;
}

const SUPPORT_BADGE: Record<SupportStatus, { label: string; cls: string }> = {
  pasti: {
    label: 'Pasti Mendukung',
    cls: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-blue-950/75 dark:text-sky-200 dark:border-blue-700/60',
  },
  ragu: {
    label: 'Ragu-ragu',
    cls: 'bg-sky-50 text-sky-900 border-sky-200 dark:bg-[#102E60] dark:text-sky-200 dark:border-blue-700/60',
  },
  belum_menentukan: {
    label: 'Belum Menentukan Pilihan',
    cls: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-[#1B2336]/90 dark:text-amber-200 dark:border-amber-600/50',
  },
  kompetitor: {
    label: 'Kandidat Lain',
    cls: 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/65 dark:text-rose-200 dark:border-rose-700/60',
  },
  belum: {
    label: 'Belum Terdata',
    cls: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-[#0E2854] dark:text-sky-200 dark:border-[#224E94]',
  },
};

function formatCompetitorSuffix(voter?: Voter): string {
  if (!voter || voter.status !== 'kompetitor') return '';
  const no = voter.kandidatLainNomor?.trim();
  const nm = voter.kandidatLainNama?.trim();
  if (no && nm) return `No. ${no} · ${nm}`;
  if (no) return `Calon No. ${no}`;
  if (nm) return nm;
  return '';
}

function normalizeText(val: string): string {
  return val.toLowerCase().replace(/\s+/g, ' ').trim();
}

export function matchDptWithVoter(dpt: DptEntry, voters: Voter[]): Voter | undefined {
  const normDptName = normalizeText(dpt.nama);
  return voters.find(
    (v) =>
      (v.dptId && v.dptId === dpt.id) ||
      (normalizeText(v.nama) === normDptName && v.dusun === dpt.dusun && v.tps === dpt.tps)
  );
}

export function matchDptWithVoterLock(
  dpt: DptEntry,
  voterLocks: VoterLock[]
): VoterLock | undefined {
  const normDptName = normalizeText(dpt.nama);
  return voterLocks.find(
    (l) =>
      (l.dptId && l.dptId === dpt.id) ||
      (normalizeText(l.nama) === normDptName && l.dusun === dpt.dusun && l.tps === dpt.tps)
  );
}

export function matchDptWithEVote(dpt: DptEntry, ballots: EVoteBallot[]): boolean {
  const normDptName = normalizeText(dpt.nama);
  return ballots.some((b) => {
    if (b.dptId && b.dptId === dpt.id) return true;
    if (b.dusun !== dpt.dusun) return false;
    if (normalizeText(b.voterName) !== normDptName) return false;
    if (
      b.nikSuffix &&
      dpt.nikSuffix &&
      dpt.nikSuffix !== '0000' &&
      b.nikSuffix !== dpt.nikSuffix
    ) {
      return false;
    }
    return true;
  });
}

export const DptView: React.FC<DptViewProps> = ({
  currentRole,
  loggedAccount,
  dptList,
  voters,
  voterLocks = [],
  eVoteBallots = [],
  tpsConfigs = TPS_CONFIGS,
  dusunList = DUSUN_LIST,
  onAddDptEntry,
  onUpdateDptEntry,
  onImportDptEntries,
  onSelectDptToVoter,
  onOpenWilayahEditor,
}) => {
  const isAdmin = loggedAccount.assignedTps === 'SEMUA' && isFullAccessRole(currentRole);
  const isTpsLocked = loggedAccount.assignedTps !== 'SEMUA';
  const lockedTpsConfig = isTpsLocked
    ? tpsConfigs.find((t) => t.nomor === loggedAccount.assignedTps)
    : undefined;

  const allowedDusuns = lockedTpsConfig && lockedTpsConfig.dusuns.length > 0 ? lockedTpsConfig.dusuns : dusunList;
  const allowedTpsList = lockedTpsConfig ? [lockedTpsConfig] : tpsConfigs;

  const [search, setSearch] = useState('');
  const [filterDusun, setFilterDusun] = useState<string>('Semua');
  const [filterRt, setFilterRt] = useState<string>('Semua');
  const [filterTps, setFilterTps] = useState<string>(
    isTpsLocked ? loggedAccount.assignedTps : 'Semua'
  );
  const [filterStatus, setFilterStatus] = useState<
    'Semua' | 'belum' | 'sudah' | 'evoted' | 'belum_evote'
  >('Semua');
  const [filterSupportStatus, setFilterSupportStatus] = useState<
    'Semua' | 'belum_didata' | 'pasti' | 'ragu' | 'belum_menentukan' | 'kompetitor'
  >('Semua');
  const [filterAgeRange, setFilterAgeRange] = useState<AgeRangePreset>('Semua');
  const [ageMin, setAgeMin] = useState('');
  const [ageMax, setAgeMax] = useState('');
  const [exportDone, setExportDone] = useState(false);
  const [importFeedback, setImportFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [isImportMenuOpen, setIsImportMenuOpen] = useState(false);
  const importMenuRef = useRef<HTMLDivElement | null>(null);
  const csvInputRef = useRef<HTMLInputElement | null>(null);
  const excelInputRef = useRef<HTMLInputElement | null>(null);
  const wordInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isImportMenuOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (importMenuRef.current && !importMenuRef.current.contains(event.target as Node)) {
        setIsImportMenuOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsImportMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [isImportMenuOpen]);

  // Modal Tambah / Edit DPT
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingDptId, setEditingDptId] = useState<string | null>(null);
  const [noUrutDpt, setNoUrutDpt] = useState('');
  const [nikSuffix, setNikSuffix] = useState('');
  const [nama, setNama] = useState('');
  const [jenisKelamin, setJenisKelamin] = useState<'L' | 'P'>('L');
  const [usia, setUsia] = useState('35');
  const [dusun, setDusun] = useState<DusunName>(allowedDusuns[0] || dusunList[0]);
  const [rt, setRt] = useState('01');
  const [tps, setTps] = useState(allowedTpsList[0]?.nomor || 'TPS 01');
  const [formError, setFormError] = useState<string | null>(null);

  const canManageDpt = isFullAccessRole(currentRole) || currentRole === 'kordus' || !isTpsLocked;

  const scopedDpt = useMemo(() => {
    if (!isTpsLocked) return dptList;
    return dptList.filter((d) => d.tps === loggedAccount.assignedTps);
  }, [dptList, isTpsLocked, loggedAccount.assignedTps]);

  const enrichedDpt = useMemo(() => {
    return scopedDpt.map((entry) => {
      const matchedVoter = matchDptWithVoter(entry, voters);
      const matchedLock = matchedVoter
        ? undefined
        : matchDptWithVoterLock(entry, voterLocks);
      const isEntered = Boolean(matchedVoter || matchedLock);
      const enteredStatus = matchedVoter?.status ?? matchedLock?.status;
      const enteredPerekrut =
        matchedVoter?.perekrut || matchedLock?.perekrut || 'Petugas Tim';
      return {
        entry,
        matchedVoter,
        matchedLock,
        isEntered,
        enteredStatus,
        enteredPerekrut,
        hasEVoted: matchDptWithEVote(entry, eVoteBallots),
      };
    });
  }, [scopedDpt, voters, voterLocks, eVoteBallots]);

  const officialDptTotal = useMemo(() => {
    return allowedTpsList.reduce((acc, cfg) => acc + cfg.dpt, 0);
  }, [allowedTpsList]);

  const stats = useMemo(() => {
    const total = enrichedDpt.length;
    const sudah = enrichedDpt.filter((item) => item.isEntered).length;
    const belum = total - sudah;
    const eVoted = enrichedDpt.filter((item) => item.hasEVoted).length;
    const belumEVote = total - eVoted;
    const pasti = enrichedDpt.filter((item) => item.enteredStatus === 'pasti').length;
    const ragu = enrichedDpt.filter((item) => item.enteredStatus === 'ragu').length;
    const belumMenentukan = enrichedDpt.filter(
      (item) =>
        item.enteredStatus === 'belum_menentukan' || item.enteredStatus === 'belum'
    ).length;
    const kompetitor = enrichedDpt.filter(
      (item) => item.enteredStatus === 'kompetitor'
    ).length;
    return {
      total,
      sudah,
      belum,
      eVoted,
      belumEVote,
      pasti,
      ragu,
      belumMenentukan,
      kompetitor,
    };
  }, [enrichedDpt]);

  const filteredDpt = useMemo(() => {
    const q = normalizeText(search);
    return enrichedDpt.filter(({ entry, isEntered, enteredStatus, enteredPerekrut, hasEVoted }) => {
      if (filterDusun !== 'Semua' && entry.dusun !== filterDusun) return false;
      if (filterRt !== 'Semua' && entry.rt !== filterRt) return false;
      if (filterTps !== 'Semua' && entry.tps !== filterTps) return false;
      if (filterStatus === 'sudah' && !isEntered) return false;
      if (filterStatus === 'belum' && isEntered) return false;
      if (filterStatus === 'evoted' && !hasEVoted) return false;
      if (filterStatus === 'belum_evote' && hasEVoted) return false;
      if (filterSupportStatus !== 'Semua') {
        if (filterSupportStatus === 'belum_didata') {
          if (isEntered) return false;
        } else if (filterSupportStatus === 'belum_menentukan') {
          if (enteredStatus !== 'belum_menentukan' && enteredStatus !== 'belum') return false;
        } else if (enteredStatus !== filterSupportStatus) {
          return false;
        }
      }
      if (!matchesAgeRange(entry.usia, filterAgeRange, ageMin, ageMax)) return false;
      if (q) {
        const hay = `${entry.nama} ${entry.noUrutDpt} ${entry.dusun} ${entry.tps} ${entry.nikSuffix} ${entry.usia} ${enteredPerekrut || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    enrichedDpt,
    filterDusun,
    filterRt,
    filterTps,
    filterStatus,
    filterSupportStatus,
    filterAgeRange,
    ageMin,
    ageMax,
    search,
  ]);

  const openAddModal = () => {
    setEditingDptId(null);
    const nextNum = String(dptList.length + 1).padStart(4, '0');
    setNoUrutDpt(nextNum);
    setNikSuffix('');
    setNama('');
    setJenisKelamin('L');
    setUsia('35');
    const defaultDusun = allowedDusuns[0] || dusunList[0];
    setDusun(defaultDusun);
    setRt('01');
    const firstTps =
      allowedTpsList.find((t) => t.dusuns.includes(defaultDusun))?.nomor ||
      allowedTpsList[0]?.nomor ||
      'TPS 01';
    setTps(firstTps);
    setFormError(null);
    setIsAddOpen(true);
  };

  const openEditModal = (entry: DptEntry) => {
    setEditingDptId(entry.id);
    setNoUrutDpt(entry.noUrutDpt);
    setNikSuffix(entry.nikSuffix);
    setNama(entry.nama);
    setJenisKelamin(entry.jenisKelamin);
    setUsia(String(entry.usia));
    setDusun(entry.dusun);
    setRt(entry.rt);
    setTps(entry.tps);
    setFormError(null);
    setIsAddOpen(true);
  };

  const handleDusunChange = (newDusun: DusunName) => {
    setDusun(newDusun);
    const matching = allowedTpsList.find((t) => t.dusuns.includes(newDusun));
    if (matching) {
      setTps(matching.nomor);
    }
  };

  const handleSubmitAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nama.trim();
    if (!trimmed) return;

    const dup = dptList.find(
      (d) =>
        d.id !== editingDptId &&
        normalizeText(d.nama) === normalizeText(trimmed) &&
        d.dusun === dusun &&
        d.rt === rt
    );
    if (dup) {
      setFormError(`Nama "${dup.nama}" sudah terdaftar di DPT ${dusun} RT ${rt} (${dup.tps}).`);
      return;
    }

    const payload: Omit<DptEntry, 'id'> = {
      noUrutDpt: noUrutDpt.trim() || String(dptList.length + 1).padStart(4, '0'),
      nikSuffix: nikSuffix.replace(/[^0-9]/g, '').slice(-4) || '0000',
      nama: trimmed,
      jenisKelamin,
      usia: Math.max(17, Math.min(110, Number(usia) || 30)),
      dusun,
      rt,
      tps,
    };

    if (editingDptId) {
      onUpdateDptEntry(editingDptId, payload);
    } else {
      onAddDptEntry(payload);
    }
    setIsAddOpen(false);
  };

  const handleExportCsv = () => {
    if (filteredDpt.length === 0) return;

    const escapeCell = (val: string | number): string => {
      const raw = String(val ?? '');
      const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
      return `"${safe.replace(/"/g, '""')}"`;
    };

    const headers = [
      'No Urut DPT',
      'Nama Pemilih',
      'L/P',
      'Usia',
      '4 Digit Akhir NIK',
      'Dusun',
      'RT',
      'TPS',
      'Status Pendataan Tim',
      'Perekrut',
      'Status E-Voting',
    ];

    const rows = filteredDpt.map(({ entry, matchedVoter, hasEVoted }) => {
      const compSuffix = formatCompetitorSuffix(matchedVoter);
      const statusText = matchedVoter
        ? compSuffix
          ? `${SUPPORT_BADGE[matchedVoter.status].label} (${compSuffix})`
          : SUPPORT_BADGE[matchedVoter.status].label
        : 'Belum Didata Tim';
      return [
        entry.noUrutDpt,
        entry.nama,
        entry.jenisKelamin,
        entry.usia,
        entry.nikSuffix,
        entry.dusun,
        `RT ${entry.rt}`,
        entry.tps,
        statusText,
        matchedVoter ? matchedVoter.perekrut : '-',
        hasEVoted ? 'Sudah E-Voting' : 'Belum E-Voting',
      ];
    });

    const csvContent =
      '\uFEFF' +
      [headers, ...rows].map((r) => r.map(escapeCell).join(',')).join('\r\n');

    const scopePart = isTpsLocked
      ? loggedAccount.assignedTps.toLowerCase().replace(/\s+/g, '-')
      : filterTps !== 'Semua'
      ? filterTps.toLowerCase().replace(/\s+/g, '-')
      : 'desa-wakan';

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `dpt-2027-${scopePart}-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setExportDone(true);
    window.setTimeout(() => setExportDone(false), 2500);
  };

  const handleDownloadExcelTemplate = () => {
    setIsImportMenuOpen(false);
    const defaultDusun = allowedDusuns[0] || 'Wakan Timur';
    const defaultTps =
      tpsConfigs.find((t) => t.dusuns.includes(defaultDusun))?.nomor ||
      allowedTpsList[0]?.nomor ||
      'TPS 01';

    const templateData = [
      ['No Urut DPT', 'Nama Pemilih', 'L/P', 'Usia', '4 Digit Akhir NIK', 'Dusun', 'RT', 'TPS'],
      ['0001', 'Lalu Ahmad Fauzi', 'L', 34, '1234', defaultDusun, '01', defaultTps],
      ['0002', 'Baiq Siti Rahmawati', 'P', 29, '5678', defaultDusun, '02', defaultTps],
    ];

    const worksheet = XLSX.utils.aoa_to_sheet(templateData);
    worksheet['!cols'] = [
      { wch: 14 },
      { wch: 26 },
      { wch: 8 },
      { wch: 8 },
      { wch: 18 },
      { wch: 20 },
      { wch: 8 },
      { wch: 12 },
    ];
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Template_DPT');
    XLSX.writeFile(workbook, `template-impor-dpt-wakan-2027.xlsx`);
  };

  const handleDownloadWordTemplate = async () => {
    setIsImportMenuOpen(false);
    const defaultDusun = allowedDusuns[0] || 'Wakan Timur';
    const defaultTps =
      tpsConfigs.find((t) => t.dusuns.includes(defaultDusun))?.nomor ||
      allowedTpsList[0]?.nomor ||
      'TPS 01';

    const headers = [
      'No Urut DPT',
      'Nama Pemilih',
      'L/P',
      'Usia',
      '4 Digit Akhir NIK',
      'Dusun',
      'RT',
      'TPS',
    ];
    const sampleRows = [
      ['0001', 'Lalu Ahmad Fauzi', 'L', '34', '1234', defaultDusun, '01', defaultTps],
      ['0002', 'Baiq Siti Rahmawati', 'P', '29', '5678', defaultDusun, '02', defaultTps],
    ];

    const doc = new Document({
      sections: [
        {
          children: [
            new Paragraph({
              text: 'TEMPLATE IMPOR DPT DESA WAKAN 2027',
              heading: HeadingLevel.HEADING_2,
              spacing: { after: 120 },
            }),
            new Paragraph({
              children: [
                new TextRun({
                  text: 'Isi data pemilih pada tabel di bawah ini (jangan ubah judul kolom), lalu simpan sebagai file Word (.docx) dan impor melalui menu Data DPT.',
                  size: 20,
                }),
              ],
              spacing: { after: 200 },
            }),
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              rows: [
                new TableRow({
                  tableHeader: true,
                  children: headers.map(
                    (h) =>
                      new TableCell({
                        children: [
                          new Paragraph({
                            children: [new TextRun({ text: h, bold: true, size: 18 })],
                          }),
                        ],
                      })
                  ),
                }),
                ...sampleRows.map(
                  (row) =>
                    new TableRow({
                      children: row.map(
                        (cell) =>
                          new TableCell({
                            children: [
                              new Paragraph({
                                children: [new TextRun({ text: cell, size: 18 })],
                              }),
                            ],
                          })
                      ),
                    })
                ),
              ],
            }),
          ],
        },
      ],
    });

    const blob = await Packer.toBlob(doc);
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'template-impor-dpt-wakan-2027.docx');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const parseCsvLine = (line: string, delimiter: string): string[] => {
    const cells: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === delimiter && !inQuotes) {
        cells.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    cells.push(current.trim());
    return cells;
  };

  const extractRowsFromWordDocx = async (buffer: ArrayBuffer): Promise<string[][]> => {
    const { value: html } = await mammoth.convertToHtml({ arrayBuffer: buffer });
    const parsedDoc = new DOMParser().parseFromString(html, 'text/html');
    const cleanCellText = (text: string | null | undefined) =>
      (text || '').replace(/\s+/g, ' ').trim();

    const tables = Array.from(parsedDoc.querySelectorAll('table'));
    const wideTables = tables.filter((table) => {
      const trs = Array.from(table.querySelectorAll('tr'));
      return trs.some((tr) => tr.querySelectorAll('th, td').length >= 3);
    });
    const candidateTables = wideTables.length > 0 ? wideTables : tables;

    const tableRows: string[][] = [];
    for (const table of candidateTables) {
      const trs = Array.from(table.querySelectorAll('tr'));
      for (const tr of trs) {
        const cells = Array.from(tr.querySelectorAll('th, td')).map((cell) =>
          cleanCellText(cell.textContent)
        );
        if (cells.some((c) => c.length > 0)) {
          tableRows.push(cells);
        }
      }
    }

    if (tableRows.length > 0) {
      return tableRows;
    }

    // Fallback jika dokumen Word berupa baris teks terpisah (tab / ; / | / ,)
    const lines = Array.from(parsedDoc.querySelectorAll('p, li'))
      .map((el) => cleanCellText(el.textContent))
      .filter(Boolean);
    if (lines.length === 0) return [];

    const sampleLine = lines.find((l) => /[\t;|,]/.test(l)) || lines[0];
    const delimiter = sampleLine.includes('\t')
      ? '\t'
      : sampleLine.includes(';')
      ? ';'
      : sampleLine.includes('|')
      ? '|'
      : ',';

    return lines
      .map((line) => parseCsvLine(line, delimiter))
      .filter((row) => row.length >= 2 && row.some((c) => c.length > 0));
  };

  const handleDptFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    preferredSource: 'csv' | 'excel' | 'word'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    setIsImportMenuOpen(false);
    if (!file) return;

    const lowerName = file.name.toLowerCase();
    if (lowerName.endsWith('.doc') && !lowerName.endsWith('.docx')) {
      setImportFeedback({
        type: 'error',
        message:
          'Format .doc lama belum didukung langsung. Silakan buka file di Microsoft Word, pilih Simpan Sebagai (Save As) format .docx, lalu impor kembali.',
      });
      return;
    }

    const isWordFile =
      lowerName.endsWith('.docx') ||
      (preferredSource === 'word' && !lowerName.endsWith('.csv') && !lowerName.endsWith('.xlsx') && !lowerName.endsWith('.xls'));
    const isExcelFile =
      !isWordFile &&
      (lowerName.endsWith('.xlsx') ||
        lowerName.endsWith('.xls') ||
        (preferredSource === 'excel' && !lowerName.endsWith('.csv')));
    const sourceLabel = isWordFile ? 'Word (.docx)' : isExcelFile ? 'Excel' : 'CSV';

    let rawRows: string[][] = [];

    try {
      if (isWordFile) {
        const buffer = await file.arrayBuffer();
        rawRows = await extractRowsFromWordDocx(buffer);
      } else if (isExcelFile) {
        const buffer = await file.arrayBuffer();
        const workbook = XLSX.read(buffer, { type: 'array' });
        const firstSheetName = workbook.SheetNames[0];
        if (!firstSheetName) {
          setImportFeedback({
            type: 'error',
            message: 'File Excel tidak memiliki sheet yang dapat dibaca.',
          });
          return;
        }
        const sheet = workbook.Sheets[firstSheetName];
        const sheetRows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
          header: 1,
          defval: '',
        });
        rawRows = sheetRows
          .map((row) => (Array.isArray(row) ? row.map((cell) => String(cell ?? '').trim()) : []))
          .filter((row) => row.some((cell) => cell.length > 0));
      } else {
        const text = (await file.text()).replace(/^\uFEFF/, '');
        const lines = text
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean);

        if (lines.length === 0) {
          setImportFeedback({
            type: 'error',
            message: 'File CSV kosong atau tidak memiliki baris data pemilih.',
          });
          return;
        }

        const sampleLine = lines[0];
        const delimiter =
          sampleLine.includes(';') && !sampleLine.includes(',')
            ? ';'
            : sampleLine.includes('\t') && !sampleLine.includes(',')
            ? '\t'
            : ',';
        rawRows = lines
          .map((line) => parseCsvLine(line, delimiter))
          .filter((row) => row.some((cell) => cell.length > 0));
      }
    } catch {
      setImportFeedback({
        type: 'error',
        message: `Gagal membaca file ${sourceLabel}. Pastikan format file tidak rusak (.docx, .xlsx, .xls, atau .csv).`,
      });
      return;
    }

    if (rawRows.length === 0) {
      setImportFeedback({
        type: 'error',
        message: isWordFile
          ? 'File Word (.docx) tidak memuat tabel atau baris daftar pemilih yang dapat dibaca.'
          : `File ${sourceLabel} kosong atau tidak memiliki baris data pemilih.`,
      });
      return;
    }

    // Lewati baris judul di bagian atas file (jika ada), lalu cari header kolom
    let headerIdx = -1;
    for (let i = 0; i < Math.min(rawRows.length, 15); i += 1) {
      const normalizedRow = rawRows[i].map((c) => normalizeText(c));
      const hasNamaHeader = normalizedRow.some((c) => c.includes('nama'));
      const hasOtherHeader = normalizedRow.some(
        (c) =>
          c.includes('dusun') ||
          c.includes('usia') ||
          c.includes('umur') ||
          c === 'l/p' ||
          c === 'jk' ||
          c.includes('kelamin') ||
          c === 'rt' ||
          c === 'tps'
      );
      if (hasNamaHeader && hasOtherHeader) {
        headerIdx = i;
        break;
      }
    }

    const colMap = {
      no: -1,
      nama: -1,
      jk: -1,
      usia: -1,
      nik: -1,
      dusun: -1,
      rt: -1,
      tps: -1,
    };

    if (headerIdx !== -1) {
      const headers = rawRows[headerIdx].map((c) => normalizeText(c));
      headers.forEach((h, idx) => {
        if (colMap.no === -1 && (h === 'no' || h.includes('no urut') || h.includes('no dpt') || h === 'no.')) {
          colMap.no = idx;
        } else if (colMap.nama === -1 && h.includes('nama')) {
          colMap.nama = idx;
        } else if (colMap.jk === -1 && (h === 'l/p' || h === 'jk' || h.includes('kelamin') || h === 'gender')) {
          colMap.jk = idx;
        } else if (colMap.usia === -1 && (h.includes('usia') || h.includes('umur'))) {
          colMap.usia = idx;
        } else if (colMap.nik === -1 && h.includes('nik')) {
          colMap.nik = idx;
        } else if (colMap.dusun === -1 && (h.includes('dusun') || h.includes('wilayah'))) {
          colMap.dusun = idx;
        } else if (colMap.rt === -1 && h === 'rt') {
          colMap.rt = idx;
        } else if (colMap.tps === -1 && h.includes('tps')) {
          colMap.tps = idx;
        }
      });
    }

    const startRow =
      headerIdx !== -1
        ? headerIdx + 1
        : rawRows[0].some((c) => normalizeText(c) === 'nama' || normalizeText(c) === 'nama pemilih')
        ? 1
        : 0;

    const existingKeys = new Set(
      dptList.map((existing) => `${normalizeText(existing.nama)}::${existing.dusun}`)
    );

    const parsedEntries: Omit<DptEntry, 'id'>[] = [];
    let seqOffset = dptList.length + 1;
    let skippedDuplicates = 0;

    for (let i = startRow; i < rawRows.length; i += 1) {
      const cols = rawRows[i];
      if (cols.length < 2) continue;

      let rawNo = '';
      let rawNama = '';
      let rawJkText = '';
      let rawUsiaText = '';
      let rawNikText = '';
      let rawDusun = '';
      let rawRtText = '';
      let rawTpsText = '';

      if (headerIdx !== -1 && colMap.nama !== -1) {
        rawNo = colMap.no !== -1 ? cols[colMap.no] || '' : '';
        rawNama = cols[colMap.nama] || '';
        rawJkText = colMap.jk !== -1 ? cols[colMap.jk] || 'L' : 'L';
        rawUsiaText = colMap.usia !== -1 ? cols[colMap.usia] || '30' : '30';
        rawNikText = colMap.nik !== -1 ? cols[colMap.nik] || '' : '';
        rawDusun = colMap.dusun !== -1 ? cols[colMap.dusun] || '' : '';
        rawRtText = colMap.rt !== -1 ? cols[colMap.rt] || '01' : '01';
        rawTpsText = colMap.tps !== -1 ? cols[colMap.tps] || '' : '';
      } else {
        // Fallback format posisi: [No,] Nama, L/P, Usia, Dusun, RT [, TPS]
        const hasLeadingNo = /^\d+$/.test(cols[0]) && cols.length >= 5;
        const offset = hasLeadingNo ? 1 : 0;
        rawNo = hasLeadingNo ? cols[0] : '';
        rawNama = cols[offset] || '';
        rawJkText = cols[offset + 1] || 'L';
        rawUsiaText = cols[offset + 2] || '30';
        rawDusun = cols[offset + 3] || '';
        rawRtText = cols[offset + 4] || '01';
        rawTpsText = cols[offset + 5] || '';
      }

      rawNama = rawNama.trim();
      const normalizedNama = normalizeText(rawNama);
      const isRepeatedHeaderRow =
        normalizedNama === 'nama' ||
        normalizedNama === 'nama pemilih' ||
        normalizedNama === 'nama lengkap' ||
        normalizedNama === 'nama warga';
      if (!rawNama || isRepeatedHeaderRow) {
        continue;
      }

      const normalizedNoDigits = rawNo.replace(/[^\d]/g, '');
      const formattedNo = normalizedNoDigits
        ? normalizedNoDigits.padStart(4, '0')
        : String(seqOffset).padStart(4, '0');

      const jkUpper = rawJkText.trim().toUpperCase();
      const rawJk: 'L' | 'P' =
        jkUpper.startsWith('P') || jkUpper.startsWith('W') ? 'P' : 'L';

      const parsedUsiaNum = Number(rawUsiaText.replace(/[^\d]/g, ''));
      const rawUsia = Number.isFinite(parsedUsiaNum) && parsedUsiaNum > 0 ? parsedUsiaNum : 30;

      const cleanDusunInput = normalizeText(rawDusun).replace(/^dusun\s+/, '');
      const matchedDusun =
        allowedDusuns.find((d) => normalizeText(d) === cleanDusunInput) ||
        allowedDusuns.find((d) => normalizeText(d) === normalizeText(rawDusun)) ||
        allowedDusuns[0];

      const rtDigits = rawRtText.replace(/[^\d]/g, '');
      const rawRt = (rtDigits || '01').padStart(2, '0').slice(-2);

      const tpsDigits = rawTpsText.replace(/[^\d]/g, '');
      const explicitTps = rawTpsText
        ? allowedTpsList.find(
            (t) =>
              normalizeText(t.nomor) === normalizeText(rawTpsText) ||
              (tpsDigits && t.nomor.endsWith(tpsDigits.padStart(2, '0')))
          )?.nomor
        : undefined;

      const matchedTps =
        explicitTps ||
        tpsConfigs.find((t) => t.dusuns.includes(matchedDusun))?.nomor ||
        allowedTpsList[0]?.nomor ||
        'TPS 01';

      if (isTpsLocked && matchedTps !== loggedAccount.assignedTps) continue;

      const dedupKey = `${normalizeText(rawNama)}::${matchedDusun}`;
      if (existingKeys.has(dedupKey)) {
        skippedDuplicates += 1;
        continue;
      }
      existingKeys.add(dedupKey);

      const nikDigits = rawNikText.replace(/[^\d]/g, '').slice(-4);

      parsedEntries.push({
        noUrutDpt: formattedNo,
        nikSuffix: nikDigits || '0000',
        nama: rawNama,
        jenisKelamin: rawJk,
        usia: Math.max(17, Math.min(110, rawUsia)),
        dusun: matchedDusun,
        rt: rawRt,
        tps: matchedTps,
      });
      seqOffset += 1;
    }

    if (parsedEntries.length === 0) {
      setImportFeedback({
        type: 'error',
        message:
          skippedDuplicates > 0
            ? `Semua ${skippedDuplicates} data di file ${sourceLabel} sudah terdaftar di DPT.`
            : `Tidak ada baris DPT baru yang valid. Pastikan kolom berisi: Nama, L/P, Usia, Dusun, RT.`,
      });
      return;
    }

    onImportDptEntries(parsedEntries);
    const dupNote = skippedDuplicates > 0 ? ` (${skippedDuplicates} duplikat dilewati)` : '';
    setImportFeedback({
      type: 'success',
      message: `Berhasil mengimpor ${parsedEntries.length} data warga dari file ${sourceLabel} ke DPT Desa Wakan 2027${dupNote}.`,
    });
    window.setTimeout(() => setImportFeedback(null), 5000);
  };

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-[#0B3D70] dark:text-[#EFF6FF] flex items-center gap-2">
            <BookUser className="w-6 h-6 text-emerald-600 dark:text-sky-400 shrink-0" />
            <span>DPT Desa Wakan 2027</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-sky-200/80 mt-0.5">
            {isTpsLocked && lockedTpsConfig
              ? `Daftar Pemilih Tetap Terintegrasi ${lockedTpsConfig.nomor} (Dusun ${lockedTpsConfig.dusuns.join(' & ')})`
              : `Basis data resmi DPT ${dusunList.length} Dusun & ${tpsConfigs.length} TPS yang terintegrasi langsung dengan form input dukungan pemilih`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={csvInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => void handleDptFileUpload(e, 'csv')}
            className="hidden"
          />
          <input
            ref={excelInputRef}
            type="file"
            accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
            onChange={(e) => void handleDptFileUpload(e, 'excel')}
            className="hidden"
          />
          <input
            ref={wordInputRef}
            type="file"
            accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            onChange={(e) => void handleDptFileUpload(e, 'word')}
            className="hidden"
          />
          {isAdmin && onOpenWilayahEditor && (
            <button
              type="button"
              onClick={onOpenWilayahEditor}
              className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-sky-200 dark:border-[#224E94] bg-sky-50 dark:bg-[#0E2854] text-[#0B3D70] dark:text-sky-100 text-xs sm:text-sm font-semibold hover:bg-sky-100 dark:hover:bg-[#13356E] transition-colors"
            >
              <Layers className="w-4 h-4 text-[#0B4A82] dark:text-sky-400" />
              Edit No. TPS &amp; Dusun
            </button>
          )}
          {canManageDpt && (
            <div ref={importMenuRef} className="relative">
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={isImportMenuOpen}
                onClick={() => setIsImportMenuOpen((prev) => !prev)}
                className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#091C3D] text-[#0B3D70] dark:text-sky-100 text-xs sm:text-sm font-semibold hover:bg-sky-50 dark:hover:bg-[#0E2854] transition-colors"
              >
                <Upload className="w-4 h-4 text-[#0B4A82] dark:text-sky-400" />
                <span>Impor DPT (Word / Excel / CSV)</span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform ${isImportMenuOpen ? 'rotate-180' : ''}`}
                />
              </button>

              {isImportMenuOpen && (
                <div
                  role="menu"
                  aria-label="Pilihan Impor DPT"
                  className="absolute left-0 sm:left-auto sm:right-0 mt-2 w-68 rounded-2xl border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#091C3D] shadow-xl p-1.5 z-40"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsImportMenuOpen(false);
                      wordInputRef.current?.click();
                    }}
                    className="w-full min-h-[42px] flex items-center gap-2.5 px-3 py-2 rounded-xl text-left text-xs sm:text-sm font-semibold text-[#0B3D70] dark:text-sky-100 hover:bg-sky-50 dark:hover:bg-[#0E2854] transition-colors"
                  >
                    <FileType className="w-4 h-4 text-blue-600 dark:text-sky-400 shrink-0" />
                    <div className="min-w-0">
                      <p className="leading-tight">Impor File Word</p>
                      <p className="text-[11px] font-normal text-slate-500 dark:text-sky-300/75">
                        Format .docx (tabel / daftar)
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsImportMenuOpen(false);
                      excelInputRef.current?.click();
                    }}
                    className="w-full min-h-[42px] flex items-center gap-2.5 px-3 py-2 rounded-xl text-left text-xs sm:text-sm font-semibold text-[#0B3D70] dark:text-sky-100 hover:bg-sky-50 dark:hover:bg-[#0E2854] transition-colors"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-sky-400 shrink-0" />
                    <div className="min-w-0">
                      <p className="leading-tight">Impor File Excel</p>
                      <p className="text-[11px] font-normal text-slate-500 dark:text-sky-300/75">
                        Format .xlsx atau .xls
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsImportMenuOpen(false);
                      csvInputRef.current?.click();
                    }}
                    className="w-full min-h-[42px] flex items-center gap-2.5 px-3 py-2 rounded-xl text-left text-xs sm:text-sm font-semibold text-[#0B3D70] dark:text-sky-100 hover:bg-sky-50 dark:hover:bg-[#0E2854] transition-colors"
                  >
                    <FileText className="w-4 h-4 text-[#0B4A82] dark:text-sky-400 shrink-0" />
                    <div className="min-w-0">
                      <p className="leading-tight">Impor File CSV</p>
                      <p className="text-[11px] font-normal text-slate-500 dark:text-sky-300/75">
                        Pemisah koma (,) atau titik koma (;)
                      </p>
                    </div>
                  </button>

                  <div className="my-1 border-t border-sky-100 dark:border-[#1B3E78]" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => void handleDownloadWordTemplate()}
                    className="w-full min-h-[38px] flex items-center gap-2.5 px-3 py-2 rounded-xl text-left text-xs font-semibold text-slate-700 dark:text-sky-200 hover:bg-sky-50 dark:hover:bg-[#0E2854] transition-colors"
                  >
                    <Download className="w-4 h-4 text-slate-500 dark:text-sky-300 shrink-0" />
                    <span>Unduh Template Word (.docx)</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleDownloadExcelTemplate}
                    className="w-full min-h-[38px] flex items-center gap-2.5 px-3 py-2 rounded-xl text-left text-xs font-semibold text-slate-700 dark:text-sky-200 hover:bg-sky-50 dark:hover:bg-[#0E2854] transition-colors"
                  >
                    <Download className="w-4 h-4 text-slate-500 dark:text-sky-300 shrink-0" />
                    <span>Unduh Template Excel (.xlsx)</span>
                  </button>
                </div>
              )}
            </div>
          )}
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredDpt.length === 0}
            className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#091C3D] text-[#0B3D70] dark:text-sky-100 text-xs sm:text-sm font-semibold hover:bg-sky-50 dark:hover:bg-[#0E2854] disabled:opacity-50 transition-colors"
          >
            {exportDone ? (
              <>
                <Check className="w-4 h-4 text-emerald-600 dark:text-sky-400" />
                <span className="text-emerald-700 dark:text-sky-300">CSV Terunduh</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>Ekspor DPT ({filteredDpt.length})</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#0B4A82] to-[#059669] dark:from-[#1D4ED8] dark:to-[#0284C7] text-white text-xs sm:text-sm font-semibold hover:opacity-95 shadow-xs transition-opacity"
          >
            <Plus className="w-4 h-4" />
            Tambah Warga DPT
          </button>
        </div>
      </div>

      {importFeedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs sm:text-sm flex items-center justify-between gap-2 ${
            importFeedback.type === 'error'
              ? 'bg-rose-50 dark:bg-rose-950/70 border-rose-200 dark:border-rose-700/60 text-rose-900 dark:text-rose-100'
              : 'bg-emerald-50 dark:bg-blue-950/70 border-emerald-200 dark:border-blue-700/60 text-emerald-900 dark:text-sky-100'
          }`}
        >
          <span>{importFeedback.message}</span>
          <button
            type="button"
            onClick={() => setImportFeedback(null)}
            className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs p-4">
          <p className="text-xs text-slate-500 dark:text-sky-300/80 font-medium">Total Kuota DPT Resmi</p>
          <p className="font-mono text-2xl font-bold text-[#0B3D70] dark:text-[#EFF6FF] mt-1 tabular-nums">
            {formatNumberID(officialDptTotal)}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-sky-300/75 mt-0.5">
            {isTpsLocked ? loggedAccount.assignedTps : `${tpsConfigs.length} TPS · ${dusunList.length} Dusun`}
          </p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs p-4">
          <p className="text-xs text-slate-500 dark:text-sky-300/80 font-medium">Terdaftar di Sistem DPT</p>
          <p className="font-mono text-2xl font-bold text-[#0B3D70] dark:text-[#EFF6FF] mt-1 tabular-nums">
            {formatNumberID(stats.total)}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-sky-300/75 mt-0.5 tabular-nums">
            {stats.eVoted > 0
              ? `${formatNumberID(stats.eVoted)} sudah E-Voting`
              : 'Terintegrasi Pemilih & E-Voting'}
          </p>
        </div>
        <div className="rounded-2xl bg-emerald-50/80 dark:bg-blue-950/65 border border-emerald-200 dark:border-blue-700/60 shadow-xs p-4">
          <p className="text-xs text-emerald-800 dark:text-sky-200 font-medium">Sudah Diinput Tim</p>
          <p className="font-mono text-2xl font-bold text-emerald-800 dark:text-sky-300 mt-1 tabular-nums">
            {formatNumberID(stats.sudah)}
          </p>
          <p className="text-[11px] text-emerald-700 dark:text-sky-300/80 mt-0.5">Terhubung dengan Data Pemilih</p>
        </div>
        <div className="rounded-2xl bg-sky-50/80 dark:bg-[#102E60] border border-sky-200 dark:border-[#224E94] shadow-xs p-4">
          <p className="text-xs text-[#0B3D70] dark:text-sky-200 font-medium">Belum Didata Lapangan</p>
          <p className="font-mono text-2xl font-bold text-[#0B3D70] dark:text-[#EFF6FF] mt-1 tabular-nums">
            {formatNumberID(stats.belum)}
          </p>
          <p className="text-[11px] text-sky-800 dark:text-sky-200/80 mt-0.5">Klik &ldquo;Input ke Pemilih&rdquo; untuk mendata</p>
        </div>
      </section>

      {/* Filter & Search Bar */}
      <section className="rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-400 dark:text-sky-400/80 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama warga DPT, nomor DPT, dusun, atau TPS..."
              aria-label="Cari DPT"
              className="w-full min-h-[44px] rounded-xl border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#0E2854] pl-10 pr-3 text-sm text-slate-900 dark:text-[#EFF6FF] dark:placeholder:text-sky-400/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A82] dark:focus-visible:ring-sky-400"
            />
          </div>

          <div className="md:col-span-7 grid grid-cols-3 gap-2">
            <select
              aria-label="Filter Dusun DPT"
              value={filterDusun}
              onChange={(e) => setFilterDusun(e.target.value)}
              className="min-h-[44px] rounded-xl border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#0E2854] px-2.5 text-xs sm:text-sm text-slate-800 dark:text-[#EFF6FF] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A82] dark:focus-visible:ring-sky-400"
            >
              <option value="Semua">
                {isTpsLocked ? 'Semua Dusun TPS' : `Semua ${dusunList.length} Dusun`}
              </option>
              {allowedDusuns.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter RT DPT"
              value={filterRt}
              onChange={(e) => setFilterRt(e.target.value)}
              className="min-h-[44px] rounded-xl border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#0E2854] px-2.5 text-xs sm:text-sm text-slate-800 dark:text-[#EFF6FF] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A82] dark:focus-visible:ring-sky-400"
            >
              <option value="Semua">Semua RT</option>
              <option value="01">RT 01</option>
              <option value="02">RT 02</option>
              <option value="03">RT 03</option>
            </select>

            <select
              aria-label="Filter TPS DPT"
              disabled={isTpsLocked}
              value={filterTps}
              onChange={(e) => setFilterTps(e.target.value)}
              className="min-h-[44px] rounded-xl border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#0E2854] px-2.5 text-xs sm:text-sm text-slate-800 dark:text-[#EFF6FF] disabled:bg-slate-100 dark:disabled:bg-[#071834]"
            >
              {!isTpsLocked && <option value="Semua">Semua {tpsConfigs.length} TPS</option>}
              {allowedTpsList.map((t) => (
                <option key={t.id} value={t.nomor}>
                  {t.nomor}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Filter Lanjutan: Status Dukungan & Rentang Usia */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2 pt-1 border-t border-sky-100/80 dark:border-[#1B3E78]">
          <div className="lg:col-span-4">
            <label htmlFor="dpt-filter-support" className="block text-[11px] font-semibold text-slate-600 dark:text-sky-300/80 mb-1">
              Status Dukungan
            </label>
            <select
              id="dpt-filter-support"
              aria-label="Filter Status Dukungan DPT"
              value={filterSupportStatus}
              onChange={(e) =>
                setFilterSupportStatus(
                  e.target.value as
                    | 'Semua'
                    | 'belum_didata'
                    | 'pasti'
                    | 'ragu'
                    | 'belum_menentukan'
                    | 'kompetitor'
                )
              }
              className="w-full min-h-[42px] rounded-xl border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#0E2854] px-2.5 text-xs sm:text-sm text-slate-800 dark:text-[#EFF6FF] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A82] dark:focus-visible:ring-sky-400"
            >
              <option value="Semua">Semua Status Dukungan</option>
              <option value="pasti">Pasti Mendukung ({stats.pasti})</option>
              <option value="ragu">Ragu-ragu ({stats.ragu})</option>
              <option value="belum_menentukan">
                Belum Menentukan ({stats.belumMenentukan})
              </option>
              <option value="kompetitor">Kandidat Lain ({stats.kompetitor})</option>
              <option value="belum_didata">Belum Didata ({stats.belum})</option>
            </select>
          </div>

          <div className="lg:col-span-4">
            <label htmlFor="dpt-filter-age" className="block text-[11px] font-semibold text-slate-600 dark:text-sky-300/80 mb-1">
              Rentang Usia
            </label>
            <select
              id="dpt-filter-age"
              aria-label="Filter Rentang Usia DPT"
              value={filterAgeRange}
              onChange={(e) => setFilterAgeRange(e.target.value as AgeRangePreset)}
              className="w-full min-h-[42px] rounded-xl border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#0E2854] px-2.5 text-xs sm:text-sm text-slate-800 dark:text-[#EFF6FF] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A82] dark:focus-visible:ring-sky-400"
            >
              {AGE_RANGE_PRESETS.map((preset) => (
                <option key={preset.value} value={preset.value}>
                  {preset.label}
                </option>
              ))}
            </select>
          </div>

          {filterAgeRange === 'custom' && (
            <div className="sm:col-span-2 lg:col-span-4 flex items-end gap-2">
              <div className="flex-1">
                <label htmlFor="dpt-age-min" className="block text-[11px] font-semibold text-slate-600 dark:text-sky-300/80 mb-1">
                  Usia Min (th)
                </label>
                <input
                  id="dpt-age-min"
                  type="number"
                  min={17}
                  max={120}
                  value={ageMin}
                  onChange={(e) => setAgeMin(e.target.value)}
                  placeholder="17"
                  className="w-full min-h-[42px] rounded-xl border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#0E2854] px-3 text-sm text-slate-900 dark:text-[#EFF6FF] tabular-nums"
                />
              </div>
              <span className="pb-2.5 text-xs font-semibold text-slate-500 dark:text-sky-300/80">
                s/d
              </span>
              <div className="flex-1">
                <label htmlFor="dpt-age-max" className="block text-[11px] font-semibold text-slate-600 dark:text-sky-300/80 mb-1">
                  Usia Maks (th)
                </label>
                <input
                  id="dpt-age-max"
                  type="number"
                  min={17}
                  max={120}
                  value={ageMax}
                  onChange={(e) => setAgeMax(e.target.value)}
                  placeholder="80"
                  className="w-full min-h-[42px] rounded-xl border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#0E2854] px-3 text-sm text-slate-900 dark:text-[#EFF6FF] tabular-nums"
                />
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'Semua', label: `Semua (${stats.total})` },
                { id: 'belum', label: `Belum Didata (${stats.belum})` },
                { id: 'sudah', label: `Sudah Diinput (${stats.sudah})` },
                { id: 'evoted', label: `Sudah E-Voting (${stats.eVoted})` },
                { id: 'belum_evote', label: `Belum E-Voting (${stats.belumEVote})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterStatus(tab.id)}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  filterStatus === tab.id
                    ? 'bg-[#0B3D70] dark:bg-blue-600 text-white border-[#0B3D70] dark:border-sky-500'
                    : 'bg-white dark:bg-[#0E2854] text-slate-700 dark:text-sky-100 border-sky-200 dark:border-[#224E94] hover:bg-sky-50 dark:hover:bg-[#13356E]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <p className="text-[11px] text-slate-500 dark:text-sky-300/80">
            Format Impor Word (.docx) / Excel (.xlsx, .xls) / CSV:{' '}
            <code className="font-mono bg-[#F5F9FC] dark:bg-[#0E2854] border border-sky-100 dark:border-[#224E94] px-1.5 py-0.5 rounded text-[#0B3D70] dark:text-sky-200">
              Nama, L/P, Usia, Dusun, RT
            </code>
          </p>
        </div>
      </section>

      {/* Results Count */}
      <div className="flex items-center justify-between text-xs text-slate-600 dark:text-sky-200/80 px-1">
        <span className="tabular-nums">
          Menampilkan <strong className="dark:text-[#EFF6FF]">{filteredDpt.length}</strong> data warga DPT
        </span>
        {(filterDusun !== 'Semua' ||
          filterRt !== 'Semua' ||
          (!isTpsLocked && filterTps !== 'Semua') ||
          filterStatus !== 'Semua' ||
          filterSupportStatus !== 'Semua' ||
          isAgeFilterActive(filterAgeRange, ageMin, ageMax) ||
          search) && (
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setFilterDusun('Semua');
              setFilterRt('Semua');
              if (!isTpsLocked) setFilterTps('Semua');
              setFilterStatus('Semua');
              setFilterSupportStatus('Semua');
              setFilterAgeRange('Semua');
              setAgeMin('');
              setAgeMax('');
            }}
            className="font-semibold text-[#0B3D70] dark:text-sky-300 hover:underline"
          >
            Reset Filter
          </button>
        )}
      </div>

      {/* Empty State */}
      {filteredDpt.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs p-10 text-center">
          <p className="font-display text-base font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
            Tidak ada nama DPT yang cocok
          </p>
          <p className="text-sm text-slate-600 dark:text-sky-200/80 mt-1">
            Ubah filter atau tambahkan nama pemilih ke daftar DPT Desa Wakan 2027.
          </p>
        </div>
      ) : (
        <>
          {/* Mobile Cards */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {filteredDpt.map(
              ({ entry, matchedVoter, isEntered, enteredStatus, enteredPerekrut, hasEVoted }) => {
                const badge = enteredStatus ? SUPPORT_BADGE[enteredStatus] : null;
                const compSuffix = formatCompetitorSuffix(matchedVoter);
                return (
                  <article
                    key={entry.id}
                    className="rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-mono text-slate-500 dark:text-sky-300/75">
                          No. DPT {entry.noUrutDpt} · {entry.jenisKelamin} · {entry.usia} thn
                        </p>
                        <h3 className="font-display text-base font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
                          {entry.nama}
                        </h3>
                        <p className="text-xs text-slate-600 dark:text-sky-200/80 mt-0.5">
                          Dusun {entry.dusun} · RT {entry.rt} · <strong className="dark:text-sky-200">{entry.tps}</strong>
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        {isEntered && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100/80 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-700/60 text-emerald-800 dark:text-emerald-200 text-[10px] font-semibold">
                            <CheckCircle2 className="w-3 h-3" />
                            Sudah Diinput
                          </span>
                        )}
                        {badge ? (
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-semibold ${badge.cls}`}
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            {badge.label}
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-1 rounded-md border border-sky-200 dark:border-[#224E94] bg-[#F5F9FC] dark:bg-[#0E2854] text-[11px] font-semibold text-slate-600 dark:text-sky-200">
                            Belum Didata
                          </span>
                        )}
                        {compSuffix && (
                          <span className="text-[11px] font-semibold text-rose-800 dark:text-rose-300">
                            {compSuffix}
                          </span>
                        )}
                        {hasEVoted && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-teal-200 dark:border-sky-700/60 bg-teal-50 dark:bg-sky-950/60 text-[11px] font-semibold text-teal-800 dark:text-sky-200">
                            <Vote className="w-3 h-3" />
                            Sudah E-Voting
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      {!isEntered ? (
                        <button
                          type="button"
                          onClick={() => onSelectDptToVoter(entry)}
                          className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 dark:bg-blue-600 text-white text-xs font-semibold hover:bg-emerald-700 dark:hover:bg-blue-500 transition-colors"
                        >
                          <UserPlus className="w-4 h-4" />
                          Input ke Data Pemilih
                        </button>
                      ) : (
                        <p className="flex-1 text-[11px] text-emerald-800 dark:text-emerald-200 font-medium">
                          Sudah Diinput oleh: <strong>{enteredPerekrut}</strong>
                        </p>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditModal(entry)}
                        aria-label={`Edit DPT ${entry.nama}`}
                        className="min-h-[42px] px-3 inline-flex items-center gap-1 rounded-xl border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#0E2854] text-xs font-semibold text-[#0B3D70] dark:text-sky-100 hover:bg-sky-50 dark:hover:bg-[#13356E]"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Edit
                      </button>
                    </div>
                  </article>
                );
              }
            )}
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F5F9FC] dark:bg-[#0E2854] border-b border-sky-100 dark:border-[#1B3E78] text-xs font-semibold text-[#0B3D70] dark:text-sky-200">
                    <th className="py-3.5 px-4">No. DPT</th>
                    <th className="py-3.5 px-4">Nama Lengkap Pemilih</th>
                    <th className="py-3.5 px-4">L/P &amp; Usia</th>
                    <th className="py-3.5 px-4">Dusun &amp; RT</th>
                    <th className="py-3.5 px-4">TPS</th>
                    <th className="py-3.5 px-4">Status Pendataan Tim</th>
                    <th className="py-3.5 px-4 text-right">Integrasi Input</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sky-100/70 dark:divide-[#1B3E78]/70 text-sm">
                  {filteredDpt.map(
                    ({ entry, matchedVoter, isEntered, enteredStatus, enteredPerekrut, hasEVoted }) => {
                      const badge = enteredStatus ? SUPPORT_BADGE[enteredStatus] : null;
                      const compSuffix = formatCompetitorSuffix(matchedVoter);
                      return (
                        <tr key={entry.id} className="hover:bg-sky-50/40 dark:hover:bg-[#0F2A58]/60 transition-colors">
                          <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-700 dark:text-sky-200 whitespace-nowrap">
                            #{entry.noUrutDpt}
                          </td>
                          <td className="py-3 px-4">
                            <p className="font-semibold text-slate-900 dark:text-[#EFF6FF]">{entry.nama}</p>
                            <p className="text-[11px] text-slate-500 dark:text-sky-300/75 font-mono">
                              NIK ****{entry.nikSuffix}
                            </p>
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-700 dark:text-sky-100/90 whitespace-nowrap tabular-nums">
                            {entry.jenisKelamin === 'L' ? 'Laki-laki' : 'Perempuan'} · {entry.usia} thn
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-700 dark:text-sky-200/85 whitespace-nowrap">
                            <span className="font-semibold text-slate-900 dark:text-[#EFF6FF]">{entry.dusun}</span> · RT{' '}
                            {entry.rt}
                          </td>
                          <td className="py-3 px-4 text-xs font-mono font-semibold text-[#0B3D70] dark:text-sky-300 whitespace-nowrap">
                            {entry.tps}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {isEntered && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100/80 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-700/60 text-emerald-800 dark:text-emerald-200 text-[11px] font-semibold">
                                  <CheckCircle2 className="w-3 h-3" />
                                  Sudah Diinput
                                </span>
                              )}
                              {badge ? (
                                <span
                                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-xs font-semibold ${badge.cls}`}
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  {badge.label}
                                </span>
                              ) : (
                                <span className="inline-flex items-center px-2.5 py-1 rounded-md border border-sky-200 dark:border-[#224E94] bg-[#F5F9FC] dark:bg-[#0E2854] text-xs font-semibold text-slate-600 dark:text-sky-200">
                                  Belum Didata
                                </span>
                              )}
                              {compSuffix && (
                                <span className="text-[11px] font-semibold text-rose-800 dark:text-rose-300">
                                  ({compSuffix})
                                </span>
                              )}
                              {hasEVoted && (
                                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-teal-200 dark:border-sky-700/60 bg-teal-50 dark:bg-sky-950/60 text-xs font-semibold text-teal-800 dark:text-sky-200">
                                  <Vote className="w-3.5 h-3.5" />
                                  Sudah E-Voting
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              {isEntered ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-700/60 text-xs font-semibold text-emerald-800 dark:text-emerald-200">
                                  <Lock className="w-3 h-3" />
                                  Sudah Diinput ({enteredPerekrut})
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => onSelectDptToVoter(entry)}
                                  className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 dark:bg-blue-600 text-white text-xs font-semibold hover:bg-emerald-700 dark:hover:bg-blue-500 transition-colors"
                                >
                                  <UserPlus className="w-3.5 h-3.5" />
                                  Input ke Pemilih
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => openEditModal(entry)}
                                aria-label={`Edit DPT ${entry.nama}`}
                                className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-sky-200 dark:border-[#224E94] text-slate-600 dark:text-sky-200 hover:bg-sky-50 dark:hover:bg-[#13356E] hover:text-[#0B3D70] dark:hover:text-[#EFF6FF]"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    }
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Modal Tambah Warga DPT */}
      {isAddOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 dark:bg-black/75 backdrop-blur-xs sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#091C3D] border border-sky-100 dark:border-[#1B3E78] shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-sky-100 dark:border-[#1B3E78] bg-[#F5F9FC] dark:bg-[#0E2854] flex items-center justify-between">
              <div>
                <h2 className="font-display text-base font-bold text-[#0B3D70] dark:text-[#EFF6FF]">
                  {editingDptId ? 'Edit Data DPT (Nama, Dusun & No. TPS)' : 'Tambah Data Warga ke DPT 2027'}
                </h2>
                {isTpsLocked && (
                  <p className="text-[11px] text-[#0B4A82] dark:text-sky-300 flex items-center gap-1 mt-0.5 font-medium">
                    <Lock className="w-3 h-3" />
                    Terkunci pada {loggedAccount.assignedTps}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setIsAddOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-sky-100/70 dark:hover:bg-[#13356E] text-[#0B3D70] dark:text-sky-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitAdd} className="p-5 space-y-3.5">
              {formError && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 dark:bg-rose-950/70 border border-red-200 dark:border-rose-700/60 text-xs text-red-800 dark:text-rose-200">
                  <AlertTriangle className="w-4 h-4 text-red-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label htmlFor="dpt-nama" className="block text-xs font-semibold text-slate-700 dark:text-sky-100 mb-1">
                    Nama Lengkap Sesuai KTP/DPT
                  </label>
                  <input
                    id="dpt-nama"
                    type="text"
                    required
                    value={nama}
                    onChange={(e) => {
                      setNama(e.target.value);
                      setFormError(null);
                    }}
                    placeholder="Contoh: Lalu Ahmad Fauzi"
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-[#224E94] bg-white dark:bg-[#0E2854] px-3 text-sm text-slate-900 dark:text-[#EFF6FF] dark:placeholder:text-sky-400/60"
                  />
                </div>
                <div>
                  <label htmlFor="dpt-no" className="block text-xs font-semibold text-slate-700 dark:text-sky-100 mb-1">
                    No. Urut DPT
                  </label>
                  <input
                    id="dpt-no"
                    type="text"
                    value={noUrutDpt}
                    onChange={(e) => setNoUrutDpt(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-[#224E94] bg-white dark:bg-[#0E2854] px-3 text-sm font-mono text-slate-900 dark:text-[#EFF6FF]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="dpt-jk" className="block text-xs font-semibold text-slate-700 dark:text-sky-100 mb-1">
                    Jenis Kelamin
                  </label>
                  <select
                    id="dpt-jk"
                    value={jenisKelamin}
                    onChange={(e) => setJenisKelamin(e.target.value as 'L' | 'P')}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-[#224E94] px-2.5 text-sm bg-white dark:bg-[#0E2854] text-slate-900 dark:text-[#EFF6FF]"
                  >
                    <option value="L">Laki-laki (L)</option>
                    <option value="P">Perempuan (P)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="dpt-usia" className="block text-xs font-semibold text-slate-700 dark:text-sky-100 mb-1">
                    Usia
                  </label>
                  <input
                    id="dpt-usia"
                    type="number"
                    min={17}
                    max={110}
                    required
                    value={usia}
                    onChange={(e) => setUsia(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-[#224E94] bg-white dark:bg-[#0E2854] px-3 text-sm font-mono text-slate-900 dark:text-[#EFF6FF]"
                  />
                </div>
                <div>
                  <label htmlFor="dpt-nik" className="block text-xs font-semibold text-slate-700 dark:text-sky-100 mb-1">
                    4 Digit NIK (Opsional)
                  </label>
                  <input
                    id="dpt-nik"
                    type="text"
                    maxLength={4}
                    value={nikSuffix}
                    onChange={(e) => setNikSuffix(e.target.value)}
                    placeholder="1234"
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-[#224E94] bg-white dark:bg-[#0E2854] px-3 text-sm font-mono text-slate-900 dark:text-[#EFF6FF] dark:placeholder:text-sky-400/60"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label htmlFor="dpt-dusun" className="block text-xs font-semibold text-slate-700 dark:text-sky-100 mb-1">
                    Dusun
                  </label>
                  <select
                    id="dpt-dusun"
                    value={dusun}
                    onChange={(e) => handleDusunChange(e.target.value as DusunName)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-[#224E94] px-2.5 text-xs sm:text-sm bg-white dark:bg-[#0E2854] text-slate-900 dark:text-[#EFF6FF]"
                  >
                    {allowedDusuns.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="dpt-rt" className="block text-xs font-semibold text-slate-700 dark:text-sky-100 mb-1">
                    RT
                  </label>
                  <select
                    id="dpt-rt"
                    value={rt}
                    onChange={(e) => setRt(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-[#224E94] px-2.5 text-xs sm:text-sm bg-white dark:bg-[#0E2854] text-slate-900 dark:text-[#EFF6FF]"
                  >
                    <option value="01">RT 01</option>
                    <option value="02">RT 02</option>
                    <option value="03">RT 03</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="dpt-tps" className="block text-xs font-semibold text-slate-700 dark:text-sky-100 mb-1">
                    No. TPS
                  </label>
                  <select
                    id="dpt-tps"
                    disabled={isTpsLocked}
                    value={tps}
                    onChange={(e) => setTps(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#0E2854] px-2.5 text-xs sm:text-sm font-mono text-[#0B3D70] dark:text-[#EFF6FF] disabled:bg-slate-100 dark:disabled:bg-[#071834]"
                  >
                    {allowedTpsList.map((t) => (
                      <option key={t.id} value={t.nomor}>
                        {t.nomor}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => setIsAddOpen(false)}
                  className="flex-1 min-h-[44px] rounded-xl border border-sky-200 dark:border-[#224E94] bg-white dark:bg-[#0E2854] text-sm font-semibold text-slate-700 dark:text-sky-100 hover:bg-sky-50 dark:hover:bg-[#13356E]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[44px] rounded-xl bg-emerald-600 dark:bg-blue-600 text-white text-sm font-semibold hover:bg-emerald-700 dark:hover:bg-blue-500 transition-colors"
                >
                  {editingDptId ? 'Simpan Perubahan DPT' : 'Simpan ke DPT 2027'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
