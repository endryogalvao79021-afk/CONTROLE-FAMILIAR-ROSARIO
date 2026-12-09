import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  Maximize2,
  MessageSquare,
  Minimize2,
  RotateCcw,
  Send,
  X,
} from 'lucide-react';
import { ComputedFinancialRow } from '../types/finance';

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
}

interface FinanceChatWidgetProps {
  budgetContext: {
    familyName: string;
    totalIncome: number;
    totalMonthlyExpense: number;
    totalAnnualExpense: number;
    annualMonthlyAverage: number;
    monthlyBalance: number;
    balanceWithAnnualReserve: number;
    incomeCount: number;
    monthlyExpenseCount: number;
    annualExpenseCount: number;
    incomes: ComputedFinancialRow[];
    monthlyExpenses: ComputedFinancialRow[];
    annualExpenses: ComputedFinancialRow[];
  };
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  pendingQuestion?: string | null;
  onConsumePendingQuestion?: () => void;
  reduceMotion?: boolean;
}

const STARTER_QUESTIONS = [
  'Onde estou gastando mais e como posso economizar?',
  'Me explique passo a passo como usar este aplicativo',
  'Como faço para conseguir guardar dinheiro todo mês?',
];

function createMessageId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function renderInlineBold(text: string) {
  const parts = text.split(/(\*\*.*?\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-900 dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function FormattedMessageText({
  text,
  isUser,
}: {
  text: string;
  isUser: boolean;
}) {
  const lines = text.split('\n');

  if (isUser) {
    return (
      <div className="space-y-1.5">
        {lines.map((line, index) => {
          const trimmed = line.trim();
          if (!trimmed) return <div key={index} className="h-1" aria-hidden="true" />;
          return (
            <p key={index} className="break-words">
              {trimmed}
            </p>
          );
        })}
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      {lines.map((line, index) => {
        const trimmed = line.trim();
        if (!trimmed) {
          return <div key={index} className="h-1" aria-hidden="true" />;
        }

        const bulletMatch = trimmed.match(/^[-*•]\s+(.*)$/);
        if (bulletMatch) {
          return (
            <div key={index} className="flex items-start gap-2 pl-1">
              <span className="text-slate-400 select-none mt-0.5" aria-hidden="true">
                •
              </span>
              <p className="break-words flex-1">{renderInlineBold(bulletMatch[1])}</p>
            </div>
          );
        }

        const numberedMatch = trimmed.match(/^(\d+\.)\s+(.*)$/);
        if (numberedMatch) {
          return (
            <div key={index} className="flex items-start gap-2 pl-0.5">
              <span className="font-tabular font-semibold text-slate-600 dark:text-slate-400 shrink-0">
                {numberedMatch[1]}
              </span>
              <p className="break-words flex-1">{renderInlineBold(numberedMatch[2])}</p>
            </div>
          );
        }

        const headingStripped = trimmed.replace(/^#{1,3}\s+/, '');
        if (headingStripped !== trimmed) {
          return (
            <p key={index} className="font-bold text-slate-900 dark:text-white pt-1 break-words">
              {renderInlineBold(headingStripped)}
            </p>
          );
        }

        return (
          <p key={index} className="break-words">
            {renderInlineBold(trimmed)}
          </p>
        );
      })}
    </div>
  );
}

export function FinanceChatWidget({
  budgetContext,
  isOpen: controlledOpen,
  onOpenChange,
  pendingQuestion,
  onConsumePendingQuestion,
  reduceMotion = false,
}: FinanceChatWidgetProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setIsOpen = (open: boolean) => {
    if (controlledOpen === undefined) {
      setInternalOpen(open);
    }
    onOpenChange?.(open);
  };

  const [isExpanded, setIsExpanded] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const scrollEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      textareaRef.current?.focus();
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !pendingQuestion || sending) return;
    const question = pendingQuestion.trim();
    onConsumePendingQuestion?.();
    if (question) {
      void handleSend(question);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, pendingQuestion]);

  useEffect(() => {
    if (!isOpen) return;
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [isOpen, messages, sending, error]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  const submitMessages = async (nextMessages: ChatMessage[]) => {
    setSending(true);
    setError(null);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextMessages.map((m) => ({ role: m.role, text: m.text })),
          budgetContext: {
            ...budgetContext,
            incomes: budgetContext.incomes
              .filter((i) => i.amount > 0)
              .map((i) => ({
                name: i.name.trim() || 'Fonte de renda',
                amount: i.amount,
                percentage: i.percentage,
              })),
            monthlyExpenses: budgetContext.monthlyExpenses
              .filter((m) => m.amount > 0)
              .map((m) => ({
                name: m.name.trim() || 'Despesa mensal',
                amount: m.amount,
                percentage: m.percentage,
              })),
            annualExpenses: budgetContext.annualExpenses
              .filter((a) => a.amount > 0)
              .map((a) => ({
                name: a.name.trim() || 'Despesa anual',
                amount: a.amount,
                percentage: a.percentage,
              })),
          },
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        reply?: string;
        error?: string;
      };

      if (!response.ok) {
        throw new Error(
          data.error || 'Não foi possível obter resposta no momento.'
        );
      }

      if (!data.reply || !data.reply.trim()) {
        throw new Error('A IA não retornou conteúdo para a sua pergunta.');
      }

      setMessages((prev) => [
        ...prev,
        {
          id: createMessageId(),
          role: 'model',
          text: data.reply!.trim(),
        },
      ]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Erro inesperado ao enviar sua pergunta.'
      );
    } finally {
      setSending(false);
    }
  };

  const handleSend = async (rawQuestion?: string) => {
    const text = (rawQuestion ?? input).trim();
    if (!text || sending) return;

    const userMsg: ChatMessage = {
      id: createMessageId(),
      role: 'user',
      text,
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    if (!rawQuestion) {
      setInput('');
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
    }

    await submitMessages(nextMessages);
  };

  const handleRetry = async () => {
    if (sending || messages.length === 0) return;
    await submitMessages(messages);
  };

  const handleClearChat = () => {
    setMessages([]);
    setError(null);
    setInput('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
    textareaRef.current?.focus();
  };

  return (
    <AnimatePresence mode="wait">
      {!isOpen ? (
        <motion.div
          key="chat-launcher"
          initial={reduceMotion ? false : { opacity: 0, scale: 0.9, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={reduceMotion ? undefined : { opacity: 0, scale: 0.9, y: 8 }}
          transition={{ duration: reduceMotion ? 0 : 0.18 }}
          className="fixed bottom-20 sm:bottom-24 right-4 z-30"
        >
          <button
            type="button"
            onClick={() => setIsOpen(true)}
            aria-label="Abrir chat de dúvidas sobre o aplicativo e finanças"
            className="btn-3d-dark h-10 px-4 inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-white rounded-full whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-indigo-600"
          >
            <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Tirar Dúvidas</span>
          </button>
        </motion.div>
      ) : (
        <motion.section
          key="chat-dialog"
          role="dialog"
          aria-label="Chat de dúvidas sobre o aplicativo e finanças"
          initial={reduceMotion ? false : { opacity: 0, scale: 0.95, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={reduceMotion ? undefined : { opacity: 0, scale: 0.96, y: 12 }}
          transition={{ duration: reduceMotion ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
          className={`surface-3d fixed bottom-20 sm:bottom-24 right-4 z-40 rounded-2xl flex flex-col overflow-hidden transition-all duration-150 ${
            isExpanded
              ? 'w-[calc(100vw-2rem)] sm:w-[560px] h-[min(640px,calc(100vh-10rem))]'
              : 'w-[calc(100vw-2rem)] sm:w-[430px] h-[min(520px,calc(100vh-10rem))]'
          }`}
        >
      {/* Cabeçalho do Chat */}
      <div className="px-4 py-3 border-b border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between gap-3 bg-white/95 dark:bg-slate-900/95">
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
            Chat de Dúvidas
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
            App, simulações em tempo real e finanças em geral
          </p>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {messages.length > 0 && (
            <button
              type="button"
              onClick={handleClearChat}
              title="Nova conversa"
              aria-label="Limpar conversa"
              className="h-8 px-2.5 inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Limpar</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            aria-label={isExpanded ? 'Reduzir janela do chat' : 'Expandir janela do chat'}
            title={isExpanded ? 'Reduzir' : 'Expandir'}
            className="hidden sm:inline-flex h-8 w-8 items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
          >
            {isExpanded ? (
              <Minimize2 className="w-4 h-4" />
            ) : (
              <Maximize2 className="w-4 h-4" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            aria-label="Fechar chat de dúvidas"
            title="Fechar"
            className="h-8 w-8 inline-flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Área de Mensagens */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-slate-50/55 dark:bg-slate-950/65">
        {/* Mensagem inicial de boas-vindas */}
        <div className="flex justify-start">
          <div className="max-w-[90%] rounded-2xl rounded-bl-xs px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 shadow-[0_2px_0_#e2e8f0] dark:shadow-[0_2px_0_#020617]">
            Olá! Pode perguntar qualquer dúvida — sobre como usar o{' '}
            <span className="font-semibold text-slate-900 dark:text-white">
              Controle Financeiro Familiar
            </span>
            , simular cortes nos seus gastos atuais ou tirar dúvidas sobre
            finanças, reserva de emergência, dívidas e planejamento.
          </div>
        </div>

        {/* Sugestões iniciais quando ainda não há mensagens */}
        {messages.length === 0 && (
          <div className="space-y-2 pt-1">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Exemplos do que você pode perguntar:
            </p>
            <div className="flex flex-col gap-2">
              {STARTER_QUESTIONS.map((question) => (
                <button
                  key={question}
                  type="button"
                  onClick={() => handleSend(question)}
                  disabled={sending}
                  className="btn-3d-light text-left px-3 py-2 rounded-xl text-xs font-medium text-slate-800 dark:text-slate-100 leading-snug"
                >
                  {question}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Histórico da conversa */}
        {messages.map((msg) => (
          <motion.div
            key={msg.id}
            initial={reduceMotion ? false : { opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: reduceMotion ? 0 : 0.18 }}
            className={`flex ${
              msg.role === 'user' ? 'justify-end' : 'justify-start'
            }`}
          >
            <div
              className={
                msg.role === 'user'
                  ? 'max-w-[85%] rounded-2xl rounded-br-xs px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed bg-gradient-to-br from-blue-600 to-indigo-700 text-white shadow-[0_4px_12px_-2px_rgba(37,99,235,0.38)]'
                  : 'max-w-[90%] rounded-2xl rounded-bl-xs px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 shadow-[0_2px_0_#e2e8f0] dark:shadow-[0_2px_0_#020617]'
              }
            >
              <FormattedMessageText
                text={msg.text}
                isUser={msg.role === 'user'}
              />
            </div>
          </motion.div>
        ))}

        {/* Indicador de carregamento */}
        {sending && (
          <div className="flex justify-start" aria-live="polite">
            <div className="rounded-2xl rounded-bl-xs px-3.5 py-2.5 text-xs text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-[0_2px_0_#e2e8f0] dark:shadow-[0_2px_0_#020617]">
              Analisando e preparando a resposta...
            </div>
          </div>
        )}

        {/* Erro com opção de tentar novamente */}
        {error && (
          <div
            role="alert"
            className="rounded-xl p-3 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800/80 text-xs text-red-700 dark:text-red-200 space-y-2"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={handleRetry}
              disabled={sending}
              className="btn-3d-light h-8 px-3 rounded-lg text-xs font-semibold text-slate-900 dark:text-white"
            >
              Tentar novamente
            </button>
          </div>
        )}

        <div ref={scrollEndRef} />
      </div>

      {/* Campo de Pergunta */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
        className="p-3 border-t border-slate-200/80 dark:border-slate-700/80 bg-white/95 dark:bg-slate-900/95 flex items-end gap-2"
      >
        <textarea
          ref={textareaRef}
          rows={1}
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            e.target.style.height = 'auto';
            e.target.style.height = `${Math.min(e.target.scrollHeight, 104)}px`;
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleSend();
            }
          }}
          disabled={sending}
          placeholder="Escreva qualquer dúvida sobre o app ou finanças..."
          aria-label="Digite sua dúvida sobre o aplicativo ou finanças"
          className="input-3d-well flex-1 min-w-0 min-h-[40px] max-h-[104px] py-2 px-3 text-xs sm:text-sm text-slate-900 dark:text-white rounded-xl placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none disabled:opacity-60 resize-none leading-snug"
        />
        <button
          type="submit"
          disabled={!input.trim() || sending}
          aria-label="Enviar pergunta"
          title="Enviar pergunta"
          className="btn-3d-dark h-10 w-10 rounded-xl inline-flex items-center justify-center text-white shrink-0 disabled:opacity-45 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-slate-900 dark:focus-visible:outline-sky-400"
        >
          <Send className="w-4 h-4" aria-hidden="true" />
        </button>
      </form>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
