import { describe, expect, it } from 'vitest';
import { activeRuleset as rs } from '@/lib/rules/registry';
import { rawContent, recipe } from '@/lib/formulas/recipes';
import { companyLevelExp, electricityIndex, ideologyCompare, infrastructure, profit, wagePer10 } from '@/lib/formulas/industry';
import { devastation, militaryBudget, naval, teamCombat, type Side } from '@/lib/formulas/military';
import { courierTier, travelMinutesU29, travelPlan, warehousePlan } from '@/lib/formulas/logistics';
import { LAWS, REGIMES } from '@/lib/politics/laws';

const val = <T,>(c: { ok: boolean; value?: { result: T } }) => {
  if (!c.ok) throw new Error(JSON.stringify(c));
  return c.value!.result;
};

describe('Recettes (Companies & Production, 6 déc.)', () => {
  it('un navire vaut 4 armes de son tier en matière', () => {
    expect(rawContent(rs, 'ship', 1, 'iron', 'fuel')).toBe(40);
    expect(rawContent(rs, 'ship', 3, 'iron', 'fuel')).toBe(140);
    expect(rawContent(rs, 'drone', 5, 'iron', 'fuel')).toBe(400);
    expect(rawContent(rs, 'weapon', 5, 'iron', 'fuel')).toBe(100);
  });
  it('10 navires T1 : composants puis matières, stocks déduits', () => {
    const r = val(recipe(rs, { kind: 'ship', tier: 1, raw: 'iron', component: 'fuel', quantity: 10, stocks: { construction: 5 }, prices: {}, productPrice: null }));
    const g = Object.fromEntries(r.lines.map((l) => [l.key, l.missing]));
    expect(g).toMatchObject({ construction: 15, fuel: 10, electronics: 10, iron: 75, wood: 75, coal: 50, oil: 50, copper: 50, cotton: 50 });
    expect(r.makeCost).toBeNull();
  });
  it('billets T3 : 90 pétrole par unité', () => {
    const r = val(recipe(rs, { kind: 'ticket', tier: 3, raw: 'iron', component: 'fuel', quantity: 2, stocks: {}, prices: { oil: 0.1 }, productPrice: 25 }));
    expect(r.lines[0]).toMatchObject({ key: 'oil', gross: 180 });
    expect(r.makeCost).toBeCloseTo(18);
    expect(r.buyProductCost).toBe(50);
  });
});

describe('Entreprises et salaires', () => {
  it('EXP : tableau du Book', () => {
    expect([2, 5, 10, 50].map((n) => companyLevelExp(rs, 'raw', 1, n))).toEqual([200, 1600, 5400, 68600]);
    expect([2, 5, 10, 50].map((n) => companyLevelExp(rs, 'factory', 1, n))).toEqual([275, 2200, 7425, 94325]);
    expect(companyLevelExp(rs, 'factory', 5, 10)).toBe(Math.round(7425 * 0.4));
  });
  it('salaire = base + Éco × mult ÷ 100, au centime inférieur', () => {
    expect(wagePer10(rs, 1, 1, 50)).toBe(1.5);
    expect(wagePer10(rs, 0.5, 0.33, 10)).toBe(0.53);
  });
  it('rentabilité : usine T1, salaire, vente taxée', () => {
    const r = val(profit(rs, { kind: 'weapon', tier: 1, raw: 'iron', component: 'fuel', units: 50, energy: 100, pay: 'wage', wageBase: 1, wageMultiplier: 1, workerEconomy: 50, share: 0.1, productionTax: 0.1, sellPrice: 2, sellTax: 0.1, inputPrices: { iron: 0.05 }, investment: 100, shiftsPerDay: 2 }));
    expect(r.taxUnits).toBe(0);
    expect(r.wageCost).toBe(15);
    expect(r.inputCost).toBeCloseTo(25);
    expect(r.revenue).toBe(100);
    expect(r.sellTax).toBe(10);
    expect(r.net).toBeCloseTo(50);
    expect(r.paybackShifts).toBe(2);
  });
});

describe('Infrastructures', () => {
  const zero = { hospital: 0, school: 0, militaryBase: 0, missileSystem: 0, industrialZone: 0, powerPlant: 0 };
  it('électricité = offre / demande plafonnée', () => {
    expect(electricityIndex(rs, { ...zero, powerPlant: 1, hospital: 2 }).index).toBe(10);
    expect(electricityIndex(rs, { ...zero, powerPlant: 1, hospital: 2, school: 2, industrialZone: 1 }).index).toBeCloseTo(20 / 3);
    expect(electricityIndex(rs, { ...zero, hospital: 2 }).index).toBe(0);
    expect(electricityIndex(rs, { ...zero, powerPlant: 1 }).index).toBe(10);
  });
  it('facture et capacité 140 à 10/10', () => {
    const r = val(infrastructure(rs, { counts: { ...zero, powerPlant: 5 }, building: 'industrialZone', add: 2, indexes: { health: 0, education: 0, industry: 10, military: 0 }, expectedIndex: 10, crown: 1, rawPrices: {} }));
    expect(r.gold).toBe(44);
    expect(r.raws.find((x) => x.key === 'coal')?.quantity).toBe(84);
    expect(r.before.capacityWorkers).toBe(140);
    expect(r.after.bonuses.industry).toBeCloseTo(0.25);
  });
});

