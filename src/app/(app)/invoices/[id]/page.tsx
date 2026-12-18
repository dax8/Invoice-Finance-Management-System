import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getProfile } from '@/lib/auth';
import { getT } from '@/lib/i18n/server';
import { fmtDate, money } from '@/lib/format';
import type { InvoiceRow } from '@/lib/types';
import { Card, ErrorBanner, PageHeader, StatusBadge, TableCard } from '@/components/ui';
import { btnSecondary, td, th } from '@/components/styles';
import { PaymentForm } from '@/components/PaymentForm';
import { confirmCustomerPayment, recordCustomerPayment } from '@/actions/sales';

interface PaymentRow {
  id: string;
  amount: number;
  paid_at: string;
  method: string;
  reference: string | null;
  confirmed: boolean;
}

export default async function InvoiceDetail({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const profile = await getProfile();
  const { t, locale } = await getT();
  const supabase = await createClient();

  const { data } = await supabase.from('invoice_overview').select('*').eq('id', id).maybeSingle();
  if (!data) notFound();
  const inv = data as InvoiceRow;

  const { data: pays } = await supabase
    .from('customer_payments')
    .select('id, amount, paid_at, method, reference, confirmed')
    .eq('invoice_id', id)
    .order('paid_at', { ascending: false });
  const payments = (pays ?? []) as PaymentRow[];

  const { data: items } = await supabase
    .from('sales_order_items')
    .select('id, quantity, unit_price, line_total, products(name, sku)')
    .eq('sales_order_id', inv.sales_order_id);
  const lines = (items ?? []) as unknown as {
    id: string;
    quantity: number;
    unit_price: number;
    line_total: number;
    products: { name: string; sku: string } | null;
  }[];

  return (
    <>
      <PageHeader
        title={`${t('inv.detail')} ${inv.number}`}
        subtitle={`${inv.customer_name} · ${inv.order_number}`}
        actions={
          <>
            <StatusBadge status={inv.status} label={t(`status.${inv.status}`)} />
            <Link href="/invoices" className={btnSecondary}>
              {t('common.back')}
            </Link>
          </>
        }
      />
      <ErrorBanner message={sp.error ? t(sp.error) : undefined} />

      <div className="mb-6 grid gap-4 md:grid-cols-4">
        <Card className="p-4">
          <div className="text-xs text-slate-500">{t('common.issueDate')}</div>
          <div className="font-medium">{fmtDate(inv.issue_date, locale)}</div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-slate-500">{t('common.dueDate')}</div>
          <div className="font-medium">{fmtDate(inv.due_date, locale)}</div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-slate-500">{t('common.total')}</div>
          <div className="font-medium">{money(inv.total, locale)}</div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-slate-500">{t('common.balance')}</div>
          <div className="font-semibold text-slate-900">{money(inv.balance, locale)}</div>
        </Card>
      </div>

      <h2 className="mb-2 text-sm font-semibold text-slate-700">{t('common.items')}</h2>
      <TableCard>
        <thead className="bg-slate-50">
          <tr>
            <th className={th}>{t('common.product')}</th>
            <th className={th}>{t('common.quantity')}</th>
            <th className={th}>{t('common.unitPrice')}</th>
            <th className={th}>{t('common.total')}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {lines.map((l) => (
            <tr key={l.id}>
              <td className={td}>{l.products?.name ?? '—'}</td>
              <td className={td}>{l.quantity}</td>
              <td className={td}>{money(l.unit_price, locale)}</td>
              <td className={td}>{money(l.line_total, locale)}</td>
            </tr>
          ))}
        </tbody>
      </TableCard>

      <h2 className="mb-2 mt-8 text-sm font-semibold text-slate-700">{t('pay.history')}</h2>
      <TableCard>
        <thead className="bg-slate-50">
          <tr>
            <th className={th}>{t('common.paidAt')}</th>
            <th className={th}>{t('common.amount')}</th>
            <th className={th}>{t('common.method')}</th>
            <th className={th}>{t('common.reference')}</th>
            <th className={th}>{t('common.status')}</th>
            <th className={th} />
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {payments.length === 0 && (
            <tr>
              <td colSpan={6} className="px-4 py-6 text-center text-sm text-slate-400">
                {t('common.empty')}
              </td>
            </tr>
          )}
          {payments.map((p) => (
            <tr key={p.id}>
              <td className={td}>{fmtDate(p.paid_at, locale)}</td>
              <td className={td}>{money(p.amount, locale)}</td>
              <td className={td}>{t(`method.${p.method}`)}</td>
              <td className={td}>{p.reference ?? '—'}</td>
              <td className={td}>
                <StatusBadge status={p.confirmed ? 'paid' : 'reported'} label={p.confirmed ? t('status.confirmedPayment') : t('status.reported')} />
              </td>
              <td className={td}>
                {!p.confirmed && profile.role === 'admin' && (
                  <form action={confirmCustomerPayment}>
                    <input type="hidden" name="id" value={p.id} />
                    <input type="hidden" name="return_to" value={`/invoices/${id}`} />
                    <button className={btnSecondary}>{t('action.confirmPayment')}</button>
                  </form>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </TableCard>

      {profile.role !== 'supplier' && inv.balance > 0 && (
        <Card className="mt-6 p-5">
          <h3 className="mb-1 text-sm font-semibold text-slate-700">
            {profile.role === 'admin' ? t('pay.record') : t('pay.report')}
          </h3>
          {profile.role === 'customer' && <p className="mb-3 text-xs text-slate-500">{t('pay.reportHint')}</p>}
          <PaymentForm
            action={recordCustomerPayment}
            hiddenName="invoice_id"
            hiddenValue={id}
            submitLabel={profile.role === 'admin' ? t('pay.record') : t('pay.report')}
            defaultAmount={Number(inv.balance)}
            t={t}
          />
        </Card>
      )}
    </>
  );
}
