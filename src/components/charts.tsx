import type { ReactNode } from 'react';
import clsx from 'clsx';
import { Card } from '@/components/ui';

export const COLORS = {
  brand: '#7c6cf0',
  paid: '#10b981',
  open: '#38bdf8',
  partial: '#818cf8',
  overdue: '#f97316',
  late: '#ef4444',
  amber: '#f59e0b',
};

export function compact(n: number): string {
  const a = Math.abs(n);
  if (a >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (a >= 1_000) return `${(n / 1_000).toFixed(a >= 10_000 ? 0 : 1).replace(/\.0$/, '')}k`;
  return String(Math.round(n));
}

function niceMax(v: number): number {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  for (const k of [1, 2, 2.5, 5, 10]) if (k * p >= v) return k * p;
  return 10 * p;
}

export function ChartCard({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <Card className={clsx('p-5', className)}>
      <h2 className="mb-4 text-sm font-semibold text-slate-700">{title}</h2>
      {children}
    </Card>
  );
}

export function Legend({ items }: { items: { name: string; color: string }[] }) {
  return (
    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-500">
      {items.map((i) => (
        <span key={i.name} className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: i.color }} />
          {i.name}
        </span>
      ))}
    </div>
  );
}

const pill = {
  brand: 'bg-brand-50 text-brand-700',
  green: 'bg-emerald-50 text-emerald-700',
  orange: 'bg-orange-50 text-orange-700',
  blue: 'bg-sky-50 text-sky-700',
  red: 'bg-red-50 text-red-700',
} as const;

/** Stat tile with a small chart underneath, like the invoice-list design. */
export function SparkCard({
  label,
  value,
  tone = 'brand',
  children,
}: {
  label: string;
  value: string;
  tone?: keyof typeof pill;
  children: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className={clsx('mb-2 inline-block rounded-lg px-2.5 py-1 text-xs font-medium', pill[tone])}>{label}</div>
      <div className="text-2xl font-semibold text-slate-900">{value}</div>
      <div className="mt-3">{children}</div>
    </div>
  );
}

export function MiniBars({ values, color }: { values: number[]; color: string }) {
  const w = 160;
  const h = 56;
  const n = Math.max(values.length, 1);
  const max = Math.max(...values, 1);
  const gap = 6;
  const bw = (w - gap * (n - 1)) / n;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="h-14 w-full" aria-hidden>
      {values.map((v, i) => {
        const bh = Math.max(3, (v / max) * (h - 4));
        return (
          <rect
            key={i}
            x={i * (bw + gap)}
            y={h - bh}
            width={bw}
            height={bh}
            rx={Math.min(4, bw / 2)}
            fill={color}
            opacity={0.35 + 0.65 * (i / Math.max(n - 1, 1))}
          />
        );
      })}
    </svg>
  );
}

