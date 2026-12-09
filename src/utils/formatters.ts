import { ColorBlindMode, LocaleRegion } from '../types/finance';

export interface LocaleRegionConfig {
  id: LocaleRegion;
  label: string;
  countryHint: string;
  intlLocale: string;
  currency: 'BRL' | 'EUR' | 'USD';
  currencySymbol: string;
  speechLang: string;
  spokenCurrencyPlural: string;
}

export const LOCALE_REGION_OPTIONS: LocaleRegionConfig[] = [
  {
    id: 'pt-BR',
    label: 'Português (Brasil)',
    countryHint: 'Brasil · Real (R$)',
    intlLocale: 'pt-BR',
    currency: 'BRL',
    currencySymbol: 'R$',
    speechLang: 'pt-BR',
    spokenCurrencyPlural: 'reais',
  },
  {
    id: 'pt-PT',
    label: 'Português (Portugal)',
    countryHint: 'Portugal · Euro (€)',
    intlLocale: 'pt-PT',
    currency: 'EUR',
    currencySymbol: '€',
    speechLang: 'pt-PT',
    spokenCurrencyPlural: 'euros',
  },
  {
    id: 'en-US',
    label: 'English (US)',
    countryHint: 'Estados Unidos · Dólar ($)',
    intlLocale: 'en-US',
    currency: 'USD',
    currencySymbol: '$',
    speechLang: 'en-US',
    spokenCurrencyPlural: 'dollars',
  },
  {
    id: 'es-ES',
    label: 'Español (España)',
    countryHint: 'Espanha · Euro (€)',
    intlLocale: 'es-ES',
    currency: 'EUR',
    currencySymbol: '€',
    speechLang: 'es-ES',
    spokenCurrencyPlural: 'euros',
  },
];

let activeRegionConfig: LocaleRegionConfig = LOCALE_REGION_OPTIONS[0];

export function setActiveLocaleRegion(region: LocaleRegion): void {
  const found = LOCALE_REGION_OPTIONS.find((opt) => opt.id === region);
  if (found) {
    activeRegionConfig = found;
  }
}

export function getActiveLocaleConfig(): LocaleRegionConfig {
  return activeRegionConfig;
}

export const COLORBLIND_PATTERN_LABELS = [
  'Sólido',
  'Listras diagonais',
  'Pontilhado',
  'Linhas horizontais',
  'Listras invertidas',
  'Linhas verticais',
];

export const CHART_PALETTE = [
  '#2563EB', // Cobalt
  '#DC2626', // Crimson
  '#D97706', // Amber
  '#059669', // Emerald
  '#7C3AED', // Violet
  '#0891B2', // Cyan
  '#DB2777', // Rose
  '#4F46E5', // Indigo
  '#65A30D', // Olive Lime
  '#EA580C', // Burnt Orange
  '#0D9488', // Teal
  '#475569', // Slate
];

// Paleta Okabe-Ito adaptada (segura para Protanopia e Deuteranopia)
const PROTANOPIA_DEUTERANOPIA_PALETTE = [
  '#0072B2', // Azul forte
  '#D97706', // Âmbar/Laranja
  '#0284C7', // Azul celeste
  '#C2410C', // Vermelho-alaranjado escuro
  '#0F766E', // Verde-azulado
  '#7E22CE', // Roxo
  '#4338CA', // Índigo
  '#334155', // Ardósia
  '#0369A1', // Azul petróleo
  '#A16207', // Ocre escuro
];

// Paleta segura para Tritanopia (evita confusão azul/amarelo)
const TRITANOPIA_PALETTE = [
  '#B91C1C', // Carmesim
  '#0F766E', // Turquesa escuro
  '#9D174D', // Magenta
  '#1E40AF', // Azul marinho
  '#047857', // Verde esmeralda escuro
  '#BE123C', // Rosa escuro
  '#0E7490', // Ciano escuro
  '#334155', // Ardósia
  '#881337', // Vinho
  '#115E59', // Verde petróleo
];

// Paleta monocromática de alto contraste (Acromatopsia)
const ACHROMATOPSIA_PALETTE = [
  '#0F172A',
  '#334155',
  '#475569',
  '#64748B',
  '#1E293B',
  '#52525B',
  '#27272A',
  '#3F3F46',
];

export function getChartPalette(mode: ColorBlindMode = 'none'): string[] {
  switch (mode) {
    case 'protanopia':
    case 'deuteranopia':
      return PROTANOPIA_DEUTERANOPIA_PALETTE;
    case 'tritanopia':
      return TRITANOPIA_PALETTE;
    case 'achromatopsia':
      return ACHROMATOPSIA_PALETTE;
    default:
      return CHART_PALETTE;
  }
}

export function parseCurrencyInput(raw: string): number {
  if (!raw || !raw.trim()) return 0;

  let cleaned = raw.replace(/[^\d.,-]/g, '').trim();
  if (!cleaned) return 0;

  const hasComma = cleaned.includes(',');
  const hasDot = cleaned.includes('.');

  if (hasComma && hasDot) {
    const lastComma = cleaned.lastIndexOf(',');
    const lastDot = cleaned.lastIndexOf('.');
    if (lastComma > lastDot) {
      cleaned = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      cleaned = cleaned.replace(/,/g, '');
    }
  } else if (hasComma) {
    cleaned = cleaned.replace(',', '.');
  } else if (hasDot) {
    const parts = cleaned.split('.');
    if (parts.length > 2) {
      cleaned = parts.join('');
    } else if (parts.length === 2 && parts[1].length === 3 && parts[0].length >= 1) {
      cleaned = parts.join('');
    }
  }

  const parsed = Number.parseFloat(cleaned);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return parsed;
}

export function sanitizeDecimalInput(value: string): string {
  return value.replace(/[^\d.,]/g, '');
}

export function formatBRL(value: number, regionOverride?: LocaleRegion): string {
  const cfg = regionOverride
    ? LOCALE_REGION_OPTIONS.find((r) => r.id === regionOverride) ?? activeRegionConfig
    : activeRegionConfig;

  return new Intl.NumberFormat(cfg.intlLocale, {
    style: 'currency',
    currency: cfg.currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(value) ? value : 0);
}

export function formatMaskedMoney(
  value: number,
  hidden: boolean,
  regionOverride?: LocaleRegion
): string {
  if (!hidden) return formatBRL(value, regionOverride);
  const cfg = regionOverride
    ? LOCALE_REGION_OPTIONS.find((r) => r.id === regionOverride) ?? activeRegionConfig
    : activeRegionConfig;
  return `${cfg.currencySymbol} •••••`;
}

export function sanitizeNotificationValues(message: string): string {
  return message
    .replace(/(R\$|€|\$)\s?-?\d[\d.,]*/gi, '$1 •••')
    .replace(/\b\d{1,3}(\.\d{3})*,\d{2}\b/g, '•••');
}

export function formatNumberInput(value: number): string {
  if (!Number.isFinite(value) || value === 0) return '';
  return value.toLocaleString(activeRegionConfig.intlLocale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatPercent(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `${safe.toLocaleString(activeRegionConfig.intlLocale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}%`;
}

export function formatDateByRegion(iso: string): string {
  if (!iso || !iso.includes('-')) return iso || '—';
  const [y, m, d] = iso.split('-');
  if (!y || !m || !d) return iso;
  if (activeRegionConfig.id === 'en-US') {
    return `${m}/${d}/${y}`;
  }
  return `${d}/${m}/${y}`;
}

export function formatCsvNumber(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return safe.toFixed(2).replace('.', ',');
}
