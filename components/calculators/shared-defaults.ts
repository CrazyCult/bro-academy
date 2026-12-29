import type { ProfitInput } from '@/lib/formulas/industry';
import type { WageInput, Worker } from '@/lib/formulas/wages';
import type { BudgetMilInput, SideBonuses } from '@/lib/formulas/military';
import type { ProductionInput } from '@/lib/formulas/economy-u29';
import type { MajorityInput } from '@/lib/formulas/politics';
import type { BudgetInput, GoalInput } from '@/lib/formulas/gold';
import type { RoiInput } from '@/lib/formulas/convoys';
import type { MercInput } from '@/lib/formulas/mercenary';

export type MercUiDefaults = MercInput & { advanced: boolean };
import { NO_REDUCTIONS, trainingCost } from '@/lib/formulas/training';
import { activeRuleset } from '@/lib/rules/registry';

/**
 * Types et valeurs d'exemple partagés entre outils, pour que les transferts
 * (outil A → outil B) n'importent jamais le module React d'un autre outil.
 */
export type BudgetUi = Omit<BudgetInput, 'missedDays'> & { missedDaysText: string };
export const BUDGET_DEFAULTS: BudgetUi = {
  days: 7, premiumMode: 'none', premiumDays: 0, missionsPerDay: 3, resupply: true, streakStart: 1, missedDaysText: '',
  goldRushDays: 0, goldRushEnergy: 0, drinksBought: 0, consumables: 0, otherExpenses: 0, tradeNet: 0,
  levelFrom: null, levelTo: null, otherOneOff: 0, weeklyWar: false, weeklyOthers: 0, weeklyLevel: null,
};

export type GoalUi = GoalInput;
/** Exemple : objectif = coût d’entraînement Force 58 → 100 calculé par le moteur ; autres valeurs fictives. */
export const GOAL_DEFAULTS: GoalUi = { reserve: 1000, goal: trainingCost(activeRuleset, 58, 100), keep: 200, netPerDay: 70 };

export type RoiUi = RoiInput;
export const ROI_DEFAULTS: RoiUi = {
  type: 'hospital',
  level: 10,
  materialsValue: null,
  hospital: { capShare: 0, energyValue: null },
  academy: { skill: 'strength', from: 58, to: 100, education: 50, reductions: { ...NO_REDUCTIONS } },
  workshop: { units: null, industryFactor: 1, netPrice: null },
  command: { damage: null, otherBonus: 0 },
};

export const goalFrom = (p: Partial<GoalUi>): GoalUi => ({ reserve: 0, goal: 0, keep: 0, netPerDay: null, ...p });

/* ---------- Phase 3 : valeurs d'exemple partagées pour les transferts ---------- */


export const PROFIT_DEFAULTS: ProfitInput = {
  kind: 'weapon', tier: 1, raw: 'iron', component: 'construction', units: 50, energy: 100, pay: 'self',
  wageBase: 1, wageMultiplier: 1, workerEconomy: 50, share: 0.2, productionTax: 0.1,
  sellPrice: null, sellTax: 0.1, inputPrices: {}, investment: null, shiftsPerDay: 1,
};
export const profitFrom = (p: Partial<ProfitInput>): ProfitInput => ({ ...PROFIT_DEFAULTS, ...p, inputPrices: { ...PROFIT_DEFAULTS.inputPrices, ...(p.inputPrices ?? {}) } });

export const NO_SIDE_BONUS: SideBonuses = { militaryIndex: 0, electricity: 0, crown: 1, nationalism: false, capitalLost: false };

export const PRODUCTION_DEFAULTS: ProductionInput = {
  level: 25, education: 50, economy: 50, kind: 'raw', companyLevel: 1, tier: 1, ownResource: false, resourceBonus: 0, industry: 0, electricity: 0, crown: 1,
  socialism: false, workshopLevel: 0, crowd: 1, pioneer: 1, capitalLost: false, premium: false, energyBefore: 0, shiftEnergy: 100, unitPrice: null,
};

export const MILBUDGET_DEFAULTS: BudgetMilInput = {
  fighters: 10, level: 30, strength: 100, days: 1, regenEnergyPerDay: 1440, foodTier: 1, foodUnitsPerDay: 10, drinkEnergyPerDay: 0, tier: 1, unit: 'weapons',
  weaponPrice: null, foodPrice: null, stockWeapons: 0, bonuses: { ...NO_SIDE_BONUS },
};

export const MAJORITY_DEFAULTS: MajorityInput = { rule: 'simple', seats: 20, president: true, vacant: 0, yes: 9, no: 7, abstain: 2 };

