import { btnPrimary, input, label } from '@/components/styles';

const METHODS = ['bank_transfer', 'cash', 'card', 'other'] as const;

export function PaymentForm({
  action,
  hiddenName,
  hiddenValue,
  submitLabel,
  defaultAmount,
  t,
}: {
  action: (fd: FormData) => Promise<void>;
  hiddenName: string;
  hiddenValue: string;
  submitLabel: string;
  defaultAmount: number;
  t: (key: string) => string;
}) {
  return (
    <form action={action} className="grid gap-3 md:grid-cols-5">
      <input type="hidden" name={hiddenName} value={hiddenValue} />
      <div>
        <label className={label}>{t('common.amount')}</label>
        <input name="amount" type="number" step="0.01" min="0.01" defaultValue={defaultAmount > 0 ? defaultAmount : ''} required className={input} />
      </div>
      <div>
        <label className={label}>{t('common.paidAt')}</label>
        <input name="paid_at" type="date" defaultValue={new Date().toISOString().slice(0, 10)} className={input} />
      </div>
      <div>
        <label className={label}>{t('common.method')}</label>
        <select name="method" className={input}>
          {METHODS.map((m) => (
            <option key={m} value={m}>
              {t(`method.${m}`)}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className={label}>{t('common.reference')}</label>
        <input name="reference" className={input} />
      </div>
      <div className="flex items-end">
        <button type="submit" className={btnPrimary + ' w-full'}>
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
