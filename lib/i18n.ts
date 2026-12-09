/**
 * Langues publiées. Ajouter une langue : son code ici et dans LOCALE_META, un dictionnaire
 * messages/ui-<code>.ts, ses fiches content/<code>/*.mdx et son calque de catalogue.
 * Les moteurs de calcul et les référentiels sont communs à toutes les langues.
 */
export const LOCALES = ['fr', 'en'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'fr';

export const LOCALE_META: Record<Locale, { label: string; name: string; intl: string; og: string }> = {
  fr: { label: 'FR', name: 'Français', intl: 'fr-FR', og: 'fr_FR' },
  en: { label: 'EN', name: 'English', intl: 'en-GB', og: 'en_GB' },
};

export function isLocale(x: string): x is Locale {
  return (LOCALES as readonly string[]).includes(x);
}

/**
 * Langue de rendu courante. Une page n'a qu'une langue : le fournisseur de langue (et le shell
 * des calculateurs) la fixe en début de rendu, avant ses enfants. Les fonctions de formatage
 * et le traducteur la lisent sans qu'on ait à la transmettre à chaque appel.
 */
let renderLocale: Locale = DEFAULT_LOCALE;
export function setRenderLocale(l: Locale) {
  renderLocale = l;
}
export function getRenderLocale(): Locale {
  return renderLocale;
}

/** Remplace le préfixe de langue d'un chemin interne (« /fr/fiches/x/ » → « /en/fiches/x/ »). */
export function localePath(locale: Locale, path: string): string {
  const m = path.match(/^\/(fr|en)(\/.*)?$/);
  const rest = m ? (m[2] ?? '/') : path.startsWith('/') ? path : `/${path}`;
  return `/${locale}${rest}`;
}

/** Préfixe un chemin relatif à la langue (« fiches/ » → « /en/fiches/ »). */
export function lp(locale: Locale, rest = ''): string {
  return `/${locale}/${rest.replace(/^\//, '')}`;
}
