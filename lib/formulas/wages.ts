import type { Ruleset } from '@/lib/rules/u29-2026-12-10';
import type { MaterialId } from '@/lib/rules/types';
import { effectiveEnergy, moneyTax, production, type CompanyKind } from './economy-u29';
import { wagePer10 } from './industry';
import { directNeeds, type ItemKey, type ProductKind } from './recipes';
import { Check, fail, floorCents, ok } from './result';

/*
 * Fiches 04 / 05 / 26 : salaire rentable (mode inverse de la rentabilité industrielle).
 * Même moteur que les autres outils : production U29 (`production`), recettes (`directNeeds`),
 * salaire par 10 énergie (`wagePer10`) et taxes monétaires (`moneyTax`). Tout est ramené en gold ;
 * les salaires restent exprimés dans la monnaie de l'État (1 gold = fx unités).
 */

export type WageSource = 'engine' | 'observed';
export type ObservedBasis = 'per10' | 'per100' | 'shift';
export type SaleMarket = 'local' | 'global' | 'contract';
export type WagePay = 'wage' | 'share' | 'compare';
export type Worker = { label: string; level: number; economy: number; education: number };

export type WageInput = {
  kind: ProductKind;
  tier: number;
  raw: MaterialId;
  component: 'construction' | 'fuel' | 'electronics';
  companyLevel: number;
  /** Production calculée par le moteur U29, ou relevée en jeu (aucun bonus réappliqué). */
  source: WageSource;
  observedBasis: ObservedBasis;
  observedUnits: number | null;
  /** Travailleur principal (pas le propriétaire). */
  level: number;
  economy: number;
  education: number;
  /** Bonus du moteur de production (mêmes champs que le calculateur de production). */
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
  /** Énergie de travail déjà dépensée aujourd'hui (fatigue). */
  energyBefore: number;
  /** Énergie d'un poste. */
  energy: number;
  shiftsPerDay: number;
  workers: number;
  /** Monnaie des prix saisis : gold, ou monnaie de l'État (convertie avec fx). */
  priceCurrency: 'gold' | 'local';
  sellPrice: number | null;
  inputPrices: Partial<Record<ItemKey, number | null>>;
  fixedPerShift: number;
  fixedPerDay: number;
  market: SaleMarket;
  /** Taxe sur la vente : impôt sur le revenu (marché local) ou taxe d'export (marché mondial). */
  saleTax: number;
  /** Taxe de production en nature (Resource Plants). */
  productionTax: number;
  /** 1 gold = fx unités de la monnaie de l'État (null = inconnu). */
  fx: number | null;
  /** Impôt sur le revenu du salarié : réduit son net, pas le coût du patron. */
  incomeTax: number;
  /** Marge cible sur le chiffre d'affaires net, 0 à 1. */
  margin: number;
  pay: WagePay;
  /** Base par 10 énergie et multiplicateur d'Économie (0 à 50), en monnaie de l'État. */
  wageBase: number;
  wageMultiplier: number;
  /** Part de la production brute versée au salarié (0,1 à 1). */
  share: number;
  /** Profils comparés (offre commune) ; en mode « relevé », seule l'Économie change le salaire. */
  profiles: Worker[];
  /** Prix comparés dans le tableau de sensibilité (null = automatique autour du prix saisi). */
  sensPrices: (number | null)[];
};

export type Status = 'profit' | 'even' | 'loss';

