'use server';

import { createClient } from '@/lib/supabase/server';
import { getProfile } from '@/lib/auth';
import { done, fail, str, num, optStr, optDate } from '@/lib/action-utils';
import type { FormState } from '@/lib/types';

interface Line {
  productId: string;
  quantity: number;
  unitPrice: number;
}

function parseItems(raw: string): Line[] {
  try {
    const parsed = JSON.parse(raw) as Line[];
    return parsed.filter((l) => l.productId && Number(l.quantity) > 0 && Number(l.unitPrice) >= 0);
  } catch {
    return [];
  }
}

export async function createPurchaseOrder(_prev: FormState, fd: FormData): Promise<FormState> {
  const profile = await getProfile();
  if (profile.role !== 'admin') return { error: 'err.forbidden' };

  const supplierId = str(fd, 'party_id');
  const items = parseItems(str(fd, 'items'));
  if (!supplierId) return { error: 'err.missingFields' };
  if (items.length === 0) return { error: 'err.invalidItems' };

  const supabase = await createClient();
  const { data: po, error } = await supabase
    .from('purchase_orders')
    .insert({
      supplier_id: supplierId,
      status: str(fd, 'intent') === 'send' ? 'ordered' : 'draft',
      expected_date: optDate(fd, 'expected_date'),
      notes: optStr(fd, 'notes'),
    })
    .select('id')
    .single();
  if (error || !po) return { error: 'err.generic' };

  const { error: itemsError } = await supabase.from('purchase_order_items').insert(
    items.map((l) => ({
      purchase_order_id: po.id,
      product_id: l.productId,
      quantity: Math.round(Number(l.quantity)),
      unit_price: Number(l.unitPrice),
    })),
  );
  if (itemsError) {
    await supabase.from('purchase_orders').delete().eq('id', po.id);
    return { error: 'err.generic' };
  }
  done(`/purchase-orders/${po.id}`);
}

const PO_STATUSES = ['draft', 'ordered', 'confirmed', 'shipped', 'in_customs', 'received', 'cancelled'];

export async function setPoStatus(fd: FormData) {
  const profile = await getProfile();
  const id = str(fd, 'id');
  const status = str(fd, 'status');
  const path = `/purchase-orders/${id}`;
  const supabase = await createClient();

  if (profile.role === 'admin') {
    if (!PO_STATUSES.includes(status)) fail(path, 'err.generic');
    const { error } = await supabase.from('purchase_orders').update({ status }).eq('id', id);
    if (error) fail(path, 'err.generic');
  } else if (profile.role === 'supplier') {
    // Suppliers can only confirm and ship; the database function enforces it.
    const { error } = await supabase.rpc('supplier_set_po_status', { po_id: id, new_status: status });
    if (error) fail(path, 'err.forbidden');
  } else {
    fail(path, 'err.forbidden');
  }
  done(path);
}

export async function saveShipment(fd: FormData) {
  const profile = await getProfile();
  const poId = str(fd, 'purchase_order_id');
  const shipmentId = str(fd, 'id');
  const path = `/purchase-orders/${poId}`;
  if (profile.role === 'customer') fail(path, 'err.forbidden');

  const row: Record<string, unknown> = {
    status: str(fd, 'status') || 'preparing',
    carrier: optStr(fd, 'carrier'),
    tracking_number: optStr(fd, 'tracking_number'),
    container_no: optStr(fd, 'container_no'),
    port_of_origin: optStr(fd, 'port_of_origin'),
    etd: optDate(fd, 'etd'),
    eta: optDate(fd, 'eta'),
    customs_cleared_at: optDate(fd, 'customs_cleared_at'),
    delivered_at: optDate(fd, 'delivered_at'),
  };
  // Costs are IMA tech's own numbers: only an admin may set them.
  if (profile.role === 'admin') {
    row.freight_cost = num(fd, 'freight_cost') || 0;
    row.customs_cost = num(fd, 'customs_cost') || 0;
  }

  const supabase = await createClient();
  const { error } = shipmentId
    ? await supabase.from('shipments').update(row).eq('id', shipmentId)
    : await supabase.from('shipments').insert({ ...row, purchase_order_id: poId });
  if (error) fail(path, 'err.generic');
  done(path);
}

export async function recordSupplierPayment(fd: FormData) {
  const profile = await getProfile();
  const poId = str(fd, 'purchase_order_id');
  const path = `/purchase-orders/${poId}`;
  if (profile.role !== 'admin') fail(path, 'err.forbidden');

  const amount = num(fd, 'amount');
  if (!Number.isFinite(amount) || amount <= 0) fail(path, 'err.invalidAmount');

  const supabase = await createClient();
  const { data: po } = await supabase.from('purchase_order_overview').select('balance').eq('id', poId).maybeSingle();
  if (!po) fail(path, 'err.notFound');
  if (amount > Number(po.balance) + 0.005) fail(path, 'err.overpay');

  const { error } = await supabase.from('supplier_payments').insert({
    purchase_order_id: poId,
    amount,
    paid_at: optDate(fd, 'paid_at') ?? undefined,
    method: str(fd, 'method') || 'bank_transfer',
    reference: optStr(fd, 'reference'),
  });
  if (error) fail(path, 'err.generic');
  done(path);
}
