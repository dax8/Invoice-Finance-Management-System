import Link from 'next/link';
import { Eye } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { getProfile } from '@/lib/auth';
import { getT } from '@/lib/i18n/server';
import { fmtDate, money, sum } from '@/lib/format';
import type { InvoiceRow } from '@/lib/types';
import { EmptyRow, ErrorBanner, PageHeader, StatusBadge, TableCard } from '@/components/ui';
import { COLORS, MiniBars, MiniLine, SparkCard } from '@/components/charts';
import { AgingChart, InvoiceStatusDonut, InvoicedVsCollected } from '@/components/FinanceCharts';
import { lastMonths, monthKey, perMonth, sumBy, type PaymentStat } from '@/lib/stats';
import { th, td } from '@/components/styles';
import clsx from 'clsx';

const PAGE_SIZE = 10;

export default async function InvoicesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; page?: string }>;
}) {
  const sp = await searchParams;
  await getProfile();
  const { t, locale } = await getT();
  const supabase = await createClient();

  const tab = sp.status === 'paid' || sp.status === 'unpaid' ? sp.status : 'all';
  const page = Math.max(1, Number(sp.page) || 1);

  const [{ data: all, error: allError }, { data: payData }] = await Promise.all([
    supabase.from('invoice_overview').select('issue_date, due_date, total, paid, balance, status'),
    supabase.from('customer_payments').select('paid_at, amount, confirmed'),
  ]);
  const rowsAll = (all ?? []) as Pick<InvoiceRow, 'issue_date' | 'due_date' | 'total' | 'paid' | 'balance' | 'status'>[];
  const payments = (payData ?? []) as PaymentStat[];
  const outstanding = sum(rowsAll, (r) => r.balance);
  const overdue = sum(rowsAll.filter((r) => r.status === 'overdue'), (r) => r.balance);
  const unpaid = sum(rowsAll.filter((r) => r.status === 'unpaid' || r.status === 'partial'), (r) => r.balance);
  const paid = sum(rowsAll, (r) => r.paid);
  const overduePct = outstanding > 0 ? Math.round((overdue / outstanding) * 100) : 0;

  // small charts for the stat tiles (last 6 months)
  const months = lastMonths(6, locale);
  const paidSeries = perMonth(sumBy(payments.filter((p) => p.confirmed), (p) => monthKey(p.paid_at), (p) => Number(p.amount)), months);
  const unpaidSeries = perMonth(
    sumBy(rowsAll.filter((r) => r.status === 'unpaid' || r.status === 'partial'), (r) => monthKey(r.issue_date), (r) => Number(r.balance)),
    months,
  );
  const overdueSeries = perMonth(
    sumBy(rowsAll.filter((r) => r.status === 'overdue'), (r) => monthKey(r.issue_date), (r) => Number(r.balance)),
    months,
  );

  let query = supabase
    .from('invoice_overview')
    .select('*', { count: 'exact' })
    .order('issue_date', { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (tab === 'paid') query = query.eq('status', 'paid');
  if (tab === 'unpaid') query = query.neq('status', 'paid');
  const { data, count, error: listError } = await query;
  const loadError = allError ?? listError;
  if (loadError) console.error('[invoices]', loadError.message);
  const rows = (data ?? []) as InvoiceRow[];
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));

  const href = (p: number, s = tab) => `/invoices?status=${s}&page=${p}`;

  return (
    <>
      <PageHeader title={t('inv.title')} />
      <ErrorBanner message={loadError?.message} />

      <div className="mb-6 grid gap-4 lg:grid-cols-4">
        <div className="rounded-2xl bg-gradient-to-br from-brand-400 to-brand-600 p-5 text-white shadow-sm">
          <div className="text-lg font-semibold">{t('inv.totalReceivables')}</div>
          <div className="mt-1 text-xs opacity-80">
            {t('inv.current')} {money(outstanding, locale)}
          </div>
          <div className="mt-6 text-sm opacity-90">{t('common.overdue')}</div>
          <div className="flex items-end justify-between">
            <span className="text-2xl font-semibold">{money(overdue, locale)}</span>
            <span className="text-sm">{overduePct}%</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/30">
            <div className="h-full rounded-full bg-cyan-300" style={{ width: `${overduePct}%` }} />
          </div>
        </div>
        <SparkCard label={t('status.paid')} value={money(paid, locale)} tone="brand">
          <MiniBars values={paidSeries} color={COLORS.brand} />
        </SparkCard>
        <SparkCard label={t('status.unpaid')} value={money(unpaid, locale)} tone="blue">
          <MiniLine values={unpaidSeries} color={COLORS.open} id="spark-unpaid" />
        </SparkCard>
        <SparkCard label={t('status.overdue')} value={money(overdue, locale)} tone="orange">
          <MiniBars values={overdueSeries} color={COLORS.overdue} />
        </SparkCard>
      </div>

      <div className="mb-6 grid gap-4 lg:grid-cols-3">
        <InvoicedVsCollected invoices={rowsAll} payments={payments} className="lg:col-span-2" />
        <div className="space-y-4">
          <InvoiceStatusDonut invoices={rowsAll} />
        </div>
      </div>
      <div className="mb-6">
        <AgingChart invoices={rowsAll} />
      </div>

      <div className="mb-4 inline-flex rounded-xl bg-slate-100 p-1 text-sm">
        {(['all', 'paid', 'unpaid'] as const).map((s) => (
          <Link
            key={s}
            href={href(1, s)}
            className={clsx(
              'rounded-lg px-4 py-1.5 font-medium',
              tab === s ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700',
            )}
          >
            {s === 'all' ? t('common.all') : t(`status.${s}`)}
          </Link>
        ))}
      </div>

      <TableCard>
        <thead className="bg-slate-50">
          <tr>
            <th className={th}>{t('common.invoice')}</th>
            <th className={th}>{t('common.customer')}</th>
            <th className={th}>{t('common.issueDate')}</th>
            <th className={th}>{t('common.dueDate')}</th>
            <th className={th}>{t('common.total')}</th>
            <th className={th}>{t('common.balance')}</th>
            <th className={th}>{t('common.status')}</th>
            <th className={th} />
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.length === 0 && <EmptyRow colSpan={8} text={t('common.empty')} />}
          {rows.map((r) => (
            <tr key={r.id} className="hover:bg-slate-50">
              <td className={td + ' font-medium'}>{r.number}</td>
              <td className={td}>{r.customer_name}</td>
              <td className={td}>{fmtDate(r.issue_date, locale)}</td>
              <td className={td}>{fmtDate(r.due_date, locale)}</td>
              <td className={td}>{money(r.total, locale)}</td>
              <td className={td}>{money(r.balance, locale)}</td>
              <td className={td}>
                <StatusBadge status={r.status} label={t(`status.${r.status}`)} />
              </td>
              <td className={td}>
                <Link href={`/invoices/${r.id}`} aria-label={t('common.view')} className="text-slate-400 hover:text-brand-600">
                  <Eye size={18} />
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </TableCard>

      <div className="mt-4 flex items-center justify-between text-sm">
        <span className="text-slate-500">
          {page} / {pages}
        </span>
        <div className="flex gap-2">
          {page > 1 && (
            <Link href={href(page - 1)} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 hover:bg-slate-50">
              {t('common.previous')}
            </Link>
          )}
          {page < pages && (
            <Link href={href(page + 1)} className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 hover:bg-slate-50">
              {t('common.next')}
            </Link>
          )}
        </div>
      </div>
    </>
  );
}
