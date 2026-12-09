import type { ReactNode } from 'react';
import { UI_EN } from '@/messages/ui-en';
import { getRenderLocale, type Locale } from '@/lib/i18n';

/**
 * Traduction des chaînes d'interface, écrites en français dans le code.
 * Recherche exacte, puis recherche « normalisée » : les nombres sont remplacés par {0}, {1}…
 * (« 34 min en T1 » → « {0} min en T{1} »), la traduction est remplie avec les mêmes nombres
 * remis au format anglais. Sans traduction connue, le français reste affiché.
 */

const DICTS: Partial<Record<Locale, Record<string, string>>> = { en: UI_EN };

// Nombre au format FR : chiffres, espaces fines/insécables de milliers, virgule décimale.
const NUM = /[-−+]?\d(?:[\d  ]*\d)?(?:,\d+)?/g;

export function normalizeKey(s: string): { key: string; nums: string[] } {
  const nums: string[] = [];
  const key = s.replace(NUM, (m) => {
    nums.push(m);
    return `{${nums.length - 1}}`;
  });
  return { key, nums };
}

function frNumToEn(m: string): string {
  const sign = /^[-−+]/.test(m) ? m[0] : '';
  const body = m.replace(/^[-−+]/, '').replace(/[  ]/g, '');
  const [int, dec] = body.split(',');
  const grouped = (int ?? '').length > 4 || (m.match(/[  ]/) && (int ?? '').length > 3) ? Number(int).toLocaleString('en-GB') : int;
  return `${sign}${grouped}${dec ? `.${dec}` : ''}`;
}

export function tr(s: string, locale: Locale = getRenderLocale()): string {
  if (locale === 'fr' || !s) return s;
  const dict = DICTS[locale];
  if (!dict) return s;
  const exact = dict[s];
  if (exact !== undefined) return exact;
  const trimmed = s.trim();
  if (trimmed !== s) {
    const t = dict[trimmed];
    if (t !== undefined) return s.replace(trimmed, t);
  }
  const { key, nums } = normalizeKey(s);
  if (!nums.length) return s;
  const hit = dict[key];
  if (hit === undefined) return s;
  return hit.replace(/\{(\d+)\}/g, (_, k: string) => frNumToEn(nums[Number(k)] ?? ''));
}

/** Traduit un nœud s'il s'agit d'une chaîne. */
export function trNode(n: ReactNode, locale?: Locale): ReactNode {
  return typeof n === 'string' ? tr(n, locale) : n;
}

/** Choix direct entre deux textes selon la langue de rendu (pour les textes longs écrits en place). */
export function pick(fr: string, en: string, locale: Locale = getRenderLocale()): string {
  return locale === 'en' ? en : fr;
}
