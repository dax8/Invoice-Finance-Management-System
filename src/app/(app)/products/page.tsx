import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { getProfile } from '@/lib/auth';
import { getT } from '@/lib/i18n/server';
import { money } from '@/lib/format';
import { Card, EmptyRow, ErrorBanner, PageHeader, TableCard } from '@/components/ui';
import { btnPrimary, btnSecondary, input, label, td, th } from '@/components/styles';
import { createProduct } from '@/actions/master';

const CATEGORIES = ['air_conditioner', 'television', 'refrigerator'] as const;

export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;
  const profile = await getProfile();
  const { t, locale } = await getT();
  const supabase = await createClient();

  // Customers: catalog without purchase prices.
  if (profile.role === 'customer') {
    const { data } = await supabase.from('product_catalog').select('*').order('category').order('sku');
    const rows = data ?? [];
    return (
      <>
        <PageHeader title={t('master.catalogTitle')} subtitle={t('master.catalogSubtitle')} />
        <TableCard>
          <thead className="bg-slate-50">
            <tr>
              <th className={th}>{t('common.sku')}</th>
              <th className={th}>{t('common.product')}</th>
              <th className={th}>{t('common.category')}</th>
              <th className={th}>{t('common.salePrice')}</th>
              <th className={th}>{t('common.stock')}</th>
              <th className={th} />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.length === 0 && <EmptyRow colSpan={6} text={t('common.empty')} />}
            {rows.map((p) => (
              <tr key={p.id}>
                <td className={td + ' font-medium'}>{p.sku}</td>
                <td className={td}>{p.name}</td>
                <td className={td}>{t(`category.${p.category}`)}</td>
                <td className={td}>{money(p.sale_price, locale)}</td>
                <td className={td}>{p.stock_qty}</td>
                <td className={td}>
                  <Link href={`/sales-orders/new?product=${p.id}`} className={btnSecondary}>
                    {t('master.orderThis')}
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </TableCard>
      </>
    );
  }

  if (profile.role !== 'admin') return null;

  const [{ data: products }, { data: suppliers }] = await Promise.all([
    supabase.from('products').select('*, suppliers(name)').order('category').order('sku'),
    supabase.from('suppliers').select('id, name').order('name'),
  ]);
  const rows = (products ?? []) as unknown as {
    id: string;
    sku: string;
    name: string;
    category: string;
    purchase_price: number;
    sale_price: number;
    stock_qty: number;
    suppliers: { name: string } | null;
  }[];

  return (
    <>
      <PageHeader title={t('master.productsTitle')} />
      <ErrorBanner message={sp.error ? t(sp.error) : undefined} />
      <TableCard>
        <thead className="bg-slate-50">
          <tr>
            <th className={th}>{t('common.sku')}</th>
            <th className={th}>{t('common.product')}</th>
            <th className={th}>{t('common.brand')}</th>
            <th className={th}>{t('common.category')}</th>
            <th className={th}>{t('common.purchasePrice')}</th>
            <th className={th}>{t('common.salePrice')}</th>
            <th className={th}>{t('common.stock')}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.length === 0 && <EmptyRow colSpan={7} text={t('common.empty')} />}
          {rows.map((p) => (
            <tr key={p.id}>
              <td className={td + ' font-medium'}>{p.sku}</td>
              <td className={td}>{p.name}</td>
              <td className={td}>{p.suppliers?.name}</td>
              <td className={td}>{t(`category.${p.category}`)}</td>
              <td className={td}>{money(p.purchase_price, locale)}</td>
              <td className={td}>{money(p.sale_price, locale)}</td>
              <td className={td}>{p.stock_qty}</td>
            </tr>
          ))}
        </tbody>
      </TableCard>

      <Card className="mt-8 p-5">
        <h2 className="mb-3 text-sm font-semibold text-slate-700">{t('master.addProduct')}</h2>
        <form action={createProduct} className="grid gap-3 md:grid-cols-6">
          <div>
            <label className={label}>{t('common.sku')}</label>
            <input name="sku" required className={input} />
          </div>
          <div className="md:col-span-2">
            <label className={label}>{t('common.name')}</label>
            <input name="name" required className={input} />
          </div>
          <div>
            <label className={label}>{t('common.supplier')}</label>
            <select name="supplier_id" required className={input}>
              {(suppliers ?? []).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={label}>{t('common.category')}</label>
            <select name="category" className={input}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {t(`category.${c}`)}
                </option>
              ))}
            </select>
          </div>
          <div />
          <div>
            <label className={label}>{t('common.purchasePrice')}</label>
            <input name="purchase_price" type="number" step="0.01" min="0" required className={input} />
          </div>
          <div>
            <label className={label}>{t('common.salePrice')}</label>
            <input name="sale_price" type="number" step="0.01" min="0" required className={input} />
          </div>
          <div className="flex items-end">
            <button className={btnPrimary + ' w-full'}>{t('common.add')}</button>
          </div>
        </form>
      </Card>
    </>
  );
}
