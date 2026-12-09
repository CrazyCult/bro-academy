import { PUBLISHED_SHEETS, type CategoryId } from '@/lib/catalog';
import { ACTIVE_RULESET_ID } from '@/lib/rules/registry';

/**
 * Registre typé des calculateurs (Partie B §10 `ToolMeta`).
 * Un calculateur a son propre slug, jamais un numéro de fiche.
 * Seuls les outils « published » apparaissent dans la navigation.
 */
export type ToolIcon =
  | 'dumbbell' | 'list-ordered' | 'trending-up' | 'package' | 'truck' | 'scale'
  | 'coins' | 'target' | 'zap' | 'landmark'
  | 'wrench' | 'factory' | 'arrow-left-right' | 'battery-charging' | 'swords' | 'crosshair' | 'pie-chart' | 'gavel' | 'calendar-clock';

export type ToolMeta = {
  id: string;
  sheetId: string;
  title: string;
  /** Bénéfice utilisateur en une ligne (ce que l'on obtient). */
  benefit: string;
  category: CategoryId;
  icon: ToolIcon;
  inputSchemaVersion: number;
  supportedRulesets: string[];
  status: 'draft' | 'published' | 'outdated';
  keywords: string[];
};

const RS = [ACTIVE_RULESET_ID];

export const TOOLS: ToolMeta[] = [
  {
    id: 'entrainement', sheetId: '01', title: 'Entraînement', benefit: 'Coût, durée et date de fin d’un objectif de compétence',
    category: 'progression', icon: 'dumbbell', inputSchemaVersion: 1, supportedRulesets: RS, status: 'published',
    keywords: ['training', 'force', 'strength', 'éducation', 'education', 'économie', 'economy', 'durée', 'coût', 'compétence'],
  },
  {
    id: 'plan-competences', sheetId: '01', title: 'Plan multi-compétences', benefit: 'Comparer les ordres d’entraînement de Force, Éducation et Économie',
    category: 'progression', icon: 'list-ordered', inputSchemaVersion: 1, supportedRulesets: RS, status: 'published',
    keywords: ['plan', 'ordre', 'séquence', 'force', 'éducation', 'économie', 'bonus productif'],
  },
  {
    id: 'xp-niveau', sheetId: '01', title: 'XP et niveau', benefit: 'XP restante, énergie théorique et gold jusqu’au niveau visé',
    category: 'progression', icon: 'trending-up', inputSchemaVersion: 1, supportedRulesets: RS, status: 'published',
    keywords: ['xp', 'niveau', 'level', 'expérience', 'heure dorée', 'golden hour', 'énergie max'],
  },
  {
    id: 'stockage', sheetId: '01', title: 'Stockage', benefit: 'Capacité par article et par tier selon niveau, Force et Économie',
    category: 'progression', icon: 'package', inputSchemaVersion: 1, supportedRulesets: RS, status: 'published',
    keywords: ['stockage', 'storage', 'capacité', 'inventaire', 't1', 't5', 'surplus'],
  },
  {
    id: 'convoi', sheetId: '02', title: 'Convois', benefit: 'Matériaux, manquants, frais et coût complet d’un panier de structures',
    category: 'progression', icon: 'truck', inputSchemaVersion: 1, supportedRulesets: RS, status: 'published',
    keywords: ['convoi', 'convoy', 'hôpital', 'académie', 'atelier', 'commandement', 'matériaux', 'chantier'],
  },
  {
    id: 'amortissement-convoi', sheetId: '02', title: 'Amortissement d’un convoi', benefit: 'Gain d’une structure sur sept jours, comparé à son coût',
    category: 'progression', icon: 'scale', inputSchemaVersion: 1, supportedRulesets: RS, status: 'published',
    keywords: ['amortissement', 'rentabilité', 'roi', 'convoi', 'hôpital', 'régénération'],
  },
  {
    id: 'budget-or', sheetId: '03', title: 'Revenus en or', benefit: 'Gold brut, dépenses et gold net sur une période',
    category: 'economie', icon: 'coins', inputSchemaVersion: 1, supportedRulesets: RS, status: 'published',
    keywords: ['budget', 'gold', 'or', 'revenus', 'missions', 'ravitaillement', 'série', 'streak', 'premium'],
  },
  {
    id: 'financer-objectif', sheetId: '03', title: 'Financer un objectif', benefit: 'Or manquant et délai théorique pour une dépense',
    category: 'economie', icon: 'target', inputSchemaVersion: 1, supportedRulesets: RS, status: 'published',
    keywords: ['objectif', 'épargne', 'réserve', 'délai', 'financer'],
  },
  {
    id: 'gold-rush', sheetId: '03', title: 'Rentabilité Gold Rush', benefit: 'Gain plafonné, coût de l’énergie et des armes, marge',
    category: 'economie', icon: 'zap', inputSchemaVersion: 1, supportedRulesets: RS, status: 'published',
    keywords: ['gold rush', 'week-end', 'frappes', 'boissons', 'armes', 'marge'],
  },
  {
    id: 'banque-mondiale', sheetId: '03', title: 'Banque mondiale', benefit: 'Prix de rachat, recette attendue et comparaison au marché',
    category: 'economie', icon: 'landmark', inputSchemaVersion: 1, supportedRulesets: RS, status: 'published',
    keywords: ['banque mondiale', 'world bank', 'rachat', 'matières premières', 'raw', 'plancher', 'devise', 'fx'],
  },
  {
    id: 'entreprise', sheetId: '04', title: 'Amélioration d’entreprise', benefit: 'Gold et matériau brûlé pour monter une entreprise de niveau',
    category: 'economie', icon: 'wrench', inputSchemaVersion: 1, supportedRulesets: RS, status: 'published',
    keywords: ['entreprise', 'company', 'upgrade', 'amélioration', 'niveau', 'burn', 'fer', 'iron', 'stock', 'usine'],
  },
  {
    id: 'production', sheetId: '05', title: 'Production d’un poste', benefit: 'Unités produites, fatigue, matière consommée et XP d’un poste de travail',
    category: 'economie', icon: 'factory', inputSchemaVersion: 1, supportedRulesets: RS, status: 'published',
    keywords: ['production', 'travail', 'work', 'rendement', 'fatigue', 'industrie', 'électricité', 'couronne', 'pionnier', 'affluence'],
  },
  {
    id: 'commerce', sheetId: '07', title: 'Marge commerciale', benefit: 'Taxes, marge nette et prix d’équilibre d’un achat-revente',
    category: 'economie', icon: 'arrow-left-right', inputSchemaVersion: 1, supportedRulesets: RS, status: 'published',
    keywords: ['marché', 'market', 'taxe', 'tax', 'import', 'export', 'marge', 'revente', 'trading', 'accord commercial'],
  },
  {
    id: 'energie', sheetId: '08', title: 'Planificateur d’énergie', benefit: 'Temps de remplissage, énergie perdue au plafond, nourriture et boissons',
    category: 'progression', icon: 'battery-charging', inputSchemaVersion: 1, supportedRulesets: RS, status: 'published',
    keywords: ['énergie', 'energy', 'régénération', 'regen', 'nourriture', 'food', 'boisson', 'drink', 'heure dorée', 'golden hour', 'hôpital'],
  },
  {
    id: 'degats', sheetId: '09', title: 'Dégâts d’une frappe', benefit: 'Dégâts attendus, fourchette et énergie consommée d’une frappe U29',
    category: 'militaire', icon: 'swords', inputSchemaVersion: 1, supportedRulesets: RS, status: 'published',
    keywords: ['dégâts', 'damage', 'frappe', 'strike', 'combat', 'guerre', 'drones', 'navires', 'critique', 'bonus militaire'],
  },
  {
    id: 'armes', sheetId: '10', title: 'Rentabilité des armes', benefit: 'Coût pour 1 000 dégâts de chaque tier d’arme',
    category: 'militaire', icon: 'crosshair', inputSchemaVersion: 1, supportedRulesets: RS, status: 'published',
    keywords: ['armes', 'weapons', 't1', 't5', 'tier', 'coût par dégât', 'rentabilité'],
  },
  {
    id: 'sieges', sheetId: '16', title: 'Répartition des sièges', benefit: 'Sièges par parti au plus fort reste, seuil et égalités',
    category: 'politique', icon: 'pie-chart', inputSchemaVersion: 1, supportedRulesets: RS, status: 'published',
    keywords: ['sièges', 'seats', 'élections', 'parlement', 'plus fort reste', 'seuil', 'parti', 'législatives'],
  },
  {
    id: 'calendrier-electoral', sheetId: '16', title: 'Calendrier électoral', benefit: 'Dates des prochains scrutins et date d’éligibilité au vote',
    category: 'politique', icon: 'calendar-clock', inputSchemaVersion: 1, supportedRulesets: RS, status: 'published',
    keywords: ['calendrier', 'élections', 'scrutin', 'présidentielle', 'législatives', 'électeur', 'citoyenneté', 'date'],
  },
  {
    id: 'majorite', sheetId: '18', title: 'Majorités parlementaires', benefit: 'Voix nécessaires et résultat d’un vote selon le type de loi',
    category: 'politique', icon: 'gavel', inputSchemaVersion: 1, supportedRulesets: RS, status: 'published',
    keywords: ['majorité', 'loi', 'vote', 'parlement', 'deux tiers', '2/3', 'défiance', 'régime', 'souveraineté'],
  },
];

