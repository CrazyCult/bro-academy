import type { Ruleset } from '@/lib/rules/u29-2026-12-06';
import { weaponsPer10 } from './combat';
import { strikeXpPer10 } from './progression';
import { Check, fail, ok, UI_LIMITS } from './result';

/*
 * Fiches 09 et 10 — formules relues le 28 décembre 2026 dans Formula Reference (màj 26 décembre).
 * Dégâts théoriques avant tirage ; le tirage (±10 %, critique ×1,5 à 5 %) est donné en fourchette.
 */

export type Unit = 'weapons' | 'drones' | 'ships';

export type StrikeInput = {
  level: number;
  strength: number;
  energy: number;
  tier: number;
  unit: Unit;
  /** Stock d'armes (ou de navires/drones) du tier, facultatif. */
  stock: number | null;
  militaryIndex: number;
  electricity: number;
  crown: number;
  nationalism: boolean;
  forwardCommandLevel: number;
  capitalLost: boolean;
};

export type StrikeResult = {
  perBlock: number;
  blockEnergy: number;
  blocks: number;
  limitedByStock: boolean;
  units: number;
  weaponEquivalent: number;
  energySpent: number;
  energyLeft: number;
  damagePerWeapon: number;
  tierMultiplier: number;
  bonus: number;
  bonusParts: { military: number; nationalism: number; command: number };
  capitalFactor: number;
  damage: number;
  range: { min: number; max: number; critMax: number };
  expected: number;
  xp: number;
};

export function damagePerWeaponU29(rs: Ruleset, strength: number): number {
  const d = rs.combat.damage.value;
  return d.base + d.coef * Math.pow(strength / d.strengthRef, d.exp);
}

export function militaryBonus(rs: Ruleset, index: number, electricity: number, crown: number): number {
  return rs.combat.militaryIndexBonus.value.coef * (index / 10) * (electricity / 10) * crown;
}

export function strike(rs: Ruleset, i: StrikeInput) {
  const c = new Check();
  c.int('level', 'Niveau', i.level, 1, UI_LIMITS.levelMax);
  c.int('strength', 'Force', i.strength, 0, UI_LIMITS.skillMax);
  c.int('energy', 'Énergie', i.energy, 0, 100000);
  c.int('tier', 'Tier', i.tier, 1, 5);
  c.optInt('stock', 'Stock', i.stock, 0);
  c.num('militaryIndex', 'Indice militaire', i.militaryIndex, 0, 10);
  c.num('electricity', 'Indice électricité', i.electricity, 0, 10);
  c.int('forwardCommandLevel', 'Commandement avancé', i.forwardCommandLevel, 0, rs.convoys.maxLevel.value);
  if (![1, 1.1, 1.2, 1.3].includes(i.crown)) c.add('Couronne : 1, 1,1, 1,2 ou 1,3.', 'crown');
  if (c.failed) return fail<StrikeResult>(c.errors);

  const cb = rs.combat;
  const perBlock = weaponsPer10(rs, i.level);
  const heavy = i.unit !== 'weapons';
  const blockEnergy = heavy ? cb.heavyBlock.value : cb.energyBlock.value.size;
  const warnings: string[] = [];
  let blocks: number;
  if (i.energy === 0) blocks = 0;
  else if (heavy) blocks = Math.floor(i.energy / blockEnergy); // blocs entiers uniquement, minimum 40
  else blocks = Math.ceil(Math.max(i.energy, cb.energyBlock.value.minEnergy) / blockEnergy);
  if (heavy && i.energy > 0 && i.energy < blockEnergy) warnings.push(`Moins de ${blockEnergy} énergie : aucune frappe possible avec des ${i.unit === 'ships' ? 'navires' : 'drones'}.`);
  let limitedByStock = false;
  if (i.stock !== null) {
    const covered = Math.floor(i.stock / perBlock);
    if (covered < blocks) {
      blocks = covered;
      limitedByStock = true;
    }
  }
  const units = blocks * perBlock;
  const weaponEquivalent = heavy ? units * cb.heavyWeaponEquivalent.value : units;
  // Énergie dépensée : toute l'énergie si le stock suffit (armes), sinon les blocs couverts.
  const energySpent = blocks === 0 ? 0 : !heavy && !limitedByStock ? Math.max(i.energy, cb.energyBlock.value.minEnergy) : blocks * blockEnergy;
  const dpw = damagePerWeaponU29(rs, i.strength);
  const tm = cb.tierMultiplier.value[i.tier - 1] ?? 1;
  const parts = {
    military: militaryBonus(rs, i.militaryIndex, i.electricity, i.crown),
    nationalism: i.nationalism ? cb.nationalismBonus.value : 0,
    command: i.forwardCommandLevel * rs.convoys.structures.value.command.bonusPerLevel,
  };
  const bonus = parts.military + parts.nationalism + parts.command;
  const capitalFactor = i.capitalLost ? cb.capitalLossFactor.value : 1;
  const damage = weaponEquivalent * dpw * tm * (1 + bonus) * capitalFactor;
  const roll = cb.roll.value;
  const range = {
    min: blocks ? Math.max(1, Math.floor(damage * (1 - roll.swing))) : 0,
    max: blocks ? Math.max(1, Math.floor(damage * (1 + roll.swing))) : 0,
    critMax: blocks ? Math.max(1, Math.floor(damage * (1 + roll.swing) * roll.critMultiplier)) : 0,
  };
  if (limitedByStock) warnings.push('Stock insuffisant : la frappe ne dépense que l’énergie couverte par tes armes, en blocs entiers ; le reste reste dans ta barre.');
  if (!heavy && i.energy > 0 && i.energy % 10 !== 0) warnings.push(cb.energyBlock.note ?? '');
  if (i.capitalLost) warnings.push('Malus de capitale appliqué : seulement pendant les 30 jours qui suivent la perte de la capitale de ton pays.');

  return ok(
    rs,
    {
      perBlock,
      blockEnergy,
      blocks,
      limitedByStock,
      units,
      weaponEquivalent,
      energySpent,
      energyLeft: Math.max(0, i.energy - energySpent),
      damagePerWeapon: dpw,
      tierMultiplier: tm,
      bonus,
      bonusParts: parts,
      capitalFactor,
      damage,
      range,
      expected: damage * (1 - roll.critChance + roll.critChance * roll.critMultiplier),
      xp: Math.floor(Math.floor(energySpent / 10) * strikeXpPer10(rs, heavy, i.tier)),
    },
    {
      sourceIds: ['formula-reference', 'update-29', 'war'],
      assumptions: [
        `${perBlock} ${heavy ? (i.unit === 'ships' ? 'navire(s)' : 'drone(s)') : 'arme(s)'} par bloc de ${blockEnergy} énergie au niveau ${i.level}.`,
        heavy ? 'Navires et drones : blocs de 40 entiers, minimum 40 ; chaque unité frappe comme 4,4 armes de son tier.' : 'Armes : toute l’énergie est dépensée, par blocs de 10 arrondis au supérieur, minimum 10.',
        'Bonus militaire, nationalisme et commandement avancé s’additionnent ; seul le malus de capitale multiplie à part.',
        'Dégâts théoriques avant tirage : ±10 % uniforme, critique ×1,5 avec 5 % de chance, arrondi vers le bas, minimum 1.',
        'L’XP dépend du type et du tier de l’équipement (20 à 30 par 10 énergie avec des armes, 22 à 33 avec des drones ou navires, ×2 en Heure dorée), pas de la Force ni des dégâts.',
      ],
      warnings: warnings.filter(Boolean),
    },
  );
}

