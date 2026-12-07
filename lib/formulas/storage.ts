import type { StorageFamilyId } from '@/lib/rules/types';
import { STORAGE_FAMILY_LABELS, type Ruleset } from '@/lib/rules/u29-2026-12-06';
import { Check, fail, ok, UI_LIMITS } from './result';

export const STORAGE_FAMILIES: StorageFamilyId[] = ['raw', 'component', 'food', 'weapon', 'ticket', 'ship', 'drone'];

/** Multiplicateur de capacité : 1 + 0.15(niveau−1) + 0.03 Force + 0.02 Économie. */
export function storageMultiplier(rs: Ruleset, level: number, strength: number, economy: number): number {
  const s = rs.skills;
  return 1 + s.storagePerLevel.value * (level - 1) + s.storagePerStrength.value * strength + s.storagePerEconomy.value * economy;
}

export function capacityFor(rs: Ruleset, base: number, level: number, strength: number, economy: number): number {
  // Arrondi du produit à 1e-9 près pour éviter qu'un 1349.9999999 devienne 1349.
  return Math.floor(Math.round(base * storageMultiplier(rs, level, strength, economy) * 1e9) / 1e9);
}

export type StorageInput = {
  level: number;
  strength: number;
  economy: number;
  check: { family: StorageFamilyId; tier: number; quantity: number | null };
};

export type StorageRow = { family: StorageFamilyId; label: string; tiers: { tier: number | null; base: number; capacity: number }[] };

export type StorageResult = {
  multiplier: number;
  rows: StorageRow[];
  check: { capacity: number; quantity: number; surplus: number; free: number } | null;
};

export function storage(rs: Ruleset, i: StorageInput) {
  const c = new Check();
  c.int('level', 'Niveau', i.level, 1, UI_LIMITS.levelMax);
  c.int('strength', 'Force', i.strength, 0, UI_LIMITS.skillMax);
  c.int('economy', 'Économie', i.economy, 0, UI_LIMITS.skillMax);
  c.optInt('quantity', 'Quantité', i.check.quantity, 0);
  if (c.failed) return fail<StorageResult>(c.errors);

  const base = rs.storage.base.value;
  const rows: StorageRow[] = STORAGE_FAMILIES.map((f) => ({
    family: f,
    label: STORAGE_FAMILY_LABELS[f],
    tiers: base[f].map((b, idx) => ({
      tier: base[f].length > 1 ? idx + 1 : null,
      base: b,
      capacity: capacityFor(rs, b, i.level, i.strength, i.economy),
    })),
  }));

  let check: StorageResult['check'] = null;
  if (i.check.quantity !== null) {
    const fam = base[i.check.family];
    const idx = fam.length > 1 ? Math.min(Math.max(i.check.tier, 1), fam.length) - 1 : 0;
    const cap = capacityFor(rs, fam[idx] ?? 0, i.level, i.strength, i.economy);
    check = { capacity: cap, quantity: i.check.quantity, surplus: Math.max(0, i.check.quantity - cap), free: Math.max(0, cap - i.check.quantity) };
  }

  return ok(
    rs,
    { multiplier: storageMultiplier(rs, i.level, i.strength, i.economy), rows, check },
    {
      sourceIds: rs.storage.base.sourceIds,
      assumptions: [
        'Capacité par article (par matière, par type, par tier), pas une capacité totale commune.',
        'Capacité = floor(base × (1 + 0,15 × (niveau − 1) + 0,03 × Force + 0,02 × Économie)).',
        'Entrepôts non inclus (fiche 30, en préparation).',
      ],
      warnings: [rs.storage.base.note ?? ''].filter(Boolean),
    },
  );
}
