import type { Ruleset } from '@/lib/rules/u29-2026-12-06';
import { energyMax, strikeXpPer10, workXpPer10 } from './progression';
import { Check, fail, floorCents, ok, UI_LIMITS } from './result';

/*
 * Fiches 04, 05, 07 et 08 — formules relues le 9 décembre 2026 dans Formula Reference (màj 6 décembre)
 * et Minor Updates. Fonctions séparées plutôt qu'une équation monolithique (Partie A §10.1).
 */

/* ---------- Fiche 04 : amélioration d'entreprise et stocks ---------- */

export type CompanyKind = 'raw' | 'factory' | 'light' | 'heavy';
export const COMPANY_LABELS: Record<CompanyKind, string> = {
  raw: 'Producteur de matière première',
  factory: 'Usine',
  light: 'Industrie légère',
  heavy: 'Industrie lourde (chantier naval, drones)',
};

export function upgradeStep(rs: Ruleset, n: number): { gold: number; burn: number } {
  const u = rs.companies.upgrade.value;
  return { gold: u.goldPerLevel * n, burn: Math.round(u.burnCoef * Math.pow(n - 1, u.burnExp)) };
}

export type UpgradeInput = { kind: CompanyKind; ironMine: boolean; tier: number; from: number; to: number; materialPrice: number | null };

export type UpgradeResult = {
  steps: { level: number; gold: number; burn: number }[];
  gold: number;
  burn: number;
  material: string;
  materialCost: number | null;
  total: number | null;
  stores: { level: number; product: number; rawStore: number | null; inputLine: number | null }[];
};

export function companyUpgrade(rs: Ruleset, i: UpgradeInput) {
  const c = new Check();
  c.int('from', 'Niveau actuel', i.from, 1, 100);
  c.int('to', 'Niveau visé', i.to, 1, 100);
  c.int('tier', 'Tier', i.tier, 1, 5);
  c.optNum('materialPrice', 'Prix du matériau', i.materialPrice, 0);
  if (c.failed) return fail<UpgradeResult>(c.errors);
  if (i.to < i.from) return fail<UpgradeResult>([{ field: 'to', message: 'Le niveau visé est inférieur au niveau actuel.' }]);
  const steps = [];
  for (let n = i.from + 1; n <= i.to; n++) steps.push({ level: n, ...upgradeStep(rs, n) });
  const gold = steps.reduce((a, s) => a + s.gold, 0);
  const burn = steps.reduce((a, s) => a + s.burn, 0);
  const material = i.kind === 'raw' && !i.ironMine ? 'produit de l’entreprise' : 'fer';
  const materialCost = i.materialPrice === null ? (burn === 0 ? 0 : null) : burn * i.materialPrice;
  const co = rs.companies;
  const stores = [i.from, i.to].map((L) => ({
    level: L,
    product: L * (i.kind === 'raw' ? co.productStore.value.raw : co.productStore.value.factory),
    rawStore: i.kind === 'factory' ? L * (co.factoryRawStore.value[i.tier - 1] ?? 0) : null,
    inputLine: i.kind === 'light' || i.kind === 'heavy' ? L * co.inputLine.value : null,
  }));
  return ok(
    rs,
    { steps, gold, burn, material, materialCost, total: materialCost === null ? null : gold + materialCost, stores },
    {
      sourceIds: ['formula-reference', 'companies', 'minor-updates'],
      assumptions: [
        'Amélioration vers le niveau n : 15 × n gold et round(18 × (n − 1)^1,5) unités brûlées.',
        'Matériau : fer pour une mine de fer et pour toute usine, industrie légère ou lourde ; produit de l’entreprise pour les autres producteurs.',
        'Stocks (correctif du 6 décembre) : produit 2 000 × niveau (matière première) ou 3 000 × niveau (usines, industries) ; matière d’usine 18 000 / 22 500 / 27 000 / 31 500 / 36 000 × niveau selon le tier ; ligne d’input 6 000 × niveau.',
        'Le niveau d’entreprise n’est pas le tier d’usine.',
      ],
      warnings: [co.upgradeExp.note ?? ''].filter(Boolean),
    },
  );
}

/* ---------- Fiche 05 : production d'un poste ---------- */

export function skillB(rs: Ruleset, level: number, edu: number, eco: number): number {
  const s = rs.production.skill.value;
  return s.eco * eco + s.edu * edu + s.level * (level - 1);
}

