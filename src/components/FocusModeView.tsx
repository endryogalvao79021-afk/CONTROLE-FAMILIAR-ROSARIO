import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUpRight,
  CalendarDays,
  Eye,
  EyeOff,
  Focus,
  LogOut,
  Plus,
  Volume2,
  X,
} from 'lucide-react';
import { useActionFeedback } from '../hooks/useActionFeedback';
import { useTweenedNumber } from '../hooks/useTweenedNumber';
import {
  BillPayable,
  HistoryEntry,
  HistoryEntryType,
} from '../types/finance';
import { getLocalTodayIso } from '../utils/billReminders';
import {
  formatBRL,
  formatDateByRegion,
  formatMaskedMoney,
  getActiveLocaleConfig,
  parseCurrencyInput,
  sanitizeDecimalInput,
} from '../utils/formatters';
import { speakPtBr } from '../utils/speech';

interface FocusModeViewProps {
  familyName: string;
  totalIncome: number;
  totalExpense: number;
  currentBalance: number;
  history: HistoryEntry[];
  bills: BillPayable[];
  hideFinancialValues?: boolean;
  hideHomeBalance?: boolean;
  reduceMotion?: boolean;
  voiceReadout?: boolean;
  hapticFeedback?: boolean;
  onToggleHideHomeBalance: () => void;
  onToggleGlobalPrivacy: () => void;
  onExitFocusMode: () => void;
  onQuickAddTransaction: (payload: {
    kind: 'income' | 'expense';
    title: string;
    category: string;
    amount: number;
    date: string;
  }) => Promise<boolean> | boolean;
}

const INCOME_CATEGORIES = ['Salário / Renda', 'Renda Extra', 'Outros'];
const EXPENSE_CATEGORIES = [
  'Alimentação',
  'Moradia',
  'Transporte',
  'Saúde',
  'Educação',
  'Lazer',
  'Outros',
];

function getTypeLabel(type: HistoryEntryType): string {
  switch (type) {
    case 'income':
      return 'Receita';
    case 'expense':
      return 'Despesa';
    case 'bill':
      return 'Conta paga';
    case 'goal':
      return 'Meta';
  }
}

