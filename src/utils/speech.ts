import { ComputedFinancialRow } from '../types/finance';
import { getActiveLocaleConfig } from './formatters';

export interface SpeechCaptionEvent {
  text: string;
  active: boolean;
}

type CaptionListener = (event: SpeechCaptionEvent) => void;
const captionListeners = new Set<CaptionListener>();

export function subscribeSpeechCaption(listener: CaptionListener): () => void {
  captionListeners.add(listener);
  return () => {
    captionListeners.delete(listener);
  };
}

function emitCaption(text: string, active: boolean): void {
  captionListeners.forEach((listener) => listener({ text, active }));
}

export function isSpeechSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

export function stopSpeech(): void {
  emitCaption('', false);
  if (!isSpeechSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore browser speech synthesis errors
  }
}

export function speakPtBr(
  text: string,
  options?: { onStart?: () => void; onEnd?: () => void; lang?: string }
): boolean {
  if (!text.trim()) return false;

  const cfg = getActiveLocaleConfig();
  const targetLang = options?.lang ?? cfg.speechLang;

  // Always emit caption even if browser speech synthesis is unavailable or muted
  emitCaption(text, true);

  if (!isSpeechSupported()) {
    options?.onStart?.();
    window.setTimeout(() => {
      emitCaption(text, false);
      options?.onEnd?.();
    }, Math.min(6000, Math.max(2200, text.length * 48)));
    return false;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = targetLang;
    utterance.rate = 1.0;
    utterance.pitch = 1.0;

    const voices = window.speechSynthesis.getVoices();
    const langPrefix = targetLang.toLowerCase().split('-')[0];
    const matchedVoice =
      voices.find((v) => v.lang.toLowerCase() === targetLang.toLowerCase()) ??
      voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix));
    if (matchedVoice) {
      utterance.voice = matchedVoice;
    }

    utterance.onstart = () => {
      emitCaption(text, true);
      options?.onStart?.();
    };
    utterance.onend = () => {
      emitCaption(text, false);
      options?.onEnd?.();
    };
    utterance.onerror = () => {
      emitCaption(text, false);
      options?.onEnd?.();
    };

    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    emitCaption(text, false);
    options?.onEnd?.();
    return false;
  }
}

function formatSpokenMoney(value: number): string {
  const cfg = getActiveLocaleConfig();
  const abs = Math.abs(value);
  const formatted = abs.toLocaleString(cfg.intlLocale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${value < 0 ? 'menos ' : ''}${formatted} ${cfg.spokenCurrencyPlural}`;
}

export function buildBudgetSpeechSummary(params: {
  familyName: string;
  totalIncome: number;
  totalMonthlyExpense: number;
  totalAnnualExpense: number;
  annualMonthlyAverage: number;
  monthlyBalance: number;
  simplifiedLanguage?: boolean;
}): string {
  const simplified = params.simplifiedLanguage ?? true;
  const family = params.familyName.trim() || 'Família sem nome';
  const withAnnual = params.monthlyBalance - params.annualMonthlyAverage;

  if (simplified) {
    const status =
      params.monthlyBalance >= 0
        ? `Sobra no mês de ${formatSpokenMoney(params.monthlyBalance)}`
        : `Falta no mês de ${formatSpokenMoney(Math.abs(params.monthlyBalance))}`;

    return [
      `Resumo de ${family}.`,
      `Tudo que entra por mês: ${formatSpokenMoney(params.totalIncome)}.`,
      `Gastos do mês: ${formatSpokenMoney(params.totalMonthlyExpense)}.`,
      `Gastos do ano: ${formatSpokenMoney(params.totalAnnualExpense)}, ou ${formatSpokenMoney(params.annualMonthlyAverage)} guardados por mês.`,
      `${status}.`,
      `Já descontando a reserva para contas do ano, ficam ${formatSpokenMoney(withAnnual)}.`,
    ].join(' ');
  }

  const status =
    params.monthlyBalance >= 0
      ? `Superávit mensal de ${formatSpokenMoney(params.monthlyBalance)}`
      : `Déficit mensal de ${formatSpokenMoney(Math.abs(params.monthlyBalance))}`;

  return [
    `Resumo financeiro de ${family}.`,
    `Receita total mensal: ${formatSpokenMoney(params.totalIncome)}.`,
    `Despesas mensais: ${formatSpokenMoney(params.totalMonthlyExpense)}.`,
    `Despesas anuais: ${formatSpokenMoney(params.totalAnnualExpense)}, equivalendo a ${formatSpokenMoney(params.annualMonthlyAverage)} por mês.`,
    `${status}.`,
    `Considerando a provisão anual dividida por 12, o saldo projetado é de ${formatSpokenMoney(withAnnual)}.`,
  ].join(' ');
}

export function buildDetailsSpeechSummary(params: {
  incomes: ComputedFinancialRow[];
  monthlyExpenses: ComputedFinancialRow[];
  annualExpenses: ComputedFinancialRow[];
  simplifiedLanguage?: boolean;
}): string {
  const simplified = params.simplifiedLanguage ?? true;
  const formatList = (label: string, rows: ComputedFinancialRow[]) => {
    const active = rows.filter((r) => r.amount > 0);
    if (active.length === 0) return `${label}: nenhum valor cadastrado.`;
    const itemsText = active
      .map(
        (r) =>
          `${r.name.trim() || 'Item sem nome'}, ${formatSpokenMoney(r.amount)}, ${r.percentage.toFixed(1).replace('.', ',')} por cento`
      )
      .join('; ');
    return `${label}: ${itemsText}.`;
  };

  return [
    formatList(simplified ? 'Dinheiro que entra' : 'Fontes de receita', params.incomes),
    formatList(simplified ? 'Gastos do mês' : 'Despesas mensais', params.monthlyExpenses),
    formatList(simplified ? 'Gastos do ano' : 'Despesas anuais', params.annualExpenses),
  ].join(' ');
}
