import type { Ruleset } from '@/lib/rules/u29-2026-12-06';
import { strike, type StrikeInput } from './combat-u29';
import { strikeXpPer10 } from './progression';
import { Check, fail, ok } from './result';

/*
 * Fiche 10 — Rentabilité des armes et drones.
 * Mécaniques relues le 28 décembre 2026 dans le Book (Formula Reference et War & the Front, màj 26 décembre) :
 *  - armes : w10 armes par bloc de 10 énergie ; une frappe dépense toute l'énergie, blocs arrondis au supérieur, minimum 10 ;
 *    la barre « Strike power » permet de dépenser moins, en blocs entiers ;
 *  - drones (combats terrestres) : w10 drones par bloc de 40 énergie, blocs entiers, au moins un ; le reste de l'énergie reste ;
 *    chaque drone frappe comme 4,4 armes de son tier (correctif du 26 décembre : +10 % de dégâts à énergie égale) ;
 *  - le Book ne dit pas qu'une frappe peut mélanger armes et drones : une combinaison est une suite de frappes,
 *    chacune avec une seule munition.
 * Toutes les quantités et tous les dégâts viennent de strike() (combat-u29) : aucune formule de combat n'est recopiée ici.
 */

export type Kind = 'weapons' | 'drones';
export type ArmsMode = 'energy' | 'budget' | 'target' | 'stock';
export type ArmsBase = Omit<StrikeInput, 'tier' | 'stock' | 'unit'>;

export type ArmsInput = ArmsBase & {
  /** Prix d'une arme T1..T5 (nom conservé pour les anciens liens). */
  prices: (number | null)[];
  dronePrices: (number | null)[];
  weaponStock: (number | null)[];
  droneStock: (number | null)[];
  mode: ArmsMode;
  budget: number | null;
  targetDamage: number | null;
  /** Budget et objectif : l'énergie au-delà de l'énergie disponible est achetée en boissons. */
  countDrinks: boolean;
};

export const ARMS_TARGETS = [100_000, 500_000, 1_000_000, 5_000_000, 10_000_000] as const;

type Munition = {
  key: string;
  kind: Kind;
  tier: number;
  perBlock: number;
  blockEnergy: number;
  /** Unités de 10 énergie par bloc (1 pour les armes, 4 pour les drones). */
  units10: number;
  /** Dégâts d'un bloc en « points » entiers : 10 × multiplicateur de tier × équivalence (1 ou 4,4). */
  score: number;
  /** XP par 10 énergie avec cette munition. */
  xpPer10: number;
  damagePerBlock: number;
  price: number | null;
  stock: number;
  stockBlocks: number;
};

export type PlanLine = {
  key: string; kind: Kind; tier: number; blocks: number; units: number; fromStock: number; bought: number;
  energy: number; damage: number; cost: number;
};

export type PlanSummary = {
  lines: PlanLine[];
  damage: number;
  /** Achats d'équipement (le stock déjà possédé ne coûte rien). */
  purchaseCost: number;
  drinkCost: number;
  drinks: number;
  cost: number;
  energyUsed: number;
  /** Énergie restante dans la barre (modes à énergie limitée) ; null quand l'énergie n'est pas limitée. */
  energyLeft: number | null;
  units: number;
  fromStock: number;
  xp: number;
  /** Barres d'énergie (de la taille saisie) nécessaires ; null si l'énergie saisie est 0. */
  bars: number | null;
  reachedTarget: boolean | null;
};

export type MunitionRow = {
  key: string; kind: Kind; tier: number; price: number | null; stock: number | null; available: boolean;
  units: number; fromStock: number; energySpent: number; energyLeft: number; damage: number;
  cost: number | null; damagePerEnergy: number; damagePerGold: number | null; costPer1000: number | null;
  limitedByStock: boolean;
};

