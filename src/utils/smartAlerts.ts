import {
  BillPayable,
  ComputedFinancialRow,
  FinancialAlertSeverity,
  FinancialGoal,
  MonthlySnapshot,
  SmartFinancialAlert,
  UserPreferences,
} from '../types/finance';
import { getLocalTodayIso } from './billReminders';
import { formatMaskedMoney, formatPercent } from './formatters';

export interface SmartAlertsEvaluationInput {
  totalIncome: number;
  totalMonthlyExpense: number;
  annualMonthlyAverage: number;
  monthlyBalance: number;
  monthlyExpenses: ComputedFinancialRow[];
  bills: BillPayable[];
  goals: FinancialGoal[];
  snapshots: MonthlySnapshot[];
  preferences: UserPreferences;
}

export interface SmartAlertsEvaluationResult {
  status: FinancialAlertSeverity;
  statusTitle: string;
  statusDescription: string;
  alerts: SmartFinancialAlert[];
  topCategories: {
    id: string;
    name: string;
    amount: number;
    shareOfExpense: number;
    shareOfIncome: number;
    color: string;
  }[];
  suggestions: {
    id: string;
    title: string;
    description: string;
    targetTab: 'dashboard' | 'spreadsheet' | 'bills' | 'goals' | 'history';
    targetSectionId?: string;
  }[];
  incomeVsExpenseRatio: number;
  projectedBalance: number;
  latestSnapshot: MonthlySnapshot | null;
}

export type PushPermissionStatus =
  | 'unsupported'
  | 'default'
  | 'granted'
  | 'denied';

export function getPushPermissionStatus(): PushPermissionStatus {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestPushPermission(): Promise<PushPermissionStatus> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return Notification.permission;
  }
}

export function sendSmartPushNotification(
  title: string,
  body: string,
  onClick?: () => void
): boolean {
  if (
    typeof window === 'undefined' ||
    !('Notification' in window) ||
    Notification.permission !== 'granted'
  ) {
    return false;
  }
  try {
    const notif = new Notification(title, {
      body,
      tag: 'cff-smart-alert',
      icon: '/assets/aistudio/file_00000000f42c820ebf49d4d6ea26f98d_6c86fe5d.png',
    });
    if (onClick) {
      notif.onclick = () => {
        try {
          window.focus();
          onClick();
        } catch {
          // Ignore focus issues in restricted frames
        }
        notif.close();
      };
    }
    return true;
  } catch {
    return false;
  }
}

function roundSignatureMoney(value: number): number {
  return Math.round(value * 100);
}

