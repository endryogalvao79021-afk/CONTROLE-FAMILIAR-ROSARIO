import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import {
  BillPayable,
  ComputedFinancialRow,
  HistoryEntry,
  MonthlySnapshot,
} from '../types/finance';
import { getLocalTodayIso } from './billReminders';
import { formatBRL, formatDateByRegion } from './formatters';

export type ReportFormat = 'xlsx' | 'csv' | 'pdf';
export type ReportPeriodPreset =
  | 'all'
  | 'current_month'
  | 'last_30_days'
  | 'last_90_days'
  | 'custom';
export type ReportTypeFilter = 'all' | 'income' | 'expense';

export interface ReportExportOptions {
  format: ReportFormat;
  periodPreset: ReportPeriodPreset;
  startDate: string;
  endDate: string;
  typeFilter: ReportTypeFilter;
  selectedCategories: string[];
  includePdfCharts: boolean;
}

export interface ReportMovement {
  id: string;
  date: string;
  monthKey: string;
  periodLabel: string;
  kind: 'income' | 'expense';
  typeLabel: string;
  category: string;
  description: string;
  origin: string;
  amount: number;
}

export interface ReportSourceData {
  familyName: string;
  incomes: ComputedFinancialRow[];
  monthlyExpenses: ComputedFinancialRow[];
  annualExpenses: ComputedFinancialRow[];
  bills: BillPayable[];
  history: HistoryEntry[];
  snapshots: MonthlySnapshot[];
}

export interface PeriodSummaryRow {
  monthKey: string;
  periodLabel: string;
  incomes: number;
  expenses: number;
  balance: number;
  count: number;
}

export interface CategorySummaryRow {
  category: string;
  kind: 'income' | 'expense';
  typeLabel: string;
  count: number;
  total: number;
  sharePercent: number;
}

export interface PreparedReportData {
  familyName: string;
  periodTitle: string;
  generatedAtLabel: string;
  movements: ReportMovement[];
  totalIncome: number;
  totalExpense: number;
  finalBalance: number;
  periodSummaries: PeriodSummaryRow[];
  categorySummaries: CategorySummaryRow[];
}

function inferBudgetCategory(
  name: string,
  fallback: 'Renda Familiar' | 'Despesas Mensais' | 'Despesas Anuais'
): string {
  const lower = name.toLowerCase();
  if (fallback === 'Renda Familiar') {
    if (lower.includes('salário') || lower.includes('salario')) return 'Salário / Renda';
    return 'Renda Familiar';
  }
  if (lower.includes('alimento') || lower.includes('mercado') || lower.includes('supermercado')) {
    return 'Alimentação';
  }
  if (lower.includes('transporte') || lower.includes('ônibus') || lower.includes('uber') || lower.includes('combust')) {
    return 'Transporte';
  }
  if (lower.includes('energia') || lower.includes('luz') || lower.includes('água') || lower.includes('agua') || lower.includes('gás') || lower.includes('gas')) {
    return 'Energia / Água';
  }
  if (lower.includes('aluguel') || lower.includes('moradia') || lower.includes('condomínio') || lower.includes('condominio')) {
    return 'Moradia';
  }
  if (lower.includes('internet') || lower.includes('celular') || lower.includes('telefone')) {
    return 'Internet / Celular';
  }
  if (lower.includes('saúde') || lower.includes('saude') || lower.includes('farmácia') || lower.includes('farmacia')) {
    return 'Saúde';
  }
  if (lower.includes('lazer') || lower.includes('esporte') || lower.includes('viagem')) {
    return 'Lazer';
  }
  if (lower.includes('iptu') || lower.includes('ipva') || lower.includes('imposto')) {
    return 'Impostos';
  }
  if (lower.includes('escola') || lower.includes('educa') || lower.includes('faculdade')) {
    return 'Educação';
  }
  if (lower.includes('compra')) {
    return 'Compras';
  }
  return fallback;
}

