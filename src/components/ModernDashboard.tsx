import { useId, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  BookmarkCheck,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Focus,
  History,
  PencilLine,
  PiggyBank,
  Plus,
  SlidersHorizontal,
  Target,
  TrendingDown,
  TrendingUp,
  Volume2,
} from 'lucide-react';
import { useActionFeedback } from '../hooks/useActionFeedback';
import { useTweenedNumber } from '../hooks/useTweenedNumber';
import {
  BillPayable,
  BlockType,
  ColorBlindMode,
  ComputedFinancialRow,
  FinancialGoal,
  HistoryEntry,
  MonthlySnapshot,
  WorkspaceTab,
} from '../types/finance';
import { getLocalTodayIso } from '../utils/billReminders';
import {
  formatBRL,
  formatDateByRegion,
  formatMaskedMoney,
  formatPercent,
  getActiveLocaleConfig,
  parseCurrencyInput,
  sanitizeDecimalInput,
} from '../utils/formatters';
import { speakPtBr } from '../utils/speech';
import { HeroWalletIllustration } from './ThemeIllustrations';

interface ModernDashboardProps {
  familyName: string;
  totalIncome: number;
  totalMonthlyExpense: number;
  totalAnnualExpense: number;
  annualMonthlyAverage: number;
  monthlyBalance: number;
  incomes: ComputedFinancialRow[];
  monthlyExpenses: ComputedFinancialRow[];
  bills: BillPayable[];
  goals: FinancialGoal[];
  history: HistoryEntry[];
  snapshots: MonthlySnapshot[];
  colorBlindMode: ColorBlindMode;
  rosarioTheme?: boolean;
  reduceMotion?: boolean;
  hideFinancialValues?: boolean;
  hideHomeBalance?: boolean;
  onToggleHideHomeBalance?: () => void;
  onToggleGlobalPrivacy?: () => void;
  voiceReadout?: boolean;
  iconDescriptions?: boolean;
  simplifiedLanguage?: boolean;
  hapticFeedback?: boolean;
  onToggleFocusMode?: () => void;
  onNavigateTab: (tab: WorkspaceTab, sectionId?: string) => void;
  onUpdateBudgetRow: (
    block: BlockType,
    id: string,
    field: 'name' | 'rawAmount',
    value: string
  ) => void;
  onQuickAddBudgetRow: (
    block: BlockType,
    name: string,
    rawAmount: string
  ) => boolean | void;
  onQuickAddBill: (
    bill: Omit<BillPayable, 'id' | 'status' | 'paidAt'>
  ) => Promise<boolean | void> | boolean | void;
  onToggleBillPaid: (id: string) => Promise<void> | void;
  onContributeGoal: (
    id: string,
    amount: number
  ) => Promise<boolean | void> | boolean | void;
  onSaveSnapshot: (label: string) => Promise<boolean | void> | boolean | void;
}

type QuickAddKind = 'income' | 'monthlyExpense' | 'bill';

function getCurrentMonthPtBr(): string {
  const cfg = getActiveLocaleConfig();
  const name = new Intl.DateTimeFormat(cfg.intlLocale, { month: 'long' }).format(
    new Date()
  );
  return name.charAt(0).toUpperCase() + name.slice(1);
}

