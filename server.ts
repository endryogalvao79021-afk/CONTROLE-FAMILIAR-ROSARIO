import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface BudgetItemInput {
  name: string;
  amount: number;
  percentage: number;
}

interface FinancialTipsRequestBody {
  familyName?: string;
  totalIncome?: number;
  totalMonthlyExpense?: number;
  totalAnnualExpense?: number;
  monthlyBalance?: number;
  incomes?: BudgetItemInput[];
  monthlyExpenses?: BudgetItemInput[];
  annualExpenses?: BudgetItemInput[];
}

interface GeneratedTip {
  expenseFocus: string;
  title: string;
  action: string;
}

interface GeneratedTipsPayload {
  summary: string;
  tips: GeneratedTip[];
}

interface ChatMessageInput {
  role: 'user' | 'model';
  text: string;
}

interface ChatRequestBody {
  messages?: ChatMessageInput[];
  budgetContext?: {
    familyName?: string;
    totalIncome?: number;
    totalMonthlyExpense?: number;
    totalAnnualExpense?: number;
    annualMonthlyAverage?: number;
    monthlyBalance?: number;
    balanceWithAnnualReserve?: number;
    incomeCount?: number;
    monthlyExpenseCount?: number;
    annualExpenseCount?: number;
    incomes?: BudgetItemInput[];
    monthlyExpenses?: BudgetItemInput[];
    annualExpenses?: BudgetItemInput[];
  };
}

type ProviderKind = 'groq' | 'openrouter' | 'openai' | 'gemini';

class ProviderHttpError extends Error {
  status: number;
  provider: ProviderKind;
  constructor(provider: ProviderKind, status: number, message: string) {
    super(message);
    this.provider = provider;
    this.status = status;
  }
}

function formatBRLServer(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(value) ? value : 0);
}

function resolveProvider(): { provider: ProviderKind; apiKey: string } {
  const groqEnv = process.env.GROQ_API_KEY?.trim();
  const openRouterEnv = process.env.OPENROUTER_API_KEY?.trim();
  const openAiEnv = process.env.OPENAI_API_KEY?.trim();
  const geminiEnv = process.env.GEMINI_API_KEY?.trim();

  const allCandidates = [groqEnv, openRouterEnv, openAiEnv, geminiEnv].filter(
    (k): k is string => Boolean(k && k.length > 0)
  );

  if (groqEnv) return { provider: 'groq', apiKey: groqEnv };
  const groqKey = allCandidates.find((k) => k.startsWith('gsk_'));
  if (groqKey) return { provider: 'groq', apiKey: groqKey };

  if (openRouterEnv) return { provider: 'openrouter', apiKey: openRouterEnv };
  const openRouterKey = allCandidates.find((k) => k.startsWith('sk-or-'));
  if (openRouterKey) return { provider: 'openrouter', apiKey: openRouterKey };

  if (openAiEnv) return { provider: 'openai', apiKey: openAiEnv };
  const openAiKey = allCandidates.find(
    (k) => k.startsWith('sk-') && !k.startsWith('sk-or-')
  );
  if (openAiKey) return { provider: 'openai', apiKey: openAiKey };

  if (geminiEnv) return { provider: 'gemini', apiKey: geminiEnv };
  throw new Error('MISSING_API_KEY');
}

function getGenAIClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function stripReasoningTags(text: string): string {
  return text.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
}

function parseTipsPayload(rawText: string): GeneratedTipsPayload {
  let cleaned = stripReasoningTags(rawText)
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    cleaned = cleaned.slice(firstBrace, lastBrace + 1);
  }

  const parsed = JSON.parse(cleaned) as Partial<GeneratedTipsPayload>;
  const validTips = Array.isArray(parsed.tips)
    ? parsed.tips.filter(
        (t): t is GeneratedTip =>
          typeof t?.expenseFocus === 'string' &&
          typeof t?.title === 'string' &&
          typeof t?.action === 'string' &&
          t.title.trim().length > 0 &&
          t.action.trim().length > 0
      )
    : [];

  if (validTips.length === 0) {
    throw new Error('INVALID_MODEL_RESPONSE');
  }

  return {
    summary:
      typeof parsed.summary === 'string' && parsed.summary.trim().length > 0
        ? parsed.summary.trim()
        : 'Sugestões personalizadas com base nas maiores despesas informadas.',
    tips: validTips.slice(0, 4),
  };
}

