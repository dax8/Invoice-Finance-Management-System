import type { Locale } from '@/lib/i18n/dictionaries';

export interface InvoiceStat {
  issue_date: string;
  due_date: string;
  total: number;
  paid: number;
  balance: number;
  status: string;
}

export interface PaymentStat {
  paid_at: string;
  amount: number;
  confirmed?: boolean;
}

export interface OrderStat {
  order_date: string;
  total: number;
  paid: number;
  status: string;
}

export const monthKey = (iso: string) => iso.slice(0, 7);

/** The last `n` calendar months, oldest first, with a short localized label. */
export function lastMonths(n: number, locale: Locale) {
  const now = new Date();
  const fmt = new Intl.DateTimeFormat(locale === 'sr' ? 'sr-Latn-RS' : 'en-GB', { month: 'short' });
  const out: { key: string; label: string }[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    out.push({ key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, label: fmt.format(d) });
  }
  return out;
}

export function sumBy<T>(rows: T[], keyOf: (r: T) => string, valueOf: (r: T) => number): Map<string, number> {
  const map = new Map<string, number>();
  for (const r of rows) {
    const k = keyOf(r);
    map.set(k, (map.get(k) ?? 0) + Number(valueOf(r) ?? 0));
  }
  return map;
}

export const perMonth = (map: Map<string, number>, months: { key: string }[]) => months.map((m) => map.get(m.key) ?? 0);

/** Open balance split by how late the invoice is: [not due, 1-30, 31-60, 60+ days]. */
export function agingBuckets(invoices: InvoiceStat[]): number[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const buckets = [0, 0, 0, 0];
  for (const inv of invoices) {
    const balance = Number(inv.balance);
    if (balance <= 0) continue;
    const late = Math.floor((today.getTime() - new Date(inv.due_date + 'T00:00:00').getTime()) / 86400000);
    const idx = late <= 0 ? 0 : late <= 30 ? 1 : late <= 60 ? 2 : 3;
    buckets[idx] += balance;
  }
  return buckets;
}
