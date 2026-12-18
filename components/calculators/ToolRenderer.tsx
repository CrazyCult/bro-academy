'use client';

import { tr } from '@/lib/tr';
import dynamic from 'next/dynamic';
import type { ComponentType } from 'react';

type ToolProps = { context: 'sheet' | 'standalone'; syncUrl: boolean };

function Loading() {
  return <div className="panel panel-pad meta" role="status">{tr("Chargement du calculateur…")}</div>;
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
  entreprise: dynamic(() => import('./economy/UpgradeTool'), { loading: Loading }),
  production: dynamic(() => import('./economy/ProductionTool'), { loading: Loading }),
  commerce: dynamic(() => import('./economy/TradeTool'), { loading: Loading }),
  energie: dynamic(() => import('./economy/EnergyTool'), { loading: Loading }),
  degats: dynamic(() => import('./combat/DamageTool'), { loading: Loading }),
  armes: dynamic(() => import('./combat/WeaponsTool'), { loading: Loading }),
  sieges: dynamic(() => import('./politics/SeatsTool'), { loading: Loading }),
  'calendrier-electoral': dynamic(() => import('./politics/CalendarTool'), { loading: Loading }),
  majorite: dynamic(() => import('./politics/MajorityTool'), { loading: Loading }),
  recette: dynamic(() => import('./economy/RecipeTool'), { loading: Loading }),
  rentabilite: dynamic(() => import('./economy/ProfitTool'), { loading: Loading }),
  infrastructures: dynamic(() => import('./economy/InfrastructureTool'), { loading: Loading }),
  entrepot: dynamic(() => import('./economy/WarehouseTool'), { loading: Loading }),
  voyage: dynamic(() => import('./economy/TravelTool'), { loading: Loading }),
  'combat-collectif': dynamic(() => import('./combat/TeamTool'), { loading: Loading }),
  naval: dynamic(() => import('./combat/NavalTool'), { loading: Loading }),
  'budget-militaire': dynamic(() => import('./combat/MilitaryBudgetTool'), { loading: Loading }),
  mercenaire: dynamic(() => import('./combat/MercenaryTool'), { loading: Loading }),
  salaire: dynamic(() => import('./economy/WageTool'), { loading: Loading }),
  ideologies: dynamic(() => import('./politics/IdeologyTool'), { loading: Loading }),
};

export function hasToolComponent(id: string): boolean {
  return id in COMPONENTS;
}

export function ToolRenderer({ id, ...props }: ToolProps & { id: string }) {
  const C = COMPONENTS[id];
  if (!C) return null;
  return <C {...props} />;
}
