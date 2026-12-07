import type { ReactNode } from 'react';
import type { z } from 'zod';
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
  Actions?: (p: { r: R; input: I }) => ReactNode;
};
