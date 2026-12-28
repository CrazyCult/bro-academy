import type { Ruleset } from '@/lib/rules/u29-2026-12-06';
import { weaponsPer10 } from './combat';
import { pricePerUnit, type PriceUnit } from './convoys';
import { levelRewardsGold, strikeXpPer10 } from './progression';
import { Check, fail, floorCents, ok, UI_LIMITS } from './result';

/* ---------- A. Budget quotidien / hebdomadaire ---------- */

export type BudgetInput = {
  days: number;
  premiumMode: 'none' | 'all' | 'first';
  premiumDays: number;
  missionsPerDay: number;
  resupply: boolean;
  streakStart: number;
  /** Numéros de jours manqués (1 = premier jour de la période). */
  missedDays: number[];
  goldRushDays: number;
  goldRushEnergy: number;
  drinksBought: number;
  consumables: number;
  otherExpenses: number;
  /** Marge commerciale déjà nette de taxes et frais. */
  tradeNet: number;
  levelFrom: number | null;
  levelTo: number | null;
  otherOneOff: number;
  /** Missions hebdomadaires réclamées chaque semaine complète : mission de guerre, et autres (0 à 2). */
  weeklyWar: boolean;
  weeklyOthers: number;
  /** Niveau du joueur : fixe la récompense de la mission de guerre. */
  weeklyLevel: number | null;
};

export type BudgetDay = { day: number; premium: boolean; played: boolean; streakDay: number | null; gold: number; drinks: number };

export type BudgetResult = {
  sources: { id: string; label: string; kind: 'recurrent' | 'event' | 'oneoff' | 'trade'; gold: number }[];
  recurring: number;
  events: number;
  oneOff: number;
  trade: number;
  gross: number;
  expenses: { label: string; gold: number }[];
  expensesTotal: number;
  net: number;
  drinksEarned: number;
  days: BudgetDay[];
  premiumCompare: { withPremium: number; withoutPremium: number; recurringWith: number; recurringWithout: number };
  projection: { days: number; recurring: number; drinks: number }[];
  netPerDay: number;
};

type Recurring = { resupply: number; missions: number; bonus: number; streak: number; drinks: number; days: BudgetDay[] };

function simulateRecurring(rs: Ruleset, i: BudgetInput, days: number, premiumAt: (d: number) => boolean): Recurring {
  const d = rs.daily;
  const missed = new Set(i.missedDays);
  let streakDay = i.streakStart;
  const out: Recurring = { resupply: 0, missions: 0, bonus: 0, streak: 0, drinks: 0, days: [] };
  for (let day = 1; day <= days; day++) {
    const prem = premiumAt(day);
    const mult = prem ? d.premiumMultiplier.value : 1;
    if (missed.has(day)) {
      out.days.push({ day, premium: prem, played: false, streakDay: null, gold: 0, drinks: 0 });
      streakDay = 1;
      continue;
    }
    const res = i.resupply ? d.resupplyGold.value * mult : 0;
    const mis = i.missionsPerDay * d.missionGold.value * mult;
    const bon = i.missionsPerDay >= d.missionsPerDay.value ? d.missionsBonusGold.value * mult : 0;
    const reward = d.streak.value[streakDay - 1] ?? { gold: 0, drinks: 0 };
    const sg = reward.gold * mult;
    const sd = reward.drinks * mult;
    out.resupply += res;
    out.missions += mis;
    out.bonus += bon;
    out.streak += sg;
    out.drinks += sd;
    out.days.push({ day, premium: prem, played: true, streakDay, gold: res + mis + bon + sg, drinks: sd });
    streakDay = streakDay >= d.streak.value.length ? 1 : streakDay + 1;
  }
  return out;
}

/** Gold des missions hebdomadaires pour une semaine (lundi à lundi, UTC). */
export function weeklyMissionsGold(rs: Ruleset, i: { war: boolean; others: number; level: number; premium: boolean }): { missions: number; bonus: number } {
  const w = rs.daily.weekly.value;
  const missions = (i.war ? Math.max(w.warMinGold, w.warGoldPerLevel * i.level) : 0) + i.others * w.rotatingGold;
  const all = i.war && i.others >= w.rotating;
  return { missions, bonus: all ? (i.premium ? w.bonusPremium : w.bonus) : 0 };
}

