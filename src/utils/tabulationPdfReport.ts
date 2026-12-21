import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { APP_BRAND_NAME, CANDIDATE_INFO, E_VOTE_CANDIDATES } from '../data/mockWakanData';
import { DptEntry, TeamAccount, TpsConfig, TpsResult, Voter } from '../types/campaign';
import { formatNumberID } from './notifications';

const ADMIN_INPUT_LABELS = [
  'Admin Input 1',
  'Admin Input 2',
  'Admin Input 3',
  'Admin Input 4',
  'Admin Input 5',
];

function getVoterOperator(voter: Voter): string {
  return voter.operatorInput?.trim() || voter.perekrut?.trim() || 'Admin / Petugas';
}

function getCandidateVoteForTps(item: TpsResult, nomorUrut: string): number {
  if (item.suaraPerCalon && typeof item.suaraPerCalon[nomorUrut] === 'number') {
    return item.suaraPerCalon[nomorUrut];
  }
  return nomorUrut === CANDIDATE_INFO.nomorUrut ? item.suaraKita : 0;
}

function getLastTableFinalY(doc: jsPDF, fallback: number): number {
  const maybe = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable;
  return typeof maybe?.finalY === 'number' ? maybe.finalY : fallback;
}

export interface TabulationPdfParams {
  loggedAccount: TeamAccount;
  tpsResults: TpsResult[];
  tpsConfigs: TpsConfig[];
  dptList: DptEntry[];
  voters: Voter[];
}