export type BreakevenRow = {
  tier: number; weaponPrice: number | null; dronePrice: number | null;
  /** Prix maximal d'un drone pour rester moins cher que 4,4 armes du même tier. */
  maxDronePrice: number | null;
  /** Prix maximal d'une arme pour rester moins chère, à dégâts égaux, qu'un drone du même tier. */
  maxWeaponPrice: number | null;
  /** Coût d'une barre saisie en armes seules, puis en drones + armes pour l'énergie résiduelle (plus de dégâts). */
  weaponsBarCost: number | null;
  mixedBarCost: number | null;
  /** Ce que coûteraient, en armes seules, les dégâts de la barre drones + armes. */
  equalDamageCost: number | null;
  /** Économie à dégâts égaux : equalDamageCost − mixedBarCost. */
  savings: number | null;
  savingsPct: number | null;
  winner: Kind | 'equal' | null;
};

export type ArmsResult = {
  mode: ArmsMode;
  perBlock: number;
  /** Dégâts d'un point de score (1/10 de bloc d'armes T1). */
  damagePerScore: number;
  rows: MunitionRow[];
  best: string | null;
  plans: { weapons: PlanSummary | null; drones: PlanSummary | null; optimized: PlanSummary | null };
  breakeven: BreakevenRow[];
  approx: boolean;
};

const KEYS = ['w1', 'w2', 'w3', 'w4', 'w5', 'd1', 'd2', 'd3', 'd4', 'd5'] as const;
const EPS = 1e-9;

/* ---------- Munitions (tout vient de strike()) ---------- */

function buildMunitions(rs: Ruleset, i: ArmsInput): Munition[] {
  const out: Munition[] = [];
  for (const kind of ['weapons', 'drones'] as Kind[]) {
    for (let t = 1; t <= 5; t++) {
      // Un bloc isolé : 10 énergie pour les armes, 40 pour les drones.
      const blockEnergy = kind === 'weapons' ? rs.combat.energyBlock.value.size : rs.combat.heavyBlock.value;
      const s = strike(rs, { ...base(i), tier: t, unit: kind, stock: null, energy: blockEnergy });
      if (!s.ok) throw new Error(s.errors.map((e) => e.message).join(' '));
      const r = s.value.result;
      const price = (kind === 'weapons' ? i.prices : i.dronePrices)[t - 1] ?? null;
      const stock = (kind === 'weapons' ? i.weaponStock : i.droneStock)[t - 1] ?? 0;
      const eq = kind === 'weapons' ? 1 : rs.combat.heavyWeaponEquivalent.value;
      out.push({
        key: `${kind === 'weapons' ? 'w' : 'd'}${t}`, kind, tier: t, perBlock: r.perBlock, blockEnergy,
        units10: blockEnergy / rs.combat.energyBlock.value.size,
        score: Math.round(10 * r.tierMultiplier * eq), xpPer10: strikeXpPer10(rs, kind === 'drones', t), damagePerBlock: r.damage, price, stock,
        stockBlocks: Math.floor(stock / r.perBlock),
      });
    }
  }
  return out;
}

function base(i: ArmsInput): ArmsBase {
  return {
    level: i.level, strength: i.strength, energy: i.energy, militaryIndex: i.militaryIndex, electricity: i.electricity,
    crown: i.crown, nationalism: i.nationalism, forwardCommandLevel: i.forwardCommandLevel, capitalLost: i.capitalLost,
  };
}

/* ---------- Évaluation exacte d'un plan (blocs par munition) ---------- */

type Ctx = {
  ms: Munition[];
  E: number;
  energyLimited: boolean;
  stockOnly: boolean;
  countDrinks: boolean;
  drinkPrice: number;
  dps: number;
};

/** Blocs d'armes possibles avec R énergie : arrondi supérieur, minimum 10 (comme strike()). */
const weaponCap = (R: number) => (R <= 0 ? 0 : Math.ceil(Math.max(R, 10) / 10));

type Eval = { feasible: boolean; damage: number; purchase: number; energy: number; drinks: number; cost: number };

