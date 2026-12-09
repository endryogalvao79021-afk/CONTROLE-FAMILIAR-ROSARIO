import {
  AlertTriangle,
  ArrowRight,
  Bell,
  BellOff,
  BellRing,
  CheckCircle2,
  Clock,
  RotateCcw,
  Volume2,
  X,
} from 'lucide-react';
import { BillPayable, BillReminderLeadDays } from '../types/finance';
import {
  BILL_REMINDER_LEAD_OPTIONS,
  getUpcomingBillAlerts,
} from '../utils/billReminders';
import {
  formatBRL,
  formatDateByRegion,
  formatMaskedMoney,
} from '../utils/formatters';
import { speakPtBr } from '../utils/speech';

interface BillRemindersCardProps {
  bills: BillPayable[];
  remindersEnabled: boolean;
  daysBefore: BillReminderLeadDays;
  dismissedKeys: string[];
  hideFinancialValues?: boolean;
  hideNotificationValues?: boolean;
  voiceReadout?: boolean;
  simplifiedLanguage?: boolean;
  onToggleRemindersEnabled: () => void;
  onChangeDaysBefore: (days: BillReminderLeadDays) => void;
  onDismissAlert: (reminderKey: string) => void;
  onRestoreDismissedAlerts: () => void;
  onToggleBillPaid: (id: string) => Promise<void> | void;
  onOpenBillsTab?: () => void;
}

