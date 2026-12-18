import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

export type Role = 'admin' | 'customer' | 'supplier';

export interface Profile {
  id: string;
  full_name: string | null;
  role: Role;
  customer_id: string | null;
  supplier_id: string | null;
}

export async function getProfileOrNull(): Promise<Profile | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase
    .from('profiles')
    .select('id, full_name, role, customer_id, supplier_id')
    .eq('id', user.id)
    .maybeSingle();
  return (data as Profile | null) ?? null;
}

/** For pages: signed-in user with a profile, otherwise redirect. */
export async function getProfile(): Promise<Profile> {
  const profile = await getProfileOrNull();
  if (!profile) redirect('/no-access');
  return profile;
}

/** For admin-only (or role-limited) pages. */
export async function requireRole(...roles: Role[]): Promise<Profile> {
  const profile = await getProfile();
  if (!roles.includes(profile.role)) redirect('/dashboard');
  return profile;
}