function quick(plan: number[], ctx: Ctx): Eval {
  let purchase = 0, droneEnergy = 0, W = 0, score = 0, feasible = true;
  for (let k = 0; k < ctx.ms.length; k++) {
    const b = plan[k] ?? 0;
    if (!b) continue;
    const m = ctx.ms[k]!;
    const units = b * m.perBlock;
    const bought = Math.max(0, units - m.stock);
    if (bought > 0) {
      if (ctx.stockOnly || m.price === null) feasible = false;
      else purchase += bought * m.price;
    }
    score += b * m.score;
    if (m.kind === 'drones') droneEnergy += b * m.blockEnergy;
    else W += b;
  }
  let energy: number, drinks = 0;
  if (ctx.energyLimited) {
    const Rw = ctx.E - droneEnergy;
    if (Rw < 0 || W > weaponCap(Rw)) feasible = false;
    energy = droneEnergy + Math.min(Math.max(Rw, 0), W * 10);
  } else {
    energy = droneEnergy + W * 10;
    drinks = Math.max(0, energy - ctx.E);
  }
  const drinkCost = ctx.countDrinks && !ctx.energyLimited ? drinks * ctx.drinkPrice : 0;
  return { feasible, damage: score * ctx.dps, purchase, energy, drinks, cost: purchase + drinkCost };
}

function summarize(plan: number[], ctx: Ctx, target: number | null): PlanSummary {
  const q = quick(plan, ctx);
  const lines: PlanLine[] = [];
  let units = 0, fromStock = 0;
  for (let k = 0; k < ctx.ms.length; k++) {
    const b = plan[k] ?? 0;
    if (!b) continue;
    const m = ctx.ms[k]!;
    const u = b * m.perBlock;
    const fs = Math.min(u, m.stock);
    units += u;
    fromStock += fs;
    lines.push({ key: m.key, kind: m.kind, tier: m.tier, blocks: b, units: u, fromStock: fs, bought: u - fs, energy: b * m.blockEnergy, damage: b * m.score * ctx.dps, cost: (u - fs) * (m.price ?? 0) });
  }
  // L'arrondi supérieur de la dernière frappe d'armes : l'énergie affichée par ligne ne dépasse pas l'énergie réelle.
  const raw = lines.reduce((s, l) => s + l.energy, 0);
  const lastW = [...lines].reverse().find((l) => l.kind === 'weapons');
  if (ctx.energyLimited && lastW && raw > q.energy) lastW.energy -= raw - q.energy;
  return {
    lines, damage: q.damage, purchaseCost: q.purchase, drinkCost: q.cost - q.purchase, drinks: q.drinks, cost: q.cost,
    energyUsed: q.energy, energyLeft: ctx.energyLimited ? Math.max(0, ctx.E - q.energy) : null, units, fromStock,
    xp: Math.floor(lines.reduce((s, l) => s + Math.floor(l.energy / 10) * ctx.ms.find((m) => m.key === l.key)!.xpPer10, 0)), bars: ctx.E > 0 ? q.energy / ctx.E : null,
    reachedTarget: target === null ? null : q.damage + EPS >= target,
  };
}

const better = (av: number, ac: number, bv: number, bc: number) => av > bv + EPS || (Math.abs(av - bv) <= EPS && ac < bc - EPS);

/* ---------- Énergie limitée : sac à dos exact sur les blocs de 10 énergie ---------- */

type Pass = { m: number; w: number; k: number; v: number; c: number; unbounded: boolean };

function knapsack(ctx: Ctx, U: number, lambda: number, allowed: (m: Munition) => boolean): number[] {
  const passes: Pass[] = [];
  ctx.ms.forEach((m, idx) => {
    if (!allowed(m)) return;
    const stockCost = ctx.stockOnly ? m.perBlock * (m.price ?? 0) : 0;
    // Stock : sac borné découpé en paquets 1, 2, 4… (découpage binaire).
    let left = m.stockBlocks;
    for (let k = 1; left > 0; k *= 2) {
      const take = Math.min(k, left);
      passes.push({ m: idx, w: take * m.units10, k: take, v: take * m.score, c: take * stockCost, unbounded: false });
      left -= take;
    }
    if (!ctx.stockOnly && m.price !== null) passes.push({ m: idx, w: m.units10, k: 1, v: m.score, c: m.perBlock * m.price, unbounded: true });
  });
  const val = new Float64Array(U + 1), cst = new Float64Array(U + 1);
  const take = passes.map(() => new Uint8Array(U + 1));
  passes.forEach((p, pi) => {
    const pv = p.v - lambda * p.c;
    if (p.w > U) return;
    if (p.unbounded) {
      for (let u = p.w; u <= U; u++) {
        const v = val[u - p.w]! + pv, c = cst[u - p.w]! + p.c;
        if (better(v, c, val[u]!, cst[u]!)) { val[u] = v; cst[u] = c; take[pi]![u] = 1; }
      }
    } else {
      for (let u = U; u >= p.w; u--) {
        const v = val[u - p.w]! + pv, c = cst[u - p.w]! + p.c;
        if (better(v, c, val[u]!, cst[u]!)) { val[u] = v; cst[u] = c; take[pi]![u] = 1; }
      }
    }
  });
  const plan = ctx.ms.map(() => 0);
  let u = U;
  for (let pi = passes.length - 1; pi >= 0; pi--) {
    const p = passes[pi]!;
    if (p.unbounded) while (u >= p.w && take[pi]![u]) { plan[p.m]! += p.k; u -= p.w; }
    else if (u >= p.w && take[pi]![u]) { plan[p.m]! += p.k; u -= p.w; }
  }
  return plan;
}

