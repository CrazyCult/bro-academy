import { U29_2026_12_28, type Ruleset } from './u29-2026-12-28';
import type { Rule, RuleStatus } from './types';

/**
 * Registre des référentiels. Pour un nouveau patch : créer un fichier daté,
 * l'ajouter ici, puis basculer ACTIVE_RULESET_ID (Partie A §16).
 * Les formules reçoivent toujours le ruleset en paramètre : un changement de
 * valeur ne demande aucune modification des composants.
 */
export const RULESETS: Record<string, Ruleset> = {
  [U29_2026_12_28.id]: U29_2026_12_28,
};

/** Référentiels remplacés, gardés pour la traçabilité et les liens partagés anciens. */
export const SUPERSEDED: Record<string, string> = { 'u29-2026-12-06': U29_2026_12_28.id, 'u29-2026-12-09': U29_2026_12_28.id, 'u29-2026-12-10': U29_2026_12_28.id };

export const ACTIVE_RULESET_ID = U29_2026_12_28.id;

export function getRuleset(id: string = ACTIVE_RULESET_ID): Ruleset {
  const rs = RULESETS[id];
  if (!rs) throw new Error(`Référentiel inconnu : ${id}`);
  return rs;
}

export const activeRuleset = getRuleset();

export function isRule(x: unknown): x is Rule<unknown> {
  return typeof x === 'object' && x !== null && 'status' in x && 'sourceIds' in x && 'value' in x;
}

/** Liste plate des règles non vérifiées, pour la page Sources. */
export function listRulesByStatus(rs: Ruleset, statuses: RuleStatus[]): { path: string; rule: Rule<unknown> }[] {
  const out: { path: string; rule: Rule<unknown> }[] = [];
  const walk = (node: unknown, path: string) => {
    if (isRule(node)) {
      if (statuses.includes(node.status)) out.push({ path, rule: node });
      return;
    }
    if (node && typeof node === 'object' && !Array.isArray(node)) {
      for (const [k, v] of Object.entries(node)) walk(v, path ? `${path}.${k}` : k);
    }
  };
  walk(rs, '');
  return out;
}
