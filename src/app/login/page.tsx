import { getT } from '@/lib/i18n/server';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { Card } from '@/components/ui';
import { LoginForm } from './LoginForm';

export default async function LoginPage() {
  const { t, locale } = await getT();
  return (
    <main className="flex min-h-screen items-center justify-center bg-brand-50 p-6">
      <div className="w-full max-w-sm space-y-4">
        <Card className="p-8">
          <div className="mb-6">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-400 to-brand-600 text-sm font-bold text-white">
              IT
            </div>
            <h1 className="text-xl font-semibold text-slate-900">{t('auth.title')}</h1>
            <p className="mt-1 text-sm text-slate-500">{t('auth.subtitle')}</p>
          </div>
          <LoginForm />
        </Card>
        <LanguageSwitcher current={locale} label={t('nav.language')} />
      </div>
    </main>
  );
}
