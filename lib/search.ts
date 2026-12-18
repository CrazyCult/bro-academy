import { PUBLISHED_SHEETS, categoryLabel, sheetHref } from '@/lib/catalog';
import { PUBLISHED_TOOLS, toolHref } from '@/lib/tools/registry';
import type { Locale } from '@/lib/i18n';
import { tr } from '@/lib/tr';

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
  '10': ['weapons', 'tier', 'guns', 'drones', 'drone price', 'break even'],
  '16': ['elections', 'seats', 'ballot', 'vote', 'legislative', 'presidential'],
  '18': ['parliament', 'laws', 'majority', 'two thirds', 'no confidence'],
  sieges: ['seats', 'largest remainder', 'hare'],
  majorite: ['majority', 'two thirds', '2/3'],
  'calendrier-electoral': ['election date', 'ballot', 'schedule'],
  degats: ['damage', 'strike'],
  salaire: ['wage', 'salary', 'pay', 'hire', 'hiring', 'job offer', 'production share', 'share', 'multiplier', 'owner profit', 'profitable wage'],
  mercenaire: ['mercenary', 'mercenary contract', 'quote', 'pricing', 'margin', 'profit', 'damage per hour', 'contract'],
  armes: ['weapons', 'weapon roi', 'drones', 'drone roi', 'weapons vs drones', 'optimizer', 'damage per gold', 'break even'],
  energie: ['energy', 'regen'],
  entreprise: ['company upgrade', 'burn'],
  commerce: ['trade', 'margin', 'tax'],
  '06': ['recipe', 'recipes', 'chain', 'components', 'light industry', 'heavy industry'],
  '11': ['war', 'front', 'devastation', 'declare war', 'land war'],
  '12': ['naval', 'ships', 'landing', 'sea'],
  '13': ['rebellion', 'uprising', 'revolt', 'independence'],
  '14': ['military bonus', 'military index', 'nationalism', 'crown'],
  '15': ['war budget', 'logistics', 'rations', 'mobilisation'],
  '17': ['government', 'ministers', 'cabinet', 'governor', 'salary', 'president'],
  '19': ['regimes', 'monarchy', 'dictatorship', 'one party', 'military rule', 'republic'],
  '20': ['ideology', 'socialism', 'liberalism', 'conservatism', 'nationalism'],
  '21': ['autonomy', 'independence', 'union', 'sell region', 'reunification'],
  '22': ['organisation', 'organization', 'alliance', 'bloc', 'secretary general', 'red list'],
  '23': ['infrastructure', 'buildings', 'hospital', 'school', 'power plant', 'electricity', 'city score'],
  '24': ['beginner', 'getting started', 'tutorial', 'chronicle', 'new player'],
  '25': ['fighter', 'combat guide', 'pvp'],
  '26': ['industrialist', 'profit', 'wages', 'salary'],
  '27': ['daily routine', 'checklist', 'reset'],
  '28': ['events', 'live events', 'golden hour', 'gold rush', 'military drill'],
  '29': ['mistakes', 'errors', 'pitfalls', 'traps'],
  '30': ['warehouse', 'storage', 'rent', 'listing expiry'],
  '31': ['travel', 'flight', 'ticket', 'borders', 'citizenship', 'work permit'],
  '32': ['contracts', 'barter', 'courier', 'notary'],
  '33': ['drones', 'drone factory', 'heavy industry'],
  '34': ['press', 'newspaper', 'articles', 'journalist'],
  recette: ['recipe', 'requirements', 'bill of materials'],
  rentabilite: ['profitability', 'profit', 'margin', 'wages'],
  'combat-collectif': ['team battle', 'war simulation', 'rebellion'],
  naval: ['naval war', 'ships', 'landing'],
  'budget-militaire': ['military budget', 'war budget', 'logistics'],
  ideologies: ['ideology'],
  infrastructures: ['infrastructure', 'buildings', 'electricity'],
  entrepot: ['warehouse', 'storage rent'],
  voyage: ['travel', 'flight', 'courier'],
};

/**
 * Index dans la langue demandée (titres, résumés, catégories traduits) ; les termes gardent les
 * deux langues, si bien qu'une recherche en français trouve aussi les pages anglaises et inversement.
 */
export function buildIndex(locale: Locale = 'fr'): SearchDoc[] {
  const docs: SearchDoc[] = [];
  const both = (x: string) => [x, tr(x, 'en')];
  for (const s of PUBLISHED_SHEETS) {
    const cat = tr(categoryLabel(s.category), locale);
    docs.push({
      kind: 'sheet',
      id: s.id,
      number: s.id,
      title: tr(s.title, locale),
      summary: tr(s.summary, locale),
      href: sheetHref(s, locale),
      category: cat,
      terms: [...s.keywords, ...(ALIASES[s.id] ?? []), ...both(categoryLabel(s.category)), ...both(s.title), ...both(s.shortTitle), s.slug].map(normalize),
    });
  }
  for (const t of PUBLISHED_TOOLS) {
    docs.push({
      kind: 'tool',
      id: t.id,
      number: t.sheetId,
      title: tr(t.title, locale),
      summary: tr(t.benefit, locale),
      href: toolHref(t.id, locale),
      category: tr(categoryLabel(t.category), locale),
      terms: [...t.keywords, ...(ALIASES[t.id] ?? []), ...both(t.title), t.id.replace(/-/g, ' ')].map(normalize),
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
