import { User } from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '../firebase';
import {
  AccessibilitySettings,
  ColorBlindMode,
  FamilyBudgetState,
  FinancialRow,
  SavedFamilyAccount,
} from '../types/finance';

// Blueprint maxLength constants (synchronized with firebase-blueprint.json & firestore.rules)
const MAX_ID_LEN = 128;
const MAX_ROW_ID_LEN = 64;
const MAX_NAME_LEN = 120;
const MAX_EMAIL_LEN = 254;
const MAX_PHOTO_LEN = 500;
const MAX_AMOUNT_LEN = 40;
const MAX_ROWS_PER_BLOCK = 50;

export type SupportedProviderId =
  | 'google.com'
  | 'facebook.com'
  | 'password'
  | 'unknown';

export function sanitizeId(raw: string, fallbackPrefix = 'acc'): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, MAX_ID_LEN);
  return cleaned.length > 0 ? cleaned : `${fallbackPrefix}-${Date.now()}`;
}

export function resolveProviderId(user: User): SupportedProviderId {
  const primary = user.providerData[0]?.providerId;
  if (
    primary === 'google.com' ||
    primary === 'facebook.com' ||
    primary === 'password'
  ) {
    return primary;
  }
  return 'unknown';
}

function sanitizeColorBlindMode(value: unknown): ColorBlindMode {
  if (
    value === 'protanopia' ||
    value === 'deuteranopia' ||
    value === 'tritanopia' ||
    value === 'achromatopsia'
  ) {
    return value;
  }
  return 'none';
}

function sanitizeAccessibility(
  acc: Partial<AccessibilitySettings> | undefined,
  fallback?: AccessibilitySettings
): AccessibilitySettings {
  const base: AccessibilitySettings = fallback ?? {
    fontScale: 'default',
    highContrast: false,
    reduceMotion: false,
    wideSpacing: false,
    colorBlindMode: 'none',
    screenReaderMode: false,
    enhancedFocus: false,
  };
  const merged = { ...base, ...(acc ?? {}) };
  const fontScale =
    merged.fontScale === 'large' || merged.fontScale === 'xlarge'
      ? merged.fontScale
      : 'default';
  return {
    fontScale,
    highContrast: Boolean(merged.highContrast),
    reduceMotion: Boolean(merged.reduceMotion),
    wideSpacing: Boolean(merged.wideSpacing),
    colorBlindMode: sanitizeColorBlindMode(merged.colorBlindMode),
    screenReaderMode: Boolean(merged.screenReaderMode),
    enhancedFocus: Boolean(merged.enhancedFocus),
  };
}

function sanitizeFinancialRows(
  rows: FinancialRow[],
  prefix: string
): FinancialRow[] {
  return rows.slice(0, MAX_ROWS_PER_BLOCK).map((row, idx) => {
    const cleanId =
      row.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, MAX_ROW_ID_LEN) ||
      `${prefix}-${Date.now()}-${idx}`;
    return {
      id: cleanId,
      name: (row.name ?? '').slice(0, MAX_NAME_LEN),
      rawAmount: (row.rawAmount ?? '').slice(0, MAX_AMOUNT_LEN),
    };
  });
}

function sanitizeBudget(budget: FamilyBudgetState): FamilyBudgetState {
  return {
    familyName: (budget.familyName ?? '').slice(0, MAX_NAME_LEN),
    incomes: sanitizeFinancialRows(budget.incomes ?? [], 'inc'),
    monthlyExpenses: sanitizeFinancialRows(budget.monthlyExpenses ?? [], 'exp'),
    annualExpenses: sanitizeFinancialRows(budget.annualExpenses ?? [], 'ann'),
  };
}

