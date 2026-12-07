import { NO_REDUCTIONS } from '@/lib/formulas/training';
import type { TrainingInput } from '@/lib/formulas/training';

export type TrainingUi = TrainingInput & { startDate: string };

/** Valeurs d'exemple (cas de référence du cahier des charges), partagées serveur/client. */
export const TRAINING_DEFAULTS: TrainingUi = {
  skill: 'strength',
  from: 58,
  to: 100,
  education: 50,
  reductions: { ...NO_REDUCTIONS },
  gold: null,
  planning: { enabled: false, startHour: 20, windowStart: 8, windowEnd: 23 },
  startDate: '',
};
