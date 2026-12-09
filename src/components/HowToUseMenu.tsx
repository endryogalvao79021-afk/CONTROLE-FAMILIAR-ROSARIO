import { useEffect, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Accessibility,
  AlertCircle,
  BellRing,
  BookOpen,
  Check,
  Cloud,
  Eye,
  Focus,
  Globe,
  Hand,
  LogIn,
  LogOut,
  Moon,
  MoreVertical,
  Plus,
  Save,
  Settings,
  Shield,
  Sparkles,
  Sun,
  Trash2,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import { useActionFeedback } from '../hooks/useActionFeedback';
import {
  AccessibilitySettings,
  BillReminderLeadDays,
  ColorBlindMode,
  LocaleRegion,
  SavedFamilyAccount,
  TextSizeOption,
  UserPreferences,
  WorkspaceTab,
} from '../types/finance';
import { BILL_REMINDER_LEAD_OPTIONS } from '../utils/billReminders';
import {
  formatMaskedMoney,
  LOCALE_REGION_OPTIONS,
} from '../utils/formatters';

interface GuideItem {
  step: string;
  title: string;
  description: string;
  tab: WorkspaceTab;
  actionLabel: string;
}

const GUIDE_ITEMS: GuideItem[] = [
  {
    step: '01.',
    title: 'Veja quanto sobra no Início',
    description:
      'Na tela inicial você vê na hora quanto entra, quanto sai, quanto sobra no mês e o resumo do seu orçamento.',
    tab: 'dashboard',
    actionLabel: 'Ir para Início',
  },
  {
    step: '02.',
    title: 'Coloque sua Renda e Gastos',
    description:
      'Na aba "Gastos e Renda", preencha quanto a família ganha, suas contas de todo mês e gastos do ano (IPTU, IPVA). Tudo soma sozinho.',
    tab: 'spreadsheet',
    actionLabel: 'Preencher agora',
  },
  {
    step: '03.',
    title: 'Acompanhe Contas e Metas',
    description:
      'Em "Contas", anote boletos para não perder o prazo. Em "Metas", crie sonhos ou reservas e vá marcando quanto já guardou.',
    tab: 'bills',
    actionLabel: 'Ver Contas',
  },
  {
    step: '04.',
    title: 'Confira o Histórico dos Meses',
    description:
      'No "Histórico", salve o resumo de cada mês para comparar e veja todas as contas pagas e valores guardados.',
    tab: 'history',
    actionLabel: 'Ver Histórico',
  },
  {
    step: '05.',
    title: 'Peça ajuda à IA ou use Acessibilidade',
    description:
      'Clique em "Tirar Dúvidas" no canto da tela para perguntar qualquer coisa, ou use as abas Login e Configurações aqui neste menu.',
    tab: 'dashboard',
    actionLabel: 'Voltar ao Início',
  },
];

type MainTab = 'guide' | 'login' | 'settings';
type SettingsSubTab = 'accessibility' | 'accounts';

interface HowToUseMenuProps {
  darkMode: boolean;
  onToggleDarkMode: () => void;
  accessibility: AccessibilitySettings;
  onUpdateAccessibility: (next: AccessibilitySettings) => void;
  preferences: UserPreferences;
  onUpdatePreferences: (next: UserPreferences) => void;
  onResetAccessibility: () => void;
  currentFamilyName: string;
  currentBalance: number;
  savedAccounts: SavedFamilyAccount[];
  activeAccountId: string | null;
  onSaveCurrentAccount: () => Promise<boolean | void> | boolean | void;
  onCreateAccount: (name: string) => Promise<boolean | void> | boolean | void;
  onSwitchAccount: (id: string) => void;
  onDeleteAccount: (id: string) => Promise<void> | void;
  currentUser: User | null;
  authLoading: boolean;
  authActionPending: 'google' | 'facebook' | 'signout' | null;
  authError: string | null;
  onClearAuthError: () => void;
  onSignInWithGoogle: () => Promise<void>;
  onSignInWithFacebook: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onNavigateTab?: (tab: WorkspaceTab) => void;
  refreshRateHz?: number;
  isLowPower?: boolean;
}

function GoogleIcon() {
  return (
    <svg
      className="w-4 h-4 shrink-0"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.3 0 6.08-1.09 8.11-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.23 1.18-3.25 0-6.01-2.19-7-5.14H1.01v3.14C3.03 21.18 7.21 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5 14.03a7.17 7.17 0 0 1 0-4.06V6.83H1.01a11.99 11.99 0 0 0 0 10.34l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.83c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.03 2.82 1.01 6.83l3.99 3.14c.99-2.95 3.75-5.14 7-5.14Z"
      />
    </svg>
  );
}

function FacebookIcon() {
  return (
    <svg
      className="w-4 h-4 shrink-0"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="12" fill="#1877F2" />
      <path
        fill="#FFFFFF"
        d="M15.12 13.5l.47-3.06h-2.94V8.45c0-.84.41-1.66 1.73-1.66h1.34V4.18s-1.22-.21-2.38-.21c-2.43 0-4.02 1.47-4.02 4.14v2.33H6.62v3.06h2.7V21h3.33v-7.5h2.47Z"
      />
    </svg>
  );
}

function getProviderLabel(user: User): string {
  const providerId = user.providerData[0]?.providerId;
  if (providerId === 'google.com') return 'Conectado com Gmail (Google)';
  if (providerId === 'facebook.com') return 'Conectado com Facebook';
  return 'Sessão conectada';
}

function getUserInitials(user: User): string {
  const source = user.displayName || user.email || 'U';
  const parts = source.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function SettingToggleRow({
  title,
  description,
  checked,
  onToggle,
}: {
  title: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <label className="py-2.5 flex items-center justify-between gap-3 cursor-pointer">
      <div className="min-w-0">
        <span className="block text-xs font-bold text-slate-900 dark:text-white">
          {title}
        </span>
        <span className="block text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
          {description}
        </span>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={onToggle}
        className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
          checked
            ? 'bg-indigo-600 dark:bg-violet-500'
            : 'bg-slate-300 dark:bg-slate-700'
        }`}
      >
        <span
          className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
    </label>
  );
}

export function HowToUseMenu({
  darkMode,
  onToggleDarkMode,
  accessibility,
  onUpdateAccessibility,
  preferences,
  onUpdatePreferences,
  onResetAccessibility,
  currentFamilyName,
  currentBalance,
  savedAccounts,
  activeAccountId,
  onSaveCurrentAccount,
  onCreateAccount,
  onSwitchAccount,
  onDeleteAccount,
  currentUser,
  authLoading,
  authActionPending,
  authError,
  onClearAuthError,
  onSignInWithGoogle,
  onSignInWithFacebook,
  onSignOut,
  onNavigateTab,
  refreshRateHz = 60,
  isLowPower = false,
}: HowToUseMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [mainTab, setMainTab] = useState<MainTab>('guide');
  const [settingsTab, setSettingsTab] = useState<SettingsSubTab>('accessibility');
  const [newAccountName, setNewAccountName] = useState('');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [avatarLoadError, setAvatarLoadError] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const { triggerSuccess, getFeedbackClass } = useActionFeedback(
    preferences.hapticFeedback
  );

  useEffect(() => {
    setAvatarLoadError(false);
  }, [currentUser?.photoURL]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };

    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const showAccountNotice = (msg: string) => {
    setSavedNotice(msg);
    window.setTimeout(() => {
      setSavedNotice((prev) => (prev === msg ? null : prev));
    }, 2600);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newAccountName.trim();
    if (!trimmed) return;
    const ok = await onCreateAccount(trimmed);
    if (ok !== false) {
      triggerSuccess('create-account');
      setNewAccountName('');
      showAccountNotice(`Conta "${trimmed}" criada e selecionada.`);
    }
  };

  const handleSaveCurrent = async () => {
    const ok = await onSaveCurrentAccount();
    if (ok !== false) {
      triggerSuccess('save-account');
      showAccountNotice('Alterações salvas nesta conta.');
    }
  };

  const handleSelectMainTab = (tab: MainTab) => {
    setMainTab(tab);
    if (tab === 'login') {
      onClearAuthError();
    }
  };

  const textSizeOptions: { value: TextSizeOption; label: string; pct: string }[] = [
    { value: 'small', label: 'Pequeno', pct: '88%' },
    { value: 'default', label: 'Normal', pct: '100%' },
    { value: 'large', label: 'Grande', pct: '112%' },
    { value: 'xlarge', label: 'Extra', pct: '125%' },
  ];

  const colorBlindOptions: {
    value: ColorBlindMode;
    label: string;
    hint: string;
  }[] = [
    { value: 'none', label: 'Padrão', hint: 'Cores originais' },
    { value: 'protanopia', label: 'Protanopia', hint: 'Vermelho / verde' },
    { value: 'deuteranopia', label: 'Deuteranopia', hint: 'Verde / vermelho' },
    { value: 'tritanopia', label: 'Tritanopia', hint: 'Azul / amarelo' },
    { value: 'achromatopsia', label: 'Acromatopsia', hint: 'Monocromático' },
  ];

  const headerTitle =
    mainTab === 'guide'
      ? 'Como usar o app'
      : mainTab === 'login'
        ? 'Login'
        : 'Configurações';

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        aria-controls="menu-tres-pontinhos-panel"
        aria-label="Abrir menu: como usar o app, login e configurações"
        title="Menu, login e configurações"
        className="btn-navy-glass h-10 w-10 rounded-full inline-flex items-center justify-center focus-visible:outline-2 focus-visible:outline-blue-600"
      >
        <MoreVertical className="w-4 h-4" aria-hidden="true" />
      </button>

      {isOpen && (
        <div
          id="menu-tres-pontinhos-panel"
          role="dialog"
          aria-label="Menu do aplicativo"
          className="surface-3d animate-menu-reveal absolute left-0 top-full mt-3 w-[min(460px,calc(100vw-2rem))] max-h-[min(76vh,calc(100vh-9.5rem))] overflow-y-auto rounded-2xl p-5 z-50"
        >
          {/* Cabeçalho e Abas Principais */}
          <div className="space-y-3 pb-3 border-b border-slate-200/80 dark:border-slate-700/80">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">
                {headerTitle}
              </h2>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Fechar menu"
                title="Fechar"
                className="h-8 w-8 inline-flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Navegação de Abas Principais */}
            <div
              role="tablist"
              aria-label="Seções do menu"
              className="grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-slate-900/90 rounded-xl border border-slate-200/80 dark:border-slate-700/80"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mainTab === 'guide'}
                onClick={() => handleSelectMainTab('guide')}
                className={`h-9 px-2 rounded-lg inline-flex items-center justify-center gap-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
                  mainTab === 'guide'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-[0_2px_0_#cbd5e1] dark:shadow-[0_2px_0_#020617]'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Como usar</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={mainTab === 'login'}
                onClick={() => handleSelectMainTab('login')}
                className={`h-9 px-2 rounded-lg inline-flex items-center justify-center gap-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
                  mainTab === 'login'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-[0_2px_0_#cbd5e1] dark:shadow-[0_2px_0_#020617]'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <LogIn className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{currentUser ? 'Conta' : 'Login'}</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={mainTab === 'settings'}
                onClick={() => handleSelectMainTab('settings')}
                className={`h-9 px-2 rounded-lg inline-flex items-center justify-center gap-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
                  mainTab === 'settings'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-[0_2px_0_#cbd5e1] dark:shadow-[0_2px_0_#020617]'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Settings className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Configurações</span>
              </button>
            </div>
          </div>

          {/* Conteúdo: Como usar o app */}
          {mainTab === 'guide' && (
            <ol className="divide-y divide-slate-200/70 dark:divide-slate-700/70 pt-1">
              {GUIDE_ITEMS.map((item) => (
                <li key={item.step} className="py-3 last:pb-1 space-y-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="flex items-baseline gap-1.5 min-w-0">
                      <span className="font-tabular text-xs font-bold text-slate-500 dark:text-slate-400 shrink-0">
                        {item.step}
                      </span>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        {item.title}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onNavigateTab?.(item.tab);
                        setIsOpen(false);
                      }}
                      className="text-xs font-semibold text-slate-700 dark:text-sky-400 hover:text-slate-950 dark:hover:text-sky-300 underline underline-offset-4 whitespace-nowrap shrink-0"
                    >
                      {item.actionLabel}
                    </button>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {item.description}
                  </p>
                </li>
              ))}
            </ol>
          )}

          {/* Conteúdo: Login (Gmail / Google e Facebook) */}
          {mainTab === 'login' && (
            <div className="pt-4 space-y-4">
              {authLoading ? (
                <p className="text-xs text-slate-600 dark:text-slate-300 py-2">
                  Verificando sessão de login...
                </p>
              ) : currentUser ? (
                <div className="space-y-4">
                  {/* Perfil conectado */}
                  <div className="flex items-center gap-3 pb-3 border-b border-slate-200/80 dark:border-slate-700/80">
                    {currentUser.photoURL && !avatarLoadError ? (
                      <img
                        src={currentUser.photoURL}
                        alt={currentUser.displayName ?? 'Foto do perfil'}
                        referrerPolicy="no-referrer"
                        onError={() => setAvatarLoadError(true)}
                        className="w-11 h-11 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-xl bg-slate-900 dark:bg-sky-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                        {getUserInitials(currentUser)}
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {currentUser.displayName || 'Usuário conectado'}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                        {currentUser.email || 'E-mail não compartilhado pelo provedor'}
                      </p>
                      <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 mt-0.5">
                        {getProviderLabel(currentUser)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    <Cloud
                      className="w-4 h-4 text-slate-700 dark:text-sky-400 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>
                      Suas contas familiares salvas e preferências de acessibilidade estão sincronizadas automaticamente com a nuvem.
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setMainTab('settings');
                        setSettingsTab('accounts');
                      }}
                      className="btn-3d-light h-10 px-3 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100 rounded-xl whitespace-nowrap"
                    >
                      <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Minhas contas</span>
                    </button>

                    <button
                      type="button"
                      disabled={authActionPending !== null}
                      onClick={() => void onSignOut()}
                      className="btn-3d-danger h-10 px-3 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-red-700 dark:text-rose-200 rounded-xl disabled:opacity-50 whitespace-nowrap"
                    >
                      <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {authActionPending === 'signout'
                          ? 'Saindo...'
                          : 'Sair da conta'}
                      </span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="space-y-1">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Entre com sua conta
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      Conecte-se usando Gmail (Google) ou Facebook para salvar seus orçamentos familiares e acessibilidade na nuvem.
                    </p>
                  </div>

                  <div className="space-y-2.5">
                    <button
                      type="button"
                      disabled={authActionPending !== null}
                      onClick={() => void onSignInWithGoogle()}
                      className="btn-3d-light w-full h-11 px-4 inline-flex items-center justify-center gap-2.5 text-xs font-bold text-slate-900 dark:text-slate-100 rounded-xl disabled:opacity-50 whitespace-nowrap"
                    >
                      <GoogleIcon />
                      <span>
                        {authActionPending === 'google'
                          ? 'Conectando com Gmail...'
                          : 'Entrar com Gmail (Google)'}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={authActionPending !== null}
                      onClick={() => void onSignInWithFacebook()}
                      className="btn-3d-light w-full h-11 px-4 inline-flex items-center justify-center gap-2.5 text-xs font-bold text-slate-900 dark:text-slate-100 rounded-xl disabled:opacity-50 whitespace-nowrap"
                    >
                      <FacebookIcon />
                      <span>
                        {authActionPending === 'facebook'
                          ? 'Conectando com Facebook...'
                          : 'Entrar com Facebook'}
                      </span>
                    </button>
                  </div>

                  {authError && (
                    <div
                      role="alert"
                      className="p-3 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800/80 text-xs text-red-800 dark:text-red-200 flex items-start gap-2"
                    >
                      <AlertCircle
                        className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span className="leading-relaxed">{authError}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Conteúdo: Configurações (Aparência + Sub-abas Acessibilidade e Contas) */}
          {mainTab === 'settings' && (
            <div className="pt-3 space-y-4">
              {/* Aparência / Modo Dark */}
              <div className="p-3 rounded-2xl bg-slate-100/85 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-700/80 space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                      {darkMode ? (
                        <Moon className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
                      ) : (
                        <Sun className="w-3.5 h-3.5 text-amber-500 shrink-0" aria-hidden="true" />
                      )}
                      <span>Aparência (Modo Dark)</span>
                    </span>
                    <span className="block text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                      {darkMode
                        ? 'Modo escuro ativo para maior conforto visual'
                        : 'Alterne entre tema claro e tema escuro'}
                    </span>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={darkMode}
                    aria-label="Ativar modo escuro"
                    onClick={onToggleDarkMode}
                    className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 cursor-pointer ${
                      darkMode ? 'bg-sky-500' : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                        darkMode ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                <div
                  role="radiogroup"
                  aria-label="Selecionar tema de aparência"
                  className="grid grid-cols-2 gap-1.5 p-1 bg-white/80 dark:bg-slate-950/70 rounded-xl border border-slate-200/80 dark:border-slate-800"
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={!darkMode}
                    onClick={() => {
                      if (darkMode) onToggleDarkMode();
                    }}
                    className={`h-8 px-2.5 rounded-lg inline-flex items-center justify-center gap-1.5 text-xs font-semibold transition-all ${
                      !darkMode
                        ? 'bg-slate-900 text-white shadow-[0_2px_0_#020617]'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Sun className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Claro</span>
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={darkMode}
                    onClick={() => {
                      if (!darkMode) onToggleDarkMode();
                    }}
                    className={`h-8 px-2.5 rounded-lg inline-flex items-center justify-center gap-1.5 text-xs font-semibold transition-all ${
                      darkMode
                        ? 'bg-sky-500 text-slate-950 shadow-[0_2px_0_#0369a1]'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Moon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Escuro (Dark)</span>
                  </button>
                </div>
              </div>

              {/* Tema COR ROSÁRIO (Verde e Branco) */}
              <div className="p-3 rounded-2xl bg-slate-100/85 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-700/80">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src="/assets/aistudio/file_00000000f42c820ebf49d4d6ea26f98d_6c86fe5d.png"
                      alt="Visual verde e branco do tema COR ROSÁRIO"
                      className="w-9 h-9 rounded-xl object-cover border border-emerald-500/45 shadow-sm shrink-0"
                    />
                    <div className="min-w-0">
                      <span className="inline-flex items-center gap-1.5 text-xs font-extrabold tracking-wide text-slate-900 dark:text-white">
                        <span>COR ROSÁRIO</span>
                      </span>
                      <span className="block text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                        Muda a cor do aplicativo para verde e branco
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={preferences.rosarioTheme}
                    aria-label="Ativar tema COR ROSÁRIO verde e branco"
                    onClick={() =>
                      onUpdatePreferences({
                        ...preferences,
                        rosarioTheme: !preferences.rosarioTheme,
                      })
                    }
                    className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 cursor-pointer ${
                      preferences.rosarioTheme
                        ? 'bg-emerald-600 dark:bg-emerald-500'
                        : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                        preferences.rosarioTheme ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Modo de Foco rápido nas configurações */}
              <div className="p-3 rounded-2xl bg-slate-100/85 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-700/80">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                      <Focus
                        className="w-3.5 h-3.5 text-indigo-600 dark:text-violet-300 shrink-0"
                        aria-hidden="true"
                      />
                      <span>Modo de Foco</span>
                    </span>
                    <span className="block text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                      Simplifica a tela para mostrar apenas saldo, receitas, despesas e movimentações do dia
                    </span>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={preferences.focusMode}
                    aria-label="Ativar Modo de Foco"
                    onClick={() =>
                      onUpdatePreferences({
                        ...preferences,
                        focusMode: !preferences.focusMode,
                      })
                    }
                    className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 cursor-pointer ${
                      preferences.focusMode
                        ? 'bg-indigo-600 dark:bg-violet-500'
                        : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                        preferences.focusMode ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Sub-abas */}
              <div
                role="tablist"
                aria-label="Opções de configuração"
                className="flex items-center gap-4 border-b border-slate-200/80 dark:border-slate-700/80"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={settingsTab === 'accessibility'}
                  onClick={() => setSettingsTab('accessibility')}
                  className={`pb-2.5 inline-flex items-center gap-1.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
                    settingsTab === 'accessibility'
                      ? 'border-indigo-600 dark:border-violet-400 text-indigo-700 dark:text-white'
                      : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  <Accessibility
                    className="w-3.5 h-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>Acessibilidade</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={settingsTab === 'accounts'}
                  onClick={() => setSettingsTab('accounts')}
                  className={`pb-2.5 inline-flex items-center gap-1.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
                    settingsTab === 'accounts'
                      ? 'border-indigo-600 dark:border-violet-400 text-indigo-700 dark:text-white'
                      : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Contas</span>
                </button>
              </div>

              {/* Sub-aba: Acessibilidade e Preferências Completas */}
              {settingsTab === 'accessibility' && (
                <div className="space-y-5">
                  {/* 1. Aparência e visual */}
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                      <Eye className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
                      <span>1. Aparência e visual</span>
                    </div>

                    {/* Tamanho do texto: Pequeno, Normal, Grande e Extra grande */}
                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 dark:text-white">
                          Tamanho do texto
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400 font-tabular">
                          {textSizeOptions.find((o) => o.value === preferences.textSize)?.pct ?? '100%'}
                        </span>
                      </div>
                      <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 dark:bg-slate-900/90 rounded-xl border border-slate-200/80 dark:border-slate-700/80">
                        {textSizeOptions.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => {
                              onUpdatePreferences({
                                ...preferences,
                                textSize: opt.value,
                              });
                              onUpdateAccessibility({
                                ...accessibility,
                                fontScale:
                                  opt.value === 'small' ? 'default' : opt.value,
                              });
                            }}
                            className={`h-8 rounded-lg text-[11px] font-semibold transition-all whitespace-nowrap ${
                              preferences.textSize === opt.value
                                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-[0_2px_0_#cbd5e1] dark:shadow-[0_2px_0_#020617]'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="divide-y divide-slate-200/70 dark:divide-slate-700/70 border-t border-slate-200/70 dark:border-slate-700/70">
                      <SettingToggleRow
                        title="Alto contraste"
                        description="Melhorar a visualização de textos e botões"
                        checked={accessibility.highContrast}
                        onToggle={() =>
                          onUpdateAccessibility({
                            ...accessibility,
                            highContrast: !accessibility.highContrast,
                          })
                        }
                      />
                      <SettingToggleRow
                        title="Reduzir brilho"
                        description="Ajustar o conforto visual suavizando a luminosidade da tela"
                        checked={preferences.reduceBrightness}
                        onToggle={() =>
                          onUpdatePreferences({
                            ...preferences,
                            reduceBrightness: !preferences.reduceBrightness,
                          })
                        }
                      />
                    </div>

                    {/* Modo para daltonismo */}
                    <div className="space-y-2 pt-2 border-t border-slate-200/70 dark:border-slate-700/70">
                      <span className="block text-xs font-bold text-slate-900 dark:text-white">
                        Modo para daltonismo
                      </span>
                      <div
                        role="radiogroup"
                        aria-label="Modo para daltonismo"
                        className="grid grid-cols-2 gap-1.5"
                      >
                        {colorBlindOptions.map((opt) => {
                          const selected =
                            accessibility.colorBlindMode === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              role="radio"
                              aria-checked={selected}
                              onClick={() =>
                                onUpdateAccessibility({
                                  ...accessibility,
                                  colorBlindMode: opt.value,
                                })
                              }
                              className={`px-2.5 py-2 rounded-xl text-left border transition-all ${
                                opt.value === 'none' ? 'col-span-2' : ''
                              } ${
                                selected
                                  ? 'bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950 border-slate-900 dark:border-sky-400 shadow-[0_2px_0_#020617] dark:shadow-[0_2px_0_#0369a1]'
                                  : 'bg-slate-50 dark:bg-slate-900/70 text-slate-800 dark:text-slate-100 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                              }`}
                            >
                              <span className="block text-xs font-bold leading-tight">
                                {opt.label}
                              </span>
                              <span
                                className={`block text-[11px] leading-tight mt-0.5 ${
                                  selected
                                    ? 'text-slate-300 dark:text-slate-900'
                                    : 'text-slate-500 dark:text-slate-400'
                                }`}
                              >
                                {opt.hint}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                        Gráficos com cores seguras, padrões visuais (listras/pontos) e legendas alternativas.
                      </p>
                    </div>
                  </div>

                  {/* 2. Facilidade de navegação */}
                  <div className="space-y-1.5 pt-3 border-t border-slate-200/80 dark:border-slate-700/80">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                      <Hand className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
                      <span>2. Facilidade de navegação</span>
                    </div>
                    <div className="divide-y divide-slate-200/70 dark:divide-slate-700/70 border-t border-slate-200/70 dark:border-slate-700/70">
                      <SettingToggleRow
                        title="Botões maiores"
                        description="Aumenta a altura e destaque dos botões de ação"
                        checked={preferences.largerButtons}
                        onToggle={() =>
                          onUpdatePreferences({
                            ...preferences,
                            largerButtons: !preferences.largerButtons,
                          })
                        }
                      />
                      <SettingToggleRow
                        title="Áreas de toque ampliadas"
                        description="Amplia a área clicável em abas, campos e interruptores"
                        checked={preferences.expandedTouchTargets}
                        onToggle={() =>
                          onUpdatePreferences({
                            ...preferences,
                            expandedTouchTargets: !preferences.expandedTouchTargets,
                          })
                        }
                      />
                      <SettingToggleRow
                        title="Navegação simplificada"
                        description="Oculta textos auxiliares secundários para foco total"
                        checked={preferences.simplifiedNav}
                        onToggle={() =>
                          onUpdatePreferences({
                            ...preferences,
                            simplifiedNav: !preferences.simplifiedNav,
                          })
                        }
                      />
                      <SettingToggleRow
                        title="Falas e termos simplificados"
                        description='Ativado: "Tudo que entra", "Sobra". Desativado: "Receitas", "Superávit"'
                        checked={preferences.simplifiedLanguage}
                        onToggle={() =>
                          onUpdatePreferences({
                            ...preferences,
                            simplifiedLanguage: !preferences.simplifiedLanguage,
                          })
                        }
                      />
                      <SettingToggleRow
                        title="Compatibilidade com leitores de tela"
                        description="Ativa Modo Cego, barra de áudio-guia e anúncios ao vivo"
                        checked={accessibility.screenReaderMode}
                        onToggle={() =>
                          onUpdateAccessibility({
                            ...accessibility,
                            screenReaderMode: !accessibility.screenReaderMode,
                            enhancedFocus: !accessibility.screenReaderMode
                              ? true
                              : accessibility.enhancedFocus,
                          })
                        }
                      />
                      <SettingToggleRow
                        title="Descrições de ícones e imagens"
                        description="Mostra legendas descritivas visíveis em ícones e ilustrações"
                        checked={preferences.iconDescriptions}
                        onToggle={() =>
                          onUpdatePreferences({
                            ...preferences,
                            iconDescriptions: !preferences.iconDescriptions,
                          })
                        }
                      />
                      <SettingToggleRow
                        title="Compatibilidade com navegação por teclado"
                        description="Destaca com contorno visível o item selecionado via Tab"
                        checked={accessibility.enhancedFocus}
                        onToggle={() =>
                          onUpdateAccessibility({
                            ...accessibility,
                            enhancedFocus: !accessibility.enhancedFocus,
                          })
                        }
                      />
                      <SettingToggleRow
                        title="Espaçamento amplo"
                        description="Aumenta o espaço entre letras e linhas para leitura"
                        checked={accessibility.wideSpacing}
                        onToggle={() =>
                          onUpdateAccessibility({
                            ...accessibility,
                            wideSpacing: !accessibility.wideSpacing,
                          })
                        }
                      />
                    </div>
                  </div>

                  {/* 3. Recursos adicionais */}
                  <div className="space-y-2 pt-3 border-t border-slate-200/80 dark:border-slate-700/80">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                      <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
                      <span>3. Recursos adicionais</span>
                    </div>
                    <div className="divide-y divide-slate-200/70 dark:divide-slate-700/70 border-t border-slate-200/70 dark:border-slate-700/70">
                      <SettingToggleRow
                        title="Reduzir animações e efeitos 3D"
                        description={`Desativa transições, contagens graduais e sombras 3D (tela atual: ${refreshRateHz} Hz${isLowPower ? ' · economia de energia' : ''})`}
                        checked={accessibility.reduceMotion}
                        onToggle={() =>
                          onUpdateAccessibility({
                            ...accessibility,
                            reduceMotion: !accessibility.reduceMotion,
                          })
                        }
                      />
                      <SettingToggleRow
                        title="Leitura de valores financeiros em voz alta"
                        description="Exibe botão de voz nos cartões de saldo para ouvir os valores"
                        checked={preferences.voiceReadout}
                        onToggle={() =>
                          onUpdatePreferences({
                            ...preferences,
                            voiceReadout: !preferences.voiceReadout,
                          })
                        }
                      />
                      <SettingToggleRow
                        title="Vibração opcional nos botões"
                        description="Emite retorno tátil leve ao tocar nos botões (dispositivos compatíveis)"
                        checked={preferences.hapticFeedback}
                        onToggle={() =>
                          onUpdatePreferences({
                            ...preferences,
                            hapticFeedback: !preferences.hapticFeedback,
                          })
                        }
                      />
                      <SettingToggleRow
                        title="Legendas e textos para conteúdos de áudio"
                        description="Exibe barra visual com o texto completo sempre que houver fala"
                        checked={preferences.audioCaptions}
                        onToggle={() =>
                          onUpdatePreferences({
                            ...preferences,
                            audioCaptions: !preferences.audioCaptions,
                          })
                        }
                      />
                      <SettingToggleRow
                        title="Lembretes de contas a pagar"
                        description="Alerta na tela inicial quando alguma conta estiver vencida ou perto de vencer"
                        checked={preferences.billRemindersEnabled}
                        onToggle={() =>
                          onUpdatePreferences({
                            ...preferences,
                            billRemindersEnabled: !preferences.billRemindersEnabled,
                          })
                        }
                      />
                    </div>

                    {/* Prazo de lembrete antes do vencimento */}
                    <div className="space-y-1.5 pt-2 border-t border-slate-200/70 dark:border-slate-700/70">
                      <label
                        htmlFor="settings-bill-reminder-days"
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white"
                      >
                        <BellRing className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
                        <span>Prazo do alerta de vencimento</span>
                      </label>
                      <select
                        id="settings-bill-reminder-days"
                        value={preferences.billReminderDaysBefore}
                        disabled={!preferences.billRemindersEnabled}
                        onChange={(e) =>
                          onUpdatePreferences({
                            ...preferences,
                            billReminderDaysBefore: Number(
                              e.target.value
                            ) as BillReminderLeadDays,
                          })
                        }
                        className="input-3d-well w-full h-9 px-3 text-xs font-semibold text-slate-900 dark:text-white rounded-xl focus:outline-none disabled:opacity-50"
                      >
                        {BILL_REMINDER_LEAD_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Idioma e região */}
                    <div className="space-y-1.5 pt-2 border-t border-slate-200/70 dark:border-slate-700/70">
                      <label
                        htmlFor="locale-region-select"
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white"
                      >
                        <Globe className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
                        <span>Idioma e região</span>
                      </label>
                      <select
                        id="locale-region-select"
                        value={preferences.localeRegion}
                        onChange={(e) =>
                          onUpdatePreferences({
                            ...preferences,
                            localeRegion: e.target.value as LocaleRegion,
                          })
                        }
                        className="input-3d-well w-full h-9 px-3 text-xs font-semibold text-slate-900 dark:text-white rounded-xl focus:outline-none"
                      >
                        {LOCALE_REGION_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label} — {opt.countryHint}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* 4. Privacidade visual */}
                  <div className="space-y-1.5 pt-3 border-t border-slate-200/80 dark:border-slate-700/80">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                      <Shield className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
                      <span>4. Privacidade visual</span>
                    </div>
                    <div className="divide-y divide-slate-200/70 dark:divide-slate-700/70 border-t border-slate-200/70 dark:border-slate-700/70">
                      <SettingToggleRow
                        title="Ocultar valores financeiros"
                        description="Mascara todos os valores de renda, gastos, contas, metas e gráficos"
                        checked={preferences.hideFinancialValues}
                        onToggle={() =>
                          onUpdatePreferences({
                            ...preferences,
                            hideFinancialValues: !preferences.hideFinancialValues,
                          })
                        }
                      />
                      <SettingToggleRow
                        title="Esconder saldo na tela inicial"
                        description="Oculta apenas o saldo principal no Início e cartões de resumo"
                        checked={preferences.hideHomeBalance}
                        onToggle={() =>
                          onUpdatePreferences({
                            ...preferences,
                            hideHomeBalance: !preferences.hideHomeBalance,
                          })
                        }
                      />
                      <SettingToggleRow
                        title="Ocultar notificações com valores"
                        description="Remove quantias em dinheiro dos avisos e confirmações na tela"
                        checked={preferences.hideNotificationValues}
                        onToggle={() =>
                          onUpdatePreferences({
                            ...preferences,
                            hideNotificationValues: !preferences.hideNotificationValues,
                          })
                        }
                      />
                    </div>
                  </div>

                  <div className="pt-1 flex justify-end">
                    <button
                      type="button"
                      onClick={onResetAccessibility}
                      className="btn-3d-light h-9 px-3.5 text-xs font-semibold text-slate-800 dark:text-slate-100 rounded-xl whitespace-nowrap"
                    >
                      Restaurar padrão
                    </button>
                  </div>
                </div>
              )}

              {/* Sub-aba: Contas */}
              {settingsTab === 'accounts' && (
                <div className="space-y-4">
                  {/* Status de sincronização */}
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/70 dark:border-slate-700/70 text-xs">
                    <span className="text-slate-600 dark:text-slate-300">
                      {currentUser
                        ? 'Salvamento na nuvem ativo'
                        : 'Modo local (sem login)'}
                    </span>
                    {!currentUser && (
                      <button
                        type="button"
                        onClick={() => handleSelectMainTab('login')}
                        className="font-semibold text-slate-900 dark:text-sky-400 underline underline-offset-4 whitespace-nowrap"
                      >
                        Entrar com Gmail/Facebook
                      </button>
                    )}
                  </div>

                  {/* Conta ativa atual */}
                  <div className="pb-3 border-b border-slate-200/80 dark:border-slate-700/80 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <span className="block text-xs text-slate-500 dark:text-slate-400">
                          Conta em uso no momento
                        </span>
                        <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {currentFamilyName.trim() || 'Família sem nome'}
                        </p>
                      </div>
                      <span className="text-xs font-bold font-tabular text-slate-800 dark:text-slate-200 shrink-0">
                        {formatMaskedMoney(
                          currentBalance,
                          preferences.hideFinancialValues ||
                            preferences.hideHomeBalance
                        )}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleSaveCurrent()}
                      className={`btn-3d-dark w-full h-9 px-3 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-white rounded-xl whitespace-nowrap ${getFeedbackClass(
                        'save-account'
                      )}`}
                    >
                      <Save className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Salvar alterações nesta conta</span>
                    </button>

                    {savedNotice && (
                      <p
                        role="status"
                        className="text-xs font-medium text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5"
                      >
                        <Check
                          className="w-3.5 h-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{savedNotice}</span>
                      </p>
                    )}
                  </div>

                  {/* Criar nova conta / perfil familiar */}
                  <form
                    onSubmit={(e) => void handleCreateSubmit(e)}
                    className="space-y-2"
                  >
                    <label
                      htmlFor="new-account-name"
                      className="block text-xs font-bold text-slate-900 dark:text-white"
                    >
                      Criar nova conta familiar
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        id="new-account-name"
                        type="text"
                        value={newAccountName}
                        onChange={(e) => setNewAccountName(e.target.value)}
                        placeholder="Ex.: Orçamento 2026 ou Casa"
                        className="input-3d-well flex-1 min-w-0 h-9 px-3 text-xs text-slate-900 dark:text-slate-100 rounded-xl placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={!newAccountName.trim()}
                        className={`btn-3d-light h-9 px-3 inline-flex items-center gap-1 text-xs font-semibold text-slate-900 dark:text-slate-100 rounded-xl disabled:opacity-45 disabled:pointer-events-none whitespace-nowrap shrink-0 ${getFeedbackClass(
                          'create-account'
                        )}`}
                      >
                        <Plus
                          className="w-3.5 h-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>Criar</span>
                      </button>
                    </div>
                  </form>

                  {/* Lista de contas salvas */}
                  <div className="space-y-2 pt-1">
                    <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                      Contas salvas ({savedAccounts.length})
                    </h3>

                    {savedAccounts.length === 0 ? (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Nenhuma conta salva ainda. Clique em &ldquo;Salvar
                        alterações nesta conta&rdquo; acima para guardar seu
                        orçamento atual.
                      </p>
                    ) : (
                      <ul className="divide-y divide-slate-200/70 dark:divide-slate-700/70 border-t border-slate-200/70 dark:border-slate-700/70">
                        {savedAccounts.map((acc) => {
                          const isActive = acc.id === activeAccountId;
                          return (
                            <li
                              key={acc.id}
                              className="py-2.5 flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                  {acc.name}
                                </p>
                                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 font-tabular">
                                  <span>
                                    {acc.budget.incomes.length} renda(s)
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span>
                                    {acc.budget.monthlyExpenses.length}{' '}
                                    despesa(s)
                                  </span>
                                  {isActive && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                                        Em uso
                                      </span>
                                    </>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                {!isActive && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onSwitchAccount(acc.id);
                                      showAccountNotice(
                                        `Conta "${acc.name}" carregada.`
                                      );
                                    }}
                                    className="btn-3d-light h-8 px-2.5 text-xs font-semibold text-slate-900 dark:text-slate-100 rounded-lg whitespace-nowrap"
                                  >
                                    Abrir
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => void onDeleteAccount(acc.id)}
                                  aria-label={`Excluir conta ${acc.name}`}
                                  title="Excluir conta"
                                  className="h-8 w-8 inline-flex items-center justify-center text-slate-400 dark:text-slate-500 hover:text-red-600 dark:hover:text-rose-400 hover:bg-red-50 dark:hover:bg-rose-950/60 rounded-lg transition-colors"
                                >
                                  <Trash2
                                    className="w-3.5 h-3.5"
                                    aria-hidden="true"
                                  />
                                </button>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
