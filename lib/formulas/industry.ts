import type { BuildingId, IdeologyId, IndexId, Ruleset } from '@/lib/rules/u29-2026-12-10';
import { MATERIAL_ORDER } from '@/lib/rules/u29-2026-12-06';
import type { MaterialId } from '@/lib/rules/types';
import { directNeeds, type ItemKey, type ProductKind } from './recipes';
import { Check, fail, floorCents, ok } from './result';

/* ---------- Fiches 05 / 26 : rentabilité industrielle ---------- */

export type PayMode = 'self' | 'wage' | 'share';

export type ProfitInput = {
  kind: ProductKind;
  tier: number;
  raw: MaterialId;
  component: 'construction' | 'fuel' | 'electronics';
  /** Unités produites par le poste (sortie totale avant taxe et parts). */
  units: number;
  /** Énergie dépensée par le poste. */
  energy: number;
  pay: PayMode;
  wageBase: number;
  wageMultiplier: number;
  workerEconomy: number;
  share: number;
  /** Taxe de production en nature (Resource Plant uniquement). */
  productionTax: number;
  /** Prix de vente d'une unité du produit. */
  sellPrice: number | null;
  /** Taxe sur la vente (taxe sur le revenu au marché local, export au global). */
  sellTax: number;
  /** Prix unitaires des intrants (matières ou composants). */
  inputPrices: Partial<Record<ItemKey, number | null>>;
  /** Investissement à amortir (fondation + améliorations), facultatif. */
  investment: number | null;
  shiftsPerDay: number;
};

export type ProfitResult = {
  taxUnits: number;
  workerUnits: number;
  ownerUnits: number;
  wagePer10: number;
  wageCost: number;
  inputCost: number | null;
  inputLines: { key: ItemKey; perUnit: number; quantity: number; price: number | null }[];
  revenue: number | null;
  sellTax: number | null;
  net: number | null;
  perUnit: number | null;
  per100Energy: number | null;
  paybackShifts: number | null;
  paybackDays: number | null;
};

/** Salaire par bloc de 10 énergie : base + Économie × multiplicateur ÷ 100, arrondi au centime inférieur. */
export function wagePer10(rs: Ruleset, base: number, multiplier: number, economy: number): number {
  return floorCents(base + (economy * multiplier) / rs.wages.formula.value.economyDivisor);
}

