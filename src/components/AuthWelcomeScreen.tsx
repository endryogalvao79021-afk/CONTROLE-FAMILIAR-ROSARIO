import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
  UserPlus,
} from 'lucide-react';
import { BrandHouseIcon } from './ThemeIllustrations';

type AuthMode = 'signin' | 'signup' | 'reset';

interface AuthWelcomeScreenProps {
  rosarioTheme: boolean;
  reduceMotion: boolean;
  authActionPending:
    | 'google'
    | 'facebook'
    | 'email-signin'
    | 'email-signup'
    | 'password-reset'
    | 'signout'
    | null;
  authError: string | null;
  onClearAuthError: () => void;
  onSignInWithEmail: (email: string, password: string) => Promise<boolean>;
  onSignUpWithEmail: (
    fullName: string,
    email: string,
    password: string
  ) => Promise<boolean>;
  onResetPassword: (email: string) => Promise<boolean>;
  onSignInWithGoogle: () => Promise<void>;
  onSignInWithFacebook: () => Promise<void>;
  onContinueAsGuest: () => void;
}

function GoogleIcon() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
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
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="12" fill="#1877F2" />
      <path
        fill="#FFFFFF"
        d="M15.12 13.5l.47-3.06h-2.94V8.45c0-.84.41-1.66 1.73-1.66h1.34V4.18s-1.22-.21-2.38-.21c-2.43 0-4.02 1.47-4.02 4.14v2.33H6.62v3.06h2.7V21h3.33v-7.5h2.47Z"
      />
    </svg>
  );
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AuthWelcomeScreen({
  rosarioTheme,
  reduceMotion,
  authActionPending,
  authError,
  onClearAuthError,
  onSignInWithEmail,
  onSignUpWithEmail,
  onResetPassword,
  onSignInWithGoogle,
  onSignInWithFacebook,
  onContinueAsGuest,
}: AuthWelcomeScreenProps) {
  const [mode, setMode] = useState<AuthMode>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [resetSentMessage, setResetSentMessage] = useState<string | null>(null);

  const isBusy = authActionPending !== null;
  const activeError = localError || authError;

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setLocalError(null);
    setResetSentMessage(null);
    onClearAuthError();
  };

  const handleSubmitSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    onClearAuthError();
    const cleanEmail = email.trim();
    if (!EMAIL_REGEX.test(cleanEmail)) {
      setLocalError('Informe um endereço de e-mail válido.');
      return;
    }
    if (password.length < 6) {
      setLocalError('A senha precisa ter pelo menos 6 caracteres.');
      return;
    }
    await onSignInWithEmail(cleanEmail, password);
  };

  const handleSubmitSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    onClearAuthError();
    const cleanName = fullName.trim();
    const cleanEmail = email.trim();
    if (cleanName.length < 2) {
      setLocalError('Informe seu nome completo para criar a conta.');
      return;
    }
    if (!EMAIL_REGEX.test(cleanEmail)) {
      setLocalError('Informe um endereço de e-mail válido.');
      return;
    }
    if (password.length < 6) {
      setLocalError('Crie uma senha com pelo menos 6 caracteres.');
      return;
    }
    if (password !== confirmPassword) {
      setLocalError('A confirmação de senha não confere.');
      return;
    }
    await onSignUpWithEmail(cleanName, cleanEmail, password);
  };

  const handleSubmitReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setResetSentMessage(null);
    onClearAuthError();
    const cleanEmail = email.trim();
    if (!EMAIL_REGEX.test(cleanEmail)) {
      setLocalError('Informe um e-mail válido para receber o link de recuperação.');
      return;
    }
    const ok = await onResetPassword(cleanEmail);
    if (ok) {
      setResetSentMessage(
        `Enviamos as instruções de redefinição de senha para ${cleanEmail}. Verifique também a caixa de spam.`
      );
    }
  };

  const transition = reduceMotion
    ? { duration: 0.01 }
    : { duration: 0.28, ease: [0.22, 1, 0.36, 1] as const };

  return (
    <div className="min-h-screen relative overflow-hidden flex items-center justify-center px-4 py-8 sm:py-12">
      {/* Decoração sutil de fundo */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div
          className={`absolute -top-28 -left-24 w-96 h-96 rounded-full blur-3xl opacity-35 ${
            rosarioTheme
              ? 'bg-emerald-400 dark:bg-emerald-600'
              : 'bg-blue-400 dark:bg-blue-700'
          }`}
        />
        <div
          className={`absolute -bottom-32 -right-24 w-[28rem] h-[28rem] rounded-full blur-3xl opacity-30 ${
            rosarioTheme
              ? 'bg-green-300 dark:bg-green-700'
              : 'bg-violet-400 dark:bg-indigo-700'
          }`}
        />
      </div>

      <motion.div
        initial={reduceMotion ? false : { opacity: 0, y: 18, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={transition}
        className="relative z-10 w-full max-w-[480px] space-y-5"
      >
        {/* Marca e Boas-vindas */}
        <div className="text-center space-y-2.5">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-3xl surface-hero-glass shadow-xl mx-auto">
            <BrandHouseIcon
              className="w-10 h-10"
              rosarioTheme={rosarioTheme}
            />
          </div>
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white">
              Controle Financeiro Familiar
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-sm mx-auto leading-relaxed">
              Organize receitas, despesas, contas a pagar e metas da família com segurança e clareza.
            </p>
          </div>
        </div>

        {/* Cartão Principal de Autenticação */}
        <div className="surface-3d rounded-3xl p-5 sm:p-7 space-y-5">
          {/* Seletor: Entrar / Criar conta */}
          {mode !== 'reset' ? (
            <div
              role="tablist"
              aria-label="Opções de acesso"
              className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100/90 dark:bg-slate-900/90 rounded-2xl border border-slate-200/80 dark:border-slate-700/80"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signin'}
                onClick={() => switchMode('signin')}
                className={`h-10 rounded-xl inline-flex items-center justify-center gap-1.5 text-xs sm:text-sm font-bold transition-all ${
                  mode === 'signin'
                    ? 'btn-3d-dark text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                <KeyRound className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Entrar na conta</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signup'}
                onClick={() => switchMode('signup')}
                className={`h-10 rounded-xl inline-flex items-center justify-center gap-1.5 text-xs sm:text-sm font-bold transition-all ${
                  mode === 'signup'
                    ? 'btn-3d-dark text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                <UserPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Criar conta</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/80 dark:border-slate-700/80">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-indigo-600 dark:text-violet-300" aria-hidden="true" />
                <h2 className="text-sm font-bold text-slate-950 dark:text-white">
                  Recuperar senha
                </h2>
              </div>
              <button
                type="button"
                onClick={() => switchMode('signin')}
                className="text-xs font-semibold text-indigo-700 dark:text-violet-300 hover:underline"
              >
                Voltar ao login
              </button>
            </div>
          )}

          <AnimatePresence mode="wait">
            {mode === 'signin' && (
              <motion.form
                key="form-signin"
                initial={reduceMotion ? false : { opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, x: 10 }}
                transition={{ duration: reduceMotion ? 0.01 : 0.18 }}
                onSubmit={(e) => void handleSubmitSignIn(e)}
                className="space-y-3.5"
              >
                <div className="space-y-1.5">
                  <label
                    htmlFor="welcome-signin-email"
                    className="block text-xs font-bold text-slate-700 dark:text-slate-200"
                  >
                    E-mail
                  </label>
                  <div className="relative">
                    <Mail
                      className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="welcome-signin-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setLocalError(null);
                      }}
                      placeholder="seuemail@exemplo.com"
                      disabled={isBusy}
                      className="input-3d-well w-full h-11 pl-10 pr-3.5 text-sm text-slate-900 dark:text-white rounded-xl placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="welcome-signin-password"
                      className="block text-xs font-bold text-slate-700 dark:text-slate-200"
                    >
                      Senha
                    </label>
                    <button
                      type="button"
                      onClick={() => switchMode('reset')}
                      className="text-xs font-semibold text-indigo-700 dark:text-violet-300 hover:underline"
                    >
                      Esqueci minha senha
                    </button>
                  </div>
                  <div className="relative">
                    <Lock
                      className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="welcome-signin-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        setLocalError(null);
                      }}
                      placeholder="Sua senha"
                      disabled={isBusy}
                      className="input-3d-well w-full h-11 pl-10 pr-10 text-sm text-slate-900 dark:text-white rounded-xl placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      data-compact-btn="true"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg inline-flex items-center justify-center text-slate-500 hover:text-slate-800 dark:hover:text-white"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isBusy}
                  className="btn-3d-dark w-full h-11 px-4 rounded-xl inline-flex items-center justify-center gap-2 text-sm font-bold text-white disabled:opacity-55"
                >
                  {authActionPending === 'email-signin' ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Entrando na conta...</span>
                    </>
                  ) : (
                    <>
                      <span>Entrar na conta</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </>
                  )}
                </button>
              </motion.form>
            )}

            {mode === 'signup' && (
              <motion.form
                key="form-signup"
                initial={reduceMotion ? false : { opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, x: -10 }}
                transition={{ duration: reduceMotion ? 0.01 : 0.18 }}
                onSubmit={(e) => void handleSubmitSignUp(e)}
                className="space-y-3"
              >
                <div className="space-y-1">
                  <label
                    htmlFor="welcome-signup-name"
                    className="block text-xs font-bold text-slate-700 dark:text-slate-200"
                  >
                    Nome completo
                  </label>
                  <div className="relative">
                    <UserIcon
                      className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="welcome-signup-name"
                      type="text"
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => {
                        setFullName(e.target.value);
                        setLocalError(null);
                      }}
                      placeholder="Ex.: Maria Silva"
                      disabled={isBusy}
                      className="input-3d-well w-full h-10 pl-10 pr-3.5 text-sm text-slate-900 dark:text-white rounded-xl placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="welcome-signup-email"
                    className="block text-xs font-bold text-slate-700 dark:text-slate-200"
                  >
                    E-mail
                  </label>
                  <div className="relative">
                    <Mail
                      className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="welcome-signup-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setLocalError(null);
                      }}
                      placeholder="seuemail@exemplo.com"
                      disabled={isBusy}
                      className="input-3d-well w-full h-10 pl-10 pr-3.5 text-sm text-slate-900 dark:text-white rounded-xl placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label
                      htmlFor="welcome-signup-password"
                      className="block text-xs font-bold text-slate-700 dark:text-slate-200"
                    >
                      Senha
                    </label>
                    <div className="relative">
                      <Lock
                        className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        id="welcome-signup-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          setLocalError(null);
                        }}
                        placeholder="Mín. 6 caracteres"
                        disabled={isBusy}
                        className="input-3d-well w-full h-10 pl-9 pr-3 text-sm text-slate-900 dark:text-white rounded-xl placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="welcome-signup-confirm"
                      className="block text-xs font-bold text-slate-700 dark:text-slate-200"
                    >
                      Confirmar senha
                    </label>
                    <div className="relative">
                      <Lock
                        className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        id="welcome-signup-confirm"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => {
                          setConfirmPassword(e.target.value);
                          setLocalError(null);
                        }}
                        placeholder="Repita a senha"
                        disabled={isBusy}
                        className="input-3d-well w-full h-10 pl-9 pr-3 text-sm text-slate-900 dark:text-white rounded-xl placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={showPassword}
                    onChange={(e) => setShowPassword(e.target.checked)}
                    className="rounded accent-indigo-600"
                  />
                  <span>Mostrar senhas digitadas</span>
                </label>

                <button
                  type="submit"
                  disabled={isBusy}
                  className="btn-3d-dark w-full h-11 px-4 rounded-xl inline-flex items-center justify-center gap-2 text-sm font-bold text-white disabled:opacity-55"
                >
                  {authActionPending === 'email-signup' ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Criando sua conta...</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-4 h-4" aria-hidden="true" />
                      <span>Criar conta segura</span>
                    </>
                  )}
                </button>
              </motion.form>
            )}

            {mode === 'reset' && (
              <motion.form
                key="form-reset"
                initial={reduceMotion ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: reduceMotion ? 0.01 : 0.18 }}
                onSubmit={(e) => void handleSubmitReset(e)}
                className="space-y-3.5"
              >
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Digite o e-mail da sua conta para enviarmos um link seguro de recuperação de senha.
                </p>

                <div className="space-y-1.5">
                  <label
                    htmlFor="welcome-reset-email"
                    className="block text-xs font-bold text-slate-700 dark:text-slate-200"
                  >
                    E-mail cadastrado
                  </label>
                  <div className="relative">
                    <Mail
                      className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="welcome-reset-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setLocalError(null);
                      }}
                      placeholder="seuemail@exemplo.com"
                      disabled={isBusy}
                      className="input-3d-well w-full h-11 pl-10 pr-3.5 text-sm text-slate-900 dark:text-white rounded-xl placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isBusy}
                  className="btn-3d-dark w-full h-11 px-4 rounded-xl inline-flex items-center justify-center gap-2 text-sm font-bold text-white disabled:opacity-55"
                >
                  {authActionPending === 'password-reset' ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Enviando link...</span>
                    </>
                  ) : (
                    <span>Enviar e-mail de recuperação</span>
                  )}
                </button>
              </motion.form>
            )}
          </AnimatePresence>

          {/* Mensagens de erro ou confirmação */}
          {activeError && (
            <div
              role="alert"
              className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-500/40 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span className="leading-relaxed">{activeError}</span>
            </div>
          )}

          {resetSentMessage && (
            <div
              role="status"
              className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-500/40 text-xs text-emerald-800 dark:text-emerald-200 flex items-start gap-2"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span className="leading-relaxed">{resetSentMessage}</span>
            </div>
          )}

          {/* Acesso social rápido */}
          {mode !== 'reset' && (
            <>
              <div className="relative flex items-center py-0.5">
                <div className="flex-grow border-t border-slate-200/80 dark:border-slate-700/80" />
                <span className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  ou entre rapidamente com
                </span>
                <div className="flex-grow border-t border-slate-200/80 dark:border-slate-700/80" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void onSignInWithGoogle()}
                  className="btn-3d-light h-10 px-3 rounded-xl inline-flex items-center justify-center gap-2 text-xs font-bold text-slate-900 dark:text-slate-100 disabled:opacity-55"
                >
                  {authActionPending === 'google' ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <GoogleIcon />
                  )}
                  <span>Gmail (Google)</span>
                </button>

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void onSignInWithFacebook()}
                  className="btn-3d-light h-10 px-3 rounded-xl inline-flex items-center justify-center gap-2 text-xs font-bold text-slate-900 dark:text-slate-100 disabled:opacity-55"
                >
                  {authActionPending === 'facebook' ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <FacebookIcon />
                  )}
                  <span>Facebook</span>
                </button>
              </div>
            </>
          )}

          {/* Opção 3: Continuar como convidado */}
          <div className="pt-3 border-t border-slate-200/80 dark:border-slate-700/80 space-y-2">
            <button
              type="button"
              disabled={isBusy}
              onClick={onContinueAsGuest}
              className="btn-3d-light w-full h-11 px-4 rounded-xl inline-flex items-center justify-center gap-2 text-xs sm:text-sm font-bold text-indigo-700 dark:text-violet-300"
            >
              <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Continuar como convidado</span>
            </button>
            <p className="text-[11px] text-center text-slate-500 dark:text-slate-400 leading-relaxed">
              Libera os recursos principais com salvamento local no dispositivo. Você pode criar uma conta depois no menu.
            </p>
          </div>
        </div>

        <p className="flex items-center justify-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
          <span>Sessão protegida — você não precisará fazer login toda vez que abrir o app.</span>
        </p>
      </motion.div>
    </div>
  );
}