/* ---------- Fiche 10 : coût par dégât selon le tier ---------- */

export type WeaponRoiInput = Omit<StrikeInput, 'tier' | 'stock' | 'unit'> & { prices: (number | null)[] };

export type WeaponRoiRow = { tier: number; weapons: number; damage: number; cost: number | null; costPer1000: number | null; damagePerEnergy: number };

export function weaponRoi(rs: Ruleset, i: WeaponRoiInput) {
  const c = new Check();
  i.prices.forEach((p, k) => c.optNum(`prices.${k}`, `Prix T${k + 1}`, p, 0));
  if (i.prices.length !== 5) c.add('Cinq prix attendus (T1 à T5).', 'prices');
  if (c.failed) return fail<{ rows: WeaponRoiRow[]; best: number | null; xp: number }>(c.errors);
  const rows: WeaponRoiRow[] = [];
  let xp = 0;
  for (let t = 1; t <= 5; t++) {
    const s = strike(rs, { ...i, tier: t, stock: null, unit: 'weapons' });
    if (!s.ok) return fail<{ rows: WeaponRoiRow[]; best: number | null; xp: number }>(s.errors);
    const r = s.value.result;
    xp = r.xp;
    const price = i.prices[t - 1] ?? null;
    const cost = price === null ? null : r.units * price;
    rows.push({ tier: t, weapons: r.units, damage: r.damage, cost, costPer1000: cost === null || r.damage === 0 ? null : (cost / r.damage) * 1000, damagePerEnergy: r.energySpent ? r.damage / r.energySpent : 0 });
  }
  const priced = rows.filter((r) => r.costPer1000 !== null);
  const best = priced.length ? priced.reduce((a, b) => ((b.costPer1000 as number) < (a.costPer1000 as number) ? b : a)).tier : null;
  return ok(
    rs,
    { rows, best, xp },
    {
      sourceIds: ['formula-reference', 'update-29'],
      assumptions: [
        'Même niveau, Force, énergie et bonus pour chaque tier : seul le multiplicateur de tier (1 / 1,5 / 2 / 2,5 / 3) change.',
        'Le nombre d’armes brûlées dépend du niveau et de l’énergie, pas du tier.',
        'Coût = armes consommées × prix saisi ; dégâts théoriques avant tirage. Un prix manquant laisse le coût inconnu.',
      ],
      warnings: priced.length < 5 ? ['Prix manquants : comparaison limitée aux tiers renseignés.'] : [],
    },
  );
}
