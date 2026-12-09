import { ComputedFinancialRow } from '../types/finance';
import { formatCsvNumber, formatPercent } from './formatters';

function escapeCsvCell(value: string): string {
  const stringVal = String(value ?? '');
  if (stringVal.includes(';') || stringVal.includes('"') || stringVal.includes('\n')) {
    return `"${stringVal.replace(/"/g, '""')}"`;
  }
  return stringVal;
}

function toCsvLine(cells: string[]): string {
  return cells.map(escapeCsvCell).join(';');
}

export interface ExportCsvParams {
  familyName: string;
  incomes: ComputedFinancialRow[];
  totalIncome: number;
  monthlyExpenses: ComputedFinancialRow[];
  totalMonthlyExpense: number;
  annualExpenses: ComputedFinancialRow[];
  totalAnnualExpense: number;
  annualMonthlyAverage: number;
  monthlyBalance: number;
}

export function exportFamilyBudgetCsv(params: ExportCsvParams): void {
  const {
    familyName,
    incomes,
    totalIncome,
    monthlyExpenses,
    totalMonthlyExpense,
    annualExpenses,
    totalAnnualExpense,
    annualMonthlyAverage,
    monthlyBalance,
  } = params;

  const lines: string[] = [];

  lines.push(toCsvLine(['CONTROLE FINANCEIRO FAMILIAR', familyName || 'Simulação Familiar', '']));
  lines.push(toCsvLine(['', '', '']));

  // Bloco 1 — Renda Familiar
  lines.push(toCsvLine(['BLOCO 1 - RENDA FAMILIAR', 'Valor Mensal (R$)', 'Percentual (%)']));
  if (incomes.length === 0) {
    lines.push(toCsvLine(['Sem fontes cadastradas', formatCsvNumber(0), formatPercent(0)]));
  } else {
    for (const item of incomes) {
      lines.push(
        toCsvLine([
          item.name.trim() || 'Fonte sem nome',
          formatCsvNumber(item.amount),
          formatPercent(item.percentage),
        ])
      );
    }
  }
  lines.push(
    toCsvLine([
      'TOTAL RENDA FAMILIAR',
      formatCsvNumber(totalIncome),
      formatPercent(totalIncome > 0 ? 100 : 0),
    ])
  );

  lines.push(toCsvLine(['', '', '']));

  // Bloco 2.1 — Despesas Mensais
  lines.push(toCsvLine(['BLOCO 2.1 - DESPESAS MENSAIS', 'Valor Mensal (R$)', 'Percentual (%)']));
  if (monthlyExpenses.length === 0) {
    lines.push(toCsvLine(['Sem despesas mensais cadastradas', formatCsvNumber(0), formatPercent(0)]));
  } else {
    for (const item of monthlyExpenses) {
      lines.push(
        toCsvLine([
          item.name.trim() || 'Despesa sem nome',
          formatCsvNumber(item.amount),
          formatPercent(item.percentage),
        ])
      );
    }
  }
  lines.push(
    toCsvLine([
      'TOTAL DESPESAS MENSAIS',
      formatCsvNumber(totalMonthlyExpense),
      formatPercent(totalMonthlyExpense > 0 ? 100 : 0),
    ])
  );

  lines.push(toCsvLine(['', '', '']));

  // Bloco 2.2 — Despesas Anuais
  lines.push(toCsvLine(['BLOCO 2.2 - DESPESAS ANUAIS', 'Valor Anual (R$)', 'Percentual (%)']));
  if (annualExpenses.length === 0) {
    lines.push(toCsvLine(['Sem despesas anuais cadastradas', formatCsvNumber(0), formatPercent(0)]));
  } else {
    for (const item of annualExpenses) {
      lines.push(
        toCsvLine([
          item.name.trim() || 'Despesa anual sem nome',
          formatCsvNumber(item.amount),
          formatPercent(item.percentage),
        ])
      );
    }
  }
  lines.push(
    toCsvLine([
      'TOTAL DESPESAS ANUAIS',
      formatCsvNumber(totalAnnualExpense),
      formatPercent(totalAnnualExpense > 0 ? 100 : 0),
    ])
  );
  lines.push(
    toCsvLine([
      'MÉDIA MENSAL DAS DESPESAS ANUAIS (Total / 12)',
      formatCsvNumber(annualMonthlyAverage),
      '',
    ])
  );

  lines.push(toCsvLine(['', '', '']));

  // Resumo Financeiro
  lines.push(toCsvLine(['RESUMO FINANCEIRO MENSAL', 'Valor (R$)', 'Situação']));
  lines.push(toCsvLine(['Renda Total Mensal', formatCsvNumber(totalIncome), '']));
  lines.push(toCsvLine(['Total de Despesas Mensais', formatCsvNumber(totalMonthlyExpense), '']));
  lines.push(toCsvLine(['Total de Despesas Anuais', formatCsvNumber(totalAnnualExpense), '']));
  lines.push(toCsvLine(['Equivalente Mensal Anual (Total / 12)', formatCsvNumber(annualMonthlyAverage), '']));
  lines.push(
    toCsvLine([
      'Saldo Mensal (Renda - Despesas Mensais)',
      formatCsvNumber(monthlyBalance),
      monthlyBalance >= 0 ? 'Superávit' : 'Déficit',
    ])
  );

  const csvContent = '\uFEFF' + lines.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const safeFileName = (familyName || 'controle-financeiro-familiar')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `${safeFileName || 'controle-financeiro'}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
