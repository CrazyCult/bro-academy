import type { Ruleset } from '@/lib/rules/u29-2026-12-28';
import { weaponsPer10 } from './combat';
import { strike, type StrikeInput, type Unit } from './combat-u29';
import { Check, fail, ok } from './result';

/* Fiches 11, 12, 15 : simulations collectives. Aucune prédiction de victoire : potentiel des ressources déclarées. */

export type SideBonuses = {
  militaryIndex: number;
  electricity: number;
  crown: number;
  nationalism: boolean;
  capitalLost: boolean;
};

export type FighterRow = {
  label: string;
  count: number;
  level: number;
  strength: number;
  /** Énergie dépensée par joueur pendant la guerre. */
  energy: number;
  tier: number;
  unit: Unit;
  /** Stock par joueur (null = suffisant). */
  stock: number | null;
  forwardCommandLevel: number;
};

export type Side = { name: string; bonuses: SideBonuses; rows: FighterRow[] };

export type RowResult = { label: string; count: number; expected: number; min: number; max: number; units: number; energy: number; xp: number };
export type SideResult = { name: string; rows: RowResult[]; expected: number; min: number; max: number; units: number; energy: number };

export function sideDamage(rs: Ruleset, side: Side, forceUnit?: Unit): { result: SideResult; errors: string[] } {
  const rows: RowResult[] = [];
  const errors: string[] = [];
  for (const [k, r] of side.rows.entries()) {
    const input: StrikeInput = {
      level: r.level,
      strength: r.strength,
      energy: r.energy,
      tier: r.tier,
      unit: forceUnit ?? r.unit,
      stock: r.stock,
      militaryIndex: side.bonuses.militaryIndex,
      electricity: side.bonuses.electricity,
      crown: side.bonuses.crown,
      nationalism: side.bonuses.nationalism,
      forwardCommandLevel: r.forwardCommandLevel,
      capitalLost: side.bonuses.capitalLost,
    };
    const s = strike(rs, input);
    if (!s.ok) {
      errors.push(...s.errors.map((e) => `${side.name}, ligne ${k + 1} : ${e.message}`));
      continue;
    }
    const v = s.value.result;
    rows.push({ label: r.label || `Ligne ${k + 1}`, count: r.count, expected: v.expected * r.count, min: v.range.min * r.count, max: v.range.critMax * r.count, units: v.units * r.count, energy: v.energySpent * r.count, xp: v.xp * r.count });
  }
  const sum = (f: (x: RowResult) => number) => rows.reduce((a, x) => a + f(x), 0);
  return { result: { name: side.name, rows, expected: sum((x) => x.expected), min: sum((x) => x.min), max: sum((x) => x.max), units: sum((x) => x.units), energy: sum((x) => x.energy) }, errors };
}

/** Part de bâtiments rasés dans la région du perdant. */
export function devastation(rs: Ruleset, loserDamage: number, winnerDamage: number): number {
  if (loserDamage <= 0 && winnerDamage <= 0) return 0;
  const d = rs.war.devastation.value;
  return d.base + d.coef * Math.min(1, winnerDamage > 0 ? loserDamage / winnerDamage : 1);
}

function checkRows(c: Check, side: Side, prefix: string) {
  if (side.rows.length === 0) c.add(`${side.name} : ajoute au moins une ligne.`, `${prefix}.rows`);
  side.rows.forEach((r, k) => c.int(`${prefix}.rows.${k}.count`, `${side.name}, ligne ${k + 1} : nombre de joueurs`, r.count, 0, 10000));
}

export type TeamInput = { mode: 'land' | 'rebellion'; attacker: Side; defender: Side };
export type TeamResult = {
  attacker: SideResult;
  defender: SideResult;
  leader: 'attacker' | 'defender' | 'tie';
  ratio: number | null;
  devastation: number;
  devastatedRegion: string;
};

export function teamCombat(rs: Ruleset, i: TeamInput) {
  const c = new Check();
  checkRows(c, i.attacker, 'attacker');
  checkRows(c, i.defender, 'defender');
  if (c.failed) return fail<TeamResult>(c.errors);
  const a = sideDamage(rs, i.attacker);
  const d = sideDamage(rs, i.defender);
  if (a.errors.length || d.errors.length) return fail<TeamResult>([...a.errors, ...d.errors].map((message) => ({ message })));
  const A = a.result.expected;
  const D = d.result.expected;
  const leader = A > D ? 'attacker' : A < D ? 'defender' : 'tie';
  const dev = leader === 'attacker' ? devastation(rs, D, A) : devastation(rs, A, D);
  return ok(
    rs,
    {
      attacker: a.result,
      defender: d.result,
      leader,
      ratio: D > 0 ? A / D : null,
      devastation: dev,
      devastatedRegion: i.mode === 'rebellion' ? 'la région rebelle' : leader === 'attacker' ? 'la région cible' : 'non précisée par le Book pour une attaque terrestre ratée (il ne cite que la cible prise et l’assaut naval raté)',
    } as TeamResult,
    {
      sourceIds: ['war', 'formula-reference'],
      status: 'estimate',
      assumptions: [
        'Dégâts attendus = moyenne de la formule officielle, tirage ±10 % et 5 % de critiques ×1,5 compris ; fourchette = toutes les frappes au plus bas / au plus haut.',
        'Chaque ligne suppose que ses joueurs dépensent l’énergie indiquée pendant les 24 h, au front du bon camp.',
        'À l’expiration, les dégâts totaux décident : l’attaquant doit être strictement devant ; égalité = défense tenue.',
        'Rasé = 10 % + 40 % × (dégâts du perdant / dégâts du gagnant), plafonné à 50 %. En rébellion, la région rebelle subit toujours la perte.',
        'Potentiel des ressources déclarées, pas une prédiction : la mobilisation réelle décide.',
      ],
    },
  );
}

