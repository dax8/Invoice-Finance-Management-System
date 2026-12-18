import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getProfile } from '@/lib/auth';
import { getT } from '@/lib/i18n/server';
import { fmtDate, money, sum } from '@/lib/format';
import type { PurchaseOrderRow } from '@/lib/types';
import { Card, ErrorBanner, PageHeader, StatusBadge, TableCard } from '@/components/ui';
import { btnDanger, btnPrimary, btnSecondary, td, th } from '@/components/styles';
import { PaymentForm } from '@/components/PaymentForm';
import { ShipmentForm, type ShipmentValues } from '@/components/ShipmentForm';
import { recordSupplierPayment, saveShipment, setPoStatus } from '@/actions/purchase';

const FLOW = ['draft', 'ordered', 'confirmed', 'shipped', 'in_customs', 'received'];

export default async function PurchaseOrderDetail({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const profile = await getProfile();
  if (profile.role === 'customer') notFound();
  const { t, locale } = await getT();
  const supabase = await createClient();

  const { data } = await supabase.from('purchase_order_overview').select('*').eq('id', id).maybeSingle();
  if (!data) notFound();
  const po = data as PurchaseOrderRow;

  const [{ data: items }, { data: shipments }, { data: payments }] = await Promise.all([
    supabase.from('purchase_order_items').select('id, quantity, unit_price, line_total, products(name, sku)').eq('purchase_order_id', id),
    supabase.from('shipments').select('*').eq('purchase_order_id', id).order('created_at'),
    supabase.from('supplier_payments').select('*').eq('purchase_order_id', id).order('paid_at', { ascending: false }),
  ]);
  const lines = (items ?? []) as unknown as {
    id: string;
    quantity: number;
    unit_price: number;
    line_total: number;
    products: { name: string; sku: string } | null;
  }[];
  const ships = (shipments ?? []) as (ShipmentValues & { id: string })[];
  const isAdmin = profile.role === 'admin';

  // Next step in the import process. Suppliers may only confirm and ship.
  const idx = FLOW.indexOf(po.status);
  let next: string | null = idx >= 0 && idx < FLOW.length - 1 ? FLOW[idx + 1] : null;
  if (!isAdmin) next = po.status === 'ordered' ? 'confirmed' : po.status === 'confirmed' ? 'shipped' : null;
  const canCancel = isAdmin && !['received', 'cancelled'].includes(po.status);
  const canShip = ['confirmed', 'shipped', 'in_customs', 'received'].includes(po.status);
  const importCosts = sum(ships, (s) => (s.freight_cost ?? 0) + (s.customs_cost ?? 0));

  return (
    <>
      <PageHeader
        title={`${t('po.detail')} ${po.number}`}
        subtitle={`${po.supplier_name} · ${fmtDate(po.order_date, locale)}`}
        actions={
          <>
            <StatusBadge status={po.status} label={t(`status.${po.status}`)} />
            <Link href="/purchase-orders" className={btnSecondary}>
              {t('common.back')}
            </Link>
          </>
        }
      />
      <ErrorBanner message={sp.error ? t(sp.error) : undefined} />

      {/* process tracker */}
      <Card className="mb-6 p-4">
        <ol className="flex flex-wrap items-center gap-2 text-xs">
          {FLOW.map((s, i) => (
            <li key={s} className="flex items-center gap-2">
              <span
                className={
                  'rounded-full px-3 py-1 font-medium ' +
                  (i <= idx ? 'bg-brand-500 text-white' : 'bg-slate-100 text-slate-500')
                }
              >
                {t(`status.${s}`)}
              </span>
              {i < FLOW.length - 1 && <span className="text-slate-300">›</span>}
            </li>
          ))}
        </ol>
        <div className="mt-4 flex gap-2">
          {next && (
            <form action={setPoStatus}>
              <input type="hidden" name="id" value={id} />
              <input type="hidden" name="status" value={next} />
              <button className={btnPrimary}>{t(`action.setStatus.${next}`)}</button>
            </form>
          )}
          {canCancel && (
            <form action={setPoStatus}>
              <input type="hidden" name="id" value={id} />
              <input type="hidden" name="status" value="cancelled" />
              <button className={btnDanger}>{t('action.setStatus.cancelled')}</button>
            </form>
          )}
        </div>
      </Card>

      <div className="mb-6 grid gap-4 md:grid-cols-4">
        <Card className="p-4">
          <div className="text-xs text-slate-500">{t('common.total')}</div>
          <div className="font-semibold">{money(po.total, locale)}</div>
        </Card>
        {isAdmin && (
          <>
            <Card className="p-4">
              <div className="text-xs text-slate-500">{t('common.paid')}</div>
              <div className="font-semibold">{money(po.paid, locale)}</div>
            </Card>
            <Card className="p-4">
              <div className="text-xs text-slate-500">{t('common.owed')}</div>
              <div className="font-semibold">{money(po.balance, locale)}</div>
            </Card>
            <Card className="p-4">
              <div className="text-xs text-slate-500">{t('shipment.landed')}</div>
              <div className="font-semibold">{money(importCosts, locale)}</div>
            </Card>
          </>
        )}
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
              <td className={td}>
                {l.products?.sku} – {l.products?.name}
              </td>
              <td className={td}>{l.quantity}</td>
              <td className={td}>{money(l.unit_price, locale)}</td>
              <td className={td}>{money(l.line_total, locale)}</td>
            </tr>
          ))}
        </tbody>
      </TableCard>

      {/* shipments */}
      <h2 className="mb-2 mt-8 text-sm font-semibold text-slate-700">{t('shipment.title')}</h2>
      <div className="space-y-3">
        {ships.map((s) => (
          <Card key={s.id} className="p-4">
            <details>
              <summary className="flex cursor-pointer flex-wrap items-center gap-3 text-sm">
                <StatusBadge status={s.status ?? 'preparing'} label={t(`status.${s.status ?? 'preparing'}`)} />
                <span className="font-medium">{s.carrier ?? '—'}</span>
                <span className="text-slate-500">{s.container_no ?? s.tracking_number ?? ''}</span>
                <span className="text-slate-400">ETA {fmtDate(s.eta, locale)}</span>
                {isAdmin && (
                  <span className="ml-auto text-slate-500">
                    {money((s.freight_cost ?? 0) + (s.customs_cost ?? 0), locale)}
                  </span>
                )}
              </summary>
              <div className="mt-4">
                <ShipmentForm action={saveShipment} poId={id} values={s} canEditCosts={isAdmin} t={t} />
              </div>
            </details>
          </Card>
        ))}
        {canShip && (
          <Card className="p-4">
            <h3 className="mb-3 text-sm font-medium text-slate-600">{t('shipment.add')}</h3>
            <ShipmentForm action={saveShipment} poId={id} canEditCosts={isAdmin} t={t} />
          </Card>
        )}
        {ships.length === 0 && !canShip && <p className="text-sm text-slate-400">{t('common.empty')}</p>}
      </div>

      {/* payments */}
      <h2 className="mb-2 mt-8 text-sm font-semibold text-slate-700">{t('pay.supplierTitle')}</h2>
      <TableCard>
        <thead className="bg-slate-50">
          <tr>
            <th className={th}>{t('common.paidAt')}</th>
            <th className={th}>{t('common.amount')}</th>
            <th className={th}>{t('common.method')}</th>
            <th className={th}>{t('common.reference')}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {(payments ?? []).length === 0 && (
            <tr>
              <td colSpan={4} className="px-4 py-6 text-center text-sm text-slate-400">
                {t('common.empty')}
              </td>
            </tr>
          )}
          {(payments ?? []).map((p) => (
            <tr key={p.id}>
              <td className={td}>{fmtDate(p.paid_at, locale)}</td>
              <td className={td}>{money(p.amount, locale)}</td>
              <td className={td}>{t(`method.${p.method}`)}</td>
              <td className={td}>{p.reference ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </TableCard>

      {isAdmin && po.balance > 0 && !['draft', 'cancelled'].includes(po.status) && (
        <Card className="mt-6 p-5">
          <h3 className="mb-3 text-sm font-semibold text-slate-700">{t('pay.record')}</h3>
          <PaymentForm
            action={recordSupplierPayment}
            hiddenName="purchase_order_id"
            hiddenValue={id}
            submitLabel={t('pay.record')}
            defaultAmount={Number(po.balance)}
            t={t}
          />
        </Card>
      )}
    </>
  );
}