export function profit(rs: Ruleset, i: ProfitInput) {
  const c = new Check();
  c.num('units', 'Unités produites', i.units, 0, 10_000_000);
  c.int('energy', 'Énergie du poste', i.energy, 0, 1_000_000);
  c.int('tier', 'Tier', i.tier, 1, 5);
  if (i.pay === 'wage') {
    c.num('wageBase', 'Salaire de base', i.wageBase, 0);
    c.num('wageMultiplier', 'Multiplicateur', i.wageMultiplier, 0, rs.wages.formula.value.multiplierMax);
    c.int('workerEconomy', 'Économie du travailleur', i.workerEconomy, 0, 3000);
  }
  if (i.pay === 'share') c.num('share', 'Part de production', i.share, rs.wages.shareMin.value, 1);
  c.num('productionTax', 'Taxe de production', i.productionTax, 0, rs.market.tax.value.maxRate);
  c.num('sellTax', 'Taxe sur la vente', i.sellTax, 0, rs.market.tax.value.maxRate);
  c.optNum('sellPrice', 'Prix de vente', i.sellPrice, 0);
  c.optNum('investment', 'Investissement', i.investment, 0);
  c.num('shiftsPerDay', 'Postes par jour', i.shiftsPerDay, 0, 1000);
  if (c.failed) return fail<ProfitResult>(c.errors);

  const warnings: string[] = [];
  const assumptions: string[] = [];
  const isRaw = i.kind === 'raw';
  const taxUnits = isRaw ? i.units * i.productionTax : 0;
  const afterTax = i.units - taxUnits;
  const workerUnits = i.pay === 'share' ? Math.min(i.units * i.share, afterTax) : 0;
  const ownerUnits = afterTax - workerUnits;
  const w10 = i.pay === 'wage' ? wagePer10(rs, i.wageBase, i.wageMultiplier, i.workerEconomy) : 0;
  const wageCost = i.pay === 'wage' ? (w10 * i.energy) / 10 : 0;

  // Intrants : la recette s'applique à toute la sortie.
  const needs = directNeeds(rs, i.kind, i.tier, i.raw, i.component);
  const inputLines = (Object.entries(needs) as [ItemKey, number][]).map(([key, perUnit]) => ({ key, perUnit, quantity: perUnit * i.units, price: i.inputPrices[key] ?? null }));
  const inputUnknown = inputLines.some((l) => l.price === null);
  const inputCost = inputUnknown ? null : inputLines.reduce((a, l) => a + l.quantity * (l.price ?? 0), 0);

  const revenue = i.sellPrice === null ? null : ownerUnits * i.sellPrice;
  const sellTax = revenue === null ? null : revenue > 0 && i.sellTax > 0 ? Math.max(rs.market.tax.value.minMoneyTax, Math.floor(revenue * i.sellTax * 100) / 100) : 0;
  const net = revenue === null || sellTax === null || inputCost === null ? null : revenue - sellTax - inputCost - wageCost;
  const perUnit = net === null || ownerUnits <= 0 ? null : net / ownerUnits;
  const per100Energy = net === null || i.energy <= 0 ? null : (net / i.energy) * 100;
  const paybackShifts = net !== null && i.investment !== null && net > 0 ? Math.ceil(i.investment / net) : null;
  const paybackDays = paybackShifts !== null && i.shiftsPerDay > 0 ? paybackShifts / i.shiftsPerDay : null;

  if (isRaw) assumptions.push(`Taxe de production en nature sur la sortie totale (Resource Plant), ${Math.round(i.productionTax * 100)} % ; l’arrondi d’une fraction d’unité n’est pas documenté : le calcul garde les décimales.`);
  if (i.pay === 'share') assumptions.push('Part du travailleur calculée sur la sortie totale, plafonnée à ce qui reste après la taxe de production ; décimales conservées.');
  if (i.pay === 'wage') assumptions.push('Salaire versé par l’employeur ; la taxe sur le revenu est retenue sur le salaire du travailleur, elle ne s’ajoute pas au coût.');
  if (i.pay === 'self') assumptions.push('Travail dans sa propre entreprise : aucun salaire, la production reste dans l’entreprise.');
  assumptions.push('Prix, salaire et intrants saisis dans la même monnaie : aucune conversion de change.');
  if (inputUnknown && inputLines.length) warnings.push('Prix d’intrant manquant : coût et marge inconnus.');
  if (i.sellPrice === null) warnings.push('Prix de vente à saisir pour calculer la marge.');

  return ok(
    rs,
    { taxUnits, workerUnits, ownerUnits, wagePer10: w10, wageCost, inputCost, inputLines, revenue, sellTax, net, perUnit, per100Energy, paybackShifts, paybackDays },
    { sourceIds: ['companies', 'stats', 'energy', 'formula-reference'], assumptions, warnings, status: isRaw || i.pay === 'share' ? 'estimate' : 'exact-model' },
  );
}

/* ---------- Fiche 23 : infrastructures ---------- */

export const BUILDING_ORDER: BuildingId[] = ['hospital', 'school', 'militaryBase', 'missileSystem', 'industrialZone', 'powerPlant'];
export const BUILDING_LABELS: Record<BuildingId, string> = {
  hospital: 'Hôpital',
  school: 'École',
  militaryBase: 'Base militaire',
  missileSystem: 'Système de missiles',
  industrialZone: 'Zone industrielle (OSB)',
  powerPlant: 'Centrale électrique',
};
export const INDEX_LABELS: Record<IndexId, string> = { health: 'Santé', education: 'Éducation', industry: 'Industrie', military: 'Militaire', electricity: 'Électricité' };

/** Électricité d'une région : 10 × min(1, offre / demande) ; sans centrale 0 ; centrales sans consommateur 10. */
export function electricityIndex(rs: Ruleset, counts: Record<BuildingId, number>): { supply: number; demand: number; index: number } {
  const b = rs.infrastructure.buildings.value;
  let supply = 0;
  let demand = 0;
  for (const id of BUILDING_ORDER) {
    const e = b[id].electricity * (counts[id] ?? 0);
    if (e > 0) supply += e;
    else demand -= e;
  }
  const index = supply <= 0 ? 0 : demand <= 0 ? 10 : 10 * Math.min(1, supply / demand);
  return { supply, demand, index };
}

export type InfraIndexes = { health: number; education: number; industry: number; military: number };

export type InfraInput = {
  counts: Record<BuildingId, number>;
  building: BuildingId;
  add: number;
  indexes: InfraIndexes;
  /** Indice attendu après construction pour l'indice nourri par le bâtiment (rang : à estimer soi-même). */
  expectedIndex: number | null;
  crown: number;
  rawPrices: Partial<Record<MaterialId, number | null>>;
};

export type InfraSide = { electricity: number; supply: number; demand: number; bonuses: Record<keyof InfraIndexes, number>; capacityWorkers: number };

