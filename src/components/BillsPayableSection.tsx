import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  Bell,
  BellOff,
  BellRing,
  CalendarClock,
  Check,
  CheckCircle2,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useActionFeedback } from '../hooks/useActionFeedback';
import { useTweenedNumber } from '../hooks/useTweenedNumber';
import { BillPayable, BillReminderLeadDays } from '../types/finance';
import {
  getLocalTodayIso,
  getUpcomingBillAlerts,
} from '../utils/billReminders';
import {
  formatDateByRegion,
  formatMaskedMoney,
  getActiveLocaleConfig,
  parseCurrencyInput,
  sanitizeDecimalInput,
} from '../utils/formatters';
import { BillRemindersCard } from './BillRemindersCard';

interface BillsPayableSectionProps {
  bills: BillPayable[];
  hideFinancialValues?: boolean;
  hideNotificationValues?: boolean;
  reduceMotion?: boolean;
  hapticFeedback?: boolean;
  voiceReadout?: boolean;
  simplifiedLanguage?: boolean;
  billRemindersEnabled?: boolean;
  billReminderDaysBefore?: BillReminderLeadDays;
  onToggleBillRemindersEnabled?: () => void;
  onChangeBillReminderDaysBefore?: (days: BillReminderLeadDays) => void;
  onAddBill: (
    bill: Omit<BillPayable, 'id' | 'status' | 'paidAt'>
  ) => Promise<boolean | void> | boolean | void;
  onUpdateBill?: (bill: BillPayable) => Promise<void> | void;
  onToggleBillPaid: (id: string) => Promise<void> | void;
  onDeleteBill: (id: string) => Promise<void> | void;
}

type BillFilter = 'all' | 'pending' | 'overdue' | 'paid';
type BillSortField = 'dueDate' | 'amount';

const BILL_CATEGORIES = [
  'Moradia',
  'Energia / Água',
  'Internet / Celular',
  'Cartão de Crédito',
  'Educação',
  'Saúde',
  'Transporte',
  'Impostos',
  'Outros',
];

const QUICK_BILL_TEMPLATES = [
  { title: 'Conta de Luz', category: 'Energia / Água', recurring: true },
  { title: 'Conta de Água', category: 'Energia / Água', recurring: true },
  { title: 'Internet', category: 'Internet / Celular', recurring: true },
  { title: 'Aluguel', category: 'Moradia', recurring: true },
  { title: 'Cartão de Crédito', category: 'Cartão de Crédito', recurring: false },
];

const DISMISSED_REMINDERS_STORAGE_KEY = 'cff-dismissed-bill-reminders-v1';