function formatMonthPeriodLabel(monthKey: string): string {
  if (!/^\d{4}-\d{2}$/.test(monthKey)) return monthKey || 'Sem período';
  const [y, m] = monthKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, 15));
  const label = new Intl.DateTimeFormat('pt-BR', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function shiftIsoDays(baseIso: string, deltaDays: number): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function resolvePeriodRange(
  preset: ReportPeriodPreset,
  customStart: string,
  customEnd: string
): { startDate: string; endDate: string; label: string } {
  const today = getLocalTodayIso();
  if (preset === 'current_month') {
    const start = `${today.slice(0, 7)}-01`;
    return {
      startDate: start,
      endDate: today,
      label: `Mês atual (${formatMonthPeriodLabel(today.slice(0, 7))})`,
    };
  }
  if (preset === 'last_30_days') {
    const start = shiftIsoDays(today, -29);
    return {
      startDate: start,
      endDate: today,
      label: `Últimos 30 dias (${formatDateByRegion(start)} a ${formatDateByRegion(today)})`,
    };
  }
  if (preset === 'last_90_days') {
    const start = shiftIsoDays(today, -89);
    return {
      startDate: start,
      endDate: today,
      label: `Últimos 90 dias (${formatDateByRegion(start)} a ${formatDateByRegion(today)})`,
    };
  }
  if (preset === 'custom') {
    const start = customStart || '';
    const end = customEnd || '';
    const parts: string[] = [];
    if (start) parts.push(`de ${formatDateByRegion(start)}`);
    if (end) parts.push(`até ${formatDateByRegion(end)}`);
    return {
      startDate: start,
      endDate: end,
      label: parts.length > 0 ? `Personalizado (${parts.join(' ')})` : 'Todo o período',
    };
  }
  return {
    startDate: '',
    endDate: '',
    label: 'Todo o período disponível',
  };
}

export function buildReportMovements(source: ReportSourceData): ReportMovement[] {
  const today = getLocalTodayIso();
  const todayMonth = today.slice(0, 7);
  const items: ReportMovement[] = [];

  for (const entry of source.history) {
    if (entry.amount <= 0) continue;
    const isIncome = entry.type === 'income';
    const monthKey = entry.date.slice(0, 7);
    const origin =
      entry.type === 'bill'
        ? 'Conta paga'
        : entry.type === 'goal'
          ? 'Meta financeira'
          : 'Histórico';
    items.push({
      id: `hist-${entry.id}`,
      date: entry.date,
      monthKey,
      periodLabel: formatMonthPeriodLabel(monthKey),
      kind: isIncome ? 'income' : 'expense',
      typeLabel: isIncome ? 'Receita' : 'Despesa',
      category: entry.category || 'Outros',
      description: entry.notes ? `${entry.title} — ${entry.notes}` : entry.title,
      origin,
      amount: entry.amount,
    });
  }

  for (const bill of source.bills) {
    if (bill.status !== 'pending' || bill.amount <= 0) continue;
    const date = bill.dueDate || today;
    const monthKey = date.slice(0, 7);
    items.push({
      id: `bill-${bill.id}`,
      date,
      monthKey,
      periodLabel: formatMonthPeriodLabel(monthKey),
      kind: 'expense',
      typeLabel: 'Despesa',
      category: bill.category || 'Contas a Pagar',
      description: `${bill.title} (A vencer)`,
      origin: 'Conta a pagar',
      amount: bill.amount,
    });
  }

  for (const row of source.incomes) {
    if (row.amount <= 0) continue;
    const desc = row.name.trim() || 'Renda mensal';
    items.push({
      id: `inc-${row.id}`,
      date: today,
      monthKey: todayMonth,
      periodLabel: formatMonthPeriodLabel(todayMonth),
      kind: 'income',
      typeLabel: 'Receita',
      category: inferBudgetCategory(desc, 'Renda Familiar'),
      description: desc,
      origin: 'Orçamento mensal',
      amount: row.amount,
    });
  }

  for (const row of source.monthlyExpenses) {
    if (row.amount <= 0) continue;
    const desc = row.name.trim() || 'Despesa mensal';
    items.push({
      id: `exp-${row.id}`,
      date: today,
      monthKey: todayMonth,
      periodLabel: formatMonthPeriodLabel(todayMonth),
      kind: 'expense',
      typeLabel: 'Despesa',
      category: inferBudgetCategory(desc, 'Despesas Mensais'),
      description: desc,
      origin: 'Orçamento mensal',
      amount: row.amount,
    });
  }

  for (const row of source.annualExpenses) {
    if (row.amount <= 0) continue;
    const desc = row.name.trim() || 'Despesa anual';
    const monthlyPart = Number((row.amount / 12).toFixed(2));
    items.push({
      id: `ann-${row.id}`,
      date: today,
      monthKey: todayMonth,
      periodLabel: formatMonthPeriodLabel(todayMonth),
      kind: 'expense',
      typeLabel: 'Despesa',
      category: inferBudgetCategory(desc, 'Despesas Anuais'),
      description: `${desc} (Provisão mensal ÷12)`,
      origin: 'Orçamento anual',
      amount: monthlyPart,
    });
  }

  return items.sort((a, b) => b.date.localeCompare(a.date));
}

export function getAvailableReportCategories(
  movements: ReportMovement[],
  typeFilter: ReportTypeFilter = 'all'
): string[] {
  const set = new Set<string>();
  for (const item of movements) {
    if (typeFilter !== 'all' && item.kind !== typeFilter) continue;
    set.add(item.category);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

export function prepareReportData(
  source: ReportSourceData,
  options: ReportExportOptions
): PreparedReportData {
  const allMovements = buildReportMovements(source);
  const { startDate, endDate, label: periodTitle } = resolvePeriodRange(
    options.periodPreset,
    options.startDate,
    options.endDate
  );

  if (startDate && endDate && startDate > endDate) {
    throw new Error('A data inicial do período não pode ser maior que a data final.');
  }

  const categorySet = new Set(options.selectedCategories);

  const filtered = allMovements.filter((item) => {
    if (options.typeFilter !== 'all' && item.kind !== options.typeFilter) {
      return false;
    }
    if (startDate && item.date < startDate) return false;
    if (endDate && item.date > endDate) return false;
    if (categorySet.size > 0 && !categorySet.has(item.category)) return false;
    return true;
  });

  const totalIncome = filtered
    .filter((m) => m.kind === 'income')
    .reduce((acc, m) => acc + m.amount, 0);
  const totalExpense = filtered
    .filter((m) => m.kind === 'expense')
    .reduce((acc, m) => acc + m.amount, 0);
  const finalBalance = totalIncome - totalExpense;

  const periodMap = new Map<string, PeriodSummaryRow>();
  for (const item of filtered) {
    const existing = periodMap.get(item.monthKey) ?? {
      monthKey: item.monthKey,
      periodLabel: item.periodLabel,
      incomes: 0,
      expenses: 0,
      balance: 0,
      count: 0,
    };
    if (item.kind === 'income') {
      existing.incomes += item.amount;
    } else {
      existing.expenses += item.amount;
    }
    existing.balance = existing.incomes - existing.expenses;
    existing.count += 1;
    periodMap.set(item.monthKey, existing);
  }

  const periodSummaries = Array.from(periodMap.values()).sort((a, b) =>
    b.monthKey.localeCompare(a.monthKey)
  );

  const categoryMap = new Map<string, CategorySummaryRow>();
  for (const item of filtered) {
    const key = `${item.kind}:${item.category}`;
    const existing = categoryMap.get(key) ?? {
      category: item.category,
      kind: item.kind,
      typeLabel: item.typeLabel,
      count: 0,
      total: 0,
      sharePercent: 0,
    };
    existing.count += 1;
    existing.total += item.amount;
    categoryMap.set(key, existing);
  }

  const categorySummaries = Array.from(categoryMap.values())
    .map((row) => {
      const denom = row.kind === 'income' ? totalIncome : totalExpense;
      return {
        ...row,
        sharePercent: denom > 0 ? (row.total / denom) * 100 : 0,
      };
    })
    .sort((a, b) => b.total - a.total);

  const now = new Date();
  const generatedAtLabel = new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(now);

  return {
    familyName: source.familyName.trim() || 'Família',
    periodTitle,
    generatedAtLabel,
    movements: filtered,
    totalIncome,
    totalExpense,
    finalBalance,
    periodSummaries,
    categorySummaries,
  };
}

function buildSafeBaseFilename(familyName: string): string {
  const slug = (familyName || 'controle-financeiro-familiar')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const stamp = getLocalTodayIso();
  return `relatorio-${slug || 'financeiro'}-${stamp}`;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  // Atraso na revogação garante funcionamento confiável em navegadores Android
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 4000);
}

export function exportReportAsXlsx(report: PreparedReportData): string {
  const wb = XLSX.utils.book_new();

  // Aba 1: Movimentações (Receitas e Despesas em colunas organizadas)
  const movementRows: (string | number)[][] = [
    [
      'Data',
      'Período',
      'Tipo',
      'Categoria',
      'Descrição',
      'Origem',
      'Receita',
      'Despesa',
      'Valor Líquido',
    ],
  ];

  for (const item of report.movements) {
    const isInc = item.kind === 'income';
    movementRows.push([
      formatDateByRegion(item.date),
      item.periodLabel,
      item.typeLabel,
      item.category,
      item.description,
      item.origin,
      isInc ? Number(item.amount.toFixed(2)) : 0,
      !isInc ? Number(item.amount.toFixed(2)) : 0,
      Number((isInc ? item.amount : -item.amount).toFixed(2)),
    ]);
  }

  movementRows.push([]);
  movementRows.push([
    'TOTAL GERAL',
    report.periodTitle,
    '',
    '',
    `${report.movements.length} movimentações`,
    '',
    Number(report.totalIncome.toFixed(2)),
    Number(report.totalExpense.toFixed(2)),
    Number(report.finalBalance.toFixed(2)),
  ]);

  const wsMovements = XLSX.utils.aoa_to_sheet(movementRows);
  wsMovements['!cols'] = [
    { wch: 13 },
    { wch: 18 },
    { wch: 11 },
    { wch: 20 },
    { wch: 36 },
    { wch: 18 },
    { wch: 14 },
    { wch: 14 },
    { wch: 15 },
  ];
  XLSX.utils.book_append_sheet(wb, wsMovements, 'Movimentações');

  // Aba 2: Resumo por Categoria e Período
  const summaryRows: (string | number)[][] = [
    ['CONTROLE FINANCEIRO FAMILIAR', report.familyName],
    ['Período do Relatório', report.periodTitle],
    ['Gerado em', report.generatedAtLabel],
    [],
    ['RESUMO GERAL', 'Valor'],
    ['Total de Receitas', Number(report.totalIncome.toFixed(2))],
    ['Total de Despesas', Number(report.totalExpense.toFixed(2))],
    ['Saldo Final', Number(report.finalBalance.toFixed(2))],
    ['Situação', report.finalBalance >= 0 ? 'Superávit' : 'Déficit'],
    [],
    ['RESUMO POR PERÍODO', 'Receitas', 'Despesas', 'Saldo', 'Registros'],
    ...report.periodSummaries.map((p) => [
      p.periodLabel,
      Number(p.incomes.toFixed(2)),
      Number(p.expenses.toFixed(2)),
      Number(p.balance.toFixed(2)),
      p.count,
    ]),
    [],
    ['RESUMO POR CATEGORIA', 'Tipo', 'Registros', 'Total', '% no Tipo'],
    ...report.categorySummaries.map((c) => [
      c.category,
      c.typeLabel,
      c.count,
      Number(c.total.toFixed(2)),
      `${c.sharePercent.toFixed(1)}%`,
    ]),
  ];

  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  wsSummary['!cols'] = [
    { wch: 28 },
    { wch: 18 },
    { wch: 15 },
    { wch: 15 },
    { wch: 14 },
  ];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Resumo e Categorias');

  const arrayBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([arrayBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });

  const filename = `${buildSafeBaseFilename(report.familyName)}.xlsx`;
  triggerBlobDownload(blob, filename);
  return filename;
}

function escapeGoogleSheetsCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (
    str.includes(',') ||
    str.includes('"') ||
    str.includes('\n') ||
    str.includes('\r')
  ) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportReportAsGoogleSheetsCsv(report: PreparedReportData): string {
  const rows: (string | number)[][] = [
    [
      'Data',
      'Período',
      'Tipo',
      'Categoria',
      'Descrição',
      'Origem',
      'Receita',
      'Despesa',
      'Valor',
    ],
  ];

  for (const item of report.movements) {
    const isInc = item.kind === 'income';
    rows.push([
      formatDateByRegion(item.date),
      item.periodLabel,
      item.typeLabel,
      item.category,
      item.description,
      item.origin,
      isInc ? item.amount.toFixed(2) : '0.00',
      !isInc ? item.amount.toFixed(2) : '0.00',
      (isInc ? item.amount : -item.amount).toFixed(2),
    ]);
  }

  rows.push([
    'TOTAL',
    report.periodTitle,
    '',
    '',
    `${report.movements.length} movimentações`,
    '',
    report.totalIncome.toFixed(2),
    report.totalExpense.toFixed(2),
    report.finalBalance.toFixed(2),
  ]);

  const csvBody = rows
    .map((line) => line.map(escapeGoogleSheetsCsvCell).join(','))
    .join('\r\n');

  // BOM UTF-8 (\uFEFF) garante preservação total de acentos ao importar no Google Sheets
  const blob = new Blob(['\uFEFF' + csvBody], {
    type: 'text/csv;charset=utf-8;',
  });

  const filename = `${buildSafeBaseFilename(report.familyName)}-google-sheets.csv`;
  triggerBlobDownload(blob, filename);
  return filename;
}

export function exportReportAsPdf(
  report: PreparedReportData,
  includeCharts: boolean
): string {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;

  // Faixa de cabeçalho azul + índigo/roxo
  doc.setFillColor(37, 99, 235);
  doc.rect(0, 0, pageWidth, 32, 'F');
  doc.setFillColor(79, 70, 229);
  doc.rect(pageWidth * 0.52, 0, pageWidth * 0.48, 32, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('Controle Financeiro Familiar', margin, 13);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    `Relatório: ${report.familyName}  ·  ${report.periodTitle}`,
    margin,
    20.5
  );
  doc.setFontSize(8.5);
  doc.text(
    `Gerado em ${report.generatedAtLabel}  ·  ${report.movements.length} registros`,
    margin,
    26.5
  );

  // Cartões executivos: Receitas, Despesas, Saldo Final
  let cursorY = 39;
  const cardGap = 4;
  const cardWidth = (contentWidth - cardGap * 2) / 3;
  const cardHeight = 20;

  const kpis = [
    {
      label: 'Total de Receitas',
      value: formatBRL(report.totalIncome),
      bg: [236, 253, 245] as const,
      border: [167, 243, 208] as const,
      text: [4, 120, 87] as const,
    },
    {
      label: 'Total de Despesas',
      value: formatBRL(report.totalExpense),
      bg: [255, 241, 242] as const,
      border: [253, 164, 175] as const,
      text: [190, 18, 60] as const,
    },
    {
      label: 'Saldo Final',
      value: formatBRL(report.finalBalance),
      bg:
        report.finalBalance >= 0
          ? ([239, 246, 255] as const)
          : ([255, 241, 242] as const),
      border:
        report.finalBalance >= 0
          ? ([191, 219, 254] as const)
          : ([253, 164, 175] as const),
      text:
        report.finalBalance >= 0
          ? ([30, 64, 175] as const)
          : ([190, 18, 60] as const),
    },
  ];

  kpis.forEach((kpi, idx) => {
    const x = margin + idx * (cardWidth + cardGap);
    doc.setFillColor(kpi.bg[0], kpi.bg[1], kpi.bg[2]);
    doc.setDrawColor(kpi.border[0], kpi.border[1], kpi.border[2]);
    doc.roundedRect(x, cursorY, cardWidth, cardHeight, 3, 3, 'FD');

    doc.setTextColor(71, 85, 105);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text(kpi.label, x + 3.5, cursorY + 6.5);

    doc.setTextColor(kpi.text[0], kpi.text[1], kpi.text[2]);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.text(kpi.value, x + 3.5, cursorY + 14.5);
  });

  cursorY += cardHeight + 7;

  // Gráficos vetoriais opcionais no PDF
  if (includeCharts) {
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    const topCats = report.categorySummaries.slice(0, 5);
    const chartBoxHeight = 28 + Math.max(1, topCats.length) * 6.5;

    doc.roundedRect(margin, cursorY, contentWidth, chartBoxHeight, 3, 3, 'FD');

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text('Gráfico Resumo: Receitas vs. Despesas e Principais Categorias', margin + 4, cursorY + 6.5);

    const maxFlow = Math.max(1, report.totalIncome, report.totalExpense);
    const barTrackX = margin + 36;
    const barTrackW = contentWidth - 78;

    // Barra Receitas
    const incBarW = Math.max(2, (report.totalIncome / maxFlow) * barTrackW);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(51, 65, 85);
    doc.text('Receitas', margin + 4, cursorY + 13.5);
    doc.setFillColor(226, 232, 240);
    doc.roundedRect(barTrackX, cursorY + 10.2, barTrackW, 4, 1.5, 1.5, 'F');
    doc.setFillColor(5, 150, 105);
    doc.roundedRect(barTrackX, cursorY + 10.2, incBarW, 4, 1.5, 1.5, 'F');
    doc.setTextColor(4, 120, 87);
    doc.text(formatBRL(report.totalIncome), pageWidth - margin - 4, cursorY + 13.5, {
      align: 'right',
    });

    // Barra Despesas
    const expBarW = Math.max(2, (report.totalExpense / maxFlow) * barTrackW);
    doc.setTextColor(51, 65, 85);
    doc.text('Despesas', margin + 4, cursorY + 19.5);
    doc.setFillColor(226, 232, 240);
    doc.roundedRect(barTrackX, cursorY + 16.2, barTrackW, 4, 1.5, 1.5, 'F');
    doc.setFillColor(225, 29, 72);
    doc.roundedRect(barTrackX, cursorY + 16.2, expBarW, 4, 1.5, 1.5, 'F');
    doc.setTextColor(190, 18, 60);
    doc.text(formatBRL(report.totalExpense), pageWidth - margin - 4, cursorY + 19.5, {
      align: 'right',
    });

    // Sub-gráfico de categorias
    const maxCat = Math.max(1, ...topCats.map((c) => c.total));
    let catY = cursorY + 26.5;
    topCats.forEach((cat) => {
      const catBarW = Math.max(2, (cat.total / maxCat) * barTrackW);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(51, 65, 85);
      const shortCat =
        cat.category.length > 19 ? `${cat.category.slice(0, 18)}…` : cat.category;
      doc.text(shortCat, margin + 4, catY);

      doc.setFillColor(226, 232, 240);
      doc.roundedRect(barTrackX, catY - 2.8, barTrackW, 3.2, 1, 1, 'F');
      if (cat.kind === 'income') {
        doc.setFillColor(37, 99, 235);
      } else {
        doc.setFillColor(124, 58, 237);
      }
      doc.roundedRect(barTrackX, catY - 2.8, catBarW, 3.2, 1, 1, 'F');

      doc.setTextColor(15, 23, 42);
      doc.text(
        `${formatBRL(cat.total)} (${cat.sharePercent.toFixed(0)}%)`,
        pageWidth - margin - 4,
        catY,
        { align: 'right' }
      );
      catY += 6.2;
    });

    cursorY += chartBoxHeight + 7;
  }

  // Tabela 1: Resumo por Período
  if (report.periodSummaries.length > 0) {
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text('Resumo por Período', margin, cursorY);

    autoTable(doc, {
      startY: cursorY + 2.5,
      margin: { left: margin, right: margin },
      head: [['Período', 'Receitas', 'Despesas', 'Saldo', 'Movimentações']],
      body: report.periodSummaries.map((p) => [
        p.periodLabel,
        formatBRL(p.incomes),
        formatBRL(p.expenses),
        formatBRL(p.balance),
        String(p.count),
      ]),
      styles: { fontSize: 8.5, cellPadding: 2.4 },
      headStyles: { fillColor: [37, 99, 235], textColor: 255, fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      columnStyles: {
        1: { halign: 'right' },
        2: { halign: 'right' },
        3: { halign: 'right', fontStyle: 'bold' },
        4: { halign: 'center' },
      },
    });

    const lastY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY;
    cursorY = (lastY ?? cursorY + 24) + 7;
  }

  // Tabela 2: Resumo por Categoria
  if (report.categorySummaries.length > 0) {
    if (cursorY > pageHeight - 45) {
      doc.addPage();
      cursorY = 18;
    }
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text('Resumo por Categoria', margin, cursorY);

    autoTable(doc, {
      startY: cursorY + 2.5,
      margin: { left: margin, right: margin },
      head: [['Categoria', 'Tipo', 'Registros', 'Total', '% no Tipo']],
      body: report.categorySummaries.map((c) => [
        c.category,
        c.typeLabel,
        String(c.count),
        formatBRL(c.total),
        `${c.sharePercent.toFixed(1)}%`,
      ]),
      styles: { fontSize: 8.5, cellPadding: 2.4 },
      headStyles: { fillColor: [79, 70, 229], textColor: 255, fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      columnStyles: {
        2: { halign: 'center' },
        3: { halign: 'right', fontStyle: 'bold' },
        4: { halign: 'right' },
      },
    });

    const lastY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY;
    cursorY = (lastY ?? cursorY + 24) + 7;
  }

  // Tabela 3: Movimentações Detalhadas (ordenadas por período)
  if (cursorY > pageHeight - 45) {
    doc.addPage();
    cursorY = 18;
  }
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('Detalhamento das Movimentações por Período', margin, cursorY);

  autoTable(doc, {
    startY: cursorY + 2.5,
    margin: { left: margin, right: margin },
    head: [['Data', 'Período', 'Tipo', 'Categoria', 'Descrição', 'Valor']],
    body: report.movements.map((m) => [
      formatDateByRegion(m.date),
      m.periodLabel,
      m.typeLabel,
      m.category,
      m.description,
      `${m.kind === 'income' ? '+' : '-'} ${formatBRL(m.amount)}`,
    ]),
    styles: { fontSize: 8, cellPadding: 2.2 },
    headStyles: { fillColor: [30, 41, 59], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { cellWidth: 20 },
      1: { cellWidth: 28 },
      2: { cellWidth: 18 },
      3: { cellWidth: 28 },
      5: { halign: 'right', fontStyle: 'bold', cellWidth: 28 },
    },
  });

  // Rodapé em todas as páginas
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Controle Financeiro Familiar · ${report.familyName}`,
      margin,
      pageHeight - 8
    );
    doc.text(
      `Página ${i} de ${pageCount}`,
      pageWidth - margin,
      pageHeight - 8,
      { align: 'right' }
    );
  }

  const blob = doc.output('blob');
  const filename = `${buildSafeBaseFilename(report.familyName)}.pdf`;
  triggerBlobDownload(blob, filename);
  return filename;
}

export function runSmartReportExport(
  source: ReportSourceData,
  options: ReportExportOptions
): { filename: string; count: number } {
  const prepared = prepareReportData(source, options);
  if (prepared.movements.length === 0) {
    throw new Error(
      'Nenhuma movimentação encontrada para os filtros selecionados. Ajuste o período, o tipo ou as categorias.'
    );
  }

  let filename = '';
  if (options.format === 'xlsx') {
    filename = exportReportAsXlsx(prepared);
  } else if (options.format === 'csv') {
    filename = exportReportAsGoogleSheetsCsv(prepared);
  } else {
    filename = exportReportAsPdf(prepared, options.includePdfCharts);
  }

  return { filename, count: prepared.movements.length };
}