describe('Idéologies', () => {
  it('socialisme +0,15 au facteur industriel ; libéralisme plancher 1/10', () => {
    const r = val(ideologyCompare(rs, { industry: 0, electricity: 0, crown: 1, workshopLevel: 0, baseUnits: 100, trainingSeconds: 1000, trainingCut: 0.8, regenBonus: 0, damageBonus: 0, baseDamage: 1000 }));
    const by = Object.fromEntries(r.rows.map((x) => [x.id, x])) as Record<string, (typeof r.rows)[number]>;
    expect(by.socialism!.units).toBeCloseTo(115);
    expect(by.liberalism!.trainingSeconds).toBeCloseTo(100);
    expect(by.conservatism!.regenPerHour).toBeCloseTo(75);
    expect(by.nationalism!.damage).toBeCloseTo(1100);
  });
});

describe('Guerre', () => {
  it('dévastation : égalité 50 %, moitié 30 %, écrasement ~10 %, 0–0 rien', () => {
    expect(devastation(rs, 100, 100)).toBeCloseTo(0.5);
    expect(devastation(rs, 50, 100)).toBeCloseTo(0.3);
    expect(devastation(rs, 0, 100)).toBeCloseTo(0.1);
    expect(devastation(rs, 0, 0)).toBe(0);
  });
  const bon = { militaryIndex: 0, electricity: 0, crown: 1, nationalism: false, capitalLost: false };
  const row = (count: number, energy: number) => ({ label: '', count, level: 30, strength: 100, energy, tier: 1, unit: 'weapons' as const, stock: null, forwardCommandLevel: 0 });
  it('combat collectif : addition des lignes', () => {
    const a: Side = { name: 'A', bonuses: bon, rows: [row(2, 300)] };
    const d: Side = { name: 'D', bonuses: bon, rows: [row(1, 300)] };
    const r = val(teamCombat(rs, { mode: 'land', attacker: a, defender: d }));
    expect(r.attacker.expected).toBeCloseTo(2 * r.defender.expected);
    expect(r.leader).toBe('attacker');
    expect(r.devastation).toBeCloseTo(0.3);
  });
  it('naval : avance ⌊(A − D)/2⌋, débarquement repoussé à égalité', () => {
    const a: Side = { name: 'A', bonuses: bon, rows: [{ ...row(3, 400), unit: 'ships' }] };
    const d: Side = { name: 'D', bonuses: bon, rows: [{ ...row(1, 400), unit: 'ships' }] };
    const r = val(naval(rs, { attacker: a, defender: d, assaultAttacker: a, assaultDefender: d, includeAssault: false }));
    expect(r.landingWon).toBe(true);
    expect(r.headStart).toBe(Math.floor((r.landingAttacker.expected - r.landingDefender.expected) / 2));
    const tie = val(naval(rs, { attacker: d, defender: d, assaultAttacker: a, assaultDefender: d, includeAssault: true }));
    expect(tie.landingWon).toBe(false);
    expect(tie.assaultLeader).toBeNull();
  });
  it('budget militaire : armes et boissons', () => {
    const r = val(militaryBudget(rs, { fighters: 10, level: 30, strength: 100, days: 2, regenEnergyPerDay: 1440, foodTier: 1, foodUnitsPerDay: 10, drinkEnergyPerDay: 100, tier: 1, unit: 'weapons', weaponPrice: 1, foodPrice: 0.5, stockWeapons: 0, bonuses: bon }));
    expect(r.energyPerFighterDay).toBe(1640);
    expect(r.drinks).toBe(2000);
    expect(r.drinkCost).toBeCloseTo(200);
    expect(r.goldRushMax).toBe(100);
  });
});

describe('Entrepôt et voyages', () => {
  it('loyer 15 n², capacités × n', () => {
    const r = val(warehousePlan(rs, { level: 10, weeks: 2, items: [{ label: '', family: 'ship', tier: 3, quantity: 10000, price: 1, shelfRoom: 0 }] }));
    expect(r.rent).toBe(1500);
    expect(r.periodCost).toBe(3000);
    expect(r.rows[0]!).toMatchObject({ capacity: 9990, surplus: 10, fits: false, minLevel: null });
  });
  it('rachat à 50 % à l’expiration', () => {
    const r = val(warehousePlan(rs, { level: 1, weeks: 1, items: [{ label: '', family: 'raw', tier: 1, quantity: 1000, price: 0.03, shelfRoom: 400 }] }));
    expect(r.rows[0]!.expiryBought).toBe(600);
    expect(r.expiryGold).toBe(9);
  });
  it('vols et coursiers', () => {
    expect(travelMinutesU29(rs, 1000, 1)).toBe(34);
    expect(travelMinutesU29(rs, 1000, 5)).toBe(16);
    expect(courierTier(rs, 8000)).toBe(4);
    expect(courierTier(rs, 1000)).toBe(1);
    expect(courierTier(rs, 12000)).toBe(5);
    const r = val(travelPlan(rs, { distanceKm: 1000, tier: 1, departUtc: '2026-12-10T10:00', ticketPrices: [null, null, null, null, null], bordersOpen: false, destinationIndependent: false, hasRight: false }));
    expect(r.arrivalUtc).toBe('2026-12-10T10:34:00.000Z');
    expect(r.allowed).toBe(false);
  });
});

describe('Registre politique', () => {
  it('chaque loi a un nom, une majorité et une source dans les deux langues', () => {
    expect(LAWS.length).toBeGreaterThan(30);
    for (const l of LAWS) {
      expect(l.name.fr && l.name.en && l.effect.fr && l.effect.en, l.id).toBeTruthy();
      expect(l.sourceIds.length, l.id).toBeGreaterThan(0);
    }
    expect(new Set(LAWS.map((l) => l.id)).size).toBe(LAWS.length);
    expect(REGIMES.map((r) => r.id)).toEqual(['democracy', 'monarchy', 'one-party', 'military', 'dictatorship']);
  });
});
