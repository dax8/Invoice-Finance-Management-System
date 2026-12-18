'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { translate, type Dict, type Locale } from './dictionaries';

const Ctx = createContext<{ locale: Locale; dict: Dict } | null>(null);

export function I18nProvider({ locale, dict, children }: { locale: Locale; dict: Dict; children: ReactNode }) {
  return <Ctx.Provider value={{ locale, dict }}>{children}</Ctx.Provider>;
}

export function useI18n() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  const t = (key: string, vars?: Record<string, string | number>) => translate(ctx.dict, key, vars);
  return { t, locale: ctx.locale };
}
