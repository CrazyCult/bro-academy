import { z } from 'zod';
import type { GoalInput } from '@/lib/formulas/gold';
import { trainingCost } from '@/lib/formulas/training';
import { activeRuleset } from '@/lib/rules/registry';

/** Partagé entre les outils qui envoient un montant vers « Financer un objectif ». */
export const GOAL_TOOL_ID = 'financer-objectif';

export type GoalUi = GoalInput;

export const goalSchema: z.ZodType<GoalUi> = z.object({
  reserve: z.number(),
  goal: z.number(),
  keep: z.number(),
  netPerDay: z.number().nullable(),
});

/** Exemple : objectif = coût d’entraînement Force 58 → 100 calculé par le moteur ; autres valeurs fictives. */
export const GOAL_DEFAULTS: GoalUi = { reserve: 1000, goal: trainingCost(activeRuleset, 58, 100), keep: 200, netPerDay: 70 };
