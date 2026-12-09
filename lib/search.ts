import { PUBLISHED_SHEETS, categoryLabel, sheetHref } from '@/lib/catalog';
import { PUBLISHED_TOOLS, toolHref } from '@/lib/tools/registry';

/**
 * Index de recherche local, construit à partir du catalogue publié (Partie A §3).
 * Aucune fiche non publiée n'y entre : aucun résultat ne peut être un lien mort.
 */
export type SearchDoc = {
  kind: 'sheet' | 'tool';
  id: string;
  number: string;
  title: string;
  summary: string;
  href: string;
  category: string;
  terms: string[];
};

export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’']/g, ' ')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Alias FR/EN supplémentaires (le jeu et le Book sont en anglais). */
const ALIASES: Record<string, string[]> = {
  '01': ['progression', 'progress', 'skills', 'stats', 'level up', 'education', 'economy', 'strength'],
  '02': ['convoy', 'convoys', 'hospital', 'academy', 'workshop', 'command', 'structures'],
  '03': ['gold', 'money', 'income', 'daily rewards', 'missions', 'world bank', 'gold rush'],
  entrainement: ['training', 'train', 'force', 'strength'],
  stockage: ['storage', 'inventory', 't1', 't2', 't3', 't4', 't5', 'tier'],
  'xp-niveau': ['experience', 'level', 'golden hour', 'heure doree'],
  'budget-or': ['income', 'weekly', 'hebdo', 'semaine'],
  'gold-rush': ['weekend', 'week end'],
  'banque-mondiale': ['world bank', 'bank', 'raw', 'fx'],
  '04': ['company', 'companies', 'upgrade', 'factory', 'mine'],
  '05': ['production', 'work', 'yield', 'fatigue', 'pioneer', 'crowd'],
  '07': ['market', 'trade', 'tax', 'import', 'export'],
  '08': ['energy', 'regen', 'food', 'drinks'],
  '09': ['damage', 'strike', 'war', 'battle', 'hit'],
  '10': ['weapons', 'tier', 'guns'],
  '16': ['elections', 'seats', 'ballot', 'vote', 'legislative', 'presidential'],
  '18': ['parliament', 'laws', 'majority', 'two thirds', 'no confidence'],
  sieges: ['seats', 'largest remainder', 'hare'],
  majorite: ['majority', 'two thirds', '2/3'],
  'calendrier-electoral': ['election date', 'ballot', 'schedule'],
  degats: ['damage', 'strike'],
  armes: ['weapons', 'weapon roi'],
  energie: ['energy', 'regen'],
  entreprise: ['company upgrade', 'burn'],
  commerce: ['trade', 'margin', 'tax'],
};

export function buildIndex(locale = 'fr'): SearchDoc[] {
  const docs: SearchDoc[] = [];
  for (const s of PUBLISHED_SHEETS) {
    docs.push({
      kind: 'sheet',
      id: s.id,
      number: s.id,
      title: s.title,
      summary: s.summary,
      href: sheetHref(s, locale),
      category: categoryLabel(s.category),
      terms: [...s.keywords, ...(ALIASES[s.id] ?? []), categoryLabel(s.category), s.slug].map(normalize),
    });
  }
  for (const t of PUBLISHED_TOOLS) {
    docs.push({
      kind: 'tool',
      id: t.id,
      number: t.sheetId,
      title: t.title,
      summary: t.benefit,
      href: toolHref(t.id, locale),
      category: categoryLabel(t.category),
      terms: [...t.keywords, ...(ALIASES[t.id] ?? []), t.id.replace(/-/g, ' ')].map(normalize),
    });
  }
  return docs;
}

export function score(doc: SearchDoc, query: string): number {
  const q = normalize(query);
  if (!q) return 0;
  const numMatch = q.match(/^(?:fiche\s*)?(\d{1,2})$/);
  if (numMatch) {
    const n = (numMatch[1] ?? '').padStart(2, '0');
    if (doc.number === n) return doc.kind === 'sheet' ? 100 : 60;
    return 0;
  }
  const title = normalize(doc.title);
  const summary = normalize(doc.summary);
  const words = q.split(' ');
  let total = 0;
  for (const w of words) {
    let best = 0;
    if (title === q) best = Math.max(best, 50);
    if (title.split(' ').some((t) => t === w)) best = Math.max(best, 30);
    else if (title.includes(w)) best = Math.max(best, 20);
    if (doc.terms.some((t) => t === w || t === q)) best = Math.max(best, 28);
    else if (doc.terms.some((t) => t.includes(w))) best = Math.max(best, 15);
    if (w.length >= 3 && summary.includes(w)) best = Math.max(best, 8);
    if (best === 0) return 0; // chaque mot doit trouver une correspondance
    total += best;
  }
  if (doc.kind === 'sheet') total += 2;
  return total;
}

export function search(index: SearchDoc[], query: string): { sheets: SearchDoc[]; tools: SearchDoc[] } {
  const ranked = index
    .map((d) => ({ d, s: score(d, query) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || a.d.number.localeCompare(b.d.number));
  return {
    sheets: ranked.filter((x) => x.d.kind === 'sheet').map((x) => x.d),
    tools: ranked.filter((x) => x.d.kind === 'tool').map((x) => x.d),
  };
}
