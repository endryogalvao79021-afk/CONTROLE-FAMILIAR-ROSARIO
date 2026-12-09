import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '../firebase';
import {
  BillPayable,
  FinancialGoal,
  HistoryEntry,
  MonthlySnapshot,
} from '../types/finance';
import { sanitizeId } from './firestoreBudgetService';

const MAX_TITLE_LEN = 120;
const MAX_CATEGORY_LEN = 60;
const MAX_DATE_LEN = 20;
const MAX_NOTES_LEN = 240;
const MAX_LABEL_LEN = 60;
const MAX_MONTH_KEY_LEN = 16;
const MAX_ISO_LEN = 40;
const MAX_MONEY = 1_000_000_000;

function clampNonNegativeMoney(val: number): number {
  if (!Number.isFinite(val) || val < 0) return 0;
  return Math.min(MAX_MONEY, Number(val.toFixed(2)));
}

function clampSignedMoney(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.max(-MAX_MONEY, Math.min(MAX_MONEY, Number(val.toFixed(2))));
}

/* ===========================
   CONTAS A PAGAR (BILLS)
   =========================== */

export function subscribeUserBills(
  userId: string,
  onBills: (bills: BillPayable[]) => void,
  onFatalError: (err: Error) => void
): () => void {
  const path = `users/${userId}/bills`;
  const q = query(
    collection(db, 'users', userId, 'bills'),
    where('ownerId', '==', userId)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list: BillPayable[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data() as Partial<BillPayable>;
        return {
          id: docSnap.id,
          title: d.title ?? 'Conta',
          category: d.category ?? 'Outros',
          amount: Number(d.amount) || 0,
          dueDate: d.dueDate ?? '',
          status: d.status === 'paid' ? 'paid' : 'pending',
          recurring: Boolean(d.recurring),
          paidAt: d.paidAt ?? '',
        };
      });
      list.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
      onBills(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (err) {
        onFatalError(err instanceof Error ? err : new Error(String(error)));
      }
    }
  );
}

