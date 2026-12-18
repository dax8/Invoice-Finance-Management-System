import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getProfile } from '@/lib/auth';
import { getT } from '@/lib/i18n/server';
import { fmtDate, money } from '@/lib/format';
import { Card, ErrorBanner, PageHeader, StatusBadge, TableCard } from '@/components/ui';
import { btnDanger, btnPrimary, btnSecondary, td, th } from '@/components/styles';
import { issueInvoice, setSoStatus } from '@/actions/sales';

const FLOW = ['pending', 'confirmed', 'shipped', 'delivered'];

export default async function SalesOrderDetail({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const profile = await getProfile();
  if (profile.role === 'supplier') notFound();
  const { t, locale } = await getT();
  const supabase = await createClient();

  const { data } = await supabase
    .from('sales_orders')
    .select('id, number, status, order_date, total, notes, customers(name)')
    .eq('id', id)
    .maybeSingle();
  if (!data) notFound();
  const so = data as unknown as {
    number: string;
    status: string;
    order_date: string;
    total: number;
    notes: string | null;
    customers: { name: string } | null;
  };

  const [{ data: items }, { data: invoice }] = await Promise.all([
    supabase.from('sales_order_items').select('id, quantity, unit_price, line_total, products(name, sku)').eq('sales_order_id', id),
    supabase.from('invoices').select('id, number').eq('sales_order_id', id).maybeSingle(),
  ]);
  const lines = (items ?? []) as unknown as {
    id: string;
    quantity: number;
    unit_price: number;
    line_total: number;
    products: { name: string; sku: string } | null;
  }[];

  const isAdmin = profile.role === 'admin';
  const idx = FLOW.indexOf(so.status);
  const next = isAdmin && idx >= 0 && idx < FLOW.length - 1 ? FLOW[idx + 1] : null;
  const canCancel = isAdmin ? !['delivered', 'cancelled'].includes(so.status) : so.status === 'pending';
  const canInvoice = isAdmin && !invoice && ['confirmed', 'shipped', 'delivered'].includes(so.status);

  return (
    <>
      <PageHeader
        title={`${t('sales.detail')} ${so.number}`}
        subtitle={`${so.customers?.name ?? ''} · ${fmtDate(so.order_date, locale)}`}
        actions={
          <>
            <StatusBadge status={so.status} label={t(`status.${so.status}`)} />
            <Link href="/sales-orders" className={btnSecondary}>
              {t('common.back')}
            </Link>
          </>
        }
      />
      <ErrorBanner message={sp.error ? t(sp.error) : undefined} />

      <Card className="mb-6 flex flex-wrap items-center gap-2 p-4">
        {next && (
          <form action={setSoStatus}>
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="status" value={next} />
            <button className={btnPrimary}>{t(`action.setStatus.${next}`)}</button>
          </form>
        )}
        {canInvoice && (
          <form action={issueInvoice}>
            <input type="hidden" name="id" value={id} />
            <button className={btnPrimary}>{t('action.issueInvoice')}</button>
          </form>
        )}
        {canCancel && (
          <form action={setSoStatus}>
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="status" value="cancelled" />
            <button className={btnDanger}>{t('action.setStatus.cancelled')}</button>
          </form>
        )}
        {invoice ? (
          <Link href={`/invoices/${invoice.id}`} className={btnSecondary + ' ml-auto'}>
            {t('common.invoice')} {invoice.number}
          </Link>
        ) : (
          <span className="ml-auto text-sm text-slate-400">{t('inv.noInvoice')}</span>
        )}
      </Card>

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
              <td className={td}>
                {l.products?.sku} – {l.products?.name}
              </td>
              <td className={td}>{l.quantity}</td>
              <td className={td}>{money(l.unit_price, locale)}</td>
              <td className={td}>{money(l.line_total, locale)}</td>
            </tr>
          ))}
          <tr className="bg-slate-50">
            <td className={td + ' font-semibold'} colSpan={3}>
              {t('common.total')}
            </td>
            <td className={td + ' font-semibold'}>{money(so.total, locale)}</td>
          </tr>
        </tbody>
      </TableCard>
      {so.notes && <p className="mt-4 text-sm text-slate-500">{so.notes}</p>}
    </>
  );
}
