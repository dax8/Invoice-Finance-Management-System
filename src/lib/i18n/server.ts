import { cookies } from 'next/headers';
import { DEFAULT_LOCALE, dictionaries, translate, type Locale } from './dictionaries';

export async function getLocale(): Promise<Locale> {
  const value = (await cookies()).get('locale')?.value;
  return value === 'en' || value === 'sr' ? value : DEFAULT_LOCALE;
}

export async function getT() {
  const locale = await getLocale();
  const dict = dictionaries[locale];
  const t = (key: string, vars?: Record<string, string | number>) => translate(dict, key, vars);
  return { t, locale };
}