export const PUBLISHED_TOOLS = TOOLS.filter((t) => t.status === 'published');

export function getTool(id: string): ToolMeta | undefined {
  return PUBLISHED_TOOLS.find((t) => t.id === id);
}

export function toolHref(id: string, locale = 'fr'): string {
  return `/${locale}/calculateurs/${id}/`;
}

export function toolsForSheet(sheetId: string): ToolMeta[] {
  const sheet = PUBLISHED_SHEETS.find((s) => s.id === sheetId);
  if (!sheet) return [];
  return sheet.calculators.map((c) => getTool(c)).filter((t): t is ToolMeta => Boolean(t));
}

export function sheetForTool(t: ToolMeta) {
  return PUBLISHED_SHEETS.find((s) => s.id === t.sheetId);
}

/** Intégrité : chaque outil cité par une fiche existe et pointe vers elle. */
export function toolIssues(): string[] {
  const issues: string[] = [];
  for (const s of PUBLISHED_SHEETS) {
    for (const c of s.calculators) {
      const t = getTool(c);
      if (!t) issues.push(`Fiche ${s.id} : outil ${c} inconnu ou non publié`);
      else if (t.sheetId !== s.id) issues.push(`Outil ${c} rattaché à ${t.sheetId}, cité par ${s.id}`);
    }
  }
  return issues;
}
