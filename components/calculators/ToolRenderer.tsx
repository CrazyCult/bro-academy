'use client';

import dynamic from 'next/dynamic';
import type { ComponentType } from 'react';

type ToolProps = { context: 'sheet' | 'standalone'; syncUrl: boolean };

function Loading() {
  return <div className="panel panel-pad meta" role="status">Chargement du calculateur…</div>;
}

/**
 * Registre des composants de calculateurs, chargés à la demande (Partie A §17 :
 * chargement différé des outils non visibles). Ajouter ici un nouvel outil publié.
 */
const COMPONENTS: Record<string, ComponentType<ToolProps>> = {
  entrainement: dynamic(() => import('./training/TrainingTool'), { loading: Loading }),
  'plan-competences': dynamic(() => import('./training/PlanTool'), { loading: Loading }),
  'xp-niveau': dynamic(() => import('./xp/XpTool'), { loading: Loading }),
  stockage: dynamic(() => import('./storage/StorageTool'), { loading: Loading }),
  convoi: dynamic(() => import('./convoy/ConvoyTool'), { loading: Loading }),
  'amortissement-convoi': dynamic(() => import('./convoy/RoiTool'), { loading: Loading }),
  'budget-or': dynamic(() => import('./gold/BudgetTool'), { loading: Loading }),
  'financer-objectif': dynamic(() => import('./gold/GoalTool'), { loading: Loading }),
  'gold-rush': dynamic(() => import('./gold/GoldRushTool'), { loading: Loading }),
  'banque-mondiale': dynamic(() => import('./gold/BankTool'), { loading: Loading }),
};

export function hasToolComponent(id: string): boolean {
  return id in COMPONENTS;
}

export function ToolRenderer({ id, ...props }: ToolProps & { id: string }) {
  const C = COMPONENTS[id];
  if (!C) return null;
  return <C {...props} />;
}
