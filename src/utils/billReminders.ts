import { BillPayable, BillReminderLeadDays } from '../types/finance';

export const BILL_REMINDER_LEAD_OPTIONS: {
  value: BillReminderLeadDays;
  label: string;
}[] = [
  { value: 0, label: 'No dia do vencimento' },
  { value: 1, label: '1 dia antes' },
  { value: 3, label: '3 dias antes' },
  { value: 5, label: '5 dias antes' },
  { value: 7, label: '7 dias antes' },
];

export interface BillReminderAlert {
  bill: BillPayable;
  reminderKey: string;
  daysUntilDue: number;
  urgencyLabel: string;
  severity: 'overdue' | 'today' | 'soon';
}

export function getLocalTodayIso(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function diffDaysFromToday(
  dueDateIso: string,
  todayIso: string = getLocalTodayIso()
): number | null {
  const matchDue = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dueDateIso);
  const matchToday = /^(\d{4})-(\d{2})-(\d{2})$/.exec(todayIso);
  if (!matchDue || !matchToday) return null;

  const dueUtc = Date.UTC(
    Number(matchDue[1]),
    Number(matchDue[2]) - 1,
    Number(matchDue[3])
  );
  const todayUtc = Date.UTC(
    Number(matchToday[1]),
    Number(matchToday[2]) - 1,
    Number(matchToday[3])
  );
  return Math.round((dueUtc - todayUtc) / 86_400_000);
}

export function formatUrgencyLabel(daysUntilDue: number): string {
  if (daysUntilDue < -1) {
    return `Vencida há ${Math.abs(daysUntilDue)} dias`;
  }
  if (daysUntilDue === -1) {
    return 'Venceu ontem';
  }
  if (daysUntilDue === 0) {
    return 'Vence hoje';
  }
  if (daysUntilDue === 1) {
    return 'Vence amanhã';
  }
  return `Vence em ${daysUntilDue} dias`;
}

export function getUpcomingBillAlerts(
  bills: BillPayable[],
  daysBefore: BillReminderLeadDays,
  dismissedKeys: string[] = []
): {
  activeAlerts: BillReminderAlert[];
  dismissedCount: number;
  allMatchingCount: number;
} {
  const todayIso = getLocalTodayIso();
  const dismissedSet = new Set(dismissedKeys);

  const allMatching: BillReminderAlert[] = bills
    .filter((bill) => bill.status === 'pending')
    .map((bill) => {
      const daysUntilDue = diffDaysFromToday(bill.dueDate, todayIso);
      if (daysUntilDue === null || daysUntilDue > daysBefore) return null;
      const severity: BillReminderAlert['severity'] =
        daysUntilDue < 0 ? 'overdue' : daysUntilDue === 0 ? 'today' : 'soon';
      return {
        bill,
        reminderKey: `${bill.id}:${bill.dueDate}`,
        daysUntilDue,
        urgencyLabel: formatUrgencyLabel(daysUntilDue),
        severity,
      };
    })
    .filter((item): item is BillReminderAlert => item !== null)
    .sort((a, b) => {
      if (a.daysUntilDue !== b.daysUntilDue) {
        return a.daysUntilDue - b.daysUntilDue;
      }
      return b.bill.amount - a.bill.amount;
    });

  const activeAlerts = allMatching.filter(
    (item) => !dismissedSet.has(item.reminderKey)
  );

  return {
    activeAlerts,
    dismissedCount: allMatching.length - activeAlerts.length,
    allMatchingCount: allMatching.length,
  };
}
