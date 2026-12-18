'use client';

import { useActionState, useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useI18n } from '@/lib/i18n/client';
import { money } from '@/lib/format';
import type { FormState } from '@/lib/types';
import { btnPrimary, btnSecondary, input, label as labelCls } from '@/components/styles';

export interface OrderProduct {
  id: string;
  name: string;
  sku: string;
  price: number;
  partyId?: string | null;
  /** Supplier/brand name, used by the brand-then-product picker. */
  brand?: string | null;
}

interface Line {
  key: number;
  brand: string;
  productId: string;
  quantity: number;
  unitPrice: number;
}

interface Props {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  products: OrderProduct[];
  /** Suppliers (purchase) or customers (sales, admin only). Omit when the party is implicit. */
  parties?: { id: string; name: string }[];
  partyLabel?: string;
  /** Purchase orders: only show products of the chosen supplier. */
  filterByParty?: boolean;
  canEditPrice: boolean;
  /** Purchase orders: offer "save as draft" and "create and send". */
  withIntent?: boolean;
  withExpectedDate?: boolean;
  submitLabel?: string;
  hint?: string;
  initialProductId?: string;
  /** Sales orders: pick the supplier first, then one of its products, on every line. */
  groupByBrand?: boolean;
}

export function OrderForm({
  action,
  products,
  parties,
  partyLabel,
  filterByParty,
  canEditPrice,
  withIntent,
  withExpectedDate,
  submitLabel,
  hint,
  initialProductId,
  groupByBrand,
}: Props) {
  const { t, locale } = useI18n();
  const [state, formAction, pending] = useActionState(action, {});
  const [partyId, setPartyId] = useState(parties?.[0]?.id ?? '');
  const [lines, setLines] = useState<Line[]>(() => {
    const p = products.find((x) => x.id === initialProductId);
    return p ? [{ key: 1, brand: p.brand ?? '', productId: p.id, quantity: 1, unitPrice: p.price }] : [];
  });
  const [nextKey, setNextKey] = useState(2);

  const available = useMemo(
    () => (filterByParty ? products.filter((p) => p.partyId === partyId) : products),
    [products, partyId, filterByParty],
  );

  const brands = useMemo(
    () => Array.from(new Set(available.map((p) => p.brand).filter((b): b is string => !!b))).sort(),
    [available],
  );
  const forBrand = (brand: string) => (groupByBrand && brand ? available.filter((p) => p.brand === brand) : available);

  const total = lines.reduce((acc, l) => acc + l.quantity * l.unitPrice, 0);

  function addLine() {
    const brand = groupByBrand ? (brands[0] ?? '') : '';
    const first = forBrand(brand)[0];
    if (!first) return;
    setLines((ls) => [...ls, { key: nextKey, brand, productId: first.id, quantity: 1, unitPrice: first.price }]);
    setNextKey((k) => k + 1);
  }

  function update(key: number, patch: Partial<Line>) {
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  }

  function changeProduct(key: number, productId: string) {
    const p = products.find((x) => x.id === productId);
    update(key, { productId, unitPrice: p?.price ?? 0 });
  }

  function changeBrand(key: number, brand: string) {
    const first = forBrand(brand)[0];
    update(key, { brand, productId: first?.id ?? '', unitPrice: first?.price ?? 0 });
  }

  function changeParty(id: string) {
    setPartyId(id);
    setLines([]); // products belong to a supplier, so start over
  }

  const payload = JSON.stringify(
    lines.map((l) => ({ productId: l.productId, quantity: l.quantity, unitPrice: l.unitPrice })),
  );

  return (
    <form action={formAction} className="space-y-6">
      <div className="grid gap-4 md:grid-cols-3">
        {parties && (
          <div>
            <label className={labelCls}>{partyLabel}</label>
            <select
              name="party_id"
              value={partyId}
              onChange={(e) => changeParty(e.target.value)}
              className={input}
              required
            >
              {parties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        )}
        {withExpectedDate && (
          <div>
            <label className={labelCls}>{t('common.expectedDate')}</label>
            <input type="date" name="expected_date" className={input} />
          </div>
        )}
        <div className={parties ? '' : 'md:col-span-2'}>
          <label className={labelCls}>{t('common.notes')}</label>
          <input name="notes" className={input} />
        </div>
      </div>

      <input type="hidden" name="items" value={payload} />

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-700">{t('common.items')}</h2>
          {hint && <span className="text-xs text-slate-400">{hint}</span>}
        </div>

        {lines.map((l) => (
          <div key={l.key} className="grid grid-cols-12 items-end gap-3 rounded-xl border border-slate-200 bg-white p-3">
            {groupByBrand && (
              <div className="col-span-12 md:col-span-3">
                <label className={labelCls}>{t('common.supplier')}</label>
                <select value={l.brand} onChange={(e) => changeBrand(l.key, e.target.value)} className={input}>
                  {brands.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className={groupByBrand ? 'col-span-12 md:col-span-4' : 'col-span-12 md:col-span-6'}>
              <label className={labelCls}>{t('common.product')}</label>
              <select value={l.productId} onChange={(e) => changeProduct(l.key, e.target.value)} className={input}>
                {forBrand(l.brand).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.sku} – {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-span-4 md:col-span-2">
              <label className={labelCls}>{t('common.quantity')}</label>
              <input
                type="number"
                min={1}
                step={1}
                value={l.quantity}
                onChange={(e) => update(l.key, { quantity: Math.max(1, Number(e.target.value) || 1) })}
                className={input}
              />
            </div>
            <div className={groupByBrand ? 'col-span-5 md:col-span-2' : 'col-span-5 md:col-span-3'}>
              <label className={labelCls}>{t('common.unitPrice')}</label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={l.unitPrice}
                readOnly={!canEditPrice}
                onChange={(e) => update(l.key, { unitPrice: Number(e.target.value) || 0 })}
                className={input + (canEditPrice ? '' : ' bg-slate-50 text-slate-500')}
              />
            </div>
            <div className="col-span-3 flex justify-end md:col-span-1">
              <button
                type="button"
                aria-label={t('common.remove')}
                onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}
                className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"
              >
                <Trash2 size={18} />
              </button>
            </div>
          </div>
        ))}

        <button type="button" onClick={addLine} disabled={available.length === 0} className={btnSecondary}>
          <Plus size={16} /> {t('common.add')}
        </button>
      </div>

      <div className="flex items-center justify-between border-t border-slate-200 pt-4">
        <div className="text-sm text-slate-500">
          {t('common.total')}: <span className="text-lg font-semibold text-slate-900">{money(total, locale)}</span>
          {!canEditPrice && <span className="ml-2 text-xs">({t('sales.priceHint')})</span>}
        </div>
        <div className="flex items-center gap-2">
          {withIntent ? (
            <>
              <button type="submit" name="intent" value="draft" disabled={pending} className={btnSecondary}>
                {t('po.saveDraft')}
              </button>
              <button type="submit" name="intent" value="send" disabled={pending} className={btnPrimary}>
                {t('po.createSend')}
              </button>
            </>
          ) : (
            <button type="submit" disabled={pending} className={btnPrimary}>
              {submitLabel ?? t('common.create')}
            </button>
          )}
        </div>
      </div>

      {state.error && <p className="text-sm text-red-600">{t(state.error)}</p>}
    </form>
  );
}
