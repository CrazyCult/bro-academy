import type { ReactNode } from 'react';
import type { z } from 'zod';
import type { Profile } from '@/lib/local/store';
import type { Calc, CalcResult } from '@/lib/rules/types';
import type { Ruleset } from '@/lib/rules/u29-2026-12-06';
import type { ToolMeta } from '@/lib/tools/registry';

/** Métrique comparable entre scénarios A et B (valeur brute, jamais reparsée). */
export type CompareMetric = {
  id: string;
  label: string;
  value: number | null;
  format: (n: number) => string;
  unit?: string;
  /** Sens des écarts : un gain de temps et une hausse de coût n'ont pas le même libellé. */
  kind: 'cost' | 'time' | 'gain' | 'count' | 'neutral';
};

export type InputsProps<I> = { value: I; onChange: (next: I) => void };

/**
 * Transfert explicite vers un autre calculateur (Partie B §9) : construit les entrées
 * de l'outil cible à partir du résultat. Renvoie null si le transfert n'a pas de sens.
 */
export type Transfer<I, R> = {
  to: string;
  label: string;
  hint: string;
  build: (r: R, i: I) => unknown | null;
};

/** Application du profil local : renvoie les entrées modifiées et la liste lisible des champs changés. */
export type ProfileApplier<I> = (p: Profile, i: I) => { next: I; changed: string[] };

export type ToolDef<I, R> = {
  meta: ToolMeta;
  schema: z.ZodType<I>;
  defaults: I;
  /** Signalement de l'exemple chargé par défaut. */
  exampleNote: string;
  compute: (rs: Ruleset, i: I) => Calc<R>;
  Inputs: (p: InputsProps<I>) => ReactNode;
  Results: (p: { r: CalcResult<R>; input: I }) => ReactNode;
  compare: (r: R, i: I) => CompareMetric[];
  /** Lignes « entrées » et « résultats » pour Copier le résultat. */
  copy: (r: R, i: I) => { inputs: string; outputs: string };
  /** Résumé court annoncé aux lecteurs d'écran. */
  summary: (r: R, i: I) => string;
  /** Libellés des entrées (chemins aplatis) pour décrire les différences A/B. */
  labels: Record<string, string>;
  formula?: string;
  profile?: ProfileApplier<I>;
  transfers?: Transfer<I, R>[];
  Actions?: (p: { r: R; input: I }) => ReactNode;
};

/** Utilitaire : applique les valeurs du profil aux clés indiquées et liste celles qui changent. */
export function applyFields<I>(i: I, pairs: [path: string, label: string, value: unknown][]): { next: I; changed: string[] } {
  const next = structuredClone(i) as Record<string, unknown>;
  const changed: string[] = [];
  for (const [path, label, value] of pairs) {
    if (value === undefined || value === null) continue;
    const keys = path.split('.');
    let o = next;
    for (const k of keys.slice(0, -1)) o = o[k] as Record<string, unknown>;
    const last = keys.at(-1)!;
    if (o[last] !== value) {
      o[last] = value;
      changed.push(label);
    }
  }
  return { next: next as I, changed };
}
