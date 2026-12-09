import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  BarChart3,
  CalendarRange,
  Check,
  Download,
  FileSpreadsheet,
  FileText,
  Filter,
  Loader2,
  Table2,
  X,
} from 'lucide-react';
import { useActionFeedback } from '../hooks/useActionFeedback';
import {
  BillPayable,
  ComputedFinancialRow,
  HistoryEntry,
  MonthlySnapshot,
} from '../types/finance';
import { getLocalTodayIso } from '../utils/billReminders';
import { formatMaskedMoney } from '../utils/formatters';
import {
  buildReportMovements,
  getAvailableReportCategories,
  prepareReportData,
  ReportExportOptions,
  ReportFormat,
  ReportPeriodPreset,
  ReportTypeFilter,
  runSmartReportExport,
} from '../utils/reportExport';

interface ExportReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  familyName: string;
  incomes: ComputedFinancialRow[];
  monthlyExpenses: ComputedFinancialRow[];
  annualExpenses: ComputedFinancialRow[];
  bills: BillPayable[];
  history: HistoryEntry[];
  snapshots: MonthlySnapshot[];
  hideFinancialValues?: boolean;
  hapticFeedback?: boolean;
  reduceMotion?: boolean;
  onExportSuccess: (message: string) => void;
}

const FORMAT_OPTIONS: {
  id: ReportFormat;
  title: string;
  ext: string;
  description: string;
  icon: typeof FileSpreadsheet;
}[] = [
  {
    id: 'xlsx',
    title: 'Excel',
    ext: '.xlsx',
    description: 'Colunas organizadas com datas, categorias e resumos para Microsoft Excel.',
    icon: FileSpreadsheet,
  },
  {
    id: 'csv',
    title: 'Google Sheets',
    ext: '.csv UTF-8',
    description: 'Colunas padronizadas com acentos preservados para importar no Google Sheets.',
    icon: Table2,
  },
  {
    id: 'pdf',
    title: 'Relatório PDF',
    ext: '.pdf',
    description: 'Documento profissional por período com tabelas e gráficos opcionais.',
    icon: FileText,
  },
];

const PERIOD_OPTIONS: { id: ReportPeriodPreset; label: string }[] = [
  { id: 'all', label: 'Todo o período' },
  { id: 'current_month', label: 'Mês atual' },
  { id: 'last_30_days', label: 'Últimos 30 dias' },
  { id: 'last_90_days', label: 'Últimos 90 dias' },
  { id: 'custom', label: 'Personalizado' },
];

const TYPE_OPTIONS: { id: ReportTypeFilter; label: string }[] = [
  { id: 'all', label: 'Todas as movimentações' },
  { id: 'income', label: 'Apenas receitas' },
  { id: 'expense', label: 'Apenas despesas' },
];