/* ---------- Fiche 12 : guerre navale ---------- */

export type NavalInput = { attacker: Side; defender: Side; assaultAttacker: Side; assaultDefender: Side; includeAssault: boolean };
export type NavalResult = {
  landingAttacker: SideResult;
  landingDefender: SideResult;
  landingWon: boolean;
  headStart: number;
  assaultAttacker: SideResult | null;
  assaultDefender: SideResult | null;
  assaultTotalAttacker: number | null;
  assaultLeader: 'attacker' | 'defender' | 'tie' | null;
  devastation: number | null;
};

export function naval(rs: Ruleset, i: NavalInput) {
  const c = new Check();
  checkRows(c, i.attacker, 'attacker');
  checkRows(c, i.defender, 'defender');
  if (c.failed) return fail<NavalResult>(c.errors);
  const la = sideDamage(rs, i.attacker, 'ships');
  const ld = sideDamage(rs, i.defender, 'ships');
  const errs = [...la.errors, ...ld.errors];
  if (errs.length) return fail<NavalResult>(errs.map((message) => ({ message })));
  const A = la.result.expected;
  const D = ld.result.expected;
  const landingWon = A > D;
  const headStart = landingWon ? Math.floor((A - D) / rs.war.landingHeadStartDivisor.value) : 0;
  let aa: SideResult | null = null;
  let ad: SideResult | null = null;
  let total: number | null = null;
  let leader: NavalResult['assaultLeader'] = null;
  let dev: number | null = null;
  if (landingWon && i.includeAssault) {
    const x = sideDamage(rs, i.assaultAttacker);
    const y = sideDamage(rs, i.assaultDefender);
    const e2 = [...x.errors, ...y.errors];
    if (e2.length) return fail<NavalResult>(e2.map((message) => ({ message })));
    if (x.result.rows.some((r, k) => i.assaultAttacker.rows[k]?.unit === 'ships') || y.result.rows.some((r, k) => i.assaultDefender.rows[k]?.unit === 'ships')) {
      return fail<NavalResult>([{ message: 'Assaut : armes ou drones seulement, pas de navires.' }]);
    }
    aa = x.result;
    ad = y.result;
    total = headStart + aa.expected;
    leader = total > ad.expected ? 'attacker' : total < ad.expected ? 'defender' : 'tie';
    dev = leader === 'attacker' ? devastation(rs, ad.expected, total) : devastation(rs, total, ad.expected);
  }
  return ok(
    rs,
    { landingAttacker: la.result, landingDefender: ld.result, landingWon, headStart, assaultAttacker: aa, assaultDefender: ad, assaultTotalAttacker: total, assaultLeader: leader, devastation: dev },
    {
      sourceIds: ['war'],
      status: 'estimate',
      assumptions: [
        'Débarquement 24 h : navires seulement des deux côtés, blocs entiers de 40 énergie, chaque navire frappe comme 4,4 armes de son tier.',
        'Attaquants strictement devant : l’assaut s’ouvre avec une avance de ⌊(A − D) / 2⌋ pour l’attaquant, 0 pour le défenseur. Sinon la guerre s’arrête et rien n’est rasé.',
        'Assaut 24 h aux règles terrestres (armes ou drones). Victoire : la région est prise ; défaite : la région côtière de l’attaquant est rasée.',
        'Dégâts attendus (moyenne), pas une prédiction.',
      ],
      warnings: landingWon ? [] : ['Débarquement repoussé avec ces forces : pas d’assaut.'],
    },
  );
}

/* ---------- Fiche 15 : budget et logistique ---------- */

export type BudgetMilInput = {
  fighters: number;
  level: number;
  strength: number;
  days: number;
  /** Énergie naturelle par joueur et par jour (régénération). */
  regenEnergyPerDay: number;
  foodTier: number;
  foodUnitsPerDay: number;
  drinkEnergyPerDay: number;
  tier: number;
  unit: Unit;
  weaponPrice: number | null;
  foodPrice: number | null;
  stockWeapons: number;
  bonuses: SideBonuses;
};

