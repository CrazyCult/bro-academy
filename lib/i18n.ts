/**
 * Langues publiées. L'anglais est prévu (Partie A §3) mais n'est pas activé :
 * aucun bouton EN n'est affiché tant que la traduction n'existe pas.
 * Pour l'ajouter : 'en' ici, messages/en.json, content/en/*.mdx.
 */
export const LOCALES = ['fr'] as const;
export type Locale = (typeof LOCALES)[number];
export function isLocale(x: string): x is Locale {
  return (LOCALES as readonly string[]).includes(x);
}