/** Salaire rentable (fiches 04, 05, 26) : mine de fer niveau 1, poste de 100 énergie ; prix et change à saisir. */
export const WAGE_PROFILES: Worker[] = [
  { label: 'Débutant', level: 10, economy: 10, education: 10 },
  { label: 'Intermédiaire', level: 30, economy: 50, education: 50 },
  { label: 'Avancé', level: 60, economy: 150, education: 150 },
];
export const WAGE_DEFAULTS: WageInput = {
  kind: 'raw', tier: 1, raw: 'iron', component: 'construction', companyLevel: 1,
  source: 'engine', observedBasis: 'shift', observedUnits: null,
  level: 30, economy: 50, education: 50,
  ownResource: false, resourceBonus: 0, industry: 0, electricity: 0, crown: 1, socialism: false, workshopLevel: 0, crowd: 1, pioneer: 1, capitalLost: false, premium: false,
  energyBefore: 0, energy: 100, shiftsPerDay: 1, workers: 1,
  priceCurrency: 'gold', sellPrice: null, inputPrices: {}, fixedPerShift: 0, fixedPerDay: 0,
  market: 'global', saleTax: 0.1, productionTax: 0.1, fx: null, incomeTax: 0.1, margin: 0.2,
  pay: 'wage', wageBase: 1, wageMultiplier: 0, share: 0.5,
  profiles: WAGE_PROFILES.map((p) => ({ ...p })), sensPrices: [null, null, null, null, null],
};
export const wageFrom = (p: Partial<WageInput>): WageInput => ({ ...WAGE_DEFAULTS, ...p, inputPrices: { ...(p.inputPrices ?? {}) }, profiles: (p.profiles ?? WAGE_DEFAULTS.profiles).map((x) => ({ ...x })), sensPrices: [...(p.sensPrices ?? WAGE_DEFAULTS.sensPrices)] });

/** Simulateur de contrats mercenaires (fiche 15) : exemple neutre, prix à saisir. */
const N5 = (): (number | null)[] => [null, null, null, null, null];
export const MERC_DEFAULTS: MercUiDefaults = {
  advanced: false,
  level: 30, strength: 100, energy: 245, militaryIndex: 0, electricity: 0, crown: 1, nationalism: false, forwardCommandLevel: 0, capitalLost: false,
  regenBonus: 0, conservatism: false, hospitalLevel: 0, startUtcHour: null, premium: false, checkInMinutes: 10,
  mode: 'capacity', goal: 'minCost', durationHours: 1, targetDamage: 1_000_000, maxDelayHours: null, offerGold: null, offerBasis: 'target', budget: null,
  primary: 'w1', filler: 1,
  weaponPrices: N5(), dronePrices: N5(), weaponStock: N5(), droneStock: N5(), weaponClient: N5(), droneClient: N5(), buyMunitions: true,
  makeWeapons: false, craftTier: 1, ironPrice: null, craftExtra: null,
  consumables: 'none', foodTier: 1, foodPrice: null, foodStock: null, foodClient: null, foodEatenToday: 0, drinkStock: null,
  travelCost: null, otherCost: null, opportunity: false, workGoldPerEnergy: null,
  pricing: 'margin', margin: 25, minFee: null, feeRate: 0, fixedFee: null, roundStep: 1,
};

/** Version simple : seuls les champs visibles comptent ; tout le reste reprend la valeur d'exemple. */
export function simplifyMerc(i: MercUiDefaults): MercInput {
  const D = MERC_DEFAULTS;
  const slot = Number(i.primary.slice(1)) - 1;
  const only = (arr: (number | null)[], keep: boolean) => arr.map((x, k) => (keep && k === slot ? x : null));
  const w = i.primary.startsWith('w');
  return {
    ...i,
    mode: i.mode === 'optimize' ? 'capacity' : i.mode,
    goal: D.goal, maxDelayHours: null, budget: null,
    filler: null,
    weaponPrices: only(i.weaponPrices, w), dronePrices: only(i.dronePrices, !w),
    weaponStock: D.weaponStock, droneStock: D.droneStock, weaponClient: D.weaponClient, droneClient: D.droneClient, buyMunitions: true,
    makeWeapons: w && i.makeWeapons, craftTier: slot + 1,
    // Les deux façons (avec et sans boissons) sont calculées pour les comparer ; la case cochée décide de celle retenue.
    consumables: 'buy', preferPolicy: i.consumables === 'none' ? 'none' : 'buy',
    foodTier: D.foodTier, foodPrice: null, foodStock: null, foodClient: null, foodEatenToday: 0, drinkStock: null,
    regenBonus: 0, conservatism: false, hospitalLevel: 0, startUtcHour: null, premium: false, checkInMinutes: D.checkInMinutes,
    travelCost: null, otherCost: null, opportunity: false, workGoldPerEnergy: null,
    pricing: 'margin', minFee: null, feeRate: 0, fixedFee: null, roundStep: D.roundStep,
  };
}
