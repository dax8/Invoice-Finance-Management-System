import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { getProfile } from '@/lib/auth';
import { getT } from '@/lib/i18n/server';
import { fmtDate, money } from '@/lib/format';
import { EmptyRow, PageHeader, StatusBadge, TableCard } from '@/components/ui';
import { td, th } from '@/components/styles';

interface Row {
  id: string;
  status: string;
  carrier: string | null;
  container_no: string | null;
  etd: string | null;
  eta: string | null;
  freight_cost: number;
  customs_cost: number;
  purchase_order_id: string;
  purchase_orders: { number: string; suppliers: { name: string } | null } | null;
}

export default async function ShipmentsPage() {
  const profile = await getProfile();
  if (profile.role === 'customer') return null;
  const { t, locale } = await getT();
  const supabase = await createClient();
  const { data } = await supabase
    .from('shipments')
    .select('*, purchase_orders(number, suppliers(name))')
    .order('eta', { ascending: true, nullsFirst: false });
  const rows = (data ?? []) as unknown as Row[];
  const isAdmin = profile.role === 'admin';

  return (
    <>
      <PageHeader title={t('shipment.title')} subtitle={t('shipment.subtitle')} />
      <TableCard>
        <thead className="bg-slate-50">
          <tr>
            <th className={th}>{t('common.order')}</th>
            <th className={th}>{t('common.supplier')}</th>
            <th className={th}>{t('shipment.carrier')}</th>
            <th className={th}>{t('shipment.container')}</th>
            <th className={th}>{t('shipment.etd')}</th>
            <th className={th}>{t('shipment.eta')}</th>
            {isAdmin && <th className={th}>{t('shipment.landed')}</th>}
            <th className={th}>{t('common.status')}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.length === 0 && <EmptyRow colSpan={8} text={t('common.empty')} />}
          {rows.map((r) => (
            <tr key={r.id} className="hover:bg-slate-50">
              <td className={td + ' font-medium'}>
                <Link href={`/purchase-orders/${r.purchase_order_id}`} className="text-brand-700 hover:underline">
                  {r.purchase_orders?.number}
                </Link>
              </td>
              <td className={td}>{r.purchase_orders?.suppliers?.name}</td>
              <td className={td}>{r.carrier ?? '—'}</td>
              <td className={td}>{r.container_no ?? '—'}</td>
              <td className={td}>{fmtDate(r.etd, locale)}</td>
              <td className={td}>{fmtDate(r.eta, locale)}</td>
              {isAdmin && <td className={td}>{money(Number(r.freight_cost) + Number(r.customs_cost), locale)}</td>}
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