/** Un poste évalué pour un travailleur et un prix. Montants en gold sauf mention « Local ». */
export type ShiftEval = {
  eEff: number;
  units: number;
  taxUnits: number;
  netUnits: number;
  inputLines: { key: ItemKey; perUnit: number; quantity: number; price: number | null }[];
  inputCost: number | null;
  fixed: number;
  /** Chiffre d'affaires net de la production disponible (avant toute rémunération). */
  revenue: number | null;
  saleTaxPaid: number | null;
  /** Coût du travail possible à l'équilibre et à la marge cible, pour le poste. */
  labourMax: number | null;
  labourTarget: number | null;
  /** Salaire total par 10 énergie (gold) à l'équilibre et à la marge cible. */
  wMaxGold: number | null;
  wTargetGold: number | null;
  /** Salaire du poste avec l'offre saisie. */
  wage: {
    per10Local: number;
    grossLocal: number;
    taxLocal: number;
    netLocal: number;
    grossGold: number | null;
    netGold: number | null;
    profit: number | null;
    margin: number | null;
    status: Status | null;
  };
  /** Partage de production avec la part saisie. */
  share: {
    workerUnits: number;
    ownerUnits: number;
    workerValue: number | null;
    workerNetValue: number | null;
    ownerRevenue: number | null;
    profit: number | null;
    margin: number | null;
    status: Status | null;
  };
};

export type ProfileRow = {
  worker: Worker;
  units: number;
  wMaxGold: number | null;
  wTargetGold: number | null;
  /** Base conseillée avec le multiplicateur saisi (monnaie de l'État, null sans change). */
  baseTargetLocal: number | null;
  wageLocal: number;
  profit: number | null;
  status: Status | null;
};

export type WageResult = {
  main: ShiftEval;
  priceGold: number | null;
  fxKnown: boolean;
  /** Offre conseillée (monnaie de l'État quand le change est connu). */
  advice: {
    wMaxLocal: number | null;
    wTargetLocal: number | null;
    baseMaxLocal: number | null;
    baseTargetLocal: number | null;
    /** Multiplicateur maximal avec la base saisie (null si Économie nulle). */
    multMax: number | null;
    multTarget: number | null;
    possible: boolean;
    /** Aucun salaire possible : production à perte même sans salaire. */
    lossWithoutWage: boolean;
  };
  shareAdvice: {
    /** Part maximale (pas de 1 %) qui garde la marge cible ; null si aucune. */
    target: number | null;
    /** Part maximale qui garde le patron à l'équilibre. */
    breakEven: number | null;
    /** Part au-delà de laquelle le patron ne reçoit plus rien (stock net entièrement cédé). */
    capture: number;
    targetLeavesNothing: boolean;
  };
  /** Prix de vente minimal (gold, au centime supérieur) pour que le patron ne perde pas d'argent. */
  breakEvenPrice: { wage: number | null; share: number | null };
  perDay: { shifts: number; energy: number; wageProfit: number | null; shareProfit: number | null };
  per100: { wageProfit: number | null; shareProfit: number | null; workerWage: number | null; workerShare: number | null };
  profiles: ProfileRow[];
  /** Base commune qui respecte la marge cible pour tous les profils, et le profil qui la limite. */
  common: { baseLocal: number | null; limiting: string | null } | null;
  sensitivity: { prices: number[]; rows: { worker: string; values: (number | null)[] }[]; unit: 'local' | 'gold' | 'share' };
  fatigue: boolean;
};

const COMPANY: Record<ProductKind, CompanyKind> = { raw: 'raw', food: 'factory', weapon: 'factory', ticket: 'factory', component: 'light', ship: 'heavy', drone: 'heavy' };
export const MARGIN_PRESETS = [0, 0.1, 0.2, 0.3];
const EPS = 1e-9;

const status = (profit: number): Status => (profit > 0.004 ? 'profit' : profit < -0.004 ? 'loss' : 'even');

/** Vente au marché : brut au centime inférieur, taxe ⌊brut × taux⌋ avec 1 centime minimum. */
function sell(rs: Ruleset, units: number, price: number, rate: number) {
  const gross = floorCents(units * price);
  const tax = moneyTax(rs, gross, rate);
  return { gross, tax, net: gross - tax };
}