export type InfraResult = {
  gold: number;
  raws: { key: MaterialId; quantity: number; price: number | null }[];
  rawCost: number | null;
  totalCost: number | null;
  before: InfraSide;
  after: InfraSide;
};

function side(rs: Ruleset, counts: Record<BuildingId, number>, idx: InfraIndexes, crown: number): InfraSide {
  const e = electricityIndex(rs, counts);
  const m = rs.infrastructure.indexBonusMax.value;
  const f = (k: keyof InfraIndexes) => m[k] * (idx[k] / 10) * (e.index / 10) * crown;
  const cap = rs.infrastructure.capacity.value;
  return {
    electricity: e.index,
    supply: e.supply,
    demand: e.demand,
    bonuses: { health: f('health'), education: f('education'), industry: f('industry'), military: f('military') },
    capacityWorkers: cap.baseWorkers + idx.industry * cap.workersPerIndustryPoint * (e.index / 10),
  };
}

export function infrastructure(rs: Ruleset, i: InfraInput) {
  const c = new Check();
  const lim = rs.infrastructure.perLaw.value;
  c.int('add', 'Bâtiments à construire', i.add, lim.min, lim.max);
  for (const id of BUILDING_ORDER) c.int(`counts.${id}`, `Nombre actuel — ${BUILDING_LABELS[id]}`, i.counts[id], 0, 100000);
  for (const k of ['health', 'education', 'industry', 'military'] as const) c.num(`indexes.${k}`, `Indice ${INDEX_LABELS[k]}`, i.indexes[k], 0, 10);
  if (i.expectedIndex !== null) c.num('expectedIndex', 'Indice attendu', i.expectedIndex, 0, 10);
  if (![1, 1.1, 1.2, 1.3].includes(i.crown)) c.add('Couronne : 1, 1,1, 1,2 ou 1,3.', 'crown');
  for (const [k, v] of Object.entries(i.rawPrices)) c.optNum(`rawPrices.${k}`, `Prix ${k}`, v, 0);
  if (c.failed) return fail<InfraResult>(c.errors);

  const def = rs.infrastructure.buildings.value[i.building];
  const raws = MATERIAL_ORDER.map((key, k) => ({ key, quantity: (def.raws[k] ?? 0) * i.add, price: i.rawPrices[key] ?? null }));
  const rawUnknown = raws.some((r) => r.price === null);
  const rawCost = rawUnknown ? null : raws.reduce((a, r) => a + r.quantity * (r.price ?? 0), 0);
  const gold = def.gold * i.add;
  const afterCounts = { ...i.counts, [i.building]: i.counts[i.building] + i.add };
  const afterIdx: InfraIndexes = { ...i.indexes };
  if (def.index !== 'electricity' && i.expectedIndex !== null) afterIdx[def.index as keyof InfraIndexes] = i.expectedIndex;

  const warnings: string[] = [];
  const before = side(rs, i.counts, i.indexes, i.crown);
  const after = side(rs, afterCounts, afterIdx, i.crown);
  if (after.electricity < before.electricity) warnings.push(`L’électricité passe de ${before.electricity.toFixed(1)} à ${after.electricity.toFixed(1)} : tous les bonus d’indice de la région baissent d’autant.`);
  if (def.index !== 'electricity' && i.expectedIndex === null) warnings.push('Indice après construction non saisi : seul l’effet sur l’électricité est calculé.');

  return ok(
    rs,
    { gold, raws, rawCost, totalCost: rawCost === null ? null : gold + rawCost, before, after },
    {
      sourceIds: ['infrastructure', 'parliament'],
      status: 'estimate',
      assumptions: [
        'Coût par bâtiment du Book : gold du trésor + les sept matières du stock de l’État ; la loi échoue si l’un manque.',
        'Électricité = offre ÷ demande, plafonnée à 100 %, sur 10. Sans centrale : 0.',
        'Bonus = maximum × (indice / 10) × (électricité / 10) × couronne. Les indices sont des rangs entre régions : l’indice après construction est ton estimation.',
        'Capacité régionale = 40 travailleurs + 10 par point d’industrie × électricité / 10 (140 à 10/10, exemple du Book), 1 500 énergie chacun.',
      ],
      warnings,
    },
  );
}

/* ---------- Fiche 20 : idéologies ---------- */

export type IdeologyInput = {
  industry: number;
  electricity: number;
  crown: number;
  workshopLevel: number;
  /** Unités d'un poste sans idéologie. */
  baseUnits: number;
  /** Durée d'un entraînement avant réductions, en secondes. */
  trainingSeconds: number;
  /** Réductions d'entraînement hors idéologie (fraction). */
  trainingCut: number;
  /** Bonus de régénération hors idéologie (fraction). */
  regenBonus: number;
  /** Bonus de dégâts hors idéologie (fraction). */
  damageBonus: number;
  /** Dégâts d'une frappe sans bonus. */
  baseDamage: number;
};