/** Valeur d'un plan pour comparer : dégâts d'abord, puis coût (ou valeur du stock consommé en mode stocks). */
function rank(plan: number[], ctx: Ctx): { v: number; c: number } {
  const q = quick(plan, ctx);
  let c = q.cost;
  if (ctx.stockOnly) c = plan.reduce((s, b, k) => s + b * ctx.ms[k]!.perBlock * (ctx.ms[k]!.price ?? 0), 0);
  return { v: q.damage, c };
}

/** Ajoute, tant que possible, le bloc qui apporte le plus de dégâts (puis le moins cher) sans dépasser énergie ni budget. */
function fill(plan: number[], ctx: Ctx, budget: number | null, allowed: (m: Munition) => boolean): number[] {
  const p = [...plan];
  for (let guard = 0; guard < 100000; guard++) {
    let bestK = -1, bestV = -Infinity, bestC = Infinity;
    for (let k = 0; k < ctx.ms.length; k++) {
      if (!allowed(ctx.ms[k]!)) continue;
      p[k]!++;
      const q = quick(p, ctx);
      if (q.feasible && (budget === null || q.cost <= budget + EPS) && better(q.damage, q.cost, bestV, bestC)) { bestK = k; bestV = q.damage; bestC = q.cost; }
      p[k]!--;
    }
    if (bestK < 0) break;
    p[bestK]!++;
  }
  return p;
}

function solveEnergy(ctx: Ctx, budget: number | null, allowed: (m: Munition) => boolean): { plan: number[]; approx: boolean } {
  const U = Math.floor(ctx.E / 10);
  const withBonus = (plan: number[], lambda: number) => {
    // Énergie non multiple de 10 (ou < 10) : la dernière frappe d'armes arrondit au bloc supérieur.
    if (ctx.E % 10 === 0 && ctx.E >= 10) return plan;
    let best = plan, bv = -Infinity, bc = Infinity;
    const r0 = rank(plan, ctx);
    for (let k = 0; k < ctx.ms.length; k++) {
      const m = ctx.ms[k]!;
      if (m.kind !== 'weapons' || !allowed(m)) continue;
      const p = [...plan];
      p[k]!++;
      const q = quick(p, ctx);
      if (!q.feasible || (budget !== null && q.cost > budget + EPS)) continue;
      const r = rank(p, ctx);
      const v = r.v - lambda * r.c * ctx.dps;
      if (better(v, r.c, bv, bc)) { best = p; bv = v; bc = r.c; }
    }
    return best !== plan && better(rank(best, ctx).v, rank(best, ctx).c, r0.v, r0.c) ? best : plan;
  };
  const run = (lambda: number) => withBonus(knapsack(ctx, U, lambda, allowed), lambda);
  const p0 = run(0);
  if (budget === null || quick(p0, ctx).cost <= budget + EPS) return { plan: p0, approx: false };

  // Budget et énergie limités : relaxation lagrangienne sur le prix d'un point de dégâts, puis réparation.
  let lo = 0, hi = 1, pHi = run(hi);
  for (let n = 0; n < 60 && quick(pHi, ctx).cost > budget + EPS; n++) { lo = hi; hi *= 4; pHi = run(hi); }
  let pLo = p0;
  for (let n = 0; n < 32; n++) {
    const mid = (lo + hi) / 2, pm = run(mid);
    if (quick(pm, ctx).cost <= budget + EPS) { hi = mid; pHi = pm; } else { lo = mid; pLo = pm; }
  }
  // Candidat réalisable (λ haut) et candidat trop cher (λ bas) ramené sous le budget, puis complétés.
  const trimmed = [...pLo];
  while (quick(trimmed, ctx).cost > budget + EPS) {
    let worst = -1, ratio = Infinity;
    trimmed.forEach((b, k) => {
      if (!b) return;
      const m = ctx.ms[k]!;
      const c = (m.price ?? 0) * m.perBlock;
      const r = c > 0 ? m.score / c : Infinity;
      if (r < ratio) { ratio = r; worst = k; }
    });
    if (worst < 0) break;
    trimmed[worst]!--;
  }
  const cands = [fill(pHi, ctx, budget, allowed), fill(trimmed, ctx, budget, allowed)];
  let best = cands[0]!;
  for (const c of cands) { const a = rank(c, ctx), b = rank(best, ctx); if (better(a.v, a.c, b.v, b.c)) best = c; }
  return { plan: best, approx: true };
}