export function downloadTabulationAndAdminPdf({
  loggedAccount,
  tpsResults,
  tpsConfigs,
  dptList,
  voters,
}: TabulationPdfParams): void {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2;
  const printedAt = new Date().toLocaleString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const getEffectiveDpt = (tpsNomor: string, fallbackDpt: number) => {
    const cfgDpt = tpsConfigs.find((t) => t.nomor === tpsNomor)?.dpt ?? fallbackDpt;
    const listCount = dptList.filter((d) => d.tps === tpsNomor).length;
    return Math.max(cfgDpt, listCount);
  };

  // Calculations for TPS
  const reported = tpsResults.filter((t) => t.terlaporkan);
  const totalSah = reported.reduce((sum, t) => sum + t.suaraKita + t.suaraKompetitor, 0);
  const totalTidakSah = reported.reduce((sum, t) => sum + t.suaraTidakSah, 0);
  const totalDptAll = tpsResults.reduce((sum, t) => sum + getEffectiveDpt(t.tps, t.dpt), 0);

  const perCalonTotals = E_VOTE_CANDIDATES.map((cand) => {
    const votes = reported.reduce((sum, t) => sum + getCandidateVoteForTps(t, cand.nomorUrut), 0);
    const pct = totalSah > 0 ? ((votes / totalSah) * 100).toFixed(1) : '0.0';
    return { nomorUrut: cand.nomorUrut, nama: cand.nama, votes, pct };
  });

  // Header Banner
  doc.setFillColor(9, 52, 97); // #093461
  doc.rect(0, 0, pageWidth, 26, 'F');
  doc.setFillColor(8, 105, 91); // #08695B
  doc.rect(0, 26, pageWidth, 2.2, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('LAPORAN REKAPITULASI SUARA TPS & REKAP ADMIN', marginX, 11.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(219, 234, 254);
  doc.text(
    `${APP_BRAND_NAME} · Calon Kepala Desa No. Urut ${CANDIDATE_INFO.nomorUrut} (${CANDIDATE_INFO.nama})`,
    marginX,
    18.5
  );

  doc.setFontSize(8);
  doc.setTextColor(209, 250, 229);
  doc.text(`Dicetak: ${printedAt}`, pageWidth - marginX, 11.5, { align: 'right' });
  doc.text(
    `Oleh: ${loggedAccount.namaKetua || loggedAccount.username}`,
    pageWidth - marginX,
    18.5,
    { align: 'right' }
  );

  // KPI Summary Strip
  const kpiY = 34;
  const kpiGap = 4;
  const kpiW = (contentWidth - kpiGap * 3) / 4;
  const kpis = [
    { label: 'TPS Masuk', value: `${reported.length} / ${tpsResults.length}`, sub: 'Laporan terverifikasi' },
    { label: 'Total Suara Sah', value: formatNumberID(totalSah), sub: `Dari DPT ${formatNumberID(totalDptAll)}` },
    { label: 'Suara Tidak Sah', value: formatNumberID(totalTidakSah), sub: `Total masuk: ${formatNumberID(totalSah + totalTidakSah)}` },
    { label: 'Data Pemilih (Tim)', value: formatNumberID(voters.length), sub: 'Tercatat oleh admin input' },
  ];

  kpis.forEach((k, idx) => {
    const x = marginX + idx * (kpiW + kpiGap);
    doc.setFillColor(245, 249, 252);
    doc.setDrawColor(186, 230, 253);
    doc.setLineWidth(0.3);
    doc.roundedRect(x, kpiY, kpiW, 18, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(11, 61, 112);
    doc.text(k.label.toUpperCase(), x + 3.5, kpiY + 5);

    doc.setFontSize(13);
    doc.setTextColor(15, 23, 42);
    doc.text(k.value, x + 3.5, kpiY + 11.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(k.sub, x + 3.5, kpiY + 15.8);
  });

  // Section 1: Summary Per Candidate
  let cursorY = 59;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(11, 61, 112);
  doc.text('1. Ringkasan Perolehan Suara Semua Calon', marginX, cursorY);

  autoTable(doc, {
    startY: cursorY + 2.5,
    margin: { left: marginX, right: marginX },
    head: [['No. Urut', 'Nama Calon', 'Jumlah Suara', 'Persentase (%)']],
    body: perCalonTotals.map((c) => [
      `No. ${c.nomorUrut}`,
      c.nama + (c.nomorUrut === CANDIDATE_INFO.nomorUrut ? '  ★' : ''),
      formatNumberID(c.votes),
      `${c.pct}%`,
    ]),
    foot: [['', 'TOTAL SUARA SAH', formatNumberID(totalSah), totalSah > 0 ? '100.0%' : '0.0%']],
    theme: 'grid',
    headStyles: {
      fillColor: [11, 61, 112],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
      halign: 'center',
    },
    footStyles: {
      fillColor: [224, 242, 254],
      textColor: [11, 61, 112],
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    styles: {
      fontSize: 8.5,
      cellPadding: 2.3,
      textColor: [30, 41, 59],
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 24 },
      1: { halign: 'left' },
      2: { halign: 'right', cellWidth: 36 },
      3: { halign: 'right', cellWidth: 32 },
    },
    didParseCell: (data) => {
      if (data.section === 'body') {
        const cand = perCalonTotals[data.row.index];
        if (cand && cand.nomorUrut === CANDIDATE_INFO.nomorUrut) {
          data.cell.styles.fillColor = [236, 253, 245];
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.textColor = [6, 95, 70];
        }
      }
      if (data.section === 'foot' && (data.column.index === 2 || data.column.index === 3)) {
        data.cell.styles.halign = 'right';
      }
    },
  });

  // Section 2: Detailed TPS Recap
  cursorY = getLastTableFinalY(doc, cursorY + 35) + 7;
  if (cursorY > pageHeight - 45) {
    doc.addPage();
    cursorY = 16;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(11, 61, 112);
  doc.text('2. Rincian Perolehan Suara per TPS', marginX, cursorY);

  const candHeaders = E_VOTE_CANDIDATES.map((c) => {
    const shortName = c.nama.split(',')[0].split(' ').slice(0, 2).join(' ');
    return `${c.nomorUrut}\n${shortName}`;
  });

  const tpsBody = tpsResults.map((item) => {
    const effDpt = getEffectiveDpt(item.tps, item.dpt);
    const votes = E_VOTE_CANDIDATES.map((c) =>
      item.terlaporkan ? getCandidateVoteForTps(item, c.nomorUrut) : 0
    );
    const tidakSah = item.terlaporkan ? item.suaraTidakSah : 0;
    const total = votes.reduce((a, b) => a + b, 0) + tidakSah;
    return [
      item.tps,
      item.dusuns.join(' & '),
      formatNumberID(effDpt),
      item.terlaporkan ? 'Masuk' : 'Menunggu',
      ...votes.map((v) => (item.terlaporkan ? formatNumberID(v) : '-')),
      item.terlaporkan ? formatNumberID(tidakSah) : '-',
      item.terlaporkan ? formatNumberID(total) : '-',
      item.saksiNama || '-',
    ];
  });

  const tpsFooterCandSums = E_VOTE_CANDIDATES.map((c) =>
    formatNumberID(reported.reduce((sum, item) => sum + getCandidateVoteForTps(item, c.nomorUrut), 0))
  );

  autoTable(doc, {
    startY: cursorY + 2.5,
    margin: { left: marginX, right: marginX },
    head: [['TPS', 'Dusun', 'DPT', 'Status', ...candHeaders, 'Tdk Sah', 'Total', 'Saksi TPS']],
    body: tpsBody,
    foot: [
      [
        'TOTAL',
        `${reported.length}/${tpsResults.length} TPS Masuk`,
        formatNumberID(totalDptAll),
        '',
        ...tpsFooterCandSums,
        formatNumberID(totalTidakSah),
        formatNumberID(totalSah + totalTidakSah),
        '',
      ],
    ],
    theme: 'grid',
    headStyles: {
      fillColor: [8, 105, 91],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.5,
      halign: 'center',
      valign: 'middle',
    },
    footStyles: {
      fillColor: [224, 242, 254],
      textColor: [11, 61, 112],
      fontStyle: 'bold',
      fontSize: 7.5,
    },
    styles: {
      fontSize: 7.5,
      cellPadding: 2,
      textColor: [30, 41, 59],
    },
    columnStyles: {
      0: { cellWidth: 16, fontStyle: 'bold' },
      1: { cellWidth: 42 },
      2: { halign: 'right', cellWidth: 14 },
      3: { halign: 'center', cellWidth: 19 },
      4: { halign: 'right', cellWidth: 17 },
      5: { halign: 'right', cellWidth: 17 },
      6: { halign: 'right', cellWidth: 19 },
      7: { halign: 'right', cellWidth: 17 },
      8: { halign: 'right', cellWidth: 17 },
      9: { halign: 'right', cellWidth: 16 },
      10: { halign: 'right', cellWidth: 16, fontStyle: 'bold' },
      11: { halign: 'left' },
    },
    didParseCell: (data) => {
      if (data.section === 'foot' && data.column.index >= 2 && data.column.index <= 10) {
        data.cell.styles.halign = 'right';
      }
      if (data.section === 'body' && data.column.index === 6) {
        data.cell.styles.fillColor = [236, 253, 245];
        data.cell.styles.fontStyle = 'bold';
      }
    },
  });

  // Section 3: Rekap Input per Admin / Operator
  cursorY = getLastTableFinalY(doc, cursorY + 60) + 9;
  if (cursorY > pageHeight - 55) {
    doc.addPage();
    cursorY = 16;
  }

  const opMap = new Map<
    string,
    { name: string; pasti: number; ragu: number; belum: number; kompetitor: number; total: number }
  >();
  for (const label of ADMIN_INPUT_LABELS) {
    opMap.set(label, { name: label, pasti: 0, ragu: 0, belum: 0, kompetitor: 0, total: 0 });
  }
  for (const v of voters) {
    const op = getVoterOperator(v);
    const row =
      opMap.get(op) || { name: op, pasti: 0, ragu: 0, belum: 0, kompetitor: 0, total: 0 };
    row.total += 1;
    if (v.status === 'pasti') row.pasti += 1;
    else if (v.status === 'ragu') row.ragu += 1;
    else if (v.status === 'kompetitor') row.kompetitor += 1;
    else row.belum += 1;
    opMap.set(op, row);
  }

  const opRows = Array.from(opMap.values()).sort((a, b) => {
    if (b.total !== a.total) return b.total - a.total;
    const ai = ADMIN_INPUT_LABELS.indexOf(a.name);
    const bi = ADMIN_INPUT_LABELS.indexOf(b.name);
    if (ai !== -1 && bi !== -1) return ai - bi;
    if (ai !== -1) return -1;
    if (bi !== -1) return 1;
    return a.name.localeCompare(b.name, 'id');
  });

  const sumPasti = opRows.reduce((s, r) => s + r.pasti, 0);
  const sumRagu = opRows.reduce((s, r) => s + r.ragu, 0);
  const sumBelum = opRows.reduce((s, r) => s + r.belum, 0);
  const sumKomp = opRows.reduce((s, r) => s + r.kompetitor, 0);
  const sumTotal = opRows.reduce((s, r) => s + r.total, 0);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(11, 61, 112);
  doc.text('3. Rekapitulasi Input Data Pemilih per Admin / Operator', marginX, cursorY);

  autoTable(doc, {
    startY: cursorY + 2.5,
    margin: { left: marginX, right: marginX },
    head: [
      [
        'No',
        'Admin / Operator Input',
        'Pasti Mendukung',
        'Ragu-ragu',
        'Belum Menentukan',
        'Kandidat Lain',
        'Total Input',
        'Kontribusi',
      ],
    ],
    body: opRows.map((op, i) => [
      String(i + 1),
      op.name,
      formatNumberID(op.pasti),
      formatNumberID(op.ragu),
      formatNumberID(op.belum),
      formatNumberID(op.kompetitor),
      formatNumberID(op.total),
      sumTotal > 0 ? `${((op.total / sumTotal) * 100).toFixed(1)}%` : '0.0%',
    ]),
    foot: [
      [
        '',
        'TOTAL KESELURUHAN',
        formatNumberID(sumPasti),
        formatNumberID(sumRagu),
        formatNumberID(sumBelum),
        formatNumberID(sumKomp),
        formatNumberID(sumTotal),
        sumTotal > 0 ? '100.0%' : '0.0%',
      ],
    ],
    theme: 'grid',
    headStyles: {
      fillColor: [11, 61, 112],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.2,
      halign: 'center',
    },
    footStyles: {
      fillColor: [224, 242, 254],
      textColor: [11, 61, 112],
      fontStyle: 'bold',
      fontSize: 8.2,
    },
    styles: {
      fontSize: 8.2,
      cellPadding: 2.3,
      textColor: [30, 41, 59],
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 12 },
      1: { halign: 'left' },
      2: { halign: 'right', cellWidth: 30 },
      3: { halign: 'right', cellWidth: 26 },
      4: { halign: 'right', cellWidth: 32 },
      5: { halign: 'right', cellWidth: 26 },
      6: { halign: 'right', cellWidth: 26, fontStyle: 'bold' },
      7: { halign: 'right', cellWidth: 24 },
    },
    didParseCell: (data) => {
      if (data.section === 'foot' && data.column.index >= 2) {
        data.cell.styles.halign = 'right';
      }
    },
  });

  // Signature area
  let signY = getLastTableFinalY(doc, cursorY + 40) + 12;
  if (signY > pageHeight - 32) {
    doc.addPage();
    signY = 20;
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);

  const leftSignX = marginX + 35;
  const rightSignX = pageWidth - marginX - 35;

  doc.text('Mengetahui,', leftSignX, signY, { align: 'center' });
  doc.text(`Calon Kepala Desa No. ${CANDIDATE_INFO.nomorUrut}`, leftSignX, signY + 4.5, {
    align: 'center',
  });
  doc.setFont('helvetica', 'bold');
  doc.text(CANDIDATE_INFO.nama, leftSignX, signY + 20, { align: 'center' });
  doc.line(leftSignX - 28, signY + 16.5, leftSignX + 28, signY + 16.5);

  doc.setFont('helvetica', 'normal');
  doc.text(`Desa Wakan, ${printedAt.split(',')[0]}`, rightSignX, signY, { align: 'center' });
  doc.text('Posko Pemenangan Pusat', rightSignX, signY + 4.5, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.text(loggedAccount.namaKetua || loggedAccount.username, rightSignX, signY + 20, {
    align: 'center',
  });
  doc.line(rightSignX - 28, signY + 16.5, rightSignX + 28, signY + 16.5);

  // Page footer on every page
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.25);
    doc.line(marginX, pageHeight - 10, pageWidth - marginX, pageHeight - 10);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `${APP_BRAND_NAME} · Laporan Internal Posko Pemenangan (TPS & Rekap Admin)`,
      marginX,
      pageHeight - 5.8
    );
    doc.text(`Halaman ${p} dari ${totalPages}`, pageWidth - marginX, pageHeight - 5.8, {
      align: 'right',
    });
  }

  const dateTag = new Date().toISOString().slice(0, 10);
  doc.save(`laporan-tabulasi-tps-dan-rekap-admin-wakan-2027-${dateTag}.pdf`);
}
