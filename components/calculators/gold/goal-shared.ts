import { z } from 'zod';
import { GOAL_DEFAULTS, type GoalUi } from '../shared-defaults';

export const GOAL_TOOL_ID = 'financer-objectif';
export { GOAL_DEFAULTS };
export type { GoalUi };

export const goalSchema: z.ZodType<GoalUi> = z.object({
  reserve: z.number(),
  goal: z.number(),
  keep: z.number(),
  netPerDay: z.number().nullable(),
});
