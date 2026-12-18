'use client';

import { useActionState } from 'react';
import { signIn } from '@/actions/session';
import { useI18n } from '@/lib/i18n/client';
import { btnPrimary, input, label } from '@/components/styles';

export function LoginForm() {
  const { t } = useI18n();
  const [state, action, pending] = useActionState(signIn, {});
  return (
    <form action={action} className="space-y-4">
      <div>
        <label className={label} htmlFor="email">
          {t('auth.email')}
        </label>
        <input id="email" name="email" type="email" required autoComplete="email" className={input} />
      </div>
      <div>
        <label className={label} htmlFor="password">
          {t('auth.password')}
        </label>
        <input id="password" name="password" type="password" required autoComplete="current-password" className={input} />
      </div>
      {state.error && <p className="text-sm text-red-600">{t(state.error)}</p>}
      <button type="submit" disabled={pending} className={btnPrimary + ' w-full'}>
        {t('auth.submit')}
      </button>
    </form>
  );
}
