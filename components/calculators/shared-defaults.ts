import type { BudgetInput, GoalInput } from '@/lib/formulas/gold';
import type { RoiInput } from '@/lib/formulas/convoys';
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
  levelFrom: null, levelTo: null, otherOneOff: 0,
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
