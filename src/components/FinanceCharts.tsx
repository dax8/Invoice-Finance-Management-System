import { getT } from '@/lib/i18n/server';
import { money } from '@/lib/format';
import { ChartCard, COLORS, Donut, GroupedBars, HBars, Legend } from '@/components/charts';
import {
  agingBuckets,
  lastMonths,
  monthKey,
  perMonth,
  sumBy,
  type InvoiceStat,
  type OrderStat,
  type PaymentStat,
} from '@/lib/stats';

export async function InvoicedVsCollected({
  invoices,
  payments,
  className,
}: {
  invoices: InvoiceStat[];
  payments: PaymentStat[];
  className?: string;
}) {
  const { t, locale } = await getT();
  const months = lastMonths(6, locale);
  const invoiced = perMonth(sumBy(invoices, (i) => monthKey(i.issue_date), (i) => Number(i.total)), months);
  const collected = perMonth(
    sumBy(payments.filter((p) => p.confirmed), (p) => monthKey(p.paid_at), (p) => Number(p.amount)),
    months,
  );
  return (
    <ChartCard title={t('chart.invoicedVsCollected')} className={className}>
      <GroupedBars
        data={months.map((m, i) => ({ label: m.label, values: [invoiced[i], collected[i]] }))}
        series={[
          { name: t('chart.invoiced'), color: COLORS.brand },
          { name: t('chart.collected'), color: COLORS.paid },
        ]}
        formatValue={(n) => money(n, locale)}
      />
    </ChartCard>
  );
}

export async function InvoiceStatusDonut({ invoices, className }: { invoices: InvoiceStat[]; className?: string }) {
  const { t } = await getT();
  const count = (s: string) => invoices.filter((i) => i.status === s).length;
  return (
    <ChartCard title={t('chart.statusSplit')} className={className}>
      <Donut
        centerValue={String(invoices.length)}
        centerLabel={t('chart.invoicesCount')}
        segments={[
          { label: t('status.paid'), value: count('paid'), color: COLORS.paid },
          { label: t('status.partial'), value: count('partial'), color: COLORS.partial },
          { label: t('status.unpaid'), value: count('unpaid'), color: COLORS.open },
          { label: t('status.overdue'), value: count('overdue'), color: COLORS.overdue },
        ]}
      />
    </ChartCard>
  );
}

export async function AgingChart({ invoices, className }: { invoices: InvoiceStat[]; className?: string }) {
  const { t, locale } = await getT();
  const [notDue, l1, l2, l3] = agingBuckets(invoices);
  return (
    <ChartCard title={t('chart.aging')} className={className}>
      <HBars
        formatValue={(n) => money(n, locale)}
        rows={[
          { label: t('chart.notDue'), parts: [{ value: notDue, color: COLORS.open }] },
          { label: t('chart.late1'), parts: [{ value: l1, color: COLORS.amber }] },
          { label: t('chart.late2'), parts: [{ value: l2, color: COLORS.overdue }] },
          { label: t('chart.late3'), parts: [{ value: l3, color: COLORS.late }] },
        ]}
      />
    </ChartCard>
  );
}

export async function OrderedVsPaid({ orders, className }: { orders: OrderStat[]; className?: string }) {
  const { t, locale } = await getT();
  const months = lastMonths(6, locale);
  const active = orders.filter((o) => o.status !== 'draft' && o.status !== 'cancelled');
  const ordered = perMonth(sumBy(active, (o) => monthKey(o.order_date), (o) => Number(o.total)), months);
  const paid = perMonth(sumBy(active, (o) => monthKey(o.order_date), (o) => Number(o.paid)), months);
  return (
    <ChartCard title={t('chart.orderedVsPaid')} className={className}>
      <GroupedBars
        data={months.map((m, i) => ({ label: m.label, values: [ordered[i], paid[i]] }))}
        series={[
          { name: t('chart.ordered'), color: COLORS.brand },
          { name: t('chart.paidOut'), color: COLORS.paid },
        ]}
        formatValue={(n) => money(n, locale)}
      />
    </ChartCard>
  );
}

export async function CustomerPaymentsChart({ payments }: { payments: PaymentStat[] }) {
  const { t, locale } = await getT();
  const months = lastMonths(6, locale);
  const by = (confirmed: boolean) =>
    perMonth(
      sumBy(payments.filter((p) => !!p.confirmed === confirmed), (p) => monthKey(p.paid_at), (p) => Number(p.amount)),
      months,
    );
  const confirmed = by(true);
  const reported = by(false);
  return (
    <ChartCard title={t('chart.collectedPerMonth')} className="mb-6">
      <GroupedBars
        data={months.map((m, i) => ({ label: m.label, values: [confirmed[i], reported[i]] }))}
        series={[
          { name: t('status.confirmedPayment'), color: COLORS.paid },
          { name: t('chart.reported'), color: COLORS.amber },
        ]}
        formatValue={(n) => money(n, locale)}
      />
    </ChartCard>
  );
}

export async function SupplierPaymentsChart({ payments }: { payments: PaymentStat[] }) {
  const { t, locale } = await getT();
  const months = lastMonths(6, locale);
  const paid = perMonth(sumBy(payments, (p) => monthKey(p.paid_at), (p) => Number(p.amount)), months);
  return (
    <ChartCard title={t('chart.paidPerMonth')} className="mb-6">
      <GroupedBars
        data={months.map((m, i) => ({ label: m.label, values: [paid[i]] }))}
        series={[{ name: t('chart.paidOut'), color: COLORS.brand }]}
        formatValue={(n) => money(n, locale)}
      />
    </ChartCard>
  );
}

export async function BalanceBars({
  title,
  rows,
  legend,
}: {
  title: string;
  rows: { label: string; parts: { value: number; color: string; title?: string }[] }[];
  legend: { name: string; color: string }[];
}) {
  const { locale } = await getT();
  return (
    <ChartCard title={title}>
      <HBars rows={rows} formatValue={(n) => money(n, locale)} />
      <Legend items={legend} />
    </ChartCard>
  );
}
