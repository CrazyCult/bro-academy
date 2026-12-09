import type { Metadata } from 'next';
import { LOCALES, LOCALE_META, type Locale } from '@/lib/i18n';
import { tr } from '@/lib/tr';

/** Métadonnées d'une page : titre et description traduits, canonique et alternates hreflang. */
export function pageMeta(locale: Locale, rest: string, title: string, description?: string, extra: Partial<Metadata> = {}): Metadata {
  const path = (l: string) => `/${l}/${rest.replace(/^\//, '')}`;
  return {
    title: tr(title, locale),
    ...(description ? { description: tr(description, locale) } : {}),
    alternates: {
      canonical: path(locale),
      languages: { ...Object.fromEntries(LOCALES.map((l) => [l, path(l)])), 'x-default': path('fr') },
    },
    openGraph: { locale: LOCALE_META[locale].og },
    ...extra,
  };
}