/** Production brute du poste pour un travailleur (moteur U29 ou relevé). */
function shiftUnits(rs: Ruleset, i: WageInput, w: Worker): { units: number; eEff: number } {
  const eEff = effectiveEnergy(rs, i.energyBefore + i.energy, i.premium) - effectiveEnergy(rs, i.energyBefore, i.premium);
  if (i.source === 'observed') {
    const o = Math.max(0, i.observedUnits ?? 0);
    // Relevé en jeu : la production observée contient déjà tous les bonus ; la fatigue seule s'applique (via E_eff).
    const units = i.observedBasis === 'shift' ? Math.floor(o + EPS) : Math.floor((eEff * o) / (i.observedBasis === 'per10' ? 10 : 100) + EPS);
    return { units, eEff };
  }
  const r = production(rs, {
    level: w.level, education: w.education, economy: w.economy, kind: COMPANY[i.kind], companyLevel: i.companyLevel, tier: i.tier,
    ownResource: i.ownResource, resourceBonus: i.resourceBonus, industry: i.industry, electricity: i.electricity, crown: i.crown,
    socialism: i.socialism, workshopLevel: i.workshopLevel, crowd: i.crowd, pioneer: i.pioneer, capitalLost: i.capitalLost,
    premium: i.premium, energyBefore: i.energyBefore, shiftEnergy: i.energy, unitPrice: null,
  });
  return r.ok ? { units: r.value.result.units, eEff: r.value.result.eEff } : { units: 0, eEff };
}

/** Évalue un poste pour un travailleur, un prix de vente (gold) et l'offre saisie. */
function evaluate(rs: Ruleset, i: WageInput, w: Worker, price: number | null, toGold: (x: number) => number | null, fxGold: number | null): ShiftEval {
  const { units, eEff } = shiftUnits(rs, i, w);
  const isRaw = i.kind === 'raw';
  const taxUnits = isRaw ? Math.floor(units * i.productionTax + EPS) : 0;
  const netUnits = units - taxUnits;

  // Intrants : la recette s'applique à la production brute.
  const needs = directNeeds(rs, i.kind, i.tier, i.raw, i.component);
  const inputLines = (Object.entries(needs) as [ItemKey, number][]).map(([key, perUnit]) => {
    const p = i.inputPrices[key];
    return { key, perUnit, quantity: perUnit * units, price: p === null || p === undefined ? null : toGold(p) };
  });
  const inputCost = inputLines.some((l) => l.price === null) ? null : inputLines.reduce((a, l) => a + l.quantity * (l.price ?? 0), 0);
  const perShiftDay = Math.max(1, i.shiftsPerDay * i.workers);
  const fixed = (toGold(i.fixedPerShift) ?? 0) + (toGold(i.fixedPerDay) ?? 0) / perShiftDay;
  const tV = i.market === 'contract' ? 0 : i.saleTax;

  const sale = price === null ? null : sell(rs, netUnits, price, tV);
  const revenue = sale?.net ?? null;
  const costs = inputCost === null ? null : inputCost + fixed;
  const labourMax = revenue === null || costs === null ? null : revenue - costs;
  const labourTarget = revenue === null || costs === null ? null : revenue * (1 - i.margin) - costs;
  const blocks = eEff / 10;
  const wMaxGold = labourMax === null || blocks <= 0 ? null : labourMax / blocks;
  const wTargetGold = labourTarget === null || blocks <= 0 ? null : labourTarget / blocks;

  // Salaire : par 10 énergie au centime inférieur ; payé sur l'énergie effective (la fatigue réduit aussi le salaire).
  const per10Local = wagePer10(rs, i.wageBase, i.wageMultiplier, w.economy);
  const grossLocal = floorCents(per10Local * blocks);
  const taxLocal = moneyTax(rs, grossLocal, i.incomeTax);
  const netLocal = grossLocal - taxLocal;
  const grossGold = fxGold === null ? null : grossLocal / fxGold;
  const netGold = fxGold === null ? null : netLocal / fxGold;
  const wProfit = labourMax === null || grossGold === null ? null : labourMax - grossGold;

  // Part : calculée sur la production brute, plafonnée à ce qui reste après la taxe de production.
  const workerUnits = Math.min(Math.floor(units * i.share + EPS), netUnits);
  const ownerUnits = netUnits - workerUnits;
  const ownerSale = price === null ? null : sell(rs, ownerUnits, price, tV);
  const workerValue = price === null ? null : floorCents(workerUnits * price);
  const workerNetValue = price === null ? null : sell(rs, workerUnits, price, tV).net;
  const sProfit = ownerSale === null || costs === null ? null : ownerSale.net - costs;

  return {
    eEff, units, taxUnits, netUnits, inputLines, inputCost, fixed, revenue, saleTaxPaid: sale?.tax ?? null,
    labourMax, labourTarget, wMaxGold, wTargetGold,
    wage: {
      per10Local, grossLocal, taxLocal, netLocal, grossGold, netGold, profit: wProfit,
      margin: wProfit === null || !revenue || revenue <= 0 ? null : wProfit / revenue,
      status: wProfit === null ? null : status(wProfit),
    },
    share: {
      workerUnits, ownerUnits, workerValue, workerNetValue, ownerRevenue: ownerSale?.net ?? null, profit: sProfit,
      margin: sProfit === null || !revenue || revenue <= 0 ? null : sProfit / revenue,
      status: sProfit === null ? null : status(sProfit),
    },
  };
}

