import type { Locale } from '@/lib/i18n/dictionaries';

export function money(value: number | string | null | undefined, locale: Locale = 'sr'): string {
  return new Intl.NumberFormat(locale === 'sr' ? 'sr-RS' : 'en-GB', {
    style: 'currency',
    currency: 'EUR',
  }).format(Number(value ?? 0));
}

export function fmtDate(value: string | null | undefined, locale: Locale = 'sr'): string {
  if (!value) return '—';
  return new Intl.DateTimeFormat(locale === 'sr' ? 'sr-RS' : 'en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(value));
}

export function sum<T>(rows: T[] | null | undefined, pick: (row: T) => number | string | null): number {
  return (rows ?? []).reduce((acc, row) => acc + Number(pick(row) ?? 0), 0);
}
