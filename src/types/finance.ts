export interface FinancialRow {
  id: string;
  name: string;
  rawAmount: string;
}

export interface ComputedFinancialRow extends FinancialRow {
  amount: number;
  percentage: number;
  color: string;
}

export type BlockType = 'income' | 'monthlyExpense' | 'annualExpense';

export interface FamilyBudgetState {
  familyName: string;
  incomes: FinancialRow[];
  monthlyExpenses: FinancialRow[];
  annualExpenses: FinancialRow[];
}

export type FontScale = 'default' | 'large' | 'xlarge';

export type TextSizeOption = 'small' | 'default' | 'large' | 'xlarge';

export type LocaleRegion = 'pt-BR' | 'pt-PT' | 'en-US' | 'es-ES';

export type BillReminderLeadDays = 0 | 1 | 3 | 5 | 7;

export type ColorBlindMode =
  | 'none'
  | 'protanopia'
  | 'deuteranopia'
  | 'tritanopia'
  | 'achromatopsia';

export interface AccessibilitySettings {
  fontScale: FontScale;
  highContrast: boolean;
  reduceMotion: boolean;
  wideSpacing: boolean;
  colorBlindMode: ColorBlindMode;
  screenReaderMode: boolean;
  enhancedFocus: boolean;
}

export interface UserPreferences {
  // 1. Aparência e visual
  textSize: TextSizeOption;
  reduceBrightness: boolean;
  rosarioTheme: boolean;
  // 2. Facilidade de navegação
  largerButtons: boolean;
  expandedTouchTargets: boolean;
  simplifiedNav: boolean;
  simplifiedLanguage: boolean;
  iconDescriptions: boolean;
  focusMode: boolean;
  // 3. Recursos adicionais
  voiceReadout: boolean;
  hapticFeedback: boolean;
  audioCaptions: boolean;
  localeRegion: LocaleRegion;
  billRemindersEnabled: boolean;
  billReminderDaysBefore: BillReminderLeadDays;
  // 4. Privacidade visual
  hideFinancialValues: boolean;
  hideHomeBalance: boolean;
  hideNotificationValues: boolean;
  // 5. Alertas financeiros inteligentes
  smartAlertsEnabled: boolean;
  smartAlertsPushEnabled: boolean;
  smartAlertsBudgetLimit: number;
  smartAlertsOverspend: boolean;
  smartAlertsBudgetCap: boolean;
  smartAlertsExpenseSpike: boolean;
  smartAlertsHighCategories: boolean;
  smartAlertsNegativeBalance: boolean;
  smartAlertsUnmetGoals: boolean;
}

export type FinancialAlertSeverity = 'red' | 'yellow' | 'green';

export type FinancialAlertKind =
  | 'expenses_exceed_income'
  | 'negative_balance'
  | 'budget_limit_exceeded'
  | 'expense_spike'
  | 'high_category'
  | 'unmet_goal'
  | 'healthy';

export interface SmartFinancialAlert {
  id: string;
  signature: string;
  kind: FinancialAlertKind;
  severity: FinancialAlertSeverity;
  title: string;
  message: string;
  suggestion: string;
  targetTab: WorkspaceTab;
  targetSectionId?: string;
}

export interface SavedFamilyAccount {
  id: string;
  name: string;
  updatedAt: string;
  budget: FamilyBudgetState;
}

export type WorkspaceTab =
  | 'dashboard'
  | 'spreadsheet'
  | 'bills'
  | 'goals'
  | 'history';

export type BillStatus = 'pending' | 'paid';

export interface BillPayable {
  id: string;
  title: string;
  category: string;
  amount: number;
  dueDate: string;
  status: BillStatus;
  recurring: boolean;
  paidAt: string;
}

export interface FinancialGoal {
  id: string;
  title: string;
  category: string;
  targetAmount: number;
  currentAmount: number;
  deadline: string;
}

export type HistoryEntryType = 'income' | 'expense' | 'goal' | 'bill';

export interface HistoryEntry {
  id: string;
  title: string;
  category: string;
  type: HistoryEntryType;
  amount: number;
  date: string;
  notes: string;
}

export interface MonthlySnapshot {
  id: string;
  label: string;
  monthKey: string;
  familyName: string;
  totalIncome: number;
  totalMonthlyExpense: number;
  totalAnnualExpense: number;
  monthlyBalance: number;
  savedAt: string;
}