export function FocusModeView({
  familyName,
  totalIncome,
  totalExpense,
  currentBalance,
  history,
  bills,
  hideFinancialValues = false,
  hideHomeBalance = false,
  reduceMotion = false,
  voiceReadout = false,
  hapticFeedback = false,
  onToggleHideHomeBalance,
  onToggleGlobalPrivacy,
  onExitFocusMode,
  onQuickAddTransaction,
}: FocusModeViewProps) {
  const { triggerSuccess, getFeedbackClass } = useActionFeedback(hapticFeedback);
  const today = getLocalTodayIso();
  const currencySymbol = getActiveLocaleConfig().currencySymbol;

  const [formKind, setFormKind] = useState<'income' | 'expense' | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Alimentação');
  const [rawAmount, setRawAmount] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isGlobalHidden = hideFinancialValues;
  const isBalanceMasked = isGlobalHidden || hideHomeBalance;

  const animatedBalance = useTweenedNumber(currentBalance, {
    disabled: reduceMotion || isBalanceMasked,
  });
  const animatedIncome = useTweenedNumber(totalIncome, {
    disabled: reduceMotion || isGlobalHidden,
  });
  const animatedExpense = useTweenedNumber(totalExpense, {
    disabled: reduceMotion || isGlobalHidden,
  });

  const dailySummary = useMemo(() => {
    const todayEntries = history.filter((item) => item.date === today);
    const todayIncome = todayEntries
      .filter((item) => item.type === 'income')
      .reduce((acc, item) => acc + item.amount, 0);
    const todayExpense = todayEntries
      .filter((item) => item.type === 'expense' || item.type === 'bill')
      .reduce((acc, item) => acc + item.amount, 0);
    const billsDueToday = bills.filter(
      (bill) => bill.status === 'pending' && bill.dueDate === today
    );

    return {
      entriesCount: todayEntries.length,
      todayIncome,
      todayExpense,
      todayNet: todayIncome - todayExpense,
      billsDueTodayCount: billsDueToday.length,
      billsDueTodayTotal: billsDueToday.reduce((acc, b) => acc + b.amount, 0),
    };
  }, [history, bills, today]);

  const recentMovements = useMemo(
    () =>
      history
        .slice()
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 8),
    [history]
  );

  const openForm = (kind: 'income' | 'expense') => {
    setFormKind((prev) => {
      if (prev === kind) return null;
      setCategory(kind === 'income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]);
      setTitle('');
      setRawAmount('');
      return kind;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formKind) return;
    const amount = parseCurrencyInput(rawAmount);
    if (!title.trim() || amount <= 0) return;

    setSubmitting(true);
    try {
      const ok = await onQuickAddTransaction({
        kind: formKind,
        title: title.trim(),
        category,
        amount,
        date: today,
      });
      if (ok) {
        triggerSuccess('focus-save');
        setTitle('');
        setRawAmount('');
        setFormKind(null);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSpeakBalance = () => {
    if (isBalanceMasked) {
      speakPtBr('O saldo atual está oculto por privacidade.');
      return;
    }
    speakPtBr(
      `Modo de foco. Saldo atual: ${formatBRL(
        currentBalance
      )}. Total de receitas: ${formatBRL(
        totalIncome
      )}. Total de despesas: ${formatBRL(totalExpense)}.`
    );
  };

  return (
    <section
      id="modo-de-foco"
      aria-label="Modo de Foco financeiro"
      className={`space-y-5 max-w-4xl mx-auto ${
        reduceMotion ? '' : 'animate-tab-enter'
      }`}
    >
      {/* Indicador visual do Modo de Foco + Saída rápida */}
      <div
        role="status"
        className="surface-3d rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 border-indigo-200/90 dark:border-violet-500/40"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-600 text-white inline-flex items-center justify-center shrink-0">
            <Focus className="w-4 h-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-extrabold text-slate-950 dark:text-white">
              Modo de Foco ativado
            </p>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
              Exibindo apenas o essencial para o controle diário · {familyName || 'Família'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onExitFocusMode}
          className="btn-3d-light h-9 px-3.5 rounded-xl inline-flex items-center gap-1.5 text-xs font-bold text-indigo-700 dark:text-violet-300 whitespace-nowrap shrink-0"
        >
          <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Sair do Modo de Foco</span>
        </button>
      </div>

      {/* Saldo Atual + Total de Receitas + Total de Despesas */}
      <div className="surface-hero-glass rounded-3xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-700 dark:text-violet-300">
              Saldo atual
            </span>
            <p
              className={`text-3xl sm:text-4xl font-extrabold font-tabular tracking-tight ${
                currentBalance >= 0
                  ? 'text-slate-950 dark:text-white'
                  : 'status-deficit-text'
              }`}
            >
              {formatMaskedMoney(animatedBalance, isBalanceMasked)}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={
                isGlobalHidden ? onToggleGlobalPrivacy : onToggleHideHomeBalance
              }
              aria-label={isBalanceMasked ? 'Mostrar saldo' : 'Ocultar saldo'}
              className="btn-3d-light h-9 px-3 rounded-xl inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap"
            >
              {isBalanceMasked ? (
                <>
                  <EyeOff className="w-4 h-4" aria-hidden="true" />
                  <span>Mostrar</span>
                </>
              ) : (
                <>
                  <Eye className="w-4 h-4" aria-hidden="true" />
                  <span>Ocultar</span>
                </>
              )}
            </button>

            {voiceReadout && (
              <button
                type="button"
                onClick={handleSpeakBalance}
                aria-label="Ouvir saldo atual em voz alta"
                className="btn-3d-light h-9 px-3 rounded-xl inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 dark:text-sky-300 whitespace-nowrap"
              >
                <Volume2 className="w-4 h-4" aria-hidden="true" />
                <span>Ouvir</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="surface-3d-surplus rounded-2xl p-4 flex items-center justify-between gap-3">
            <div>
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Total de receitas
              </span>
              <p className="text-xl sm:text-2xl font-extrabold font-tabular status-surplus-text mt-0.5">
                {formatMaskedMoney(animatedIncome, isGlobalHidden)}
              </p>
            </div>
            <ArrowUpRight
              className="w-6 h-6 status-surplus-text shrink-0"
              aria-hidden="true"
            />
          </div>

          <div className="surface-3d-deficit rounded-2xl p-4 flex items-center justify-between gap-3">
            <div>
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Total de despesas
              </span>
              <p className="text-xl sm:text-2xl font-extrabold font-tabular status-deficit-text mt-0.5">
                {formatMaskedMoney(animatedExpense, isGlobalHidden)}
              </p>
            </div>
            <ArrowDown
              className="w-6 h-6 status-deficit-text shrink-0"
              aria-hidden="true"
            />
          </div>
        </div>

        {/* Botões Principais: Adicionar Receita & Adicionar Despesa */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => openForm('income')}
            aria-expanded={formKind === 'income'}
            className="btn-3d-dark h-11 px-4 rounded-2xl inline-flex items-center justify-center gap-2 text-xs sm:text-sm font-bold text-white whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Adicionar receita</span>
          </button>

          <button
            type="button"
            onClick={() => openForm('expense')}
            aria-expanded={formKind === 'expense'}
            className="btn-3d-light h-11 px-4 rounded-2xl inline-flex items-center justify-center gap-2 text-xs sm:text-sm font-bold text-rose-700 dark:text-rose-300 whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Adicionar despesa</span>
          </button>
        </div>

        {/* Formulário Direto de Receita ou Despesa */}
        {formKind && (
          <form
            onSubmit={(e) => void handleSubmit(e)}
            className="animate-menu-reveal pt-4 border-t border-indigo-200/70 dark:border-slate-700/80 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-950 dark:text-white">
                {formKind === 'income' ? 'Nova receita' : 'Nova despesa'}
              </h3>
              <button
                type="button"
                data-compact-btn="true"
                onClick={() => setFormKind(null)}
                aria-label="Fechar formulário"
                className="btn-3d-light h-8 w-8 rounded-lg inline-flex items-center justify-center text-slate-500 dark:text-slate-300"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  formKind === 'income'
                    ? 'Ex.: Salário, Freelance'
                    : 'Ex.: Mercado, Farmácia'
                }
                aria-label="Descrição"
                className="input-3d-well sm:col-span-5 h-10 px-3 text-xs sm:text-sm text-slate-900 dark:text-white rounded-xl focus:outline-none"
              />

              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                aria-label="Categoria"
                className="input-3d-well sm:col-span-3 h-10 px-3 text-xs sm:text-sm text-slate-900 dark:text-white rounded-xl focus:outline-none"
              >
                {(formKind === 'income'
                  ? INCOME_CATEGORIES
                  : EXPENSE_CATEGORIES
                ).map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <input
                type="text"
                inputMode="decimal"
                value={rawAmount}
                onChange={(e) => setRawAmount(sanitizeDecimalInput(e.target.value))}
                placeholder={`Valor (${currencySymbol})`}
                aria-label="Valor"
                className="input-3d-well sm:col-span-2 h-10 px-3 text-xs sm:text-sm font-tabular text-slate-900 dark:text-white rounded-xl focus:outline-none"
              />

              <button
                type="submit"
                disabled={
                  submitting || !title.trim() || parseCurrencyInput(rawAmount) <= 0
                }
                className={`btn-3d-dark sm:col-span-2 h-10 px-4 rounded-xl text-xs font-bold text-white disabled:opacity-45 disabled:pointer-events-none whitespace-nowrap ${getFeedbackClass(
                  'focus-save'
                )}`}
              >
                Salvar
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Resumo Financeiro do Dia */}
      <article className="surface-3d rounded-3xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="inline-flex items-center gap-2 text-sm sm:text-base font-bold text-slate-950 dark:text-white">
            <CalendarDays
              className="w-4 h-4 text-indigo-600 dark:text-violet-300 shrink-0"
              aria-hidden="true"
            />
            <span>Resumo financeiro do dia</span>
          </h3>
          <span className="text-xs font-tabular text-slate-500 dark:text-slate-400">
            {formatDateByRegion(today)}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="p-3 rounded-2xl bg-slate-50/90 dark:bg-slate-900/75 border border-slate-200/80 dark:border-slate-700/80">
            <span className="block text-slate-500 dark:text-slate-400">
              Receitas hoje
            </span>
            <strong className="font-tabular text-sm status-surplus-text">
              {formatMaskedMoney(dailySummary.todayIncome, isGlobalHidden)}
            </strong>
          </div>

          <div className="p-3 rounded-2xl bg-slate-50/90 dark:bg-slate-900/75 border border-slate-200/80 dark:border-slate-700/80">
            <span className="block text-slate-500 dark:text-slate-400">
              Despesas hoje
            </span>
            <strong className="font-tabular text-sm status-deficit-text">
              {formatMaskedMoney(dailySummary.todayExpense, isGlobalHidden)}
            </strong>
          </div>

          <div className="p-3 rounded-2xl bg-slate-50/90 dark:bg-slate-900/75 border border-slate-200/80 dark:border-slate-700/80">
            <span className="block text-slate-500 dark:text-slate-400">
              Saldo do dia
            </span>
            <strong
              className={`font-tabular text-sm ${
                dailySummary.todayNet >= 0
                  ? 'text-indigo-700 dark:text-sky-300'
                  : 'status-deficit-text'
              }`}
            >
              {formatMaskedMoney(dailySummary.todayNet, isGlobalHidden)}
            </strong>
          </div>

          <div className="p-3 rounded-2xl bg-slate-50/90 dark:bg-slate-900/75 border border-slate-200/80 dark:border-slate-700/80">
            <span className="block text-slate-500 dark:text-slate-400">
              Contas hoje
            </span>
            <strong className="font-tabular text-sm text-slate-950 dark:text-white">
              {dailySummary.billsDueTodayCount > 0
                ? `${dailySummary.billsDueTodayCount} (${formatMaskedMoney(
                    dailySummary.billsDueTodayTotal,
                    isGlobalHidden
                  )})`
                : 'Nenhuma'}
            </strong>
          </div>
        </div>
      </article>

      {/* Lista das Últimas Movimentações */}
      <article className="surface-3d rounded-3xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm sm:text-base font-bold text-slate-950 dark:text-white">
            Últimas movimentações
          </h3>
          <span className="text-xs font-tabular text-slate-500 dark:text-slate-400">
            {recentMovements.length}{' '}
            {recentMovements.length === 1 ? 'registro' : 'registros'}
          </span>
        </div>

        {recentMovements.length === 0 ? (
          <p className="text-xs text-slate-600 dark:text-slate-300 py-3">
            Nenhuma movimentação registrada ainda. Use os botões &ldquo;Adicionar receita&rdquo; ou &ldquo;Adicionar despesa&rdquo; acima para lançar o movimento de hoje.
          </p>
        ) : (
          <ul className="divide-y divide-slate-200/75 dark:divide-slate-700/75">
            {recentMovements.map((item) => {
              const isIncome = item.type === 'income';
              return (
                <li
                  key={item.id}
                  className="py-2.5 flex items-center justify-between gap-3 text-xs sm:text-sm"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-950 dark:text-white truncate">
                      {item.title}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-tabular">
                      {formatDateByRegion(item.date)} · {item.category} ·{' '}
                      {getTypeLabel(item.type)}
                    </p>
                  </div>
                  <span
                    className={`font-bold font-tabular whitespace-nowrap shrink-0 ${
                      isIncome ? 'status-surplus-text' : 'status-deficit-text'
                    }`}
                  >
                    {isIncome ? '+ ' : '- '}
                    {formatMaskedMoney(item.amount, isGlobalHidden)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </article>
    </section>
  );
}
