import { PUBLISHED_SHEETS, type CategoryId } from '@/lib/catalog';
import { ACTIVE_RULESET_ID } from '@/lib/rules/registry';
import { getRenderLocale } from '@/lib/i18n';

/**
 * Registre typé des calculateurs (Partie B §10 `ToolMeta`).
 * Un calculateur a son propre slug, jamais un numéro de fiche.
 * Seuls les outils « published » apparaissent dans la navigation.
 */
export type ToolIcon =
  | 'dumbbell' | 'list-ordered' | 'trending-up' | 'package' | 'truck' | 'scale'
  | 'coins' | 'target' | 'zap' | 'landmark'
  | 'wrench' | 'factory' | 'arrow-left-right' | 'battery-charging' | 'swords' | 'crosshair' | 'pie-chart' | 'gavel' | 'calendar-clock'
  | 'workflow' | 'piggy-bank' | 'users' | 'ship' | 'wallet' | 'flag' | 'building' | 'warehouse' | 'plane';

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
    id: 'armes', sheetId: '10', title: 'Rentabilité des armes et drones', benefit: 'Combinaison d’armes et de drones la plus rentable pour ton énergie, ton budget ou ton objectif',
    category: 'militaire', icon: 'crosshair', inputSchemaVersion: 1, supportedRulesets: RS, status: 'published',
    keywords: ['armes', 'weapons', 'drones', 'drone', 't1', 't5', 'tier', 'coût par dégât', 'rentabilité', 'combinaison', 'optimisation', 'budget', 'objectif de dégâts', 'stock', 'seuil de rentabilité'],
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
  {
    id: 'recette', sheetId: '06', title: 'Chaîne de fabrication', benefit: 'Composants et matières à réunir pour un produit, stocks déduits, coût fabriquer / acheter',
    category: 'economie', icon: 'workflow', inputSchemaVersion: 1, supportedRulesets: RS, status: 'published',
    keywords: ['recette', 'recipe', 'chaîne', 'composants', 'navire', 'drone', 'matériaux de construction', 'carburant', 'électronique', 'matières'],
  },
  {
    id: 'rentabilite', sheetId: '26', title: 'Rentabilité industrielle', benefit: 'Marge d’un poste après intrants, salaire, taxes ; amortissement de l’entreprise',
    category: 'economie', icon: 'piggy-bank', inputSchemaVersion: 1, supportedRulesets: RS, status: 'published',
    keywords: ['rentabilité', 'profit', 'marge', 'salaire', 'wage', 'part de production', 'taxe de production', 'amortissement', 'roi'],
  },
  {
    id: 'salaire', sheetId: '26', title: 'Salaire rentable', benefit: 'Salaire ou part de production à offrir sans produire à perte, et bénéfice du patron',
    category: 'economie', icon: 'coins', inputSchemaVersion: 1, supportedRulesets: RS, status: 'published',
    keywords: ['salaire', 'wage', 'paie', 'recruter', 'embaucher', 'offre d’emploi', 'part de production', 'share', 'multiplicateur', 'patron', 'bénéfice', 'marge', 'change', 'impôt', 'mine', 'usine'],
  },
  {
    id: 'combat-collectif', sheetId: '11', title: 'Simulation de guerre collective', benefit: 'Dégâts attendus de deux camps et part de bâtiments rasés',
    category: 'militaire', icon: 'users', inputSchemaVersion: 1, supportedRulesets: RS, status: 'published',
    keywords: ['guerre', 'war', 'camp', 'mobilisation', 'collectif', 'front', 'rébellion', 'dévastation', 'rasé'],
  },
  {
    id: 'naval', sheetId: '12', title: 'Guerre navale', benefit: 'Débarquement aux navires, avance d’assaut et issue de l’assaut',
    category: 'militaire', icon: 'ship', inputSchemaVersion: 1, supportedRulesets: RS, status: 'published',
    keywords: ['naval', 'navires', 'ships', 'débarquement', 'landing', 'assaut', 'côtier', 'mer'],
  },
  {
    id: 'mercenaire', sheetId: '15', title: 'Rentabilité mercenaire', benefit: 'Dégâts possibles, coût réel et prix à facturer pour un contrat de combat',
    category: 'militaire', icon: 'wallet', inputSchemaVersion: 1, supportedRulesets: RS, status: 'published',
    keywords: ['mercenaire', 'mercenary', 'contrat', 'devis', 'prix', 'tarif', 'marge', 'bénéfice', 'offre', 'dégâts par heure', 'rentabilité', 'combat', 'drones', 'armes', 'boissons'],
  },
  {
    id: 'budget-militaire', sheetId: '15', title: 'Budget et logistique militaire', benefit: 'Armes, rations, boissons et gold pour tenir un front plusieurs jours',
    category: 'militaire', icon: 'wallet', inputSchemaVersion: 1, supportedRulesets: RS, status: 'published',
    keywords: ['budget', 'logistique', 'armes', 'nourriture', 'boissons', 'préparer', 'guerre', 'stock'],
  },
  {
    id: 'ideologies', sheetId: '20', title: 'Comparateur d’idéologies', benefit: 'Effet de chaque idéologie sur ta production, ton entraînement, ta régénération et tes dégâts',
    category: 'politique', icon: 'flag', inputSchemaVersion: 1, supportedRulesets: RS, status: 'published',
    keywords: ['idéologie', 'ideology', 'nationalisme', 'socialisme', 'libéralisme', 'conservatisme', 'bonus'],
  },
  {
    id: 'infrastructures', sheetId: '23', title: 'Coûts et effets des infrastructures', benefit: 'Facture d’un chantier, électricité avant / après et bonus d’indice',
    category: 'economie', icon: 'building', inputSchemaVersion: 1, supportedRulesets: RS, status: 'published',
    keywords: ['infrastructure', 'bâtiment', 'hôpital', 'école', 'base militaire', 'missiles', 'osb', 'centrale', 'électricité', 'indice', 'city score'],
  },
  {
    id: 'entrepot', sheetId: '30', title: 'Entrepôt et stockage', benefit: 'Loyer, place par objet, niveau minimal et rachat à l’expiration',
    category: 'economie', icon: 'warehouse', inputSchemaVersion: 1, supportedRulesets: RS, status: 'published',
    keywords: ['entrepôt', 'warehouse', 'loyer', 'stockage', 'capacité', 'expiration', 'surplus', 'banque mondiale'],
  },
  {
    id: 'voyage', sheetId: '31', title: 'Durée et coût des voyages', benefit: 'Durée de vol par tier, heure d’arrivée, coût et droit d’entrée',
    category: 'diplomatie', icon: 'plane', inputSchemaVersion: 1, supportedRulesets: RS, status: 'published',
    keywords: ['voyage', 'travel', 'vol', 'billet', 'ticket', 'distance', 'frontières', 'permis', 'arrivée'],
  },
];

export const PUBLISHED_TOOLS = TOOLS.filter((t) => t.status === 'published');

export function getTool(id: string): ToolMeta | undefined {
  return PUBLISHED_TOOLS.find((t) => t.id === id);
}

export function toolHref(id: string, locale: string = getRenderLocale()): string {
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

/**
 * Intégrité : chaque outil cité par une fiche existe ; chaque outil publié a une fiche d'attache
 * publiée qui le cite. Une fiche peut emprunter l'outil d'une autre fiche (guides).
 */
export function toolIssues(): string[] {
  const issues: string[] = [];
  for (const s of PUBLISHED_SHEETS) {
    for (const c of s.calculators) if (!getTool(c)) issues.push(`Fiche ${s.id} : outil ${c} inconnu ou non publié`);
  }
  for (const t of PUBLISHED_TOOLS) {
    const home = PUBLISHED_SHEETS.find((s) => s.id === t.sheetId);
    if (!home) issues.push(`Outil ${t.id} : fiche d’attache ${t.sheetId} non publiée`);
    else if (!home.calculators.includes(t.id)) issues.push(`Outil ${t.id} absent de sa fiche d’attache ${t.sheetId}`);
  }
  return issues;
}