export async function ensureUserProfile(
  user: User,
  fallbackAccessibility: AccessibilitySettings
): Promise<AccessibilitySettings | null> {
  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);

  let existingSnap;
  try {
    existingSnap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  const profilePayload = {
    displayName: (user.displayName ?? '').slice(0, MAX_NAME_LEN),
    email: (user.email ?? '').slice(0, MAX_EMAIL_LEN),
    providerId: resolveProviderId(user),
    photoURL: (user.photoURL ?? '').slice(0, MAX_PHOTO_LEN),
  };

  if (!existingSnap.exists()) {
    const cleanAccessibility = sanitizeAccessibility(fallbackAccessibility);
    try {
      await setDoc(userRef, {
        uid: user.uid,
        ...profilePayload,
        accessibility: cleanAccessibility,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, userPath);
    }
    return cleanAccessibility;
  }

  const data = existingSnap.data() as {
    accessibility?: Partial<AccessibilitySettings>;
  };
  const mergedAccessibility = sanitizeAccessibility(
    data.accessibility,
    fallbackAccessibility
  );
  try {
    await updateDoc(userRef, {
      ...profilePayload,
      accessibility: mergedAccessibility,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }

  return mergedAccessibility;
}

export async function updateUserAccessibilityInCloud(
  userId: string,
  accessibility: AccessibilitySettings
): Promise<void> {
  const userPath = `users/${userId}`;
  const userRef = doc(db, 'users', userId);
  try {
    await updateDoc(userRef, {
      accessibility: sanitizeAccessibility(accessibility),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export function subscribeUserAccounts(
  userId: string,
  onAccounts: (accounts: SavedFamilyAccount[]) => void,
  onFatalError: (err: Error) => void
): () => void {
  const accountsPath = `users/${userId}/accounts`;
  const q = query(
    collection(db, 'users', userId, 'accounts'),
    where('ownerId', '==', userId)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list: SavedFamilyAccount[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data() as {
          name?: string;
          familyName?: string;
          incomes?: FinancialRow[];
          monthlyExpenses?: FinancialRow[];
          annualExpenses?: FinancialRow[];
          updatedAt?: Timestamp;
        };
        const updatedIso = data.updatedAt?.toDate
          ? data.updatedAt.toDate().toISOString()
          : new Date().toISOString();

        return {
          id: docSnap.id,
          name: data.name ?? 'Família sem nome',
          updatedAt: updatedIso,
          budget: {
            familyName: data.familyName ?? data.name ?? '',
            incomes: Array.isArray(data.incomes) ? data.incomes : [],
            monthlyExpenses: Array.isArray(data.monthlyExpenses)
              ? data.monthlyExpenses
              : [],
            annualExpenses: Array.isArray(data.annualExpenses)
              ? data.annualExpenses
              : [],
          },
        };
      });

      list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      onAccounts(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, accountsPath);
      } catch (err) {
        onFatalError(err instanceof Error ? err : new Error(String(error)));
      }
    }
  );
}

export async function createCloudAccount(
  userId: string,
  accountId: string,
  name: string,
  budget: FamilyBudgetState
): Promise<void> {
  const cleanId = sanitizeId(accountId, 'acc');
  const accountPath = `users/${userId}/accounts/${cleanId}`;
  const cleanName = (name.trim() || 'Família sem nome').slice(0, MAX_NAME_LEN);
  const cleanBudget = sanitizeBudget(budget);

  try {
    await setDoc(doc(db, 'users', userId, 'accounts', cleanId), {
      ownerId: userId,
      name: cleanName,
      familyName: cleanBudget.familyName,
      incomes: cleanBudget.incomes,
      monthlyExpenses: cleanBudget.monthlyExpenses,
      annualExpenses: cleanBudget.annualExpenses,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, accountPath);
  }
}

export async function updateCloudAccount(
  userId: string,
  accountId: string,
  name: string,
  budget: FamilyBudgetState
): Promise<void> {
  const cleanId = sanitizeId(accountId, 'acc');
  const accountPath = `users/${userId}/accounts/${cleanId}`;
  const cleanName = (name.trim() || 'Família sem nome').slice(0, MAX_NAME_LEN);
  const cleanBudget = sanitizeBudget(budget);

  try {
    await updateDoc(doc(db, 'users', userId, 'accounts', cleanId), {
      name: cleanName,
      familyName: cleanBudget.familyName,
      incomes: cleanBudget.incomes,
      monthlyExpenses: cleanBudget.monthlyExpenses,
      annualExpenses: cleanBudget.annualExpenses,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, accountPath);
  }
}

export async function deleteCloudAccount(
  userId: string,
  accountId: string
): Promise<void> {
  const cleanId = sanitizeId(accountId, 'acc');
  const accountPath = `users/${userId}/accounts/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'accounts', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, accountPath);
  }
}
