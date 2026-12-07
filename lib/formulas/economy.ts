import type { StorageFamilyId } from '@/lib/rules/types';
import type { Ruleset } from '@/lib/rules/u29-2026-12-06';

/*
 * Fonctions P2 (Partie A §10), non publiées dans l'interface.
 * Elles existent pour que les tests de référence du cahier des charges
 * passent dès le MVP et que les fiches 04, 05, 30 et 31 puissent les réutiliser.
 */

/** Multiplicateur de compétence de production : 1 + 99b / (99 + b), b en fraction. */
export function skillMultiplier(rs: Ruleset, b: number): number {
  const cap = rs.p2.productionSkill.value.cap;
  return 1 + (cap * b) / (cap + b);
}

/** Amélioration d'entreprise vers le niveau n : gold et matériaux. */
export function companyUpgrade(rs: Ruleset, n: number): { gold: number; materials: number } {
  const u = rs.p2.companyUpgrade.value;
  return { gold: u.goldPerLevel * n, materials: Math.round(u.materialCoef * Math.pow(n - 1, u.materialExp)) };
}

export function warehouseRent(rs: Ruleset, n: number): number {
  return rs.p2.warehouse.value.rentCoef * n * n;
}

export function warehouseCapacity(rs: Ruleset, n: number, family: StorageFamilyId, tier = 1): number {
  const caps = rs.p2.warehouse.value.capacityLevel1[family];
  return (caps[Math.min(tier, caps.length) - 1] ?? 0) * n;
}

/** Durée de voyage en minutes : round(10 + distance × 0.0235 × facteur du tier). */
export function travelMinutes(rs: Ruleset, distanceKm: number, tier: number): number {
  const t = rs.p2.travel.value;
  return Math.round(t.baseMinutes + distanceKm * t.perKm * (t.tierFactor[tier - 1] ?? 1));
}