export function goldRushGold(rs: Ruleset, energy: number): number {
  return Math.min(rs.goldRush.dailyCap.value, Math.floor(energy / 10) * rs.goldRush.goldPer10Energy.value);
}

export function budget(rs: Ruleset, i: BudgetInput) {
  const c = new Check();
  c.int('days', 'Période', i.days, 1, UI_LIMITS.periodDaysMax);
  c.int('premiumDays', 'Jours Premium', i.premiumDays, 0, UI_LIMITS.periodDaysMax);
  c.int('missionsPerDay', 'Missions réclamées par jour', i.missionsPerDay, 0, rs.daily.missionsPerDay.value);
  c.int('streakStart', 'Jour de série au départ', i.streakStart, 1, rs.daily.streak.value.length);
  c.int('goldRushDays', 'Jours de Gold Rush joués', i.goldRushDays, 0, UI_LIMITS.periodDaysMax);
  c.int('goldRushEnergy', 'Énergie Gold Rush par jour', i.goldRushEnergy, 0, 100000);
  c.int('drinksBought', 'Boissons achetées', i.drinksBought, 0);
  c.num('consumables', 'Consommables', i.consumables, 0);
  c.num('otherExpenses', 'Autres dépenses', i.otherExpenses, 0);
  c.num('tradeNet', 'Marge commerciale nette', i.tradeNet, -1e9);
  c.optInt('levelFrom', 'Niveau de départ', i.levelFrom, 1, UI_LIMITS.levelMax);
  c.optInt('levelTo', 'Niveau atteint', i.levelTo, 1, UI_LIMITS.levelMax);
  c.num('otherOneOff', 'Autres gains ponctuels', i.otherOneOff, 0);
  c.int('weeklyOthers', 'Autres missions hebdomadaires', i.weeklyOthers, 0, rs.daily.weekly.value.rotating);
  if (i.weeklyWar) c.int('weeklyLevel', 'Niveau du joueur', i.weeklyLevel, 1, UI_LIMITS.levelMax);
  if (c.failed) return fail<BudgetResult>(c.errors);
  if (i.premiumMode === 'first' && i.premiumDays > i.days) c.add('Les jours Premium dépassent la période.', 'premiumDays');
  if (i.goldRushDays > i.days) c.add('Les jours de Gold Rush dépassent la période.', 'goldRushDays');
  const badMissed = i.missedDays.filter((d) => !Number.isInteger(d) || d < 1 || d > i.days);
  if (badMissed.length) c.add(`Jours manqués hors période : ${badMissed.join(', ')}.`, 'missedDays');
  if ((i.levelFrom === null) !== (i.levelTo === null)) c.add('Niveaux : renseigne le niveau de départ et le niveau atteint.', 'levelTo');
  if (i.levelFrom !== null && i.levelTo !== null && i.levelTo < i.levelFrom) c.add('Le niveau atteint est inférieur au niveau de départ.', 'levelTo');
  if (c.failed) return fail<BudgetResult>(c.errors);

  const premiumAt = (d: number) => i.premiumMode === 'all' || (i.premiumMode === 'first' && d <= i.premiumDays);
  const rec = simulateRecurring(rs, i, i.days, premiumAt);
  // Missions hebdomadaires : une fois par semaine complète ; le Premium compte s'il est actif le dernier jour de la semaine.
  const weeks = (days: number, prem: (d: number) => boolean) => {
    const out = { missions: 0, bonus: 0 };
    for (let w = 1; w * 7 <= days; w++) {
      const g = weeklyMissionsGold(rs, { war: i.weeklyWar, others: i.weeklyOthers, level: i.weeklyLevel ?? 1, premium: prem(w * 7) });
      out.missions += g.missions;
      out.bonus += g.bonus;
    }
    return out;
  };
  const weekSum = (days: number, prem: (d: number) => boolean) => { const g = weeks(days, prem); return g.missions + g.bonus; };
  const wk = weeks(i.days, premiumAt);
  const recurring = rec.resupply + rec.missions + rec.bonus + rec.streak + wk.missions + wk.bonus;
  const gr = i.goldRushDays * goldRushGold(rs, i.goldRushEnergy);
  const lv = i.levelFrom !== null && i.levelTo !== null ? levelRewardsGold(rs, i.levelFrom, i.levelTo) : 0;
  const oneOff = lv + i.otherOneOff;

  const sources: BudgetResult['sources'] = [
    { id: 'resupply', label: 'Ravitaillement', kind: 'recurrent', gold: rec.resupply },
    { id: 'missions', label: 'Missions', kind: 'recurrent', gold: rec.missions },
    { id: 'bonus', label: 'Bonus 3 missions', kind: 'recurrent', gold: rec.bonus },
    { id: 'streak', label: 'Série de connexion', kind: 'recurrent', gold: rec.streak },
    { id: 'weekly', label: 'Missions hebdomadaires', kind: 'recurrent', gold: wk.missions },
    { id: 'weeklyBonus', label: 'Bonus hebdomadaire', kind: 'recurrent', gold: wk.bonus },
    { id: 'goldrush', label: 'Gold Rush (brut)', kind: 'event', gold: gr },
    { id: 'levels', label: 'Niveaux gagnés', kind: 'oneoff', gold: lv },
    { id: 'other', label: 'Autres gains ponctuels', kind: 'oneoff', gold: i.otherOneOff },
    { id: 'trade', label: 'Commerce (net)', kind: 'trade', gold: i.tradeNet },
  ];
  const expenses = [
    { label: 'Boissons achetées', gold: i.drinksBought * rs.energy.drinkPrice.value },
    { label: 'Consommables', gold: i.consumables },
    { label: 'Autres dépenses', gold: i.otherExpenses },
  ];
  const expensesTotal = expenses.reduce((a, e) => a + e.gold, 0);
  const gross = recurring + gr + oneOff + i.tradeNet;
  const net = gross - expensesTotal;

  const recW = simulateRecurring(rs, i, i.days, () => true);
  const recWo = simulateRecurring(rs, i, i.days, () => false);
  const rw = recW.resupply + recW.missions + recW.bonus + recW.streak + weekSum(i.days, () => true);
  const rwo = recWo.resupply + recWo.missions + recWo.bonus + recWo.streak + weekSum(i.days, () => false);
  const rest = gr + oneOff + i.tradeNet - expensesTotal;

  const projection = [7, 30].map((n) => {
    const p = simulateRecurring(rs, { ...i, missedDays: [] }, n, premiumAt);
    return { days: n, recurring: p.resupply + p.missions + p.bonus + p.streak + weekSum(n, premiumAt), drinks: p.drinks };
  });

  const warnings: string[] = [];
  if (i.tradeNet !== 0) warnings.push('Commerce : la marge saisie est considérée comme déjà nette (pas de seconde soustraction).');
  if (i.goldRushDays > 0 && i.drinksBought === 0 && i.consumables === 0)
    warnings.push('Gold Rush : gain brut. Ajoute le coût des boissons et armes utilisées pour obtenir la marge réelle.');

  return ok(
    rs,
    {
      sources,
      recurring,
      events: gr,
      oneOff,
      trade: i.tradeNet,
      gross,
      expenses,
      expensesTotal,
      net,
      drinksEarned: rec.drinks,
      days: rec.days,
      premiumCompare: { withPremium: rw + rest, withoutPremium: rwo + rest, recurringWith: rw, recurringWithout: rwo },
      projection,
      netPerDay: net / i.days,
    },
    {
      sourceIds: ['daily', 'update-29', 'leveling'],
      assumptions: [
        'Récompenses réclamées avant le changement de jour UTC.',
        'Un jour manqué n’apporte rien et relance la série au jour 1 ; après le 7e jour, la série reprend au jour 1.',
        'Premium double ravitaillement, missions quotidiennes, bonus et série.',
        `Missions hebdomadaires : comptées par semaine complète de 7 jours ; guerre = max(${rs.daily.weekly.value.warMinGold} ; ${rs.daily.weekly.value.warGoldPerLevel} × niveau) gold, autres ${rs.daily.weekly.value.rotatingGold} gold, bonus de ${rs.daily.weekly.value.bonus} gold si les trois sont faites (${rs.daily.weekly.value.bonusPremium} en Premium).`,
        'Boissons offertes : comptées à part, jamais comme du gold encaissé.',
        'Projection 7/30 jours : récompenses récurrentes seules, sans jour manqué ; gains ponctuels non extrapolés.',
      ],
      warnings: [...warnings, rs.daily.referral.note ?? ''].filter(Boolean),
    },
  );
}

