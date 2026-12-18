import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth';
import { getT } from '@/lib/i18n/server';
import { money, sum } from '@/lib/format';
import { PageHeader, StatCard, TableCard } from '@/components/ui';
import { BalanceBars } from '@/components/FinanceCharts';
import { COLORS } from '@/components/charts';
import { td, th } from '@/components/styles';

export default async function DebtsPage() {
  await requireRole('admin');
  const { t, locale } = await getT();
  const supabase = await createClient();
  const [{ data: customers }, { data: suppliers }] = await Promise.all([
    supabase.from('customer_balances').select('*').order('name'),
    supabase.from('supplier_balances').select('*').order('name'),
  ]);

  const receivable = sum(customers, (r) => r.outstanding);
  const payable = sum(suppliers, (r) => r.owed);

  return (
    <>
      <PageHeader title={t('debts.title')} subtitle={t('debts.subtitle')} />
      <div className="mb-8 grid gap-4 md:grid-cols-3">
        <StatCard label={t('dash.receivables')} value={money(receivable, locale)} tone="green" />
        <StatCard label={t('dash.payables')} value={money(payable, locale)} tone="orange" />
        <StatCard label={t('common.balance')} value={money(receivable - payable, locale)} tone="brand" />
      </div>

      <div className="mb-8 grid gap-6 xl:grid-cols-2">
        <BalanceBars
          title={t('chart.customerBalances')}
          legend={[
            { name: t('status.paid'), color: COLORS.paid },
            { name: t('chart.notDue'), color: COLORS.open },
            { name: t('common.overdue'), color: COLORS.overdue },
          ]}
          rows={(customers ?? []).map((c) => ({
            label: c.name as string,
            parts: [
              { value: Number(c.paid), color: COLORS.paid, title: t('status.paid') },
              { value: Number(c.outstanding) - Number(c.overdue), color: COLORS.open, title: t('chart.notDue') },
              { value: Number(c.overdue), color: COLORS.overdue, title: t('common.overdue') },
            ],
          }))}
        />
        <BalanceBars
          title={t('chart.supplierBalances')}
          legend={[
            { name: t('common.paid'), color: COLORS.paid },
            { name: t('common.owed'), color: COLORS.overdue },
          ]}
          rows={(suppliers ?? []).map((s) => ({
            label: s.name as string,
            parts: [
              { value: Number(s.paid), color: COLORS.paid, title: t('common.paid') },
              { value: Number(s.owed), color: COLORS.overdue, title: t('common.owed') },
            ],
          }))}
        />
      </div>

      <h2 className="mb-2 text-sm font-semibold text-slate-700">{t('debts.customers')}</h2>
      <TableCard>
        <thead className="bg-slate-50">
          <tr>
            <th className={th}>{t('common.customer')}</th>
            <th className={th}>{t('common.invoiced')}</th>
            <th className={th}>{t('common.paid')}</th>
            <th className={th}>{t('common.outstanding')}</th>
            <th className={th}>{t('common.overdue')}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {(customers ?? []).map((c) => (
            <tr key={c.customer_id}>
              <td className={td + ' font-medium'}>{c.name}</td>
              <td className={td}>{money(c.invoiced, locale)}</td>
              <td className={td}>{money(c.paid, locale)}</td>
              <td className={td}>{money(c.outstanding, locale)}</td>
              <td className={td + (Number(c.overdue) > 0 ? ' font-medium text-red-600' : '')}>{money(c.overdue, locale)}</td>
            </tr>
          ))}
        </tbody>
      </TableCard>

      <h2 className="mb-2 mt-8 text-sm font-semibold text-slate-700">{t('debts.suppliers')}</h2>
      <TableCard>
        <thead className="bg-slate-50">
          <tr>
            <th className={th}>{t('common.supplier')}</th>
            <th className={th}>{t('common.ordered')}</th>
            <th className={th}>{t('common.paid')}</th>
            <th className={th}>{t('common.owed')}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {(suppliers ?? []).map((s) => (
            <tr key={s.supplier_id}>
              <td className={td + ' font-medium'}>{s.name}</td>
              <td className={td}>{money(s.ordered, locale)}</td>
              <td className={td}>{money(s.paid, locale)}</td>
              <td className={td}>{money(s.owed, locale)}</td>
            </tr>
          ))}
        </tbody>
      </TableCard>
    </>
  );
}