export type IdeologyRow = { id: IdeologyId | 'none'; units: number; trainingSeconds: number; regenPerHour: number; damage: number };
export type IdeologyResult = { rows: IdeologyRow[]; mIndustry: number };

export const IDEOLOGY_LABELS: Record<IdeologyId | 'none', string> = {
  none: 'Aucune',
  nationalism: 'Nationalisme',
  socialism: 'Socialisme',
  liberalism: 'Libéralisme',
  conservatism: 'Conservatisme',
};
export const IDEOLOGY_ORDER: IdeologyId[] = ['nationalism', 'socialism', 'liberalism', 'conservatism'];

export function ideologyCompare(rs: Ruleset, i: IdeologyInput) {
  const c = new Check();
  c.num('industry', 'Indice industrie', i.industry, 0, 10);
  c.num('electricity', 'Indice électricité', i.electricity, 0, 10);
  c.int('workshopLevel', 'Atelier mobile', i.workshopLevel, 0, rs.convoys.maxLevel.value);
  c.num('baseUnits', 'Unités sans idéologie', i.baseUnits, 0);
  c.num('trainingSeconds', 'Durée d’entraînement', i.trainingSeconds, 0);
  c.num('trainingCut', 'Autres réductions', i.trainingCut, 0, 0.9);
  c.num('regenBonus', 'Autres bonus de régénération', i.regenBonus, 0, 5);
  c.num('damageBonus', 'Autres bonus de dégâts', i.damageBonus, 0, 5);
  c.num('baseDamage', 'Dégâts sans bonus', i.baseDamage, 0);
  if (![1, 1.1, 1.2, 1.3].includes(i.crown)) c.add('Couronne : 1, 1,1, 1,2 ou 1,3.', 'crown');
  if (c.failed) return fail<IdeologyResult>(c.errors);

  const p = rs.production.industry.value;
  const mIndustry = 1 + p.coef * (i.industry / 10) * (i.electricity / 10) * i.crown + i.workshopLevel * rs.convoys.structures.value.workshop.bonusPerLevel;
  const eff = rs.ideologies.effects.value;
  const minF = rs.training.minFactor.value;
  const regen = rs.energy.regenPerMinute.value;
  const row = (id: IdeologyId | 'none'): IdeologyRow => {
    const e = id === 'none' ? {} : eff[id];
    return {
      id,
      units: i.baseUnits * ((mIndustry + (e.work ?? 0)) / mIndustry),
      trainingSeconds: i.trainingSeconds * Math.max(minF, 1 - i.trainingCut + (e.training ?? 0)),
      regenPerHour: 60 * regen * (1 + i.regenBonus + (e.regen ?? 0)),
      damage: i.baseDamage * (1 + i.damageBonus + (e.damage ?? 0)),
    };
  };
  return ok(
    rs,
    { rows: [row('none'), ...IDEOLOGY_ORDER.map(row)], mIndustry },
    {
      sourceIds: ['infrastructure', 'parliament', 'energy', 'leveling', 'war'],
      assumptions: [
        'Bonus à plat dans toutes les régions de l’État, jamais multipliés par la couronne.',
        'Socialisme : +0,15 ajouté au facteur industriel (pas ×1,15) ; l’effet relatif dépend donc de l’indice industrie et de l’électricité.',
        'Libéralisme : −15 % ajouté aux autres réductions d’entraînement, jamais sous un dixième de la durée.',
        'Conservatisme : +25 % ajouté aux autres bonus de régénération (Heure dorée non comptée).',
        'Nationalisme : +10 % ajouté au bonus de frappe.',
        'Une idéologie se change 30 jours après son adoption, par une loi votée à la majorité simple.',
      ],
    },
  );
}

/* ---------- EXP d'entreprise (tableau du Book, formule déduite) ---------- */

/** EXP requise pour passer au niveau n. Resource Plant : 200 (n−1)^1,5 ; autres : 275 (n−1)^1,5 × rendement du tier (Factory, Heavy). */
export function companyLevelExp(rs: Ruleset, kind: 'raw' | 'factory' | 'light' | 'heavy', tier: number, n: number): number {
  const e = rs.companies.upgradeExp.value;
  if (n <= 1) return 0;
  const base = kind === 'raw' ? e.rawBase : e.mfgBase;
  const tierScale = kind === 'factory' || kind === 'heavy' ? (rs.production.tierYield.value[tier - 1] ?? 1) : 1;
  return Math.round(base * Math.pow(n - 1, e.exp) * tierScale);
}
