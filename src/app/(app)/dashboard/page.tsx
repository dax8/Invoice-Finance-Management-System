import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { getProfile } from '@/lib/auth';
import { getT } from '@/lib/i18n/server';
import { fmtDate, money, sum } from '@/lib/format';
import type { InvoiceRow, PurchaseOrderRow } from '@/lib/types';
import { Card, PageHeader, StatCard, StatusBadge } from '@/components/ui';
import { AgingChart, InvoiceStatusDonut, InvoicedVsCollected, OrderedVsPaid } from '@/components/FinanceCharts';
import type { InvoiceStat, OrderStat, PaymentStat } from '@/lib/stats';

export default async function DashboardPage() {
  const profile = await getProfile();
  const { t, locale } = await getT();
  const supabase = await createClient();

  const hello = t('common.hello', { name: profile.full_name ?? '' });

  if (profile.role === 'admin') {
    const [customers, suppliers, transit, pending, pos, invoices, stock, allInv, pays, poStats] = await Promise.all([
      supabase.from('customer_balances').select('outstanding, overdue'),
      supabase.from('supplier_balances').select('owed'),
      supabase.from('shipments').select('id', { count: 'exact', head: true }).in('status', ['in_transit', 'at_customs']),
      supabase.from('sales_orders').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
      supabase.from('purchase_order_overview').select('*').order('created_at', { ascending: false }).limit(5),
      supabase.from('invoice_overview').select('*').order('created_at', { ascending: false }).limit(5),
      supabase.from('products').select('stock_qty'),
      supabase.from('invoice_overview').select('issue_date, due_date, total, paid, balance, status'),
      supabase.from('customer_payments').select('paid_at, amount, confirmed'),
      supabase.from('purchase_order_overview').select('order_date, total, paid, status'),
    ]);
    return (
      <>
        <PageHeader title={hello} subtitle={t('app.tagline')} />
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <StatCard label={t('dash.receivables')} value={money(sum(customers.data, (r) => r.outstanding), locale)} hint={t('dash.receivablesHint')} tone="green" />
          <StatCard label={t('dash.overdue')} value={money(sum(customers.data, (r) => r.overdue), locale)} tone="red" />
          <StatCard label={t('dash.payables')} value={money(sum(suppliers.data, (r) => r.owed), locale)} hint={t('dash.payablesHint')} tone="orange" />
          <StatCard label={t('dash.inTransit')} value={String(transit.count ?? 0)} tone="blue" />
          <StatCard label={t('dash.pendingOrders')} value={String(pending.count ?? 0)} tone="brand" />
          <StatCard label={t('dash.stockUnits')} value={String(sum(stock.data, (r) => r.stock_qty))} tone="brand" />
        </div>
        <div className="mt-8 grid gap-6 xl:grid-cols-3">
          <InvoicedVsCollected invoices={(allInv.data ?? []) as InvoiceStat[]} payments={(pays.data ?? []) as PaymentStat[]} className="xl:col-span-2" />
          <AgingChart invoices={(allInv.data ?? []) as InvoiceStat[]} />
          <OrderedVsPaid orders={(poStats.data ?? []) as OrderStat[]} className="xl:col-span-2" />
          <InvoiceStatusDonut invoices={(allInv.data ?? []) as InvoiceStat[]} />
        </div>
        <div className="mt-8 grid gap-6 xl:grid-cols-2">
          <RecentPOs rows={(pos.data ?? []) as PurchaseOrderRow[]} title={t('dash.recentPOs')} />
          <RecentInvoices rows={(invoices.data ?? []) as InvoiceRow[]} title={t('dash.recentInvoices')} />
        </div>
      </>
    );
  }

  if (profile.role === 'customer') {
    const [balance, open, invoices, allInv, pays] = await Promise.all([
      supabase.from('customer_balances').select('outstanding, overdue'),
      supabase.from('sales_orders').select('id', { count: 'exact', head: true }).in('status', ['pending', 'confirmed', 'shipped']),
      supabase.from('invoice_overview').select('*').order('issue_date', { ascending: false }).limit(5),
      supabase.from('invoice_overview').select('issue_date, due_date, total, paid, balance, status'),
      supabase.from('customer_payments').select('paid_at, amount, confirmed'),
    ]);
    return (
      <>
        <PageHeader title={hello} subtitle={t('app.tagline')} />
        <div className="grid gap-4 md:grid-cols-3">
          <StatCard label={t('dash.myDebt')} value={money(sum(balance.data, (r) => r.outstanding), locale)} tone="orange" />
          <StatCard label={t('dash.overdue')} value={money(sum(balance.data, (r) => r.overdue), locale)} tone="red" />
          <StatCard label={t('dash.openOrders')} value={String(open.count ?? 0)} tone="brand" />
        </div>
        <div className="mt-8 grid gap-6 xl:grid-cols-3">
          <InvoicedVsCollected invoices={(allInv.data ?? []) as InvoiceStat[]} payments={(pays.data ?? []) as PaymentStat[]} className="xl:col-span-2" />
          <InvoiceStatusDonut invoices={(allInv.data ?? []) as InvoiceStat[]} />
        </div>
        <div className="mt-8">
          <RecentInvoices rows={(invoices.data ?? []) as InvoiceRow[]} title={t('dash.recentInvoices')} />
        </div>
      </>
    );
  }

  const [balance, open, transit, pos, poStats] = await Promise.all([
    supabase.from('supplier_balances').select('owed'),
    supabase.from('purchase_orders').select('id', { count: 'exact', head: true }).in('status', ['ordered', 'confirmed', 'shipped', 'in_customs']),
    supabase.from('shipments').select('id', { count: 'exact', head: true }).in('status', ['in_transit', 'at_customs']),
    supabase.from('purchase_order_overview').select('*').order('created_at', { ascending: false }).limit(5),
    supabase.from('purchase_order_overview').select('order_date, total, paid, status'),
  ]);
  return (
    <>
      <PageHeader title={hello} subtitle={t('app.tagline')} />
      <div className="grid gap-4 md:grid-cols-3">
        <StatCard label={t('dash.owedToYou')} value={money(sum(balance.data, (r) => r.owed), locale)} tone="green" />
        <StatCard label={t('dash.openPOs')} value={String(open.count ?? 0)} tone="brand" />
        <StatCard label={t('dash.inTransit')} value={String(transit.count ?? 0)} tone="blue" />
      </div>
      <div className="mt-8">
        <OrderedVsPaid orders={(poStats.data ?? []) as OrderStat[]} />
      </div>
      <div className="mt-8">
        <RecentPOs rows={(pos.data ?? []) as PurchaseOrderRow[]} title={t('dash.recentPOs')} />
      </div>
    </>
  );
}

