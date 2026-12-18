'use server';

import { createClient } from '@/lib/supabase/server';
import { getProfile } from '@/lib/auth';
import { done, fail, str, num, optStr } from '@/lib/action-utils';

export async function createProduct(fd: FormData) {
  const profile = await getProfile();
  if (profile.role !== 'admin') fail('/products', 'err.forbidden');
  const sku = str(fd, 'sku');
  const name = str(fd, 'name');
  const supplierId = str(fd, 'supplier_id');
  if (!sku || !name || !supplierId) fail('/products', 'err.missingFields');

  const supabase = await createClient();
  const { error } = await supabase.from('products').insert({
    sku,
    name,
    category: str(fd, 'category'),
    supplier_id: supplierId,
    purchase_price: num(fd, 'purchase_price') || 0,
    sale_price: num(fd, 'sale_price') || 0,
  });
  if (error) fail('/products', 'err.generic');
  done('/products');
}

export async function createCustomer(fd: FormData) {
  const profile = await getProfile();
  if (profile.role !== 'admin') fail('/customers', 'err.forbidden');
  const name = str(fd, 'name');
  if (!name) fail('/customers', 'err.missingFields');

  const supabase = await createClient();
  const { error } = await supabase.from('customers').insert({
    name,
    tax_id: optStr(fd, 'tax_id'),
    email: optStr(fd, 'email'),
    phone: optStr(fd, 'phone'),
    address: optStr(fd, 'address'),
    city: optStr(fd, 'city'),
    payment_terms_days: Math.round(num(fd, 'payment_terms_days')) || 30,
    credit_limit: num(fd, 'credit_limit') || 0,
  });
  if (error) fail('/customers', 'err.generic');
  done('/customers');
}

export async function createSupplier(fd: FormData) {
  const profile = await getProfile();
  if (profile.role !== 'admin') fail('/suppliers', 'err.forbidden');
  const name = str(fd, 'name');
  if (!name) fail('/suppliers', 'err.missingFields');

  const supabase = await createClient();
  const { error } = await supabase.from('suppliers').insert({
    name,
    country: optStr(fd, 'country'),
    contact_name: optStr(fd, 'contact_name'),
    email: optStr(fd, 'email'),
    phone: optStr(fd, 'phone'),
    payment_terms_days: Math.round(num(fd, 'payment_terms_days')) || 30,
  });
  if (error) fail('/suppliers', 'err.generic');
  done('/suppliers');
}
