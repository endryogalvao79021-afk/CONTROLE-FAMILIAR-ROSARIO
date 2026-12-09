import { useEffect, useMemo, useRef, useState } from 'react';
import { User, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  RotateCcw,
  Volume2,
  X,
} from 'lucide-react';
import { AiSavingsTips } from './components/AiSavingsTips';
import { BillsPayableSection } from './components/BillsPayableSection';
import { BottomNavBar, type BottomNavItem } from './components/BottomNavBar';
import { ExportReportModal } from './components/ExportReportModal';
import { FinanceChatWidget } from './components/FinanceChatWidget';
import { FinancialBlock } from './components/FinancialBlock';
import { FinancialGoalsSection } from './components/FinancialGoalsSection';
import { FinancialHistorySection } from './components/FinancialHistorySection';
import { FocusModeView } from './components/FocusModeView';
import { HowToUseMenu } from './components/HowToUseMenu';
import { ModernDashboard } from './components/ModernDashboard';
import { PieChartCard } from './components/PieChartCard';
import { ScreenReaderToolbar } from './components/ScreenReaderToolbar';
import { SummaryCards } from './components/SummaryCards';
import { BrandHouseIcon } from './components/ThemeIllustrations';
import {
  createEmptyRow,
  getEmptyFamilyState,
  getExampleFamilyState,
} from './data/exampleFamily';
import { useDisplayRefreshRate } from './hooks/useDisplayRefreshRate';
import { auth, facebookProvider, googleProvider } from './firebase';
import {
  createCloudAccount,
  deleteCloudAccount,
  ensureUserProfile,
  sanitizeId,
  subscribeUserAccounts,
  updateCloudAccount,
  updateUserAccessibilityInCloud,
} from './services/firestoreBudgetService';
import {
  createCloudBill,
  createCloudGoal,
  createCloudHistoryEntry,
  createCloudSnapshot,
  deleteCloudBill,
  deleteCloudGoal,
  deleteCloudHistoryEntry,
  deleteCloudSnapshot,
  subscribeUserBills,
  subscribeUserGoals,
  subscribeUserHistory,
  subscribeUserSnapshots,
  updateCloudBill,
  updateCloudGoal,
} from './services/firestoreModulesService';
import {
  AccessibilitySettings,
  BillPayable,
  BlockType,
  ColorBlindMode,
  ComputedFinancialRow,
  FamilyBudgetState,
  FinancialGoal,
  FinancialRow,
  HistoryEntry,
  MonthlySnapshot,
  SavedFamilyAccount,
  UserPreferences,
  WorkspaceTab,
} from './types/finance';
import {
  getChartPalette,
  parseCurrencyInput,
  sanitizeNotificationValues,
  setActiveLocaleRegion,
} from './utils/formatters';
import { getRegionUiStrings } from './utils/i18n';
import {
  speakPtBr,
  stopSpeech,
  subscribeSpeechCaption,
  type SpeechCaptionEvent,
} from './utils/speech';

const ACCESSIBILITY_STORAGE_KEY = 'cff-accessibility-v1';
const PREFERENCES_STORAGE_KEY = 'cff-preferences-v1';
const DARK_MODE_STORAGE_KEY = 'cff-theme-v1';
const ACCOUNTS_STORAGE_KEY = 'cff-accounts-v1';
const BILLS_STORAGE_KEY = 'cff-bills-v1';
const GOALS_STORAGE_KEY = 'cff-goals-v1';
const HISTORY_STORAGE_KEY = 'cff-history-v1';
const SNAPSHOTS_STORAGE_KEY = 'cff-snapshots-v1';

const DEFAULT_ACCESSIBILITY: AccessibilitySettings = {
  fontScale: 'default',
  highContrast: false,
  reduceMotion: false,
  wideSpacing: false,
  colorBlindMode: 'none',
  screenReaderMode: false,
  enhancedFocus: false,
};

const DEFAULT_PREFERENCES: UserPreferences = {
  textSize: 'default',
  reduceBrightness: false,
  rosarioTheme: false,
  largerButtons: false,
  expandedTouchTargets: false,
  simplifiedNav: false,
  simplifiedLanguage: true,
  iconDescriptions: false,
  focusMode: false,
  voiceReadout: false,
  hapticFeedback: false,
  audioCaptions: false,
  localeRegion: 'pt-BR',
  billRemindersEnabled: true,
  billReminderDaysBefore: 3,
  hideFinancialValues: false,
  hideHomeBalance: false,
  hideNotificationValues: false,
};

function computeRows(
  rows: FinancialRow[],
  colorBlindMode: ColorBlindMode = 'none'
): {
  computed: ComputedFinancialRow[];
  total: number;
} {
  const palette = getChartPalette(colorBlindMode);
  const parsed = rows.map((row) => ({
    ...row,
    amount: parseCurrencyInput(row.rawAmount),
  }));

  const total = parsed.reduce((acc, item) => acc + item.amount, 0);

  const computed: ComputedFinancialRow[] = parsed.map((item, idx) => ({
    ...item,
    percentage: total > 0 ? (item.amount / total) * 100 : 0,
    color: palette[idx % palette.length],
  }));

  return { computed, total };
}

function resizeRows(
  current: FinancialRow[],
  targetCount: number,
  prefix: string
): FinancialRow[] {
  const safeCount = Math.max(0, Math.min(50, targetCount));
  if (safeCount === current.length) return current;
  if (safeCount < current.length) {
    return current.slice(0, safeCount);
  }
  const extra = Array.from({ length: safeCount - current.length }, () =>
    createEmptyRow(prefix)
  );
  return [...current, ...extra];
}

