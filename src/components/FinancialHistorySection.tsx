import { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  BookmarkCheck,
  ChevronDown,
  ChevronUp,
  History,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useActionFeedback } from '../hooks/useActionFeedback';
import { useTweenedNumber } from '../hooks/useTweenedNumber';
import {
  ColorBlindMode,
  HistoryEntry,
  HistoryEntryType,
  MonthlySnapshot,
} from '../types/finance';
import {
  formatDateByRegion,
  formatMaskedMoney,
  getActiveLocaleConfig,
  parseCurrencyInput,
  sanitizeDecimalInput,
} from '../utils/formatters';

interface FinancialHistorySectionProps {
  history: HistoryEntry[];
  snapshots: MonthlySnapshot[];
  familyName: string;
  totalIncome: number;
  totalMonthlyExpense: number;
  totalAnnualExpense: number;
  annualMonthlyAverage: number;
  monthlyBalance: number;
  colorBlindMode: ColorBlindMode;
  hideFinancialValues?: boolean;
  reduceMotion?: boolean;
  simplifiedLanguage?: boolean;
  hapticFeedback?: boolean;
  onAddHistoryEntry: (
    entry: Omit<HistoryEntry, 'id'>
  ) => Promise<boolean | void> | boolean | void;
  onDeleteHistoryEntry: (id: string) => Promise<void> | void;
  onSaveSnapshot: (label: string) => Promise<boolean | void> | boolean | void;
  onDeleteSnapshot: (id: string) => Promise<void> | void;
}

type HistoryFilter = 'all' | HistoryEntryType;
type HistorySortField = 'date' | 'amount';

function getEntryTypeLabels(
  simplified: boolean
): Record<HistoryEntryType, string> {
  return simplified
    ? {
        income: 'Dinheiro que entrou',
        expense: 'Gasto',
        bill: 'Conta paga',
        goal: 'Guardado em meta',
      }
    : {
        income: 'Receita',
        expense: 'Despesa',
        bill: 'Conta quitada',
        goal: 'Aporte em meta',
      };
}