export function skillMultiplierU29(rs: Ruleset, b: number): number {
  const cap = rs.production.skill.value.cap;
  return 1 + (cap * b) / (cap + b);
}

export function companyMultiplier(rs: Ruleset, kind: CompanyKind, level: number, tier: number): number {
  const p = rs.production;
  if (kind === 'raw') return 1 + p.rawCompanyPerLevel.value * (level - 1);
  const t = kind === 'light' ? 1 : (p.tierYield.value[tier - 1] ?? 1);
  return t * (1 + p.mfgPerLevel.value * (level - 1));
}

export function industryFactor(rs: Ruleset, industry: number, electricity: number, crown: number, socialism: boolean, workshopLevel: number): number {
  const p = rs.production.industry.value;
  return 1 + p.coef * (industry / 10) * (electricity / 10) * crown + (socialism ? p.socialism : 0) + workshopLevel * rs.convoys.structures.value.workshop.bonusPerLevel;
}

export function effectiveEnergy(rs: Ruleset, e: number, premium: boolean): number {
  const f = rs.production.fatigue.value;
  const F = premium ? f.premiumF : f.F;
  const K = premium ? f.premiumK : f.K;
  return e <= F ? e : F + K * Math.log(1 + (e - F) / K);
}

export type ProductionInput = {
  level: number;
  education: number;
  economy: number;
  kind: CompanyKind;
  companyLevel: number;
  tier: number;
  ownResource: boolean;
  resourceBonus: number;
  industry: number;
  electricity: number;
  crown: number;
  socialism: boolean;
  workshopLevel: number;
  crowd: number;
  pioneer: number;
  capitalLost: boolean;
  premium: boolean;
  energyBefore: number;
  shiftEnergy: number;
  unitPrice: number | null;
};

export type ProductionResult = {
  b: number;
  mSkill: number;
  mCompany: number;
  mIndustry: number;
  u0: number;
  u: number;
  eEff: number;
  fatigueLoss: number;
  units: number;
  energyCharged: number;
  rawPerUnit: number | null;
  rawNeeded: number | null;
  xp: number;
  value: number | null;
};