/* ---------- Énergie non limitée : budget maximal ou objectif de dégâts ---------- */

/** Coût marginal du prochain bloc et longueur du segment où il reste constant. */
function marginal(plan: number[], k: number, ctx: Ctx): { cost: number; seg: number } | null {
  const m = ctx.ms[k]!;
  const before = quick(plan, ctx);
  const p = [...plan];
  p[k]!++;
  const after = quick(p, ctx);
  if (!after.feasible) return null;
  // Segments : stock gratuit restant, énergie gratuite restante (boissons comptées).
  let seg = Infinity;
  const usedUnits = (plan[k] ?? 0) * m.perBlock;
  if (usedUnits < m.stock) seg = Math.min(seg, Math.max(1, Math.floor((m.stock - usedUnits) / m.perBlock)));
  if (ctx.countDrinks && before.energy < ctx.E) seg = Math.min(seg, Math.max(1, Math.floor((ctx.E - before.energy) / m.blockEnergy)));
  return { cost: after.cost - before.cost, seg };
}

function solveBudget(ctx: Ctx, budget: number, allowed: (m: Munition) => boolean): number[] {
  const plan = ctx.ms.map(() => 0);
  for (let guard = 0; guard < 10000; guard++) {
    const spent = quick(plan, ctx).cost;
    let bestK = -1, bestEff = -1, bestScore = -1, bestM: { cost: number; seg: number } | null = null;
    for (let k = 0; k < ctx.ms.length; k++) {
      if (!allowed(ctx.ms[k]!)) continue;
      const mg = marginal(plan, k, ctx);
      if (!mg || spent + mg.cost > budget + EPS) continue;
      const eff = mg.cost <= EPS ? Infinity : ctx.ms[k]!.score / mg.cost;
      if (eff > bestEff + EPS || (Math.abs(eff - bestEff) <= EPS && ctx.ms[k]!.score > bestScore)) { bestK = k; bestEff = eff; bestScore = ctx.ms[k]!.score; bestM = mg; }
    }
    if (bestK < 0 || !bestM) break;
    let n = bestM.seg;
    if (bestM.cost > EPS) n = Math.min(n, Math.max(1, Math.floor((budget - spent) / bestM.cost)));
    if (!Number.isFinite(n)) n = 1e6; // prix nul : garde-fou (refusé à la validation)
    plan[bestK]! += n;
    while (plan[bestK]! > 0 && quick(plan, ctx).cost > budget + EPS) plan[bestK]!--;
  }
  return plan;
}

