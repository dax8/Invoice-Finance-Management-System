import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth';
import { getT } from '@/lib/i18n/server';
import { Card, PageHeader } from '@/components/ui';
import { OrderForm, type OrderProduct } from '@/components/OrderForm';
import { createSalesOrder } from '@/actions/sales';

export default async function NewSalesOrderPage({
  searchParams,
}: {
  searchParams: Promise<{ product?: string }>;
}) {
  const sp = await searchParams;
  const profile = await requireRole('admin', 'customer');
  const { t } = await getT();
  const supabase = await createClient();
  const isAdmin = profile.role === 'admin';

  // product_catalog hides purchase prices and is readable by admins and customers.
  const { data: products } = await supabase
    .from('product_catalog')
    .select('id, sku, name, brand, sale_price')
    .order('sku');
  const options: OrderProduct[] = (products ?? []).map((p) => ({
    id: p.id,
    sku: p.sku,
    name: p.name,
    price: Number(p.sale_price),
    brand: p.brand,
  }));

  const customers = isAdmin ? ((await supabase.from('customers').select('id, name').order('name')).data ?? []) : undefined;

  return (
    <>
      <PageHeader title={t('sales.new')} />
      <Card className="p-6">
        <OrderForm
          action={createSalesOrder}
          products={options}
          parties={customers}
          partyLabel={t('common.customer')}
          canEditPrice={isAdmin}
          submitLabel={t('sales.place')}
          initialProductId={sp.product}
          groupByBrand
        />
      </Card>
    </>
  );
}
