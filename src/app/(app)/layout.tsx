import type { ReactNode } from 'react';
import { redirect } from 'next/navigation';
import { LogOut } from 'lucide-react';
import { getProfileOrNull, type Role } from '@/lib/auth';
import { getT } from '@/lib/i18n/server';
import { Sidebar, type NavItem } from '@/components/Sidebar';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { signOut } from '@/actions/session';

function navFor(role: Role, t: (key: string) => string): NavItem[] {
  if (role === 'admin') {
    return [
      { href: '/dashboard', label: t('nav.dashboard'), icon: 'dashboard' },
      { href: '/purchase-orders', label: t('nav.purchaseOrders'), icon: 'purchase' },
      { href: '/shipments', label: t('nav.shipments'), icon: 'shipments' },
      { href: '/supplier-payments', label: t('nav.supplierPayments'), icon: 'supplierPayments' },
      { href: '/sales-orders', label: t('nav.salesOrders'), icon: 'sales' },
      { href: '/invoices', label: t('nav.invoices'), icon: 'invoices' },
      { href: '/customer-payments', label: t('nav.customerPayments'), icon: 'customerPayments' },
      { href: '/debts', label: t('nav.debts'), icon: 'debts' },
      { href: '/products', label: t('nav.products'), icon: 'products' },
      { href: '/customers', label: t('nav.customers'), icon: 'customers' },
      { href: '/suppliers', label: t('nav.suppliers'), icon: 'suppliers' },
    ];
  }
  if (role === 'customer') {
    return [
      { href: '/dashboard', label: t('nav.dashboard'), icon: 'dashboard' },
      { href: '/products', label: t('nav.catalog'), icon: 'products' },
      { href: '/sales-orders', label: t('nav.myOrders'), icon: 'sales' },
      { href: '/invoices', label: t('nav.invoices'), icon: 'invoices' },
      { href: '/customer-payments', label: t('nav.myPayments'), icon: 'customerPayments' },
    ];
  }
  return [
    { href: '/dashboard', label: t('nav.dashboard'), icon: 'dashboard' },
    { href: '/purchase-orders', label: t('nav.purchaseOrders'), icon: 'purchase' },
    { href: '/shipments', label: t('nav.shipments'), icon: 'shipments' },
    { href: '/supplier-payments', label: t('nav.supplierPayments'), icon: 'supplierPayments' },
  ];
}

export default async function AppLayout({ children }: { children: ReactNode }) {
  const profile = await getProfileOrNull();
  if (!profile) redirect('/no-access');
  const { t, locale } = await getT();

  return (
    <div className="flex min-h-screen">
      <Sidebar items={navFor(profile.role, t)} brand={t('app.name')}>
        <div className="space-y-3">
          <LanguageSwitcher current={locale} label={t('nav.language')} />
          <div className="rounded-lg bg-slate-50 px-3 py-2">
            <div className="truncate text-sm font-medium text-slate-800">{profile.full_name}</div>
            <div className="text-xs text-slate-500">{t(`role.${profile.role}`)}</div>
          </div>
          <form action={signOut}>
            <button className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100">
              <LogOut size={16} />
              {t('nav.signOut')}
            </button>
          </form>
        </div>
      </Sidebar>
      <main className="min-w-0 flex-1 p-8">{children}</main>
    </div>
  );
}
