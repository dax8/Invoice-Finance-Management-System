import Link from 'next/link';
import { Plus } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { getProfile } from '@/lib/auth';
import { getT } from '@/lib/i18n/server';
import { fmtDate, money } from '@/lib/format';
import type { PurchaseOrderRow } from '@/lib/types';
import { EmptyRow, PageHeader, StatusBadge, TableCard } from '@/components/ui';
import { btnPrimary, td, th } from '@/components/styles';

export default async function PurchaseOrdersPage() {
  const profile = await getProfile();
  const { t, locale } = await getT();
  const supabase = await createClient();
  const { data } = await supabase.from('purchase_order_overview').select('*').order('created_at', { ascending: false });
  const rows = (data ?? []) as PurchaseOrderRow[];

  return (
    <>
      <PageHeader
        title={t('po.title')}
        subtitle={t('po.subtitle')}
        actions={
          profile.role === 'admin' && (
            <Link href="/purchase-orders/new" className={btnPrimary}>
              <Plus size={16} /> {t('po.new')}
            </Link>
          )
        }
      />
      <TableCard>
        <thead className="bg-slate-50">
          <tr>
            <th className={th}>{t('common.number')}</th>
            {profile.role === 'admin' && <th className={th}>{t('common.supplier')}</th>}
            <th className={th}>{t('common.orderDate')}</th>
            <th className={th}>{t('common.expectedDate')}</th>
            <th className={th}>{t('common.total')}</th>
            <th className={th}>{t('common.paid')}</th>
            <th className={th}>{t('common.status')}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.length === 0 && <EmptyRow colSpan={7} text={t('common.empty')} />}
          {rows.map((r) => (
            <tr key={r.id} className="hover:bg-slate-50">
              <td className={td + ' font-medium'}>
                <Link href={`/purchase-orders/${r.id}`} className="text-brand-700 hover:underline">
                  {r.number}
                </Link>
              </td>
              {profile.role === 'admin' && <td className={td}>{r.supplier_name}</td>}
              <td className={td}>{fmtDate(r.order_date, locale)}</td>
              <td className={td}>{fmtDate(r.expected_date, locale)}</td>
              <td className={td}>{money(r.total, locale)}</td>
              <td className={td}>{money(r.paid, locale)}</td>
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