const GROQ_PREFERRED_MODELS = [
  'llama-3.3-70b-versatile',
  'openai/gpt-oss-120b',
  'llama-3.1-8b-instant',
  'openai/gpt-oss-20b',
  'meta-llama/llama-4-scout-17b-16e-instruct',
  'meta-llama/llama-4-maverick-17b-128e-instruct',
  'qwen/qwen3-32b',
  'gemma2-9b-it',
];

const EXCLUDED_GROQ_MODEL_PATTERNS = [
  'whisper',
  'tts',
  'guard',
  'safeguard',
  'prompt-guard',
  'embed',
  'orpheus',
  'playai',
];

const groqModelsCache = new Map<string, { models: string[]; expiresAt: number }>();

async function getGroqCandidateModels(apiKey: string): Promise<string[]> {
  const cacheKey = apiKey.slice(-8);
  const cached = groqModelsCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.models;
  }

  try {
    const res = await fetch('https://api.groq.com/openai/v1/models', {
      headers: { Authorization: `Bearer ${apiKey}` },
    });

    if (res.ok) {
      const payload = (await res.json()) as {
        data?: Array<{ id?: string; active?: boolean }>;
      };
      const availableIds = (payload.data ?? [])
        .filter((m) => m?.active !== false && typeof m?.id === 'string')
        .map((m) => m.id as string)
        .filter(
          (id) =>
            !EXCLUDED_GROQ_MODEL_PATTERNS.some((pat) =>
              id.toLowerCase().includes(pat)
            )
        );

      if (availableIds.length > 0) {
        const prioritized = [
          ...GROQ_PREFERRED_MODELS.filter((m) => availableIds.includes(m)),
          ...availableIds.filter((m) => !GROQ_PREFERRED_MODELS.includes(m)),
        ];
        groqModelsCache.set(cacheKey, {
          models: prioritized,
          expiresAt: Date.now() + 5 * 60 * 1000,
        });
        return prioritized;
      }
    }
  } catch {
    // Fall back to static prioritized list if /models listing fails
  }

  return GROQ_PREFERRED_MODELS;
}

async function getOpenAICompatibleConfig(
  provider: 'groq' | 'openrouter' | 'openai',
  apiKey: string
): Promise<{
  url: string;
  models: string[];
  supportsJsonSchema: boolean;
}> {
  if (provider === 'groq') {
    return {
      url: 'https://api.groq.com/openai/v1/chat/completions',
      models: await getGroqCandidateModels(apiKey),
      supportsJsonSchema: false,
    };
  }
  if (provider === 'openrouter') {
    return {
      url: 'https://openrouter.ai/api/v1/chat/completions',
      models: [
        'meta-llama/llama-3.3-70b-instruct:free',
        'google/gemma-3-27b-it:free',
        'qwen/qwen3-14b:free',
      ],
      supportsJsonSchema: false,
    };
  }
  return {
    url: 'https://api.openai.com/v1/chat/completions',
    models: ['gpt-4o-mini'],
    supportsJsonSchema: true,
  };
}

function isModelUnavailableError(status: number, bodyText: string): boolean {
  const lower = bodyText.toLowerCase();
  return (
    status === 404 ||
    lower.includes('model_not_found') ||
    lower.includes('model_decommissioned') ||
    lower.includes('does not exist or you do not have access')
  );
}

