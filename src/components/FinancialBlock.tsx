import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpDown, Eye, EyeOff, Minus, Plus, Trash2 } from 'lucide-react';
import { useActionFeedback } from '../hooks/useActionFeedback';
import { useTweenedNumber } from '../hooks/useTweenedNumber';
import { ComputedFinancialRow } from '../types/finance';
import {
  formatMaskedMoney,
  formatPercent,
  getActiveLocaleConfig,
  parseCurrencyInput,
  sanitizeDecimalInput,
} from '../utils/formatters';

interface FinancialBlockProps {
  id: string;
  blockCode: string;
  title: string;
  subtitle: string;
  countPrompt: string;
  nameColumnLabel: string;
  namePlaceholder: string;
  valueColumnLabel: string;
  addButtonLabel: string;
  quickSuggestions?: string[];
  rows: ComputedFinancialRow[];
  total: number;
  annualMonthlyAverage?: number;
  hideFinancialValues?: boolean;
  reduceMotion?: boolean;
  hapticFeedback?: boolean;
  onSetCount: (count: number) => void;
  onAddRow: (presetName?: string) => boolean | void;
  onRemoveRow: (id: string) => void;
  onUpdateRow: (id: string, field: 'name' | 'rawAmount', value: string) => void;
}

function formatNumberToPtBr(val: number): string {
  return Math.max(0, val).toFixed(2).replace('.', ',');
}

