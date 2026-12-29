import type { Ruleset } from '@/lib/rules/u29-2026-12-28';
import { strike, type StrikeInput, type StrikeResult } from './combat-u29';
import { regenPerMinute, regenRateAt } from './economy-u29';
import { energyMax } from './progression';
import { directNeeds } from './recipes';
import { Check, fail, ok } from './result';

/*
 * Rentabilité mercenaire : capacité de frappe, devis, analyse d'une offre, optimisation.
 * Aucune formule de combat ni d'énergie n'est recopiée : frappes via strike() (combat-u29),
 * régénération via regenPerMinute()/regenRateAt() (planificateur d'énergie), énergie max via energyMax().
 * Règles relues dans le Book le 17 décembre 2026 (Energy & Work, Contracts, War & the Front, Formula Reference) :
 *  - nourriture : 10/20/30/40/50 énergie par unité (T1→T5), 10 unités par jour UTC (20 Premium), jamais au-dessus du maximum,
 *    impossible de manger à ou au-dessus du maximum ; aucun délai entre deux repas n'est mentionné ;
 *  - boissons : 0,10 gold, 1 boisson = 1 énergie, un usage dépense exactement l'énergie manquante, 10 min d'attente,
 *    une barre pleine refuse une boisson ; les boissons ne s'échangent pas par contrat (le client ne peut pas les fournir) ;
 *  - contrat : aucune taxe ; frais de notaire payés par l'expéditeur ; chaque partie brûle un billet de coursier.
 */

export type MercMode = 'capacity' | 'quote' | 'offer' | 'optimize';
export type OptGoal = 'minCost' | 'maxDamageBudget' | 'maxDamageDuration' | 'maxProfit';
export type Policy = 'none' | 'stock' | 'buy';
export type MunKey = 'w1' | 'w2' | 'w3' | 'w4' | 'w5' | 'd1' | 'd2' | 'd3' | 'd4' | 'd5';
export const MUN_KEYS: MunKey[] = ['w1', 'w2', 'w3', 'w4', 'w5', 'd1', 'd2', 'd3', 'd4', 'd5'];
export const DURATION_PRESETS = [0.25, 0.5, 1, 2, 6, 12, 24] as const;
export const MARGIN_PRESETS = [0, 10, 15, 25, 40] as const;
/** Borne de saisie. Une attaque dure 24 h (war.hours) : au-delà, le contrat couvre plusieurs combats. */
export const MAX_HOURS = 168;

export type MercInput = Omit<StrikeInput, 'tier' | 'unit' | 'stock'> & {
  regenBonus: number;
  conservatism: boolean;
  hospitalLevel: number;
  startUtcHour: number | null;
  premium: boolean;
  /** Minutes entre deux connexions (frappes, repas, boissons). */
  checkInMinutes: number;
  /** Version simple : façon de jouer choisie (boissons ou non), retenue même si une autre est moins chère. */
  preferPolicy?: Policy | null;

  mode: MercMode;
  goal: OptGoal;
  durationHours: number;
  targetDamage: number | null;
  maxDelayHours: number | null;
  offerGold: number | null;
  offerBasis: 'target' | 'duration';
  budget: number | null;

  primary: MunKey;
  /** Tier d'armes pour l'énergie restante après les drones (null = aucune). */
  filler: number | null;
  weaponPrices: (number | null)[];
  dronePrices: (number | null)[];
  weaponStock: (number | null)[];
  droneStock: (number | null)[];
  weaponClient: (number | null)[];
  droneClient: (number | null)[];
  buyMunitions: boolean;
  /** Armes fabriquées dans son usine : le prix de revient remplace le prix du marché pour ce tier. */
  makeWeapons?: boolean;
  craftTier?: number;
  /** Prix payé pour une unité de fer brut, taxes comprises (null = inconnu). */
  ironPrice?: number | null;
  /** Autres coûts par arme : salaires versés, transport… (null = 0). */
  craftExtra?: number | null;

  consumables: Policy;
  foodTier: number;
  foodPrice: number | null;
  foodStock: number | null;
  foodClient: number | null;
  foodEatenToday: number;
  drinkStock: number | null;

  travelCost: number | null;
  otherCost: number | null;
  opportunity: boolean;
  workGoldPerEnergy: number | null;

  pricing: 'margin' | 'markup';
  /** Marge (sur le prix) ou majoration (sur le coût), en %. */
  margin: number;
  minFee: number | null;
  /** Frais proportionnels supportés par le mercenaire, en % (hypothèse : le jeu n'en prévoit pas). */
  feeRate: number;
  /** Frais fixes de réception (billet de coursier, notaire si tu envoies le contrat…). */
  fixedFee: number | null;
  roundStep: number;
};

/* ---------- Fabrication ---------- */

/** Prix de revient d'une arme : fer de la recette × prix du fer + autres coûts. Aucune taxe de production sur une usine. */
export function weaponCraftCost(rs: Ruleset, tier: number, ironPrice: number, extra: number): { iron: number; unitCost: number } {
  const iron = directNeeds(rs, 'weapon', tier, 'iron', 'construction').iron ?? 0;
  return { iron, unitCost: Math.round((iron * ironPrice + extra) * 1e6) / 1e6 };
}

