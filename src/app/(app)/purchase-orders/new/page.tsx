import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth';
import { getT } from '@/lib/i18n/server';
import { Card, PageHeader } from '@/components/ui';
import { OrderForm, type OrderProduct } from '@/components/OrderForm';
import { createPurchaseOrder } from '@/actions/purchase';

export default async function NewPurchaseOrderPage() {
  await requireRole('admin');
  const { t } = await getT();
  const supabase = await createClient();

  const [{ data: suppliers }, { data: products }] = await Promise.all([
    supabase.from('suppliers').select('id, name').order('name'),
    supabase.from('products').select('id, sku, name, supplier_id, purchase_price').eq('active', true).order('sku'),
  ]);

  const options: OrderProduct[] = (products ?? []).map((p) => ({
    id: p.id,
    sku: p.sku,
    name: p.name,
    price: Number(p.purchase_price),
    partyId: p.supplier_id,
  }));

  return (
    <>
      <PageHeader title={t('po.new')} />
      <Card className="p-6">
        <OrderForm
          action={createPurchaseOrder}
          products={options}
          parties={suppliers ?? []}
          partyLabel={t('common.supplier')}
          filterByParty
          canEditPrice
          withIntent
          withExpectedDate
          hint={t('po.supplierHint')}
        />
      </Card>
    </>
  );
}
