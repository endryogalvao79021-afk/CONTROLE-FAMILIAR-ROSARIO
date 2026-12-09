import { motion } from 'motion/react';
import { ArrowDownRight, TrendingDown, TrendingUp, Volume2 } from 'lucide-react';
import { useTweenedNumber } from '../hooks/useTweenedNumber';
import { ColorBlindMode } from '../types/finance';
import { formatMaskedMoney, formatPercent } from '../utils/formatters';
import { speakPtBr } from '../utils/speech';

interface SummaryCardsProps {
  totalIncome: number;
  incomeCount: number;
  totalMonthlyExpense: number;
  monthlyExpenseCount: number;
  totalAnnualExpense: number;
  annualExpenseCount: number;
  annualMonthlyAverage: number;
  monthlyBalance: number;
  colorBlindMode?: ColorBlindMode;
  reduceMotion?: boolean;
  hideFinancialValues?: boolean;
  hideHomeBalance?: boolean;
  voiceReadout?: boolean;
  iconDescriptions?: boolean;
  simplifiedLanguage?: boolean;
  onJumpToSection?: (sectionId: string) => void;
}

export function SummaryCards({
  totalIncome,
  incomeCount,
  totalMonthlyExpense,
  monthlyExpenseCount,
  totalAnnualExpense,
  annualExpenseCount,
  annualMonthlyAverage,
  monthlyBalance,
  colorBlindMode = 'none',
  reduceMotion = false,
  hideFinancialValues = false,
  hideHomeBalance = false,
  voiceReadout = false,
  iconDescriptions = false,
  simplifiedLanguage = true,
  onJumpToSection,
}: SummaryCardsProps) {
  const isSurplus = monthlyBalance >= 0;
  const committedRatio =
    totalIncome > 0 ? (totalMonthlyExpense / totalIncome) * 100 : 0;
  const balanceWithAnnualReserve = monthlyBalance - annualMonthlyAverage;
  const showExplicitPolarity = colorBlindMode !== 'none';

  const tweenDisabled = reduceMotion || hideFinancialValues;
  const animatedIncome = useTweenedNumber(totalIncome, { disabled: tweenDisabled });
  const animatedMonthlyExpense = useTweenedNumber(totalMonthlyExpense, {
    disabled: tweenDisabled,
  });
  const animatedAnnualExpense = useTweenedNumber(totalAnnualExpense, {
    disabled: tweenDisabled,
  });
  const animatedAnnualAvg = useTweenedNumber(annualMonthlyAverage, {
    disabled: tweenDisabled,
  });
  const animatedBalance = useTweenedNumber(monthlyBalance, {
    disabled: reduceMotion || hideFinancialValues || hideHomeBalance,
  });
  const animatedBalanceWithAnnual = useTweenedNumber(balanceWithAnnualReserve, {
    disabled: reduceMotion || hideFinancialValues || hideHomeBalance,
  });

  const maskBalance = hideFinancialValues || hideHomeBalance;

  const jumpTo = (id: string) => {
    if (onJumpToSection) {
      onJumpToSection(id);
      return;
    }
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSpeakSummary = (e: React.MouseEvent) => {
    e.stopPropagation();
    const spoken = maskBalance
      ? 'Os valores de saldo estão ocultos pelo modo de privacidade visual.'
      : simplifiedLanguage
        ? `Resumo atual: tudo que entra de ${formatMaskedMoney(totalIncome, false)}, gastos do mês de ${formatMaskedMoney(totalMonthlyExpense, false)} e ${
            isSurplus ? 'sobra' : 'falta'
          } de ${formatMaskedMoney(Math.abs(monthlyBalance), false)}.`
        : `Resumo financeiro: receitas totais de ${formatMaskedMoney(totalIncome, false)}, despesas mensais de ${formatMaskedMoney(totalMonthlyExpense, false)} e ${
            isSurplus ? 'superávit' : 'déficit'
          } de ${formatMaskedMoney(Math.abs(monthlyBalance), false)}.`;
    speakPtBr(spoken);
  };

  return (
    <section
      id="resumo"
      aria-label="Resumo da Renda e Gastos"
      className="scroll-mt-24"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        {/* Quanto entra por mês / Receita Mensal */}
        <motion.button
          type="button"
          initial={reduceMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.22, delay: reduceMotion ? 0 : 0 }}
          onClick={() => jumpTo('bloco-renda')}
          className="surface-3d-interactive rounded-3xl p-5 flex flex-col justify-between gap-3 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600"
        >
          <div className="w-full flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100">
              {simplifiedLanguage ? 'Quanto entra no mês' : 'Receita Mensal'}
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-tabular">
              {incomeCount} {incomeCount === 1 ? 'fonte' : 'fontes'}
            </span>
          </div>
          <p className="text-2xl sm:text-[26px] font-extrabold tracking-tight text-slate-900 dark:text-white font-tabular py-1">
            {formatMaskedMoney(animatedIncome, hideFinancialValues)}
          </p>
          <div className="w-full flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300 pt-2 border-t border-slate-200/70 dark:border-slate-700/70">
            <span>{simplifiedLanguage ? 'Salários e extras' : 'Fontes de receita'}</span>
            <span className="inline-flex items-center gap-0.5 font-semibold text-blue-700 dark:text-sky-400 shrink-0">
              <span>Editar</span>
              <ArrowDownRight className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
          </div>
        </motion.button>

        {/* Gastos de todo mês / Despesas Mensais */}
        <motion.button
          type="button"
          initial={reduceMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.22, delay: reduceMotion ? 0 : 0.04 }}
          onClick={() => jumpTo('bloco-despesas-mensais')}
          className="surface-3d-interactive rounded-3xl p-5 flex flex-col justify-between gap-3 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600"
        >
          <div className="w-full flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100">
              {simplifiedLanguage ? 'Gastos de todo mês' : 'Despesas Mensais'}
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-tabular">
              {monthlyExpenseCount}{' '}
              {monthlyExpenseCount === 1 ? 'item' : 'itens'}
            </span>
          </div>
          <p className="text-2xl sm:text-[26px] font-extrabold tracking-tight text-slate-900 dark:text-white font-tabular py-1">
            {formatMaskedMoney(animatedMonthlyExpense, hideFinancialValues)}
          </p>
          <div className="w-full flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300 font-tabular pt-2 border-t border-slate-200/70 dark:border-slate-700/70">
            <span className="truncate">
              {totalIncome > 0
                ? `${simplifiedLanguage ? 'Usa' : 'Compromete'} ${formatPercent(committedRatio)}`
                : simplifiedLanguage
                  ? 'Sem renda informada'
                  : 'Sem receita informada'}
            </span>
            <span className="inline-flex items-center gap-0.5 font-semibold text-blue-700 dark:text-sky-400 shrink-0">
              <span>Editar</span>
              <ArrowDownRight className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
          </div>
        </motion.button>

        {/* Gastos de 1 vez por ano / Despesas Anuais */}
        <motion.button
          type="button"
          initial={reduceMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.22, delay: reduceMotion ? 0 : 0.08 }}
          onClick={() => jumpTo('bloco-despesas-anuais')}
          className="surface-3d-interactive rounded-3xl p-5 flex flex-col justify-between gap-3 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600"
        >
          <div className="w-full flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100">
              {simplifiedLanguage ? 'Gastos do ano' : 'Despesas Anuais'}
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-tabular">
              {annualExpenseCount}{' '}
              {annualExpenseCount === 1 ? 'item' : 'itens'}
            </span>
          </div>
          <p className="text-2xl sm:text-[26px] font-extrabold tracking-tight text-slate-900 dark:text-white font-tabular py-1">
            {formatMaskedMoney(animatedAnnualExpense, hideFinancialValues)}
          </p>
          <div className="w-full flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300 font-tabular pt-2 border-t border-slate-200/70 dark:border-slate-700/70">
            <span className="truncate">
              {simplifiedLanguage ? 'Guardar:' : 'Provisão:'}{' '}
              <strong className="text-slate-900 dark:text-white">
                {formatMaskedMoney(animatedAnnualAvg, hideFinancialValues)}
              </strong>
              /mês
            </span>
            <span className="inline-flex items-center gap-0.5 font-semibold text-blue-700 dark:text-sky-400 shrink-0">
              <span>Editar</span>
              <ArrowDownRight className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
          </div>
        </motion.button>

        {/* Quanto sobra/falta ou Superávit/Déficit */}
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.22, delay: reduceMotion ? 0 : 0.12 }}
          className={`rounded-3xl p-5 flex flex-col justify-between gap-3 text-left ${
            isSurplus ? 'surface-3d-surplus' : 'surface-3d-deficit'
          }`}
        >
          <div className="w-full flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => jumpTo('graficos')}
              className="text-left focus-visible:outline-2 focus-visible:outline-blue-600 rounded-lg"
            >
              <h2
                className={`text-sm font-bold ${
                  isSurplus ? 'status-surplus-text' : 'status-deficit-text'
                }`}
              >
                {isSurplus
                  ? simplifiedLanguage
                    ? 'Quanto sobra'
                    : 'Superávit Mensal'
                  : simplifiedLanguage
                    ? 'Quanto falta'
                    : 'Déficit Mensal'}
              </h2>
            </button>
            <div className="flex items-center gap-1.5">
              {voiceReadout && (
                <button
                  type="button"
                  onClick={handleSpeakSummary}
                  data-compact-btn
                  aria-label="Ouvir valores do resumo em voz alta"
                  title="Ouvir resumo"
                  className="h-7 w-7 rounded-lg inline-flex items-center justify-center bg-white/80 dark:bg-slate-900/70 text-slate-700 dark:text-sky-300 hover:bg-white dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 shrink-0"
                >
                  <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                  isSurplus ? 'status-surplus-text' : 'status-deficit-text'
                }`}
              >
                {isSurplus ? (
                  <>
                    <TrendingUp
                      className="w-4 h-4 shrink-0"
                      aria-hidden="true"
                    />
                    <span>
                      {simplifiedLanguage
                        ? showExplicitPolarity
                          ? 'No azul (+)'
                          : 'No azul'
                        : showExplicitPolarity
                          ? 'Superávit (+)'
                          : 'Superávit'}
                    </span>
                  </>
                ) : (
                  <>
                    <TrendingDown
                      className="w-4 h-4 shrink-0"
                      aria-hidden="true"
                    />
                    <span>
                      {simplifiedLanguage
                        ? showExplicitPolarity
                          ? 'No vermelho (−)'
                          : 'No vermelho'
                        : showExplicitPolarity
                          ? 'Déficit (−)'
                          : 'Déficit'}
                    </span>
                  </>
                )}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => jumpTo('graficos')}
            className="w-full text-left focus-visible:outline-2 focus-visible:outline-blue-600 rounded-xl"
          >
            <p
              className={`text-2xl sm:text-[26px] font-extrabold tracking-tight font-tabular py-1 ${
                isSurplus ? 'status-surplus-text' : 'status-deficit-text'
              }`}
            >
              {formatMaskedMoney(animatedBalance, maskBalance)}
            </p>
            {iconDescriptions && (
              <span className="text-[11px] text-slate-600 dark:text-slate-300 block">
                {isSurplus
                  ? 'Ícone de seta para cima: saldo positivo'
                  : 'Ícone de seta para baixo: saldo negativo'}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => jumpTo('graficos')}
            className={`w-full flex items-center justify-between gap-2 text-xs font-tabular pt-2 border-t text-left ${
              isSurplus ? 'status-surplus-muted' : 'status-deficit-muted'
            }`}
          >
            <span className="truncate">
              {totalAnnualExpense > 0
                ? `${simplifiedLanguage ? 'Com reserva anual:' : 'Saldo projetado anual:'} ${formatMaskedMoney(animatedBalanceWithAnnual, maskBalance)}`
                : simplifiedLanguage
                  ? 'Renda menos gastos do mês'
                  : 'Receitas menos despesas mensais'}
            </span>
            <span className="inline-flex items-center gap-0.5 font-semibold shrink-0">
              <span>Gráficos</span>
              <ArrowDownRight className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
          </button>
        </motion.div>
      </div>
    </section>
  );
}