function solveTarget(ctx: Ctx, target: number, allowed: (m: Munition) => boolean): number[] | null {
  const plan = ctx.ms.map(() => 0);
  const need = () => Math.max(0, Math.ceil(target / ctx.dps - EPS) - plan.reduce((s, b, k) => s + b * ctx.ms[k]!.score, 0));
  for (let guard = 0; guard < 10000 && need() > 0; guard++) {
    let bestK = -1, bestEff = -1, bestM: { cost: number; seg: number } | null = null;
    for (let k = 0; k < ctx.ms.length; k++) {
      if (!allowed(ctx.ms[k]!)) continue;
      const mg = marginal(plan, k, ctx);
      if (!mg) continue;
      const eff = mg.cost <= EPS ? Infinity : ctx.ms[k]!.score / mg.cost;
      if (eff > bestEff + EPS) { bestK = k; bestEff = eff; bestM = mg; }
    }
    if (bestK < 0 || !bestM) return null;
    const R = need();
    const n = Math.min(bestM.seg, Math.floor(R / ctx.ms[bestK]!.score));
    if (n >= 1) { plan[bestK]! += n; continue; }
    // Fin : l'écart restant est plus petit qu'un bloc du meilleur rapport ; on prend la façon la moins chère de le combler.
    let fin: number[] | null = null, finCost = Infinity, finDmg = -Infinity;
    for (let k = 0; k < ctx.ms.length; k++) {
      if (!allowed(ctx.ms[k]!)) continue;
      const p = [...plan];
      p[k]! += Math.ceil(R / ctx.ms[k]!.score);
      const q = quick(p, ctx);
      if (q.feasible && (q.cost < finCost - EPS || (Math.abs(q.cost - finCost) <= EPS && q.damage > finDmg))) { fin = p; finCost = q.cost; finDmg = q.damage; }
    }
    if (!fin) return null;
    return fin;
  }
  return need() > 0 ? null : plan;
}

/* ---------- Ligne du tableau : une seule munition, toute l'énergie ---------- */

function soloRow(rs: Ruleset, i: ArmsInput, m: Munition, stockOnly: boolean): MunitionRow {
  const available = m.price !== null && !stockOnly ? true : m.stockBlocks > 0;
  const limit = m.price === null || stockOnly ? m.stock : null;
  const s = strike(rs, { ...base(i), tier: m.tier, unit: m.kind, stock: limit });
  const r = s.ok ? s.value.result : null;
  const units = r?.units ?? 0;
  const fromStock = Math.min(units, m.stock);
  const cost = m.price === null ? (units > 0 && fromStock === units ? 0 : null) : stockOnly ? units * m.price : (units - fromStock) * m.price;
  const damage = r?.damage ?? 0;
  const stockIn = (m.kind === 'weapons' ? i.weaponStock : i.droneStock)[m.tier - 1] ?? null;
  return {
    key: m.key, kind: m.kind, tier: m.tier, price: m.price, stock: stockIn, available: available && units > 0,
    units, fromStock, energySpent: r?.energySpent ?? 0, energyLeft: r?.energyLeft ?? i.energy, damage,
    cost: available ? cost : null,
    damagePerEnergy: r && r.energySpent ? damage / r.energySpent : 0,
    damagePerGold: cost && cost > 0 ? damage / cost : null,
    costPer1000: cost !== null && damage > 0 ? (cost / damage) * 1000 : null,
    limitedByStock: Boolean(r?.limitedByStock),
  };
}

/* ---------- Seuils de rentabilité drones / armes ---------- */

function breakeven(ms: Munition[], E: number): BreakevenRow[] {
  const rows: BreakevenRow[] = [];
  for (let t = 1; t <= 5; t++) {
    const w = ms.find((m) => m.kind === 'weapons' && m.tier === t)!;
    const d = ms.find((m) => m.kind === 'drones' && m.tier === t)!;
    const eq = d.score / w.score; // 4,4
    const pw = w.price, pd = d.price;
    const wb = weaponCap(E);
    const weaponsBarCost = pw === null || !wb ? null : wb * w.perBlock * pw;
    let mixedBarCost: number | null = null;
    let equalDamageCost: number | null = null;
    if (pd !== null && E >= d.blockEnergy) {
      const nd = Math.floor(E / d.blockEnergy);
      const rest = weaponCap(E - nd * d.blockEnergy);
      mixedBarCost = rest > 0 && pw === null ? null : nd * d.perBlock * pd + rest * w.perBlock * (pw ?? 0);
      if (pw !== null) equalDamageCost = (nd * eq + rest) * w.perBlock * pw;
    }
    const savings = equalDamageCost !== null && mixedBarCost !== null ? equalDamageCost - mixedBarCost : null;
    rows.push({
      tier: t, weaponPrice: pw, dronePrice: pd,
      maxDronePrice: pw === null ? null : pw * eq,
      maxWeaponPrice: pd === null ? null : pd / eq,
      weaponsBarCost, mixedBarCost, equalDamageCost, savings,
      savingsPct: savings !== null && equalDamageCost ? savings / equalDamageCost : null,
      winner: pw === null || pd === null ? null : Math.abs(pd - pw * eq) <= EPS ? 'equal' : pd < pw * eq ? 'drones' : 'weapons',
    });
  }
  return rows;
}