function getCurrentMonthYearLabel(): string {
  const cfg = getActiveLocaleConfig();
  const formatted = new Intl.DateTimeFormat(cfg.intlLocale, {
    month: 'long',
    year: 'numeric',
  }).format(new Date());
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export function ModernDashboard({
  familyName,
  totalIncome,
  totalMonthlyExpense,
  totalAnnualExpense,
  annualMonthlyAverage,
  monthlyBalance,
  incomes,
  monthlyExpenses,
  bills,
  goals,
  history,
  snapshots,
  colorBlindMode,
  rosarioTheme = false,
  reduceMotion = false,
  hideFinancialValues = false,
  hideHomeBalance = false,
  onToggleHideHomeBalance,
  onToggleGlobalPrivacy,
  voiceReadout = false,
  iconDescriptions = false,
  simplifiedLanguage = true,
  hapticFeedback = false,
  onToggleFocusMode,
  onNavigateTab,
  onUpdateBudgetRow,
  onQuickAddBudgetRow,
  onQuickAddBill,
  onToggleBillPaid,
  onContributeGoal,
  onSaveSnapshot,
}: ModernDashboardProps) {
  const { triggerSuccess, getFeedbackClass } = useActionFeedback(hapticFeedback);
  const [localHideValues, setLocalHideValues] = useState(false);
  const [includeAnnualInHero, setIncludeAnnualInHero] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickKind, setQuickKind] = useState<QuickAddKind>('monthlyExpense');
  const [quickName, setQuickName] = useState('');
  const [quickAmount, setQuickAmount] = useState('');
  const [quickDueDate, setQuickDueDate] = useState(getLocalTodayIso);

  const [expandedCard, setExpandedCard] = useState<'income' | 'expense' | null>(
    null
  );
  const [activeDonutSegment, setActiveDonutSegment] = useState<
    'expense' | 'savings' | null
  >(null);
  const [cutPercent, setCutPercent] = useState(0);
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);
  const [walletBounce, setWalletBounce] = useState(false);

  const uid = useId().replace(/:/g, '');
  const today = getLocalTodayIso();
  const currentMonth = getCurrentMonthPtBr();
  const projectedBalance = monthlyBalance - annualMonthlyAverage;
  const heroValue = includeAnnualInHero ? projectedBalance : monthlyBalance;
  const isSurplus = heroValue >= 0;

  const isGlobalHidden = hideFinancialValues;
  const isHeroMasked = isGlobalHidden || hideHomeBalance || localHideValues;

  const simulatedExpense = totalMonthlyExpense * (1 - cutPercent / 100);
  const simulatedSavedPerMonth = totalMonthlyExpense - simulatedExpense;
  const simulatedBalance = monthlyBalance + simulatedSavedPerMonth;

  const animatedHeroValue = useTweenedNumber(heroValue, {
    disabled: reduceMotion || isHeroMasked,
  });
  const animatedTotalIncome = useTweenedNumber(totalIncome, {
    disabled: reduceMotion || isGlobalHidden,
  });
  const animatedTotalExpense = useTweenedNumber(totalMonthlyExpense, {
    disabled: reduceMotion || isGlobalHidden,
  });
  const animatedSimulatedExpense = useTweenedNumber(simulatedExpense, {
    disabled: reduceMotion || isGlobalHidden,
  });
  const animatedSimulatedBalance = useTweenedNumber(simulatedBalance, {
    disabled: reduceMotion || isGlobalHidden,
  });

  const handleToggleHeroPrivacy = () => {
    if (isGlobalHidden && onToggleGlobalPrivacy) {
      onToggleGlobalPrivacy();
      return;
    }
    if (onToggleHideHomeBalance) {
      onToggleHideHomeBalance();
    } else {
      setLocalHideValues((prev) => !prev);
    }
  };

  const handleSpeakHeroBalance = () => {
    const text = isHeroMasked
      ? 'O saldo na tela inicial está oculto por privacidade.'
      : simplifiedLanguage
        ? `${isSurplus ? 'Sobra' : 'Falta'} no mês de ${currentMonth}: ${formatBRL(
            Math.abs(heroValue)
          )}. Tudo que entra: ${formatBRL(totalIncome)} e tudo que sai: ${formatBRL(
            totalMonthlyExpense
          )}.`
        : `${isSurplus ? 'Superávit' : 'Déficit'} mensal de ${currentMonth}: ${formatBRL(
            Math.abs(heroValue)
          )}. Receita total de ${formatBRL(totalIncome)} e despesas mensais de ${formatBRL(
            totalMonthlyExpense
          )}.`;
    speakPtBr(text);
  };

  const expenseRatio =
    totalIncome > 0
      ? Math.min(100, Math.max(0, (simulatedExpense / totalIncome) * 100))
      : 0;
  const savingsRatio =
    totalIncome > 0
      ? Math.max(0, Math.min(100, 100 - expenseRatio))
      : 0;
  const savingsRateWithAnnual =
    totalIncome > 0
      ? Math.max(
          -100,
          Math.min(
            100,
            ((simulatedBalance - annualMonthlyAverage) / totalIncome) * 100
          )
        )
      : 0;

  const pendingBills = bills
    .filter((b) => b.status === 'pending')
    .slice()
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const overdueBills = pendingBills.filter((b) => b.dueDate < today);
  const pendingBillsTotal = pendingBills.reduce((acc, b) => acc + b.amount, 0);

  const totalGoalTarget = goals.reduce((acc, g) => acc + g.targetAmount, 0);
  const totalGoalSaved = goals.reduce((acc, g) => acc + g.currentAmount, 0);
  const animatedPendingBillsTotal = useTweenedNumber(pendingBillsTotal, {
    disabled: reduceMotion || isGlobalHidden,
  });
  const animatedGoalSaved = useTweenedNumber(totalGoalSaved, {
    disabled: reduceMotion || isGlobalHidden,
  });
  const overallGoalProgress =
    totalGoalTarget > 0
      ? Math.min(100, (totalGoalSaved / totalGoalTarget) * 100)
      : 0;
  const primaryGoal =
    goals.find((g) => g.currentAmount < g.targetAmount) ?? goals[0] ?? null;

  const positiveIncomes = incomes
    .filter((i) => i.amount > 0)
    .slice()
    .sort((a, b) => b.amount - a.amount);

  const topExpenses = monthlyExpenses
    .filter((e) => e.amount > 0)
    .slice()
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 5);

  const flowMax = Math.max(
    1,
    totalIncome,
    totalMonthlyExpense,
    annualMonthlyAverage,
    pendingBillsTotal,
    Math.abs(projectedBalance)
  );

  const palette =
    colorBlindMode === 'protanopia' || colorBlindMode === 'deuteranopia'
      ? {
          income: '#0072B2',
          expense: '#D97706',
          reserve: '#0284C7',
          bills: '#C2410C',
          surplus: '#0072B2',
          deficit: '#C2410C',
          ringStart: '#0072B2',
          ringMid: '#38BDF8',
          ringEnd: '#0284C7',
        }
      : colorBlindMode === 'tritanopia'
        ? {
            income: '#0F766E',
            expense: '#B91C1C',
            reserve: '#0E7490',
            bills: '#9D174D',
            surplus: '#0F766E',
            deficit: '#B91C1C',
            ringStart: '#0F766E',
            ringMid: '#14B8A6',
            ringEnd: '#0E7490',
          }
        : colorBlindMode === 'achromatopsia'
          ? {
              income: '#0F172A',
              expense: '#475569',
              reserve: '#64748B',
              bills: '#334155',
              surplus: '#0F172A',
              deficit: '#334155',
              ringStart: '#0F172A',
              ringMid: '#475569',
              ringEnd: '#64748B',
            }
          : rosarioTheme
            ? {
                income: '#16a34a',
                expense: '#E11D48',
                reserve: '#15803d',
                bills: '#D97706',
                surplus: '#22c55e',
                deficit: '#E11D48',
                ringStart: '#4ade80',
                ringMid: '#16a34a',
                ringEnd: '#046c2a',
              }
            : {
                income: '#059669',
                expense: '#E11D48',
                reserve: '#4F46E5',
                bills: '#D97706',
                surplus: '#10B981',
                deficit: '#E11D48',
                ringStart: '#2563EB',
                ringMid: '#4F46E5',
                ringEnd: '#7C3AED',
              };

  const flowBars: {
    label: string;
    value: number;
    color: string;
    tab: WorkspaceTab;
    sectionId?: string;
  }[] = [
    {
      label: simplifiedLanguage
        ? 'Quanto entra no mês (Renda)'
        : 'Receita Mensal Total',
      value: totalIncome,
      color: palette.income,
      tab: 'spreadsheet',
      sectionId: 'bloco-renda',
    },
    {
      label: simplifiedLanguage
        ? 'Quanto sai no mês (Gastos)'
        : 'Despesas Mensais',
      value: totalMonthlyExpense,
      color: palette.expense,
      tab: 'spreadsheet',
      sectionId: 'bloco-despesas-mensais',
    },
    {
      label: simplifiedLanguage
        ? 'Separar por mês p/ contas anuais'
        : 'Provisão Mensal (Despesas Anuais ÷ 12)',
      value: annualMonthlyAverage,
      color: palette.reserve,
      tab: 'spreadsheet',
      sectionId: 'bloco-despesas-anuais',
    },
    {
      label: simplifiedLanguage
        ? 'Boletos e contas ainda a pagar'
        : 'Contas a Pagar Pendentes',
      value: pendingBillsTotal,
      color: palette.bills,
      tab: 'bills',
    },
  ];

  const recentHistory = history.slice(0, 3);
  const displayValue = (val: number) =>
    formatMaskedMoney(val, isGlobalHidden || localHideValues);
  const displayHeroValue = (val: number) =>
    formatMaskedMoney(val, isHeroMasked);

  const ringRadius = 56;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringProgress = totalIncome > 0 ? savingsRatio : 0;
  const ringDashOffset =
    ringCircumference - (ringProgress / 100) * ringCircumference;

  const handleQuickAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = parseCurrencyInput(quickAmount);
    if (!quickName.trim() || numericAmount <= 0) return;

    let ok: boolean | void = true;
    if (quickKind === 'bill') {
      ok = await onQuickAddBill({
        title: quickName.trim(),
        category: 'Outros',
        amount: numericAmount,
        dueDate: quickDueDate || today,
        recurring: false,
      });
    } else {
      ok = onQuickAddBudgetRow(quickKind, quickName.trim(), quickAmount);
    }

    if (ok !== false) {
      triggerSuccess('quick-save');
      setQuickName('');
      setQuickAmount('');
    }
  };

  const handleQuickSaveSnapshot = async () => {
    const ok = await onSaveSnapshot(getCurrentMonthYearLabel());
    if (ok !== false) {
      triggerSuccess('snapshot-save');
    }
  };

  const handleStepRow = (
    block: BlockType,
    item: ComputedFinancialRow,
    delta: number
  ) => {
    const next = Math.max(0, item.amount + delta);
    onUpdateBudgetRow(
      block,
      item.id,
      'rawAmount',
      next.toFixed(2).replace('.', ',')
    );
  };

  const handleWalletClick = () => {
    setWalletBounce(true);
    window.setTimeout(() => setWalletBounce(false), 300);
    setQuickAddOpen((prev) => !prev);
  };

  return (
    <section
      id="dashboard-moderno"
      aria-label="Resumo Geral"
      className="space-y-6 scroll-mt-24"
    >
      {/* Card Principal: Quanto sobra no mês + Carteira 3D Interativa */}
      <article className="surface-hero-glass rounded-3xl p-5 sm:p-7 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="space-y-3 min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-base sm:text-lg font-bold text-slate-800 dark:text-slate-100">
                {simplifiedLanguage
                  ? isSurplus
                    ? 'Quanto sobra no mês'
                    : 'Quanto falta no mês'
                  : isSurplus
                    ? 'Superávit Mensal'
                    : 'Déficit Mensal'}
              </h2>
              <button
                type="button"
                onClick={handleToggleHeroPrivacy}
                disabled={isGlobalHidden && !onToggleGlobalPrivacy}
                aria-label={
                  isHeroMasked
                    ? 'Revelar saldo e valores financeiros'
                    : 'Esconder saldo na tela inicial'
                }
                title={
                  isGlobalHidden && onToggleGlobalPrivacy
                    ? 'Revelar todos os valores ocultos'
                    : isHeroMasked
                      ? 'Mostrar saldo'
                      : 'Esconder saldo'
                }
                className="h-8 px-2.5 rounded-xl inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-indigo-700 dark:hover:text-violet-300 bg-white/60 dark:bg-slate-800/60 hover:bg-white/90 dark:hover:bg-slate-800 border border-indigo-100/80 dark:border-slate-700/80 disabled:opacity-50 transition-colors"
              >
                {isHeroMasked ? (
                  <>
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                    <span>{isGlobalHidden ? 'Revelar valores' : 'Mostrar'}</span>
                  </>
                ) : (
                  <>
                    <Eye className="w-4 h-4" aria-hidden="true" />
                    <span>Esconder</span>
                  </>
                )}
              </button>

              {voiceReadout && (
                <button
                  type="button"
                  onClick={handleSpeakHeroBalance}
                  aria-label="Ouvir saldo do mês em voz alta"
                  title="Ouvir saldo em voz alta"
                  className="h-8 px-2.5 rounded-xl inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 dark:text-sky-300 bg-white/70 dark:bg-slate-800/75 hover:bg-white dark:hover:bg-slate-800 border border-blue-200/70 dark:border-slate-700 transition-colors"
                >
                  <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Ouvir</span>
                </button>
              )}
            </div>

            <p
              className={`text-3xl sm:text-5xl font-extrabold tracking-tight font-tabular ${
                isSurplus
                  ? 'text-slate-950 dark:text-white'
                  : 'status-deficit-text'
              }`}
            >
              {displayHeroValue(animatedHeroValue)}
            </p>

            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 simplified-hide">
              {includeAnnualInHero
                ? simplifiedLanguage
                  ? `Valor livre em ${currentMonth} já guardando ${displayValue(annualMonthlyAverage)}/mês para contas do ano`
                  : `Saldo projetado em ${currentMonth} após provisão mensal de ${displayValue(annualMonthlyAverage)} para despesas anuais`
                : simplifiedLanguage
                  ? `Tudo que entra menos os gastos de ${currentMonth} para `
                  : `Receitas totais menos despesas mensais de ${currentMonth} · `}
              {!includeAnnualInHero && (
                <strong className="text-slate-800 dark:text-white">
                  {familyName.trim() || 'sua família'}
                </strong>
              )}
            </p>

            <div className="pt-1 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setQuickAddOpen((prev) => !prev)}
                aria-expanded={quickAddOpen}
                className="btn-3d-dark h-9 px-4 inline-flex items-center gap-1.5 text-xs font-semibold text-white rounded-full whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{quickAddOpen ? 'Fechar lançamento' : 'Anotar rápido'}</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigateTab('spreadsheet')}
                className="btn-3d-light h-9 px-4 inline-flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100 rounded-full whitespace-nowrap"
              >
                <PencilLine
                  className="w-3.5 h-3.5 text-blue-700 dark:text-sky-400 shrink-0"
                  aria-hidden="true"
                />
                <span>
                  {simplifiedLanguage
                    ? 'Alterar renda e gastos'
                    : 'Editar receitas e despesas'}
                </span>
              </button>

              {totalAnnualExpense > 0 && (
                <button
                  type="button"
                  onClick={() => setIncludeAnnualInHero((prev) => !prev)}
                  aria-pressed={includeAnnualInHero}
                  className="btn-3d-light h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 rounded-full whitespace-nowrap"
                >
                  <span>
                    {simplifiedLanguage
                      ? includeAnnualInHero
                        ? 'Ver sem reserva anual'
                        : 'Descontar gastos do ano'
                      : includeAnnualInHero
                        ? 'Ocultar provisão anual'
                        : 'Incluir provisão anual'}
                  </span>
                </button>
              )}

              {onToggleFocusMode && (
                <button
                  type="button"
                  onClick={onToggleFocusMode}
                  aria-label="Ativar Modo de Foco"
                  className="btn-3d-light h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 dark:text-violet-300 rounded-full whitespace-nowrap"
                >
                  <Focus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Modo de Foco</span>
                </button>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={handleWalletClick}
            title="Clique para abrir o lançamento rápido"
            aria-label="Carteira 3D: clique para anotar renda, gasto ou conta rapidamente"
            className={`flex flex-col items-center justify-center md:items-end shrink-0 cursor-pointer transition-transform duration-200 hover:scale-105 active:scale-95 rounded-2xl ${
              walletBounce ? '-translate-y-1.5 scale-105' : ''
            }`}
          >
            <HeroWalletIllustration
              className="w-44 h-32 sm:w-52 sm:h-36"
              rosarioTheme={rosarioTheme}
            />
            {iconDescriptions && (
              <span className="text-[11px] font-medium text-slate-700 dark:text-slate-200 bg-white/80 dark:bg-slate-900/80 px-2.5 py-0.5 rounded-lg border border-blue-100 dark:border-slate-700 mt-1">
                {rosarioTheme
                  ? 'Ilustração: carteira verde com moedas douradas (clique para anotar)'
                  : 'Ilustração: carteira azul com moedas douradas (clique para anotar)'}
              </span>
            )}
          </button>
        </div>

        {/* Painel Inline de Lançamento Rápido */}
        {quickAddOpen && (
          <form
            onSubmit={(e) => void handleQuickAddSubmit(e)}
            className="animate-menu-reveal pt-4 border-t border-indigo-200/70 dark:border-violet-400/20 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                O que você quer anotar agora?
              </span>
              <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-white/75 dark:bg-slate-900/80 rounded-xl border border-blue-100 dark:border-slate-700/80">
                {(
                  [
                    {
                      id: 'monthlyExpense',
                      label: simplifiedLanguage ? 'Gasto do mês' : 'Despesa mensal',
                    },
                    {
                      id: 'income',
                      label: simplifiedLanguage ? 'Dinheiro que entrou' : 'Receita',
                    },
                    {
                      id: 'bill',
                      label: simplifiedLanguage
                        ? 'Conta com vencimento'
                        : 'Conta a pagar',
                    },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setQuickKind(opt.id)}
                    className={`h-7 px-3 rounded-lg text-xs font-semibold transition-all ${
                      quickKind === opt.id
                        ? 'btn-3d-dark text-white'
                        : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
              <input
                type="text"
                value={quickName}
                onChange={(e) => setQuickName(e.target.value)}
                placeholder={
                  quickKind === 'income'
                    ? 'Ex.: Salário, Bico, Venda'
                    : quickKind === 'bill'
                      ? 'Ex.: Conta de luz, Boleto'
                      : 'Ex.: Mercado, Farmácia, Lanche'
                }
                aria-label="Descrição do lançamento rápido"
                className={`input-3d-well h-10 px-3 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 rounded-xl focus:outline-none ${
                  quickKind === 'bill' ? 'sm:col-span-5' : 'sm:col-span-7'
                }`}
              />

              <input
                type="text"
                inputMode="decimal"
                value={quickAmount}
                onChange={(e) =>
                  setQuickAmount(sanitizeDecimalInput(e.target.value))
                }
                placeholder="Valor (R$)"
                aria-label="Valor em reais"
                className="input-3d-well sm:col-span-3 h-10 px-3 text-xs sm:text-sm font-tabular text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 rounded-xl focus:outline-none"
              />

              {quickKind === 'bill' && (
                <input
                  type="date"
                  value={quickDueDate}
                  onChange={(e) => setQuickDueDate(e.target.value)}
                  aria-label="Data de vencimento"
                  className="input-3d-well sm:col-span-2 h-10 px-2.5 text-xs font-tabular text-slate-900 dark:text-slate-100 rounded-xl focus:outline-none"
                />
              )}

              <button
                type="submit"
                disabled={
                  !quickName.trim() || parseCurrencyInput(quickAmount) <= 0
                }
                className={`btn-3d-dark sm:col-span-2 h-10 px-4 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-white rounded-xl disabled:opacity-45 disabled:pointer-events-none whitespace-nowrap ${getFeedbackClass(
                  'quick-save'
                )}`}
              >
                <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Salvar</span>
              </button>
            </div>
          </form>
        )}
      </article>

      {/* Cards Interativos: Tudo que entra & Tudo que sai */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
        <article className="surface-3d-surplus rounded-3xl p-5 space-y-4 overflow-hidden">
          <button
            type="button"
            onClick={() =>
              setExpandedCard((prev) => (prev === 'income' ? null : 'income'))
            }
            aria-expanded={expandedCard === 'income'}
            className="w-full flex items-end justify-between gap-4 text-left cursor-pointer"
          >
            <div className="space-y-2 min-w-0">
              <div className="flex items-center gap-2.5">
                <span
                  className="w-9 h-9 rounded-full inline-flex items-center justify-center text-white shadow-md shrink-0"
                  style={{ backgroundColor: palette.income }}
                  aria-hidden="true"
                >
                  <ArrowUpRight className="w-5 h-5" />
                </span>
                <div>
                  <span className="inline-flex items-center gap-1 text-base font-bold text-slate-900 dark:text-white leading-tight">
                    <span>{simplifiedLanguage ? 'Tudo que entra' : 'Receitas'}</span>
                    {expandedCard === 'income' ? (
                      <ChevronUp className="w-4 h-4 text-slate-600 dark:text-slate-300" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-600 dark:text-slate-300" aria-hidden="true" />
                    )}
                  </span>
                  <span className="block text-xs text-slate-600 dark:text-slate-300 simplified-hide">
                    {simplifiedLanguage
                      ? 'Clique para ver ou ajustar as rendas'
                      : 'Clique para visualizar ou editar receitas'}
                  </span>
                </div>
              </div>

              <p className="text-2xl sm:text-3xl font-extrabold font-tabular text-slate-950 dark:text-white tracking-tight pt-1">
                {displayValue(animatedTotalIncome)}
              </p>
            </div>

            <svg
              viewBox="0 0 120 56"
              className="w-24 sm:w-28 h-14 shrink-0 overflow-visible"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id={`incFill-${uid}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={palette.income} stopOpacity="0.28" />
                  <stop offset="100%" stopColor={palette.income} stopOpacity="0" />
                </linearGradient>
              </defs>
              <path
                d="M4 50 C 20 48, 28 34, 42 38 C 56 42, 66 20, 82 26 C 95 30, 104 14, 114 6 L 114 54 L 4 54 Z"
                fill={`url(#incFill-${uid})`}
              />
              <path
                d="M4 50 C 20 48, 28 34, 42 38 C 56 42, 66 20, 82 26 C 95 30, 104 14, 114 6"
                fill="none"
                stroke={palette.income}
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <circle cx="114" cy="6" r="3.5" fill={palette.income} />
            </svg>
          </button>

          {expandedCard === 'income' && (
            <div className="animate-menu-reveal pt-3 border-t border-emerald-200/80 dark:border-emerald-500/25 space-y-2.5">
              {positiveIncomes.length === 0 ? (
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Nenhuma renda preenchida ainda.
                </p>
              ) : (
                <ul className="divide-y divide-emerald-200/60 dark:divide-emerald-500/20">
                  {positiveIncomes.slice(0, 4).map((item) => (
                    <li
                      key={item.id}
                      className="py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                        {item.name.trim() || 'Renda sem nome'}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0 font-tabular">
                        <button
                          type="button"
                          onClick={() => handleStepRow('income', item, -50)}
                          className="btn-3d-light h-6 px-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200 rounded-md"
                        >
                          -50
                        </button>
                        <span className="font-bold text-slate-900 dark:text-white min-w-[74px] text-right">
                          {displayValue(item.amount)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleStepRow('income', item, 50)}
                          className="btn-3d-light h-6 px-1.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 rounded-md"
                        >
                          +50
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              <button
                type="button"
                onClick={() => onNavigateTab('spreadsheet', 'bloco-renda')}
                className="btn-3d-light w-full h-8 px-3 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100 rounded-xl"
              >
                <span>Abrir lista completa de rendas</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </article>

        <article className="surface-3d-deficit rounded-3xl p-5 space-y-4 overflow-hidden">
          <button
            type="button"
            onClick={() =>
              setExpandedCard((prev) => (prev === 'expense' ? null : 'expense'))
            }
            aria-expanded={expandedCard === 'expense'}
            className="w-full flex items-end justify-between gap-4 text-left cursor-pointer"
          >
            <div className="space-y-2 min-w-0">
              <div className="flex items-center gap-2.5">
                <span
                  className="w-9 h-9 rounded-full inline-flex items-center justify-center text-white shadow-md shrink-0"
                  style={{ backgroundColor: palette.expense }}
                  aria-hidden="true"
                >
                  <ArrowDown className="w-5 h-5" />
                </span>
                <div>
                  <span className="inline-flex items-center gap-1 text-base font-bold text-slate-900 dark:text-white leading-tight">
                    <span>
                      {simplifiedLanguage ? 'Tudo que sai' : 'Despesas Mensais'}
                    </span>
                    {expandedCard === 'expense' ? (
                      <ChevronUp className="w-4 h-4 text-slate-600 dark:text-slate-300" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-600 dark:text-slate-300" aria-hidden="true" />
                    )}
                  </span>
                  <span className="block text-xs text-slate-600 dark:text-slate-300 font-tabular simplified-hide">
                    {totalIncome > 0
                      ? simplifiedLanguage
                        ? `Usa ${Math.round(expenseRatio)}% do que entra · Clique para ajustar`
                        : `${Math.round(expenseRatio)}% da receita comprometida · Clique para ajustar`
                      : simplifiedLanguage
                        ? 'Clique para ver e ajustar gastos'
                        : 'Clique para visualizar e editar despesas'}
                  </span>
                </div>
              </div>

              <p className="text-2xl sm:text-3xl font-extrabold font-tabular text-slate-950 dark:text-white tracking-tight pt-1">
                {displayValue(animatedTotalExpense)}
              </p>
            </div>

            <svg
              viewBox="0 0 120 56"
              className="w-24 sm:w-28 h-14 shrink-0 overflow-visible"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id={`expFill-${uid}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={palette.expense} stopOpacity="0.26" />
                  <stop offset="100%" stopColor={palette.expense} stopOpacity="0" />
                </linearGradient>
              </defs>
              <path
                d="M4 50 C 22 44, 34 40, 48 26 C 60 15, 74 36, 88 22 C 100 12, 108 10, 114 6 L 114 54 L 4 54 Z"
                fill={`url(#expFill-${uid})`}
              />
              <path
                d="M4 50 C 22 44, 34 40, 48 26 C 60 15, 74 36, 88 22 C 100 12, 108 10, 114 6"
                fill="none"
                stroke={palette.expense}
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <circle cx="114" cy="6" r="3.5" fill={palette.expense} />
            </svg>
          </button>

          {expandedCard === 'expense' && (
            <div className="animate-menu-reveal pt-3 border-t border-rose-200/80 dark:border-rose-500/25 space-y-2.5">
              {topExpenses.length === 0 ? (
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Nenhum gasto preenchido ainda.
                </p>
              ) : (
                <ul className="divide-y divide-rose-200/60 dark:divide-rose-500/20">
                  {topExpenses.slice(0, 4).map((item) => (
                    <li
                      key={item.id}
                      className="py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                        {item.name.trim() || 'Gasto sem nome'}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0 font-tabular">
                        <button
                          type="button"
                          onClick={() =>
                            handleStepRow('monthlyExpense', item, -50)
                          }
                          className="btn-3d-light h-6 px-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200 rounded-md"
                        >
                          -50
                        </button>
                        <span className="font-bold text-slate-900 dark:text-white min-w-[74px] text-right">
                          {displayValue(item.amount)}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            handleStepRow('monthlyExpense', item, 50)
                          }
                          className="btn-3d-light h-6 px-1.5 text-[11px] font-bold text-rose-700 dark:text-rose-400 rounded-md"
                        >
                          +50
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              <button
                type="button"
                onClick={() =>
                  onNavigateTab('spreadsheet', 'bloco-despesas-mensais')
                }
                className="btn-3d-light w-full h-8 px-3 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100 rounded-xl"
              >
                <span>Abrir lista completa de gastos</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </article>
      </div>

      {/* Resumo do Mês (Anel Interativo + Simulador de Corte de Gastos) */}
      <article className="surface-3d rounded-3xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-600 text-white inline-flex items-center justify-center shadow-sm shrink-0">
              <BarChart3 className="w-5 h-5" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {simplifiedLanguage ? 'Resumo do Mês' : 'Indicadores do Orçamento'}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 simplified-hide">
                {simplifiedLanguage
                  ? 'Toque no gráfico ou nas linhas ao lado e teste quanto sobra se cortar gastos'
                  : 'Interaja com o gráfico ou simule a redução de despesas para projetar o superávit'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('spreadsheet')}
            className="btn-3d-light h-9 px-4 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100 rounded-full whitespace-nowrap shrink-0"
          >
            <span>Editar valores</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-4 flex items-center justify-center">
            <button
              type="button"
              onClick={() =>
                setActiveDonutSegment((prev) =>
                  prev === 'savings'
                    ? 'expense'
                    : prev === 'expense'
                      ? null
                      : 'savings'
                )
              }
              aria-label="Alternar destaque entre gastos e dinheiro livre no gráfico"
              className="relative w-44 h-44 flex items-center justify-center cursor-pointer rounded-full hover:scale-[1.03] transition-transform"
            >
              <svg viewBox="0 0 144 144" className="w-full h-full -rotate-90">
                <defs>
                  <linearGradient
                    id={`donutGrad-${uid}`}
                    x1="0%"
                    y1="0%"
                    x2="100%"
                    y2="100%"
                  >
                    <stop offset="0%" stopColor={palette.ringStart} />
                    <stop offset="50%" stopColor={palette.ringMid} />
                    <stop offset="100%" stopColor={palette.ringEnd} />
                  </linearGradient>
                </defs>
                <circle
                  cx="72"
                  cy="72"
                  r={ringRadius}
                  fill="none"
                  stroke={
                    activeDonutSegment === 'expense'
                      ? palette.expense
                      : 'rgba(148, 163, 184, 0.28)'
                  }
                  strokeWidth={activeDonutSegment === 'expense' ? '18' : '16'}
                />
                <circle
                  cx="72"
                  cy="72"
                  r={ringRadius}
                  fill="none"
                  stroke={`url(#donutGrad-${uid})`}
                  strokeWidth={activeDonutSegment === 'savings' ? '19' : '16'}
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringDashOffset}
                  opacity={activeDonutSegment === 'expense' ? 0.35 : 1}
                  style={{
                    transition: reduceMotion
                      ? 'none'
                      : 'stroke-dashoffset var(--anim-duration-enter) var(--ease-fluid), opacity var(--anim-duration-fast) ease',
                  }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-5">
                <span className="text-2xl font-extrabold font-tabular text-slate-950 dark:text-white">
                  {activeDonutSegment === 'expense'
                    ? `${Math.round(expenseRatio)}%`
                    : `${Math.round(savingsRatio)}%`}
                </span>
                <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 leading-tight mt-0.5">
                  {activeDonutSegment === 'expense'
                    ? simplifiedLanguage
                      ? 'vai para gastos'
                      : 'em despesas'
                    : simplifiedLanguage
                      ? 'livre do que entra'
                      : 'taxa de superávit'}
                </span>
              </div>
            </button>
          </div>

          <div className="md:col-span-8 space-y-4">
            <div className="divide-y divide-slate-200/70 dark:divide-slate-700/70">
              <button
                type="button"
                onClick={() =>
                  setActiveDonutSegment((prev) =>
                    prev === 'expense' ? null : 'expense'
                  )
                }
                className={`w-full py-2.5 px-2.5 rounded-xl flex items-center justify-between gap-4 text-sm transition-colors cursor-pointer ${
                  activeDonutSegment === 'expense'
                    ? 'bg-rose-50/80 dark:bg-rose-950/50 ring-1 ring-rose-200 dark:ring-rose-500/40'
                    : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/50'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: palette.expense }}
                    aria-hidden="true"
                  />
                  <span className="font-semibold text-slate-800 dark:text-slate-100">
                    {simplifiedLanguage ? 'Gastos do mês' : 'Despesas mensais'}
                    {cutPercent > 0 ? ` (com -${cutPercent}%)` : ''}
                    {colorBlindMode !== 'none' ? ' [− Saída]' : ''}
                  </span>
                </div>
                <div className="flex items-center gap-4 font-tabular">
                  <span className="font-bold text-slate-950 dark:text-white">
                    {displayValue(animatedSimulatedExpense)}
                  </span>
                  <span className="w-12 text-right font-semibold text-slate-600 dark:text-slate-300">
                    {Math.round(expenseRatio)}%
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() =>
                  setActiveDonutSegment((prev) =>
                    prev === 'savings' ? null : 'savings'
                  )
                }
                className={`w-full py-2.5 px-2.5 rounded-xl flex items-center justify-between gap-4 text-sm transition-colors cursor-pointer ${
                  activeDonutSegment === 'savings'
                    ? 'bg-blue-50/80 dark:bg-sky-950/50 ring-1 ring-blue-200 dark:ring-sky-500/40'
                    : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/50'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: palette.ringMid }}
                    aria-hidden="true"
                  />
                  <span className="font-semibold text-slate-800 dark:text-slate-100">
                    {simulatedBalance >= 0
                      ? simplifiedLanguage
                        ? 'Dinheiro que sobra'
                        : 'Superávit'
                      : simplifiedLanguage
                        ? 'Valor faltando'
                        : 'Déficit'}
                    {colorBlindMode !== 'none'
                      ? simulatedBalance >= 0
                        ? simplifiedLanguage
                          ? ' [+ Sobra]'
                          : ' [+ Superávit]'
                        : simplifiedLanguage
                          ? ' [! Falta]'
                          : ' [! Déficit]'
                      : ''}
                  </span>
                </div>
                <div className="flex items-center gap-4 font-tabular">
                  <span
                    className={`font-bold ${
                      simulatedBalance >= 0
                        ? 'text-slate-950 dark:text-white'
                        : 'status-deficit-text'
                    }`}
                  >
                    {displayValue(animatedSimulatedBalance)}
                  </span>
                  <span className="w-12 text-right font-semibold text-slate-600 dark:text-slate-300">
                    {Math.round(savingsRatio)}%
                  </span>
                </div>
              </button>
            </div>

            <div className="space-y-3">
              <div className="h-3 w-full rounded-full bg-slate-200/70 dark:bg-slate-800/80 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-200"
                  style={{
                    width: `${Math.max(4, savingsRatio)}%`,
                    background: `linear-gradient(90deg, ${palette.ringStart} 0%, ${palette.ringMid} 55%, ${palette.ringEnd} 100%)`,
                  }}
                />
              </div>

              {/* Simulador Interativo de Corte de Gastos */}
              <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700/70 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <label
                    htmlFor="expense-cut-slider"
                    className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100"
                  >
                    <SlidersHorizontal
                      className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400 shrink-0"
                      aria-hidden="true"
                    />
                    <span>
                      {simplifiedLanguage ? 'Testar economia: se cortar ' : 'Simular redução: reduzindo '}
                      <strong className="font-tabular text-blue-700 dark:text-sky-400">
                        {cutPercent}%
                      </strong>{' '}
                      {simplifiedLanguage ? 'dos gastos' : 'das despesas'}
                    </span>
                  </label>
                  {cutPercent > 0 ? (
                    <span className="font-tabular font-bold status-surplus-text">
                      + {displayValue(simulatedSavedPerMonth)}/mês (
                      {displayValue(simulatedSavedPerMonth * 12)}/ano)
                    </span>
                  ) : (
                    <span className="text-slate-500 dark:text-slate-400">
                      Arraste para simular
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  <input
                    id="expense-cut-slider"
                    type="range"
                    min={0}
                    max={30}
                    step={5}
                    value={cutPercent}
                    onChange={(e) => setCutPercent(Number(e.target.value))}
                    className="w-full accent-blue-600 dark:accent-sky-400 cursor-pointer"
                  />
                  {cutPercent > 0 && (
                    <button
                      type="button"
                      onClick={() => setCutPercent(0)}
                      className="text-xs font-semibold text-blue-700 dark:text-sky-400 hover:underline whitespace-nowrap shrink-0"
                    >
                      Zerar
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300 font-tabular">
                <span className="inline-flex items-center gap-1 font-semibold">
                  {simulatedBalance - annualMonthlyAverage >= 0 ? (
                    <TrendingUp
                      className="w-3.5 h-3.5 status-surplus-text shrink-0"
                      aria-hidden="true"
                    />
                  ) : (
                    <TrendingDown
                      className="w-3.5 h-3.5 status-deficit-text shrink-0"
                      aria-hidden="true"
                    />
                  )}
                  <span>
                    {simplifiedLanguage
                      ? 'Você consegue guardar:'
                      : 'Taxa de superávit líquido:'}{' '}
                    {totalIncome > 0
                      ? formatPercent(savingsRateWithAnnual)
                      : '0,00%'}
                  </span>
                </span>
                <span>
                  {snapshots.length}{' '}
                  {snapshots.length === 1
                    ? 'mês salvo no histórico'
                    : 'meses salvos no histórico'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </article>

      {/* Para onde vai o dinheiro (Barras Clicáveis) + Maiores gastos (Edição Rápida) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <article className="lg:col-span-7 surface-3d rounded-3xl p-5 flex flex-col justify-between gap-5">
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200/80 dark:border-slate-700/80">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {simplifiedLanguage
                  ? 'Para onde vai o dinheiro do mês'
                  : 'Distribuição do Fluxo Financeiro'}
              </h3>
              <p className="simplified-hide text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                Clique em qualquer barra para abrir e editar aquela parte
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('spreadsheet')}
              className="btn-3d-light h-8 px-3 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100 rounded-xl whitespace-nowrap shrink-0"
            >
              <span>Editar</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </button>
          </div>

          <div className="space-y-2">
            {flowBars.map((bar) => {
              const pct = Math.max(
                bar.value > 0 ? 3 : 0,
                Math.min(100, (bar.value / flowMax) * 100)
              );
              return (
                <button
                  key={bar.label}
                  type="button"
                  onClick={() => onNavigateTab(bar.tab, bar.sectionId)}
                  className="w-full p-2.5 rounded-2xl hover:bg-white/75 dark:hover:bg-slate-800/60 transition-colors text-left space-y-1.5 cursor-pointer group"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-800 dark:text-slate-100 group-hover:text-blue-700 dark:group-hover:text-sky-400 transition-colors inline-flex items-center gap-1">
                      <span>{bar.label}</span>
                      <ArrowRight
                        className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity"
                        aria-hidden="true"
                      />
                    </span>
                    <span className="font-bold font-tabular text-slate-900 dark:text-white">
                      {displayValue(bar.value)}
                    </span>
                  </div>
                  <div className="h-3 w-full rounded-full bg-slate-200/70 dark:bg-slate-800/80 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-200"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: bar.color,
                      }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </article>

        <article className="lg:col-span-5 surface-3d rounded-3xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200/80 dark:border-slate-700/80">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {simplifiedLanguage
                  ? 'Onde a família gasta mais'
                  : 'Maiores Despesas Mensais'}
              </h3>
              <p className="simplified-hide text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                {simplifiedLanguage
                  ? 'Toque em um gasto para ajustar o valor na hora'
                  : 'Toque em uma despesa para ajustar o valor diretamente'}
              </p>
            </div>
            <span className="text-xs font-bold font-tabular text-slate-700 dark:text-slate-200 shrink-0">
              {displayValue(totalMonthlyExpense)}
            </span>
          </div>

          {topExpenses.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-6 text-center gap-3">
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-[240px]">
                Você ainda não cadastrou gastos mensais. Clique abaixo para preencher.
              </p>
              <button
                type="button"
                onClick={() =>
                  onNavigateTab('spreadsheet', 'bloco-despesas-mensais')
                }
                className="btn-3d-light h-9 px-3.5 text-xs font-semibold text-slate-900 dark:text-slate-100 rounded-xl whitespace-nowrap"
              >
                Cadastrar gastos
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-slate-200/70 dark:divide-slate-700/70">
              {topExpenses.map((item) => {
                const isEditing = editingExpenseId === item.id;
                return (
                  <li key={item.id} className="py-2 first:pt-0 last:pb-0 space-y-2">
                    <button
                      type="button"
                      onClick={() =>
                        setEditingExpenseId((prev) =>
                          prev === item.id ? null : item.id
                        )
                      }
                      aria-expanded={isEditing}
                      className="w-full text-left space-y-1.5 cursor-pointer group"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-800 dark:text-slate-100 group-hover:text-blue-700 dark:group-hover:text-sky-400 truncate">
                          {item.name.trim() || 'Gasto sem nome'}
                        </span>
                        <div className="flex items-center gap-2 shrink-0 font-tabular">
                          <span className="text-slate-600 dark:text-slate-300">
                            {displayValue(item.amount)}
                          </span>
                          <span className="font-bold text-slate-900 dark:text-white w-14 text-right">
                            {formatPercent(item.percentage)}
                          </span>
                        </div>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-200/70 dark:bg-slate-800/80 overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.max(4, Math.min(100, item.percentage))}%`,
                            backgroundColor: item.color,
                          }}
                        />
                      </div>
                    </button>

                    {isEditing && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            handleStepRow('monthlyExpense', item, -50)
                          }
                          className="btn-3d-light h-7 px-2 text-xs font-bold font-tabular text-slate-700 dark:text-slate-200 rounded-lg"
                        >
                          -50
                        </button>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={item.rawAmount}
                          onChange={(e) =>
                            onUpdateBudgetRow(
                              'monthlyExpense',
                              item.id,
                              'rawAmount',
                              sanitizeDecimalInput(e.target.value)
                            )
                          }
                          aria-label={`Editar valor de ${item.name}`}
                          className="input-3d-well flex-1 min-w-[80px] h-7 px-2 text-xs font-tabular text-right text-slate-900 dark:text-slate-100 rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            handleStepRow('monthlyExpense', item, 50)
                          }
                          className="btn-3d-light h-7 px-2 text-xs font-bold font-tabular text-blue-700 dark:text-sky-400 rounded-lg"
                        >
                          +50
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          <div className="pt-2 border-t border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
            <span>
              Situação:{' '}
              <strong
                className={
                  isSurplus ? 'status-surplus-text' : 'status-deficit-text'
                }
              >
                {simplifiedLanguage
                  ? isSurplus
                    ? 'No azul (sobra)'
                    : 'No vermelho (falta)'
                  : isSurplus
                    ? 'Superávit'
                    : 'Déficit'}
              </strong>
            </span>
            <button
              type="button"
              onClick={() => onNavigateTab('spreadsheet', 'graficos')}
              className="font-semibold text-blue-700 dark:text-sky-400 hover:underline underline-offset-4 whitespace-nowrap"
            >
              Ver gráficos
            </button>
          </div>
        </article>
      </div>

      {/* Cards Interativos: Contas do Mês, Metas e Histórico */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <article className="surface-3d rounded-3xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
                <CalendarClock
                  className="w-4 h-4 text-blue-600 dark:text-sky-400 shrink-0"
                  aria-hidden="true"
                />
                <span>Contas do Mês</span>
              </span>
              <span className="text-xs font-tabular text-slate-500 dark:text-slate-400">
                {pendingBills.length} a pagar
              </span>
            </div>

            <p className="text-2xl font-bold font-tabular text-slate-900 dark:text-white">
              {displayValue(animatedPendingBillsTotal)}
            </p>

            {pendingBills.length === 0 ? (
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Anote boletos e faturas para marcar como pago com 1 clique.
              </p>
            ) : (
              <ul className="divide-y divide-slate-200/70 dark:divide-slate-700/70">
                {pendingBills.slice(0, 2).map((bill) => (
                  <li
                    key={bill.id}
                    className="py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                        {bill.title}
                      </p>
                      <p
                        className={`font-tabular ${
                          bill.dueDate < today
                            ? 'status-deficit-text font-semibold'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {formatDateByRegion(bill.dueDate)} ·{' '}
                        {displayValue(bill.amount)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void onToggleBillPaid(bill.id)}
                      className="btn-3d-light h-7 px-2.5 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 rounded-lg shrink-0"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Paguei</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {overdueBills.length > 0 && (
              <p className="text-xs font-semibold status-deficit-text">
                Atenção: {overdueBills.length}{' '}
                {overdueBills.length === 1
                  ? 'conta atrasada'
                  : 'contas atrasadas'}
                .
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('bills')}
            className="btn-3d-light h-9 px-3 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100 rounded-xl whitespace-nowrap"
          >
            <span>Abrir contas</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          </button>
        </article>

        <article className="surface-3d rounded-3xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
                <Target
                  className="w-4 h-4 text-blue-600 dark:text-sky-400 shrink-0"
                  aria-hidden="true"
                />
                <span>Metas</span>
              </span>
              <span className="text-xs font-tabular text-slate-500 dark:text-slate-400">
                {goals.length} {goals.length === 1 ? 'meta' : 'metas'}
              </span>
            </div>

            <p className="text-2xl font-bold font-tabular text-slate-900 dark:text-white">
              {displayValue(animatedGoalSaved)}
            </p>

            <div className="space-y-1.5">
              <div className="h-2 w-full rounded-full bg-slate-200/70 dark:bg-slate-800/80 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-200"
                  style={{
                    width: `${overallGoalProgress}%`,
                    backgroundColor: palette.surplus,
                  }}
                />
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 font-tabular">
                {goals.length > 0
                  ? `${formatPercent(overallGoalProgress)} de ${displayValue(totalGoalTarget)}`
                  : 'Guarde dinheiro para reserva, viagem ou compras importantes.'}
              </p>
            </div>

            {primaryGoal && (
              <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700/70 space-y-2">
                <p className="text-xs text-slate-700 dark:text-slate-200 truncate">
                  Guardar em <strong>{primaryGoal.title}</strong>:
                </p>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void onContributeGoal(primaryGoal.id, 50)}
                    className="btn-3d-light h-7 px-2.5 inline-flex items-center gap-1 text-xs font-bold font-tabular text-blue-700 dark:text-sky-400 rounded-lg"
                  >
                    <PiggyBank className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>+ R$ 50</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void onContributeGoal(primaryGoal.id, 100)}
                    className="btn-3d-light h-7 px-2.5 inline-flex items-center gap-1 text-xs font-bold font-tabular text-blue-700 dark:text-sky-400 rounded-lg"
                  >
                    <span>+ R$ 100</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('goals')}
            className="btn-3d-light h-9 px-3 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100 rounded-xl whitespace-nowrap"
          >
            <span>Abrir metas</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          </button>
        </article>

        <article className="surface-3d rounded-3xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
                <History
                  className="w-4 h-4 text-blue-600 dark:text-sky-400 shrink-0"
                  aria-hidden="true"
                />
                <span>Histórico</span>
              </span>
              <span className="text-xs font-tabular text-slate-500 dark:text-slate-400">
                {history.length}{' '}
                {history.length === 1 ? 'anotação' : 'anotações'}
              </span>
            </div>

            {recentHistory.length === 0 ? (
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed pt-1">
                Veja tudo o que foi pago, recebido ou guardado e compare os meses passados.
              </p>
            ) : (
              <ul className="divide-y divide-slate-200/70 dark:divide-slate-700/70 pt-0.5">
                {recentHistory.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => onNavigateTab('history')}
                      className="w-full py-1.5 flex items-center justify-between gap-2 text-xs text-left hover:text-blue-700 dark:hover:text-sky-400 transition-colors cursor-pointer"
                    >
                      <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                        {item.title}
                      </span>
                      <span className="font-bold font-tabular text-slate-900 dark:text-white shrink-0">
                        {displayValue(item.amount)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <button
              type="button"
              onClick={() => void handleQuickSaveSnapshot()}
              className={`btn-3d-light w-full h-8 px-2.5 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-blue-700 dark:text-sky-400 rounded-xl ${getFeedbackClass(
                'snapshot-save'
              )}`}
            >
              <BookmarkCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {simplifiedLanguage
                  ? 'Salvar resumo deste mês'
                  : 'Salvar fechamento mensal'}
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('history')}
            className="btn-3d-light h-9 px-3 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100 rounded-xl whitespace-nowrap"
          >
            <span>Ver histórico</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          </button>
        </article>
      </div>
    </section>
  );
}