export function FinancialBlock({
  id,
  blockCode,
  title,
  subtitle,
  countPrompt,
  nameColumnLabel,
  namePlaceholder,
  valueColumnLabel,
  addButtonLabel,
  quickSuggestions = [],
  rows,
  total,
  annualMonthlyAverage,
  hideFinancialValues = false,
  reduceMotion = false,
  hapticFeedback = false,
  onSetCount,
  onAddRow,
  onRemoveRow,
  onUpdateRow,
}: FinancialBlockProps) {
  const [sortByValue, setSortByValue] = useState(false);
  const [peekValues, setPeekValues] = useState(false);
  const [removingRowIds, setRemovingRowIds] = useState<string[]>([]);
  const hasMountedRef = useRef(false);
  const removeTimersRef = useRef<Record<string, number>>({});
  const { triggerSuccess, getFeedbackClass } = useActionFeedback(hapticFeedback);
  const currencySymbol = getActiveLocaleConfig().currencySymbol;

  useEffect(() => {
    hasMountedRef.current = true;
    return () => {
      Object.values(removeTimersRef.current).forEach((timerId) => {
        window.clearTimeout(timerId);
      });
      removeTimersRef.current = {};
    };
  }, []);

  useEffect(() => {
    const activeIds = new Set(rows.map((r) => r.id));
    setRemovingRowIds((prev) => prev.filter((id) => activeIds.has(id)));
  }, [rows]);

  useEffect(() => {
    if (!hideFinancialValues) {
      setPeekValues(false);
    }
  }, [hideFinancialValues]);

  const effectiveHidden = hideFinancialValues && !peekValues;
  const animatedTotal = useTweenedNumber(total, {
    disabled: reduceMotion || effectiveHidden,
  });
  const animatedAnnualAverage = useTweenedNumber(annualMonthlyAverage ?? 0, {
    disabled: reduceMotion || effectiveHidden || typeof annualMonthlyAverage !== 'number',
  });

  const displayedRows = useMemo(() => {
    if (!sortByValue) return rows;
    return rows.slice().sort((a, b) => b.amount - a.amount);
  }, [rows, sortByValue]);

  const handleCountInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    if (raw === '') {
      onSetCount(0);
      return;
    }
    const parsed = Number.parseInt(raw, 10);
    if (Number.isFinite(parsed)) {
      const clamped = Math.max(0, Math.min(50, parsed));
      onSetCount(clamped);
    }
  };

  const handleStepAmount = (row: ComputedFinancialRow, delta: number) => {
    const current = parseCurrencyInput(row.rawAmount);
    const next = Math.max(0, current + delta);
    onUpdateRow(row.id, 'rawAmount', formatNumberToPtBr(next));
  };

  const handlePrimaryAddRow = () => {
    const added = onAddRow();
    if (added !== false) {
      triggerSuccess('add-row');
    }
  };

  const handleAnimatedRemoveRow = (rowId: string) => {
    if (reduceMotion) {
      onRemoveRow(rowId);
      return;
    }
    if (removeTimersRef.current[rowId]) return;
    setRemovingRowIds((prev) => (prev.includes(rowId) ? prev : [...prev, rowId]));
    removeTimersRef.current[rowId] = window.setTimeout(() => {
      delete removeTimersRef.current[rowId];
      onRemoveRow(rowId);
    }, 150);
  };

  return (
    <section
      id={id}
      className="surface-3d rounded-3xl overflow-hidden scroll-mt-24"
    >
      {/* Header do Bloco */}
      <div className="px-5 py-4 border-b border-slate-200/80 dark:border-slate-700/80 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-tabular font-semibold text-slate-700 dark:text-slate-300">
              {blockCode}
            </span>
            <span aria-hidden="true">·</span>
            <span>{subtitle}</span>
          </div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">{title}</h3>
        </div>

        {/* Pergunta dinâmica de quantidade + ordenar + botão adicionar */}
        <div className="flex flex-wrap items-center gap-2.5">
          <label
            htmlFor={`${id}-count`}
            className="text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            {countPrompt}
          </label>
          <div className="inline-flex items-center rounded-xl bg-slate-100 dark:bg-slate-900/85 p-0.5 border border-slate-300 dark:border-slate-700 shadow-[inset_0_2px_4px_rgba(15,23,42,0.08)] dark:shadow-[inset_0_2px_4px_rgba(2,6,23,0.6)]">
            <button
              type="button"
              onClick={() => onSetCount(Math.max(0, rows.length - 1))}
              disabled={rows.length === 0}
              aria-label={`Diminuir quantidade de ${title}`}
              className="h-9 w-9 flex items-center justify-center text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-[0_2px_0_#cbd5e1] dark:shadow-[0_2px_0_#020617] hover:bg-slate-50 dark:hover:bg-slate-700 active:translate-y-[1px] active:shadow-none disabled:opacity-40 disabled:pointer-events-none rounded-lg transition-all focus-visible:outline-2 focus-visible:outline-slate-900 dark:focus-visible:outline-sky-400"
            >
              <Minus className="w-4 h-4" />
            </button>
            <input
              id={`${id}-count`}
              type="number"
              min={0}
              max={50}
              value={rows.length}
              onChange={handleCountInputChange}
              aria-label={countPrompt}
              className="w-12 h-9 text-center text-sm font-bold text-slate-900 dark:text-white bg-transparent font-tabular focus:outline-none"
            />
            <button
              type="button"
              onClick={() => onSetCount(Math.min(50, rows.length + 1))}
              aria-label={`Aumentar quantidade de ${title}`}
              className="h-9 w-9 flex items-center justify-center text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-[0_2px_0_#cbd5e1] dark:shadow-[0_2px_0_#020617] hover:bg-slate-50 dark:hover:bg-slate-700 active:translate-y-[1px] active:shadow-none rounded-lg transition-all focus-visible:outline-2 focus-visible:outline-slate-900 dark:focus-visible:outline-sky-400"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          {hideFinancialValues && (
            <button
              type="button"
              onClick={() => setPeekValues((prev) => !prev)}
              aria-pressed={peekValues}
              className="btn-3d-light h-10 px-3 inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 dark:text-violet-300 rounded-xl whitespace-nowrap shrink-0"
            >
              {peekValues ? (
                <>
                  <EyeOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Ocultar</span>
                </>
              ) : (
                <>
                  <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Ver valores</span>
                </>
              )}
            </button>
          )}

          {rows.length > 1 && (
            <button
              type="button"
              onClick={() => setSortByValue((prev) => !prev)}
              aria-pressed={sortByValue}
              className={`h-10 px-3 inline-flex items-center gap-1.5 text-xs font-semibold rounded-xl whitespace-nowrap shrink-0 transition-all ${
                sortByValue
                  ? 'btn-3d-dark text-white'
                  : 'btn-3d-light text-slate-800 dark:text-slate-100'
              }`}
            >
              <ArrowUpDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{sortByValue ? 'Maior valor' : 'Ordenar'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handlePrimaryAddRow}
            className={`btn-3d-light h-10 px-4 inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-900 dark:text-white rounded-xl whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-slate-900 dark:focus-visible:outline-sky-400 ${getFeedbackClass(
              'add-row'
            )}`}
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>{addButtonLabel}</span>
          </button>
        </div>
      </div>

      {/* Sugestões Rápidas de 1 Clique */}
      {quickSuggestions.length > 0 && (
        <div className="px-5 py-2.5 bg-slate-50/70 dark:bg-slate-900/60 border-b border-slate-200/70 dark:border-slate-700/70 flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
            Atalhos (clique para adicionar):
          </span>
          {quickSuggestions.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => onAddRow(item)}
              className="btn-3d-light h-7 px-2.5 inline-flex items-center gap-1 text-xs font-semibold text-slate-800 dark:text-slate-100 rounded-lg whitespace-nowrap"
            >
              <Plus className="w-3 h-3 text-blue-600 dark:text-sky-400" aria-hidden="true" />
              <span>{item}</span>
            </button>
          ))}
        </div>
      )}

      {/* Tabela de Dados */}
      {rows.length === 0 ? (
        <div
          className={`px-5 py-9 text-center bg-slate-50/40 dark:bg-slate-900/40 ${
            reduceMotion ? '' : 'animate-row-enter'
          }`}
        >
          <p className="text-sm text-slate-600 dark:text-slate-300 mb-4">
            Nenhum item informado aqui ainda. Use os atalhos acima ou clique no botão abaixo para começar.
          </p>
          <button
            type="button"
            onClick={handlePrimaryAddRow}
            className={`btn-3d-dark h-10 px-4 inline-flex items-center gap-1.5 text-sm font-semibold text-white rounded-xl whitespace-nowrap ${getFeedbackClass(
              'add-row'
            )}`}
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>{addButtonLabel}</span>
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="bg-slate-100/80 dark:bg-slate-900/80 border-b border-slate-200/90 dark:border-slate-700/80 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <th className="py-2.5 pl-5 pr-3 w-[40%] min-w-[180px]">
                  {nameColumnLabel}
                </th>
                <th className="py-2.5 px-3 w-[34%] min-w-[205px] text-right">
                  {valueColumnLabel}
                </th>
                <th className="py-2.5 px-3 w-[18%] min-w-[110px] text-right">
                  Peso no total
                </th>
                <th className="py-2.5 pl-2 pr-4 w-[8%] text-right">
                  <span className="sr-only">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 dark:divide-slate-700/60">
              {displayedRows.map((row, index) => {
                const isRemoving = removingRowIds.includes(row.id);
                const staggerMs = !hasMountedRef.current
                  ? Math.min(index, 8) * 26
                  : 0;
                return (
                <tr
                  key={row.id}
                  style={
                    !reduceMotion && !isRemoving && staggerMs > 0
                      ? { animationDelay: `${staggerMs}ms` }
                      : undefined
                  }
                  className={`hover:bg-slate-50/80 dark:hover:bg-slate-800/45 transition-colors ${
                    reduceMotion
                      ? ''
                      : isRemoving
                        ? 'animate-row-exit'
                        : 'animate-row-enter'
                  }`}
                >
                  <td className="py-2.5 pl-5 pr-3">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-3 h-3 rounded-xs shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_2px_0_rgba(15,23,42,0.28)]"
                        style={{ backgroundColor: row.color }}
                        aria-hidden="true"
                      />
                      <input
                        type="text"
                        value={row.name}
                        onChange={(e) => onUpdateRow(row.id, 'name', e.target.value)}
                        placeholder={`${namePlaceholder} ${index + 1}`}
                        aria-label={`${nameColumnLabel} ${index + 1}`}
                        className="input-3d-well w-full h-10 px-3 text-sm text-slate-900 dark:text-white rounded-xl placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
                      />
                    </div>
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleStepAmount(row, -50)}
                        title="Diminuir R$ 50"
                        aria-label={`Diminuir 50 reais em ${row.name || `linha ${index + 1}`}`}
                        className="btn-3d-light h-9 px-2 text-xs font-bold font-tabular text-slate-700 dark:text-slate-200 rounded-lg shrink-0"
                      >
                        -50
                      </button>
                      <div className="relative flex items-center flex-1 min-w-[100px] max-w-[150px]">
                        <span className="absolute left-3 text-xs font-semibold text-slate-500 dark:text-slate-400 pointer-events-none select-none">
                          {currencySymbol}
                        </span>
                        <input
                          type={effectiveHidden ? 'password' : 'text'}
                          inputMode="decimal"
                          value={row.rawAmount}
                          onChange={(e) =>
                            onUpdateRow(
                              row.id,
                              'rawAmount',
                              sanitizeDecimalInput(e.target.value)
                            )
                          }
                          placeholder="0,00"
                          aria-label={`${valueColumnLabel} de ${row.name || `linha ${index + 1}`}`}
                          className="input-3d-well w-full h-10 pl-9 pr-3 text-sm text-right text-slate-900 dark:text-white rounded-xl font-tabular placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => handleStepAmount(row, 50)}
                        title="Aumentar R$ 50"
                        aria-label={`Aumentar 50 reais em ${row.name || `linha ${index + 1}`}`}
                        className="btn-3d-light h-9 px-2 text-xs font-bold font-tabular text-blue-700 dark:text-sky-300 rounded-lg shrink-0"
                      >
                        +50
                      </button>
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <div className="flex flex-col items-end gap-1.5">
                      <span className="text-sm font-semibold text-slate-800 dark:text-slate-200 font-tabular">
                        {formatPercent(row.percentage)}
                      </span>
                      <div className="w-24 h-2 bg-slate-200/80 dark:bg-slate-800/80 rounded-full overflow-hidden shadow-[inset_0_1px_2px_rgba(15,23,42,0.18)] dark:shadow-[inset_0_1px_2px_rgba(2,6,23,0.6)]">
                        <div
                          className="h-full rounded-full transition-all duration-150 shadow-[inset_0_1px_0_rgba(255,255,255,0.45)]"
                          style={{
                            width: `${Math.min(100, Math.max(0, row.percentage))}%`,
                            backgroundColor: row.color,
                          }}
                        />
                      </div>
                    </div>
                  </td>
                  <td className="py-2.5 pl-2 pr-4 text-right">
                    <button
                      type="button"
                      onClick={() => handleAnimatedRemoveRow(row.id)}
                      disabled={isRemoving}
                      aria-label={`Remover ${row.name || `linha ${index + 1}`}`}
                      title="Remover linha"
                      className="h-10 w-10 inline-flex items-center justify-center text-slate-400 dark:text-slate-500 hover:text-red-600 dark:hover:text-rose-400 hover:bg-red-50/90 dark:hover:bg-rose-950/60 hover:shadow-[0_2px_0_#fecaca] dark:hover:shadow-[0_2px_0_rgba(159,18,57,0.45)] active:translate-y-[1px] active:shadow-none rounded-xl transition-all focus-visible:outline-2 focus-visible:outline-red-600 disabled:opacity-40"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-slate-100/90 dark:bg-slate-900/90 border-t border-slate-200 dark:border-slate-700 font-bold text-slate-900 dark:text-white">
                <td className="py-3 pl-5 pr-3 text-sm">
                  TOTAL · {title.toUpperCase()}
                </td>
                <td className="py-3 px-3 text-sm text-right font-tabular">
                  {formatMaskedMoney(animatedTotal, effectiveHidden)}
                </td>
                <td className="py-3 px-3 text-sm text-right font-tabular">
                  {formatPercent(total > 0 ? 100 : 0)}
                </td>
                <td className="py-3 pl-2 pr-4" />
              </tr>
              {typeof annualMonthlyAverage === 'number' && (
                <tr className="bg-slate-50/80 dark:bg-slate-900/65 border-t border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-300">
                  <td className="py-2.5 pl-5 pr-3 text-xs sm:text-sm font-medium">
                    Quanto guardar por mês para pagar no ano (Total ÷ 12)
                  </td>
                  <td className="py-2.5 px-3 text-sm text-right font-bold text-slate-900 dark:text-white font-tabular">
                    {formatMaskedMoney(animatedAnnualAverage, effectiveHidden)}
                  </td>
                  <td className="py-2.5 px-3 text-xs text-right text-slate-500 dark:text-slate-400">
                    por mês
                  </td>
                  <td className="py-2.5 pl-2 pr-4" />
                </tr>
              )}
            </tfoot>
          </table>
        </div>
      )}
    </section>
  );
}
