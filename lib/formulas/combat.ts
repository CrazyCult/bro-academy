import type { Ruleset } from '@/lib/rules/u29-2026-12-06';

/** Armes consommées par tranche de 10 énergie : 1 + floor(15 × (niveau/120)^0.9). */
export function weaponsPer10(rs: Ruleset, level: number): number {
  const { base, coef, levelRef, exp } = rs.combat.weaponsPer10.value;
  return base + Math.floor(coef * Math.pow(level / levelRef, exp));
}

/** P2 (non publié) : dégâts par arme hors bonus, avant arrondi. */
export function damagePerWeapon(rs: Ruleset, strength: number, tier = 1): number {
  const d = rs.p2.combatDamage.value;
  return (d.base + d.coef * Math.pow(strength / d.strengthRef, d.exp)) * (d.tierDamage[tier - 1] ?? 1);
}