async function RecentPOs({ rows, title }: { rows: PurchaseOrderRow[]; title: string }) {
  const { t, locale } = await getT();
  return (
    <Card className="p-5">
      <h2 className="mb-3 text-sm font-semibold text-slate-700">{title}</h2>
      {rows.length === 0 ? (
        <p className="text-sm text-slate-400">{t('common.empty')}</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {rows.map((r) => (
            <li key={r.id} className="flex items-center justify-between py-2 text-sm">
              <Link href={`/purchase-orders/${r.id}`} className="font-medium text-brand-700 hover:underline">
                {r.number}
              </Link>
              <span className="text-slate-500">{r.supplier_name}</span>
              <StatusBadge status={r.status} label={t(`status.${r.status}`)} />
              <span className="w-28 text-right">{money(r.total, locale)}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

async function RecentInvoices({ rows, title }: { rows: InvoiceRow[]; title: string }) {
  const { t, locale } = await getT();
  return (
    <Card className="p-5">
      <h2 className="mb-3 text-sm font-semibold text-slate-700">{title}</h2>
      {rows.length === 0 ? (
        <p className="text-sm text-slate-400">{t('common.empty')}</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {rows.map((r) => (
            <li key={r.id} className="flex items-center justify-between py-2 text-sm">
              <Link href={`/invoices/${r.id}`} className="font-medium text-brand-700 hover:underline">
                {r.number}
              </Link>
              <span className="text-slate-500">{r.customer_name}</span>
              <span className="text-slate-400">{fmtDate(r.due_date, locale)}</span>
              <StatusBadge status={r.status} label={t(`status.${r.status}`)} />
              <span className="w-28 text-right">{money(r.total, locale)}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