const HISTORY_CATEGORIES = [
  'Salário / Renda',
  'Moradia',
  'Alimentação',
  'Transporte',
  'Saúde',
  'Contas a Pagar',
  'Metas Financeiras',
  'Educação',
  'Lazer',
  'Outros',
];

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function getDefaultMonthLabel(): string {
  const cfg = getActiveLocaleConfig();
  const formatted = new Intl.DateTimeFormat(cfg.intlLocale, {
    month: 'long',
    year: 'numeric',
  }).format(new Date());
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

function formatDiffBRL(diff: number, hidden: boolean): string {
  if (hidden) return formatMaskedMoney(diff, true);
  if (Math.abs(diff) < 0.01) return 'igual';
  const sign = diff > 0 ? '+' : '-';
  return `${sign} ${formatMaskedMoney(Math.abs(diff), false)}`;
}

export function FinancialHistorySection({
  history,
  snapshots,
  familyName,
  totalIncome,
  totalMonthlyExpense,
  annualMonthlyAverage,
  monthlyBalance,
  colorBlindMode,
  hideFinancialValues = false,
  reduceMotion = false,
  simplifiedLanguage = true,
  hapticFeedback = false,
  onAddHistoryEntry,
  onDeleteHistoryEntry,
  onSaveSnapshot,
  onDeleteSnapshot,
}: FinancialHistorySectionProps) {
  const { triggerSuccess, getFeedbackClass } = useActionFeedback(hapticFeedback);
  const entryTypeLabels = getEntryTypeLabels(simplifiedLanguage);
  const currencySymbol = getActiveLocaleConfig().currencySymbol;
  const [snapshotLabel, setSnapshotLabel] = useState(getDefaultMonthLabel);
  const [savingSnapshot, setSavingSnapshot] = useState(false);
  const [expandedSnapshotId, setExpandedSnapshotId] = useState<string | null>(
    null
  );

  const [title, setTitle] = useState('');
  const [type, setType] = useState<HistoryEntryType>('expense');
  const [category, setCategory] = useState('Alimentação');
  const [rawAmount, setRawAmount] = useState('');
  const [date, setDate] = useState(getTodayIso);
  const [notes, setNotes] = useState('');
  const [submittingEntry, setSubmittingEntry] = useState(false);

  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortField, setSortField] = useState<HistorySortField>('date');
  const [sortAsc, setSortAsc] = useState(false);

  const barColors =
    colorBlindMode === 'protanopia' || colorBlindMode === 'deuteranopia'
      ? { income: '#0072B2', expense: '#D97706' }
      : colorBlindMode === 'tritanopia'
        ? { income: '#0F766E', expense: '#B91C1C' }
        : colorBlindMode === 'achromatopsia'
          ? { income: '#64748B', expense: '#94A3B8' }
          : { income: '#059669', expense: '#DC2626' };

  const totals = useMemo(() => {
    const incomes = history
      .filter((h) => h.type === 'income')
      .reduce((acc, h) => acc + h.amount, 0);
    const outflows = history
      .filter((h) => h.type === 'expense' || h.type === 'bill')
      .reduce((acc, h) => acc + h.amount, 0);
    const goalDeposits = history
      .filter((h) => h.type === 'goal')
      .reduce((acc, h) => acc + h.amount, 0);
    return { incomes, outflows, goalDeposits };
  }, [history]);

  const tweenDisabled = reduceMotion || hideFinancialValues;
  const animatedHistoryIncomes = useTweenedNumber(totals.incomes, {
    disabled: tweenDisabled,
  });
  const animatedHistoryOutflows = useTweenedNumber(totals.outflows, {
    disabled: tweenDisabled,
  });
  const animatedHistoryGoals = useTweenedNumber(totals.goalDeposits, {
    disabled: tweenDisabled,
  });

  const filteredHistory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return history
      .filter((item) => {
        if (filter !== 'all' && item.type !== filter) return false;
        if (
          q &&
          !item.title.toLowerCase().includes(q) &&
          !item.category.toLowerCase().includes(q) &&
          !item.notes.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortField === 'amount') {
          return sortAsc ? a.amount - b.amount : b.amount - a.amount;
        }
        return sortAsc
          ? a.date.localeCompare(b.date)
          : b.date.localeCompare(a.date);
      });
  }, [history, filter, searchQuery, sortField, sortAsc]);

  const snapshotMax = useMemo(() => {
    if (snapshots.length === 0) return 1;
    return Math.max(
      1,
      ...snapshots.map((s) => Math.max(s.totalIncome, s.totalMonthlyExpense))
    );
  }, [snapshots]);

  const handleSortToggle = (field: HistorySortField) => {
    if (sortField === field) {
      setSortAsc((prev) => !prev);
    } else {
      setSortField(field);
      setSortAsc(false);
    }
  };

  const handleSaveSnapshotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const label = snapshotLabel.trim() || getDefaultMonthLabel();
    setSavingSnapshot(true);
    try {
      const ok = await onSaveSnapshot(label);
      if (ok !== false) {
        triggerSuccess('save-snapshot');
      }
    } finally {
      setSavingSnapshot(false);
    }
  };

  const handleAddEntrySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseCurrencyInput(rawAmount);
    if (!title.trim() || amount <= 0 || !date) return;

    setSubmittingEntry(true);
    try {
      const ok = await onAddHistoryEntry({
        title: title.trim(),
        category,
        type,
        amount,
        date,
        notes: notes.trim(),
      });
      if (ok !== false) {
        triggerSuccess('add-entry');
        setTitle('');
        setRawAmount('');
        setNotes('');
      }
    } finally {
      setSubmittingEntry(false);
    }
  };

  return (
    <section
      id="historico-financeiro"
      aria-label="Histórico Financeiro"
      className="space-y-6 scroll-mt-24"
    >
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            Histórico da Família
          </h2>
          <p className="simplified-hide text-sm text-slate-600 dark:text-slate-300 mt-0.5">
            Clique em qualquer mês salvo para comparar com hoje, ou clique nos cartões de resumo para filtrar a lista.
          </p>
        </div>
      </div>

      {/* Resumo dos Meses Salvos (Clicáveis para Comparar) */}
      <article className="surface-3d rounded-3xl p-5 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-slate-200/80 dark:border-slate-700/80">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Resumo dos Meses Salvos ({snapshots.length})
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              Orçamento atual de{' '}
              <strong className="text-slate-900 dark:text-white">
                {familyName.trim() || 'sua família'}
              </strong>
              : {simplifiedLanguage ? 'Entra' : 'Receitas'}{' '}
              <span className="font-tabular font-semibold text-slate-900 dark:text-white">
                {formatMaskedMoney(totalIncome, hideFinancialValues)}
              </span>{' '}
              · {simplifiedLanguage ? 'Sai' : 'Despesas'}{' '}
              <span className="font-tabular font-semibold text-slate-900 dark:text-white">
                {formatMaskedMoney(totalMonthlyExpense, hideFinancialValues)}
              </span>{' '}
              ·{' '}
              {simplifiedLanguage
                ? 'Sobra'
                : monthlyBalance >= 0
                  ? 'Superávit'
                  : 'Déficit'}{' '}
              <span
                className={`font-tabular font-bold ${
                  monthlyBalance >= 0
                    ? 'status-surplus-text'
                    : 'status-deficit-text'
                }`}
              >
                {formatMaskedMoney(monthlyBalance, hideFinancialValues)}
              </span>{' '}
              ({simplifiedLanguage ? 'Guardar p/ o ano' : 'Provisão anual'}:{' '}
              {formatMaskedMoney(annualMonthlyAverage, hideFinancialValues)}/mês)
            </p>
          </div>

          <form
            onSubmit={(e) => void handleSaveSnapshotSubmit(e)}
            className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0"
          >
            <input
              type="text"
              value={snapshotLabel}
              onChange={(e) => setSnapshotLabel(e.target.value)}
              aria-label="Nome do mês para salvar"
              placeholder="Ex.: Novembro 2026"
              className="input-3d-well w-full sm:w-48 h-10 px-3 text-xs text-slate-900 dark:text-white rounded-xl placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={savingSnapshot}
              className={`btn-3d-dark h-10 px-4 inline-flex items-center gap-1.5 text-xs font-semibold text-white rounded-xl disabled:opacity-50 whitespace-nowrap shrink-0 ${getFeedbackClass(
                'save-snapshot'
              )}`}
            >
              <BookmarkCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {simplifiedLanguage
                  ? 'Guardar resumo deste mês'
                  : 'Registrar fechamento mensal'}
              </span>
            </button>
          </form>
        </div>

        {snapshots.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
            Nenhum mês salvo ainda. Clique em &ldquo;
            {simplifiedLanguage
              ? 'Guardar resumo deste mês'
              : 'Registrar fechamento mensal'}
            &rdquo; para fotografar os números de hoje e comparar nos próximos meses.
          </p>
        ) : (
          <div className="space-y-3">
            {snapshots.slice(0, 6).map((snap) => {
              const incPct = Math.max(
                snap.totalIncome > 0 ? 3 : 0,
                Math.min(100, (snap.totalIncome / snapshotMax) * 100)
              );
              const expPct = Math.max(
                snap.totalMonthlyExpense > 0 ? 3 : 0,
                Math.min(100, (snap.totalMonthlyExpense / snapshotMax) * 100)
              );
              const isSurplus = snap.monthlyBalance >= 0;
              const isExpanded = expandedSnapshotId === snap.id;

              const incomeDiff = totalIncome - snap.totalIncome;
              const expenseDiff = totalMonthlyExpense - snap.totalMonthlyExpense;
              const balanceDiff = monthlyBalance - snap.monthlyBalance;

              return (
                <div
                  key={snap.id}
                  className="py-2.5 border-b border-slate-200/70 dark:border-slate-700/70 last:border-b-0 last:pb-0 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedSnapshotId((prev) =>
                          prev === snap.id ? null : snap.id
                        )
                      }
                      aria-expanded={isExpanded}
                      className="flex items-center gap-2 min-w-0 text-left hover:text-blue-700 dark:hover:text-sky-400 transition-colors cursor-pointer"
                    >
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4 text-blue-700 dark:text-sky-400 shrink-0" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0" aria-hidden="true" />
                      )}
                      <span className="font-bold text-slate-900 dark:text-white">
                        {snap.label}
                      </span>
                      <span className="text-slate-400 dark:text-slate-500" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-slate-600 dark:text-slate-300 truncate">
                        {snap.familyName}
                      </span>
                      <span className="text-[11px] font-semibold text-blue-700 dark:text-sky-400 hidden sm:inline">
                        ({isExpanded ? 'Ocultar comparação' : 'Comparar com hoje'})
                      </span>
                    </button>

                    <div className="flex items-center gap-3 shrink-0 font-tabular">
                      <span
                        className={`font-bold ${
                          isSurplus
                            ? 'status-surplus-text'
                            : 'status-deficit-text'
                        }`}
                      >
                        {simplifiedLanguage
                          ? 'Saldo'
                          : isSurplus
                            ? 'Superávit'
                            : 'Déficit'}
                        : {formatMaskedMoney(snap.monthlyBalance, hideFinancialValues)}
                      </span>
                      <button
                        type="button"
                        onClick={() => void onDeleteSnapshot(snap.id)}
                        aria-label={`Excluir mês salvo ${snap.label}`}
                        title="Excluir mês salvo"
                        className="h-7 w-7 inline-flex items-center justify-center text-slate-400 dark:text-slate-500 hover:text-red-600 dark:hover:text-rose-400 hover:bg-red-50 dark:hover:bg-rose-950/60 rounded-lg transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                        <span>{simplifiedLanguage ? 'Renda' : 'Receitas'}</span>
                        <span className="font-tabular font-semibold text-slate-900 dark:text-white">
                          {formatMaskedMoney(snap.totalIncome, hideFinancialValues)}
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800/80 overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${incPct}%`,
                            backgroundColor: barColors.income,
                          }}
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                        <span>
                          {simplifiedLanguage ? 'Gastos do mês' : 'Despesas mensais'}
                        </span>
                        <span className="font-tabular font-semibold text-slate-900 dark:text-white">
                          {formatMaskedMoney(snap.totalMonthlyExpense, hideFinancialValues)}
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800/80 overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${expPct}%`,
                            backgroundColor: barColors.expense,
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="pt-2.5 mt-1 border-t border-slate-200/70 dark:border-slate-700/70 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs bg-slate-50/70 dark:bg-slate-900/75 rounded-2xl p-3">
                      <div>
                        <span className="text-slate-500 dark:text-slate-400 block">
                          {simplifiedLanguage
                            ? `Diferença na Renda (hoje vs ${snap.label})`
                            : `Variação de Receitas (hoje vs ${snap.label})`}
                        </span>
                        <strong
                          className={`font-tabular ${
                            incomeDiff >= 0
                              ? 'status-surplus-text'
                              : 'status-deficit-text'
                          }`}
                        >
                          {formatDiffBRL(incomeDiff, hideFinancialValues)}
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-500 dark:text-slate-400 block">
                          {simplifiedLanguage
                            ? 'Diferença nos Gastos'
                            : 'Variação de Despesas'}
                        </span>
                        <strong
                          className={`font-tabular ${
                            expenseDiff <= 0
                              ? 'status-surplus-text'
                              : 'status-deficit-text'
                          }`}
                        >
                          {formatDiffBRL(expenseDiff, hideFinancialValues)}
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-500 dark:text-slate-400 block">
                          {simplifiedLanguage
                            ? 'Diferença na Sobra'
                            : 'Variação de Resultado'}
                        </span>
                        <strong
                          className={`font-tabular ${
                            balanceDiff >= 0
                              ? 'status-surplus-text'
                              : 'status-deficit-text'
                          }`}
                        >
                          {formatDiffBRL(balanceDiff, hideFinancialValues)}
                        </strong>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </article>

      {/* KPIs Clicáveis do Histórico */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() =>
            setFilter((prev) => (prev === 'income' ? 'all' : 'income'))
          }
          aria-pressed={filter === 'income'}
          className={`surface-3d-surplus rounded-2xl p-4 space-y-1 text-left cursor-pointer ${
            filter === 'income' ? 'ring-2 ring-emerald-600 dark:ring-emerald-400' : ''
          }`}
        >
          <span className="block text-xs font-semibold status-surplus-text">
            {simplifiedLanguage
              ? 'Dinheiro que entrou'
              : 'Receitas Registradas'}
          </span>
          <p className="text-2xl font-bold font-tabular status-surplus-text">
            {formatMaskedMoney(animatedHistoryIncomes, hideFinancialValues)}
          </p>
        </button>

        <button
          type="button"
          onClick={() =>
            setFilter((prev) => (prev === 'expense' ? 'all' : 'expense'))
          }
          aria-pressed={filter === 'expense'}
          className={`surface-3d-interactive rounded-2xl p-4 space-y-1 text-left cursor-pointer ${
            filter === 'expense' ? 'ring-2 ring-blue-600 dark:ring-sky-400' : ''
          }`}
        >
          <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
            {simplifiedLanguage
              ? 'Gastos e Contas Pagas'
              : 'Despesas e Contas Quitadas'}
          </span>
          <p className="text-2xl font-bold font-tabular text-slate-900 dark:text-white">
            {formatMaskedMoney(animatedHistoryOutflows, hideFinancialValues)}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setFilter((prev) => (prev === 'goal' ? 'all' : 'goal'))}
          aria-pressed={filter === 'goal'}
          className={`surface-3d-interactive rounded-2xl p-4 space-y-1 text-left cursor-pointer ${
            filter === 'goal' ? 'ring-2 ring-blue-600 dark:ring-sky-400' : ''
          }`}
        >
          <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
            {simplifiedLanguage ? 'Guardado em Metas' : 'Aportes em Metas'}
          </span>
          <p className="text-2xl font-bold font-tabular text-slate-900 dark:text-white">
            {formatMaskedMoney(animatedHistoryGoals, hideFinancialValues)}
          </p>
        </button>
      </div>

      {/* Formulário de Nova Movimentação */}
      <form
        onSubmit={(e) => void handleAddEntrySubmit(e)}
        className="surface-3d rounded-3xl p-5 space-y-4"
      >
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          Anotar entrada ou gasto avulso
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
          <div className="lg:col-span-4 space-y-1">
            <label
              htmlFor="hist-title"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Descrição
            </label>
            <input
              id="hist-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex.: Compra supermercado, Bônus"
              className="input-3d-well w-full h-10 px-3 text-sm text-slate-900 dark:text-white rounded-xl placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
            />
          </div>

          <div className="lg:col-span-2 space-y-1">
            <label
              htmlFor="hist-type"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Tipo
            </label>
            <select
              id="hist-type"
              value={type}
              onChange={(e) => setType(e.target.value as HistoryEntryType)}
              className="input-3d-well w-full h-10 px-3 text-sm text-slate-900 dark:text-white rounded-xl focus:outline-none"
            >
              <option value="expense">
                {simplifiedLanguage ? 'Gasto' : 'Despesa'}
              </option>
              <option value="income">
                {simplifiedLanguage ? 'Entrada' : 'Receita'}
              </option>
              <option value="bill">
                {simplifiedLanguage ? 'Conta paga' : 'Conta quitada'}
              </option>
              <option value="goal">
                {simplifiedLanguage ? 'Guardado em meta' : 'Aporte em meta'}
              </option>
            </select>
          </div>

          <div className="lg:col-span-2 space-y-1">
            <label
              htmlFor="hist-category"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Categoria
            </label>
            <select
              id="hist-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="input-3d-well w-full h-10 px-3 text-sm text-slate-900 dark:text-white rounded-xl focus:outline-none"
            >
              {HISTORY_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2 space-y-1">
            <label
              htmlFor="hist-amount"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Valor ({currencySymbol})
            </label>
            <input
              id="hist-amount"
              type="text"
              inputMode="decimal"
              value={rawAmount}
              onChange={(e) =>
                setRawAmount(sanitizeDecimalInput(e.target.value))
              }
              placeholder="0,00"
              className="input-3d-well w-full h-10 px-3 text-sm font-tabular text-slate-900 dark:text-white rounded-xl placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
            />
          </div>

          <div className="lg:col-span-2 space-y-1">
            <label
              htmlFor="hist-date"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Data
            </label>
            <input
              id="hist-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="input-3d-well w-full h-10 px-3 text-sm font-tabular text-slate-900 dark:text-white rounded-xl focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            aria-label="Observação opcional"
            placeholder="Observação opcional (ex.: parcela 2/6, PIX)"
            className="input-3d-well flex-1 min-w-0 h-10 px-3 text-xs text-slate-900 dark:text-white rounded-xl placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
          />

          <button
            type="submit"
            disabled={
              submittingEntry ||
              !title.trim() ||
              parseCurrencyInput(rawAmount) <= 0
            }
            className={`btn-3d-dark h-10 px-4 inline-flex items-center justify-center gap-2 text-xs sm:text-sm font-semibold text-white rounded-xl disabled:opacity-45 disabled:pointer-events-none whitespace-nowrap shrink-0 ${getFeedbackClass(
              'add-entry'
            )}`}
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Registrar lançamento</span>
          </button>
        </div>
      </form>

      {/* Tabela de Lançamentos */}
      <div className="surface-3d rounded-3xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200/80 dark:border-slate-700/80 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div
            role="tablist"
            aria-label="Filtrar histórico financeiro"
            className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900/90 rounded-xl border border-slate-200/80 dark:border-slate-700/80"
          >
            {(
              [
                { id: 'all', label: 'Todos' },
                {
                  id: 'income',
                  label: simplifiedLanguage ? 'Entradas' : 'Receitas',
                },
                {
                  id: 'expense',
                  label: simplifiedLanguage ? 'Gastos' : 'Despesas',
                },
                { id: 'bill', label: 'Contas' },
                { id: 'goal', label: 'Metas' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={filter === tab.id}
                onClick={() => setFilter(tab.id)}
                className={`h-8 px-3 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                  filter === tab.id
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-[0_2px_0_#cbd5e1] dark:shadow-[0_2px_0_#020617]'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-64">
            <Search
              className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar descrição ou nota..."
              aria-label="Buscar no histórico financeiro"
              className="input-3d-well w-full h-9 pl-9 pr-3 text-xs text-slate-900 dark:text-white rounded-xl placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
            />
          </div>
        </div>

        {filteredHistory.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <History
              className="w-8 h-8 text-slate-400 dark:text-slate-500 mx-auto"
              aria-hidden="true"
            />
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              {history.length === 0
                ? 'Nenhuma movimentação registrada ainda'
                : 'Nenhum registro encontrado para este filtro'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              {history.length === 0
                ? 'Pagamentos em Contas do Mês, valores guardados em Metas e anotações manuais aparecem automaticamente aqui.'
                : 'Altere o filtro selecionado ou limpe o campo de busca.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/80 dark:border-slate-700/80 text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-50/70 dark:bg-slate-900/75">
                  <th className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => handleSortToggle('date')}
                      className="inline-flex items-center gap-1 hover:text-blue-700 dark:hover:text-sky-400"
                    >
                      <span>Data</span>
                      <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="py-3 px-4">Descrição</th>
                  <th className="py-3 px-4">Tipo</th>
                  <th className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => handleSortToggle('amount')}
                      className="inline-flex items-center gap-1 hover:text-blue-700 dark:hover:text-sky-400"
                    >
                      <span>Valor</span>
                      <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-700/60 text-sm">
                {filteredHistory.map((item) => {
                  const isIncome = item.type === 'income';
                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/45 transition-colors"
                    >
                      <td className="py-3 px-4 font-tabular text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {formatDateByRegion(item.date)}
                      </td>

                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {item.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {item.category}
                          {item.notes ? ` · ${item.notes}` : ''}
                        </p>
                      </td>

                      <td className="py-3 px-4 text-xs whitespace-nowrap">
                        <span
                          className={`font-semibold ${
                            isIncome
                              ? 'status-surplus-text'
                              : item.type === 'goal'
                                ? 'text-slate-900 dark:text-white'
                                : 'text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {entryTypeLabels[item.type]}
                        </span>
                      </td>

                      <td
                        className={`py-3 px-4 text-right font-tabular font-bold whitespace-nowrap ${
                          isIncome ? 'status-surplus-text' : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {isIncome && !hideFinancialValues ? '+ ' : ''}
                        {formatMaskedMoney(item.amount, hideFinancialValues)}
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => void onDeleteHistoryEntry(item.id)}
                          aria-label={`Excluir lançamento ${item.title}`}
                          title="Excluir lançamento"
                          className="h-8 w-8 inline-flex items-center justify-center text-slate-400 dark:text-slate-500 hover:text-red-600 dark:hover:text-rose-400 hover:bg-red-50 dark:hover:bg-rose-950/60 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