function loadLocalAccounts(): SavedFamilyAccount[] {
  try {
    const raw = window.localStorage.getItem(ACCOUNTS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SavedFamilyAccount[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Ignore storage errors
  }
  const example = getExampleFamilyState();
  return [
    {
      id: 'acc-default',
      name: example.familyName,
      updatedAt: new Date().toISOString(),
      budget: example,
    },
  ];
}

function loadLocalList<T>(key: string): T[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw) as T[];
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch {
    // Ignore storage errors
  }
  return [];
}

function mapFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';

  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Login cancelado antes da conclusão.';
    case 'auth/popup-blocked':
      return 'O navegador bloqueou a janela de login. Permita pop-ups para este site e tente novamente.';
    case 'auth/account-exists-with-different-credential':
      return 'Já existe uma conta com este mesmo e-mail usando outro método (Gmail ou Facebook). Entre pelo método original.';
    case 'auth/operation-not-allowed':
      return 'Este provedor ainda não está ativado no Firebase Console (Authentication > Sign-in method).';
    case 'auth/unauthorized-domain':
      return 'Este domínio ainda não foi autorizado no Firebase Authentication.';
    case 'auth/network-request-failed':
      return 'Falha de conexão ao tentar autenticar. Verifique sua internet.';
    default:
      return 'Não foi possível concluir o login agora. Tente novamente.';
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('dashboard');
  const [chatOpen, setChatOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [chatPendingQuestion, setChatPendingQuestion] = useState<string | null>(
    null
  );

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(DARK_MODE_STORAGE_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  const [accessibility, setAccessibility] = useState<AccessibilitySettings>(() => {
    try {
      const raw = window.localStorage.getItem(ACCESSIBILITY_STORAGE_KEY);
      if (raw) {
        return {
          ...DEFAULT_ACCESSIBILITY,
          ...(JSON.parse(raw) as Partial<AccessibilitySettings>),
        };
      }
    } catch {
      // Ignore storage errors
    }
    return DEFAULT_ACCESSIBILITY;
  });

  const [preferences, setPreferences] = useState<UserPreferences>(() => {
    try {
      const raw = window.localStorage.getItem(PREFERENCES_STORAGE_KEY);
      if (raw) {
        return {
          ...DEFAULT_PREFERENCES,
          ...(JSON.parse(raw) as Partial<UserPreferences>),
        };
      }
    } catch {
      // Ignore storage errors
    }
    return {
      ...DEFAULT_PREFERENCES,
      textSize: accessibility.fontScale,
    };
  });

  // Garante que a região/moeda ativa esteja sincronizada antes de formatar na renderização
  setActiveLocaleRegion(preferences.localeRegion);

  const { refreshRateHz, isLowPower, effectiveReduceMotion } =
    useDisplayRefreshRate(accessibility.reduceMotion);
  const ui = getRegionUiStrings(preferences.localeRegion);

  const [savedAccounts, setSavedAccounts] = useState<SavedFamilyAccount[]>(() =>
    loadLocalAccounts()
  );

  const [activeAccountId, setActiveAccountId] = useState<string | null>(() => {
    return savedAccounts[0]?.id ?? null;
  });

  const [budget, setBudget] = useState<FamilyBudgetState>(() => {
    return savedAccounts[0]?.budget ?? getExampleFamilyState();
  });

  const [bills, setBills] = useState<BillPayable[]>(() =>
    loadLocalList<BillPayable>(BILLS_STORAGE_KEY)
  );
  const [goals, setGoals] = useState<FinancialGoal[]>(() =>
    loadLocalList<FinancialGoal>(GOALS_STORAGE_KEY)
  );
  const [history, setHistory] = useState<HistoryEntry[]>(() =>
    loadLocalList<HistoryEntry>(HISTORY_STORAGE_KEY)
  );
  const [snapshots, setSnapshots] = useState<MonthlySnapshot[]>(() =>
    loadLocalList<MonthlySnapshot>(SNAPSHOTS_STORAGE_KEY)
  );

  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [captionState, setCaptionState] = useState<SpeechCaptionEvent | null>(
    null
  );

  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authActionPending, setAuthActionPending] = useState<
    'google' | 'facebook' | 'signout' | null
  >(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [fatalSyncError, setFatalSyncError] = useState<Error | null>(null);

  const accessibilityRef = useRef(accessibility);
  accessibilityRef.current = accessibility;
  const preferencesRef = useRef(preferences);
  preferencesRef.current = preferences;
  const profileReadyUidRef = useRef<string | null>(null);
  const initializedCloudUidRef = useRef<string | null>(null);

  if (fatalSyncError) {
    throw fatalSyncError;
  }

  useEffect(() => {
    let unsubscribeAccounts: (() => void) | null = null;
    let unsubscribeBills: (() => void) | null = null;
    let unsubscribeGoals: (() => void) | null = null;
    let unsubscribeHistory: (() => void) | null = null;
    let unsubscribeSnapshots: (() => void) | null = null;
    let isCancelled = false;

    const cleanupSubscriptions = () => {
      if (unsubscribeAccounts) {
        unsubscribeAccounts();
        unsubscribeAccounts = null;
      }
      if (unsubscribeBills) {
        unsubscribeBills();
        unsubscribeBills = null;
      }
      if (unsubscribeGoals) {
        unsubscribeGoals();
        unsubscribeGoals = null;
      }
      if (unsubscribeHistory) {
        unsubscribeHistory();
        unsubscribeHistory = null;
      }
      if (unsubscribeSnapshots) {
        unsubscribeSnapshots();
        unsubscribeSnapshots = null;
      }
    };

    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      cleanupSubscriptions();

      if (isCancelled) return;
      setCurrentUser(user);

      if (!user) {
        profileReadyUidRef.current = null;
        initializedCloudUidRef.current = null;
        const local = loadLocalAccounts();
        setSavedAccounts(local);
        setActiveAccountId(local[0]?.id ?? null);
        setBills(loadLocalList<BillPayable>(BILLS_STORAGE_KEY));
        setGoals(loadLocalList<FinancialGoal>(GOALS_STORAGE_KEY));
        setHistory(loadLocalList<HistoryEntry>(HISTORY_STORAGE_KEY));
        setSnapshots(loadLocalList<MonthlySnapshot>(SNAPSHOTS_STORAGE_KEY));
        setAuthLoading(false);
        return;
      }

      setAuthLoading(true);
      try {
        const cloudAccessibility = await ensureUserProfile(
          user,
          accessibilityRef.current
        );
        if (isCancelled) return;

        profileReadyUidRef.current = user.uid;
        if (cloudAccessibility) {
          setAccessibility(cloudAccessibility);
        }

        const handleSyncError = (err: Error) => {
          if (!isCancelled) {
            setFatalSyncError(err);
          }
        };

        unsubscribeAccounts = subscribeUserAccounts(
          user.uid,
          (cloudAccounts) => {
            if (isCancelled) return;
            setSavedAccounts(cloudAccounts);

            if (initializedCloudUidRef.current !== user.uid) {
              initializedCloudUidRef.current = user.uid;
              if (cloudAccounts.length > 0) {
                setActiveAccountId(cloudAccounts[0].id);
                setBudget({
                  familyName: cloudAccounts[0].budget.familyName,
                  incomes: cloudAccounts[0].budget.incomes.map((r) => ({ ...r })),
                  monthlyExpenses: cloudAccounts[0].budget.monthlyExpenses.map(
                    (r) => ({ ...r })
                  ),
                  annualExpenses: cloudAccounts[0].budget.annualExpenses.map(
                    (r) => ({ ...r })
                  ),
                });
              } else {
                setActiveAccountId(null);
              }
            }
          },
          handleSyncError
        );

        unsubscribeBills = subscribeUserBills(
          user.uid,
          (cloudBills) => {
            if (!isCancelled) setBills(cloudBills);
          },
          handleSyncError
        );

        unsubscribeGoals = subscribeUserGoals(
          user.uid,
          (cloudGoals) => {
            if (!isCancelled) setGoals(cloudGoals);
          },
          handleSyncError
        );

        unsubscribeHistory = subscribeUserHistory(
          user.uid,
          (cloudHistory) => {
            if (!isCancelled) setHistory(cloudHistory);
          },
          handleSyncError
        );

        unsubscribeSnapshots = subscribeUserSnapshots(
          user.uid,
          (cloudSnapshots) => {
            if (!isCancelled) setSnapshots(cloudSnapshots);
          },
          handleSyncError
        );
      } catch (err) {
        if (!isCancelled) {
          setFatalSyncError(
            err instanceof Error ? err : new Error(String(err))
          );
        }
      } finally {
        if (!isCancelled) {
          setAuthLoading(false);
        }
      }
    });

    return () => {
      isCancelled = true;
      unsubscribeAuth();
      cleanupSubscriptions();
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const sizePx =
      preferences.textSize === 'small'
        ? '14px'
        : preferences.textSize === 'large'
          ? '18px'
          : preferences.textSize === 'xlarge'
            ? '20px'
            : accessibility.fontScale === 'large'
              ? '18px'
              : accessibility.fontScale === 'xlarge'
                ? '20px'
                : '16px';
    root.style.fontSize = sizePx;
    root.lang = preferences.localeRegion;

    root.classList.toggle('high-contrast', accessibility.highContrast);
    root.classList.toggle('reduce-motion', accessibility.reduceMotion);
    root.classList.toggle('wide-spacing', accessibility.wideSpacing);
    root.classList.toggle('enhanced-focus', accessibility.enhancedFocus);
    root.classList.toggle('reduce-brightness', preferences.reduceBrightness);
    root.classList.toggle('rosario-theme', preferences.rosarioTheme);
    root.classList.toggle('larger-buttons', preferences.largerButtons);
    root.classList.toggle('expanded-touch', preferences.expandedTouchTargets);
    root.classList.toggle('simplified-nav', preferences.simplifiedNav);
    root.classList.toggle('icon-descriptions', preferences.iconDescriptions);
    root.classList.toggle('focus-mode', preferences.focusMode);

    const cbClasses = [
      'cb-protanopia',
      'cb-deuteranopia',
      'cb-tritanopia',
      'cb-achromatopsia',
    ];
    root.classList.remove(...cbClasses);
    if (accessibility.colorBlindMode !== 'none') {
      root.classList.add(`cb-${accessibility.colorBlindMode}`);
    }

    try {
      window.localStorage.setItem(
        ACCESSIBILITY_STORAGE_KEY,
        JSON.stringify(accessibility)
      );
      window.localStorage.setItem(
        PREFERENCES_STORAGE_KEY,
        JSON.stringify(preferences)
      );
    } catch {
      // Ignore storage errors
    }
  }, [accessibility, preferences]);

  useEffect(() => {
    if (!preferences.hapticFeedback) return;

    const handleButtonHaptic = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      const interactive = target.closest(
        'button, [role="button"], [role="switch"], [role="tab"], [role="radio"]'
      );
      if (interactive && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate(18);
        } catch {
          // Ignore unsupported vibration environments
        }
      }
    };

    document.addEventListener('click', handleButtonHaptic, true);
    return () => document.removeEventListener('click', handleButtonHaptic, true);
  }, [preferences.hapticFeedback]);

  useEffect(() => {
    return subscribeSpeechCaption((event) => {
      if (!event.text && !event.active) {
        setCaptionState(null);
        return;
      }
      setCaptionState(event);
    });
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      window.localStorage.setItem(
        DARK_MODE_STORAGE_KEY,
        darkMode ? 'dark' : 'light'
      );
    } catch {
      // Ignore storage errors
    }
  }, [darkMode]);

  useEffect(() => {
    if (currentUser) return;
    try {
      window.localStorage.setItem(
        ACCOUNTS_STORAGE_KEY,
        JSON.stringify(savedAccounts)
      );
    } catch {
      // Ignore storage errors
    }
  }, [savedAccounts, currentUser]);

  useEffect(() => {
    if (currentUser) return;
    try {
      window.localStorage.setItem(BILLS_STORAGE_KEY, JSON.stringify(bills));
    } catch {
      // Ignore storage errors
    }
  }, [bills, currentUser]);

  useEffect(() => {
    if (currentUser) return;
    try {
      window.localStorage.setItem(GOALS_STORAGE_KEY, JSON.stringify(goals));
    } catch {
      // Ignore storage errors
    }
  }, [goals, currentUser]);

  useEffect(() => {
    if (currentUser) return;
    try {
      window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history));
    } catch {
      // Ignore storage errors
    }
  }, [history, currentUser]);

  useEffect(() => {
    if (currentUser) return;
    try {
      window.localStorage.setItem(
        SNAPSHOTS_STORAGE_KEY,
        JSON.stringify(snapshots)
      );
    } catch {
      // Ignore storage errors
    }
  }, [snapshots, currentUser]);

  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  const showFeedback = (message: string) => {
    const safeMessage = preferencesRef.current.hideNotificationValues
      ? sanitizeNotificationValues(message)
      : message;
    setFeedbackMessage(safeMessage);
    setLiveAnnouncement(safeMessage);
    if (
      accessibilityRef.current.screenReaderMode ||
      preferencesRef.current.voiceReadout
    ) {
      speakPtBr(safeMessage);
    }
    window.setTimeout(() => {
      setFeedbackMessage((prev) => (prev === safeMessage ? null : prev));
    }, 3200);
  };

  const handleUpdateAccessibility = (next: AccessibilitySettings) => {
    if (next.screenReaderMode && !accessibility.screenReaderMode) {
      const msg =
        'Modo cego e áudio-guia ativado. Use os botões no topo para ouvir o resumo do orçamento.';
      setLiveAnnouncement(msg);
      speakPtBr(msg);
    } else if (!next.screenReaderMode && accessibility.screenReaderMode) {
      stopSpeech();
    }

    setAccessibility(next);
    if (currentUser && profileReadyUidRef.current === currentUser.uid) {
      void updateUserAccessibilityInCloud(currentUser.uid, next).catch((err) => {
        setFatalSyncError(err instanceof Error ? err : new Error(String(err)));
      });
    }
  };

  const handleResetAllSettings = () => {
    handleUpdateAccessibility(DEFAULT_ACCESSIBILITY);
    setPreferences(DEFAULT_PREFERENCES);
    setActiveLocaleRegion(DEFAULT_PREFERENCES.localeRegion);
    stopSpeech();
  };

  const handleSignInWithGoogle = async () => {
    setAuthError(null);
    setAuthActionPending('google');
    try {
      await signInWithPopup(auth, googleProvider);
      showFeedback('Login com Gmail (Google) realizado com sucesso.');
    } catch (error) {
      setAuthError(mapFirebaseAuthError(error));
    } finally {
      setAuthActionPending(null);
    }
  };

  const handleSignInWithFacebook = async () => {
    setAuthError(null);
    setAuthActionPending('facebook');
    try {
      await signInWithPopup(auth, facebookProvider);
      showFeedback('Login com Facebook realizado com sucesso.');
    } catch (error) {
      setAuthError(mapFirebaseAuthError(error));
    } finally {
      setAuthActionPending(null);
    }
  };

  const handleSignOut = async () => {
    setAuthError(null);
    setAuthActionPending('signout');
    try {
      await signOut(auth);
      showFeedback('Sessão encerrada com segurança.');
    } catch (error) {
      setAuthError(mapFirebaseAuthError(error));
    } finally {
      setAuthActionPending(null);
    }
  };

  const incomeSummary = useMemo(
    () => computeRows(budget.incomes, accessibility.colorBlindMode),
    [budget.incomes, accessibility.colorBlindMode]
  );
  const monthlySummary = useMemo(
    () => computeRows(budget.monthlyExpenses, accessibility.colorBlindMode),
    [budget.monthlyExpenses, accessibility.colorBlindMode]
  );
  const annualSummary = useMemo(
    () => computeRows(budget.annualExpenses, accessibility.colorBlindMode),
    [budget.annualExpenses, accessibility.colorBlindMode]
  );

  const annualMonthlyAverage = annualSummary.total / 12;
  const monthlyBalance = incomeSummary.total - monthlySummary.total;
  const pendingBillsCount = useMemo(
    () => bills.filter((b) => b.status === 'pending').length,
    [bills]
  );

  const updateBlockCount = (block: BlockType, count: number) => {
    setBudget((prev) => {
      if (block === 'income') {
        return { ...prev, incomes: resizeRows(prev.incomes, count, 'inc') };
      }
      if (block === 'monthlyExpense') {
        return {
          ...prev,
          monthlyExpenses: resizeRows(prev.monthlyExpenses, count, 'exp'),
        };
      }
      return {
        ...prev,
        annualExpenses: resizeRows(prev.annualExpenses, count, 'ann'),
      };
    });
  };

  const navigateToTab = (tab: WorkspaceTab, sectionId?: string) => {
    setActiveTab(tab);
    if (sectionId) {
      window.setTimeout(() => {
        document
          .getElementById(sectionId)
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
  };

  const openChatWithQuestion = (question?: string) => {
    if (question) {
      setChatPendingQuestion(question);
    }
    setChatOpen(true);
  };

  const addBlockRow = (
    block: BlockType,
    presetName = '',
    presetAmount = ''
  ): boolean => {
    const label = presetName.trim();
    setBudget((prev) => {
      const createWithPreset = (prefix: string): FinancialRow => ({
        ...createEmptyRow(prefix),
        name: label,
        rawAmount: presetAmount,
      });

      if (block === 'income') {
        return {
          ...prev,
          incomes: [...prev.incomes, createWithPreset('inc')],
        };
      }
      if (block === 'monthlyExpense') {
        return {
          ...prev,
          monthlyExpenses: [
            ...prev.monthlyExpenses,
            createWithPreset('exp'),
          ],
        };
      }
      return {
        ...prev,
        annualExpenses: [...prev.annualExpenses, createWithPreset('ann')],
      };
    });
    if (label && presetAmount) {
      showFeedback(`"${label}" adicionado em Gastos e Renda.`);
    }
    return true;
  };

  const removeBlockRow = (block: BlockType, id: string) => {
    setBudget((prev) => {
      if (block === 'income') {
        return { ...prev, incomes: prev.incomes.filter((r) => r.id !== id) };
      }
      if (block === 'monthlyExpense') {
        return {
          ...prev,
          monthlyExpenses: prev.monthlyExpenses.filter((r) => r.id !== id),
        };
      }
      return {
        ...prev,
        annualExpenses: prev.annualExpenses.filter((r) => r.id !== id),
      };
    });
  };

  const updateBlockRow = (
    block: BlockType,
    id: string,
    field: 'name' | 'rawAmount',
    value: string
  ) => {
    setBudget((prev) => {
      const mapRow = (row: FinancialRow) =>
        row.id === id ? { ...row, [field]: value } : row;

      if (block === 'income') {
        return { ...prev, incomes: prev.incomes.map(mapRow) };
      }
      if (block === 'monthlyExpense') {
        return { ...prev, monthlyExpenses: prev.monthlyExpenses.map(mapRow) };
      }
      return { ...prev, annualExpenses: prev.annualExpenses.map(mapRow) };
    });
  };

  const handleLoadExample = () => {
    setBudget(getExampleFamilyState());
    showFeedback('Exemplo da planilha carregado com sucesso.');
  };

  const handleClearAll = () => {
    setBudget(getEmptyFamilyState());
    showFeedback('Campos zerados para nova simulação familiar.');
  };

  const handleOpenExportModal = () => {
    setExportModalOpen(true);
  };

  const handleFocusQuickTransaction = async (payload: {
    kind: 'income' | 'expense';
    title: string;
    category: string;
    amount: number;
    date: string;
  }): Promise<boolean> => {
    const formattedAmount = payload.amount.toFixed(2).replace('.', ',');
    addBlockRow(
      payload.kind === 'income' ? 'income' : 'monthlyExpense',
      payload.title,
      formattedAmount
    );
    const ok = await handleAddHistoryEntry({
      title: payload.title,
      category: payload.category,
      type: payload.kind,
      amount: payload.amount,
      date: payload.date,
      notes: 'Lançado pelo Modo de Foco',
    });
    return ok;
  };

  const handleSaveCurrentAccount = async (): Promise<boolean> => {
    const cleanName = budget.familyName.trim() || 'Família sem nome';
    const snapshot: FamilyBudgetState = {
      familyName: cleanName,
      incomes: budget.incomes.map((r) => ({ ...r })),
      monthlyExpenses: budget.monthlyExpenses.map((r) => ({ ...r })),
      annualExpenses: budget.annualExpenses.map((r) => ({ ...r })),
    };

    if (currentUser && profileReadyUidRef.current === currentUser.uid) {
      try {
        if (activeAccountId && savedAccounts.some((a) => a.id === activeAccountId)) {
          await updateCloudAccount(
            currentUser.uid,
            activeAccountId,
            cleanName,
            snapshot
          );
        } else {
          const newId = sanitizeId(`acc-${Date.now()}`, 'acc');
          await createCloudAccount(currentUser.uid, newId, cleanName, snapshot);
          setActiveAccountId(newId);
        }
        return true;
      } catch (err) {
        setFatalSyncError(err instanceof Error ? err : new Error(String(err)));
        return false;
      }
    }

    if (activeAccountId && savedAccounts.some((a) => a.id === activeAccountId)) {
      setSavedAccounts((prev) =>
        prev.map((acc) =>
          acc.id === activeAccountId
            ? {
                ...acc,
                name: cleanName,
                updatedAt: new Date().toISOString(),
                budget: snapshot,
              }
            : acc
        )
      );
    } else {
      const newId = `acc-${Date.now()}`;
      setSavedAccounts((prev) => [
        {
          id: newId,
          name: cleanName,
          updatedAt: new Date().toISOString(),
          budget: snapshot,
        },
        ...prev,
      ]);
      setActiveAccountId(newId);
    }
    return true;
  };

  const handleCreateAccount = async (name: string): Promise<boolean> => {
    const newId = sanitizeId(`acc-${Date.now()}`, 'acc');
    const newBudget: FamilyBudgetState = {
      ...getEmptyFamilyState(),
      familyName: name,
    };

    if (currentUser && profileReadyUidRef.current === currentUser.uid) {
      try {
        await createCloudAccount(currentUser.uid, newId, name, newBudget);
        setActiveAccountId(newId);
        setBudget(newBudget);
        showFeedback(`Conta "${name}" criada na nuvem.`);
        return true;
      } catch (err) {
        setFatalSyncError(err instanceof Error ? err : new Error(String(err)));
        return false;
      }
    }

    const newAccount: SavedFamilyAccount = {
      id: newId,
      name,
      updatedAt: new Date().toISOString(),
      budget: newBudget,
    };
    setSavedAccounts((prev) => [newAccount, ...prev]);
    setActiveAccountId(newId);
    setBudget(newBudget);
    showFeedback(`Conta "${name}" criada.`);
    return true;
  };

  const handleSwitchAccount = (id: string) => {
    const target = savedAccounts.find((a) => a.id === id);
    if (!target) return;
    setActiveAccountId(target.id);
    setBudget({
      familyName: target.budget.familyName,
      incomes: target.budget.incomes.map((r) => ({ ...r })),
      monthlyExpenses: target.budget.monthlyExpenses.map((r) => ({ ...r })),
      annualExpenses: target.budget.annualExpenses.map((r) => ({ ...r })),
    });
    showFeedback(`Conta "${target.name}" carregada.`);
  };

  const handleDeleteAccount = async (id: string) => {
    if (currentUser && profileReadyUidRef.current === currentUser.uid) {
      try {
        await deleteCloudAccount(currentUser.uid, id);
        if (activeAccountId === id) {
          setActiveAccountId(null);
        }
      } catch (err) {
        setFatalSyncError(err instanceof Error ? err : new Error(String(err)));
      }
      return;
    }

    setSavedAccounts((prev) => prev.filter((a) => a.id !== id));
    if (activeAccountId === id) {
      setActiveAccountId(null);
    }
  };

  /* ===========================
     CONTAS A PAGAR (BILLS)
     =========================== */

  const handleAddBill = async (
    billInput: Omit<BillPayable, 'id' | 'status' | 'paidAt'>
  ): Promise<boolean> => {
    const newBill: BillPayable = {
      id: sanitizeId(`bill-${Date.now()}`, 'bill'),
      title: billInput.title,
      category: billInput.category,
      amount: billInput.amount,
      dueDate: billInput.dueDate,
      status: 'pending',
      recurring: billInput.recurring,
      paidAt: '',
    };

    if (currentUser && profileReadyUidRef.current === currentUser.uid) {
      try {
        await createCloudBill(currentUser.uid, newBill);
        showFeedback(`Conta "${newBill.title}" adicionada.`);
        return true;
      } catch (err) {
        setFatalSyncError(err instanceof Error ? err : new Error(String(err)));
        return false;
      }
    }

    setBills((prev) => [...prev, newBill]);
    showFeedback(`Conta "${newBill.title}" adicionada.`);
    return true;
  };

  const handleToggleBillPaid = async (billId: string) => {
    const target = bills.find((b) => b.id === billId);
    if (!target) return;

    const markingPaid = target.status !== 'paid';
    const todayIso = new Date().toISOString().slice(0, 10);
    const updatedBill: BillPayable = {
      ...target,
      status: markingPaid ? 'paid' : 'pending',
      paidAt: markingPaid ? new Date().toISOString() : '',
    };

    const autoHistoryEntry: HistoryEntry | null = markingPaid
      ? {
          id: sanitizeId(`hist-${Date.now()}`, 'hist'),
          title: `Pagamento: ${target.title}`,
          category: target.category,
          type: 'bill',
          amount: target.amount,
          date: todayIso,
          notes: target.recurring ? 'Conta fixa mensal' : 'Conta quitada',
        }
      : null;

    if (currentUser && profileReadyUidRef.current === currentUser.uid) {
      try {
        await updateCloudBill(currentUser.uid, updatedBill);
        if (autoHistoryEntry) {
          await createCloudHistoryEntry(currentUser.uid, autoHistoryEntry);
        }
        showFeedback(
          markingPaid
            ? `Conta "${target.title}" marcada como paga e registrada no histórico.`
            : `Conta "${target.title}" reaberta como pendente.`
        );
      } catch (err) {
        setFatalSyncError(err instanceof Error ? err : new Error(String(err)));
      }
      return;
    }

    setBills((prev) => prev.map((b) => (b.id === billId ? updatedBill : b)));
    if (autoHistoryEntry) {
      setHistory((prev) => [autoHistoryEntry, ...prev]);
    }
    showFeedback(
      markingPaid
        ? `Conta "${target.title}" marcada como paga e registrada no histórico.`
        : `Conta "${target.title}" reaberta como pendente.`
    );
  };

  const handleUpdateBill = async (updatedBill: BillPayable) => {
    if (currentUser && profileReadyUidRef.current === currentUser.uid) {
      try {
        await updateCloudBill(currentUser.uid, updatedBill);
        showFeedback(`Conta "${updatedBill.title}" atualizada.`);
      } catch (err) {
        setFatalSyncError(err instanceof Error ? err : new Error(String(err)));
      }
      return;
    }

    setBills((prev) =>
      prev.map((b) => (b.id === updatedBill.id ? updatedBill : b))
    );
    showFeedback(`Conta "${updatedBill.title}" atualizada.`);
  };

  const handleDeleteBill = async (billId: string) => {
    if (currentUser && profileReadyUidRef.current === currentUser.uid) {
      try {
        await deleteCloudBill(currentUser.uid, billId);
        showFeedback('Conta removida.');
      } catch (err) {
        setFatalSyncError(err instanceof Error ? err : new Error(String(err)));
      }
      return;
    }

    setBills((prev) => prev.filter((b) => b.id !== billId));
    showFeedback('Conta removida.');
  };

  /* ===========================
     METAS FINANCEIRAS (GOALS)
     =========================== */

  const handleAddGoal = async (
    goalInput: Omit<FinancialGoal, 'id'>
  ): Promise<boolean> => {
    const newGoal: FinancialGoal = {
      id: sanitizeId(`goal-${Date.now()}`, 'goal'),
      ...goalInput,
    };

    if (currentUser && profileReadyUidRef.current === currentUser.uid) {
      try {
        await createCloudGoal(currentUser.uid, newGoal);
        showFeedback(`Meta "${newGoal.title}" criada.`);
        return true;
      } catch (err) {
        setFatalSyncError(err instanceof Error ? err : new Error(String(err)));
        return false;
      }
    }

    setGoals((prev) => [newGoal, ...prev]);
    showFeedback(`Meta "${newGoal.title}" criada.`);
    return true;
  };

  const handleContributeGoal = async (
    goalId: string,
    amount: number
  ): Promise<boolean> => {
    const target = goals.find((g) => g.id === goalId);
    if (!target || amount <= 0) return false;

    const updatedGoal: FinancialGoal = {
      ...target,
      currentAmount: Number((target.currentAmount + amount).toFixed(2)),
    };

    const autoHistoryEntry: HistoryEntry = {
      id: sanitizeId(`hist-${Date.now()}`, 'hist'),
      title: `Aporte: ${target.title}`,
      category: target.category,
      type: 'goal',
      amount,
      date: new Date().toISOString().slice(0, 10),
      notes: 'Aporte registrado em Metas Financeiras',
    };

    if (currentUser && profileReadyUidRef.current === currentUser.uid) {
      try {
        await updateCloudGoal(currentUser.uid, updatedGoal);
        await createCloudHistoryEntry(currentUser.uid, autoHistoryEntry);
        showFeedback(
          `Aporte registrado na meta "${target.title}" e lançado no histórico.`
        );
        return true;
      } catch (err) {
        setFatalSyncError(err instanceof Error ? err : new Error(String(err)));
        return false;
      }
    }

    setGoals((prev) => prev.map((g) => (g.id === goalId ? updatedGoal : g)));
    setHistory((prev) => [autoHistoryEntry, ...prev]);
    showFeedback(
      `Aporte registrado na meta "${target.title}" e lançado no histórico.`
    );
    return true;
  };

  const handleUpdateGoal = async (updatedGoal: FinancialGoal) => {
    if (currentUser && profileReadyUidRef.current === currentUser.uid) {
      try {
        await updateCloudGoal(currentUser.uid, updatedGoal);
        showFeedback(`Meta "${updatedGoal.title}" atualizada.`);
      } catch (err) {
        setFatalSyncError(err instanceof Error ? err : new Error(String(err)));
      }
      return;
    }

    setGoals((prev) =>
      prev.map((g) => (g.id === updatedGoal.id ? updatedGoal : g))
    );
    showFeedback(`Meta "${updatedGoal.title}" atualizada.`);
  };

  const handleDeleteGoal = async (goalId: string) => {
    if (currentUser && profileReadyUidRef.current === currentUser.uid) {
      try {
        await deleteCloudGoal(currentUser.uid, goalId);
        showFeedback('Meta removida.');
      } catch (err) {
        setFatalSyncError(err instanceof Error ? err : new Error(String(err)));
      }
      return;
    }

    setGoals((prev) => prev.filter((g) => g.id !== goalId));
    showFeedback('Meta removida.');
  };

  /* ===========================
     HISTÓRICO E FECHAMENTOS
     =========================== */

  const handleAddHistoryEntry = async (
    entryInput: Omit<HistoryEntry, 'id'>
  ): Promise<boolean> => {
    const newEntry: HistoryEntry = {
      id: sanitizeId(`hist-${Date.now()}`, 'hist'),
      ...entryInput,
    };

    if (currentUser && profileReadyUidRef.current === currentUser.uid) {
      try {
        await createCloudHistoryEntry(currentUser.uid, newEntry);
        showFeedback('Lançamento registrado no histórico.');
        return true;
      } catch (err) {
        setFatalSyncError(err instanceof Error ? err : new Error(String(err)));
        return false;
      }
    }

    setHistory((prev) => [newEntry, ...prev]);
    showFeedback('Lançamento registrado no histórico.');
    return true;
  };

  const handleDeleteHistoryEntry = async (entryId: string) => {
    if (currentUser && profileReadyUidRef.current === currentUser.uid) {
      try {
        await deleteCloudHistoryEntry(currentUser.uid, entryId);
        showFeedback('Registro excluído do histórico.');
      } catch (err) {
        setFatalSyncError(err instanceof Error ? err : new Error(String(err)));
      }
      return;
    }

    setHistory((prev) => prev.filter((h) => h.id !== entryId));
    showFeedback('Registro excluído do histórico.');
  };

  const handleSaveSnapshot = async (label: string): Promise<boolean> => {
    const now = new Date();
    const newSnapshot: MonthlySnapshot = {
      id: sanitizeId(`snap-${Date.now()}`, 'snap'),
      label,
      monthKey: now.toISOString().slice(0, 7),
      familyName: budget.familyName.trim() || 'Família sem nome',
      totalIncome: Number(incomeSummary.total.toFixed(2)),
      totalMonthlyExpense: Number(monthlySummary.total.toFixed(2)),
      totalAnnualExpense: Number(annualSummary.total.toFixed(2)),
      monthlyBalance: Number(monthlyBalance.toFixed(2)),
      savedAt: now.toISOString(),
    };

    if (currentUser && profileReadyUidRef.current === currentUser.uid) {
      try {
        await createCloudSnapshot(currentUser.uid, newSnapshot);
        showFeedback(`Fechamento "${label}" salvo no histórico mensal.`);
        return true;
      } catch (err) {
        setFatalSyncError(err instanceof Error ? err : new Error(String(err)));
        return false;
      }
    }

    setSnapshots((prev) => [newSnapshot, ...prev]);
    showFeedback(`Fechamento "${label}" salvo no histórico mensal.`);
    return true;
  };

  const handleDeleteSnapshot = async (snapshotId: string) => {
    if (currentUser && profileReadyUidRef.current === currentUser.uid) {
      try {
        await deleteCloudSnapshot(currentUser.uid, snapshotId);
        showFeedback('Fechamento mensal removido.');
      } catch (err) {
        setFatalSyncError(err instanceof Error ? err : new Error(String(err)));
      }
      return;
    }

    setSnapshots((prev) => prev.filter((s) => s.id !== snapshotId));
    showFeedback('Fechamento mensal removido.');
  };

  const bottomNavItems: BottomNavItem[] = [
    {
      id: 'dashboard',
      label: ui.tabs.dashboard.shortLabel,
      description: ui.tabs.dashboard.label,
    },
    {
      id: 'spreadsheet',
      label: ui.tabs.spreadsheet.shortLabel,
      description: ui.tabs.spreadsheet.label,
    },
    {
      id: 'bills',
      label: ui.tabs.bills.shortLabel,
      description: ui.tabs.bills.label,
      count: pendingBillsCount,
    },
    {
      id: 'goals',
      label: ui.tabs.goals.shortLabel,
      description: ui.tabs.goals.label,
      count: goals.length,
    },
    {
      id: 'history',
      label: ui.tabs.history.shortLabel,
      description: ui.tabs.history.label,
    },
  ];

  const currentTabInfo = ui.tabs[activeTab];

  return (
    <div className="min-h-screen flex flex-col text-slate-900 dark:text-slate-100">
      <a
        href="#conteudo-principal"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 btn-3d-dark px-4 py-2 text-xs font-bold text-white rounded-xl"
      >
        Pular para o conteúdo principal
      </a>

      {/* Top Bar Contract: estritamente 3 zonas limpas */}
      <header className="app-header-glass sticky top-0 z-30 bg-white/75 dark:bg-slate-950/78 backdrop-blur-xl border-b border-white/85 dark:border-slate-800/80 shadow-[0_6px_24px_-8px_rgba(67,56,202,0.16)] dark:shadow-[0_6px_24px_-8px_rgba(2,6,23,0.75)]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <HowToUseMenu
              darkMode={darkMode}
              onToggleDarkMode={() => setDarkMode((prev) => !prev)}
              accessibility={accessibility}
              onUpdateAccessibility={handleUpdateAccessibility}
              preferences={preferences}
              onUpdatePreferences={setPreferences}
              onResetAccessibility={handleResetAllSettings}
              currentFamilyName={budget.familyName}
              currentBalance={monthlyBalance}
              savedAccounts={savedAccounts}
              activeAccountId={activeAccountId}
              onSaveCurrentAccount={handleSaveCurrentAccount}
              onCreateAccount={handleCreateAccount}
              onSwitchAccount={handleSwitchAccount}
              onDeleteAccount={handleDeleteAccount}
              currentUser={currentUser}
              authLoading={authLoading}
              authActionPending={authActionPending}
              authError={authError}
              onClearAuthError={() => setAuthError(null)}
              onSignInWithGoogle={handleSignInWithGoogle}
              onSignInWithFacebook={handleSignInWithFacebook}
              onSignOut={handleSignOut}
              onNavigateTab={(tab) => setActiveTab(tab)}
              refreshRateHz={refreshRateHz}
              isLowPower={isLowPower}
            />
            <button
              type="button"
              onClick={() => setActiveTab('dashboard')}
              className="inline-flex items-center gap-2.5 text-left min-w-0"
              aria-label={`${ui.tabs.dashboard.shortLabel} — ${ui.appName}`}
            >
              <BrandHouseIcon
                className="w-8 h-8 sm:w-9 sm:h-9 shrink-0"
                rosarioTheme={preferences.rosarioTheme}
              />
              <span className="icon-desc-badge text-[10px] font-bold text-indigo-700 dark:text-violet-300 bg-indigo-50 dark:bg-indigo-950/70 px-1.5 py-0.5 rounded-md border border-indigo-200 dark:border-violet-800 shrink-0">
                Casa
              </span>
              <span className="text-sm sm:text-lg font-extrabold tracking-tight text-slate-950 dark:text-white whitespace-nowrap truncate">
                {ui.appName}
              </span>
            </button>
          </div>

          <div className="hidden lg:flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 min-w-0">
            <span className="font-bold text-indigo-700 dark:text-violet-300 truncate">
              {currentTabInfo.label}
            </span>
            <span aria-hidden="true">·</span>
            <span className="truncate max-w-[220px]">
              {budget.familyName.trim() || 'Minha Família'}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                setPreferences((prev) => ({
                  ...prev,
                  hideFinancialValues: !prev.hideFinancialValues,
                }))
              }
              aria-pressed={preferences.hideFinancialValues}
              aria-label={
                preferences.hideFinancialValues ? ui.showValues : ui.hideValues
              }
              title={
                preferences.hideFinancialValues ? ui.showValues : ui.hideValues
              }
              className="btn-3d-light h-10 px-3 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 rounded-full whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-indigo-600"
            >
              {preferences.hideFinancialValues ? (
                <EyeOff
                  className="w-4 h-4 text-indigo-600 dark:text-violet-300 shrink-0"
                  aria-hidden="true"
                />
              ) : (
                <Eye
                  className="w-4 h-4 text-indigo-600 dark:text-violet-300 shrink-0"
                  aria-hidden="true"
                />
              )}
              <span className="hidden md:inline">
                {preferences.hideFinancialValues ? ui.showValues : ui.hideValues}
              </span>
            </button>

            <button
              type="button"
              onClick={handleOpenExportModal}
              aria-label={ui.exportCsv}
              className="btn-3d-dark h-10 px-3.5 sm:px-4 inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-white rounded-full whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-indigo-600"
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="icon-desc-badge text-[10px] font-bold text-indigo-100">
                (Exportar)
              </span>
              <span className="hidden sm:inline">{ui.exportCsv}</span>
              <span className="sm:hidden">Exportar</span>
            </button>
          </div>
        </div>
      </header>

      <main
        id="conteudo-principal"
        className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 space-y-5 sm:space-y-6"
      >
        {accessibility.screenReaderMode && (
          <ScreenReaderToolbar
            familyName={budget.familyName}
            totalIncome={incomeSummary.total}
            totalMonthlyExpense={monthlySummary.total}
            totalAnnualExpense={annualSummary.total}
            annualMonthlyAverage={annualMonthlyAverage}
            monthlyBalance={monthlyBalance}
            incomes={incomeSummary.computed}
            monthlyExpenses={monthlySummary.computed}
            annualExpenses={annualSummary.computed}
            hideFinancialValues={preferences.hideFinancialValues}
            simplifiedLanguage={preferences.simplifiedLanguage}
            liveAnnouncement={liveAnnouncement}
          />
        )}

        {/* Cabeçalho da Aba Ativa */}
        {!preferences.focusMode && (
          <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 px-1">
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-950 dark:text-white">
              {currentTabInfo.label}
            </h1>
            <p className="simplified-hide text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              {currentTabInfo.hint}
            </p>
          </div>
        )}

        {feedbackMessage && (
          <div
            role="status"
            aria-live="polite"
            className="surface-3d animate-toast-in px-4 py-3 text-sm font-medium text-slate-800 dark:text-slate-100 rounded-2xl flex items-center justify-between gap-4 border-indigo-200/90 dark:border-violet-500/40"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <CheckCircle2
                className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0"
                aria-hidden="true"
              />
              <span className="truncate">{feedbackMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedbackMessage(null)}
              className="text-xs font-semibold text-indigo-700 dark:text-violet-300 hover:text-indigo-900 dark:hover:text-violet-200 whitespace-nowrap shrink-0"
            >
              Fechar
            </button>
          </div>
        )}

        {preferences.focusMode ? (
          <FocusModeView
            familyName={budget.familyName}
            totalIncome={incomeSummary.total}
            totalExpense={monthlySummary.total}
            currentBalance={monthlyBalance}
            history={history}
            bills={bills}
            hideFinancialValues={preferences.hideFinancialValues}
            hideHomeBalance={preferences.hideHomeBalance}
            reduceMotion={effectiveReduceMotion}
            voiceReadout={preferences.voiceReadout}
            hapticFeedback={preferences.hapticFeedback}
            onToggleHideHomeBalance={() =>
              setPreferences((prev) => ({
                ...prev,
                hideHomeBalance: !prev.hideHomeBalance,
              }))
            }
            onToggleGlobalPrivacy={() =>
              setPreferences((prev) => ({
                ...prev,
                hideFinancialValues: !prev.hideFinancialValues,
              }))
            }
            onExitFocusMode={() => {
              setPreferences((prev) => ({ ...prev, focusMode: false }));
              showFeedback('Modo de Foco desativado.');
            }}
            onQuickAddTransaction={handleFocusQuickTransaction}
          />
        ) : (
        <div
          key={activeTab}
          className={effectiveReduceMotion ? '' : 'animate-tab-enter'}
        >
        {/* Aba: Dashboard Moderno */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            <ModernDashboard
              familyName={budget.familyName}
              totalIncome={incomeSummary.total}
              totalMonthlyExpense={monthlySummary.total}
              totalAnnualExpense={annualSummary.total}
              annualMonthlyAverage={annualMonthlyAverage}
              monthlyBalance={monthlyBalance}
              incomes={incomeSummary.computed}
              monthlyExpenses={monthlySummary.computed}
              bills={bills}
              goals={goals}
              history={history}
              snapshots={snapshots}
              colorBlindMode={accessibility.colorBlindMode}
              rosarioTheme={preferences.rosarioTheme}
              reduceMotion={effectiveReduceMotion}
              hideFinancialValues={preferences.hideFinancialValues}
              hideHomeBalance={preferences.hideHomeBalance}
              onToggleHideHomeBalance={() =>
                setPreferences((prev) => ({
                  ...prev,
                  hideHomeBalance: !prev.hideHomeBalance,
                }))
              }
              onToggleGlobalPrivacy={() =>
                setPreferences((prev) => ({
                  ...prev,
                  hideFinancialValues: !prev.hideFinancialValues,
                }))
              }
              voiceReadout={preferences.voiceReadout}
              iconDescriptions={preferences.iconDescriptions}
              simplifiedLanguage={preferences.simplifiedLanguage}
              hapticFeedback={preferences.hapticFeedback}
              onToggleFocusMode={() => {
                setPreferences((prev) => ({ ...prev, focusMode: true }));
                showFeedback('Modo de Foco ativado.');
              }}
              onNavigateTab={navigateToTab}
              onUpdateBudgetRow={updateBlockRow}
              onQuickAddBudgetRow={(block, name, rawAmount) =>
                addBlockRow(block, name, rawAmount)
              }
              onQuickAddBill={handleAddBill}
              onToggleBillPaid={handleToggleBillPaid}
              onContributeGoal={handleContributeGoal}
              onSaveSnapshot={handleSaveSnapshot}
            />

            <AiSavingsTips
              familyName={budget.familyName}
              incomes={incomeSummary.computed}
              totalIncome={incomeSummary.total}
              monthlyExpenses={monthlySummary.computed}
              totalMonthlyExpense={monthlySummary.total}
              annualExpenses={annualSummary.computed}
              totalAnnualExpense={annualSummary.total}
              monthlyBalance={monthlyBalance}
              hideFinancialValues={preferences.hideFinancialValues}
              iconDescriptions={preferences.iconDescriptions}
              simplifiedLanguage={preferences.simplifiedLanguage}
              rosarioTheme={preferences.rosarioTheme}
              onOpenChat={openChatWithQuestion}
            />
          </div>
        )}

        {/* Aba: Gastos e Renda (Planilha Simples + Gráficos) */}
        {activeTab === 'spreadsheet' && (
          <div className="space-y-8">
            <section
              id="controles-simulacao"
              aria-label="Dados da Família"
              className="surface-3d rounded-3xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 scroll-mt-24"
            >
              <div className="flex-1 min-w-0">
                <label
                  htmlFor="family-name-input"
                  className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5"
                >
                  Nome da família ou orçamento
                </label>
                <input
                  id="family-name-input"
                  type="text"
                  value={budget.familyName}
                  onChange={(e) =>
                    setBudget((prev) => ({
                      ...prev,
                      familyName: e.target.value,
                    }))
                  }
                  placeholder="Ex.: Minha Casa ou Família Silva"
                  className="input-3d-well w-full max-w-md h-10 px-3 text-base font-semibold text-slate-900 dark:text-slate-100 rounded-xl focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={handleLoadExample}
                  className="btn-3d-light h-10 px-4 inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 rounded-xl whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-slate-900 dark:focus-visible:outline-sky-400"
                >
                  <FileSpreadsheet
                    className="w-4 h-4 text-slate-600 dark:text-sky-400 shrink-0"
                    aria-hidden="true"
                  />
                  <span>Ver exemplo pronto</span>
                </button>

                <button
                  type="button"
                  onClick={handleClearAll}
                  className="btn-3d-danger h-10 px-4 inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-red-700 dark:text-rose-200 rounded-xl whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-red-600"
                >
                  <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Começar do zero</span>
                </button>
              </div>
            </section>

            <SummaryCards
              totalIncome={incomeSummary.total}
              incomeCount={budget.incomes.length}
              totalMonthlyExpense={monthlySummary.total}
              monthlyExpenseCount={budget.monthlyExpenses.length}
              totalAnnualExpense={annualSummary.total}
              annualExpenseCount={budget.annualExpenses.length}
              annualMonthlyAverage={annualMonthlyAverage}
              monthlyBalance={monthlyBalance}
              colorBlindMode={accessibility.colorBlindMode}
              reduceMotion={effectiveReduceMotion}
              hideFinancialValues={preferences.hideFinancialValues}
              hideHomeBalance={preferences.hideHomeBalance}
              voiceReadout={preferences.voiceReadout}
              iconDescriptions={preferences.iconDescriptions}
              simplifiedLanguage={preferences.simplifiedLanguage}
              onJumpToSection={(sectionId) =>
                document
                  .getElementById(sectionId)
                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
              }
            />

            {/* Passo a Passo: Renda e Gastos */}
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                  {preferences.simplifiedLanguage
                    ? 'Preencha seus ganhos e gastos'
                    : 'Registro de Receitas e Despesas'}
                </h2>
                <p className="simplified-hide text-sm text-slate-600 dark:text-slate-300 mt-0.5">
                  Digite o valor ou use os botões de +50 / -50 e atalhos rápidos. Tudo atualiza sozinho na mesma hora.
                </p>
              </div>

              <FinancialBlock
                id="bloco-renda"
                blockCode="Passo 1"
                title={
                  preferences.simplifiedLanguage
                    ? 'Renda da Família'
                    : 'Receitas da Família'
                }
                subtitle={
                  preferences.simplifiedLanguage
                    ? 'Quanto dinheiro entra por mês'
                    : 'Entradas e fontes de receita mensal'
                }
                countPrompt={
                  preferences.simplifiedLanguage
                    ? 'Quantas pessoas ou fontes trazem dinheiro?'
                    : 'Quantas fontes de receita compõem o orçamento?'
                }
                nameColumnLabel={
                  preferences.simplifiedLanguage
                    ? 'De onde vem (ex.: Salário)'
                    : 'Fonte de receita (ex.: Salário)'
                }
                namePlaceholder="Ex.: Salário"
                valueColumnLabel={
                  preferences.simplifiedLanguage
                    ? 'Valor por mês'
                    : 'Receita mensal'
                }
                addButtonLabel={
                  preferences.simplifiedLanguage
                    ? 'Adicionar renda'
                    : 'Adicionar receita'
                }
                quickSuggestions={['Salário', 'Renda Extra', 'Vale Alimentação', 'Aluguel Recebido']}
                rows={incomeSummary.computed}
                total={incomeSummary.total}
                hideFinancialValues={preferences.hideFinancialValues}
                reduceMotion={effectiveReduceMotion}
                hapticFeedback={preferences.hapticFeedback}
                onSetCount={(count) => updateBlockCount('income', count)}
                onAddRow={(presetName) => addBlockRow('income', presetName)}
                onRemoveRow={(id) => removeBlockRow('income', id)}
                onUpdateRow={(id, field, val) =>
                  updateBlockRow('income', id, field, val)
                }
              />

              <FinancialBlock
                id="bloco-despesas-mensais"
                blockCode="Passo 2"
                title={
                  preferences.simplifiedLanguage
                    ? 'Gastos do Mês'
                    : 'Despesas Mensais'
                }
                subtitle={
                  preferences.simplifiedLanguage
                    ? 'Contas que aparecem todo mês (aluguel, mercado, luz...)'
                    : 'Despesas fixas e variáveis recorrentes'
                }
                countPrompt={
                  preferences.simplifiedLanguage
                    ? 'Quantos gastos do mês você quer listar?'
                    : 'Quantas despesas mensais deseja lançar?'
                }
                nameColumnLabel={
                  preferences.simplifiedLanguage
                    ? 'Nome do gasto'
                    : 'Descrição da despesa'
                }
                namePlaceholder="Ex.: Mercado, Luz"
                valueColumnLabel={
                  preferences.simplifiedLanguage
                    ? 'Valor por mês'
                    : 'Despesa mensal'
                }
                addButtonLabel={
                  preferences.simplifiedLanguage
                    ? 'Adicionar gasto'
                    : 'Adicionar despesa'
                }
                quickSuggestions={['Mercado', 'Aluguel', 'Luz', 'Internet', 'Transporte']}
                rows={monthlySummary.computed}
                total={monthlySummary.total}
                hideFinancialValues={preferences.hideFinancialValues}
                reduceMotion={effectiveReduceMotion}
                hapticFeedback={preferences.hapticFeedback}
                onSetCount={(count) =>
                  updateBlockCount('monthlyExpense', count)
                }
                onAddRow={(presetName) =>
                  addBlockRow('monthlyExpense', presetName)
                }
                onRemoveRow={(id) => removeBlockRow('monthlyExpense', id)}
                onUpdateRow={(id, field, val) =>
                  updateBlockRow('monthlyExpense', id, field, val)
                }
              />

              <FinancialBlock
                id="bloco-despesas-anuais"
                blockCode="Passo 3"
                title={
                  preferences.simplifiedLanguage
                    ? 'Gastos do Ano'
                    : 'Despesas Anuais'
                }
                subtitle={
                  preferences.simplifiedLanguage
                    ? 'Contas de 1 vez por ano (IPTU, IPVA, matrícula...)'
                    : 'Obrigações anuais provisionadas mensalmente (÷ 12)'
                }
                countPrompt={
                  preferences.simplifiedLanguage
                    ? 'Quantos gastos anuais você quer listar?'
                    : 'Quantas despesas anuais deseja lançar?'
                }
                nameColumnLabel={
                  preferences.simplifiedLanguage
                    ? 'Nome do gasto anual'
                    : 'Descrição da despesa anual'
                }
                namePlaceholder="Ex.: IPTU, IPVA"
                valueColumnLabel={
                  preferences.simplifiedLanguage
                    ? 'Valor no ano inteiro'
                    : 'Valor anual total'
                }
                addButtonLabel={
                  preferences.simplifiedLanguage
                    ? 'Adicionar gasto anual'
                    : 'Adicionar despesa anual'
                }
                quickSuggestions={['IPTU', 'IPVA', 'Seguro', 'Material Escolar']}
                rows={annualSummary.computed}
                total={annualSummary.total}
                annualMonthlyAverage={annualMonthlyAverage}
                hideFinancialValues={preferences.hideFinancialValues}
                reduceMotion={effectiveReduceMotion}
                hapticFeedback={preferences.hapticFeedback}
                onSetCount={(count) =>
                  updateBlockCount('annualExpense', count)
                }
                onAddRow={(presetName) =>
                  addBlockRow('annualExpense', presetName)
                }
                onRemoveRow={(id) => removeBlockRow('annualExpense', id)}
                onUpdateRow={(id, field, val) =>
                  updateBlockRow('annualExpense', id, field, val)
                }
              />
            </div>

            {/* Seção Dedicada: 3 Gráficos Simples */}
            <section
              id="graficos"
              aria-label="Gráficos"
              className="space-y-4 scroll-mt-24"
            >
              <div>
                <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                  {preferences.simplifiedLanguage
                    ? 'Gráficos para entender fácil'
                    : 'Distribuição Percentual do Orçamento'}
                </h2>
                <p className="simplified-hide text-sm text-slate-600 dark:text-slate-300 mt-0.5">
                  {preferences.simplifiedLanguage
                    ? 'Veja o tamanho de cada ganho e de cada gasto comparado ao total da família.'
                    : 'Participação relativa de cada receita e despesa sobre o orçamento familiar.'}
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
                <PieChartCard
                  title={
                    preferences.simplifiedLanguage
                      ? 'De onde vem o dinheiro'
                      : 'Composição das Receitas'
                  }
                  subtitle="Gráfico 1 · Passo 1"
                  items={incomeSummary.computed}
                  total={incomeSummary.total}
                  emptyMessage={
                    preferences.simplifiedLanguage
                      ? 'Coloque pelo menos uma renda acima para ver o gráfico.'
                      : 'Adicione pelo menos uma receita acima para exibir o gráfico.'
                  }
                  colorBlindMode={accessibility.colorBlindMode}
                  hideFinancialValues={preferences.hideFinancialValues}
                />

                <PieChartCard
                  title={
                    preferences.simplifiedLanguage
                      ? 'Para onde vai o dinheiro no mês'
                      : 'Composição das Despesas Mensais'
                  }
                  subtitle="Gráfico 2 · Passo 2"
                  items={monthlySummary.computed}
                  total={monthlySummary.total}
                  emptyMessage={
                    preferences.simplifiedLanguage
                      ? 'Coloque pelo menos um gasto do mês acima para ver o gráfico.'
                      : 'Adicione pelo menos uma despesa mensal acima para exibir o gráfico.'
                  }
                  colorBlindMode={accessibility.colorBlindMode}
                  hideFinancialValues={preferences.hideFinancialValues}
                />

                <PieChartCard
                  title={
                    preferences.simplifiedLanguage
                      ? 'Gastos do ano divididos'
                      : 'Composição das Despesas Anuais'
                  }
                  subtitle="Gráfico 3 · Passo 3"
                  items={annualSummary.computed}
                  total={annualSummary.total}
                  emptyMessage={
                    preferences.simplifiedLanguage
                      ? 'Coloque pelo menos um gasto anual acima para ver o gráfico.'
                      : 'Adicione pelo menos uma despesa anual acima para exibir o gráfico.'
                  }
                  colorBlindMode={accessibility.colorBlindMode}
                  hideFinancialValues={preferences.hideFinancialValues}
                />
              </div>
            </section>
          </div>
        )}

        {/* Aba: Contas a Pagar */}
        {activeTab === 'bills' && (
          <BillsPayableSection
            bills={bills}
            hideFinancialValues={preferences.hideFinancialValues}
            hideNotificationValues={preferences.hideNotificationValues}
            reduceMotion={effectiveReduceMotion}
            hapticFeedback={preferences.hapticFeedback}
            voiceReadout={preferences.voiceReadout}
            simplifiedLanguage={preferences.simplifiedLanguage}
            billRemindersEnabled={preferences.billRemindersEnabled}
            billReminderDaysBefore={preferences.billReminderDaysBefore}
            onToggleBillRemindersEnabled={() =>
              setPreferences((prev) => ({
                ...prev,
                billRemindersEnabled: !prev.billRemindersEnabled,
              }))
            }
            onChangeBillReminderDaysBefore={(days) =>
              setPreferences((prev) => ({
                ...prev,
                billReminderDaysBefore: days,
              }))
            }
            onAddBill={handleAddBill}
            onUpdateBill={handleUpdateBill}
            onToggleBillPaid={handleToggleBillPaid}
            onDeleteBill={handleDeleteBill}
          />
        )}

        {/* Aba: Metas Financeiras */}
        {activeTab === 'goals' && (
          <FinancialGoalsSection
            goals={goals}
            monthlyBalance={monthlyBalance}
            colorBlindMode={accessibility.colorBlindMode}
            hideFinancialValues={preferences.hideFinancialValues}
            reduceMotion={effectiveReduceMotion}
            hapticFeedback={preferences.hapticFeedback}
            onAddGoal={handleAddGoal}
            onUpdateGoal={handleUpdateGoal}
            onContributeGoal={handleContributeGoal}
            onDeleteGoal={handleDeleteGoal}
          />
        )}

        {/* Aba: Histórico Financeiro */}
        {activeTab === 'history' && (
          <FinancialHistorySection
            history={history}
            snapshots={snapshots}
            familyName={budget.familyName}
            totalIncome={incomeSummary.total}
            totalMonthlyExpense={monthlySummary.total}
            totalAnnualExpense={annualSummary.total}
            annualMonthlyAverage={annualMonthlyAverage}
            monthlyBalance={monthlyBalance}
            colorBlindMode={accessibility.colorBlindMode}
            hideFinancialValues={preferences.hideFinancialValues}
            reduceMotion={effectiveReduceMotion}
            simplifiedLanguage={preferences.simplifiedLanguage}
            hapticFeedback={preferences.hapticFeedback}
            onAddHistoryEntry={handleAddHistoryEntry}
            onDeleteHistoryEntry={handleDeleteHistoryEntry}
            onSaveSnapshot={handleSaveSnapshot}
            onDeleteSnapshot={handleDeleteSnapshot}
          />
        )}
        </div>
        )}
      </main>

      <footer
        className={`app-footer-glass border-t border-white/80 dark:border-slate-800/80 bg-white/65 dark:bg-slate-950/75 backdrop-blur-md mt-8 ${
          preferences.focusMode ? 'pb-8' : 'pb-24 sm:pb-28'
        }`}
      >
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-400">
          <span>{ui.footerTagline}</span>
          <button
            type="button"
            onClick={handleOpenExportModal}
            className="font-semibold text-indigo-700 dark:text-violet-300 hover:text-indigo-900 dark:hover:text-violet-200 underline underline-offset-4 whitespace-nowrap"
          >
            {ui.footerCsv}
          </button>
        </div>
      </footer>

      {!preferences.focusMode && (
        <FinanceChatWidget
          isOpen={chatOpen}
          onOpenChange={setChatOpen}
          pendingQuestion={chatPendingQuestion}
          onConsumePendingQuestion={() => setChatPendingQuestion(null)}
          budgetContext={{
            familyName: budget.familyName,
            totalIncome: incomeSummary.total,
            totalMonthlyExpense: monthlySummary.total,
            totalAnnualExpense: annualSummary.total,
            annualMonthlyAverage,
            monthlyBalance,
            balanceWithAnnualReserve: monthlyBalance - annualMonthlyAverage,
            incomeCount: budget.incomes.length,
            monthlyExpenseCount: budget.monthlyExpenses.length,
            annualExpenseCount: budget.annualExpenses.length,
            incomes: incomeSummary.computed,
            monthlyExpenses: monthlySummary.computed,
            annualExpenses: annualSummary.computed,
          }}
        />
      )}

      {preferences.audioCaptions && captionState?.text && (
        <div
          role="region"
          aria-label="Legendas de áudio"
          aria-live="polite"
          className="animate-menu-reveal fixed bottom-20 sm:bottom-24 left-1/2 -translate-x-1/2 z-40 w-[min(94vw,680px)] surface-3d rounded-2xl px-4 py-3 border border-indigo-200/90 dark:border-violet-700/80 shadow-xl flex items-start gap-3"
        >
          <span className="w-8 h-8 rounded-xl bg-indigo-600/15 dark:bg-violet-500/20 text-indigo-700 dark:text-violet-300 flex items-center justify-center shrink-0 mt-0.5">
            <Volume2 className="w-4 h-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-violet-300">
              {captionState.active ? 'Áudio em reprodução · Legenda' : 'Legenda de áudio'}
            </p>
            <p className="text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 leading-relaxed mt-0.5">
              {preferences.hideNotificationValues
                ? sanitizeNotificationValues(captionState.text)
                : captionState.text}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {captionState.active && (
              <button
                type="button"
                data-compact-btn="true"
                onClick={() => stopSpeech()}
                className="btn-3d-light h-8 px-2.5 rounded-lg text-[11px] font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap"
              >
                Parar áudio
              </button>
            )}
            <button
              type="button"
              data-compact-btn="true"
              aria-label="Fechar legenda"
              onClick={() => setCaptionState(null)}
              className="btn-3d-light w-8 h-8 rounded-lg inline-flex items-center justify-center text-slate-600 dark:text-slate-300"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      <ExportReportModal
        isOpen={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        familyName={budget.familyName}
        incomes={incomeSummary.computed}
        monthlyExpenses={monthlySummary.computed}
        annualExpenses={annualSummary.computed}
        bills={bills}
        history={history}
        snapshots={snapshots}
        hideFinancialValues={preferences.hideFinancialValues}
        hapticFeedback={preferences.hapticFeedback}
        onExportSuccess={(msg) => showFeedback(msg)}
      />

      {!preferences.focusMode && (
        <BottomNavBar
          items={bottomNavItems}
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          ariaLabel={ui.bottomNavLabel}
          iconDescriptions={preferences.iconDescriptions}
          reduceMotion={effectiveReduceMotion}
        />
      )}
    </div>
  );
}
