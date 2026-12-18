import type { ReactNode } from 'react';
import clsx from 'clsx';

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={clsx('rounded-2xl border border-slate-200 bg-white shadow-sm', className)}>{children}</div>;
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

const tones = {
  brand: 'bg-brand-50 text-brand-700',
  green: 'bg-emerald-50 text-emerald-700',
  orange: 'bg-orange-50 text-orange-700',
  red: 'bg-red-50 text-red-700',
  blue: 'bg-sky-50 text-sky-700',
} as const;

export function StatCard({
  label,
  value,
  hint,
  tone = 'brand',
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: keyof typeof tones;
}) {
  return (
    <Card className="p-5">
      <div className={clsx('mb-3 inline-block rounded-lg px-2.5 py-1 text-xs font-medium', tones[tone])}>{label}</div>
      <div className="text-2xl font-semibold text-slate-900">{value}</div>
      {hint && <div className="mt-1 text-xs text-slate-500">{hint}</div>}
    </Card>
  );
}

const badge: Record<string, string> = {
  draft: 'border-slate-300 text-slate-600 bg-slate-50',
  cancelled: 'border-slate-300 text-slate-500 bg-slate-50',
  pending: 'border-orange-300 text-orange-700 bg-orange-50',
  unpaid: 'border-orange-300 text-orange-700 bg-orange-50',
  reported: 'border-orange-300 text-orange-700 bg-orange-50',
  preparing: 'border-orange-300 text-orange-700 bg-orange-50',
  ordered: 'border-sky-300 text-sky-700 bg-sky-50',
  partial: 'border-sky-300 text-sky-700 bg-sky-50',
  in_transit: 'border-sky-300 text-sky-700 bg-sky-50',
  shipped: 'border-sky-300 text-sky-700 bg-sky-50',
  confirmed: 'border-brand-200 text-brand-700 bg-brand-50',
  in_customs: 'border-brand-200 text-brand-700 bg-brand-50',
  at_customs: 'border-brand-200 text-brand-700 bg-brand-50',
  overdue: 'border-red-300 text-red-700 bg-red-50',
  paid: 'border-emerald-300 text-emerald-700 bg-emerald-50',
  received: 'border-emerald-300 text-emerald-700 bg-emerald-50',
  delivered: 'border-emerald-300 text-emerald-700 bg-emerald-50',
  cleared: 'border-emerald-300 text-emerald-700 bg-emerald-50',
};

export function StatusBadge({ status, label }: { status: string; label: string }) {
  return (
    <span
      className={clsx(
        'inline-block rounded-md border px-2 py-0.5 text-xs font-medium',
        badge[status] ?? 'border-slate-300 text-slate-600 bg-slate-50',
      )}
    >
      {label}
    </span>
  );
}

export function ErrorBanner({ message }: { message?: string }) {
  if (!message) return null;
  return <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{message}</div>;
}

export function EmptyRow({ colSpan, text }: { colSpan: number; text: string }) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-4 py-10 text-center text-sm text-slate-400">
        {text}
      </td>
    </tr>
  );
}

export function TableCard({ children }: { children: ReactNode }) {
  return (
    <Card className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full divide-y divide-slate-100">{children}</table>
      </div>
    </Card>
  );
}
