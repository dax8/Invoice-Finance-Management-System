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
    return parsed.filter((l) => l.productId && Number(l.quantity) > 0);
  } catch {
    return [];
  }
}

export async function createSalesOrder(_prev: FormState, fd: FormData): Promise<FormState> {
  const profile = await getProfile();
  if (profile.role === 'supplier') return { error: 'err.forbidden' };

  const customerId = profile.role === 'customer' ? profile.customer_id : str(fd, 'party_id');
  const items = parseItems(str(fd, 'items'));
  if (!customerId) return { error: 'err.missingFields' };
  if (items.length === 0) return { error: 'err.invalidItems' };

  const supabase = await createClient();
  const { data: so, error } = await supabase
    .from('sales_orders')
    .insert({ customer_id: customerId, status: 'pending', notes: optStr(fd, 'notes') })
    .select('id')
    .single();
  if (error || !so) return { error: 'err.generic' };

  // For customers the database overrides unit_price with the catalog price.
  const { error: itemsError } = await supabase.from('sales_order_items').insert(
    items.map((l) => ({
      sales_order_id: so.id,
      product_id: l.productId,
      quantity: Math.round(Number(l.quantity)),
      unit_price: Number(l.unitPrice) || 0,
    })),
  );
  if (itemsError) {
    if (profile.role === 'admin') await supabase.from('sales_orders').delete().eq('id', so.id);
    return { error: 'err.generic' };
  }
  done(`/sales-orders/${so.id}`);
}

const SO_STATUSES = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'];

export async function setSoStatus(fd: FormData) {
  const profile = await getProfile();
  const id = str(fd, 'id');
  const status = str(fd, 'status');
  const path = `/sales-orders/${id}`;
  if (!SO_STATUSES.includes(status)) fail(path, 'err.generic');
  if (profile.role === 'supplier') fail(path, 'err.forbidden');
  if (profile.role === 'customer' && status !== 'cancelled') fail(path, 'err.forbidden');

  const supabase = await createClient();
  const { error } = await supabase.from('sales_orders').update({ status }).eq('id', id);
  if (error) fail(path, error.message.includes('stock_qty') ? 'err.stock' : 'err.generic');
  done(path);
}

export async function issueInvoice(fd: FormData) {
  const profile = await getProfile();
  const id = str(fd, 'id');
  const path = `/sales-orders/${id}`;
  if (profile.role !== 'admin') fail(path, 'err.forbidden');

  const supabase = await createClient();
  const { data } = await supabase
    .from('sales_orders')
    .select('id, total, customer_id, status, customers(payment_terms_days)')
    .eq('id', id)
    .maybeSingle();
  const so = data as unknown as {
    total: number;
    customer_id: string;
    status: string;
    customers: { payment_terms_days: number } | null;
  } | null;
  if (!so) fail(path, 'err.notFound');
  if (!['confirmed', 'shipped', 'delivered'].includes(so.status)) fail(path, 'err.generic');

  const { data: existing } = await supabase.from('invoices').select('id').eq('sales_order_id', id).maybeSingle();
  if (existing) fail(path, 'err.alreadyInvoiced');

  const due = new Date();
  due.setDate(due.getDate() + (so.customers?.payment_terms_days ?? 30));

  const { data: invoice, error } = await supabase
    .from('invoices')
    .insert({
      sales_order_id: id,
      customer_id: so.customer_id,
      total: so.total,
      due_date: due.toISOString().slice(0, 10),
    })
    .select('id')
    .single();
  if (error || !invoice) fail(path, 'err.generic');
  done(`/invoices/${invoice.id}`);
}

export async function recordCustomerPayment(fd: FormData) {
  const profile = await getProfile();
  const invoiceId = str(fd, 'invoice_id');
  const path = `/invoices/${invoiceId}`;
  if (profile.role === 'supplier') fail(path, 'err.forbidden');

  const amount = num(fd, 'amount');
  if (!Number.isFinite(amount) || amount <= 0) fail(path, 'err.invalidAmount');

  const supabase = await createClient();
  const { data: inv } = await supabase.from('invoice_overview').select('balance').eq('id', invoiceId).maybeSingle();
  if (!inv) fail(path, 'err.notFound');
  if (amount > Number(inv.balance) + 0.005) fail(path, 'err.overpay');

  const { error } = await supabase.from('customer_payments').insert({
    invoice_id: invoiceId,
    amount,
    paid_at: optDate(fd, 'paid_at') ?? undefined,
    method: str(fd, 'method') || 'bank_transfer',
    reference: optStr(fd, 'reference'),
    // Customers only report a payment; an admin confirms it.
    confirmed: profile.role === 'admin',
  });
  if (error) fail(path, 'err.generic');
  done(path);
}

export async function confirmCustomerPayment(fd: FormData) {
  const profile = await getProfile();
  const id = str(fd, 'id');
  const returnTo = str(fd, 'return_to');
  const path = returnTo.startsWith('/') && !returnTo.startsWith('//') ? returnTo : '/customer-payments';
  if (profile.role !== 'admin') fail(path, 'err.forbidden');

  const supabase = await createClient();
  const { error } = await supabase.from('customer_payments').update({ confirmed: true }).eq('id', id);
  if (error) fail(path, 'err.generic');
  done(path);
}
