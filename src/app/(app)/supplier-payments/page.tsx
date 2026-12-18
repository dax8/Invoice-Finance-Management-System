import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { getProfile } from '@/lib/auth';
import { getT } from '@/lib/i18n/server';
import { fmtDate, money } from '@/lib/format';
import { EmptyRow, PageHeader, TableCard } from '@/components/ui';
import { td, th } from '@/components/styles';
import { SupplierPaymentsChart } from '@/components/FinanceCharts';

interface Row {
  id: string;
  amount: number;
  paid_at: string;
  method: string;
  reference: string | null;
  purchase_order_id: string;
  purchase_orders: { number: string; suppliers: { name: string } | null } | null;
}

export default async function SupplierPaymentsPage() {
  const profile = await getProfile();
  if (profile.role === 'customer') return null;
  const { t, locale } = await getT();
  const supabase = await createClient();
  const { data } = await supabase
    .from('supplier_payments')
    .select('*, purchase_orders(number, suppliers(name))')
    .order('paid_at', { ascending: false });
  const rows = (data ?? []) as unknown as Row[];

  return (
    <>
      <PageHeader title={t('pay.supplierTitle')} />
      <SupplierPaymentsChart payments={rows.map((r) => ({ paid_at: r.paid_at, amount: r.amount }))} />
      <TableCard>
        <thead className="bg-slate-50">
          <tr>
            <th className={th}>{t('common.paidAt')}</th>
            <th className={th}>{t('common.supplier')}</th>
            <th className={th}>{t('common.order')}</th>
            <th className={th}>{t('common.amount')}</th>
            <th className={th}>{t('common.method')}</th>
            <th className={th}>{t('common.reference')}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.length === 0 && <EmptyRow colSpan={6} text={t('common.empty')} />}
          {rows.map((r) => (
            <tr key={r.id}>
              <td className={td}>{fmtDate(r.paid_at, locale)}</td>
              <td className={td}>{r.purchase_orders?.suppliers?.name}</td>
              <td className={td}>
                <Link href={`/purchase-orders/${r.purchase_order_id}`} className="text-brand-700 hover:underline">
                  {r.purchase_orders?.number}
                </Link>
              </td>
              <td className={td}>{money(r.amount, locale)}</td>
              <td className={td}>{t(`method.${r.method}`)}</td>
              <td className={td}>{r.reference ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </TableCard>
    </>
  );
}