async function generateTipsWithOpenAICompatible(
  provider: 'groq' | 'openrouter' | 'openai',
  apiKey: string,
  systemInstruction: string,
  prompt: string
): Promise<GeneratedTipsPayload> {
  const cfg = await getOpenAICompatibleConfig(provider, apiKey);

  const jsonContractInstruction = cfg.supportsJsonSchema
    ? systemInstruction
    : `${systemInstruction} Retorne APENAS um objeto JSON válido com o formato: {"summary": "...", "tips": [{"expenseFocus": "...", "title": "...", "action": "..."}]}.`;

  const responseFormat = cfg.supportsJsonSchema
    ? {
        type: 'json_schema',
        json_schema: {
          name: 'financial_tips',
          strict: true,
          schema: {
            type: 'object',
            properties: {
              summary: { type: 'string' },
              tips: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    expenseFocus: { type: 'string' },
                    title: { type: 'string' },
                    action: { type: 'string' },
                  },
                  required: ['expenseFocus', 'title', 'action'],
                  additionalProperties: false,
                },
              },
            },
            required: ['summary', 'tips'],
            additionalProperties: false,
          },
        },
      }
    : { type: 'json_object' };

  let lastErr: ProviderHttpError | null = null;

  for (const model of cfg.models) {
    const attemptRequest = async (useResponseFormat: boolean) => {
      const payload: Record<string, unknown> = {
        model,
        messages: [
          { role: 'system', content: jsonContractInstruction },
          { role: 'user', content: prompt },
        ],
      };
      if (useResponseFormat) {
        payload.response_format = responseFormat;
      }

      const response = await fetch(cfg.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        return { ok: false as const, status: response.status, errText: errText || response.statusText };
      }

      const data = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const content = data.choices?.[0]?.message?.content?.trim() ?? '';
      return { ok: true as const, content };
    };

    let res = await attemptRequest(true);
    if (!res.ok && res.status === 400 && !isModelUnavailableError(res.status, res.errText)) {
      // Retry once without response_format in case the selected model rejects json_object
      res = await attemptRequest(false);
    }

    if (!res.ok) {
      lastErr = new ProviderHttpError(provider, res.status, res.errText);
      if (isModelUnavailableError(res.status, res.errText)) {
        continue;
      }
      throw lastErr;
    }

    if (!res.content) {
      throw new Error('EMPTY_MODEL_RESPONSE');
    }
    return parseTipsPayload(res.content);
  }

  throw lastErr ?? new ProviderHttpError(provider, 404, 'model_not_found');
}

async function generateChatWithOpenAICompatible(
  provider: 'groq' | 'openrouter' | 'openai',
  apiKey: string,
  systemInstruction: string,
  messages: ChatMessageInput[]
): Promise<string> {
  const cfg = await getOpenAICompatibleConfig(provider, apiKey);
  let lastErr: ProviderHttpError | null = null;

  for (const model of cfg.models) {
    const response = await fetch(cfg.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemInstruction },
          ...messages.map((m) => ({
            role: m.role === 'model' ? 'assistant' : 'user',
            content: m.text.trim(),
          })),
        ],
      }),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      lastErr = new ProviderHttpError(
        provider,
        response.status,
        errText || response.statusText
      );
      if (isModelUnavailableError(response.status, errText)) {
        continue;
      }
      throw lastErr;
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const reply = stripReasoningTags(
      data.choices?.[0]?.message?.content?.trim() ?? ''
    );
    if (!reply) {
      throw new Error('EMPTY_MODEL_RESPONSE');
    }
    return reply;
  }

  throw lastErr ?? new ProviderHttpError(provider, 404, 'model_not_found');
}

async function generateTipsWithGemini(
  ai: GoogleGenAI,
  systemInstruction: string,
  prompt: string,
  maxAttempts = 2
): Promise<GeneratedTipsPayload> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: {
                type: Type.STRING,
                description:
                  'Frase curta (1 linha) resumindo o principal ponto de economia do orçamento.',
              },
              tips: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    expenseFocus: {
                      type: Type.STRING,
                      description:
                        'Nome da despesa e valor informado (ex.: Alimentos · R$ 1.300,00/mês).',
                    },
                    title: {
                      type: Type.STRING,
                      description: 'Título curto e direto da dica (máximo 6 palavras).',
                    },
                    action: {
                      type: Type.STRING,
                      description: 'Ação prática para economizar em 1 a 2 frases curtas.',
                    },
                  },
                  required: ['expenseFocus', 'title', 'action'],
                },
              },
            },
            required: ['summary', 'tips'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        throw new Error('EMPTY_MODEL_RESPONSE');
      }

      return parseTipsPayload(rawText);
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes('503') ||
        msg.includes('500') ||
        msg.includes('ETIMEDOUT') ||
        msg.includes('ECONNRESET');
      if (!isTransient || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
    }
  }

  throw lastError;
}