export type BudgetMilResult = {
  energyPerFighterDay: number;
  totalEnergy: number;
  unitsNeeded: number;
  unitsToBuy: number;
  foodUnits: number;
  drinks: number;
  weaponCost: number | null;
  foodCost: number | null;
  drinkCost: number;
  total: number | null;
  expectedDamage: number;
  goldRushMax: number;
};

export function militaryBudget(rs: Ruleset, i: BudgetMilInput) {
  const c = new Check();
  c.int('fighters', 'Combattants', i.fighters, 1, 10000);
  c.int('days', 'Jours', i.days, 1, 90);
  c.int('level', 'Niveau', i.level, 1, 1000);
  c.int('strength', 'Force', i.strength, 0, 3000);
  c.num('regenEnergyPerDay', 'Énergie naturelle / jour', i.regenEnergyPerDay, 0, 5000);
  c.int('foodTier', 'Tier de nourriture', i.foodTier, 1, 5);
  c.int('foodUnitsPerDay', 'Rations / jour', i.foodUnitsPerDay, 0, rs.energy.foodDailyUnits.value.premium);
  c.num('drinkEnergyPerDay', 'Énergie en boissons / jour', i.drinkEnergyPerDay, 0, 100000);
  c.int('tier', 'Tier', i.tier, 1, 5);
  c.optNum('weaponPrice', 'Prix unitaire', i.weaponPrice, 0);
  c.optNum('foodPrice', 'Prix de la nourriture', i.foodPrice, 0);
  c.int('stockWeapons', 'Stock existant', i.stockWeapons, 0);
  if (c.failed) return fail<BudgetMilResult>(c.errors);

  const food = (rs.energy.foodEnergy.value[i.foodTier - 1] ?? 0) * i.foodUnitsPerDay;
  const perDay = i.regenEnergyPerDay + food + i.drinkEnergyPerDay;
  const totalEnergy = perDay * i.days * i.fighters;
  const heavy = i.unit !== 'weapons';
  const block = heavy ? rs.combat.heavyBlock.value : rs.combat.energyBlock.value.size;
  const perBlock = weaponsPer10(rs, i.level);
  const blocksPerFighter = heavy ? Math.floor((perDay * i.days) / block) : Math.ceil((perDay * i.days) / block);
  const unitsNeeded = blocksPerFighter * perBlock * i.fighters;
  const unitsToBuy = Math.max(0, unitsNeeded - i.stockWeapons);
  const s = strike(rs, {
    level: i.level,
    strength: i.strength,
    energy: Math.round(perDay * i.days),
    tier: i.tier,
    unit: i.unit,
    stock: null,
    militaryIndex: i.bonuses.militaryIndex,
    electricity: i.bonuses.electricity,
    crown: i.bonuses.crown,
    nationalism: i.bonuses.nationalism,
    forwardCommandLevel: 0,
    capitalLost: i.bonuses.capitalLost,
  });
  const expectedDamage = s.ok ? s.value.result.expected * i.fighters : 0;
  const foodUnits = i.foodUnitsPerDay * i.days * i.fighters;
  const drinks = i.drinkEnergyPerDay * i.days * i.fighters;
  const drinkCost = drinks * rs.energy.drinkPrice.value;
  const weaponCost = i.weaponPrice === null ? null : unitsToBuy * i.weaponPrice;
  const foodCost = i.foodPrice === null ? (foodUnits === 0 ? 0 : null) : foodUnits * i.foodPrice;
  const total = weaponCost === null || foodCost === null ? null : weaponCost + foodCost + drinkCost;
  const gr = rs.goldRush;
  const goldRushMax = Math.min(gr.dailyCap.value, Math.floor(perDay / 10) * gr.goldPer10Energy.value);
  return ok(
    rs,
    { energyPerFighterDay: perDay, totalEnergy, unitsNeeded, unitsToBuy, foodUnits, drinks, weaponCost, foodCost, drinkCost, total, expectedDamage, goldRushMax },
    {
      sourceIds: ['war', 'energy', 'daily'],
      status: 'estimate',
      assumptions: [
        'Énergie d’un combattant = régénération + rations × énergie du tier + boissons ; toute l’énergie part en frappes.',
        heavy ? 'Drones ou navires : blocs entiers de 40 énergie, chaque unité frappe comme 4,4 armes de son tier.' : 'Armes : blocs de 10 énergie, l’énergie totale de la période est arrondie au bloc supérieur une seule fois (la règle s’applique en réalité à chaque frappe).',
        'Boissons à 0,10 gold par point d’énergie. Rations limitées à 10 par jour (20 Premium).',
        'Gold Rush (week-end 15–17 h UTC) : jusqu’à 1 gold par 10 énergie de frappe, 100 gold max par jour et par joueur — affiché pour une journée de Gold Rush, non déduit du budget.',
      ],
    },
  );
}