/* ---------- Tarification (fonctions pures) ---------- */

export type PricingInput = { cost: number; feeRate: number; fixedFee: number; margin: number; method: 'margin' | 'markup'; minFee: number; step: number };
export type PriceEval = { price: number; net: number; profit: number; realMargin: number | null; status: 'loss' | 'breakeven' | 'profit' };

const EPS = 1e-9;

/** Prix d'équilibre : (C + F) / (1 − f). */
export function breakevenPrice(p: Pick<PricingInput, 'cost' | 'feeRate' | 'fixedFee'>): number {
  return (p.cost + p.fixedFee) / (1 - p.feeRate);
}

/** Prix conseillé avant arrondi. Marge sur le prix : (C + F) / (1 − f − m). Majoration sur le coût : (C × (1 + m) + F) / (1 − f). */
export function advisedPriceRaw(p: PricingInput): number {
  const byMethod = p.method === 'margin' ? (p.cost + p.fixedFee) / (1 - p.feeRate - p.margin) : (p.cost * (1 + p.margin) + p.fixedFee) / (1 - p.feeRate);
  const floorFee = p.minFee > 0 ? (p.cost + p.fixedFee + p.minFee) / (1 - p.feeRate) : 0;
  return Math.max(byMethod, floorFee);
}

/** Arrondi vers le haut au pas de paiement (tolérance d'arrondi flottant). */
export function roundUp(x: number, step: number): number {
  if (step <= 0) return x;
  return Math.ceil(x / step - 1e-9) * step;
}

export function evaluatePrice(price: number, cost: number, feeRate: number, fixedFee: number): PriceEval {
  const net = price * (1 - feeRate) - fixedFee;
  const profit = net - cost;
  return {
    price, net, profit,
    realMargin: price > 0 ? profit / price : null,
    status: profit < -0.005 ? 'loss' : profit <= 0.005 ? 'breakeven' : 'profit',
  };
}

/* ---------- Simulation ---------- */

type Usage = { client: number; own: number; bought: number };
export type MunUsage = Usage & { units: number; damage: number };
export type Loadout = { primary: MunKey; filler: number | null };

export type Costs = {
  munitionsEcon: number; munitionsCash: number;
  foodEcon: number; foodCash: number;
  drinksEcon: number; drinksCash: number;
  travel: number; other: number;
  opportunity: number;
  /** Coût direct économique (valeur de tout ce qui est consommé, hors fournitures du client). */
  directEcon: number;
  /** Décaissement : argent réellement dépensé (achats + déplacement + autres). */
  cash: number;
  /** Coût retenu pour la tarification : direct économique + opportunité si activée. */
  full: number;
  unknownValue: boolean;
};

export type SimResult = {
  loadout: Loadout;
  policy: Policy;
  minutes: number;
  reachedAt: number | null;
  damage: number;
  strikes: number;
  energySpent: number;
  xp: number;
  startEnergy: number;
  regenGained: number;
  regenLost: number;
  energyEnd: number;
  naturalSpent: number;
  munitions: Partial<Record<MunKey, MunUsage>>;
  food: Usage & { energy: number };
  drinks: { own: number; bought: number };
  munitionsOut: boolean;
  budgetHit: boolean;
  costs: Costs;
};

type Ctx = { rs: Ruleset; i: MercInput; max: number; base: number; memo: Map<string, StrikeResult | null> };

const kindOf = (k: MunKey) => (k.startsWith('w') ? 'weapons' : 'drones') as 'weapons' | 'drones';
const tierOf = (k: MunKey) => Number(k.slice(1));
const listOf = (i: MercInput, k: MunKey, col: 'price' | 'stock' | 'client') => {
  const w = k.startsWith('w');
  const arr = col === 'price' ? (w ? i.weaponPrices : i.dronePrices) : col === 'stock' ? (w ? i.weaponStock : i.droneStock) : w ? i.weaponClient : i.droneClient;
  return arr[tierOf(k) - 1] ?? null;
};

function strikeOnce(ctx: Ctx, key: MunKey, energy: number, stock: number | null): StrikeResult | null {
  const id = `${key}|${energy}|${stock ?? '∞'}`;
  if (ctx.memo.has(id)) return ctx.memo.get(id)!;
  const { i } = ctx;
  const s = strike(ctx.rs, {
    level: i.level, strength: i.strength, energy, tier: tierOf(key), unit: kindOf(key), stock,
    militaryIndex: i.militaryIndex, electricity: i.electricity, crown: i.crown, nationalism: i.nationalism,
    forwardCommandLevel: i.forwardCommandLevel, capitalLost: i.capitalLost,
  });
  const r = s.ok ? s.value.result : null;
  ctx.memo.set(id, r);
  return r;
}

