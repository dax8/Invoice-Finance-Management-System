import Link from 'next/link';
import { Plus } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { getProfile } from '@/lib/auth';
import { getT } from '@/lib/i18n/server';
import { fmtDate, money } from '@/lib/format';
import { EmptyRow, PageHeader, StatusBadge, TableCard } from '@/components/ui';
import { btnPrimary, td, th } from '@/components/styles';

interface Row {
  id: string;
  number: string;
  status: string;
  order_date: string;
  total: number;
  customers: { name: string } | null;
}

export default async function SalesOrdersPage() {
  const profile = await getProfile();
  if (profile.role === 'supplier') return null;
  const { t, locale } = await getT();
  const supabase = await createClient();
  const { data } = await supabase
    .from('sales_orders')
    .select('id, number, status, order_date, total, customers(name)')
    .order('created_at', { ascending: false });
  const rows = (data ?? []) as unknown as Row[];
  const isAdmin = profile.role === 'admin';

  return (
    <>
      <PageHeader
        title={isAdmin ? t('sales.title') : t('sales.myTitle')}
        subtitle={isAdmin ? t('sales.subtitle') : undefined}
        actions={
          <Link href="/sales-orders/new" className={btnPrimary}>
            <Plus size={16} /> {t('sales.new')}
          </Link>
        }
      />
      <TableCard>
        <thead className="bg-slate-50">
          <tr>
            <th className={th}>{t('common.number')}</th>
            {isAdmin && <th className={th}>{t('common.customer')}</th>}
            <th className={th}>{t('common.orderDate')}</th>
            <th className={th}>{t('common.total')}</th>
            <th className={th}>{t('common.status')}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.length === 0 && <EmptyRow colSpan={5} text={t('common.empty')} />}
          {rows.map((r) => (
            <tr key={r.id} className="hover:bg-slate-50">
              <td className={td + ' font-medium'}>
                <Link href={`/sales-orders/${r.id}`} className="text-brand-700 hover:underline">
                  {r.number}
                </Link>
              </td>
              {isAdmin && <td className={td}>{r.customers?.name}</td>}
              <td className={td}>{fmtDate(r.order_date, locale)}</td>
              <td className={td}>{money(r.total, locale)}</td>
              <td className={td}>
                <StatusBadge status={r.status} label={t(`status.${r.status}`)} />
              </td>
            </tr>
          ))}
        </tbody>
      </TableCard>
    </>
  );
}