/* ---------- Point d'entrée ---------- */

export function armsRoi(rs: Ruleset, i: ArmsInput) {
  const c = new Check();
  const lists: [keyof ArmsInput, string, boolean][] = [['prices', 'Prix arme', false], ['dronePrices', 'Prix drone', false], ['weaponStock', 'Stock armes', true], ['droneStock', 'Stock drones', true]];
  for (const [key, label, integer] of lists) {
    const arr = i[key] as (number | null)[];
    if (!Array.isArray(arr) || arr.length !== 5) { c.add(`${label} : cinq valeurs attendues (T1 à T5).`, key); continue; }
    arr.forEach((v, k) => {
      if (integer) c.optInt(`${key}.${k}`, `${label} T${k + 1}`, v, 0);
      else if (c.optNum(`${key}.${k}`, `${label} T${k + 1}`, v, 0) && v === 0) c.add(`${label} T${k + 1} : un prix doit être supérieur à 0.`, `${key}.${k}`);
    });
  }
  c.optNum('budget', 'Budget', i.budget, 0);
  c.optNum('targetDamage', 'Objectif de dégâts', i.targetDamage, 1, 1e12);
  if (i.mode === 'budget' && (i.budget === null || i.budget === undefined)) c.add('Mode budget : saisis ton budget en gold.', 'budget');
  if (i.mode === 'target' && (i.targetDamage === null || i.targetDamage === undefined)) c.add('Mode objectif : saisis les dégâts à atteindre.', 'targetDamage');
  if ((i.mode === 'energy' || i.mode === 'stock') && i.energy <= 0) c.add('Saisis ton énergie disponible.', 'energy');
  const probe = strike(rs, { ...base(i), tier: 1, unit: 'weapons', stock: null });
  if (!probe.ok) return fail<ArmsResult>([...c.errors, ...probe.errors]);
  if (c.failed) return fail<ArmsResult>(c.errors);

  const ms = buildMunitions(rs, i);
  const stockOnly = i.mode === 'stock';
  const usable = (m: Munition) => (stockOnly ? m.stockBlocks > 0 : m.price !== null || m.stockBlocks > 0);
  // Aucun prix ni stock (exemple par défaut) : pas d'erreur, le tableau invite à saisir les prix.
  const nothing = !ms.some(usable);
  const dps = ms[0]!.damagePerBlock / ms[0]!.score; // dégâts d'un point de score, bonus compris
  const ctx: Ctx = {
    ms, E: i.energy, energyLimited: i.mode === 'energy' || i.mode === 'stock', stockOnly,
    countDrinks: i.countDrinks, drinkPrice: rs.energy.drinkPrice.value, dps,
  };
  const target = i.mode === 'target' ? (i.targetDamage as number) : null;
  let approx = false;
  const solve = (filter: (m: Munition) => boolean): PlanSummary | null => {
    const allowed = (m: Munition) => filter(m) && usable(m);
    if (!ms.some(allowed)) return null;
    let plan: number[] | null;
    if (i.mode === 'budget') plan = solveBudget(ctx, i.budget as number, allowed);
    else if (i.mode === 'target') plan = solveTarget(ctx, target as number, allowed);
    else {
      const s = solveEnergy(ctx, i.mode === 'energy' ? i.budget : null, allowed);
      approx ||= s.approx;
      plan = s.plan;
    }
    if (!plan || plan.every((b) => !b)) return null;
    return summarize(plan, ctx, target);
  };
  const plans = {
    weapons: solve((m) => m.kind === 'weapons'),
    drones: solve((m) => m.kind === 'drones'),
    optimized: solve(() => true),
  };

  const rows = ms.map((m) => soloRow(rs, i, m, stockOnly));
  const ranked = rows.filter((r) => r.available && r.damage > 0);
  let best: string | null = null;
  if (stockOnly) best = ranked.reduce<MunitionRow | null>((a, r) => (!a || r.damage > a.damage + EPS ? r : a), null)?.key ?? null;
  else {
    const priced = ranked.filter((r) => r.costPer1000 !== null);
    best = priced.reduce<MunitionRow | null>((a, r) => (!a || r.costPer1000! < a.costPer1000! - EPS || (Math.abs(r.costPer1000! - a.costPer1000!) <= EPS && r.damage > a.damage) ? r : a), null)?.key ?? null;
  }

  const warnings: string[] = [];
  if (nothing) warnings.push(stockOnly ? 'Mode stocks : saisis au moins un stock (armes ou drones) qui couvre un bloc.' : 'Saisis au moins un prix ou un stock d’arme ou de drone.');
  const missingW = i.prices.filter((p) => p === null).length, missingD = i.dronePrices.filter((p) => p === null).length;
  if (!nothing && !stockOnly && (missingW || missingD)) warnings.push(`Prix manquants (${missingW} arme(s), ${missingD} drone(s)) : ces munitions ne sont utilisées que dans la limite de ton stock.`);
  if (i.energy > 0 && i.energy < rs.combat.heavyBlock.value) warnings.push(`Moins de ${rs.combat.heavyBlock.value} énergie : aucune frappe de drones possible avec la barre saisie.`);
  if (rows.some((r) => r.available && r.limitedByStock)) warnings.push('Stock insuffisant pour certaines munitions : la frappe ne dépense que l’énergie couverte, en blocs entiers ; le reste reste dans ta barre.');
  if (i.mode === 'target' && plans.optimized && !plans.optimized.reachedTarget) warnings.push('Objectif impossible à atteindre avec les prix et stocks saisis.');
  if (i.mode === 'target' && !plans.optimized) warnings.push('Objectif impossible : aucune munition achetable ni en stock suffisant.');
  if (approx) warnings.push('Budget et énergie limités ensemble : combinaison optimisée à un bloc près (relaxation lagrangienne puis complément bloc par bloc).');

  return ok(
    rs,
    { mode: i.mode, perBlock: ms[0]!.perBlock, damagePerScore: dps, rows, best, plans, breakeven: breakeven(ms, i.energy), approx } satisfies ArmsResult,
    {
      sourceIds: ['formula-reference', 'war', 'update-29', 'energy'],
      assumptions: [
        `${ms[0]!.perBlock} arme(s) par bloc de 10 énergie et ${ms[0]!.perBlock} drone(s) par bloc de 40 énergie au niveau ${i.level}.`,
        'Armes : une frappe dépense toute l’énergie, blocs de 10 arrondis au supérieur ; la barre « Strike power » permet de dépenser moins, en blocs entiers.',
        'Drones (combats terrestres seulement) : blocs de 40 entiers, au moins un ; l’énergie restante reste dans ta barre. Chaque drone frappe comme 4,4 armes de son tier.',
        'À énergie égale, les drones font 10 % de dégâts de plus que les armes du même tier. Un drone est plus rentable s’il coûte moins de 4,4 armes du même tier.',
        'Énergie limitée sans budget : la combinaison vise d’abord les dégâts maximaux, puis le coût ; elle peut donc coûter plus cher que 100 % armes',
        'Le Book ne dit pas qu’une frappe peut mélanger armes et drones : une combinaison est une suite de frappes, chacune avec une seule munition.',
        'Le stock que tu possèdes est utilisé en premier et ne coûte rien (en mode stocks, il est valorisé au prix saisi pour choisir quoi garder).',
        i.mode === 'budget' || i.mode === 'target'
          ? i.countDrinks
            ? `Énergie non limitée : au-delà de ${i.energy} énergie disponible, chaque point est acheté en boisson (${rs.energy.drinkPrice.value.toString().replace('.', ',')} gold).`
            : 'Énergie non limitée et boissons non comptées : seul l’équipement entre dans le coût.'
          : 'Énergie limitée à la valeur saisie ; le budget, s’il est saisi, plafonne les achats.',
        'Dégâts théoriques avant tirage (±10 %, critique ×1,5 à 5 %).',
      ],
      warnings,
    },
  );
}

export const ARMS_KEYS = KEYS;