export function simulate(ctx: Ctx, o: { minutes: number; loadout: Loadout; policy: Policy; budget: number | null; stopAt: number | null; startEnergy?: number; drinkLimit?: number | null }): SimResult {
  const { rs, i, max } = ctx;
  const minE = rs.combat.energyBlock.value.minEnergy;
  const per = rs.energy.foodEnergy.value[i.foodTier - 1] ?? 10;
  const dailyFood = i.premium ? rs.energy.foodDailyUnits.value.premium : rs.energy.foodDailyUnits.value.base;
  const drinkPrice = rs.energy.drinkPrice.value;
  const cooldown = rs.energy.drinkCooldownMinutes.value;
  const fixed = (i.travelCost ?? 0) + (i.otherCost ?? 0);

  const startEnergy = Math.min(max, o.startEnergy ?? i.energy);
  let E = startEnergy;
  let cash = fixed;
  let damage = 0, strikes = 0, spent = 0, xp = 0, gained = 0, lost = 0, nextDrink = 0, budgetHit = false, munitionsOut = false;
  const mun: Partial<Record<MunKey, MunUsage>> = {};
  const left: Record<string, Usage> = {};
  for (const k of MUN_KEYS) left[k] = { client: listOf(i, k, 'client') ?? 0, own: listOf(i, k, 'stock') ?? 0, bought: 0 };
  const food: Usage & { energy: number } = { client: 0, own: 0, bought: 0, energy: 0 };
  const foodLeft = { client: i.foodClient ?? 0, own: o.policy === 'none' ? 0 : i.foodStock ?? 0 };
  const drinks = { own: 0, bought: 0 };
  let drinkOwn = o.policy === 'none' ? 0 : i.drinkStock ?? 0;
  const canBuy = o.policy === 'buy';
  const budgetLeft = () => (o.budget === null ? Infinity : o.budget - cash);

  const avail = (k: MunKey): number => {
    const l = left[k]!;
    const price = listOf(i, k, 'price');
    const buyable = i.buyMunitions && price !== null ? (price <= 0 ? Infinity : Math.max(0, Math.floor((budgetLeft() + EPS) / price))) : 0;
    return l.client + l.own + buyable;
  };
  const consume = (k: MunKey, units: number, dmg: number) => {
    const l = left[k]!;
    const u = (mun[k] ??= { client: 0, own: 0, bought: 0, units: 0, damage: 0 });
    let n = units;
    const fromClient = Math.min(n, l.client); l.client -= fromClient; n -= fromClient;
    const fromOwn = Math.min(n, l.own); l.own -= fromOwn; n -= fromOwn;
    u.client += fromClient; u.own += fromOwn; u.bought += n; u.units += units; u.damage += dmg;
    cash += n * (listOf(i, k, 'price') ?? 0);
  };
  /** Frappe avec toute l'énergie disponible : 'fired', 'energy' (pas assez d'énergie) ou 'stock' (plus de munitions). */
  const fire = (k: MunKey): 'fired' | 'energy' | 'stock' => {
    const e = Math.floor(E + EPS);
    if (e < (kindOf(k) === 'drones' ? rs.combat.heavyBlock.value : minE)) return 'energy';
    const a = avail(k);
    const r = strikeOnce(ctx, k, e, Number.isFinite(a) ? a : null);
    if (!r || r.blocks === 0) return 'stock';
    consume(k, r.units, r.damage);
    E -= r.energySpent;
    spent += r.energySpent; damage += r.damage; xp += r.xp; strikes++;
    return 'fired';
  };
  const strikeAll = () => {
    const { primary, filler } = o.loadout;
    const a = fire(primary);
    const fk = filler ? (`w${filler}` as MunKey) : null;
    const b = fk && fk !== primary ? fire(fk) : null;
    // Il reste de quoi frapper mais plus rien à tirer : munitions épuisées.
    if ((b ?? a) === 'stock' && (a === 'stock' || a === 'energy')) munitionsOut = true;
  };
  const eat = (minute: number, dayStart: { eaten: number }) => {
    if (o.policy === 'none' && !foodLeft.client) return;
    const room = Math.floor((max - E + EPS) / per);
    let n = Math.min(room, dailyFood - dayStart.eaten);
    if (n <= 0) return;
    const c = Math.min(n, foodLeft.client); foodLeft.client -= c; food.client += c; n -= c;
    const w = Math.min(n, foodLeft.own); foodLeft.own -= w; food.own += w; n -= w;
    let b = 0;
    if (n > 0 && canBuy && i.foodPrice !== null) {
      b = i.foodPrice <= 0 ? n : Math.min(n, Math.floor((budgetLeft() + EPS) / i.foodPrice));
      if (b < n && o.budget !== null) budgetHit = true;
      food.bought += b; cash += b * i.foodPrice;
    }
    const units = c + w + b;
    dayStart.eaten += units;
    E = Math.min(max, E + units * per);
    food.energy += units * per;
    void minute;
  };
  const drink = (minute: number) => {
    if (o.policy === 'none' || minute < nextDrink || E >= max - EPS) return;
    const need = Math.min(Math.ceil(max - E - EPS), (o.drinkLimit ?? Infinity) - drinks.own - drinks.bought);
    if (need <= 0) return;
    const own = Math.min(need, drinkOwn);
    let bought = 0;
    if (own < need && canBuy) {
      bought = Math.min(need - own, Math.floor((budgetLeft() + EPS) / drinkPrice));
      if (bought < need - own && o.budget !== null) budgetHit = true;
    }
    const total = own + bought;
    if (total <= 0) return;
    drinkOwn -= own; drinks.own += own; drinks.bought += bought; cash += bought * drinkPrice;
    E = Math.min(max, E + total);
    nextDrink = minute + cooldown;
  };

  const interval = Math.max(1, Math.round(i.checkInMinutes));
  const dayOf = (m: number) => Math.floor(((i.startUtcHour ?? 0) * 60 + m) / 1440);
  const day = { index: dayOf(0), eaten: i.foodEatenToday };
  let reachedAt: number | null = null;
  const done = () => o.stopAt !== null && damage + EPS >= o.stopAt;

  for (let m = 0; m <= o.minutes; m++) {
    const d = dayOf(m);
    if (d !== day.index) { day.index = d; day.eaten = 0; }
    if (m % interval === 0 || m === o.minutes) {
      strikeAll();
      if (!done()) { eat(m, day); strikeAll(); }
      if (!done()) { drink(m); strikeAll(); }
      if (done()) { reachedAt = m; break; }
    }
    if (m === o.minutes) break;
    const add = regenRateAt(rs, ctx.base, i.startUtcHour, m);
    if (E + add > max) { lost += E + add - max; gained += Math.max(0, max - E); E = max; }
    else { E += add; gained += add; }
  }

  // Coûts
  let munitionsEcon = 0, munitionsCash = 0, unknownValue = false;
  for (const [k, u] of Object.entries(mun) as [MunKey, MunUsage][]) {
    const price = listOf(i, k, 'price');
    if (price === null) { if (u.own > 0) unknownValue = true; continue; }
    munitionsEcon += (u.own + u.bought) * price;
    munitionsCash += u.bought * price;
  }
  const foodPrice = i.foodPrice;
  if (foodPrice === null && food.own > 0) unknownValue = true;
  const foodEcon = (food.own + food.bought) * (foodPrice ?? 0);
  const foodCash = food.bought * (foodPrice ?? 0);
  const drinksEcon = (drinks.own + drinks.bought) * drinkPrice;
  const drinksCash = drinks.bought * drinkPrice;
  const naturalSpent = Math.min(spent, startEnergy + gained);
  const opportunity = i.opportunity && i.workGoldPerEnergy !== null ? naturalSpent * i.workGoldPerEnergy : 0;
  const directEcon = munitionsEcon + foodEcon + drinksEcon + fixed;
  return {
    loadout: o.loadout, policy: o.policy, minutes: reachedAt ?? o.minutes, reachedAt, damage, strikes, energySpent: spent, xp,
    startEnergy, regenGained: gained, regenLost: lost, energyEnd: E, naturalSpent, munitions: mun, food, drinks,
    munitionsOut, budgetHit,
    costs: {
      munitionsEcon, munitionsCash, foodEcon, foodCash, drinksEcon, drinksCash, travel: i.travelCost ?? 0, other: i.otherCost ?? 0,
      opportunity, directEcon, cash: munitionsCash + foodCash + drinksCash + fixed, full: directEcon + opportunity, unknownValue,
    },
  };
}