export function MiniLine({ values, color, id }: { values: number[]; color: string; id: string }) {
  const w = 160;
  const h = 56;
  const pad = 4;
  const vals = values.length >= 2 ? values : [0, 0];
  const max = Math.max(...vals, 1);
  const pts = vals.map((v, i) => [(i / (vals.length - 1)) * w, h - pad - (v / max) * (h - pad * 2)]);
  const d = pts
    .map((p, i) => {
      if (i === 0) return `M${p[0]},${p[1]}`;
      const mid = (pts[i - 1][0] + p[0]) / 2;
      return `C${mid},${pts[i - 1][1]} ${mid},${p[1]} ${p[0]},${p[1]}`;
    })
    .join(' ');
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="h-14 w-full" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${d} L${w},${h} L0,${h} Z`} fill={`url(#${id})`} />
      <path d={d} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function GroupedBars({
  data,
  series,
  formatValue,
}: {
  data: { label: string; values: number[] }[];
  series: { name: string; color: string }[];
  formatValue: (n: number) => string;
}) {
  const W = 640;
  const H = 240;
  const L = 48;
  const R = 8;
  const T = 12;
  const B = 28;
  const max = niceMax(Math.max(0, ...data.flatMap((d) => d.values)));
  const innerW = W - L - R;
  const innerH = H - T - B;
  const groupW = innerW / Math.max(data.length, 1);
  const gap = 4;
  const bw = Math.max(6, Math.min(30, (groupW * 0.7 - gap * (series.length - 1)) / series.length));
  const y = (v: number) => T + innerH - (v / max) * innerH;

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img">
        {[0, 1, 2, 3, 4].map((i) => {
          const v = (max / 4) * i;
          return (
            <g key={i}>
              <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="#e2e8f0" strokeDasharray={i === 0 ? undefined : '3 4'} />
              <text x={L - 8} y={y(v) + 4} textAnchor="end" fontSize="11" fill="#94a3b8">
                {compact(v)}
              </text>
            </g>
          );
        })}
        {data.map((d, gi) => {
          const gx = L + gi * groupW + groupW / 2;
          const totalW = bw * series.length + gap * (series.length - 1);
          return (
            <g key={gi}>
              {d.values.map((v, si) => {
                const h = Math.max(v > 0 ? 3 : 0, (v / max) * innerH);
                return (
                  <rect key={si} x={gx - totalW / 2 + si * (bw + gap)} y={T + innerH - h} width={bw} height={h} rx={5} fill={series[si].color}>
                    <title>{`${d.label} · ${series[si].name}: ${formatValue(v)}`}</title>
                  </rect>
                );
              })}
              <text x={gx} y={H - 8} textAnchor="middle" fontSize="12" fill="#64748b">
                {d.label}
              </text>
            </g>
          );
        })}
      </svg>
      <Legend items={series} />
    </div>
  );
}

export function Donut({
  segments,
  centerValue,
  centerLabel,
}: {
  segments: { label: string; value: number; color: string }[];
  centerValue: string;
  centerLabel: string;
}) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const total = segments.reduce((a, s) => a + s.value, 0);
  let acc = 0;
  return (
    <div className="flex flex-wrap items-center gap-6">
      <div className="relative h-36 w-36 shrink-0">
        <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
          <circle cx="70" cy="70" r={r} fill="none" stroke="#f1f5f9" strokeWidth="16" />
          {total > 0 &&
            segments
              .filter((s) => s.value > 0)
              .map((s) => {
                const len = (s.value / total) * c;
                const el = (
                  <circle
                    key={s.label}
                    cx="70"
                    cy="70"
                    r={r}
                    fill="none"
                    stroke={s.color}
                    strokeWidth="16"
                    strokeDasharray={`${len} ${c - len}`}
                    strokeDashoffset={-acc}
                  >
                    <title>{`${s.label}: ${s.value}`}</title>
                  </circle>
                );
                acc += len;
                return el;
              })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <div className="text-xl font-semibold text-slate-900">{centerValue}</div>
          <div className="text-xs text-slate-500">{centerLabel}</div>
        </div>
      </div>
      <ul className="min-w-[8rem] flex-1 space-y-2 text-sm">
        {segments.map((s) => (
          <li key={s.label} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} />
            <span className="text-slate-600">{s.label}</span>
            <span className="ml-auto font-medium text-slate-900">{s.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Horizontal (optionally stacked) bars: one row per party. */
export function HBars({
  rows,
  formatValue,
}: {
  rows: { label: string; parts: { value: number; color: string; title?: string }[] }[];
  formatValue: (n: number) => string;
}) {
  const totals = rows.map((r) => r.parts.reduce((a, p) => a + p.value, 0));
  const max = Math.max(1, ...totals);
  return (
    <ul className="space-y-4">
      {rows.map((r, i) => (
        <li key={r.label}>
          <div className="mb-1 flex items-center justify-between text-sm">
            <span className="font-medium text-slate-700">{r.label}</span>
            <span className="text-slate-500">{formatValue(totals[i])}</span>
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-slate-100">
            <div className="flex h-full" style={{ width: `${(totals[i] / max) * 100}%` }}>
              {r.parts
                .filter((p) => p.value > 0)
                .map((p, k) => (
                  <div
                    key={k}
                    title={`${p.title ?? ''} ${formatValue(p.value)}`.trim()}
                    style={{ width: `${(p.value / totals[i]) * 100}%`, background: p.color }}
                  />
                ))}
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
