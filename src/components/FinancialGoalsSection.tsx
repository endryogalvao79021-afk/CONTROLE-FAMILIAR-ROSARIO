import { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Pencil,
  PiggyBank,
  Plus,
  Target,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import { useActionFeedback } from '../hooks/useActionFeedback';
import { useTweenedNumber } from '../hooks/useTweenedNumber';
import { ColorBlindMode, FinancialGoal } from '../types/finance';
import {
  formatDateByRegion,
  formatMaskedMoney,
  formatPercent,
  getActiveLocaleConfig,
  parseCurrencyInput,
  sanitizeDecimalInput,
} from '../utils/formatters';

interface FinancialGoalsSectionProps {
  goals: FinancialGoal[];
  monthlyBalance: number;
  colorBlindMode: ColorBlindMode;
  hideFinancialValues?: boolean;
  reduceMotion?: boolean;
  hapticFeedback?: boolean;
  onAddGoal: (
    goal: Omit<FinancialGoal, 'id'>
  ) => Promise<boolean | void> | boolean | void;
  onUpdateGoal?: (goal: FinancialGoal) => Promise<void> | void;
  onContributeGoal: (
    id: string,
    amount: number
  ) => Promise<boolean | void> | boolean | void;
  onDeleteGoal: (id: string) => Promise<void> | void;
}

const GOAL_CATEGORIES = [
  'Reserva de Emergência',
  'Viagem em Família',
  'Casa / Reforma',
  'Veículo',
  'Educação',
  'Quitação de Dívidas',
  'Aposentadoria / Investimentos',
  'Outros',
];

const QUICK_GOAL_PRESETS = [
  {
    title: 'Reserva de Emergência',
    category: 'Reserva de Emergência',
    target: '5000,00',
  },
  {
    title: 'Viagem em Família',
    category: 'Viagem em Família',
    target: '3000,00',
  },
  {
    title: 'Quitar Dívidas',
    category: 'Quitação de Dívidas',
    target: '2000,00',
  },
];

function getDefaultDeadlineIso(): string {
  const date = new Date();
  date.setMonth(date.getMonth() + 12);
  return date.toISOString().slice(0, 10);
}

function getMonthsUntil(iso: string): number | null {
  if (!iso) return null;
  const target = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  const now = new Date();
  const months =
    (target.getFullYear() - now.getFullYear()) * 12 +
    (target.getMonth() - now.getMonth());
  return Math.max(1, months);
}

export function FinancialGoalsSection({
  goals,
  monthlyBalance,
  colorBlindMode,
  hideFinancialValues = false,
  reduceMotion = false,
  hapticFeedback = false,
  onAddGoal,
  onUpdateGoal,
  onContributeGoal,
  onDeleteGoal,
}: FinancialGoalsSectionProps) {
  const { triggerSuccess, getFeedbackClass } = useActionFeedback(hapticFeedback);
  const currencySymbol = getActiveLocaleConfig().currencySymbol;
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Reserva de Emergência');
  const [rawTarget, setRawTarget] = useState('');
  const [rawInitial, setRawInitial] = useState('');
  const [deadline, setDeadline] = useState(getDefaultDeadlineIso);
  const [submitting, setSubmitting] = useState(false);
  const [contributionInputs, setContributionInputs] = useState<
    Record<string, string>
  >({});

  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editRawTarget, setEditRawTarget] = useState('');
  const [editDeadline, setEditDeadline] = useState('');

  const barColors =
    colorBlindMode === 'protanopia' || colorBlindMode === 'deuteranopia'
      ? { active: '#0072B2', completed: '#0284C7' }
      : colorBlindMode === 'tritanopia'
        ? { active: '#0F766E', completed: '#0E7490' }
        : colorBlindMode === 'achromatopsia'
          ? { active: '#64748B', completed: '#94A3B8' }
          : { active: '#2563EB', completed: '#059669' };

  const summary = useMemo(() => {
    const totalTarget = goals.reduce((acc, g) => acc + g.targetAmount, 0);
    const totalSaved = goals.reduce((acc, g) => acc + g.currentAmount, 0);
    const completedCount = goals.filter(
      (g) => g.currentAmount >= g.targetAmount
    ).length;
    const progress =
      totalTarget > 0 ? Math.min(100, (totalSaved / totalTarget) * 100) : 0;

    return {
      totalTarget,
      totalSaved,
      completedCount,
      activeCount: goals.length,
      progress,
    };
  }, [goals]);

  const tweenDisabled = reduceMotion || hideFinancialValues;
  const animatedTotalSaved = useTweenedNumber(summary.totalSaved, {
    disabled: tweenDisabled,
  });
  const animatedTotalTarget = useTweenedNumber(summary.totalTarget, {
    disabled: tweenDisabled,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetAmount = parseCurrencyInput(rawTarget);
    const currentAmount = parseCurrencyInput(rawInitial);
    if (!title.trim() || targetAmount <= 0) return;

    setSubmitting(true);
    try {
      const ok = await onAddGoal({
        title: title.trim(),
        category,
        targetAmount,
        currentAmount: Math.min(currentAmount, targetAmount * 10),
        deadline,
      });
      if (ok !== false) {
        triggerSuccess('create-goal');
        setTitle('');
        setRawTarget('');
        setRawInitial('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleContribute = async (goalId: string) => {
    const raw = contributionInputs[goalId] ?? '';
    const amount = parseCurrencyInput(raw);
    if (amount <= 0) return;
    const ok = await onContributeGoal(goalId, amount);
    if (ok !== false) {
      triggerSuccess(`save-goal-${goalId}`);
      setContributionInputs((prev) => ({ ...prev, [goalId]: '' }));
    }
  };

  const startEditGoal = (goal: FinancialGoal) => {
    setEditingGoalId(goal.id);
    setEditTitle(goal.title);
    setEditRawTarget(goal.targetAmount.toFixed(2).replace('.', ','));
    setEditDeadline(goal.deadline);
  };

  const saveEditGoal = async (goal: FinancialGoal) => {
    const targetAmount = parseCurrencyInput(editRawTarget);
    if (!editTitle.trim() || targetAmount <= 0) return;
    if (onUpdateGoal) {
      await onUpdateGoal({
        ...goal,
        title: editTitle.trim(),
        targetAmount,
        deadline: editDeadline,
      });
    }
    setEditingGoalId(null);
  };

  return (
    <section
      id="metas-financeiras"
      aria-label="Metas Financeiras"
      className="space-y-6 scroll-mt-24"
    >
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            Metas da Família
          </h2>
          <p className="simplified-hide text-sm text-slate-600 dark:text-slate-300 mt-0.5">
            Defina objetivos e use os botões rápidos em cada cartão para guardar dinheiro com um clique.
          </p>
        </div>

        {monthlyBalance > 0 && (
          <p className="text-xs text-slate-600 dark:text-slate-300 font-tabular">
            Sobra livre este mês:{' '}
            <strong className="status-surplus-text">
              {formatMaskedMoney(monthlyBalance, hideFinancialValues)}
            </strong>
          </p>
        )}
      </div>

      {/* KPIs das Metas */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <article className="surface-3d rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
            <span className="font-semibold">Metas Ativas</span>
            <span className="font-tabular">
              {summary.completedCount}{' '}
              {summary.completedCount === 1 ? 'concluída' : 'concluídas'}
            </span>
          </div>
          <p className="text-2xl font-bold font-tabular text-slate-900 dark:text-white">
            {summary.activeCount}
          </p>
        </article>

        <article className="surface-3d-surplus rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs status-surplus-text">
            <span className="font-semibold">Total Guardado</span>
            <span className="font-tabular">
              de {formatMaskedMoney(animatedTotalTarget, hideFinancialValues)}
            </span>
          </div>
          <p className="text-2xl font-bold font-tabular status-surplus-text">
            {formatMaskedMoney(animatedTotalSaved, hideFinancialValues)}
          </p>
        </article>

        <article className="surface-3d rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
            <span className="font-semibold">Progresso Geral</span>
            <span className="font-tabular font-bold text-slate-900 dark:text-white">
              {formatPercent(summary.progress)}
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-700 overflow-hidden mt-2">
            <div
              className="h-full rounded-full transition-all duration-200"
              style={{
                width: `${summary.progress}%`,
                backgroundColor:
                  summary.progress >= 100
                    ? barColors.completed
                    : barColors.active,
              }}
            />
          </div>
        </article>
      </div>

      {/* Formulário de Nova Meta com Modelos Rápidos */}
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="surface-3d rounded-3xl p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Criar um novo objetivo
          </h3>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-500 dark:text-slate-400 mr-1">Ideias prontas:</span>
            {QUICK_GOAL_PRESETS.map((preset) => (
              <button
                key={preset.title}
                type="button"
                onClick={() => {
                  setTitle(preset.title);
                  setCategory(preset.category);
                  setRawTarget(preset.target);
                }}
                className="btn-3d-light h-7 px-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100 rounded-lg whitespace-nowrap"
              >
                {preset.title}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
          <div className="lg:col-span-4 space-y-1">
            <label
              htmlFor="goal-title"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              O que você quer conquistar?
            </label>
            <input
              id="goal-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex.: Reserva de emergência, Viagem"
              className="input-3d-well w-full h-10 px-3 text-sm text-slate-900 dark:text-white rounded-xl placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
            />
          </div>

          <div className="lg:col-span-3 space-y-1">
            <label
              htmlFor="goal-category"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Tipo de meta
            </label>
            <select
              id="goal-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="input-3d-well w-full h-10 px-3 text-sm text-slate-900 dark:text-white rounded-xl focus:outline-none"
            >
              {GOAL_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2 space-y-1">
            <label
              htmlFor="goal-target"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Quanto precisa ({currencySymbol})
            </label>
            <input
              id="goal-target"
              type="text"
              inputMode="decimal"
              value={rawTarget}
              onChange={(e) =>
                setRawTarget(sanitizeDecimalInput(e.target.value))
              }
              placeholder="0,00"
              className="input-3d-well w-full h-10 px-3 text-sm font-tabular text-slate-900 dark:text-white rounded-xl placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
            />
          </div>

          <div className="lg:col-span-3 space-y-1">
            <label
              htmlFor="goal-initial"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Já guardado ({currencySymbol})
            </label>
            <input
              id="goal-initial"
              type="text"
              inputMode="decimal"
              value={rawInitial}
              onChange={(e) =>
                setRawInitial(sanitizeDecimalInput(e.target.value))
              }
              placeholder="0,00"
              className="input-3d-well w-full h-10 px-3 text-sm font-tabular text-slate-900 dark:text-white rounded-xl placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 pt-1">
          <div className="w-full sm:w-56 space-y-1">
            <label
              htmlFor="goal-deadline"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Até quando quer alcançar
            </label>
            <input
              id="goal-deadline"
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className="input-3d-well w-full h-10 px-3 text-sm font-tabular text-slate-900 dark:text-white rounded-xl focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={
              submitting ||
              !title.trim() ||
              parseCurrencyInput(rawTarget) <= 0
            }
            className={`btn-3d-dark h-10 px-4 inline-flex items-center justify-center gap-2 text-xs sm:text-sm font-semibold text-white rounded-xl disabled:opacity-45 disabled:pointer-events-none whitespace-nowrap shrink-0 ${getFeedbackClass(
              'create-goal'
            )}`}
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Criar meta</span>
          </button>
        </div>
      </form>

      {/* Grade de Metas */}
      {goals.length === 0 ? (
        <div className="surface-3d rounded-3xl p-8 text-center space-y-2">
          <Target className="w-8 h-8 text-slate-400 dark:text-slate-500 mx-auto" aria-hidden="true" />
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
            Nenhuma meta financeira cadastrada ainda
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Clique em uma das ideias prontas acima ou preencha o formulário para acompanhar a evolução mensal.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {goals.map((goal) => {
            const pct =
              goal.targetAmount > 0
                ? Math.min(100, (goal.currentAmount / goal.targetAmount) * 100)
                : 0;
            const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);
            const isCompleted = remaining === 0;
            const monthsLeft = getMonthsUntil(goal.deadline);
            const suggestedMonthly =
              !isCompleted && monthsLeft ? remaining / monthsLeft : 0;
            const estimatedMonthsAtCurrentPace =
              !isCompleted && monthlyBalance > 0
                ? Math.ceil(remaining / monthlyBalance)
                : null;
            const inputValue = contributionInputs[goal.id] ?? '';
            const isEditing = editingGoalId === goal.id;

            return (
              <article
                key={goal.id}
                className={`rounded-3xl p-5 flex flex-col justify-between gap-4 ${
                  isCompleted ? 'surface-3d-surplus' : 'surface-3d'
                }`}
              >
                <div className="space-y-3">
                  {isEditing ? (
                    <div className="space-y-2.5 pb-2 border-b border-slate-200/80 dark:border-slate-700/80">
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        aria-label="Editar nome da meta"
                        className="input-3d-well w-full h-9 px-3 text-sm font-semibold text-slate-900 dark:text-white rounded-xl"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          inputMode="decimal"
                          value={editRawTarget}
                          onChange={(e) =>
                            setEditRawTarget(sanitizeDecimalInput(e.target.value))
                          }
                          aria-label="Editar valor alvo da meta"
                          placeholder="Valor alvo"
                          className="input-3d-well w-full h-9 px-3 text-xs font-tabular text-slate-900 dark:text-white rounded-xl"
                        />
                        <input
                          type="date"
                          value={editDeadline}
                          onChange={(e) => setEditDeadline(e.target.value)}
                          aria-label="Editar prazo da meta"
                          className="input-3d-well w-full h-9 px-3 text-xs font-tabular text-slate-900 dark:text-white rounded-xl"
                        />
                      </div>
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingGoalId(null)}
                          className="btn-3d-light h-8 px-3 inline-flex items-center gap-1 text-xs font-semibold text-slate-700 dark:text-slate-200 rounded-lg"
                        >
                          <X className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Cancelar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void saveEditGoal(goal)}
                          className="btn-3d-dark h-8 px-3 inline-flex items-center gap-1 text-xs font-semibold text-white rounded-lg"
                        >
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Salvar</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {goal.category}
                          {goal.deadline
                            ? ` · Prazo ${formatDateByRegion(goal.deadline)}`
                            : ''}
                        </p>
                        <h3 className="text-base font-bold text-slate-900 dark:text-white truncate mt-0.5">
                          {goal.title}
                        </h3>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {onUpdateGoal && (
                          <button
                            type="button"
                            onClick={() => startEditGoal(goal)}
                            aria-label={`Editar meta ${goal.title}`}
                            title="Editar meta"
                            className="h-8 w-8 inline-flex items-center justify-center text-slate-400 dark:text-slate-500 hover:text-blue-700 dark:hover:text-sky-400 hover:bg-blue-50 dark:hover:bg-sky-950/60 rounded-lg transition-colors"
                          >
                            <Pencil className="w-4 h-4" aria-hidden="true" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void onDeleteGoal(goal.id)}
                          aria-label={`Excluir meta ${goal.title}`}
                          title="Excluir meta"
                          className="h-8 w-8 inline-flex items-center justify-center text-slate-400 dark:text-slate-500 hover:text-red-600 dark:hover:text-rose-400 hover:bg-red-50 dark:hover:bg-rose-950/60 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Valores e Barra */}
                  <div className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2 font-tabular">
                      <span className="text-lg font-bold text-slate-900 dark:text-white">
                        {formatMaskedMoney(goal.currentAmount, hideFinancialValues)}
                      </span>
                      <span className="text-xs text-slate-600 dark:text-slate-300">
                        Alvo:{' '}
                        <strong className="text-slate-900 dark:text-white">
                          {formatMaskedMoney(goal.targetAmount, hideFinancialValues)}
                        </strong>
                      </span>
                    </div>

                    <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-700 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-200"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: isCompleted
                            ? barColors.completed
                            : barColors.active,
                        }}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs font-tabular">
                      <span
                        className={`font-semibold inline-flex items-center gap-1 ${
                          isCompleted ? 'status-surplus-text' : 'text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {isCompleted && (
                          <CheckCircle2
                            className="w-3.5 h-3.5 shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <span>
                          {isCompleted
                            ? 'Meta concluída (100%)'
                            : `${formatPercent(pct)} concluído`}
                        </span>
                      </span>
                      {!isCompleted && (
                        <span className="text-slate-600 dark:text-slate-300">
                          Faltam {formatMaskedMoney(remaining, hideFinancialValues)}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Projeção de Ritmo */}
                  {!isCompleted &&
                    (suggestedMonthly > 0 || estimatedMonthsAtCurrentPace) && (
                      <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700/70 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                        <span className="inline-flex items-center gap-1 font-medium text-slate-700 dark:text-slate-200">
                          <TrendingUp
                            className="w-3.5 h-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>Ritmo sugerido:</span>
                        </span>
                        {suggestedMonthly > 0 && monthsLeft && (
                          <span className="font-tabular">
                            guarde {formatMaskedMoney(suggestedMonthly, hideFinancialValues)}/mês por{' '}
                            {monthsLeft} {monthsLeft === 1 ? 'mês' : 'meses'}
                          </span>
                        )}
                        {estimatedMonthsAtCurrentPace && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-tabular">
                              Com o que sobra hoje: ~
                              {estimatedMonthsAtCurrentPace}{' '}
                              {estimatedMonthsAtCurrentPace === 1
                                ? 'mês'
                                : 'meses'}
                            </span>
                          </>
                        )}
                      </div>
                    )}
                </div>

                {/* Atalhos de 1 Clique + Valor Personalizado */}
                <div className="pt-2.5 border-t border-slate-200/80 dark:border-slate-700/80 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[50, 100, 250].map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => void onContributeGoal(goal.id, val)}
                        className="btn-3d-light h-7 px-2.5 text-xs font-bold font-tabular text-blue-700 dark:text-sky-300 rounded-lg whitespace-nowrap"
                      >
                        + {currencySymbol} {val}
                      </button>
                    ))}
                    {monthlyBalance >= 10 && !isCompleted && (
                      <button
                        type="button"
                        onClick={() =>
                          void onContributeGoal(
                            goal.id,
                            Math.min(remaining, Math.round(monthlyBalance))
                          )
                        }
                        className="btn-3d-light h-7 px-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 rounded-lg whitespace-nowrap"
                      >
                        + Usar sobra ({formatMaskedMoney(Math.min(remaining, monthlyBalance), hideFinancialValues)})
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      inputMode="decimal"
                      value={inputValue}
                      onChange={(e) =>
                        setContributionInputs((prev) => ({
                          ...prev,
                          [goal.id]: sanitizeDecimalInput(e.target.value),
                        }))
                      }
                      placeholder="Outro valor (R$)"
                      aria-label={`Valor para guardar em ${goal.title}`}
                      className="input-3d-well flex-1 min-w-0 h-9 px-3 text-xs font-tabular text-slate-900 dark:text-white rounded-xl placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={parseCurrencyInput(inputValue) <= 0}
                      onClick={() => void handleContribute(goal.id)}
                      className={`btn-3d-dark h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-semibold text-white rounded-xl disabled:opacity-45 disabled:pointer-events-none whitespace-nowrap shrink-0 ${getFeedbackClass(
                        `save-goal-${goal.id}`
                      )}`}
                    >
                      <PiggyBank className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Guardar</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