export function ExportReportModal({
  isOpen,
  onClose,
  familyName,
  incomes,
  monthlyExpenses,
  annualExpenses,
  bills,
  history,
  snapshots,
  hideFinancialValues = false,
  hapticFeedback = false,
  reduceMotion = false,
  onExportSuccess,
}: ExportReportModalProps) {
  const { triggerSuccess, getFeedbackClass } = useActionFeedback(hapticFeedback);
  const today = getLocalTodayIso();
  const monthStart = `${today.slice(0, 7)}-01`;

  const [format, setFormat] = useState<ReportFormat>('xlsx');
  const [periodPreset, setPeriodPreset] = useState<ReportPeriodPreset>('all');
  const [startDate, setStartDate] = useState(monthStart);
  const [endDate, setEndDate] = useState(today);
  const [typeFilter, setTypeFilter] = useState<ReportTypeFilter>('all');
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [includePdfCharts, setIncludePdfCharts] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const sourceData = useMemo(
    () => ({
      familyName,
      incomes,
      monthlyExpenses,
      annualExpenses,
      bills,
      history,
      snapshots,
    }),
    [
      familyName,
      incomes,
      monthlyExpenses,
      annualExpenses,
      bills,
      history,
      snapshots,
    ]
  );

  const allMovements = useMemo(
    () => buildReportMovements(sourceData),
    [sourceData]
  );

  const availableCategories = useMemo(
    () => getAvailableReportCategories(allMovements, typeFilter),
    [allMovements, typeFilter]
  );

  useEffect(() => {
    setSelectedCategories((prev) =>
      prev.filter((cat) => availableCategories.includes(cat))
    );
  }, [availableCategories]);

  const previewResult = useMemo(() => {
    const options: ReportExportOptions = {
      format,
      periodPreset,
      startDate,
      endDate,
      typeFilter,
      selectedCategories,
      includePdfCharts,
    };
    try {
      return {
        data: prepareReportData(sourceData, options),
        error: null as string | null,
      };
    } catch (err) {
      return {
        data: null,
        error: err instanceof Error ? err.message : 'Período inválido.',
      };
    }
  }, [
    sourceData,
    format,
    periodPreset,
    startDate,
    endDate,
    typeFilter,
    selectedCategories,
    includePdfCharts,
  ]);

  const preview = previewResult.data;
  const activeError = errorMsg || previewResult.error;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="export-modal-title"
          initial={reduceMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={reduceMotion ? undefined : { opacity: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.18 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/60 backdrop-blur-sm"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              onClose();
            }
          }}
        >
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: reduceMotion ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="surface-3d w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl p-5 sm:p-6 space-y-5"
          >
        {/* Cabeçalho */}
        <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-200/80 dark:border-slate-700/80">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-2xl bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-600 text-white inline-flex items-center justify-center shadow-md shrink-0">
              <Download className="w-5 h-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="export-modal-title"
                className="text-lg font-extrabold text-slate-950 dark:text-white truncate"
              >
                Exportar relatório
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Escolha o formato e personalize período, tipo e categorias antes de baixar.
              </p>
            </div>
          </div>

          <button
            type="button"
            data-compact-btn="true"
            onClick={onClose}
            aria-label="Fechar janela de exportação"
            className="btn-3d-light h-9 w-9 rounded-xl inline-flex items-center justify-center text-slate-600 dark:text-slate-300 shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* 1. Seletor de Formato */}
        <div className="space-y-2">
          <span className="block text-xs font-bold uppercase tracking-wider text-indigo-700 dark:text-violet-300">
            1. Formato do arquivo
          </span>
          <div
            role="radiogroup"
            aria-label="Formato do relatório"
            className="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
          >
            {FORMAT_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const selected = format === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => {
                    setFormat(opt.id);
                    setErrorMsg(null);
                  }}
                  className={`p-3.5 rounded-2xl text-left border transition-all flex flex-col justify-between gap-2 cursor-pointer ${
                    selected
                      ? 'bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-600 text-white border-indigo-500 shadow-md'
                      : 'bg-white/75 dark:bg-slate-900/75 text-slate-900 dark:text-slate-100 border-slate-200/90 dark:border-slate-700/80 hover:border-indigo-300 dark:hover:border-violet-500/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 font-bold text-sm">
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{opt.title}</span>
                    </span>
                    <span
                      className={`text-[11px] font-bold font-tabular ${
                        selected
                          ? 'text-indigo-100'
                          : 'text-indigo-700 dark:text-violet-300'
                      }`}
                    >
                      {opt.ext}
                    </span>
                  </div>
                  <p
                    className={`text-[11px] leading-snug ${
                      selected
                        ? 'text-indigo-50'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {opt.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Personalização: Período e Tipo */}
        <div className="space-y-4 pt-2 border-t border-slate-200/80 dark:border-slate-700/80">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-700 dark:text-violet-300">
              <CalendarRange className="w-3.5 h-3.5" aria-hidden="true" />
              <span>2. Período do relatório</span>
            </span>
            <div className="flex flex-wrap gap-1.5">
              {PERIOD_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setPeriodPreset(opt.id);
                    setErrorMsg(null);
                  }}
                  className={`h-8 px-3 rounded-xl text-xs font-semibold transition-all whitespace-nowrap ${
                    periodPreset === opt.id
                      ? 'btn-3d-dark text-white'
                      : 'btn-3d-light text-slate-800 dark:text-slate-100'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {periodPreset === 'custom' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="space-y-1">
                  <label
                    htmlFor="export-start-date"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Data inicial
                  </label>
                  <input
                    id="export-start-date"
                    type="date"
                    value={startDate}
                    onChange={(e) => {
                      setStartDate(e.target.value);
                      setErrorMsg(null);
                    }}
                    className="input-3d-well w-full h-10 px-3 text-xs sm:text-sm font-tabular text-slate-900 dark:text-white rounded-xl focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="export-end-date"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Data final
                  </label>
                  <input
                    id="export-end-date"
                    type="date"
                    value={endDate}
                    onChange={(e) => {
                      setEndDate(e.target.value);
                      setErrorMsg(null);
                    }}
                    className="input-3d-well w-full h-10 px-3 text-xs sm:text-sm font-tabular text-slate-900 dark:text-white rounded-xl focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-700 dark:text-violet-300">
              <Filter className="w-3.5 h-3.5" aria-hidden="true" />
              <span>3. Tipo de movimentação</span>
            </span>
            <div
              role="radiogroup"
              aria-label="Filtrar tipo de movimentação"
              className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 p-1 bg-slate-100/90 dark:bg-slate-900/90 rounded-xl border border-slate-200/80 dark:border-slate-700/80"
            >
              {TYPE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={typeFilter === opt.id}
                  onClick={() => {
                    setTypeFilter(opt.id);
                    setErrorMsg(null);
                  }}
                  className={`h-9 px-3 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                    typeFilter === opt.id
                      ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-[0_2px_0_#cbd5e1] dark:shadow-[0_2px_0_#020617]'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* 4. Categorias específicas */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-700 dark:text-violet-300">
                4. Categorias específicas
              </span>
              {selectedCategories.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedCategories([])}
                  className="text-xs font-semibold text-indigo-700 dark:text-violet-300 hover:underline"
                >
                  Selecionar todas
                </button>
              )}
            </div>

            {availableCategories.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Nenhuma categoria disponível para este filtro.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedCategories([])}
                  className={`h-8 px-3 rounded-xl text-xs font-semibold transition-all whitespace-nowrap ${
                    selectedCategories.length === 0
                      ? 'btn-3d-dark text-white'
                      : 'btn-3d-light text-slate-700 dark:text-slate-200'
                  }`}
                >
                  Todas ({availableCategories.length})
                </button>
                {availableCategories.map((cat) => {
                  const active = selectedCategories.includes(cat);
                  return (
                    <button
                      key={cat}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleCategory(cat)}
                      className={`h-8 px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-all whitespace-nowrap ${
                        active
                          ? 'btn-3d-dark text-white'
                          : 'btn-3d-light text-slate-800 dark:text-slate-100'
                      }`}
                    >
                      {active && <Check className="w-3 h-3 shrink-0" aria-hidden="true" />}
                      <span>{cat}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 5. Gráficos no PDF */}
          <label className="pt-2 border-t border-slate-200/70 dark:border-slate-700/70 flex items-center justify-between gap-3 cursor-pointer">
            <div className="flex items-start gap-2.5 min-w-0">
              <BarChart3
                className="w-4 h-4 text-indigo-600 dark:text-violet-300 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div>
                <span className="block text-xs font-bold text-slate-900 dark:text-white">
                  Incluir gráficos resumidos no PDF
                </span>
                <span className="block text-[11px] text-slate-600 dark:text-slate-300">
                  {format === 'pdf'
                    ? 'Adiciona gráfico comparativo de receitas, despesas e principais categorias no PDF.'
                    : 'Opção aplicada ao exportar em formato PDF.'}
                </span>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={includePdfCharts}
              onClick={() => setIncludePdfCharts((prev) => !prev)}
              className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                includePdfCharts
                  ? 'bg-indigo-600 dark:bg-violet-500'
                  : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  includePdfCharts ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </label>
        </div>

        {/* Pré-visualização rápida dos dados filtrados */}
        {preview && (
          <div className="rounded-2xl p-3.5 bg-slate-50/90 dark:bg-slate-900/75 border border-slate-200/80 dark:border-slate-700/80 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <span className="block text-slate-500 dark:text-slate-400">
                Movimentações
              </span>
              <strong className="font-tabular text-sm text-slate-950 dark:text-white">
                {preview.movements.length}
              </strong>
            </div>
            <div>
              <span className="block text-slate-500 dark:text-slate-400">
                Receitas
              </span>
              <strong className="font-tabular text-sm status-surplus-text">
                {formatMaskedMoney(preview.totalIncome, hideFinancialValues)}
              </strong>
            </div>
            <div>
              <span className="block text-slate-500 dark:text-slate-400">
                Despesas
              </span>
              <strong className="font-tabular text-sm status-deficit-text">
                {formatMaskedMoney(preview.totalExpense, hideFinancialValues)}
              </strong>
            </div>
            <div>
              <span className="block text-slate-500 dark:text-slate-400">
                Saldo final
              </span>
              <strong
                className={`font-tabular text-sm ${
                  preview.finalBalance >= 0
                    ? 'text-indigo-700 dark:text-sky-300'
                    : 'status-deficit-text'
                }`}
              >
                {formatMaskedMoney(preview.finalBalance, hideFinancialValues)}
              </strong>
            </div>
          </div>
        )}

        {activeError && (
          <div
            role="alert"
            className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-500/40 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{activeError}</span>
          </div>
        )}

        {/* Rodapé de Ação */}
        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="btn-3d-light h-10 px-4 rounded-xl text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={exporting || Boolean(previewResult.error)}
            onClick={handleExport}
            className={`btn-3d-dark h-10 px-5 rounded-xl inline-flex items-center justify-center gap-2 text-xs sm:text-sm font-bold text-white disabled:opacity-45 disabled:pointer-events-none whitespace-nowrap ${getFeedbackClass(
              'export-report'
            )}`}
          >
            {exporting ? (
              <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
            ) : (
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>
              {exporting
                ? 'Gerando relatório...'
                : format === 'xlsx'
                  ? 'Exportar Excel (.xlsx)'
                  : format === 'csv'
                    ? 'Exportar Google Sheets (.csv)'
                    : 'Exportar PDF (.pdf)'}
            </span>
          </button>
        </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
