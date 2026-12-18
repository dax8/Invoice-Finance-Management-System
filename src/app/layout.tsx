import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';
import { getLocale } from '@/lib/i18n/server';
import { dictionaries } from '@/lib/i18n/dictionaries';
import { I18nProvider } from '@/lib/i18n/client';

export const metadata: Metadata = {
  title: 'IMA tech – Invoice & Finance',
  description: 'Import, wholesale and finance management for IMA tech',
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale();
  return (
    <html lang={locale}>
      <body>
        <I18nProvider locale={locale} dict={dictionaries[locale]}>
          {children}
        </I18nProvider>
      </body>
    </html>
  );
}
