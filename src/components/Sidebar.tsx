'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import clsx from 'clsx';
import {
  LayoutDashboard,
  ShoppingCart,
  Ship,
  Wallet,
  ClipboardList,
  FileText,
  Banknote,
  Scale,
  Package,
  Users,
  Factory,
  type LucideIcon,
} from 'lucide-react';

const icons: Record<string, LucideIcon> = {
  dashboard: LayoutDashboard,
  purchase: ShoppingCart,
  shipments: Ship,
  supplierPayments: Wallet,
  sales: ClipboardList,
  invoices: FileText,
  customerPayments: Banknote,
  debts: Scale,
  products: Package,
  customers: Users,
  suppliers: Factory,
};

export interface NavItem {
  href: string;
  label: string;
  icon: keyof typeof icons;
}

export function Sidebar({ items, brand, children }: { items: NavItem[]; brand: string; children: ReactNode }) {
  const pathname = usePathname();
  return (
    <aside className="sticky top-0 flex h-screen w-64 shrink-0 flex-col border-r border-slate-200 bg-white p-4">
      <div className="mb-6 flex items-center gap-2 px-2">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-400 to-brand-600 text-sm font-bold text-white">
          IT
        </div>
        <span className="text-lg font-semibold text-slate-900">{brand}</span>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto">
        {items.map((item) => {
          const Icon = icons[item.icon];
          const active = pathname === item.href || pathname.startsWith(item.href + '/');
          return (
            <Link
              key={item.href}
              href={item.href}
              className={clsx(
                'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium',
                active
                  ? 'bg-gradient-to-r from-brand-500 to-brand-400 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100',
              )}
            >
              <Icon size={18} />
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="mt-4 border-t border-slate-100 pt-4">{children}</div>
    </aside>
  );
}