export function production(rs: Ruleset, i: ProductionInput) {
  const c = new Check();
  c.int('level', 'Niveau', i.level, 1, UI_LIMITS.levelMax);
  c.int('education', 'Éducation', i.education, 0, UI_LIMITS.skillMax);
  c.int('economy', 'Économie', i.economy, 0, UI_LIMITS.skillMax);
  c.int('companyLevel', 'Niveau d’entreprise', i.companyLevel, 1, 100);
  c.int('tier', 'Tier', i.tier, 1, 5);
  c.num('resourceBonus', 'Bonus de ressource', i.resourceBonus, 0, 100);
  c.num('industry', 'Indice industrie', i.industry, 0, 10);
  c.num('electricity', 'Indice électricité', i.electricity, 0, 10);
  c.int('workshopLevel', 'Atelier mobile', i.workshopLevel, 0, rs.convoys.maxLevel.value);
  c.num('crowd', 'Facteur d’affluence', i.crowd, rs.production.crowdMin.value, 1);
  c.num('pioneer', 'Facteur pionnier', i.pioneer, 1, rs.production.pioneer.value.full);
  c.int('energyBefore', 'Énergie de travail déjà dépensée aujourd’hui', i.energyBefore, 0, 200000);
  c.int('shiftEnergy', 'Énergie du poste', i.shiftEnergy, 0, 100000);
  c.optNum('unitPrice', 'Prix unitaire', i.unitPrice, 0);
  if (![1, 1.1, 1.2, 1.3].includes(i.crown)) c.add('Couronne : 1, 1,1, 1,2 ou 1,3.', 'crown');
  if (c.failed) return fail<ProductionResult>(c.errors);

  const p = rs.production;
  const b = skillB(rs, i.level, i.education, i.economy);
  const mSkill = skillMultiplierU29(rs, b);
  const mCompany = companyMultiplier(rs, i.kind, i.companyLevel, i.tier);
  const res = i.kind === 'raw' && i.ownResource ? i.resourceBonus / 100 : 0;
  const u0 = 2 * mSkill * mCompany * (1 + res);
  const mIndustry = industryFactor(rs, i.industry, i.electricity, i.crown, i.socialism, i.workshopLevel);
  const yRaw = i.kind === 'raw' ? p.rawYield.value : 1;
  const u = Math.max(1, u0 * mIndustry * i.crowd * i.pioneer * yRaw);
  const eEff = effectiveEnergy(rs, i.energyBefore + i.shiftEnergy, i.premium) - effectiveEnergy(rs, i.energyBefore, i.premium);
  const capital = i.capitalLost ? p.capitalLossFactor.value : 1;
  const units = Math.floor((eEff * u * capital) / 10 + 1e-9);
  const rawPerUnit = i.kind === 'factory' ? (p.rawPerUnit.value[i.tier - 1] ?? null) : null;
  // Le poste ne facture que l'énergie nécessaire aux unités entières, arrondie au supérieur.
  const perEffEnergy = u * capital / 10;
  const effNeeded = perEffEnergy > 0 ? units / perEffEnergy : 0;
  const energyCharged = Math.min(i.shiftEnergy, Math.ceil(energyForEffective(rs, i.energyBefore, effNeeded, i.premium) - 1e-9));
  return ok(
    rs,
    {
      b,
      mSkill,
      mCompany,
      mIndustry,
      u0,
      u,
      eEff,
      fatigueLoss: i.shiftEnergy - eEff,
      units,
      energyCharged,
      rawPerUnit,
      rawNeeded: rawPerUnit === null ? null : units * rawPerUnit,
      xp: Math.floor(i.shiftEnergy / 10) * workXpPer10(rs, i.level),
      value: i.unitPrice === null ? null : floorCents(units * i.unitPrice),
    },
    {
      sourceIds: ['formula-reference', 'minor-updates', 'companies'],
      status: 'estimate',
      assumptions: [
        'u0 = 2 × Mskill × m_entreprise × (1 + bonus de ressource) ; u = max(1, u0 × m_industrie × affluence × pionnier × y_raw).',
        'Unités = floor(E_eff × u × m_capitale / 10) ; rien n’est arrondi avant cette étape.',
        'Bonus de ressource : seulement pour un producteur de la ressource propre à la région. y_raw = 0,9 pour un producteur de matière première.',
        'Indice industrie, électricité et couronne : ceux de la région de l’entreprise ; affluence et pionnier saisis depuis le jeu.',
        'La fatigue réduit la production et le salaire, pas l’XP ni l’énergie dépensée. Compteur remis à zéro à minuit UTC.',
        'Brut avant part du propriétaire, taxes et limites de stock ; un manque de matière ou de place raccourcit le poste.',
      ],
      warnings: [p.fatigue.note ?? '', i.pioneer > 1 ? p.pioneer.note ?? '' : '', i.kind === 'light' ? p.lightIndustryRaws.note ?? '' : ''].filter(Boolean),
    },
  );
}

/** Énergie réelle à ajouter, depuis `before`, pour obtenir `target` d'énergie effective (inverse de la fatigue). */
function energyForEffective(rs: Ruleset, before: number, target: number, premium: boolean): number {
  let lo = 0;
  let hi = 200000;
  const base = effectiveEnergy(rs, before, premium);
  for (let k = 0; k < 60; k++) {
    const mid = (lo + hi) / 2;
    if (effectiveEnergy(rs, before + mid, premium) - base >= target) hi = mid;
    else lo = mid;
  }
  return hi;
}

/* ---------- Fiche 07 : commerce et taxes ---------- */

export function moneyTax(rs: Ruleset, amount: number, rate: number): number {
  if (amount <= 0 || rate <= 0) return 0;
  const t = Math.floor(amount * rate * 100 + 1e-9) / 100;
  return Math.max(rs.market.tax.value.minMoneyTax, t);
}

export type TradeInput = {
  market: 'local' | 'global';
  quantity: number;
  buyPrice: number;
  sellPrice: number;
  /** Taux en fraction : taxe sur le revenu (local) ou à l'export (global, vendeur). */
  sellerRate: number;
  /** Taxe à l'import du pays de l'acheteur (global), payée en plus du prix. */
  buyerImportRate: number;
  /** L'achat initial était-il soumis à l'import (achat sur le marché global depuis l'étranger) ? */
  buyWithImport: boolean;
  tradeAgreement: boolean;
  stateless: boolean;
};

export type TradeResult = {
  buyCost: number;
  importTax: number;
  revenue: number;
  sellerTax: number;
  net: number;
  margin: number;
  marginPerUnit: number;
  breakEvenSell: number | null;
};