/** Plus petit prix (gold, au centime supérieur) qui rend le bénéfice ≥ 0 ; null si introuvable. */
function breakEvenPrice(f: (p: number) => number | null): number | null {
  const at = (p: number) => f(p);
  let hi = 1;
  for (let k = 0; k < 40; k++) {
    const v = at(hi);
    if (v === null) return null;
    if (v >= -EPS) break;
    hi *= 2;
    if (hi > 1e9) return null;
  }
  let lo = 0;
  for (let k = 0; k < 60; k++) {
    const mid = (lo + hi) / 2;
    const v = at(mid);
    if (v !== null && v >= -EPS) hi = mid;
    else lo = mid;
  }
  // Prix réel au centime : on remonte jusqu'au premier centime rentable.
  let p = Math.max(0, Math.ceil(hi * 100 - EPS) / 100) + 0;
  for (let k = 0; k < 5 && (at(p) ?? -1) < -EPS; k++) p = Math.round((p + 0.01) * 100) / 100;
  return p;
}

export function wages(rs: Ruleset, i: WageInput) {
  const c = new Check();
  c.int('tier', 'Tier', i.tier, 1, 5);
  c.int('companyLevel', 'Niveau d’entreprise', i.companyLevel, 1, 1000);
  c.int('level', 'Niveau du travailleur', i.level, 1, 1000);
  c.int('economy', 'Économie du travailleur', i.economy, 0, 3000);
  c.int('education', 'Éducation du travailleur', i.education, 0, 3000);
  c.int('energy', 'Énergie du poste', i.energy, 0, 100000);
  c.int('energyBefore', 'Énergie de travail déjà dépensée aujourd’hui', i.energyBefore, 0, 200000);
  c.num('shiftsPerDay', 'Postes par jour', i.shiftsPerDay, 0, 1000);
  c.int('workers', 'Travailleurs', i.workers, 1, 50);
  c.optNum('observedUnits', 'Production relevée', i.observedUnits, 0);
  c.optNum('sellPrice', 'Prix de vente', i.sellPrice, 0);
  c.num('fixedPerShift', 'Coûts fixes par poste', i.fixedPerShift, 0);
  c.num('fixedPerDay', 'Coûts fixes par jour', i.fixedPerDay, 0);
  c.num('saleTax', 'Taxe sur la vente', i.saleTax, 0, rs.market.tax.value.maxRate);
  c.num('productionTax', 'Taxe de production', i.productionTax, 0, rs.market.tax.value.maxRate);
  c.num('incomeTax', 'Impôt sur le revenu du salarié', i.incomeTax, 0, rs.market.tax.value.maxRate);
  c.optNum('fx', 'Taux de change', i.fx, 0);
  c.num('margin', 'Marge cible', i.margin, 0, 1);
  c.num('wageBase', 'Salaire de base', i.wageBase, 0);
  c.num('wageMultiplier', 'Multiplicateur d’Économie', i.wageMultiplier, 0, rs.wages.formula.value.multiplierMax);
  c.num('share', 'Part de production', i.share, rs.wages.shareMin.value, 1);
  for (const [k, v] of Object.entries(i.inputPrices)) c.optNum(`inputPrices.${k}`, 'Prix d’intrant', v, 0);
  i.profiles.forEach((p, k) => {
    c.int(`profiles.${k}.level`, `Profil ${k + 1} : niveau`, p.level, 1, 1000);
    c.int(`profiles.${k}.economy`, `Profil ${k + 1} : Économie`, p.economy, 0, 3000);
    c.int(`profiles.${k}.education`, `Profil ${k + 1} : Éducation`, p.education, 0, 3000);
  });
  if (c.failed) return fail<WageResult>(c.errors);

  const warnings: string[] = [];
  const assumptions: string[] = [];
  const fxGold = i.fx !== null && i.fx > 0 ? i.fx : null;
  const toGold = (x: number): number | null => (i.priceCurrency === 'gold' ? x : fxGold === null ? null : x / fxGold);
  const priceGold = i.sellPrice === null ? null : toGold(i.sellPrice);
  const me: Worker = { label: 'Travailleur', level: i.level, economy: i.economy, education: i.education };
  const main = evaluate(rs, i, me, priceGold, toGold, fxGold);
  const isRaw = i.kind === 'raw';

  // Offre conseillée en monnaie de l'État : W = B + Éco × M ÷ 100.
  const toLocal = (g: number | null) => (g === null || fxGold === null ? null : g * fxGold);
  const wMaxLocal = toLocal(main.wMaxGold);
  const wTargetLocal = toLocal(main.wTargetGold);
  const bonus = (i.economy * i.wageMultiplier) / rs.wages.formula.value.economyDivisor;
  const down = (x: number | null) => (x === null ? null : Math.floor(x * 100 + EPS) / 100);
  const baseMaxLocal = wMaxLocal === null ? null : down(wMaxLocal - bonus);
  const baseTargetLocal = wTargetLocal === null ? null : down(wTargetLocal - bonus);
  const mCap = rs.wages.formula.value.multiplierMax;
  const multFrom = (w: number | null) => (w === null || i.economy <= 0 ? null : Math.min(mCap, down(((w - i.wageBase) * rs.wages.formula.value.economyDivisor) / i.economy) ?? 0));
  const lossWithoutWage = main.labourMax !== null && main.labourMax < 0;
  const advice = {
    wMaxLocal, wTargetLocal, baseMaxLocal, baseTargetLocal,
    multMax: multFrom(wMaxLocal), multTarget: multFrom(wTargetLocal),
    possible: main.labourTarget !== null && main.labourTarget >= 0,
    lossWithoutWage,
  };

  // Part conseillée : pas de 1 % entre 10 et 100 %, vérifiée par le même calcul que le poste.
  const shareAt = (s: number, p: number | null = priceGold) => evaluate(rs, { ...i, share: s }, me, p, toGold, fxGold).share;
  let target: number | null = null;
  let breakEven: number | null = null;
  let capture = 1;
  const potential = main.revenue;
  for (let pct = Math.round(rs.wages.shareMin.value * 100); pct <= 100; pct++) {
    const s = pct / 100;
    const r = shareAt(s);
    if (r.ownerUnits <= 0 && capture === 1) capture = s;
    if (r.profit === null || potential === null) continue;
    // Au-delà du point où le patron ne garde plus rien, toutes les parts se valent : on s'arrête au premier.
    if (r.profit >= -EPS && (r.ownerUnits > 0 || capture === s)) breakEven = s;
    if (r.profit >= i.margin * potential - EPS && r.profit > EPS) target = s;
    else if (i.margin === 0 && r.profit >= -EPS && r.ownerUnits > 0) target = s;
  }
  const targetLeavesNothing = target !== null && shareAt(target).ownerUnits <= 0;

  // Point mort : prix minimal de revente avec la rémunération saisie.
  const bePrice = {
    wage: main.wage.grossGold === null ? null : breakEvenPrice((p) => evaluate(rs, i, me, p, toGold, fxGold).wage.profit),
    share: breakEvenPrice((p) => shareAt(i.share, p).profit),
  };

  const shifts = i.shiftsPerDay * i.workers;
  const dayProfit = (x: number | null) => (x === null ? null : x * shifts);
  const per100 = (x: number | null) => (x === null || i.energy <= 0 ? null : (x / i.energy) * 100);
  const workerShareGold = main.share.workerValue;

  // Profils : même offre (B, M), production et salaire propres à chacun.
  const profiles: ProfileRow[] = i.profiles.map((w) => {
    const e = evaluate(rs, i, w, priceGold, toGold, fxGold);
    const bonusW = (w.economy * i.wageMultiplier) / rs.wages.formula.value.economyDivisor;
    return {
      worker: w, units: e.units, wMaxGold: e.wMaxGold, wTargetGold: e.wTargetGold,
      baseTargetLocal: e.wTargetGold === null || fxGold === null ? null : down(e.wTargetGold * fxGold - bonusW),
      wageLocal: e.wage.per10Local, profit: e.wage.profit, status: e.wage.status,
    };
  });
  let common: WageResult['common'] = null;
  if (profiles.length && profiles.every((p) => p.baseTargetLocal !== null)) {
    const lim = profiles.reduce((a, b) => ((b.baseTargetLocal ?? Infinity) < (a.baseTargetLocal ?? Infinity) ? b : a));
    common = { baseLocal: lim.baseTargetLocal, limiting: lim.worker.label };
  }

  // Sensibilité : prix saisis, sinon ±10 et ±20 % autour du prix de vente.
  const given = i.sensPrices.filter((x): x is number => x !== null && x >= 0);
  const prices = given.length
    ? given.map((x) => toGold(x)).filter((x): x is number => x !== null)
    : priceGold === null ? [] : [0.8, 0.9, 1, 1.1, 1.2].map((k) => Math.round(priceGold * k * 100) / 100);
  const unit: 'local' | 'gold' | 'share' = i.pay === 'share' ? 'share' : fxGold === null ? 'gold' : 'local';
  const sensWorkers = [me, ...i.profiles];
  const sensitivity = {
    prices,
    unit,
    rows: sensWorkers.map((w) => ({
      worker: w.label,
      values: prices.map((p) => {
        if (unit === 'share') {
          let best: number | null = null;
          for (let pct = Math.round(rs.wages.shareMin.value * 100); pct <= 100; pct++) {
            const e = evaluate(rs, { ...i, share: pct / 100 }, w, p, toGold, fxGold);
            if (e.share.profit !== null && e.revenue !== null && e.share.profit > EPS && e.share.profit >= i.margin * e.revenue - EPS) best = pct / 100;
          }
          return best;
        }
        const e = evaluate(rs, i, w, p, toGold, fxGold);
        if (e.wTargetGold === null || e.wTargetGold < 0) return null;
        return unit === 'local' && fxGold !== null ? down(e.wTargetGold * fxGold) : down(e.wTargetGold);
      }),
    })),
  };

  // Hypothèses et alertes
  if (i.source === 'observed') assumptions.push('Production relevée en jeu : aucun bonus n’est réappliqué ; seule la fatigue du poste réduit l’énergie effective.');
  else assumptions.push('Production calculée par le moteur U29 du calculateur de production, avec les stats du travailleur.');
  if (isRaw) assumptions.push('Taxe de production en nature : ⌊production × taux⌋, sans minimum (Formula Reference).');
  assumptions.push('Part de production : calculée sur la production brute, plafonnée à ce qui reste après la taxe de production ; arrondi à l’unité inférieure (hypothèse : l’arrondi n’est pas écrit dans le Book).');
  assumptions.push('Parts testées par pas de 1 % (hypothèse : le pas réel de l’offre d’emploi est à relever en jeu).');
  assumptions.push('Salaire par 10 énergie = base + Économie × multiplicateur ÷ 100, au centime inférieur ; payé sur l’énergie effective (la fatigue le réduit) ; total du poste au centime inférieur.');
  assumptions.push('Impôt sur le revenu du salarié : ⌊salaire × taux⌋, 1 centime minimum ; retenu sur son salaire, il ne s’ajoute pas au coût du patron.');
  if (i.market === 'contract') assumptions.push('Contrat direct : aucune taxe sur la vente ; frais de notaire et billets à saisir dans les coûts fixes.');
  else assumptions.push(i.market === 'local' ? 'Marché local : le vendeur paie l’impôt sur le revenu de son pays sur la recette (⌊montant × taux⌋, 1 centime minimum).' : 'Marché mondial : taxe d’export du pays du vendeur sur la recette (⌊montant × taux⌋, 1 centime minimum) ; la taxe d’import est payée par l’acheteur.');
  if (!isRaw) assumptions.push('Intrants calculés sur la production brute avec les recettes du Book ; un manque de matière raccourcit le poste dans le jeu.');
  assumptions.push('Aucun cours n’est chargé : prix et taux de change sont ceux que tu saisis.');

  if (priceGold === null) warnings.push(i.sellPrice === null ? 'Prix de vente à saisir.' : 'Prix saisis en monnaie de l’État : taux de change requis.');
  if (main.inputLines.some((l) => l.price === null)) warnings.push('Prix d’intrant manquant : coût et salaire maximal inconnus.');
  if (fxGold === null) warnings.push('Taux de change inconnu : le salaire est donné en gold seulement ; saisis « 1 gold = X » pour l’offre en monnaie de l’État.');
  if (main.units === 0) warnings.push('Production nulle : aucun salaire ne peut se calculer.');
  if (main.eEff < i.energy - EPS) warnings.push('Fatigue : ce poste dépasse le seuil quotidien, la production et le salaire baissent.');
  if (lossWithoutWage) warnings.push('Production non rentable même sans salaire.');
  else if (main.labourTarget !== null && main.labourTarget < 0) warnings.push('Marge cible impossible même sans salaire.');
  if (isRaw && main.share.ownerUnits <= 0 && (i.pay !== 'wage')) warnings.push('Avec cette part, la taxe et le salarié absorbent toute la production : le patron ne reçoit rien.');
  if (i.economy === 0 && i.wageMultiplier > 0) warnings.push('Économie nulle : le multiplicateur ne change rien au salaire.');
  if (i.wageBase > 0 && i.wageBase < 1) warnings.push('Base sous 1 unité par 10 énergie : l’offre est marquée « pays almost nothing » sur le tableau d’emplois.');

  return ok(
    rs,
    {
      main, priceGold, fxKnown: fxGold !== null, advice,
      shareAdvice: { target, breakEven, capture, targetLeavesNothing },
      breakEvenPrice: bePrice,
      perDay: { shifts, energy: i.energy * shifts, wageProfit: dayProfit(main.wage.profit), shareProfit: dayProfit(main.share.profit) },
      per100: { wageProfit: per100(main.wage.profit), shareProfit: per100(main.share.profit), workerWage: per100(main.wage.netGold), workerShare: per100(workerShareGold) },
      profiles, common, sensitivity, fatigue: main.eEff < i.energy - EPS,
    },
    { sourceIds: ['companies', 'stats', 'energy', 'formula-reference'], assumptions, warnings, status: 'estimate' },
  );
}