function handleAiRouteError(
  res: Response,
  error: unknown,
  fallbackMessage: string
): void {
  if (error instanceof ProviderHttpError) {
    const lower = error.message.toLowerCase();
    const label =
      error.provider === 'groq'
        ? 'Groq'
        : error.provider === 'openrouter'
          ? 'OpenRouter'
          : 'OpenAI';

    if (error.status === 401) {
      console.warn(`Aviso ${label}: chave da API inválida.`);
      res.status(401).json({
        error: `A chave da API ${label} parece inválida. Confira a configuração em Settings > Secrets.`,
      });
      return;
    }
    if (error.status === 404 || lower.includes('model_not_found')) {
      console.warn(`Aviso ${label}: nenhum modelo liberado nesta conta/chave.`);
      res.status(404).json({
        error: `Nenhum modelo de texto compatível está liberado para esta chave na ${label}. Verifique os modelos ativos em console.groq.com/settings/limits.`,
      });
      return;
    }
    if (error.status === 429 || lower.includes('insufficient_quota')) {
      console.warn(`Aviso ${label}: limite ou cota excedida.`);
      res.status(429).json({
        error:
          error.provider === 'openai'
            ? 'A conta OpenAI está sem créditos/cota gratuita. Para usar IA 100% gratuita sem cartão, crie uma chave grátis em console.groq.com e salve em Settings > Secrets como GROQ_API_KEY.'
            : `Limite temporário da API ${label} atingido. Aguarde alguns instantes e tente novamente.`,
      });
      return;
    }
    console.error(`Erro na rota ${label}:`, error.status, error.message);
    res.status(502).json({ error: fallbackMessage });
    return;
  }

  const message = error instanceof Error ? error.message : String(error);

  if (message === 'MISSING_API_KEY') {
    console.warn('Aviso IA: nenhuma chave configurada no ambiente.');
    res.status(500).json({
      error:
        'Nenhuma chave de API configurada. Adicione GROQ_API_KEY (gratuita em console.groq.com) ou GEMINI_API_KEY em Settings > Secrets.',
    });
    return;
  }

  if (
    message.includes('free tier is not available') ||
    message.includes('billing')
  ) {
    console.warn('Aviso Gemini: projeto sem nível gratuito ou faturamento ativo.');
    res.status(403).json({
      error:
        'Esta conta Google institucional não tem nível gratuito para o Gemini. Para usar gratuitamente sem cartão, crie uma chave em console.groq.com (ou use um @gmail.com pessoal em aistudio.google.com) e salve em Settings > Secrets.',
    });
    return;
  }

  if (
    message.includes('API_KEY_INVALID') ||
    message.includes('PERMISSION_DENIED') ||
    message.includes('403') ||
    message.includes('401')
  ) {
    console.warn('Aviso Gemini: chave da API inválida ou sem permissão.');
    res.status(403).json({
      error:
        'A chave da API parece inválida ou sem permissão. Confira a configuração no painel Settings > Secrets.',
    });
    return;
  }

  if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
    console.warn('Aviso Gemini: limite temporário de requisições atingido.');
    res.status(429).json({
      error:
        'Limite temporário de requisições da API atingido. Aguarde alguns instantes e tente novamente.',
    });
    return;
  }

  console.error('Erro na rota de IA:', error);
  res.status(502).json({
    error: fallbackMessage,
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/financial-tips', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as FinancialTipsRequestBody;
      const incomes = Array.isArray(body.incomes)
        ? body.incomes.filter((item) => Number(item?.amount) > 0)
        : [];
      const monthlyExpenses = Array.isArray(body.monthlyExpenses)
        ? body.monthlyExpenses.filter((item) => Number(item?.amount) > 0)
        : [];
      const annualExpenses = Array.isArray(body.annualExpenses)
        ? body.annualExpenses.filter((item) => Number(item?.amount) > 0)
        : [];

      if (monthlyExpenses.length === 0 && annualExpenses.length === 0) {
        res.status(400).json({
          error:
            'Insira pelo menos uma despesa mensal ou anual com valor maior que zero para gerar dicas de economia.',
        });
        return;
      }

      const totalIncome = Number(body.totalIncome) || 0;
      const totalMonthlyExpense = Number(body.totalMonthlyExpense) || 0;
      const totalAnnualExpense = Number(body.totalAnnualExpense) || 0;
      const monthlyBalance = Number(body.monthlyBalance) || 0;
      const familyName =
        typeof body.familyName === 'string' && body.familyName.trim()
          ? body.familyName.trim()
          : 'Família';

      const formatList = (items: BudgetItemInput[], suffix: string) =>
        items.length > 0
          ? items
              .slice()
              .sort((a, b) => Number(b.amount) - Number(a.amount))
              .map(
                (i) =>
                  `- ${i.name?.trim() || 'Item sem nome'}: ${formatBRLServer(Number(i.amount))}${suffix} (${Number(i.percentage || 0).toFixed(1)}%)`
              )
              .join('\n')
          : '- Nenhum item informado';

      const systemInstruction = [
        'Você é um consultor prático de finanças pessoais familiares no Brasil.',
        'Analise os valores reais de renda e despesas informados pelo usuário e gere entre 3 e 4 dicas curtas, concretas e acionáveis para economizar.',
        'Priorize as maiores despesas mensais e anuais informadas.',
        'Cada dica deve citar o item/valor de referência exato informado (ex.: Alimentos · R$ 1.300,00/mês), ter um título curto (máximo 6 palavras) e uma recomendação objetiva em 1 a 2 frases curtas.',
        'Responda exclusivamente em português do Brasil e não invente despesas que não foram informadas.',
      ].join(' ');

      const prompt = [
        `Orçamento analisado: ${familyName}`,
        `Renda Total Mensal: ${formatBRLServer(totalIncome)}`,
        `Total de Despesas Mensais: ${formatBRLServer(totalMonthlyExpense)}`,
        `Total de Despesas Anuais: ${formatBRLServer(totalAnnualExpense)} (equivalente a ${formatBRLServer(totalAnnualExpense / 12)}/mês)`,
        `Saldo Mensal (Renda - Despesas Mensais): ${formatBRLServer(monthlyBalance)}`,
        '',
        'Fontes de renda:',
        formatList(incomes, '/mês'),
        '',
        'Despesas mensais (ordenadas da maior para a menor):',
        formatList(monthlyExpenses, '/mês'),
        '',
        'Despesas anuais:',
        formatList(annualExpenses, '/ano'),
        '',
        'Com base nesses valores exatos, gere de 3 a 4 dicas curtas e práticas para esta família economizar.',
      ].join('\n');

      const { provider, apiKey } = resolveProvider();
      const result =
        provider === 'gemini'
          ? await generateTipsWithGemini(
              getGenAIClient(apiKey),
              systemInstruction,
              prompt
            )
          : await generateTipsWithOpenAICompatible(
              provider,
              apiKey,
              systemInstruction,
              prompt
            );

      res.json(result);
    } catch (error) {
      handleAiRouteError(
        res,
        error,
        'Não foi possível gerar as dicas financeiras no momento. Tente novamente em instantes.'
      );
    }
  });

  app.post('/api/chat', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as ChatRequestBody;
      const rawMessages = Array.isArray(body.messages) ? body.messages : [];

      const sanitizedMessages = rawMessages
        .filter(
          (m): m is ChatMessageInput =>
            (m?.role === 'user' || m?.role === 'model') &&
            typeof m?.text === 'string' &&
            m.text.trim().length > 0
        )
        .slice(-24);

      if (
        sanitizedMessages.length === 0 ||
        sanitizedMessages[sanitizedMessages.length - 1].role !== 'user'
      ) {
        res.status(400).json({
          error: 'Digite uma pergunta antes de enviar.',
        });
        return;
      }

      const formatContextItems = (
        items: BudgetItemInput[] | undefined,
        suffix: string
      ) => {
        if (!Array.isArray(items) || items.length === 0) {
          return '  (nenhum item com valor > 0)';
        }
        return (
          items
            .filter((item) => Number(item?.amount) > 0)
            .slice()
            .sort((a, b) => Number(b.amount) - Number(a.amount))
            .map(
              (i) =>
                `  - ${i.name?.trim() || 'Item sem nome'}: ${formatBRLServer(Number(i.amount))}${suffix} (${Number(i.percentage || 0).toFixed(1)}%)`
            )
            .join('\n') || '  (nenhum item com valor > 0)'
        );
      };

      const ctx = body.budgetContext;
      const contextLines: string[] = [];
      if (ctx) {
        const totalIncome = Number(ctx.totalIncome) || 0;
        const totalMonthlyExpense = Number(ctx.totalMonthlyExpense) || 0;
        const totalAnnualExpense = Number(ctx.totalAnnualExpense) || 0;
        const annualMonthlyAvg =
          typeof ctx.annualMonthlyAverage === 'number'
            ? ctx.annualMonthlyAverage
            : totalAnnualExpense / 12;
        const monthlyBalance = Number(ctx.monthlyBalance) || 0;
        const balanceWithReserve =
          typeof ctx.balanceWithAnnualReserve === 'number'
            ? ctx.balanceWithAnnualReserve
            : monthlyBalance - annualMonthlyAvg;
        const committedPct =
          totalIncome > 0 ? ((totalMonthlyExpense / totalIncome) * 100).toFixed(1) : '0.0';

        contextLines.push(
          '',
          `Dados ao vivo preenchidos na tela pelo usuário (${ctx.familyName?.trim() || 'Família'}):`,
          `- Renda Total Mensal: ${formatBRLServer(totalIncome)} (${Number(ctx.incomeCount) || 0} linha(s))`,
          `- Despesas Mensais Totais: ${formatBRLServer(totalMonthlyExpense)} (${Number(ctx.monthlyExpenseCount) || 0} linha(s), ${committedPct}% da renda)`,
          `- Despesas Anuais Totais: ${formatBRLServer(totalAnnualExpense)} (${Number(ctx.annualExpenseCount) || 0} linha(s); equivalente mensal ÷ 12 = ${formatBRLServer(annualMonthlyAvg)}/mês)`,
          `- Saldo Mensal (Renda - Despesas Mensais): ${formatBRLServer(monthlyBalance)}`,
          `- Saldo com Reserva Anual (Saldo Mensal - Despesas Anuais ÷ 12): ${formatBRLServer(balanceWithReserve)}`,
          'Itens de Renda:',
          formatContextItems(ctx.incomes, '/mês'),
          'Itens de Despesas Mensais:',
          formatContextItems(ctx.monthlyExpenses, '/mês'),
          'Itens de Despesas Anuais:',
          formatContextItems(ctx.annualExpenses, '/ano')
        );
      }

      const systemInstruction = [
        'Você é uma IA especialista em finanças pessoais, orçamento familiar, educação financeira no Brasil e no funcionamento completo do aplicativo "Controle Financeiro Familiar".',
        'Seu objetivo principal é responder TUDO sobre o que o usuário estiver com dúvida — de forma completa, clara, didática, acolhedora e em português do Brasil.',
        '',
        'Como responder:',
        '- Responda diretamente à dúvida sem enrolação e sem recusar perguntas válidas.',
        '- Adapte o tamanho da resposta à pergunta: seja direto em dúvidas simples, e use passos numerados, exemplos numéricos reais ou comparações claras quando o assunto exigir explicação detalhada.',
        '- Sempre que a dúvida envolver os números do usuário (ex.: quanto sobra, qual o maior gasto, simulações de corte "e se eu reduzir X%", percentuais), faça as contas com exatidão usando os dados ao vivo fornecidos abaixo.',
        '- Para dúvidas gerais de finanças (reserva de emergência, método 50-30-20, CDI, Selic, Tesouro Direto, CDB, poupança, FGTS, 13º salário, férias, IR, IPVA/IPTU à vista vs. parcelado, juros do cartão de crédito, renegociação de dívidas, metas financeiras, educação financeira para família/casal), explique de forma simples, prática e educativa. Quando citar investimentos, lembre brevemente que são orientações educativas e não recomendação individualizada de ativos.',
        '- Se o usuário fizer alguma pergunta fora do tema estrito de finanças ou sobre outro assunto do dia a dia, ajude normalmente de forma clara e útil.',
        '',
        'Mapa completo de funcionamento do aplicativo "Controle Financeiro Familiar":',
        '1. Menu de três pontinhos (⋮) no canto superior esquerdo: abre a aba "Como usar o app" com o passo a passo e links diretos para cada parte.',
        '2. Barra superior e Controles da Simulação: campo para editar o nome da família; botão "Carregar Exemplo da Planilha" (preenche dados de exemplo para testar); botão "Limpar Tudo / Nova Família" (zera todos os blocos para começar do zero); botão "Exportar Planilha (.csv)" (gera um arquivo CSV formatado em pt-BR com ponto e vírgula, pronto para abrir no Excel/Google Sheets).',
        '3. Resumo Financeiro (4 cards no topo):',
        '   - Renda Total Mensal: soma de todas as linhas do Bloco 1.',
        '   - Despesas Mensais: soma do Bloco 2.1 e percentual da renda comprometida.',
        '   - Despesas Anuais: soma do Bloco 2.2 e o equivalente mensal (Total Anual ÷ 12) para facilitar a reserva mês a mês.',
        '   - Saldo Mensal: Renda Total menos Despesas Mensais (indica Superávit em verde se >= 0, ou Déficit em vermelho se < 0), e também exibe o saldo já descontando a reserva anual mensal (÷ 12).',
        '4. Dicas da IA: seção logo abaixo dos resumos que analisa todas as despesas inseridas e gera de 3 a 4 recomendações práticas de economia ao clicar em "Gerar Dicas" ou "Atualizar Dicas".',
        '5. Entrada Dinâmica de Dados (3 blocos editáveis): Bloco 1 (Renda Familiar), Bloco 2.1 (Despesas Mensais) e Bloco 2.2 (Despesas Anuais). O usuário pode digitar a quantidade de linhas no contador, usar "-" e "+", clicar em "Adicionar fonte/despesa" ou excluir linhas no ícone de lixeira. Os campos de valor aceitam formato brasileiro (ex.: 1.300,00 ou 1300,50) e atualizam tudo em tempo real.',
        '6. Gráficos em Pizza 3D: 3 gráficos independentes em perspectiva 3D (Renda, Despesas Mensais e Despesas Anuais). Ao passar o mouse ou tocar em uma fatia ou na legenda, a fatia sobe em 3D e exibe o valor exato em R$ e o percentual (%).',
        ...contextLines,
      ].join('\n');

      const { provider, apiKey } = resolveProvider();
      let reply = '';

      if (provider !== 'gemini') {
        reply = await generateChatWithOpenAICompatible(
          provider,
          apiKey,
          systemInstruction,
          sanitizedMessages
        );
      } else {
        const ai = getGenAIClient(apiKey);
        const contents = sanitizedMessages.map((msg) => ({
          role: msg.role,
          parts: [{ text: msg.text.trim() }],
        }));

        let lastError: unknown;
        for (let attempt = 1; attempt <= 2; attempt++) {
          try {
            const response = await ai.models.generateContent({
              model: 'gemini-4-hydrogen',
              contents,
              config: {
                thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
                systemInstruction,
              },
            });
            reply = (response.text ?? '').trim();
            if (!reply) {
              throw new Error('EMPTY_MODEL_RESPONSE');
            }
            break;
          } catch (err) {
            lastError = err;
            const msg = err instanceof Error ? err.message : String(err);
            const isTransient =
              msg.includes('503') ||
              msg.includes('500') ||
              msg.includes('ETIMEDOUT') ||
              msg.includes('ECONNRESET');
            if (!isTransient || attempt === 2) {
              throw err;
            }
            await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
          }
        }

        if (!reply && lastError) {
          throw lastError;
        }
      }

      res.json({ reply });
    } catch (error) {
      handleAiRouteError(
        res,
        error,
        'Não foi possível responder sua dúvida no momento. Tente novamente em instantes.'
      );
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
