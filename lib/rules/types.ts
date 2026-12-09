/**
 * Modèle de règles (Partie A §11 « Modèle de données de règles »).
 * Chaque valeur du jeu porte son unité, sa date d'effet, sa date de contrôle,
 * ses sources et un statut de vérification.
 */
export type RuleStatus = 'verified' | 'provisional' | 'conflict' | 'unknown';

export type Rule<T> = {
  value: T;
  unit: string;
  effectiveFrom: string;
  checkedAt: string;
  sourceIds: SourceId[];
  status: RuleStatus;
  note?: string;
};

export type SourceId =
  | 'update-29'
  | 'minor-updates'
  | 'formula-reference'
  | 'leveling'
  | 'stats'
  | 'daily'
  | 'convoys'
  | 'companies'
  | 'theory'
  | 'energy'
  | 'politics'
  | 'offices'
  | 'parliament'
  | 'war'
  | 'organizations'
  | 'citizenship'
  | 'infrastructure'
  | 'travel'
  | 'warehouse'
  | 'contracts'
  | 'press'
  | 'live-events'
  | 'getting-started';

export type Source = {
  id: SourceId;
  title: string;
  url: string;
  usage: string;
};

export type SkillId = 'strength' | 'education' | 'economy';

export type ConvoyStructureId = 'hospital' | 'academy' | 'workshop' | 'command';

export type MaterialId = 'grain' | 'cotton' | 'wood' | 'iron' | 'coal' | 'copper' | 'oil';

export type StorageFamilyId = 'raw' | 'component' | 'food' | 'weapon' | 'ticket' | 'ship' | 'drone';

/** Calcul générique (Partie A §11 « Contrat de calcul générique »). */
export type CalcStatus = 'exact-model' | 'estimate' | 'unavailable';

export type CalcResult<T> = {
  result: T;
  rulesetId: string;
  assumptions: string[];
  warnings: string[];
  sourceIds: SourceId[];
  status: CalcStatus;
};

/** Erreur d'entrée lisible, jamais NaN ni Infinity. */
export type CalcError = { field?: string; message: string };

export type Calc<T> = { ok: true; value: CalcResult<T> } | { ok: false; errors: CalcError[] };
