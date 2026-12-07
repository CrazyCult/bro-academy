import type { Calc, CalcError, CalcStatus, SourceId } from '@/lib/rules/types';
import type { Ruleset } from '@/lib/rules/u29-2026-12-06';

export function ok<T>(
  rs: Ruleset,
  result: T,
  opts: { sourceIds: SourceId[]; status?: CalcStatus; assumptions?: string[]; warnings?: string[] },
): Calc<T> {
  return {
    ok: true,
    value: {
      result,
      rulesetId: rs.id,
      sourceIds: [...new Set(opts.sourceIds)],
      status: opts.status ?? 'exact-model',
      assumptions: opts.assumptions ?? [],
      warnings: opts.warnings ?? [],
    },
  };
}

export function fail<T = never>(errors: CalcError[]): Calc<T> {
  return { ok: false, errors };
}

/** Collecteur d'erreurs de validation : chaque champ invalide produit un message lisible. */
export class Check {
  errors: CalcError[] = [];

  int(field: string, label: string, v: unknown, min: number, max?: number): v is number {
    if (typeof v !== 'number' || !Number.isFinite(v)) {
      this.errors.push({ field, message: `${label} : valeur requise.` });
      return false;
    }
    if (!Number.isInteger(v)) {
      this.errors.push({ field, message: `${label} : nombre entier attendu.` });
      return false;
    }
    return this.range(field, label, v, min, max);
  }

  num(field: string, label: string, v: unknown, min: number, max?: number): v is number {
    if (typeof v !== 'number' || !Number.isFinite(v)) {
      this.errors.push({ field, message: `${label} : valeur requise.` });
      return false;
    }
    return this.range(field, label, v, min, max);
  }

  /** Champ facultatif : null/undefined accepté. */
  optNum(field: string, label: string, v: unknown, min: number, max?: number): boolean {
    if (v === null || v === undefined) return true;
    return this.num(field, label, v, min, max);
  }

  optInt(field: string, label: string, v: unknown, min: number, max?: number): boolean {
    if (v === null || v === undefined) return true;
    return this.int(field, label, v, min, max);
  }

  private range(field: string, label: string, v: number, min: number, max?: number): boolean {
    if (v < min) {
      this.errors.push({ field, message: `${label} : minimum ${min}.` });
      return false;
    }
    if (max !== undefined && v > max) {
      this.errors.push({ field, message: `${label} : maximum ${max}.` });
      return false;
    }
    return true;
  }

  add(message: string, field?: string) {
    this.errors.push({ field, message });
  }

  get failed() {
    return this.errors.length > 0;
  }
}

/** Limite d'interface explicite (≠ limite du jeu). */
export const UI_LIMITS = {
  skillMax: 3000,
  levelMax: 1000,
  periodDaysMax: 90,
} as const;

export const UI_LIMIT_NOTE = 'Limite de l’outil, pas une limite du jeu.';

export function sum(xs: number[]): number {
  return xs.reduce((a, b) => a + b, 0);
}

/** Arrondi au centième vers le bas, sans dérive flottante (ex. 35 → 35, 34.999999 → 35). */
export function floorCents(x: number): number {
  return Math.floor(Math.round(x * 1e6) / 1e4) / 100;
}
