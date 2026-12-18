import { getT } from '@/lib/i18n/server';
import { signOut } from '@/actions/session';
import { Card } from '@/components/ui';
import { btnSecondary } from '@/components/styles';

export default async function NoAccessPage() {
  const { t } = await getT();
  return (
    <main className="flex min-h-screen items-center justify-center bg-brand-50 p-6">
      <Card className="w-full max-w-sm p-8 text-center">
        <h1 className="text-xl font-semibold text-slate-900">{t('auth.noAccessTitle')}</h1>
        <p className="mt-2 text-sm text-slate-500">{t('auth.noAccessText')}</p>
        <form action={signOut} className="mt-6">
          <button className={btnSecondary}>{t('nav.signOut')}</button>
        </form>
      </Card>
    </main>
  );
}
