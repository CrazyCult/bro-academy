import { en } from './en';
import { fr, type MessageKey } from './fr';

export type { MessageKey };
export type MessageLocale = 'fr' | 'en';
const DICTS: Record<MessageLocale, Record<MessageKey, string>> = { fr, en };

/** Chaîne d'interface ; retombe sur le français si la clé manque. */
export function t(locale: MessageLocale, key: MessageKey): string {
  return DICTS[locale]?.[key] ?? fr[key];
}