export function evaluateSmartFinancialAlerts(
  input: SmartAlertsEvaluationInput
): SmartAlertsEvaluationResult {
  const {
    totalIncome,
    totalMonthlyExpense,
    annualMonthlyAverage,
    monthlyBalance,
    monthlyExpenses,
    bills,
    goals,
    snapshots,
    preferences,
  } = input;

  const maskValues =
    preferences.hideFinancialValues || preferences.hideNotificationValues;
  const formatMoney = (val: number) => formatMaskedMoney(val, maskValues);

  const positiveExpenses = monthlyExpenses
    .filter((item) => item.amount > 0)
    .slice()
    .sort((a, b) => b.amount - a.amount);

  const topCategories = positiveExpenses.slice(0, 5).map((item) => ({
    id: item.id,
    name: item.name.trim() || 'Gasto sem nome',
    amount: item.amount,
    shareOfExpense: item.percentage,
    shareOfIncome: totalIncome > 0 ? (item.amount / totalIncome) * 100 : 0,
    color: item.color,
  }));

  const projectedBalance = monthlyBalance - annualMonthlyAverage;
  const incomeVsExpenseRatio =
    totalIncome > 0
      ? (totalMonthlyExpense / totalIncome) * 100
      : totalMonthlyExpense > 0
        ? 100
        : 0;

  const sortedSnapshots = snapshots
    .slice()
    .sort((a, b) => b.savedAt.localeCompare(a.savedAt));
  const latestSnapshot = sortedSnapshots[0] ?? null;

  const alerts: SmartFinancialAlert[] = [];
  const todayIso = getLocalTodayIso();
  const hasRealBudgetData = totalIncome > 0 || totalMonthlyExpense > 0;

  if (preferences.smartAlertsEnabled) {
    // 1. Regra principal: despesas do mês maiores que receitas do mesmo período
    if (
      preferences.smartAlertsOverspend &&
      totalMonthlyExpense > totalIncome &&
      hasRealBudgetData
    ) {
      const deficit = Math.abs(monthlyBalance);
      const message = maskValues
        ? '⚠️ Atenção! Suas despesas estão maiores que suas receitas no período atual (valores ocultos por privacidade). Que tal revisar seus gastos para melhorar sua organização financeira?'
        : `⚠️ Atenção! Suas despesas estão maiores que suas receitas! Você recebeu ${formatMoney(
            totalIncome
          )} e gastou ${formatMoney(
            totalMonthlyExpense
          )}. Seu saldo está negativo em ${formatMoney(
            deficit
          )}. Que tal revisar seus gastos para melhorar sua organização financeira?`;

      alerts.push({
        id: 'alert-expenses-exceed-income',
        signature: `overspend:${roundSignatureMoney(totalIncome)}:${roundSignatureMoney(
          totalMonthlyExpense
        )}`,
        kind: 'expenses_exceed_income',
        severity: 'red',
        title: 'Despesas maiores que receitas no mês',
        message,
        suggestion:
          topCategories[0]
            ? `Comece revisando "${topCategories[0].name}", que representa ${formatPercent(
                topCategories[0].shareOfExpense
              )} dos seus gastos mensais.`
            : 'Revise seus gastos mensais para reequilibrar o orçamento.',
        targetTab: 'spreadsheet',
        targetSectionId: 'bloco-despesas-mensais',
      });
    }

    // 2. Saldo negativo diferenciado (projeção negativa considerando provisão anual ou histórico)
    if (preferences.smartAlertsNegativeBalance && hasRealBudgetData) {
      if (totalMonthlyExpense <= totalIncome && projectedBalance < 0) {
        alerts.push({
          id: 'alert-negative-projected-balance',
          signature: `negbal-proj:${roundSignatureMoney(
            monthlyBalance
          )}:${roundSignatureMoney(annualMonthlyAverage)}`,
          kind: 'negative_balance',
          severity: 'red',
          title: 'Saldo projetado negativo com reserva anual',
          message: maskValues
            ? 'Seu orçamento do mês está positivo, mas fica negativo ao considerar a reserva mensal para gastos anuais.'
            : `Suas receitas cobrem os gastos mensais (sobra de ${formatMoney(
                monthlyBalance
              )}), porém ao descontar ${formatMoney(
                annualMonthlyAverage
              )}/mês das despesas anuais, o saldo final fica negativo em ${formatMoney(
                Math.abs(projectedBalance)
              )}.`,
          suggestion:
            'Reduza despesas mensais ou dilua contas anuais para evitar aperto quando IPTU, IPVA ou seguros vencerem.',
          targetTab: 'spreadsheet',
          targetSectionId: 'bloco-despesas-anuais',
        });
      } else if (
        totalMonthlyExpense > totalIncome &&
        annualMonthlyAverage > 0 &&
        projectedBalance < monthlyBalance
      ) {
        alerts.push({
          id: 'alert-negative-balance-with-annual',
          signature: `negbal-deep:${roundSignatureMoney(projectedBalance)}`,
          kind: 'negative_balance',
          severity: 'yellow',
          title: 'Impacto adicional das despesas anuais no saldo',
          message: maskValues
            ? 'Além do déficit mensal, as obrigações anuais aumentam a pressão sobre o seu saldo.'
            : `Considerando a provisão de ${formatMoney(
                annualMonthlyAverage
              )}/mês para gastos do ano, seu déficit projetado chega a ${formatMoney(
                Math.abs(projectedBalance)
              )}.`,
          suggestion:
            'Planeje reservas antecipadas ou renegocie despesas fixas antes dos vencimentos anuais.',
          targetTab: 'spreadsheet',
          targetSectionId: 'bloco-despesas-anuais',
        });
      }
    }

    // 3. Gastos acima do limite mensal definido pelo usuário
    if (
      preferences.smartAlertsBudgetCap &&
      preferences.smartAlertsBudgetLimit > 0 &&
      totalMonthlyExpense > preferences.smartAlertsBudgetLimit
    ) {
      const excess = totalMonthlyExpense - preferences.smartAlertsBudgetLimit;
      const critical = totalMonthlyExpense > preferences.smartAlertsBudgetLimit * 1.15;
      alerts.push({
        id: 'alert-budget-limit',
        signature: `cap:${roundSignatureMoney(
          preferences.smartAlertsBudgetLimit
        )}:${roundSignatureMoney(totalMonthlyExpense)}`,
        kind: 'budget_limit_exceeded',
        severity: critical ? 'red' : 'yellow',
        title: 'Gastos acima do limite definido',
        message: maskValues
          ? 'Suas despesas mensais ultrapassaram o teto de gastos configurado nas preferências.'
          : `Seus gastos de ${formatMoney(
              totalMonthlyExpense
            )} ultrapassaram seu limite mensal de ${formatMoney(
              preferences.smartAlertsBudgetLimit
            )} em ${formatMoney(excess)}.`,
        suggestion:
          'Ajuste lançamentos variáveis nesta semana ou atualize seu limite em Configurações se sua rotina mudou.',
        targetTab: 'spreadsheet',
        targetSectionId: 'bloco-despesas-mensais',
      });
    }

    // 4. Aumento significativo nas despesas em comparação ao último fechamento salvo
    if (
      preferences.smartAlertsExpenseSpike &&
      latestSnapshot &&
      latestSnapshot.totalMonthlyExpense > 0 &&
      totalMonthlyExpense > latestSnapshot.totalMonthlyExpense
    ) {
      const diff = totalMonthlyExpense - latestSnapshot.totalMonthlyExpense;
      const pctIncrease = (diff / latestSnapshot.totalMonthlyExpense) * 100;
      if (pctIncrease >= 15) {
        alerts.push({
          id: 'alert-expense-spike',
          signature: `spike:${latestSnapshot.id}:${roundSignatureMoney(
            totalMonthlyExpense
          )}`,
          kind: 'expense_spike',
          severity: pctIncrease >= 35 ? 'red' : 'yellow',
          title: `Aumento significativo nos gastos (+${Math.round(pctIncrease)}%)`,
          message: maskValues
            ? `Seus gastos atuais subiram ${Math.round(
                pctIncrease
              )}% em relação ao mês salvo "${latestSnapshot.label}".`
            : `Seus gastos subiram ${Math.round(pctIncrease)}% (${formatMoney(
                diff
              )} a mais) em comparação com "${latestSnapshot.label}" (${formatMoney(
                latestSnapshot.totalMonthlyExpense
              )}).`,
          suggestion:
            'Compare os itens atuais com o histórico salvo para identificar qual conta teve reajuste.',
          targetTab: 'history',
        });
      }
    }

    // 5. Categoria / item com gasto elevado
    if (
      preferences.smartAlertsHighCategories &&
      totalMonthlyExpense > 0 &&
      topCategories.length > 0
    ) {
      const top = topCategories[0];
      const concentratedExpense =
        positiveExpenses.length >= 2 && top.shareOfExpense >= 35;
      const heavyOnIncome = totalIncome > 0 && top.shareOfIncome >= 45;

      if (concentratedExpense || heavyOnIncome) {
        alerts.push({
          id: `alert-high-category-${top.id}`,
          signature: `highcat:${top.id}:${roundSignatureMoney(top.amount)}:${roundSignatureMoney(
            totalIncome
          )}`,
          kind: 'high_category',
          severity: top.shareOfIncome >= 60 ? 'red' : 'yellow',
          title: `Concentração elevada em "${top.name}"`,
          message: maskValues
            ? `O gasto "${top.name}" concentra ${formatPercent(
                top.shareOfExpense
              )} das despesas mensais.`
            : `"${top.name}" consome ${formatMoney(top.amount)} (${formatPercent(
                top.shareOfExpense
              )} dos seus gastos${
                totalIncome > 0
                  ? ` e ${formatPercent(top.shareOfIncome)} da sua renda`
                  : ''
              }).`,
          suggestion:
            'Avalie se é possível reduzir 10% deste item ou dividir custos para ganhar fôlego no mês.',
          targetTab: 'spreadsheet',
          targetSectionId: 'bloco-despesas-mensais',
        });
      }
    }

    // 6. Metas financeiras não alcançadas / em risco pelo prazo
    if (preferences.smartAlertsUnmetGoals && goals.length > 0) {
      const behindGoals = goals.filter((goal) => {
        if (goal.currentAmount >= goal.targetAmount) return false;
        const pct =
          goal.targetAmount > 0
            ? (goal.currentAmount / goal.targetAmount) * 100
            : 0;
        if (goal.deadline && goal.deadline < todayIso) {
          return true;
        }
        if (goal.deadline) {
          const daysLeft = Math.ceil(
            (new Date(`${goal.deadline}T00:00:00`).getTime() -
              new Date(`${todayIso}T00:00:00`).getTime()) /
              86400000
          );
          if (daysLeft <= 45 && pct < 75) {
            return true;
          }
        }
        return false;
      });

      if (behindGoals.length > 0) {
        const primary = behindGoals[0];
        const remaining = Math.max(
          0,
          primary.targetAmount - primary.currentAmount
        );
        const isExpired = Boolean(
          primary.deadline && primary.deadline < todayIso
        );
        alerts.push({
          id: `alert-unmet-goal-${primary.id}`,
          signature: `goal:${primary.id}:${roundSignatureMoney(
            primary.currentAmount
          )}:${primary.deadline}`,
          kind: 'unmet_goal',
          severity: isExpired ? 'yellow' : 'yellow',
          title: isExpired
            ? `Meta "${primary.title}" com prazo vencido`
            : `Meta "${primary.title}" precisa de reforço`,
          message: maskValues
            ? `${behindGoals.length} ${
                behindGoals.length === 1
                  ? 'meta financeira ainda não foi alcançada'
                  : 'metas financeiras ainda não foram alcançadas'
              } dentro do prazo previsto.`
            : `${
                isExpired
                  ? `O prazo da meta "${primary.title}" venceu e ainda faltam ${formatMoney(
                      remaining
                    )}.`
                  : `Faltam ${formatMoney(
                      remaining
                    )} para concluir "${primary.title}" com o prazo se aproximando.`
              }`,
          suggestion:
            monthlyBalance > 0
              ? 'Use parte da sobra mensal ou ajuste a data-limite na aba Metas.'
              : 'Reajuste o prazo da meta e priorize equilibrar os gastos mensais primeiro.',
          targetTab: 'goals',
        });
      }
    }
  }

  // Classificação geral por cores (Vermelho / Amarelo / Verde)
  const hasRed = alerts.some((a) => a.severity === 'red');
  const hasYellow = alerts.some((a) => a.severity === 'yellow');

  let status: FinancialAlertSeverity = 'green';
  if (hasRed) {
    status = 'red';
  } else if (hasYellow) {
    status = 'yellow';
  } else if (
    hasRealBudgetData &&
    totalIncome > 0 &&
    incomeVsExpenseRatio >= 85 &&
    monthlyBalance >= 0
  ) {
    status = 'yellow';
  }

  let statusTitle = 'Situação financeira equilibrada';
  let statusDescription =
    'Suas receitas cobrem as despesas registradas e não há alertas críticos no período.';

  if (!hasRealBudgetData) {
    status = 'green';
    statusTitle = 'Pronto para monitorar suas finanças';
    statusDescription =
      'Cadastre suas receitas e despesas na aba Gastos e Renda para acompanhar alertas automáticos em tempo real.';
  } else if (status === 'red') {
    statusTitle = 'Situação financeira negativa';
    statusDescription =
      totalMonthlyExpense > totalIncome
        ? 'Seus gastos ultrapassaram as receitas do período. Vale agir agora para retomar o controle.'
        : 'Seu saldo projetado está pressionado. Confira os alertas prioritários abaixo.';
  } else if (status === 'yellow') {
    statusTitle = 'Ponto de atenção no orçamento';
    statusDescription =
      alerts.length > 0
        ? 'Existem sinais de atenção em categorias, metas ou variação de gastos.'
        : `Você já comprometeu ${Math.round(
            incomeVsExpenseRatio
          )}% da sua renda mensal. Mantenha margem de segurança.`;
  }

  // Sugestões práticas de organização financeira baseadas exclusivamente nos dados reais
  const suggestions: SmartAlertsEvaluationResult['suggestions'] = [];
  const pendingOverdue = bills.filter(
    (b) => b.status === 'pending' && b.dueDate < todayIso
  );

  if (totalMonthlyExpense > totalIncome && hasRealBudgetData) {
    const gap = totalMonthlyExpense - totalIncome;
    suggestions.push({
      id: 'sug-close-gap',
      title: 'Zerar diferença entre gastos e renda',
      description: maskValues
        ? 'Revise os gastos variáveis para reduzir o valor que ultrapassa sua renda mensal.'
        : `Busque cortar ou renegociar ${formatMoney(
            gap
          )} nos gastos do mês para voltar ao azul.`,
      targetTab: 'spreadsheet',
      targetSectionId: 'bloco-despesas-mensais',
    });
  }

  if (topCategories[0]) {
    const cut10 = topCategories[0].amount * 0.1;
    suggestions.push({
      id: 'sug-top-cat',
      title: `Otimizar "${topCategories[0].name}"`,
      description: maskValues
        ? 'Reduzir 10% do seu maior gasto mensal gera alívio imediato no orçamento.'
        : `Reduzindo apenas 10% em "${topCategories[0].name}", você economiza ${formatMoney(
            cut10
          )}/mês (${formatMoney(cut10 * 12)}/ano).`,
      targetTab: 'spreadsheet',
      targetSectionId: 'bloco-despesas-mensais',
    });
  }

  if (pendingOverdue.length > 0) {
    suggestions.push({
      id: 'sug-overdue-bills',
      title: `Regularizar ${pendingOverdue.length} ${
        pendingOverdue.length === 1 ? 'conta vencida' : 'contas vencidas'
      }`,
      description:
        'Priorize boletos em atraso para evitar juros e multas desnecessários.',
      targetTab: 'bills',
    });
  }

  if (monthlyBalance > 0 && goals.length > 0) {
    const openGoal = goals.find((g) => g.currentAmount < g.targetAmount);
    if (openGoal) {
      suggestions.push({
        id: 'sug-goal-boost',
        title: `Direcionar sobra para "${openGoal.title}"`,
        description: maskValues
          ? 'Aproveite o saldo positivo do mês para acelerar sua meta.'
          : `Com a sobra de ${formatMoney(
              monthlyBalance
            )}, você pode guardar parte desse valor hoje na sua meta.`,
        targetTab: 'goals',
      });
    }
  } else if (suggestions.length === 0 && hasRealBudgetData) {
    suggestions.push({
      id: 'sug-snapshot',
      title: 'Registrar fechamento no Histórico',
      description:
        'Salve o resumo deste mês para acompanhar se os gastos estão subindo ou caindo ao longo do tempo.',
      targetTab: 'history',
    });
  }

  return {
    status,
    statusTitle,
    statusDescription,
    alerts,
    topCategories,
    suggestions: suggestions.slice(0, 3),
    incomeVsExpenseRatio,
    projectedBalance,
    latestSnapshot,
  };
}