/* ---------- Scénarios et modes ---------- */

export type Strategy = SimResult & {
  id: string;
  feasible: boolean;
  eval: PriceEval | null;
  /** Boissons limitées au strict nécessaire pour tenir dans le délai (sinon : un plein à chaque connexion). */
  justEnough: boolean;
};

export type MercResult = {
  mode: MercMode;
  max: number;
  regenPerMinute: number;
  hours: number;
  /** Délai retenu pour un objectif de dégâts, en heures (une attaque par défaut). */
  windowHours: number;
  /** La façon de jouer demandée ne tient pas dans le délai : une autre a été retenue. */
  switched: boolean;
  main: Strategy | null;
  feasible: boolean;
  deficit: number | null;
  limits: ('time' | 'munitions' | 'budget')[];
  parts: { initial: number; regen: number; consumables: number } | null;
  sustainablePerHour: number | null;
  perHour: number | null;
  breakeven: number | null;
  advisedRaw: number | null;
  advised: number | null;
  advisedEval: PriceEval | null;
  offerEval: PriceEval | null;
  /** Prix utilisé pour les ratios (offre en mode analyse, prix conseillé sinon). */
  quoted: number | null;
  perMillion: number | null;
  per100k: number | null;
  perHourPrice: number | null;
  strategies: Strategy[];
  clientSupplies: { key: string; units: number }[];
  /** Armes à fabriquer : prix de revient, fer à prévoir et écart avec le marché (null si prix du marché inconnu). */
  craft: { tier: number; ironPerUnit: number; unitCost: number; units: number; iron: number; ironCost: number; marketPrice: number | null; saving: number | null } | null;
};

const POLICIES: Policy[] = ['none', 'stock', 'buy'];

