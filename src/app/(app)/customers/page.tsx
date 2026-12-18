import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth';
import { getT } from '@/lib/i18n/server';
import { money } from '@/lib/format';
import { Card, EmptyRow, ErrorBanner, PageHeader, TableCard } from '@/components/ui';
import { btnPrimary, input, label, td, th } from '@/components/styles';
import { createCustomer } from '@/actions/master';

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;
  await requireRole('admin');
  const { t, locale } = await getT();
  const supabase = await createClient();
  const [{ data }, { data: balances }] = await Promise.all([
    supabase.from('customers').select('*').order('name'),
    supabase.from('customer_balances').select('customer_id, outstanding'),
  ]);
  const owed = new Map((balances ?? []).map((b) => [b.customer_id as string, Number(b.outstanding)]));

  return (
    <>
      <PageHeader title={t('master.customersTitle')} />
      <ErrorBanner message={sp.error ? t(sp.error) : undefined} />
      <TableCard>
        <thead className="bg-slate-50">
          <tr>
            <th className={th}>{t('common.name')}</th>
            <th className={th}>{t('common.city')}</th>
            <th className={th}>{t('common.email')}</th>
            <th className={th}>{t('common.paymentTerms')}</th>
            <th className={th}>{t('common.creditLimit')}</th>
            <th className={th}>{t('common.outstanding')}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {(data ?? []).length === 0 && <EmptyRow colSpan={6} text={t('common.empty')} />}
          {(data ?? []).map((c) => (
            <tr key={c.id}>
              <td className={td + ' font-medium'}>{c.name}</td>
              <td className={td}>{c.city ?? '—'}</td>
              <td className={td}>{c.email ?? '—'}</td>
              <td className={td}>{c.payment_terms_days}</td>
              <td className={td}>{money(c.credit_limit, locale)}</td>
              <td className={td}>{money(owed.get(c.id) ?? 0, locale)}</td>
            </tr>
          ))}
        </tbody>
      </TableCard>

      <Card className="mt-8 p-5">
        <h2 className="mb-3 text-sm font-semibold text-slate-700">{t('master.addCustomer')}</h2>
        <form action={createCustomer} className="grid gap-3 md:grid-cols-4">
          <div>
            <label className={label}>{t('common.name')}</label>
            <input name="name" required className={input} />
          </div>
          <div>
            <label className={label}>{t('common.taxId')}</label>
            <input name="tax_id" className={input} />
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
            <label className={label}>{t('common.address')}</label>
            <input name="address" className={input} />
          </div>
          <div>
            <label className={label}>{t('common.city')}</label>
            <input name="city" className={input} />
          </div>
          <div>
            <label className={label}>{t('common.paymentTerms')}</label>
            <input name="payment_terms_days" type="number" min="0" defaultValue={30} className={input} />
          </div>
          <div>
            <label className={label}>{t('common.creditLimit')}</label>
            <input name="credit_limit" type="number" min="0" step="0.01" defaultValue={0} className={input} />
          </div>
          <div className="md:col-span-4">
            <button className={btnPrimary}>{t('common.add')}</button>
          </div>
        </form>
      </Card>
    </>
  );
}
