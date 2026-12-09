'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { DEFAULT_LOCALE, setRenderLocale, type Locale } from '@/lib/i18n';

const Ctx = createContext<Locale>(DEFAULT_LOCALE);

/**
 * Fixe la langue de la page pour les composants client. Fixe aussi la langue de rendu
 * (formatage, traducteur) en début de rendu, avant les enfants.
 */
export function LocaleProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  setRenderLocale(locale);
  return <Ctx.Provider value={locale}>{children}</Ctx.Provider>;
}

/** Langue de la page ; refixe la langue de rendu (rendu serveur concurrent de plusieurs pages). */
export function useLocale(): Locale {
  const l = useContext(Ctx);
  setRenderLocale(l);
  return l;
}
