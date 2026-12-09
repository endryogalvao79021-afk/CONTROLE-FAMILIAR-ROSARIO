import { useEffect, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { ComputedFinancialRow } from '../types/finance';
import {
  buildBudgetSpeechSummary,
  buildDetailsSpeechSummary,
  isSpeechSupported,
  speakPtBr,
  stopSpeech,
} from '../utils/speech';

interface ScreenReaderToolbarProps {
  familyName: string;
  totalIncome: number;
  totalMonthlyExpense: number;
  totalAnnualExpense: number;
  annualMonthlyAverage: number;
  monthlyBalance: number;
  incomes: ComputedFinancialRow[];
  monthlyExpenses: ComputedFinancialRow[];
  annualExpenses: ComputedFinancialRow[];
  liveAnnouncement: string;
  hideFinancialValues?: boolean;
  simplifiedLanguage?: boolean;
}

export function ScreenReaderToolbar({
  familyName,
  totalIncome,
  totalMonthlyExpense,
  totalAnnualExpense,
  annualMonthlyAverage,
  monthlyBalance,
  incomes,
  monthlyExpenses,
  annualExpenses,
  liveAnnouncement,
  hideFinancialValues = false,
  simplifiedLanguage = true,
}: ScreenReaderToolbarProps) {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const supported = isSpeechSupported();

  useEffect(() => {
    return () => {
      stopSpeech();
    };
  }, []);

  const handleReadSummary = () => {
    const text = hideFinancialValues
      ? 'Privacidade visual ativada. Os valores financeiros estão ocultos no momento.'
      : buildBudgetSpeechSummary({
          familyName,
          totalIncome,
          totalMonthlyExpense,
          totalAnnualExpense,
          annualMonthlyAverage,
          monthlyBalance,
          simplifiedLanguage,
        });
    speakPtBr(text, {
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
    });
  };

  const handleReadDetails = () => {
    const text = hideFinancialValues
      ? 'Privacidade visual ativada. Os detalhes com valores financeiros estão ocultos.'
      : buildDetailsSpeechSummary({
          incomes,
          monthlyExpenses,
          annualExpenses,
          simplifiedLanguage,
        });
    speakPtBr(text, {
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
    });
  };

  const handleStop = () => {
    stopSpeech();
    setIsSpeaking(false);
  };

  return (
    <section
      role="region"
      aria-label="Assistente de Voz e Navegação para Deficiência Visual"
      className="surface-3d rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
    >
      <div className="min-w-0 space-y-0.5">
        <div className="flex items-center gap-2">
          <Volume2 className="w-4 h-4 text-slate-900 dark:text-sky-400 shrink-0" aria-hidden="true" />
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Modo Leitor de Tela e Áudio-Guia Ativo
          </h2>
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-300">
          {supported
            ? 'Ouça o resumo completo do orçamento em voz alta ou navegue usando a tecla Tab.'
            : 'Leitura automática compatível com NVDA, VoiceOver e TalkBack habilitada.'}
        </p>
      </div>

      {supported && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleReadSummary}
            className="btn-3d-dark h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-semibold text-white rounded-xl whitespace-nowrap"
          >
            <Volume2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Ouvir resumo</span>
          </button>

          <button
            type="button"
            onClick={handleReadDetails}
            className="btn-3d-light h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white rounded-xl whitespace-nowrap"
          >
            <span>Ouvir itens</span>
          </button>

          {isSpeaking && (
            <button
              type="button"
              onClick={handleStop}
              className="btn-3d-danger h-9 px-3 inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 dark:text-rose-200 rounded-xl whitespace-nowrap"
            >
              <VolumeX className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Parar</span>
            </button>
          )}
        </div>
      )}

      {/* Região acessível para leitores de tela */}
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {liveAnnouncement}
      </div>
    </section>
  );
}