/* ---------- B. Financer un objectif ---------- */

export type GoalInput = { reserve: number; goal: number; keep: number; netPerDay: number | null };
export type GoalResult = { needed: number; shortfall: number; days: number | null; covered: boolean };

export function goal(rs: Ruleset, i: GoalInput) {
  const c = new Check();
  c.num('reserve', 'Réserve actuelle', i.reserve, 0);
  c.num('goal', 'Objectif', i.goal, 0);
  c.num('keep', 'Réserve minimale à conserver', i.keep, 0);
  c.optNum('netPerDay', 'Revenu net par jour', i.netPerDay, -1e9);
  if (c.failed) return fail<GoalResult>(c.errors);
  const needed = i.goal + i.keep;
  const shortfall = Math.max(0, needed - i.reserve);
  let days: number | null = null;
  const warnings: string[] = [];
  if (shortfall === 0) days = 0;
  else if (i.netPerDay !== null && i.netPerDay > 0) days = Math.ceil(shortfall / i.netPerDay);
  else warnings.push(i.netPerDay === null ? 'Renseigne un revenu net quotidien pour estimer un délai.' : 'Revenu net nul ou négatif : délai non calculable.');
  return ok(
    rs,
    { needed, shortfall, days, covered: shortfall === 0 },
    {
      sourceIds: ['daily'],
      status: days !== null && days > 0 ? 'estimate' : 'exact-model',
      assumptions: ['Délai théorique : revenu net constant chaque jour, aucune dépense imprévue.'],
      warnings,
    },
  );
}

