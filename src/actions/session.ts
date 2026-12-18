'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import type { FormState } from '@/lib/types';

export async function setLocale(locale: 'en' | 'sr') {
  (await cookies()).set('locale', locale === 'en' ? 'en' : 'sr', {
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax',
  });
  revalidatePath('/', 'layout');
}

export async function signIn(_prev: FormState, formData: FormData): Promise<FormState> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: String(formData.get('email') ?? '').trim(),
    password: String(formData.get('password') ?? ''),
  });
  if (error) {
    // Logged on the server so config problems (bad key, no network) are visible in the terminal.
    console.error('[signIn]', error.status, error.message);
    return { error: error.message.toLowerCase().includes('invalid login') ? 'auth.invalid' : 'common.error' };
  }
  redirect('/dashboard');
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/login');
}