export function trade(rs: Ruleset, i: TradeInput) {
  const c = new Check();
  c.int('quantity', 'Quantité', i.quantity, 1, 10_000_000);
  c.num('buyPrice', 'Prix d’achat unitaire', i.buyPrice, 0);
  c.num('sellPrice', 'Prix de vente unitaire', i.sellPrice, 0);
  c.num('sellerRate', 'Taxe à la vente', i.sellerRate, 0, rs.market.tax.value.maxRate);
  c.num('buyerImportRate', 'Taxe à l’import', i.buyerImportRate, 0, rs.market.tax.value.maxRate);
  if (c.failed) return fail<TradeResult>(c.errors);
  const levy = rs.market.frontierLevy.value;
  const importRate = i.market === 'global' && i.buyWithImport ? (i.stateless ? levy : i.tradeAgreement ? 0 : i.buyerImportRate) : 0;
  const sellerRate = i.market === 'global' && i.stateless ? levy : i.sellerRate;
  const gross = i.quantity * i.buyPrice;
  const importTax = moneyTax(rs, gross, importRate);
  const buyCost = gross + importTax;
  const revenue = i.quantity * i.sellPrice;
  const sellerTax = moneyTax(rs, revenue, sellerRate);
  const net = revenue - sellerTax;
  const margin = net - buyCost;
  // Prix de vente minimum pour ne pas perdre d'argent (recherche au centime).
  let breakEvenSell: number | null = null;
  if (sellerRate < 1) {
    let p = Math.floor((buyCost / i.quantity / (1 - sellerRate)) * 100) / 100;
    for (let k = 0; k < 500; k++, p = Math.round((p + 0.01) * 100) / 100) {
      const rev = i.quantity * p;
      if (rev - moneyTax(rs, rev, sellerRate) >= buyCost) {
        breakEvenSell = p;
        break;
      }
    }
  }
  return ok(
    rs,
    { buyCost, importTax, revenue, sellerTax, net, margin, marginPerUnit: margin / i.quantity, breakEvenSell },
    {
      sourceIds: ['formula-reference'],
      assumptions: [
        'Taxe = floor(montant × taux), au centime ; minimum 0,01 sur toute taxe en argent positive. Taux entre 0 et 50 %.',
        i.market === 'local'
          ? 'Marché local : la taxe sur le revenu frappe le produit de la vente du vendeur.'
          : 'Marché global : l’acheteur paie la taxe à l’import de son pays en plus du prix ; le vendeur paie la taxe à l’export de son pays.',
        'Accord commercial actif : import à 0 dans les deux sens. Sans pays : prélèvement fixe de 10 % à la place (brûlé).',
        'Prix saisis dans une même monnaie : aucune conversion de change n’est appliquée.',
      ],
      warnings: [],
    },
  );
}

/* ---------- Fiche 08 : énergie ---------- */

export type EnergyInput = {
  level: number;
  current: number;
  regenBonus: number; // part régionale de santé, en %
  conservatism: boolean;
  hospitalLevel: number;
  /** Heure UTC de départ (0–23,99) pour tenir compte de l'Heure dorée ; null = ignorer. */
  startUtcHour: number | null;
  premium: boolean;
  foodTier: number;
  foodUsedToday: number;
  drinkStock: number | null;
  horizonHours: number;
};

export type EnergyResult = {
  max: number;
  deficit: number;
  regenPerMinute: number;
  minutesToFull: number | null;
  energyAtHorizon: number;
  lostAtCap: number;
  foodUnitsToFull: number;
  foodUnitsAllowed: number;
  foodEnergyAllowed: number;
  drinksToFull: number;
  drinksCost: number;
  xpIfWork: number;
  xpIfFight: number;
};

/** Régénération passive par minute : base × (1 + santé régionale + conservatisme + hôpital de campagne), parts additionnées. */
export function regenPerMinute(rs: Ruleset, i: { regenBonus: number; conservatism: boolean; hospitalLevel: number }): number {
  const e = rs.energy;
  const share = i.regenBonus / 100 + (i.conservatism ? e.conservatismRegen.value : 0) + i.hospitalLevel * rs.convoys.structures.value.hospital.bonusPerLevel;
  return e.regenPerMinute.value * (1 + share);
}

/** Régénération à la minute `minute` après le départ : × Heure dorée si l'heure UTC de départ est connue et tombe dans la fenêtre. */
export function regenRateAt(rs: Ruleset, base: number, startUtcHour: number | null, minute: number): number {
  if (startUtcHour === null) return base;
  const gh = rs.progression.goldenHourUtc.value;
  const h = (startUtcHour + minute / 60) % 24;
  return h >= gh.startHour && h < gh.endHour ? base * rs.energy.goldenHourRegenMultiplier.value : base;
}