/* ---------- C. Rentabilité Gold Rush ---------- */

export type GoldRushInput = {
  spent: number;
  remaining: number;
  source: 'free' | 'drinks' | 'food';
  foodTier: number;
  foodPrice: number | null;
  playerLevel: number;
  weaponPrice: number | null;
};

export type GoldRushResult = {
  before: number;
  after: number;
  incremental: number;
  blocks: number;
  energyUsed: number;
  energyBeyondCap: number;
  weapons: number;
  weaponCost: number | null;
  energyCost: number | null;
  energyCostDetail: string;
  cost: number | null;
  margin: number | null;
  xp: number;
};

export function goldRush(rs: Ruleset, i: GoldRushInput) {
  const c = new Check();
  c.int('spent', 'Énergie déjà dépensée aujourd’hui', i.spent, 0, 100000);
  c.int('remaining', 'Énergie encore à dépenser', i.remaining, 0, 100000);
  c.int('foodTier', 'Tier de nourriture', i.foodTier, 1, 5);
  c.optNum('foodPrice', 'Prix de la nourriture', i.foodPrice, 0);
  c.int('playerLevel', 'Niveau joueur', i.playerLevel, 1, UI_LIMITS.levelMax);
  c.optNum('weaponPrice', 'Prix d’une arme', i.weaponPrice, 0);
  if (c.failed) return fail<GoldRushResult>(c.errors);

  const before = goldRushGold(rs, i.spent);
  const after = goldRushGold(rs, i.spent + i.remaining);
  // Formula Reference (6 décembre) : la frappe dépense toute l'énergie, par blocs de 10 arrondis au supérieur.
  const size = rs.combat.energyBlock.value.size;
  const blocks = i.remaining > 0 ? Math.ceil(Math.max(i.remaining, rs.combat.energyBlock.value.minEnergy) / size) : 0;
  const energyUsed = i.remaining > 0 ? Math.max(i.remaining, rs.combat.energyBlock.value.minEnergy) : 0;
  const capEnergy = rs.goldRush.dailyCap.value * 10;
  const energyBeyondCap = Math.max(0, i.spent + energyUsed - Math.max(capEnergy, i.spent));
  const wp10 = weaponsPer10(rs, i.playerLevel);
  const weapons = blocks * wp10;
  const weaponCost = i.weaponPrice === null ? (weapons === 0 ? 0 : null) : weapons * i.weaponPrice;

  let energyCost: number | null = 0;
  let energyCostDetail = 'Énergie gratuite (régénération) : coût d’achat nul.';
  if (i.source === 'drinks') {
    energyCost = energyUsed * rs.energy.drinkPrice.value / rs.energy.drinkEnergy.value;
    energyCostDetail = `${energyUsed} boissons à ${rs.energy.drinkPrice.value.toString().replace('.', ',')} gold.`;
  } else if (i.source === 'food') {
    const per = rs.energy.foodEnergy.value[i.foodTier - 1] ?? 10;
    const units = Math.ceil(energyUsed / per);
    energyCost = i.foodPrice === null ? (units === 0 ? 0 : null) : units * i.foodPrice;
    energyCostDetail = `${units} unités de nourriture T${i.foodTier} (${per} énergie / unité).`;
  }
  const cost = weaponCost === null || energyCost === null ? null : weaponCost + energyCost;
  const incremental = after - before;

  const warnings: string[] = [rs.combat.energyBlock.note ?? ''];
  if (energyBeyondCap > 0) warnings.push(`${energyBeyondCap} énergie au-delà du plafond de ${rs.goldRush.dailyCap.value} gold : aucun gain Gold Rush supplémentaire.`);
  if (i.remaining % size !== 0) warnings.push('Énergie non multiple de 10 : les armes sont comptées sur le bloc entamé (arrondi supérieur), le gain Gold Rush sur les tranches complètes cumulées.');

  return ok(
    rs,
    {
      before,
      after,
      incremental,
      blocks,
      energyUsed,
      energyBeyondCap,
      weapons,
      weaponCost,
      energyCost,
      energyCostDetail,
      cost,
      margin: cost === null ? null : incremental - cost,
      xp: blocks * strikeXpPer10(rs, false, 1),
    },
    {
      sourceIds: ['daily', 'update-29', 'energy', 'formula-reference'],
      assumptions: [
        `Samedi et dimanche, ${rs.goldRush.hoursUtc.value.startHour} h–${rs.goldRush.hoursUtc.value.endHour} h UTC : ${rs.goldRush.goldPer10Energy.value} gold par tranche de 10 énergie dépensée en frappes, plafond ${rs.goldRush.dailyCap.value} gold par jour.`,
        'Tranches cumulées sur la journée, pas arrondies à chaque frappe. Le travail n’est pas éligible.',
        `Armes : ${wp10} par tranche de 10 énergie au niveau ${i.playerLevel}.`,
      ],
      warnings: warnings.filter(Boolean),
    },
  );
}

