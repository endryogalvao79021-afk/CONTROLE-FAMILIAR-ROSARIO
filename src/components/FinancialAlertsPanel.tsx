import { motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  BellRing,
  CheckCircle2,
  Lightbulb,
  PieChart,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { UserPreferences, WorkspaceTab } from '../types/finance';
import { formatMaskedMoney, formatPercent } from '../utils/formatters';
import {
  PushPermissionStatus,
  SmartAlertsEvaluationResult,
} from '../utils/smartAlerts';

interface FinancialAlertsPanelProps {
  evaluation: SmartAlertsEvaluationResult;
  totalIncome: number;
  totalMonthlyExpense: number;
  monthlyBalance: number;
  preferences: UserPreferences;
  pushPermission: PushPermissionStatus;
  reduceMotion?: boolean;
  onRequestPushPermission: () => Promise<void> | void;
  onToggleSmartAlerts: () => void;
  onNavigateTab: (tab: WorkspaceTab, sectionId?: string) => void;
  onDismissAlert?: (signature: string) => void;
}

export function FinancialAlertsPanel({
  evaluation,
  totalIncome,
  totalMonthlyExpense,
  monthlyBalance,
  preferences,
  pushPermission,
  reduceMotion = false,
  onRequestPushPermission,
  onToggleSmartAlerts,
  onNavigateTab,
  onDismissAlert,
}: FinancialAlertsPanelProps) {
  const maskValues =
    preferences.hideFinancialValues || preferences.hideNotificationValues;
  const formatMoney = (val: number) => formatMaskedMoney(val, maskValues);

  const statusStyles =
    evaluation.status === 'red'
      ? {
          card: 'surface-3d-deficit border-rose-300/90 dark:border-rose-500/45',
          badge:
            'bg-rose-600 text-white shadow-[0_2px_10px_rgba(225,29,72,0.35)]',
          badgeLabel: 'Vermelho · Atenção imediata',
          iconWrap:
            'bg-rose-600 text-white shadow-[0_6px_16px_-4px_rgba(225,29,72,0.45)]',
          Icon: ShieldAlert,
        }
      : evaluation.status === 'yellow'
        ? {
            card: 'surface-3d border-amber-300/90 dark:border-amber-500/45 bg-gradient-to-br from-amber-50/90 via-white/90 to-orange-50/80 dark:from-amber-950/35 dark:via-slate-900/90 dark:to-amber-950/25',
            badge:
              'bg-amber-500 text-slate-950 shadow-[0_2px_10px_rgba(245,158,11,0.35)]',
            badgeLabel: 'Amarelo · Ponto de atenção',
            iconWrap:
              'bg-amber-500 text-slate-950 shadow-[0_6px_16px_-4px_rgba(245,158,11,0.45)]',
            Icon: AlertTriangle,
          }
        : {
            card: 'surface-3d-surplus border-emerald-300/90 dark:border-emerald-500/45',
            badge:
              'bg-emerald-600 text-white shadow-[0_2px_10px_rgba(5,150,105,0.32)]',
            badgeLabel: 'Verde · Situação equilibrada',
            iconWrap:
              'bg-emerald-600 text-white shadow-[0_6px_16px_-4px_rgba(5,150,105,0.4)]',
            Icon: CheckCircle2,
          };

  const StatusIcon = statusStyles.Icon;
  const maxBar = Math.max(1, totalIncome, totalMonthlyExpense);
  const incomeBarPct = Math.min(100, (totalIncome / maxBar) * 100);
  const expenseBarPct = Math.min(100, (totalMonthlyExpense / maxBar) * 100);

  return (
    <motion.section
      id="alertas-financeiros"
      aria-label="Alertas Financeiros"
      initial={reduceMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduceMotion ? 0.01 : 0.24, ease: [0.22, 1, 0.36, 1] }}
      className="space-y-4 scroll-mt-24"
    >
      {/* Card Resumo com Semáforo (Vermelho / Amarelo / Verde) */}
      <article className={`${statusStyles.card} rounded-3xl p-5 sm:p-6 space-y-5`}>
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <span
              className={`w-11 h-11 rounded-2xl inline-flex items-center justify-center shrink-0 ${statusStyles.iconWrap}`}
              aria-hidden="true"
            >
              <StatusIcon className="w-5 h-5" />
            </span>
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-extrabold text-slate-950 dark:text-white">
                  Alertas Financeiros
                </h2>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wide ${statusStyles.badge}`}
                >
                  {statusStyles.badgeLabel}
                </span>
              </div>
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {evaluation.statusTitle}
              </p>
              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                {evaluation.statusDescription}
              </p>
            </div>
          </div>

          {/* Controles rápidos de monitoramento e push */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {pushPermission !== 'unsupported' && (
              <button
                type="button"
                onClick={() => void onRequestPushPermission()}
                className="btn-3d-light h-9 px-3 rounded-xl inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap"
              >
                <BellRing className="w-3.5 h-3.5 text-indigo-600 dark:text-violet-300 shrink-0" aria-hidden="true" />
                <span>
                  {pushPermission === 'granted' && preferences.smartAlertsPushEnabled
                    ? 'Notificações push ativas'
                    : pushPermission === 'denied'
                      ? 'Notificação bloqueada no navegador'
                      : 'Ativar alertas push'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleSmartAlerts}
              aria-pressed={preferences.smartAlertsEnabled}
              className="btn-3d-light h-9 px-3 rounded-xl inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap"
            >
              <Bell className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {preferences.smartAlertsEnabled
                  ? 'Monitoramento ativo'
                  : 'Monitoramento pausado'}
              </span>
            </button>
          </div>
        </div>

        {/* Grade interna: Comparação Receitas vs Despesas + Categorias que mais consomem */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-2 border-t border-slate-200/70 dark:border-slate-700/70">
          {/* Comparação Receitas vs Despesas */}
          <div className="lg:col-span-6 rounded-2xl bg-white/75 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700/70 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                {monthlyBalance >= 0 ? (
                  <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                ) : (
                  <TrendingDown className="w-4 h-4 text-rose-600 dark:text-rose-400" aria-hidden="true" />
                )}
                <span>Comparação Receitas vs Despesas</span>
              </span>
              <span
                className={`text-xs font-bold font-tabular ${
                  monthlyBalance >= 0
                    ? 'status-surplus-text'
                    : 'status-deficit-text'
                }`}
              >
                {monthlyBalance >= 0 ? 'Saldo positivo' : 'Saldo negativo'}:{' '}
                {formatMoney(Math.abs(monthlyBalance))}
              </span>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    Receitas no período
                  </span>
                  <span className="font-bold font-tabular status-surplus-text">
                    {formatMoney(totalIncome)}
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-200/75 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                    style={{ width: `${totalIncome > 0 ? Math.max(4, incomeBarPct) : 0}%` }}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    Despesas no período
                  </span>
                  <span className="font-bold font-tabular status-deficit-text">
                    {formatMoney(totalMonthlyExpense)}
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-200/75 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-rose-500 transition-all duration-300"
                    style={{
                      width: `${
                        totalMonthlyExpense > 0 ? Math.max(4, expenseBarPct) : 0
                      }%`,
                    }}
                  />
                </div>
              </div>
            </div>

            {preferences.smartAlertsBudgetLimit > 0 && (
              <p className="text-[11px] text-slate-600 dark:text-slate-300 font-tabular pt-1 border-t border-slate-200/70 dark:border-slate-700/70">
                Limite mensal configurado:{' '}
                <strong className="text-slate-900 dark:text-white">
                  {formatMoney(preferences.smartAlertsBudgetLimit)}
                </strong>
              </p>
            )}
          </div>

          {/* Categorias que mais consomem dinheiro */}
          <div className="lg:col-span-6 rounded-2xl bg-white/75 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700/70 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                <PieChart className="w-4 h-4 text-indigo-600 dark:text-violet-300" aria-hidden="true" />
                <span>Categorias que mais consomem dinheiro</span>
              </span>
              <button
                type="button"
                onClick={() =>
                  onNavigateTab('spreadsheet', 'bloco-despesas-mensais')
                }
                className="text-xs font-semibold text-indigo-700 dark:text-violet-300 hover:underline"
              >
                Revisar gastos
              </button>
            </div>

            {evaluation.topCategories.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
                Nenhuma despesa mensal cadastrada ainda para analisar categorias.
              </p>
            ) : (
              <ul className="space-y-2">
                {evaluation.topCategories.slice(0, 4).map((cat) => (
                  <li key={cat.id} className="space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                        {cat.name}
                      </span>
                      <span className="font-tabular text-slate-700 dark:text-slate-200 shrink-0">
                        {formatMoney(cat.amount)}{' '}
                        <strong className="text-slate-950 dark:text-white">
                          ({formatPercent(cat.shareOfExpense)})
                        </strong>
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-200/75 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.max(4, Math.min(100, cat.shareOfExpense))}%`,
                          backgroundColor: cat.color,
                        }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Alertas Recentes */}
        <div className="space-y-2.5 pt-2 border-t border-slate-200/70 dark:border-slate-700/70">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
              Alertas recentes ({evaluation.alerts.length})
            </h3>
          </div>

          {!preferences.smartAlertsEnabled ? (
            <p className="text-xs text-slate-600 dark:text-slate-300">
              O monitoramento automático está desativado. Clique em &ldquo;Monitoramento pausado&rdquo; acima para reativar os alertas.
            </p>
          ) : evaluation.alerts.length === 0 ? (
            <div className="rounded-2xl bg-white/70 dark:bg-slate-900/65 border border-emerald-200/80 dark:border-emerald-500/30 p-3.5 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                Tudo em ordem por aqui: nenhum alerta de gasto excessivo, saldo negativo ou meta em risco foi detectado nos seus registros atuais.
              </span>
            </div>
          ) : (
            <div className="space-y-2.5">
              {evaluation.alerts.map((alert) => {
                const isRed = alert.severity === 'red';
                return (
                  <div
                    key={alert.id}
                    className={`rounded-2xl p-3.5 border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
                      isRed
                        ? 'bg-rose-50/90 dark:bg-rose-950/50 border-rose-200 dark:border-rose-500/40'
                        : 'bg-amber-50/90 dark:bg-amber-950/45 border-amber-200 dark:border-amber-500/40'
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                            isRed ? 'bg-rose-600' : 'bg-amber-500'
                          }`}
                          aria-hidden="true"
                        />
                        <h4
                          className={`text-xs sm:text-sm font-bold ${
                            isRed
                              ? 'text-rose-950 dark:text-rose-100'
                              : 'text-amber-950 dark:text-amber-100'
                          }`}
                        >
                          {alert.title}
                        </h4>
                      </div>
                      <p
                        className={`text-xs leading-relaxed ${
                          isRed
                            ? 'text-rose-900 dark:text-rose-200'
                            : 'text-amber-900 dark:text-amber-200'
                        }`}
                      >
                        {alert.message}
                      </p>
                      <p className="text-[11px] font-medium text-slate-700 dark:text-slate-300">
                        Sugestão: {alert.suggestion}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          onNavigateTab(alert.targetTab, alert.targetSectionId)
                        }
                        className="btn-3d-light h-8 px-3 rounded-xl inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white whitespace-nowrap"
                      >
                        <span>Ver detalhes</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      {onDismissAlert && (
                        <button
                          type="button"
                          onClick={() => onDismissAlert(alert.signature)}
                          className="h-8 px-2.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-800/70"
                        >
                          Ok
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Sugestões para melhorar a organização financeira */}
        {evaluation.suggestions.length > 0 && (
          <div className="space-y-2.5 pt-2 border-t border-slate-200/70 dark:border-slate-700/70">
            <h3 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
              <Lightbulb className="w-3.5 h-3.5 text-amber-500" aria-hidden="true" />
              <span>Sugestões para sua organização financeira</span>
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {evaluation.suggestions.map((sug) => (
                <button
                  key={sug.id}
                  type="button"
                  onClick={() =>
                    onNavigateTab(sug.targetTab, sug.targetSectionId)
                  }
                  className="text-left rounded-2xl p-3 bg-white/75 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700/75 hover:border-indigo-300 dark:hover:border-violet-500/50 transition-all space-y-1 cursor-pointer group"
                >
                  <span className="flex items-center justify-between gap-2 text-xs font-bold text-slate-900 dark:text-white group-hover:text-indigo-700 dark:group-hover:text-violet-300">
                    <span className="truncate">{sug.title}</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  </span>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                    {sug.description}
                  </p>
                </button>
              ))}
            </div>
          </div>
        )}
      </article>
    </motion.section>
  );
}