export async function createCloudBill(
  userId: string,
  bill: BillPayable
): Promise<void> {
  const cleanId = sanitizeId(bill.id, 'bill');
  const path = `users/${userId}/bills/${cleanId}`;
  try {
    await setDoc(doc(db, 'users', userId, 'bills', cleanId), {
      ownerId: userId,
      title: (bill.title.trim() || 'Conta a pagar').slice(0, MAX_TITLE_LEN),
      category: (bill.category.trim() || 'Geral').slice(0, MAX_CATEGORY_LEN),
      amount: clampNonNegativeMoney(bill.amount),
      dueDate: (bill.dueDate || new Date().toISOString().slice(0, 10)).slice(
        0,
        MAX_DATE_LEN
      ),
      status: bill.status === 'paid' ? 'paid' : 'pending',
      recurring: Boolean(bill.recurring),
      paidAt: (bill.paidAt ?? '').slice(0, MAX_ISO_LEN),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCloudBill(
  userId: string,
  bill: BillPayable
): Promise<void> {
  const cleanId = sanitizeId(bill.id, 'bill');
  const path = `users/${userId}/bills/${cleanId}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'bills', cleanId), {
      title: (bill.title.trim() || 'Conta a pagar').slice(0, MAX_TITLE_LEN),
      category: (bill.category.trim() || 'Geral').slice(0, MAX_CATEGORY_LEN),
      amount: clampNonNegativeMoney(bill.amount),
      dueDate: (bill.dueDate || new Date().toISOString().slice(0, 10)).slice(
        0,
        MAX_DATE_LEN
      ),
      status: bill.status === 'paid' ? 'paid' : 'pending',
      recurring: Boolean(bill.recurring),
      paidAt: (bill.paidAt ?? '').slice(0, MAX_ISO_LEN),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudBill(
  userId: string,
  billId: string
): Promise<void> {
  const cleanId = sanitizeId(billId, 'bill');
  const path = `users/${userId}/bills/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'bills', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/* ===========================
   METAS FINANCEIRAS (GOALS)
   =========================== */

export function subscribeUserGoals(
  userId: string,
  onGoals: (goals: FinancialGoal[]) => void,
  onFatalError: (err: Error) => void
): () => void {
  const path = `users/${userId}/goals`;
  const q = query(
    collection(db, 'users', userId, 'goals'),
    where('ownerId', '==', userId)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list: FinancialGoal[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data() as Partial<FinancialGoal>;
        return {
          id: docSnap.id,
          title: d.title ?? 'Meta financeira',
          category: d.category ?? 'Reserva',
          targetAmount: Math.max(1, Number(d.targetAmount) || 1),
          currentAmount: Math.max(0, Number(d.currentAmount) || 0),
          deadline: d.deadline ?? '',
        };
      });
      onGoals(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (err) {
        onFatalError(err instanceof Error ? err : new Error(String(error)));
      }
    }
  );
}

export async function createCloudGoal(
  userId: string,
  goal: FinancialGoal
): Promise<void> {
  const cleanId = sanitizeId(goal.id, 'goal');
  const path = `users/${userId}/goals/${cleanId}`;
  try {
    await setDoc(doc(db, 'users', userId, 'goals', cleanId), {
      ownerId: userId,
      title: (goal.title.trim() || 'Meta financeira').slice(0, MAX_TITLE_LEN),
      category: (goal.category.trim() || 'Reserva').slice(0, MAX_CATEGORY_LEN),
      targetAmount: Math.max(0.01, clampNonNegativeMoney(goal.targetAmount)),
      currentAmount: clampNonNegativeMoney(goal.currentAmount),
      deadline: (goal.deadline ?? '').slice(0, MAX_DATE_LEN),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCloudGoal(
  userId: string,
  goal: FinancialGoal
): Promise<void> {
  const cleanId = sanitizeId(goal.id, 'goal');
  const path = `users/${userId}/goals/${cleanId}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'goals', cleanId), {
      title: (goal.title.trim() || 'Meta financeira').slice(0, MAX_TITLE_LEN),
      category: (goal.category.trim() || 'Reserva').slice(0, MAX_CATEGORY_LEN),
      targetAmount: Math.max(0.01, clampNonNegativeMoney(goal.targetAmount)),
      currentAmount: clampNonNegativeMoney(goal.currentAmount),
      deadline: (goal.deadline ?? '').slice(0, MAX_DATE_LEN),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudGoal(
  userId: string,
  goalId: string
): Promise<void> {
  const cleanId = sanitizeId(goalId, 'goal');
  const path = `users/${userId}/goals/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'goals', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/* ===========================
   HISTÓRICO FINANCEIRO
   =========================== */

export function subscribeUserHistory(
  userId: string,
  onHistory: (entries: HistoryEntry[]) => void,
  onFatalError: (err: Error) => void
): () => void {
  const path = `users/${userId}/history`;
  const q = query(
    collection(db, 'users', userId, 'history'),
    where('ownerId', '==', userId)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list: HistoryEntry[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data() as Partial<HistoryEntry>;
        const safeType =
          d.type === 'income' ||
          d.type === 'expense' ||
          d.type === 'goal' ||
          d.type === 'bill'
            ? d.type
            : 'expense';
        return {
          id: docSnap.id,
          title: d.title ?? 'Movimentação',
          category: d.category ?? 'Geral',
          type: safeType,
          amount: Number(d.amount) || 0,
          date: d.date ?? '',
          notes: d.notes ?? '',
        };
      });
      list.sort((a, b) => b.date.localeCompare(a.date));
      onHistory(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (err) {
        onFatalError(err instanceof Error ? err : new Error(String(error)));
      }
    }
  );
}

export async function createCloudHistoryEntry(
  userId: string,
  entry: HistoryEntry
): Promise<void> {
  const cleanId = sanitizeId(entry.id, 'hist');
  const path = `users/${userId}/history/${cleanId}`;
  try {
    await setDoc(doc(db, 'users', userId, 'history', cleanId), {
      ownerId: userId,
      title: (entry.title.trim() || 'Lançamento').slice(0, MAX_TITLE_LEN),
      category: (entry.category.trim() || 'Geral').slice(0, MAX_CATEGORY_LEN),
      type: entry.type,
      amount: clampNonNegativeMoney(entry.amount),
      date: (entry.date || new Date().toISOString().slice(0, 10)).slice(
        0,
        MAX_DATE_LEN
      ),
      notes: (entry.notes ?? '').slice(0, MAX_NOTES_LEN),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCloudHistoryEntry(
  userId: string,
  entryId: string
): Promise<void> {
  const cleanId = sanitizeId(entryId, 'hist');
  const path = `users/${userId}/history/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'history', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/* ===========================
   FECHAMENTOS MENSAIS (SNAPSHOTS)
   =========================== */

export function subscribeUserSnapshots(
  userId: string,
  onSnapshots: (snapshots: MonthlySnapshot[]) => void,
  onFatalError: (err: Error) => void
): () => void {
  const path = `users/${userId}/snapshots`;
  const q = query(
    collection(db, 'users', userId, 'snapshots'),
    where('ownerId', '==', userId)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list: MonthlySnapshot[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data() as Partial<MonthlySnapshot>;
        return {
          id: docSnap.id,
          label: d.label ?? 'Fechamento',
          monthKey: d.monthKey ?? '',
          familyName: d.familyName ?? 'Família',
          totalIncome: Number(d.totalIncome) || 0,
          totalMonthlyExpense: Number(d.totalMonthlyExpense) || 0,
          totalAnnualExpense: Number(d.totalAnnualExpense) || 0,
          monthlyBalance: Number(d.monthlyBalance) || 0,
          savedAt: d.savedAt ?? '',
        };
      });
      list.sort((a, b) => b.monthKey.localeCompare(a.monthKey));
      onSnapshots(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (err) {
        onFatalError(err instanceof Error ? err : new Error(String(error)));
      }
    }
  );
}

export async function createCloudSnapshot(
  userId: string,
  snap: MonthlySnapshot
): Promise<void> {
  const cleanId = sanitizeId(snap.id, 'snap');
  const path = `users/${userId}/snapshots/${cleanId}`;
  try {
    await setDoc(doc(db, 'users', userId, 'snapshots', cleanId), {
      ownerId: userId,
      label: (snap.label.trim() || 'Fechamento mensal').slice(
        0,
        MAX_LABEL_LEN
      ),
      monthKey: (snap.monthKey || new Date().toISOString().slice(0, 7)).slice(
        0,
        MAX_MONTH_KEY_LEN
      ),
      familyName: (snap.familyName.trim() || 'Família').slice(0, MAX_TITLE_LEN),
      totalIncome: clampNonNegativeMoney(snap.totalIncome),
      totalMonthlyExpense: clampNonNegativeMoney(snap.totalMonthlyExpense),
      totalAnnualExpense: clampNonNegativeMoney(snap.totalAnnualExpense),
      monthlyBalance: clampSignedMoney(snap.monthlyBalance),
      savedAt: (snap.savedAt || new Date().toISOString()).slice(0, MAX_ISO_LEN),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCloudSnapshot(
  userId: string,
  snapshotId: string
): Promise<void> {
  const cleanId = sanitizeId(snapshotId, 'snap');
  const path = `users/${userId}/snapshots/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'snapshots', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