/* ---------- D. Banque mondiale ---------- */

export function bankPrice100(rs: Ruleset, p100: number): number {
  const b = rs.worldBank;
  return Math.min(b.maxPrice100.value, Math.max(b.minPrice100.value, b.ratioOfGlobalAverage.value * p100));
}

export function bankPayout(rs: Ruleset, quantity: number, p100: number): number {
  return floorCents((quantity * bankPrice100(rs, p100)) / 100);
}

export type BankInput = {
  material: string;
  quantity: number;
  avgPrice: number | null;
  avgUnit: PriceUnit;
  playerLevel: number | null;
  envelope: number | null;
  marketPrice: number | null;
  marketUnit: PriceUnit;
  marketFees: number;
};

export type BankResult = {
  avg100: number;
  bank100: number;
  clamped: 'min' | 'max' | null;
  expected: number;
  conditions: { label: string; ok: boolean | null }[];
  sellable: number;
  expectedWithEnvelope: number | null;
  market: { gross: number; fees: number; net: number } | null;
  difference: number | null;
};

export function worldBank(rs: Ruleset, i: BankInput) {
  const c = new Check();
  c.int('quantity', 'Quantité', i.quantity, 0);
  c.num('avgPrice', 'Cours moyen global 7 jours', i.avgPrice, 0);
  c.optInt('playerLevel', 'Niveau joueur', i.playerLevel, 1, UI_LIMITS.levelMax);
  c.optNum('envelope', 'Enveloppe restante', i.envelope, 0, rs.worldBank.dailyEnvelope.value);
  c.optNum('marketPrice', 'Prix de vente au marché', i.marketPrice, 0);
  c.num('marketFees', 'Taxes et frais de marché', i.marketFees, 0, 100);
  if (c.failed) return fail<BankResult>(c.errors);

  const b = rs.worldBank;
  const avg100 = i.avgUnit === 'hundred' ? (i.avgPrice as number) : (i.avgPrice as number) * 100;
  const raw = b.ratioOfGlobalAverage.value * avg100;
  const bank100 = bankPrice100(rs, avg100);
  const clamped: BankResult['clamped'] = raw < b.minPrice100.value ? 'min' : raw > b.maxPrice100.value ? 'max' : null;
  const expected = bankPayout(rs, i.quantity, avg100);

  const conditions = [
    { label: `Niveau ≥ ${b.minLevel.value}`, ok: i.playerLevel === null ? null : i.playerLevel >= b.minLevel.value },
    { label: `Au moins ${b.minQuantity.value} unités`, ok: i.quantity >= b.minQuantity.value },
    { label: 'Enveloppe collective du jour disponible', ok: i.envelope === null ? null : i.envelope > 0 },
  ];

  let sellable = i.quantity;
  let expectedWithEnvelope: number | null = null;
  if (i.envelope !== null) {
    const maxQty = Math.floor((i.envelope * 100) / bank100 + 1e-9);
    sellable = Math.min(i.quantity, maxQty);
    expectedWithEnvelope = bankPayout(rs, sellable, avg100);
  }

  const mUnit = pricePerUnit(i.marketPrice, i.marketUnit);
  const market =
    mUnit === null
      ? null
      : { gross: i.quantity * mUnit, fees: (i.quantity * mUnit * i.marketFees) / 100, net: i.quantity * mUnit * (1 - i.marketFees / 100) };

  const warnings: string[] = [];
  if (i.envelope === null) warnings.push('Enveloppe restante inconnue : résultat conditionnel à sa disponibilité (aucune donnée en temps réel).');
  if (conditions.some((x) => x.ok === false)) warnings.push('Une condition de vente n’est pas remplie : la vente à la Banque mondiale n’est pas possible en l’état.');

  return ok(
    rs,
    {
      avg100,
      bank100,
      clamped,
      expected,
      conditions,
      sellable,
      expectedWithEnvelope,
      market,
      difference: market === null ? null : market.net - (expectedWithEnvelope ?? expected),
    },
    {
      sourceIds: ['update-29', 'minor-updates'],
      assumptions: [
        `Prix bancaire = clamp(${b.ratioOfGlobalAverage.value.toString().replace('.', ',')} × cours moyen global 7 jours, ${b.minPrice100.value.toFixed(2).replace('.', ',')} ; ${b.maxPrice100.value.toFixed(2).replace('.', ',')}) gold / 100 unités.`,
        'Recette arrondie au centième de gold inférieur.',
        'Acheteur de dernier recours : pas un bénéfice garanti. Cours et enveloppe saisis par toi.',
      ],
      warnings,
    },
  );
}
