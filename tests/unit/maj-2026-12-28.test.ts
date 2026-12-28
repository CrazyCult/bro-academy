import { describe, expect, it } from 'vitest';
import { strike, type StrikeInput } from '@/lib/formulas/combat-u29';
import { budget, weeklyMissionsGold, type BudgetInput } from '@/lib/formulas/gold';
import { strikeXpPer10, workXpPer10, xpPlan, xpThreshold, type XpInput } from '@/lib/formulas/progression';
import { activeRuleset as rs, SUPERSEDED } from '@/lib/rules/registry';
import { budgetDef } from '@/components/calculators/gold/BudgetTool';
import { xpDef } from '@/components/calculators/xp/XpTool';

type C<T> = { ok: true; value: { result: T } } | { ok: false; errors: unknown[] };
function v<T>(c: C<T>): T {
  if (!c.ok) throw new Error(JSON.stringify(c.errors));
  return c.value.result;
}

const S: StrikeInput = { level: 30, strength: 100, energy: 100, tier: 1, unit: 'weapons', stock: null, militaryIndex: 0, electricity: 0, crown: 1, nationalism: false, forwardCommandLevel: 0, capitalLost: false };
const XP: XpInput = { mode: 'level', totalXp: null, level: 10, xpInLevel: 0, targetLevel: 20, workShare: 100, combatUnit: 'weapons', combatTier: 1, goldenShare: 0, missionsPerDay: 0, resupplyPerDay: 0, dailyEnergy: null };
const B: BudgetInput = {
  days: 7, premiumMode: 'none', premiumDays: 0, missionsPerDay: 3, resupply: true, streakStart: 1, missedDays: [], goldRushDays: 0, goldRushEnergy: 0,
  drinksBought: 0, consumables: 0, otherExpenses: 0, tradeNet: 0, levelFrom: null, levelTo: null, otherOneOff: 0, weeklyWar: false, weeklyOthers: 0, weeklyLevel: null,
};

describe('Correctifs du 26 décembre 2026', () => {
  it('référentiel actif, anciens liens reconnus', () => {
    expect(rs.id).toBe('u29-2026-12-28');
    expect(SUPERSEDED['u29-2026-12-10']).toBe(rs.id);
  });

  it('XP de frappe par tier ; drones et navires à +10 %', () => {
    expect([1, 2, 3, 4, 5].map((t) => strikeXpPer10(rs, false, t))).toEqual([20, 22.5, 25, 27.5, 30]);
    expect([1, 2, 3, 4, 5].map((t) => strikeXpPer10(rs, true, t))).toEqual([22, 24.75, 27.5, 30.25, 33]);
    expect(v(strike(rs, { ...S, tier: 5 })).xp).toBe(300);
    expect(v(strike(rs, { ...S, unit: 'ships', tier: 2, energy: 40 })).xp).toBe(99);
  });

  it('à énergie égale, les drones font 10 % de dégâts de plus que les armes', () => {
    const w = v(strike(rs, { ...S, energy: 120 })).damage;
    expect(v(strike(rs, { ...S, energy: 120, unit: 'drones' })).damage / w).toBeCloseTo(1.1, 10);
  });

  it('XP de travail : 4 jusqu’au niveau 15, 2 dès le niveau 16', () => {
    expect([1, 15, 16, 100].map((n) => workXpPer10(rs, n))).toEqual([4, 4, 2, 2]);
  });

  it('plan d’XP : le trajet est coupé au niveau 16', () => {
    const t16 = xpThreshold(rs, 16);
    const r = v(xpPlan(rs, XP));
    expect(r.xpPer10).toBe(4);
    expect(r.xpPer10After).toBe(2);
    expect(r.energyNeeded).toBe(Math.ceil((t16 - xpThreshold(rs, 10)) / 4 + (xpThreshold(rs, 20) - t16) / 2) * 10);
    // Jusqu'au niveau 16 inclus, tout le travail est fait au niveau 15 ou avant.
    expect(v(xpPlan(rs, { ...XP, targetLevel: 16 })).xpPer10After).toBeNull();
    // Le combat ne dépend pas du niveau.
    expect(v(xpPlan(rs, { ...XP, workShare: 0, combatTier: 5 })).xpPer10).toBe(30);
    expect(v(xpPlan(rs, { ...XP, dailyEnergy: 1000 })).daily!.days).toBe(Math.ceil((t16 - xpThreshold(rs, 10)) / 400 + (xpThreshold(rs, 20) - t16) / 200));
  });

  it('missions hebdomadaires : guerre = 5 × niveau (min. 50), bonus de 150 ou 200', () => {
    expect(weeklyMissionsGold(rs, { war: true, others: 2, level: 5, premium: false })).toEqual({ missions: 150, bonus: 150 });
    expect(weeklyMissionsGold(rs, { war: true, others: 2, level: 40, premium: true })).toEqual({ missions: 300, bonus: 200 });
    expect(weeklyMissionsGold(rs, { war: true, others: 1, level: 40, premium: true }).bonus).toBe(0);
    const base = v(budget(rs, B)).recurring;
    const full = { ...B, weeklyWar: true, weeklyOthers: 2, weeklyLevel: 40 };
    expect(v(budget(rs, full)).recurring - base).toBe(450);
    // Semaine incomplète : rien.
    expect(v(budget(rs, { ...full, days: 6 })).recurring).toBe(v(budget(rs, { ...B, days: 6 })).recurring);
    expect(budget(rs, { ...full, weeklyLevel: null }).ok).toBe(false);
  });

  it('les liens et scénarios enregistrés avant la mise à jour restent lisibles', () => {
    const { combatUnit: _u, combatTier: _t, ...oldXp } = xpDef.defaults;
    void _u; void _t;
    expect(xpDef.schema.parse(oldXp)).toEqual(xpDef.defaults);
    const { weeklyWar: _w, weeklyOthers: _o, weeklyLevel: _l, ...oldBudget } = budgetDef.defaults;
    void _w; void _o; void _l;
    expect(budgetDef.schema.parse(oldBudget)).toEqual(budgetDef.defaults);
  });
});