function usable(i: MercInput, k: MunKey): boolean {
  return (i.buyMunitions && listOf(i, k, 'price') !== null) || (listOf(i, k, 'stock') ?? 0) > 0 || (listOf(i, k, 'client') ?? 0) > 0;
}

/** Arme la moins chère par dégât (prix connus), sinon la plus fournie, pour compléter après les drones. */
function bestFiller(i: MercInput): number | null {
  let best: number | null = null, score = Infinity;
  for (let t = 1; t <= 5; t++) {
    const k = `w${t}` as MunKey;
    if (!usable(i, k)) continue;
    const p = listOf(i, k, 'price');
    const tm = [1, 1.5, 2, 2.5, 3][t - 1]!;
    const s = p === null ? 1e9 - ((listOf(i, k, 'stock') ?? 0) + (listOf(i, k, 'client') ?? 0)) : p / tm;
    if (s < score) { score = s; best = t; }
  }
  return best;
}

export function mercenary(rs: Ruleset, input: MercInput) {
  const c = new Check();
  let i = input;
  let made: { tier: number; iron: number; unitCost: number } | null = null;
  if (input.makeWeapons) {
    const tier = input.craftTier ?? 1;
    c.int('craftTier', 'Tier de mon usine', tier, 1, 5);
    c.optNum('ironPrice', 'Prix du fer brut', input.ironPrice ?? null, 0);
    c.optNum('craftExtra', 'Autres coûts par arme', input.craftExtra ?? null, 0);
    if (c.failed) return fail<MercResult>(c.errors);
    if (input.ironPrice != null) made = { tier, ...weaponCraftCost(rs, tier, input.ironPrice, input.craftExtra ?? 0) };
    // Sans prix du fer, le prix de revient est inconnu : l'arme n'est jamais comptée comme gratuite.
    i = { ...input, weaponPrices: input.weaponPrices.map((p, k) => (k === tier - 1 ? made?.unitCost ?? null : p)) };
  }
  const probe = strike(rs, {
    level: i.level, strength: i.strength, energy: 10, tier: 1, unit: 'weapons', stock: null, militaryIndex: i.militaryIndex,
    electricity: i.electricity, crown: i.crown, nationalism: i.nationalism, forwardCommandLevel: i.forwardCommandLevel, capitalLost: i.capitalLost,
  });
  if (!probe.ok) return fail<MercResult>(probe.errors);
  const max = energyMax(rs, i.level);
  c.int('energy', 'Énergie au début du contrat', i.energy, 0, 300);
  c.num('regenBonus', 'Bonus de régénération régional', i.regenBonus, 0, 200);
  c.int('hospitalLevel', 'Hôpital de campagne', i.hospitalLevel, 0, rs.convoys.maxLevel.value);
  c.optNum('startUtcHour', 'Heure UTC de début', i.startUtcHour, 0, 23.99);
  c.int('checkInMinutes', 'Intervalle entre deux connexions', i.checkInMinutes, 1, 1440);
  c.int('foodTier', 'Tier de nourriture', i.foodTier, 1, 5);
  c.int('foodEatenToday', 'Nourriture déjà mangée aujourd’hui', i.foodEatenToday, 0, 20);
  for (const [f, l] of [['foodPrice', 'Prix de la nourriture'], ['travelCost', 'Frais de déplacement'], ['otherCost', 'Autres dépenses'], ['workGoldPerEnergy', 'Revenu du travail par énergie'], ['minFee', 'Rémunération minimale'], ['fixedFee', 'Frais fixes de réception'], ['budget', 'Budget'], ['offerGold', 'Offre du client']] as const) c.optNum(f, l, i[f], 0);
  for (const [f, l] of [['foodStock', 'Stock de nourriture'], ['foodClient', 'Nourriture fournie'], ['drinkStock', 'Stock de boissons']] as const) c.optInt(f, l, i[f], 0);
  const lists = [['weaponPrices', 'Prix arme', false], ['dronePrices', 'Prix drone', false], ['weaponStock', 'Stock armes', true], ['droneStock', 'Stock drones', true], ['weaponClient', 'Armes fournies', true], ['droneClient', 'Drones fournis', true]] as const;
  for (const [f, l, int] of lists) {
    const arr = i[f];
    if (!Array.isArray(arr) || arr.length !== 5) { c.add(`${l} : cinq valeurs attendues (T1 à T5).`, f); continue; }
    arr.forEach((v, k) => (int ? c.optInt(`${f}.${k}`, `${l} T${k + 1}`, v, 0) : c.optNum(`${f}.${k}`, `${l} T${k + 1}`, v, 0)));
  }
  c.num('margin', i.pricing === 'margin' ? 'Marge' : 'Majoration', i.margin, 0, i.pricing === 'margin' ? 95 : 1000);
  c.num('feeRate', 'Frais proportionnels', i.feeRate, 0, 95);
  c.num('roundStep', 'Pas de paiement', i.roundStep, 0.01, 1000);
  if (i.pricing === 'margin' && i.margin + i.feeRate >= 100) c.add('Marge + frais proportionnels doivent rester sous 100 %.', 'margin');
  if (i.filler !== null) c.int('filler', 'Tier d’armes en complément', i.filler, 1, 5);
  const needDuration = i.mode === 'capacity' || (i.mode === 'offer' && i.offerBasis === 'duration') || (i.mode === 'optimize' && (i.goal === 'maxDamageBudget' || i.goal === 'maxDamageDuration'));
  const needTarget = i.mode === 'quote' || (i.mode === 'offer' && i.offerBasis === 'target') || (i.mode === 'optimize' && (i.goal === 'minCost' || i.goal === 'maxProfit'));
  if (needDuration) c.num('durationHours', 'Durée', i.durationHours, 0.01, MAX_HOURS);
  if (needTarget) {
    if (i.targetDamage === null) c.add('Saisis l’objectif de dégâts.', 'targetDamage');
    else c.num('targetDamage', 'Objectif de dégâts', i.targetDamage, 1, 1e12);
    c.optNum('maxDelayHours', 'Délai maximal', i.maxDelayHours, 0.01, MAX_HOURS);
  }
  if (i.mode === 'offer' && i.offerGold === null) c.add('Saisis le montant proposé par le client.', 'offerGold');
  if ((i.mode === 'optimize' && i.goal === 'maxProfit') && i.offerGold === null) c.add('Saisis la rémunération proposée.', 'offerGold');
  if (i.mode === 'optimize' && i.goal === 'maxDamageBudget' && i.budget === null) c.add('Saisis le budget.', 'budget');
  if (c.failed) return fail<MercResult>(c.errors);

  const ctx: Ctx = { rs, i, max, base: regenPerMinute(rs, i), memo: new Map() };
  const pricingIn = (cost: number): PricingInput => ({ cost, feeRate: i.feeRate / 100, fixedFee: i.fixedFee ?? 0, margin: i.margin / 100, method: i.pricing, minFee: i.minFee ?? 0, step: i.roundStep });
  const target = needTarget ? (i.targetDamage as number) : null;
  // Un combat dure 24 h (terre, rébellion, débarquement ou assaut) : c'est le délai par défaut d'un objectif.
  const battle = rs.war.hours.value.land;
  const delayMin = Math.round((i.maxDelayHours ?? battle) * 60);
  const durMin = Math.round(i.durationHours * 60);
  const userLoadout: Loadout = { primary: i.primary, filler: i.primary.startsWith('d') ? i.filler : null };
  const policies = POLICIES.slice(0, POLICIES.indexOf(i.consumables) + 1);
  const offer = i.mode === 'offer' || (i.mode === 'optimize' && i.goal === 'maxProfit') ? i.offerGold : null;

  const run = (loadout: Loadout, policy: Policy, minutes: number, stopAt: number | null, budget: number | null, startEnergy?: number, drinkLimit: number | null = null): Strategy => {
    const s = simulate(ctx, { minutes, loadout, policy, budget, stopAt, startEnergy, drinkLimit });
    const feasible = stopAt === null ? s.damage > 0 : s.reachedAt !== null;
    return { ...s, id: `${loadout.primary}${loadout.filler ? `+w${loadout.filler}` : ''}|${policy}${drinkLimit === null ? '' : '|min'}`, feasible, justEnough: drinkLimit !== null, eval: offer !== null ? evaluatePrice(offer, s.costs.full, i.feeRate / 100, i.fixedFee ?? 0) : null };
  };

  // Candidats : l'équipement choisi (modes A–C) ou tous les équipements utilisables (optimisation), × politiques autorisées.
  const loadouts: Loadout[] = [];
  if (i.mode === 'optimize') {
    const f = bestFiller(i);
    for (const k of MUN_KEYS) if (usable(i, k)) loadouts.push({ primary: k, filler: k.startsWith('d') ? f : null });
  } else if (usable(i, userLoadout.primary) || (userLoadout.filler !== null && usable(i, `w${userLoadout.filler}` as MunKey))) loadouts.push(userLoadout);
  const budget = i.mode === 'optimize' && i.goal === 'maxDamageBudget' ? i.budget : i.budget;

  const strategies: Strategy[] = [];
  for (const l of loadouts) for (const p of policies) strategies.push(needTarget ? run(l, p, delayMin, target, budget) : run(l, p, durMin, null, budget));

  // Objectif hors de portée sans boissons mais atteint avec : chercher le minimum de boissons qui tient dans le délai.
  if (needTarget && i.consumables !== 'none') {
    for (const l of loadouts) {
      const same = strategies.filter((s) => s.loadout === l);
      const full = same.find((s) => s.policy === i.consumables);
      if (!full?.feasible || same.some((s) => s.policy === 'none' && s.feasible)) continue;
      let low = 0;
      let high = full.drinks.own + full.drinks.bought;
      let best: Strategy | null = null;
      while (low < high) {
        const mid = Math.floor((low + high) / 2);
        const s = run(l, i.consumables, delayMin, target, budget, undefined, mid);
        if (s.feasible) { best = s; high = mid; } else low = mid + 1;
      }
      if (best) strategies.push(best);
    }
  }

  // Choix de la stratégie retenue
  const byCost = (a: Strategy, b: Strategy) => a.costs.full - b.costs.full || a.minutes - b.minutes;
  const byDamage = (a: Strategy, b: Strategy) => b.damage - a.damage || a.costs.full - b.costs.full;
  let main: Strategy | null = null;
  const feasible = strategies.filter((s) => s.feasible);
  if (needTarget) {
    if (i.mode === 'optimize' && i.goal === 'maxProfit') main = [...feasible].sort((a, b) => (b.eval?.profit ?? 0) - (a.eval?.profit ?? 0) || byCost(a, b))[0] ?? null;
    else if (i.preferPolicy) main = strategies.find((s) => s.policy === i.preferPolicy && s.feasible) ?? null;
    if (!main && !(i.mode === 'optimize' && i.goal === 'maxProfit')) main = [...feasible].sort(byCost)[0] ?? null;
    if (!main) main = [...strategies].sort(byDamage)[0] ?? null;
  } else if (i.mode === 'capacity' || i.mode === 'offer') {
    const want = i.preferPolicy ?? i.consumables;
    main = strategies.find((s) => s.policy === want) ?? strategies[strategies.length - 1] ?? null;
  } else main = [...strategies].sort(byDamage)[0] ?? null;
  const switched = Boolean(needTarget && i.preferPolicy && main?.feasible && main.policy !== i.preferPolicy);
  const ok_ = Boolean(main && (needTarget ? main.reachedAt !== null : main.damage > 0));

  const limits: MercResult['limits'] = [];
  let deficit: number | null = null;
  if (main && needTarget && main.reachedAt === null) {
    deficit = (target as number) - main.damage;
    if (main.munitionsOut) limits.push('munitions');
    if (main.budgetHit) limits.push('budget');
    if (!limits.length || main.minutes >= delayMin) limits.push('time');
  }

  // Décomposition des dégâts (capacité) et cadence soutenable
  let parts: MercResult['parts'] = null;
  let sustainablePerHour: number | null = null;
  if (main && !needTarget) {
    const initial = run(main.loadout, 'none', 0, null, budget).damage;
    const regenOnly = run(main.loadout, 'none', durMin, null, budget).damage;
    parts = { initial, regen: Math.max(0, regenOnly - initial), consumables: Math.max(0, main.damage - regenOnly) };
  }
  if (main) sustainablePerHour = run(main.loadout, main.policy, 24 * 60, null, null, 0).damage / 24;

  const hours = main ? main.minutes / 60 : 0;
  const cost = main?.costs.full ?? null;
  const pin = cost === null ? null : pricingIn(cost);
  const breakeven = pin ? breakevenPrice(pin) : null;
  const advisedRaw = pin ? advisedPriceRaw(pin) : null;
  const advised = advisedRaw === null ? null : roundUp(advisedRaw, i.roundStep);
  const advisedEval = advised !== null && cost !== null ? evaluatePrice(advised, cost, i.feeRate / 100, i.fixedFee ?? 0) : null;
  const offerEval = offer !== null && cost !== null ? evaluatePrice(offer, cost, i.feeRate / 100, i.fixedFee ?? 0) : null;
  const quoted = offer ?? advised;
  const dmg = main?.damage ?? 0;

  const clientSupplies: MercResult['clientSupplies'] = [];
  if (main) {
    for (const [k, u] of Object.entries(main.munitions) as [MunKey, MunUsage][]) if (u.client) clientSupplies.push({ key: k, units: u.client });
    if (main.food.client) clientSupplies.push({ key: `f${i.foodTier}`, units: main.food.client });
  }

  const craftUnits = made && main ? main.munitions[`w${made.tier}` as MunKey]?.bought ?? 0 : 0;
  const market = made ? input.weaponPrices[made.tier - 1] ?? null : null;
  const craft: MercResult['craft'] = made && {
    tier: made.tier, ironPerUnit: made.iron, unitCost: made.unitCost, units: craftUnits, iron: craftUnits * made.iron,
    ironCost: craftUnits * made.iron * (input.ironPrice ?? 0), marketPrice: market, saving: market === null ? null : craftUnits * (market - made.unitCost),
  };

  const warnings: string[] = [];
  if (input.makeWeapons && !made) warnings.push('Saisis le prix du fer brut pour calculer le prix de revient de tes armes.');
  if (i.energy > max) warnings.push(`Énergie au départ ramenée à ${max}, le maximum au niveau ${i.level}.`);
  if (!loadouts.length) warnings.push('Aucune munition utilisable : saisis un prix (achat autorisé), un stock ou une fourniture du client pour l’équipement choisi.');
  if (loadouts.length && !ok_ && needTarget) warnings.push('Objectif irréalisable dans le délai avec les options autorisées : aucun devis réalisable n’est proposé.');
  if ((needTarget ? delayMin : durMin) > battle * 60) warnings.push(`Une attaque dure ${battle} h au plus : au-delà, le contrat doit couvrir plusieurs combats.`);
  if (main?.munitionsOut) warnings.push('Munitions épuisées pendant la simulation (stock insuffisant et achat impossible ou interdit).');
  if (main?.budgetHit) warnings.push('Budget atteint : les achats se sont arrêtés.');
  if (main?.costs.unknownValue) warnings.push('Stock possédé sans prix : sa valeur de remplacement est inconnue et comptée à 0 dans le coût économique.');
  if (main && main.regenLost > 0.5) warnings.push(`Énergie perdue au plafond : ${Math.round(main.regenLost)} point(s). Connecte-toi plus souvent pour ne pas en perdre.`);
  if (i.opportunity && i.workGoldPerEnergy === null) warnings.push('Coût d’opportunité activé sans revenu par énergie : il est compté à 0.');
  if (i.feeRate > 0) warnings.push('Frais proportionnels saisis : le jeu n’en prévoit pas pour un contrat (aucune taxe), c’est une hypothèse.');
  if (i.mode === 'optimize') warnings.push('Optimisation par comparaison de stratégies (équipement principal × consommables), pas un optimum global garanti.');

  return ok(
    rs,
    {
      mode: i.mode, max, regenPerMinute: ctx.base, hours, windowHours: delayMin / 60, switched, main, feasible: ok_, deficit, limits, parts, sustainablePerHour,
      perHour: hours > 0 ? dmg / hours : null,
      breakeven, advisedRaw, advised, advisedEval, offerEval, quoted,
      perMillion: quoted !== null && dmg > 0 ? (quoted / dmg) * 1e6 : null,
      per100k: quoted !== null && dmg > 0 ? (quoted / dmg) * 1e5 : null,
      perHourPrice: quoted !== null && hours > 0 ? quoted / hours : null,
      strategies, clientSupplies, craft,
    } satisfies MercResult,
    {
      sourceIds: ['formula-reference', 'energy', 'war', 'contracts', 'update-29', ...(made ? (['companies'] as const) : [])],
      status: 'estimate',
      assumptions: [
        `Énergie maximale ${max} au niveau ${i.level} ; régénération ${ctx.base.toFixed(2).replace('.', ',')} énergie/min (parts additionnées : santé régionale, conservatisme, hôpital de campagne)${i.startUtcHour === null ? ', sans Heure dorée (heure de départ inconnue)' : ', Heure dorée ×2 comptée'}.`,
        `Connexion toutes les ${Math.max(1, Math.round(i.checkInMinutes))} min : à chaque connexion, frappe, repas si la nourriture tient sous le maximum, boisson si le délai de ${rs.energy.drinkCooldownMinutes.value} min est écoulé, nouvelle frappe ; la régénération au-delà du maximum entre deux connexions est perdue.`,
        `Une frappe d’armes demande au moins ${rs.combat.energyBlock.value.minEnergy} énergie et dépense toute l’énergie (blocs de 10 arrondis au supérieur) ; une frappe de drones, des blocs de ${rs.combat.heavyBlock.value} entiers. Dégâts via le moteur de frappe U29 (mêmes chiffres que le calculateur de dégâts).`,
        `Nourriture : ${rs.energy.foodEnergy.value.join('/')} énergie par unité, ${i.premium ? rs.energy.foodDailyUnits.value.premium : rs.energy.foodDailyUnits.value.base} unités par jour UTC, jamais au-delà du maximum. Aucun délai entre deux repas n’est indiqué par le Book${i.startUtcHour === null ? ' ; sans heure de départ, le compteur repart toutes les 24 h' : ''}.`,
        `Boissons : ${rs.energy.drinkPrice.value.toString().replace('.', ',')} gold, une boisson = une énergie, un usage remplit le manque ; elles ne s’échangent pas par contrat : le client ne peut pas les fournir.`,
        'Coût économique : valeur de remplacement de tout ce qui est consommé (stock compris), hors fournitures du client. Décaissement : achats, déplacement et autres dépenses seulement.',
        i.opportunity ? 'Coût d’opportunité : énergie naturelle (départ + régénération) dépensée au combat × revenu net du travail par énergie ; l’énergie achetée en boissons n’est pas comptée deux fois.' : 'Coût d’opportunité désactivé.',
        i.pricing === 'margin' ? 'Prix conseillé = (C + F) / (1 − f − marge) : la marge est une part du prix facturé.' : 'Prix conseillé = (C × (1 + majoration) + F) / (1 − f) : la majoration s’applique au coût.',
        'Contrat de paiement : aucune taxe (Book) ; frais de notaire payés par l’expéditeur, un billet de coursier brûlé de chaque côté. Saisis ce qui te revient dans les frais fixes.',
        `Une attaque dure ${battle} h (terre, rébellion, débarquement ou assaut) : sans délai saisi, un objectif de dégâts doit tenir dans ces ${battle} h.`,
        ...(made ? [`Armes T${made.tier} fabriquées : ${made.iron} fer par arme. Une usine ne paie pas de taxe de production ; le propriétaire qui travaille lui-même ne touche pas de salaire. Le temps et l’énergie de travail pour produire les armes ne sont pas comptés.`] : []),
        'Dégâts théoriques avant tirage (±10 %, critique ×1,5 à 5 %).',
      ],
      warnings,
    },
  );
}