export function energyPlan(rs: Ruleset, i: EnergyInput) {
  const c = new Check();
  c.int('level', 'Niveau', i.level, 1, UI_LIMITS.levelMax);
  c.int('current', 'Énergie actuelle', i.current, 0, 300);
  c.num('regenBonus', 'Bonus de régénération régional', i.regenBonus, 0, 200);
  c.int('hospitalLevel', 'Hôpital de campagne', i.hospitalLevel, 0, rs.convoys.maxLevel.value);
  c.optNum('startUtcHour', 'Heure UTC', i.startUtcHour, 0, 23.99);
  c.int('foodTier', 'Tier de nourriture', i.foodTier, 1, 5);
  c.int('foodUsedToday', 'Unités déjà mangées', i.foodUsedToday, 0, 20);
  c.optInt('drinkStock', 'Stock de boissons', i.drinkStock, 0);
  c.num('horizonHours', 'Horizon', i.horizonHours, 0.25, 48);
  if (c.failed) return fail<EnergyResult>(c.errors);
  const max = energyMax(rs, i.level);
  if (i.current > max) return fail<EnergyResult>([{ field: 'current', message: `Énergie actuelle au-dessus du maximum (${max}).` }]);
  const e = rs.energy;
  const base = regenPerMinute(rs, i);
  const rateAt = (minute: number) => regenRateAt(rs, base, i.startUtcHour, minute);
  // Simulation minute par minute (fractions conservées : arrondi du jeu non documenté).
  const horizon = Math.round(i.horizonHours * 60);
  let en = i.current;
  let minutesToFull: number | null = en >= max ? 0 : null;
  let lost = 0;
  let energyAtHorizon = en;
  for (let m = 0; m < Math.max(horizon, 48 * 60); m++) {
    if (m >= horizon && minutesToFull !== null) break;
    const add = rateAt(m);
    if (en + add >= max) {
      if (m < horizon) lost += en + add - max;
      en = max;
      if (minutesToFull === null) minutesToFull = m + 1;
    } else en += add;
    if (m === horizon - 1) energyAtHorizon = en;
  }
  const deficit = max - i.current;
  const per = e.foodEnergy.value[i.foodTier - 1] ?? 10;
  const allowed = Math.max(0, (i.premium ? e.foodDailyUnits.value.premium : e.foodDailyUnits.value.base) - i.foodUsedToday);
  const drinksToFull = i.drinkStock === null ? deficit : Math.min(deficit, i.drinkStock);
  return ok(
    rs,
    {
      max,
      deficit,
      regenPerMinute: base,
      minutesToFull,
      energyAtHorizon,
      lostAtCap: lost,
      foodUnitsToFull: Math.ceil(deficit / per),
      foodUnitsAllowed: allowed,
      foodEnergyAllowed: Math.min(deficit, allowed * per),
      drinksToFull,
      drinksCost: floorCents(drinksToFull * e.drinkPrice.value),
      xpIfWork: Math.floor(max / 10) * workXpPer10(rs, i.level),
      xpIfFight: Math.floor(max / 10) * strikeXpPer10(rs, false, 1),
    },
    {
      sourceIds: ['formula-reference', 'energy', 'daily'],
      status: 'estimate',
      assumptions: [
        `Régénération : ${e.regenPerMinute.value} énergie/min × (1 + parts additionnées : santé régionale saisie, conservatisme 25 %, hôpital 2 %/niveau).`,
        'Heure dorée (17–18 h UTC) : régénération ×2, seulement pour les minutes dans la fenêtre (si une heure de départ est saisie).',
        `Nourriture : 10 à 50 énergie par unité, ${e.foodDailyUnits.value.base} unités par jour UTC (${e.foodDailyUnits.value.premium} avec Premium), jamais au-delà du maximum.`,
        `Boissons : ${e.drinkPrice.value.toString().replace('.', ',')} gold par point ; un usage remplit tout le déficit ; ${e.drinkCooldownMinutes.value} min entre deux usages.`,
        'Fractions d’énergie conservées dans la simulation : l’arrondi exact du jeu n’est pas documenté.',
      ],
      warnings: [e.regenStacking.note ?? ''].filter(Boolean),
    },
  );
}
