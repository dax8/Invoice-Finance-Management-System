import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { getProfile } from '@/lib/auth';
import { getT } from '@/lib/i18n/server';
import { fmtDate, money } from '@/lib/format';
import { EmptyRow, ErrorBanner, PageHeader, StatusBadge, TableCard } from '@/components/ui';
import { btnSecondary, td, th } from '@/components/styles';
import { confirmCustomerPayment } from '@/actions/sales';
import { CustomerPaymentsChart } from '@/components/FinanceCharts';

interface Row {
  id: string;
  amount: number;
  paid_at: string;
  method: string;
  reference: string | null;
  confirmed: boolean;
  invoice_id: string;
  invoices: { number: string; customers: { name: string } | null } | null;
}

export default async function CustomerPaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const sp = await searchParams;
  const profile = await getProfile();
  if (profile.role === 'supplier') return null;
  const { t, locale } = await getT();
  const supabase = await createClient();
  const { data } = await supabase
    .from('customer_payments')
    .select('*, invoices(number, customers(name))')
    .order('paid_at', { ascending: false });
  const rows = (data ?? []) as unknown as Row[];
  const isAdmin = profile.role === 'admin';

  return (
    <>
      <PageHeader title={isAdmin ? t('pay.customerTitle') : t('pay.myTitle')} />
      <ErrorBanner message={sp.error ? t(sp.error) : undefined} />
      <CustomerPaymentsChart payments={rows.map((r) => ({ paid_at: r.paid_at, amount: r.amount, confirmed: r.confirmed }))} />
      <TableCard>
        <thead className="bg-slate-50">
          <tr>
            <th className={th}>{t('common.paidAt')}</th>
            {isAdmin && <th className={th}>{t('common.customer')}</th>}
            <th className={th}>{t('common.invoice')}</th>
            <th className={th}>{t('common.amount')}</th>
            <th className={th}>{t('common.method')}</th>
            <th className={th}>{t('common.reference')}</th>
            <th className={th}>{t('common.status')}</th>
            {isAdmin && <th className={th} />}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.length === 0 && <EmptyRow colSpan={8} text={t('common.empty')} />}
          {rows.map((r) => (
            <tr key={r.id}>
              <td className={td}>{fmtDate(r.paid_at, locale)}</td>
              {isAdmin && <td className={td}>{r.invoices?.customers?.name}</td>}
              <td className={td}>
                <Link href={`/invoices/${r.invoice_id}`} className="text-brand-700 hover:underline">
                  {r.invoices?.number}
                </Link>
              </td>
              <td className={td}>{money(r.amount, locale)}</td>
              <td className={td}>{t(`method.${r.method}`)}</td>
              <td className={td}>{r.reference ?? '—'}</td>
              <td className={td}>
                <StatusBadge status={r.confirmed ? 'paid' : 'reported'} label={r.confirmed ? t('status.confirmedPayment') : t('status.reported')} />
              </td>
              {isAdmin && (
                <td className={td}>
                  {!r.confirmed && (
                    <form action={confirmCustomerPayment}>
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="return_to" value="/customer-payments" />
                      <button className={btnSecondary}>{t('action.confirmPayment')}</button>
                    </form>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </TableCard>
    </>
  );
}
