import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Lightbulb,
  MessageSquare,
  RefreshCw,
  TrendingUp,
} from 'lucide-react';
import { ComputedFinancialRow } from '../types/finance';
import { formatMaskedMoney } from '../utils/formatters';
import { AiRobotIllustration } from './ThemeIllustrations';

interface FinancialTip {
  expenseFocus: string;
  title: string;
  action: string;
}

interface AiSavingsTipsProps {
  familyName: string;
  incomes: ComputedFinancialRow[];
  totalIncome: number;
  monthlyExpenses: ComputedFinancialRow[];
  totalMonthlyExpense: number;
  annualExpenses: ComputedFinancialRow[];
  totalAnnualExpense: number;
  monthlyBalance: number;
  hideFinancialValues?: boolean;
  iconDescriptions?: boolean;
  simplifiedLanguage?: boolean;
  rosarioTheme?: boolean;
  onOpenChat?: (initialQuestion?: string) => void;
}

export function AiSavingsTips({
  familyName,
  incomes,
  totalIncome,
  monthlyExpenses,
  totalMonthlyExpense,
  annualExpenses,
  totalAnnualExpense,
  monthlyBalance,
  hideFinancialValues = false,
  iconDescriptions = false,
  simplifiedLanguage = true,
  rosarioTheme = false,
  onOpenChat,
}: AiSavingsTipsProps) {
  const [tips, setTips] = useState<FinancialTip[]>([]);
  const [summary, setSummary] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generatedSignature, setGeneratedSignature] = useState<string | null>(
    null
  );
  const [checkedTips, setCheckedTips] = useState<Record<string, boolean>>({});
  const [robotWave, setRobotWave] = useState(false);

  const positiveMonthly = useMemo(
    () => monthlyExpenses.filter((item) => item.amount > 0),
    [monthlyExpenses]
  );
  const positiveAnnual = useMemo(
    () => annualExpenses.filter((item) => item.amount > 0),
    [annualExpenses]
  );
  const positiveIncomes = useMemo(
    () => incomes.filter((item) => item.amount > 0),
    [incomes]
  );

  const hasExpenses = positiveMonthly.length > 0 || positiveAnnual.length > 0;

  const topExpense = useMemo(() => {
    const all = [
      ...positiveMonthly.map((item) => ({
        name: item.name.trim() || 'Despesa mensal',
        amount: item.amount,
        period: '/mês',
      })),
      ...positiveAnnual.map((item) => ({
        name: item.name.trim() || 'Despesa anual',
        amount: item.amount / 12,
        rawAmount: item.amount,
        period: '/ano',
      })),
    ];
    if (all.length === 0) return null;
    all.sort((a, b) => b.amount - a.amount);
    const highest = all[0];
    return {
      name: highest.name,
      displayAmount:
        'rawAmount' in highest && typeof highest.rawAmount === 'number'
          ? `${formatMaskedMoney(highest.rawAmount, hideFinancialValues)}${highest.period}`
          : `${formatMaskedMoney(highest.amount, hideFinancialValues)}${highest.period}`,
    };
  }, [positiveMonthly, positiveAnnual, hideFinancialValues]);

  const currentSignature = useMemo(() => {
    return JSON.stringify({
      incomes: positiveIncomes.map((i) => [i.name.trim(), i.amount]),
      monthly: positiveMonthly.map((m) => [m.name.trim(), m.amount]),
      annual: positiveAnnual.map((a) => [a.name.trim(), a.amount]),
    });
  }, [positiveIncomes, positiveMonthly, positiveAnnual]);

  const isStale =
    generatedSignature !== null && generatedSignature !== currentSignature;

  const handleGenerateTips = async () => {
    if (!hasExpenses || loading) return;

    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/financial-tips', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          familyName,
          totalIncome,
          totalMonthlyExpense,
          totalAnnualExpense,
          monthlyBalance,
          incomes: positiveIncomes.map((item) => ({
            name: item.name.trim() || 'Fonte de renda',
            amount: item.amount,
            percentage: item.percentage,
          })),
          monthlyExpenses: positiveMonthly.map((item) => ({
            name: item.name.trim() || 'Despesa mensal',
            amount: item.amount,
            percentage: item.percentage,
          })),
          annualExpenses: positiveAnnual.map((item) => ({
            name: item.name.trim() || 'Despesa anual',
            amount: item.amount,
            percentage: item.percentage,
          })),
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        summary?: string;
        tips?: FinancialTip[];
        error?: string;
      };

      if (!response.ok) {
        throw new Error(
          data.error ||
            'Não foi possível gerar as dicas financeiras no momento.'
        );
      }

      if (!Array.isArray(data.tips) || data.tips.length === 0) {
        throw new Error(
          'Nenhuma dica foi retornada para os dados informados.'
        );
      }

      setSummary(data.summary ?? null);
      setTips(data.tips);
      setCheckedTips({});
      setGeneratedSignature(currentSignature);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Erro inesperado ao consultar as dicas financeiras.'
      );
    } finally {
      setLoading(false);
    }
  };

  const toggleTipDone = (key: string) => {
    setCheckedTips((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <section
      id="dicas-ia"
      aria-label="Dicas da IA"
      className="surface-3d rounded-3xl p-5 sm:p-6 scroll-mt-24 space-y-5"
    >
      {/* Cabeçalho Light Moderno */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-950/70 border border-amber-200 dark:border-amber-700/60 text-amber-600 dark:text-amber-400 inline-flex items-center justify-center shrink-0">
            <Lightbulb className="w-5 h-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Dicas da IA</h2>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>Assistente financeiro inteligente</span>
              {isStale && !loading && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-amber-700 dark:text-amber-400">
                    Valores alterados desde a última análise
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleGenerateTips}
            disabled={!hasExpenses || loading}
            className="btn-3d-light h-10 px-4 inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-900 dark:text-white rounded-full disabled:opacity-45 disabled:pointer-events-none whitespace-nowrap shrink-0"
          >
            <RefreshCw
              className={`w-4 h-4 shrink-0 ${loading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>
              {loading
                ? 'Analisando...'
                : tips.length > 0
                  ? 'Atualizar Dicas'
                  : 'Gerar Dicas'}
            </span>
          </button>

          {onOpenChat && (
            <button
              type="button"
              onClick={() => onOpenChat()}
              className="btn-3d-dark h-10 px-5 inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-white rounded-full whitespace-nowrap shrink-0"
            >
              <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Perguntar</span>
            </button>
          )}
        </div>
      </div>

      {/* Área do Robô Clicável + Balão de Mensagem */}
      <div className="flex flex-col sm:flex-row items-center gap-5">
        <button
          type="button"
          onClick={() => {
            setRobotWave(true);
            window.setTimeout(() => setRobotWave(false), 350);
            if (hasExpenses && tips.length === 0) {
              void handleGenerateTips();
            } else {
              onOpenChat?.();
            }
          }}
          title="Clique para gerar dicas ou abrir o chat"
          aria-label="Assistente virtual: clique para gerar dicas ou abrir o chat"
          className={`shrink-0 rounded-2xl transition-transform duration-200 cursor-pointer hover:scale-105 active:scale-95 flex flex-col items-center ${
            robotWave ? '-translate-y-1.5 scale-105' : ''
          }`}
        >
          <AiRobotIllustration className="w-28 h-28" rosarioTheme={rosarioTheme} />
          {iconDescriptions && (
            <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 mt-1">
              Robô assistente de economia
            </span>
          )}
        </button>

        <div className="flex-1 w-full rounded-2xl bg-white/85 dark:bg-slate-900/80 border border-white dark:border-slate-700/80 p-4 sm:p-5 shadow-[0_6px_20px_-6px_rgba(37,99,235,0.14)] dark:shadow-[0_6px_20px_-6px_rgba(2,6,23,0.6)] flex items-center justify-between gap-4">
          <div className="flex-1 min-w-0 space-y-2 text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
            {!hasExpenses ? (
              <p>
                Insira pelo menos um gasto do mês ou do ano para que eu possa sugerir onde economizar.
              </p>
            ) : loading ? (
              <div
                className="space-y-2"
                aria-busy="true"
                aria-label="Carregando dicas financeiras"
              >
                <div className="h-4 w-3/4 rounded bg-slate-200/80 dark:bg-slate-700/70 animate-pulse" />
                <div className="h-3.5 w-1/2 rounded bg-slate-200/70 dark:bg-slate-700/60 animate-pulse" />
              </div>
            ) : error ? (
              <div role="alert" className="flex items-start gap-2 text-red-700 dark:text-rose-400">
                <AlertCircle
                  className="w-4 h-4 mt-0.5 shrink-0"
                  aria-hidden="true"
                />
                <span>{error}</span>
              </div>
            ) : summary ? (
              <p className="font-medium text-slate-800 dark:text-slate-100">{summary}</p>
            ) : monthlyBalance >= 0 ? (
              <p>
                <strong className="text-slate-950 dark:text-white">
                  {simplifiedLanguage
                    ? 'Você está indo muito bem!'
                    : 'Orçamento em superávit!'}
                </strong>{' '}
                {simplifiedLanguage ? 'Está sobrando' : 'Superávit mensal de'}{' '}
                <strong className="font-tabular status-surplus-text">
                  {formatMaskedMoney(monthlyBalance, hideFinancialValues)}
                </strong>{' '}
                {simplifiedLanguage ? 'no mês' : ''}
                {topExpense
                  ? `. ${simplifiedLanguage ? 'Maior gasto atual' : 'Maior despesa atual'}: ${topExpense.name} (${topExpense.displayAmount}).`
                  : '.'}{' '}
                Clique no robô ou em <strong>Gerar Dicas</strong> para ideias personalizadas.
              </p>
            ) : (
              <p>
                Atenção:{' '}
                {simplifiedLanguage
                  ? 'os gastos superam a renda em'
                  : 'déficit mensal de'}{' '}
                <strong className="font-tabular status-deficit-text">
                  {formatMaskedMoney(Math.abs(monthlyBalance), hideFinancialValues)}
                </strong>
                {topExpense
                  ? ` (${simplifiedLanguage ? 'maior peso' : 'principal despesa'}: ${topExpense.name} · ${topExpense.displayAmount}).`
                  : '.'}{' '}
                Clique em <strong>Gerar Dicas</strong> para saber onde{' '}
                {simplifiedLanguage ? 'cortar primeiro' : 'otimizar despesas'}.
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() =>
              onOpenChat?.(
                topExpense
                  ? `Como posso reduzir meu gasto com ${topExpense.name} (${topExpense.displayAmount})?`
                  : 'Como posso melhorar o saldo da família este mês?'
              )
            }
            title="Perguntar sobre economia no chat"
            aria-label="Perguntar sobre economia no chat"
            className="hidden sm:inline-flex w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-50 to-cyan-100 dark:from-emerald-950/80 dark:to-cyan-950/80 border border-emerald-200/80 dark:border-emerald-700/60 items-center justify-center text-emerald-600 dark:text-emerald-400 hover:scale-105 transition-transform shrink-0 cursor-pointer"
          >
            <TrendingUp className="w-6 h-6" />
          </button>
        </div>
      </div>

      {/* Lista de Dicas Geradas Interativas */}
      {tips.length > 0 && !loading && !error && (
        <div
          className={`pt-4 border-t border-slate-200/80 dark:border-slate-700/80 grid grid-cols-1 ${
            tips.length === 1
              ? 'md:grid-cols-1'
              : tips.length === 2
                ? 'md:grid-cols-2'
                : tips.length === 4
                  ? 'md:grid-cols-2 xl:grid-cols-4'
                  : 'md:grid-cols-3'
          } divide-y md:divide-y-0 md:divide-x divide-slate-200/80 dark:divide-slate-700/80`}
        >
          {tips.map((tip, index) => {
            const tipKey = `${tip.title}-${index}`;
            const isDone = Boolean(checkedTips[tipKey]);
            return (
              <article
                key={tipKey}
                className="py-3 md:py-1 md:px-5 first:pt-0 first:md:pl-0 last:pb-0 last:md:pr-0 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <span className="text-xs font-medium text-blue-700 dark:text-sky-400 font-tabular">
                    {tip.expenseFocus}
                  </span>
                  <h3
                    className={`text-sm font-bold leading-snug ${
                      isDone
                        ? 'line-through text-slate-400 dark:text-slate-500'
                        : 'text-slate-900 dark:text-white'
                    }`}
                  >
                    {tip.title}
                  </h3>
                  <p className="text-xs sm:text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed">
                    {tip.action}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => toggleTipDone(tipKey)}
                    aria-pressed={isDone}
                    className={`h-7 px-2.5 inline-flex items-center gap-1 text-xs font-semibold rounded-lg transition-all ${
                      isDone
                        ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-700/60'
                        : 'btn-3d-light text-slate-800 dark:text-slate-100'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isDone ? 'Aplicando' : 'Vou fazer isso'}</span>
                  </button>

                  {onOpenChat && (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenChat(
                          `Me ajude a colocar esta dica em prática: "${tip.title}" (${tip.action})`
                        )
                      }
                      className="text-xs font-semibold text-blue-700 dark:text-sky-400 hover:underline underline-offset-4 whitespace-nowrap"
                    >
                      Explicar melhor
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