export function BillRemindersCard({
  bills,
  remindersEnabled,
  daysBefore,
  dismissedKeys,
  hideFinancialValues = false,
  hideNotificationValues = false,
  voiceReadout = false,
  simplifiedLanguage = true,
  onToggleRemindersEnabled,
  onChangeDaysBefore,
  onDismissAlert,
  onRestoreDismissedAlerts,
  onToggleBillPaid,
  onOpenBillsTab,
}: BillRemindersCardProps) {
  const maskAmounts = hideFinancialValues || hideNotificationValues;

  const { activeAlerts, dismissedCount } = remindersEnabled
    ? getUpcomingBillAlerts(bills, daysBefore, dismissedKeys)
    : { activeAlerts: [], dismissedCount: 0 };

  const selectedLeadLabel =
    BILL_REMINDER_LEAD_OPTIONS.find((opt) => opt.value === daysBefore)?.label ??
    `${daysBefore} dias antes`;

  const hasOverdue = activeAlerts.some((a) => a.severity === 'overdue');

  const handleSpeakAlerts = () => {
    if (!remindersEnabled) {
      speakPtBr('Os lembretes de vencimento estão desativados.');
      return;
    }
    if (activeAlerts.length === 0) {
      speakPtBr(
        `Nenhuma conta vence no prazo configurado de ${selectedLeadLabel.toLowerCase()}.`
      );
      return;
    }
    const itemsText = activeAlerts
      .slice(0, 4)
      .map((alert) =>
        maskAmounts
          ? `${alert.bill.title}, ${alert.urgencyLabel.toLowerCase()}`
          : `${alert.bill.title}, ${alert.urgencyLabel.toLowerCase()}, valor de ${formatBRL(
              alert.bill.amount
            )}`
      )
      .join('. ');
    speakPtBr(
      `Você tem ${activeAlerts.length} ${
        activeAlerts.length === 1 ? 'lembrete de conta' : 'lembretes de contas'
      }. ${itemsText}.`
    );
  };

  return (
    <article
      id="lembretes-vencimento"
      aria-label="Lembretes e notificações de contas a pagar"
      className={`rounded-3xl p-4 sm:p-5 space-y-3.5 scroll-mt-24 ${
        hasOverdue ? 'surface-3d-deficit' : 'surface-3d'
      }`}
    >
      {/* Cabeçalho + Seletor de Prazo + Ativar/Pausar */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <span
            className={`w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0 shadow-sm ${
              !remindersEnabled
                ? 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                : activeAlerts.length > 0
                  ? hasOverdue
                    ? 'bg-rose-600 text-white'
                    : 'bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-600 text-white'
                  : 'bg-indigo-100 dark:bg-indigo-950/70 text-indigo-700 dark:text-violet-300'
            }`}
            aria-hidden="true"
          >
            {!remindersEnabled ? (
              <BellOff className="w-4 h-4" />
            ) : activeAlerts.length > 0 ? (
              <BellRing className="w-4 h-4" />
            ) : (
              <Bell className="w-4 h-4" />
            )}
          </span>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                {simplifiedLanguage
                  ? 'Lembretes de Contas'
                  : 'Notificações de Vencimento'}
              </h3>
              {remindersEnabled && activeAlerts.length > 0 && (
                <span
                  className={`text-xs font-bold font-tabular ${
                    hasOverdue
                      ? 'status-deficit-text'
                      : 'text-indigo-700 dark:text-violet-300'
                  }`}
                >
                  · {activeAlerts.length}{' '}
                  {activeAlerts.length === 1 ? 'aviso' : 'avisos'}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 simplified-hide">
              {!remindersEnabled
                ? 'Alertas pausados. Reative quando quiser receber avisos de contas próximas.'
                : activeAlerts.length > 0
                  ? `Contas vencidas ou com vencimento até ${selectedLeadLabel.toLowerCase()}.`
                  : `Tudo em dia: nenhuma conta vence até ${selectedLeadLabel.toLowerCase()}.`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex items-center gap-1.5">
            <label
              htmlFor="bill-reminder-lead-select"
              className="text-xs font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap"
            >
              Avisar:
            </label>
            <select
              id="bill-reminder-lead-select"
              value={daysBefore}
              disabled={!remindersEnabled}
              onChange={(e) =>
                onChangeDaysBefore(
                  Number(e.target.value) as BillReminderLeadDays
                )
              }
              aria-label="Prazo para avisar antes do vencimento"
              className="input-3d-well h-8 px-2.5 text-xs font-semibold text-slate-900 dark:text-white rounded-xl focus:outline-none disabled:opacity-50"
            >
              {BILL_REMINDER_LEAD_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {voiceReadout && (
            <button
              type="button"
              onClick={handleSpeakAlerts}
              aria-label="Ouvir lembretes de contas em voz alta"
              className="btn-3d-light h-8 px-2.5 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 dark:text-sky-300 rounded-xl whitespace-nowrap"
            >
              <Volume2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Ouvir</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleRemindersEnabled}
            aria-pressed={remindersEnabled}
            className="btn-3d-light h-8 px-3 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 rounded-xl whitespace-nowrap"
          >
            {remindersEnabled ? (
              <>
                <BellOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Pausar</span>
              </>
            ) : (
              <>
                <BellRing className="w-3.5 h-3.5 shrink-0 text-indigo-600 dark:text-violet-300" aria-hidden="true" />
                <span>Ativar alertas</span>
              </>
            )}
          </button>

          {onOpenBillsTab && (
            <button
              type="button"
              onClick={onOpenBillsTab}
              className="btn-3d-light h-8 px-3 inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 dark:text-violet-300 rounded-xl whitespace-nowrap"
            >
              <span>Ver contas</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Lista de Alertas Ativos */}
      {remindersEnabled && activeAlerts.length > 0 && (
        <ul className="divide-y divide-slate-200/75 dark:divide-slate-700/70 border-t border-slate-200/75 dark:border-slate-700/70 pt-1">
          {activeAlerts.slice(0, 5).map((alert) => {
            const isOverdue = alert.severity === 'overdue';
            const isToday = alert.severity === 'today';
            return (
              <li
                key={alert.reminderKey}
                className="py-2.5 first:pt-2 last:pb-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  {isOverdue ? (
                    <AlertTriangle
                      className="w-4 h-4 status-deficit-text shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                  ) : (
                    <Clock
                      className={`w-4 h-4 shrink-0 mt-0.5 ${
                        isToday
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-indigo-600 dark:text-violet-300'
                      }`}
                      aria-hidden="true"
                    />
                  )}

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {alert.bill.title}
                      </span>
                      <span
                        className={`text-xs font-bold ${
                          isOverdue
                            ? 'status-deficit-text'
                            : isToday
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-indigo-700 dark:text-violet-300'
                        }`}
                      >
                        {alert.urgencyLabel}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 font-tabular">
                      Vencimento: {formatDateByRegion(alert.bill.dueDate)} ·{' '}
                      <strong className="text-slate-900 dark:text-white">
                        {formatMaskedMoney(alert.bill.amount, maskAmounts)}
                      </strong>
                      {alert.bill.category ? ` · ${alert.bill.category}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                  <button
                    type="button"
                    onClick={() => void onToggleBillPaid(alert.bill.id)}
                    className="btn-3d-light h-8 px-2.5 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 rounded-lg whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{simplifiedLanguage ? 'Paguei' : 'Quitar'}</span>
                  </button>

                  <button
                    type="button"
                    data-compact-btn="true"
                    onClick={() => onDismissAlert(alert.reminderKey)}
                    aria-label={`Ocultar lembrete de ${alert.bill.title}`}
                    title="Dispensar este lembrete"
                    className="btn-3d-light h-8 w-8 inline-flex items-center justify-center text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-lg"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {remindersEnabled && activeAlerts.length > 5 && (
        <div className="pt-1 flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
          <span>
            Mostrando os 5 vencimentos mais próximos de {activeAlerts.length}.
          </span>
          {onOpenBillsTab && (
            <button
              type="button"
              onClick={onOpenBillsTab}
              className="font-semibold text-indigo-700 dark:text-violet-300 hover:underline underline-offset-4"
            >
              Ver todos em Contas
            </button>
          )}
        </div>
      )}

      {remindersEnabled && dismissedCount > 0 && (
        <div className="pt-1 border-t border-slate-200/70 dark:border-slate-700/70 flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
          <span>
            {dismissedCount}{' '}
            {dismissedCount === 1
              ? 'lembrete dispensado'
              : 'lembretes dispensados'}
          </span>
          <button
            type="button"
            onClick={onRestoreDismissedAlerts}
            className="inline-flex items-center gap-1 font-semibold text-indigo-700 dark:text-violet-300 hover:underline underline-offset-4"
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
            <span>Mostrar novamente</span>
          </button>
        </div>
      )}
    </article>
  );
}
