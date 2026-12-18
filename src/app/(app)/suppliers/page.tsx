import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth';
import { getT } from '@/lib/i18n/server';
import { money } from '@/lib/format';
import { Card, EmptyRow, ErrorBanner, PageHeader, TableCard } from '@/components/ui';
import { btnPrimary, input, label, td, th } from '@/components/styles';
import { createSupplier } from '@/actions/master';

export default async function SuppliersPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;
  await requireRole('admin');
  const { t, locale } = await getT();
  const supabase = await createClient();
  const [{ data }, { data: balances }] = await Promise.all([
    supabase.from('suppliers').select('*').order('name'),
    supabase.from('supplier_balances').select('supplier_id, owed'),
  ]);
  const owed = new Map((balances ?? []).map((b) => [b.supplier_id as string, Number(b.owed)]));

  return (
    <>
      <PageHeader title={t('master.suppliersTitle')} />
      <ErrorBanner message={sp.error ? t(sp.error) : undefined} />
      <TableCard>
        <thead className="bg-slate-50">
          <tr>
            <th className={th}>{t('common.name')}</th>
            <th className={th}>{t('common.country')}</th>
            <th className={th}>{t('common.email')}</th>
            <th className={th}>{t('common.paymentTerms')}</th>
            <th className={th}>{t('common.owed')}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {(data ?? []).length === 0 && <EmptyRow colSpan={5} text={t('common.empty')} />}
          {(data ?? []).map((s) => (
            <tr key={s.id}>
              <td className={td + ' font-medium'}>{s.name}</td>
              <td className={td}>{s.country ?? '—'}</td>
              <td className={td}>{s.email ?? '—'}</td>
              <td className={td}>{s.payment_terms_days}</td>
              <td className={td}>{money(owed.get(s.id) ?? 0, locale)}</td>
            </tr>
          ))}
        </tbody>
      </TableCard>

      <Card className="mt-8 p-5">
        <h2 className="mb-3 text-sm font-semibold text-slate-700">{t('master.addSupplier')}</h2>
        <form action={createSupplier} className="grid gap-3 md:grid-cols-3">
          <div>
            <label className={label}>{t('common.name')}</label>
            <input name="name" required className={input} />
          </div>
          <div>
            <label className={label}>{t('common.country')}</label>
            <input name="country" className={input} />
          </div>
          <div>
            <label className={label}>{t('common.contact')}</label>
            <input name="contact_name" className={input} />
          </div>
          <div>
            <label className={label}>{t('common.email')}</label>
            <input name="email" type="email" className={input} />
          </div>
          <div>
            <label className={label}>{t('common.phone')}</label>
            <input name="phone" className={input} />
          </div>
          <div>
            <label className={label}>{t('common.paymentTerms')}</label>
            <input name="payment_terms_days" type="number" min="0" defaultValue={30} className={input} />
          </div>
          <div className="md:col-span-3">
            <button className={btnPrimary}>{t('common.add')}</button>
          </div>
        </form>
      </Card>
    </>
  );
}