function loadDismissedReminderKeys(): string[] {
  try {
    const raw = window.localStorage.getItem(DISMISSED_REMINDERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string')
      : [];
  } catch {
    return [];
  }
}

export function BillsPayableSection({
  bills,
  hideFinancialValues = false,
  hideNotificationValues = false,
  reduceMotion = false,
  hapticFeedback = false,
  voiceReadout = false,
  simplifiedLanguage = true,
  billRemindersEnabled = true,
  billReminderDaysBefore = 3,
  onToggleBillRemindersEnabled,
  onChangeBillReminderDaysBefore,
  onAddBill,
  onUpdateBill,
  onToggleBillPaid,
  onDeleteBill,
}: BillsPayableSectionProps) {
  const { triggerSuccess, getFeedbackClass } = useActionFeedback(hapticFeedback);
  const currencySymbol = getActiveLocaleConfig().currencySymbol;
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Moradia');
  const [rawAmount, setRawAmount] = useState('');
  const [dueDate, setDueDate] = useState(getLocalTodayIso);
  const [recurring, setRecurring] = useState(false);
  const [filter, setFilter] = useState<BillFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortField, setSortField] = useState<BillSortField>('dueDate');
  const [sortAsc, setSortAsc] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [dismissedReminderKeys, setDismissedReminderKeys] = useState<string[]>(
    loadDismissedReminderKeys
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(
        DISMISSED_REMINDERS_STORAGE_KEY,
        JSON.stringify(dismissedReminderKeys)
      );
    } catch {
      // Ignore storage errors
    }
  }, [dismissedReminderKeys]);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState('Moradia');
  const [editRawAmount, setEditRawAmount] = useState('');
  const [editDueDate, setEditDueDate] = useState('');

  const today = getLocalTodayIso();
  const reminderStatus = useMemo(
    () =>
      billRemindersEnabled
        ? getUpcomingBillAlerts(bills, billReminderDaysBefore, dismissedReminderKeys)
        : { activeAlerts: [], dismissedCount: 0, allMatchingCount: 0 },
    [bills, billRemindersEnabled, billReminderDaysBefore, dismissedReminderKeys]
  );

  const metrics = useMemo(() => {
    const pending = bills.filter((b) => b.status === 'pending');
    const overdue = pending.filter((b) => b.dueDate < today);
    const paid = bills.filter((b) => b.status === 'paid');
    return {
      pendingCount: pending.length,
      pendingTotal: pending.reduce((acc, b) => acc + b.amount, 0),
      overdueCount: overdue.length,
      overdueTotal: overdue.reduce((acc, b) => acc + b.amount, 0),
      paidCount: paid.length,
      paidTotal: paid.reduce((acc, b) => acc + b.amount, 0),
    };
  }, [bills, today]);

  const tweenDisabled = reduceMotion || hideFinancialValues;
  const animatedPendingTotal = useTweenedNumber(metrics.pendingTotal, {
    disabled: tweenDisabled,
  });
  const animatedOverdueTotal = useTweenedNumber(metrics.overdueTotal, {
    disabled: tweenDisabled,
  });
  const animatedPaidTotal = useTweenedNumber(metrics.paidTotal, {
    disabled: tweenDisabled,
  });

  const filteredBills = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bills
      .filter((b) => {
        if (filter === 'pending' && b.status !== 'pending') return false;
        if (filter === 'paid' && b.status !== 'paid') return false;
        if (filter === 'overdue' && (b.status !== 'pending' || b.dueDate >= today))
          return false;
        if (
          q &&
          !b.title.toLowerCase().includes(q) &&
          !b.category.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.status !== b.status) return a.status === 'pending' ? -1 : 1;
        if (sortField === 'amount') {
          return sortAsc ? a.amount - b.amount : b.amount - a.amount;
        }
        return sortAsc
          ? a.dueDate.localeCompare(b.dueDate)
          : b.dueDate.localeCompare(a.dueDate);
      });
  }, [bills, filter, searchQuery, today, sortField, sortAsc]);

  const handleSortToggle = (field: BillSortField) => {
    if (sortField === field) {
      setSortAsc((prev) => !prev);
    } else {
      setSortField(field);
      setSortAsc(field === 'dueDate');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseCurrencyInput(rawAmount);
    if (!title.trim() || amount <= 0 || !dueDate) return;

    setSubmitting(true);
    try {
      const ok = await onAddBill({
        title: title.trim(),
        category,
        amount,
        dueDate,
        recurring,
      });
      if (ok !== false) {
        triggerSuccess('save-bill');
        setTitle('');
        setRawAmount('');
        setRecurring(false);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (bill: BillPayable) => {
    setEditingId(bill.id);
    setEditTitle(bill.title);
    setEditCategory(bill.category);
    setEditRawAmount(bill.amount.toFixed(2).replace('.', ','));
    setEditDueDate(bill.dueDate);
  };

  const saveEdit = async (bill: BillPayable) => {
    const amount = parseCurrencyInput(editRawAmount);
    if (!editTitle.trim() || amount <= 0 || !editDueDate) return;
    if (onUpdateBill) {
      await onUpdateBill({
        ...bill,
        title: editTitle.trim(),
        category: editCategory,
        amount,
        dueDate: editDueDate,
      });
    }
    setEditingId(null);
  };

  return (
    <section
      id="contas-a-pagar"
      aria-label="Contas a Pagar"
      className="space-y-6 scroll-mt-24"
    >
      {/* Cabeçalho + Botão de Notificações + KPIs Clicáveis */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            Contas do Mês
          </h2>
          <p className="simplified-hide text-sm text-slate-600 dark:text-slate-300 mt-0.5">
            Anote boletos e contas com data de vencimento. Clique nos cartões abaixo para filtrar ou em editar para mudar o valor.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setNotificationsOpen((prev) => !prev)}
          aria-expanded={notificationsOpen}
          aria-controls="lembretes-vencimento"
          aria-label={
            billRemindersEnabled && reminderStatus.activeAlerts.length > 0
              ? `Notificações de contas a pagar (${reminderStatus.activeAlerts.length} ${
                  reminderStatus.activeAlerts.length === 1
                    ? 'vencimento'
                    : 'vencimentos'
                })`
              : 'Abrir notificações e lembretes de vencimento'
          }
          className={`h-10 px-3.5 rounded-xl inline-flex items-center gap-2 text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto ${
            billRemindersEnabled && reminderStatus.activeAlerts.length > 0
              ? 'text-rose-700 dark:text-rose-300 bg-rose-50/95 dark:bg-rose-950/60 hover:bg-rose-100 dark:hover:bg-rose-900/70 border border-rose-200/80 dark:border-rose-500/40 shadow-sm'
              : 'btn-3d-light text-slate-800 dark:text-slate-100'
          }`}
        >
          {!billRemindersEnabled ? (
            <BellOff className="w-4 h-4 shrink-0" aria-hidden="true" />
          ) : reminderStatus.activeAlerts.length > 0 ? (
            <BellRing className="w-4 h-4 shrink-0" aria-hidden="true" />
          ) : (
            <Bell
              className="w-4 h-4 shrink-0 text-indigo-600 dark:text-violet-300"
              aria-hidden="true"
            />
          )}
          <span>Notificações</span>
          {billRemindersEnabled && reminderStatus.activeAlerts.length > 0 && (
            <span className="font-tabular px-1.5 py-0.5 rounded-md bg-rose-600 text-white text-[11px] leading-none">
              {reminderStatus.activeAlerts.length}
            </span>
          )}
        </button>
      </div>

      {notificationsOpen && (
        <div className="animate-menu-reveal">
          <BillRemindersCard
            bills={bills}
            remindersEnabled={billRemindersEnabled}
            daysBefore={billReminderDaysBefore}
            dismissedKeys={dismissedReminderKeys}
            hideFinancialValues={hideFinancialValues}
            hideNotificationValues={hideNotificationValues}
            voiceReadout={voiceReadout}
            simplifiedLanguage={simplifiedLanguage}
            onToggleRemindersEnabled={() => onToggleBillRemindersEnabled?.()}
            onChangeDaysBefore={(days) => onChangeBillReminderDaysBefore?.(days)}
            onDismissAlert={(key) =>
              setDismissedReminderKeys((prev) =>
                prev.includes(key) ? prev : [...prev, key]
              )
            }
            onRestoreDismissedAlerts={() => setDismissedReminderKeys([])}
            onToggleBillPaid={onToggleBillPaid}
          />
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() =>
            setFilter((prev) => (prev === 'pending' ? 'all' : 'pending'))
          }
          aria-pressed={filter === 'pending'}
          className={`surface-3d-interactive rounded-2xl p-4 space-y-1 text-left cursor-pointer ${
            filter === 'pending' ? 'ring-2 ring-blue-600 dark:ring-sky-400' : ''
          }`}
        >
          <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
            <span className="font-semibold">Total a Pagar</span>
            <span className="font-tabular">
              {metrics.pendingCount}{' '}
              {metrics.pendingCount === 1 ? 'conta' : 'contas'}
            </span>
          </div>
          <p className="text-2xl font-bold font-tabular text-slate-900 dark:text-white">
            {formatMaskedMoney(animatedPendingTotal, hideFinancialValues)}
          </p>
        </button>

        <button
          type="button"
          onClick={() =>
            setFilter((prev) => (prev === 'overdue' ? 'all' : 'overdue'))
          }
          aria-pressed={filter === 'overdue'}
          className={`rounded-2xl p-4 space-y-1 text-left cursor-pointer transition-transform hover:-translate-y-0.5 ${
            metrics.overdueCount > 0 ? 'surface-3d-deficit' : 'surface-3d'
          } ${filter === 'overdue' ? 'ring-2 ring-rose-600 dark:ring-rose-400' : ''}`}
        >
          <div className="flex items-center justify-between text-xs">
            <span
              className={`font-semibold ${
                metrics.overdueCount > 0
                  ? 'status-deficit-text'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Vencidas
            </span>
            <span
              className={`font-tabular ${
                metrics.overdueCount > 0
                  ? 'status-deficit-text font-semibold'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {metrics.overdueCount}{' '}
              {metrics.overdueCount === 1 ? 'atrasada' : 'atrasadas'}
            </span>
          </div>
          <p
            className={`text-2xl font-bold font-tabular ${
              metrics.overdueCount > 0
                ? 'status-deficit-text'
                : 'text-slate-900 dark:text-white'
            }`}
          >
            {formatMaskedMoney(animatedOverdueTotal, hideFinancialValues)}
          </p>
        </button>

        <button
          type="button"
          onClick={() =>
            setFilter((prev) => (prev === 'paid' ? 'all' : 'paid'))
          }
          aria-pressed={filter === 'paid'}
          className={`surface-3d-surplus rounded-2xl p-4 space-y-1 text-left cursor-pointer ${
            filter === 'paid' ? 'ring-2 ring-emerald-600 dark:ring-emerald-400' : ''
          }`}
        >
          <div className="flex items-center justify-between text-xs status-surplus-text">
            <span className="font-semibold">Contas Pagas</span>
            <span className="font-tabular">
              {metrics.paidCount}{' '}
              {metrics.paidCount === 1 ? 'quitada' : 'quitadas'}
            </span>
          </div>
          <p className="text-2xl font-bold font-tabular status-surplus-text">
            {formatMaskedMoney(animatedPaidTotal, hideFinancialValues)}
          </p>
        </button>
      </div>

      {/* Formulário de Nova Conta a Pagar com Modelos Rápidos */}
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="surface-3d rounded-3xl p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Anotar uma conta ou boleto
          </h3>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-500 dark:text-slate-400 mr-1">Preencher rápido:</span>
            {QUICK_BILL_TEMPLATES.map((tpl) => (
              <button
                key={tpl.title}
                type="button"
                onClick={() => {
                  setTitle(tpl.title);
                  setCategory(tpl.category);
                  setRecurring(tpl.recurring);
                  document.getElementById('bill-amount')?.focus();
                }}
                className="btn-3d-light h-7 px-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100 rounded-lg whitespace-nowrap"
              >
                {tpl.title}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
          <div className="lg:col-span-4 space-y-1">
            <label
              htmlFor="bill-title"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Descrição da conta
            </label>
            <input
              id="bill-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex.: Conta de luz, Aluguel, Internet"
              className="input-3d-well w-full h-10 px-3 text-sm text-slate-900 dark:text-white rounded-xl placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
            />
          </div>

          <div className="lg:col-span-3 space-y-1">
            <label
              htmlFor="bill-category"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Categoria
            </label>
            <select
              id="bill-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="input-3d-well w-full h-10 px-3 text-sm text-slate-900 dark:text-white rounded-xl focus:outline-none"
            >
              {BILL_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2 space-y-1">
            <label
              htmlFor="bill-amount"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Valor ({currencySymbol})
            </label>
            <input
              id="bill-amount"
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

          <div className="lg:col-span-3 space-y-1">
            <label
              htmlFor="bill-due-date"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Vencimento
            </label>
            <input
              id="bill-due-date"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="input-3d-well w-full h-10 px-3 text-sm font-tabular text-slate-900 dark:text-white rounded-xl focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={recurring}
              onChange={(e) => setRecurring(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 dark:bg-slate-900 text-slate-900 dark:text-sky-400 focus:ring-slate-900 dark:focus:ring-sky-400"
            />
            <span>Essa conta se repete todo mês</span>
          </label>

          <button
            type="submit"
            disabled={
              submitting || !title.trim() || parseCurrencyInput(rawAmount) <= 0
            }
            className={`btn-3d-dark h-10 px-4 inline-flex items-center justify-center gap-2 text-xs sm:text-sm font-semibold text-white rounded-xl disabled:opacity-45 disabled:pointer-events-none whitespace-nowrap shrink-0 ${getFeedbackClass(
              'save-bill'
            )}`}
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Salvar conta</span>
          </button>
        </div>
      </form>

      {/* Tabela de Contas com Filtro, Busca, Ordenação e Edição Inline */}
      <div className="surface-3d rounded-3xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200/80 dark:border-slate-700/80 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div
            role="tablist"
            aria-label="Filtrar contas a pagar"
            className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900/90 rounded-xl border border-slate-200/80 dark:border-slate-700/80"
          >
            {(
              [
                { id: 'all', label: 'Todas' },
                { id: 'pending', label: 'Pendentes' },
                { id: 'overdue', label: 'Vencidas' },
                { id: 'paid', label: 'Pagas' },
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
              placeholder="Buscar conta ou categoria..."
              aria-label="Buscar conta ou categoria"
              className="input-3d-well w-full h-9 pl-9 pr-3 text-xs text-slate-900 dark:text-white rounded-xl placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
            />
          </div>
        </div>

        {filteredBills.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <CalendarClock
              className="w-8 h-8 text-slate-400 dark:text-slate-500 mx-auto"
              aria-hidden="true"
            />
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              {bills.length === 0
                ? 'Nenhuma conta a pagar cadastrada'
                : 'Nenhuma conta encontrada para este filtro'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              {bills.length === 0
                ? 'Use os botões rápidos ou o formulário acima para registrar boletos, faturas ou contas fixas.'
                : 'Altere o filtro selecionado ou limpe o campo de busca.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/80 dark:border-slate-700/80 text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-50/70 dark:bg-slate-900/75">
                  <th className="py-3 px-4">Conta</th>
                  <th className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => handleSortToggle('dueDate')}
                      className="inline-flex items-center gap-1 hover:text-blue-700 dark:hover:text-sky-400"
                    >
                      <span>Vencimento</span>
                      <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="py-3 px-4">Situação</th>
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
                {filteredBills.map((bill) => {
                  const isPaid = bill.status === 'paid';
                  const isOverdue = !isPaid && bill.dueDate < today;
                  const isDueToday = !isPaid && bill.dueDate === today;
                  const isEditing = editingId === bill.id;

                  if (isEditing) {
                    return (
                      <tr key={bill.id} className="bg-blue-50/50 dark:bg-sky-950/40">
                        <td className="py-2.5 px-4 space-y-1.5">
                          <input
                            type="text"
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            aria-label="Editar nome da conta"
                            className="input-3d-well w-full h-9 px-2.5 text-xs font-semibold text-slate-900 dark:text-white rounded-lg"
                          />
                          <select
                            value={editCategory}
                            onChange={(e) => setEditCategory(e.target.value)}
                            aria-label="Editar categoria da conta"
                            className="input-3d-well w-full h-8 px-2 text-xs text-slate-700 dark:text-slate-200 rounded-lg"
                          >
                            {BILL_CATEGORIES.map((cat) => (
                              <option key={cat} value={cat}>
                                {cat}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2.5 px-4">
                          <input
                            type="date"
                            value={editDueDate}
                            onChange={(e) => setEditDueDate(e.target.value)}
                            aria-label="Editar vencimento da conta"
                            className="input-3d-well h-9 px-2.5 text-xs font-tabular text-slate-900 dark:text-white rounded-lg"
                          />
                        </td>
                        <td className="py-2.5 px-4 text-xs text-slate-500 dark:text-slate-400">
                          Editando...
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <input
                            type="text"
                            inputMode="decimal"
                            value={editRawAmount}
                            onChange={(e) =>
                              setEditRawAmount(sanitizeDecimalInput(e.target.value))
                            }
                            aria-label="Editar valor da conta"
                            className="input-3d-well w-28 h-9 px-2.5 text-xs text-right font-tabular font-bold text-slate-900 dark:text-white rounded-lg"
                          />
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => void saveEdit(bill)}
                              aria-label="Salvar alterações"
                              className="btn-3d-dark h-8 px-2.5 inline-flex items-center gap-1 text-xs font-semibold text-white rounded-lg"
                            >
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Salvar</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              aria-label="Cancelar edição"
                              className="btn-3d-light h-8 w-8 inline-flex items-center justify-center text-slate-600 dark:text-slate-300 rounded-lg"
                            >
                              <X className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  }

                  return (
                    <tr
                      key={bill.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/45 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <p
                          className={`font-semibold ${
                            isPaid
                              ? 'line-through text-slate-500 dark:text-slate-500'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {bill.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {bill.category}
                          {bill.recurring ? ' · Mensal recorrente' : ''}
                        </p>
                      </td>

                      <td className="py-3 px-4 font-tabular text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {formatDateByRegion(bill.dueDate)}
                      </td>

                      <td className="py-3 px-4 text-xs whitespace-nowrap">
                        {isPaid ? (
                          <span className="inline-flex items-center gap-1 font-semibold status-surplus-text">
                            <CheckCircle2
                              className="w-3.5 h-3.5 shrink-0"
                              aria-hidden="true"
                            />
                            <span>Paga</span>
                          </span>
                        ) : isOverdue ? (
                          <span className="inline-flex items-center gap-1 font-semibold status-deficit-text">
                            <AlertTriangle
                              className="w-3.5 h-3.5 shrink-0"
                              aria-hidden="true"
                            />
                            <span>Vencida</span>
                          </span>
                        ) : isDueToday ? (
                          <span className="font-semibold text-amber-700 dark:text-amber-400">
                            Vence hoje
                          </span>
                        ) : (
                          <span className="font-medium text-slate-700 dark:text-slate-300">
                            Pendente
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-right font-tabular font-bold text-slate-900 dark:text-white whitespace-nowrap">
                        {formatMaskedMoney(bill.amount, hideFinancialValues)}
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void onToggleBillPaid(bill.id)}
                            className="btn-3d-light h-8 px-2.5 inline-flex items-center gap-1 text-xs font-semibold text-slate-900 dark:text-white rounded-lg whitespace-nowrap"
                          >
                            {isPaid ? (
                              <>
                                <RotateCcw
                                  className="w-3.5 h-3.5 shrink-0"
                                  aria-hidden="true"
                                />
                                <span>Voltar p/ pendente</span>
                              </>
                            ) : (
                              <>
                                <CheckCircle2
                                  className="w-3.5 h-3.5 shrink-0"
                                  aria-hidden="true"
                                />
                                <span>Já paguei</span>
                              </>
                            )}
                          </button>

                          {onUpdateBill && (
                            <button
                              type="button"
                              onClick={() => startEdit(bill)}
                              aria-label={`Editar conta ${bill.title}`}
                              title="Editar conta"
                              className="h-8 w-8 inline-flex items-center justify-center text-slate-400 dark:text-slate-500 hover:text-blue-700 dark:hover:text-sky-400 hover:bg-blue-50 dark:hover:bg-sky-950/60 rounded-lg transition-colors"
                            >
                              <Pencil className="w-4 h-4" aria-hidden="true" />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => void onDeleteBill(bill.id)}
                            aria-label={`Excluir conta ${bill.title}`}
                            title="Excluir conta"
                            className="h-8 w-8 inline-flex items-center justify-center text-slate-400 dark:text-slate-500 hover:text-red-600 dark:hover:text-rose-400 hover:bg-red-50 dark:hover:bg-rose-950/60 rounded-lg transition-colors"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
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
