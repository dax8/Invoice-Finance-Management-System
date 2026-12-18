import clsx from 'clsx';
import { setLocale } from '@/actions/session';
import type { Locale } from '@/lib/i18n/dictionaries';

export function LanguageSwitcher({ current, label }: { current: Locale; label: string }) {
  return (
    <div className="flex items-center justify-between px-2 text-xs text-slate-500">
      <span>{label}</span>
      <div className="flex overflow-hidden rounded-md border border-slate-200">
        {(['sr', 'en'] as const).map((l) => (
          <form key={l} action={setLocale.bind(null, l)}>
            <button
              type="submit"
              className={clsx(
                'px-2.5 py-1 font-medium uppercase',
                current === l ? 'bg-brand-500 text-white' : 'bg-white text-slate-600 hover:bg-slate-50',
              )}
            >
              {l}
            </button>
          </form>
        ))}
      </div>
    </div>
  );
}
