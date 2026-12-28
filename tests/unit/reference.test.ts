import { describe, expect, it } from 'vitest';
import { activeRuleset as rs } from '@/lib/rules/registry';
import { energyMax, energyCapLevel, levelFromXp, levelRewardsGold, xpPlan, xpThreshold } from '@/lib/formulas/progression';
import { NO_REDUCTIONS, multiPlan, planWindow, simulateSteps, training, trainingCost, type TrainingInput } from '@/lib/formulas/training';
import { convoy, convoyBonus, convoyFee, convoyMaterials, convoyRoi, convoySlots, convoyLevelTable, type ConvoyInput, type RoiInput } from '@/lib/formulas/convoys';
import { bankPayout, bankPrice100, budget, goal, goldRush, worldBank, type BudgetInput } from '@/lib/formulas/gold';
import { damagePerWeapon, weaponsPer10 } from '@/lib/formulas/combat';
import { companyUpgrade, skillMultiplier, travelMinutes, warehouseCapacity, warehouseRent } from '@/lib/formulas/economy';
import { capacityFor, storage } from '@/lib/formulas/storage';

const T = (over: Partial<TrainingInput> = {}): TrainingInput => ({
  skill: 'strength',
  from: 58,
  to: 100,
  education: 50,
  reductions: { ...NO_REDUCTIONS },
  gold: null,
  planning: { enabled: false, startHour: 8, windowStart: 8, windowEnd: 23 },
  ...over,
});

function value<T>(c: { ok: true; value: { result: T } } | { ok: false; errors: unknown[] }): T {
  if (!c.ok) throw new Error(JSON.stringify(c.errors));
  return c.value.result;
}

describe('Tests de référence — Partie A §15', () => {
  it('Énergie max niveaux 1 / 19 / 41 / 100', () => {
    expect([1, 19, 41, 100].map((l) => energyMax(rs, l))).toEqual([100, 190, 300, 300]);
    expect(energyCapLevel(rs)).toBe(41);
  });

  it('XP cumulée niveaux 1 / 2 / 5', () => {
    expect([1, 2, 5].map((l) => xpThreshold(rs, l))).toEqual([0, 5, 224]);
  });

  it('Récompenses de niveaux 10 → 12 = 69 gold', () => {
    expect(levelRewardsGold(rs, 10, 12)).toBe(69);
  });

  it('Force 50 → 100 : 3 775 gold, 50 étapes', () => {
    const r = value(training(rs, T({ from: 50, to: 100 })));
    expect(r.cost).toBe(3775);
    expect(r.points).toBe(50);
    expect(r.steps).toHaveLength(50);
  });

  it('Force 58 → 100, Édu 50 : 3 339 gold ; somme des temps de base arrondis 476 528 s', () => {
    const r = value(training(rs, T()));
    expect(r.cost).toBe(3339);
    expect(r.points).toBe(42);
    expect(r.baseSecondsTotal).toBe(476528);
    expect(r.seconds).toBe(476528);
    // ≈ 5 j 12 h 22 min (tolérance : arrondi à la minute)
    expect(Math.abs(r.seconds - (5 * 86400 + 12 * 3600 + 22 * 60))).toBeLessThan(60);
  });

  it('Force 58 → 100 avec Premium : ≈ 4 j 23 h 08 min', () => {
    const r = value(training(rs, T({ reductions: { ...NO_REDUCTIONS, premium: true } })));
    expect(Math.abs(r.seconds - (4 * 86400 + 23 * 3600 + 8 * 60))).toBeLessThan(60);
    expect(r.savedSeconds).toBeGreaterThan(0);
  });

  it('Entraînement 72 → 168 : 11 568 gold', () => {
    expect(trainingCost(rs, 72, 168)).toBe(11568);
  });

  it('Éducation entraînée : chaque étape utilise l’Éducation avant cette étape', () => {
    const steps = simulateSteps(rs, 'education', 50, 53, 999, () => 1);
    expect(steps.map((s) => s.education)).toEqual([50, 51, 52]);
    const r = value(training(rs, T({ skill: 'education', from: 50, to: 53, education: 0 })));
    expect(r.steps.map((s) => s.education)).toEqual([50, 51, 52]);
  });

  it('Convoi niveau 5 / 10 : 75 / 300 gold ; matériaux ×25 / ×100', () => {
    expect(convoyFee(rs, 5)).toBe(75);
    expect(convoyFee(rs, 10)).toBe(300);
    expect(convoyMaterials(rs, 'hospital', 5).grain).toBe(4 * 25);
    expect(convoyMaterials(rs, 'hospital', 10).grain).toBe(4 * 100);
  });

  it('Hôpital niveau 5 : 350 coton ; bonus +10 %', () => {
    expect(convoyMaterials(rs, 'hospital', 5).cotton).toBe(350);
    expect(convoyBonus(rs, 'hospital', 5)).toBeCloseTo(0.1, 10);
  });

  it('Niveau joueur 24 : 0 emplacement ; avec Premium : 1', () => {
    expect(convoySlots(rs, 24, false)).toBe(0);
    expect(convoySlots(rs, 24, true)).toBe(1);
    expect(convoySlots(rs, 25, false)).toBe(1);
    expect(convoySlots(rs, 100, true)).toBe(4);
  });

  it('7 jours complets, série complète : 500 / 1 000 gold ; 500 / 1 000 boissons', () => {
    const base: BudgetInput = {
      days: 7, premiumMode: 'none', premiumDays: 0, missionsPerDay: 3, resupply: true, streakStart: 1, missedDays: [],
      goldRushDays: 0, goldRushEnergy: 0, drinksBought: 0, consumables: 0, otherExpenses: 0, tradeNet: 0,
      levelFrom: null, levelTo: null, otherOneOff: 0, weeklyWar: false, weeklyOthers: 0, weeklyLevel: null,
    };
    const a = value(budget(rs, base));
    expect(a.recurring).toBe(500);
    expect(a.drinksEarned).toBe(500);
    const b = value(budget(rs, { ...base, premiumMode: 'all' }));
    expect(b.recurring).toBe(1000);
    expect(b.drinksEarned).toBe(1000);
    expect(a.premiumCompare.recurringWith).toBe(1000);
  });

  it('2 000 énergie en Gold Rush, deux jours à 1 000 : 200 gold bruts', () => {
    const r = value(
      budget(rs, {
        days: 7, premiumMode: 'none', premiumDays: 0, missionsPerDay: 0, resupply: false, streakStart: 1, missedDays: [1, 2, 3, 4, 5, 6, 7],
        goldRushDays: 2, goldRushEnergy: 1000, drinksBought: 0, consumables: 0, otherExpenses: 0, tradeNet: 0,
        levelFrom: null, levelTo: null, otherOneOff: 0, weeklyWar: false, weeklyOthers: 0, weeklyLevel: null,
      }),
    );
    expect(r.events).toBe(200);
  });

  it('Banque mondiale : cours 1 → plancher 2,50 ; cours 10 → plafond 5 ; cours 5, 1 000 u → 3,50 et 35 gold', () => {
    expect(bankPrice100(rs, 1)).toBe(2.5);
    expect(bankPrice100(rs, 10)).toBe(5);
    expect(bankPrice100(rs, 5)).toBeCloseTo(3.5, 10);
    expect(bankPayout(rs, 1000, 5)).toBe(35);
  });

  it('Bonus de compétence nul : multiplicateur 1', () => {
    expect(skillMultiplier(rs, 0)).toBe(1);
  });

  it('Armes par 10 énergie, niveau 1 / 30 / 120 : 1 / 5 / 16', () => {
    expect([1, 30, 120].map((l) => weaponsPer10(rs, l))).toEqual([1, 5, 16]);
  });

  it('Dégâts par arme à Force 0 / 300, tier 1 : 5 / 305', () => {
    expect(damagePerWeapon(rs, 0)).toBe(5);
    expect(damagePerWeapon(rs, 300)).toBe(305);
  });

  it('Amélioration entreprise niveau 5 : 75 gold et 144 matériaux', () => {
    expect(companyUpgrade(rs, 5)).toEqual({ gold: 75, materials: 144 });
  });

  it('Entrepôt niveau 10 : 1 500 gold ; capacité 750 000 par raw', () => {
    expect(warehouseRent(rs, 10)).toBe(1500);
    expect(warehouseCapacity(rs, 10, 'raw')).toBe(750000);
  });

  it('Vol à distance 0, tous tiers : 10 minutes', () => {
    expect([1, 2, 3, 4, 5].map((t) => travelMinutes(rs, 0, t))).toEqual([10, 10, 10, 10, 10]);
  });
});

describe('Cas limites et propriétés', () => {
  it('Départ = cible : coût et durée nuls', () => {
    const r = value(training(rs, T({ from: 80, to: 80 })));
    expect(r.cost).toBe(0);
    expect(r.seconds).toBe(0);
    expect(r.steps).toHaveLength(0);
  });

  it('Cible inférieure : erreur explicite', () => {
    const r = training(rs, T({ from: 80, to: 70 }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors[0]?.message).toMatch(/inférieure/);
  });

  it('Décimales et valeurs invalides : erreurs lisibles, pas de NaN', () => {
    const r = training(rs, T({ from: 58.5 }));
    expect(r.ok).toBe(false);
    const r2 = training(rs, T({ to: Number.NaN }));
    expect(r2.ok).toBe(false);
    const r3 = training(rs, T({ reductions: { ...NO_REDUCTIONS, regional: 0.4 } }));
    expect(r3.ok).toBe(false);
  });

  it('Monotonie : coût et durée croissent avec la cible ; durée décroît avec l’Éducation', () => {
    let prevCost = -1;
    let prevSec = -1;
    for (let to = 60; to <= 120; to += 10) {
      const r = value(training(rs, T({ to })));
      expect(r.cost).toBeGreaterThan(prevCost);
      expect(r.seconds).toBeGreaterThan(prevSec);
      prevCost = r.cost;
      prevSec = r.seconds;
    }
    const lo = value(training(rs, T({ education: 25 }))).seconds;
    const hi = value(training(rs, T({ education: 75 }))).seconds;
    expect(hi).toBeLessThan(lo);
  });

  it('Réductions cumulées : plancher de facteur à 0,1', () => {
    const r = value(training(rs, T({ reductions: { regional: 0.25, liberalism: true, academyLevel: 10, premium: true } })));
    expect(r.factor).toBeCloseTo(0.4, 10);
    expect(r.reduction).toBeCloseTo(0.6, 10);
  });

  it('Planning : une étape hors fenêtre attend la fenêtre suivante', () => {
    // 2 étapes de 1 h, départ 22 h, fenêtre 8 h–23 h : 22→23, puis attente jusqu'à 8 h, 8→9.
    const p = planWindow([3600, 3600], { startHour: 22, windowStart: 8, windowEnd: 23 });
    expect(p.idleSeconds).toBe(9 * 3600);
    expect(p.seconds).toBe(11 * 3600);
  });

  it('Plan multi-compétences : coût indépendant de l’ordre, durée dépendante', () => {
    const r = value(
      multiPlan(rs, {
        current: { strength: 50, education: 20, economy: 20 },
        target: { strength: 100, education: 60, economy: 40 },
        order: ['education', 'strength', 'economy'],
        reductions: NO_REDUCTIONS,
        playerLevel: null,
      }),
    );
    const costs = new Set(r.orders.map((o) => o.cost));
    expect(costs.size).toBe(1);
    const eduFirst = r.orders.find((o) => o.order[0] === 'education')!;
    const strFirst = r.orders.find((o) => o.order.join() === 'strength,education,economy')!;
    expect(eduFirst.seconds).toBeLessThan(strFirst.seconds);
  });

  it('XP : ne pas compter deux fois l’XP du niveau en cours', () => {
    const viaLevel = value(xpPlan(rs, { mode: 'level', totalXp: null, level: 5, xpInLevel: 10, targetLevel: 10, workShare: 100, goldenShare: 0, combatUnit: 'weapons', combatTier: 1, missionsPerDay: 0, resupplyPerDay: 0, dailyEnergy: null }));
    const viaTotal = value(xpPlan(rs, { mode: 'total', totalXp: 234, level: null, xpInLevel: null, targetLevel: 10, workShare: 100, goldenShare: 0, combatUnit: 'weapons', combatTier: 1, missionsPerDay: 0, resupplyPerDay: 0, dailyEnergy: null }));
    expect(viaLevel.remainingXp).toBe(viaTotal.remainingXp);
    expect(viaLevel.remainingXp).toBe(xpThreshold(rs, 10) - 234);
    expect(levelFromXp(rs, 224)).toBe(5);
    expect(levelFromXp(rs, 223)).toBe(4);
  });

  it('XP : XP dans le niveau trop élevée → erreur', () => {
    const r = xpPlan(rs, { mode: 'level', totalXp: null, level: 1, xpInLevel: 5, targetLevel: 3, workShare: 100, goldenShare: 0, combatUnit: 'weapons', combatTier: 1, missionsPerDay: 0, resupplyPerDay: 0, dailyEnergy: null });
    expect(r.ok).toBe(false);
  });

  it('XP : Heure dorée double travail et combat, pas les gains fixes', () => {
    const r = value(xpPlan(rs, { mode: 'total', totalXp: 0, level: null, xpInLevel: null, targetLevel: 5, workShare: 0, goldenShare: 100, combatUnit: 'weapons', combatTier: 1, missionsPerDay: 3, resupplyPerDay: 1, dailyEnergy: 100 }));
    expect(r.xpPer10).toBe(40);
    expect(r.fixedDailyXp).toBe(40);
    expect(r.daily?.xpPerDay).toBe(440);
  });

  it('Stockage : niveau 1, compétences 0 → capacités de base ; boissons absentes', () => {
    const r = value(storage(rs, { level: 1, strength: 0, economy: 0, check: { family: 'raw', tier: 1, quantity: 3000 } }));
    expect(r.rows.find((x) => x.family === 'raw')?.tiers[0]?.capacity).toBe(2250);
    expect(r.check?.surplus).toBe(750);
    expect(capacityFor(rs, 450, 11, 10, 10)).toBe(Math.floor(450 * (1 + 1.5 + 0.3 + 0.2)));
  });

  it('Convoi : prix manquant → coût inconnu, jamais 0', () => {
    const base: ConvoyInput = {
      items: [{ type: 'hospital', level: 5 }], playerLevel: 30, premium: false, occupied: 0,
      stock: {}, prices: {}, priceUnit: 'unit', priceKind: 'marché global', extraFees: null, openDate: '2026-12-07', completionDate: null,
    };
    const r = value(convoy(rs, base));
    expect(r.fees).toBe(75);
    expect(r.materialsValue).toBeNull();
    expect(r.fullCost).toBeNull();
    expect(r.dates.buildDeadline).toBe('2026-12-14');
    expect(r.slots.free).toBe(0);
    const all = Object.fromEntries(['grain', 'cotton', 'wood', 'iron', 'coal', 'copper', 'oil'].map((m) => [m, 1]));
    const r2 = value(convoy(rs, { ...base, prices: all }));
    expect(r2.materialsValue).toBe(30 * 25);
    expect(r2.fullCost).toBe(75 + 750);
  });

  it('Convoi : deux structures du même type refusées ; emplacements insuffisants signalés', () => {
    const base: ConvoyInput = {
      items: [{ type: 'hospital', level: 1 }, { type: 'hospital', level: 2 }], playerLevel: 30, premium: false, occupied: 0,
      stock: {}, prices: {}, priceUnit: 'unit', priceKind: '', extraFees: null, openDate: null, completionDate: null,
    };
    expect(convoy(rs, base).ok).toBe(false);
    const r = value(convoy(rs, { ...base, items: [{ type: 'hospital', level: 1 }, { type: 'academy', level: 1 }] }));
    expect(r.slots.feasible).toBe(false);
  });

  it('Convoi : tableau des niveaux 1–10', () => {
    const rows = convoyLevelTable(rs, 'command', {}, 'unit');
    expect(rows).toHaveLength(10);
    expect(rows[9]?.bonus).toBeCloseTo(0.08, 10);
    expect(rows[9]?.value).toBeNull();
  });

  it('Amortissement hôpital niveau 10 : 2 016 énergie sur 7 jours sans pertes', () => {
    const roi: RoiInput = {
      type: 'hospital', level: 10, materialsValue: null,
      hospital: { capShare: 0, energyValue: null },
      academy: { skill: 'strength', from: 0, to: 0, education: 0, reductions: NO_REDUCTIONS },
      workshop: { units: null, industryFactor: 1, netPrice: null },
      command: { damage: null, otherBonus: 0 },
    };
    const r = value(convoyRoi(rs, roi));
    expect(r.gain[0]?.value).toBeCloseTo(2016, 6);
    expect(r.cost).toBeNull();
  });

  it('Amortissement commandement : pas de conversion en gold', () => {
    const r = value(
      convoyRoi(rs, {
        type: 'command', level: 10, materialsValue: 100,
        hospital: { capShare: 0, energyValue: null },
        academy: { skill: 'strength', from: 0, to: 0, education: 0, reductions: NO_REDUCTIONS },
        workshop: { units: null, industryFactor: 1, netPrice: null },
        command: { damage: 10000, otherBonus: 10 },
      }),
    );
    expect(r.goldGain).toBeNull();
    expect(r.gain[0]?.value).toBeCloseTo((10000 * 0.08) / 1.1, 6);
  });

  it('Série : jour manqué relance au jour 1 ; après le jour 7, reprise au jour 1', () => {
    const r = value(
      budget(rs, {
        days: 10, premiumMode: 'none', premiumDays: 0, missionsPerDay: 0, resupply: false, streakStart: 6, missedDays: [3],
        goldRushDays: 0, goldRushEnergy: 0, drinksBought: 0, consumables: 0, otherExpenses: 0, tradeNet: 0,
        levelFrom: null, levelTo: null, otherOneOff: 0, weeklyWar: false, weeklyOthers: 0, weeklyLevel: null,
      }),
    );
    expect(r.days.map((d) => d.streakDay)).toEqual([6, 7, null, 1, 2, 3, 4, 5, 6, 7]);
  });

  it('Financer un objectif : gain net ≤ 0 → délai non calculable ; réserve suffisante → 0 jour', () => {
    expect(value(goal(rs, { reserve: 100, goal: 500, keep: 0, netPerDay: 0 })).days).toBeNull();
    expect(value(goal(rs, { reserve: 1000, goal: 500, keep: 100, netPerDay: null })).days).toBe(0);
    expect(value(goal(rs, { reserve: 0, goal: 500, keep: 0, netPerDay: 70 })).days).toBe(8);
  });

  it('Gold Rush : tranche cumulée sur la journée et plafond', () => {
    const r = value(goldRush(rs, { spent: 995, remaining: 20, source: 'free', foodTier: 1, foodPrice: null, playerLevel: 30, weaponPrice: null }));
    expect(r.before).toBe(99);
    expect(r.after).toBe(100);
    expect(r.incremental).toBe(1);
    expect(r.weaponCost).toBeNull();
    expect(r.margin).toBeNull();
    const d = value(goldRush(rs, { spent: 0, remaining: 100, source: 'drinks', foodTier: 1, foodPrice: null, playerLevel: 1, weaponPrice: 0 }));
    expect(d.incremental).toBe(10);
    expect(d.energyCost).toBeCloseTo(10, 10);
    expect(d.margin).toBeCloseTo(0, 10);
  });

  it('Banque mondiale : enveloppe limite la quantité ; condition de quantité', () => {
    const r = value(worldBank(rs, { material: 'iron', quantity: 1000, avgPrice: 5, avgUnit: 'hundred', playerLevel: 12, envelope: 10, marketPrice: null, marketUnit: 'hundred', marketFees: 0 }));
    expect(r.bank100).toBeCloseTo(3.5, 10);
    expect(r.sellable).toBe(285);
    expect(r.expectedWithEnvelope).toBe(9.97);
    const small = value(worldBank(rs, { material: 'iron', quantity: 50, avgPrice: 5, avgUnit: 'hundred', playerLevel: 9, envelope: null, marketPrice: null, marketUnit: 'hundred', marketFees: 0 }));
    expect(small.conditions.filter((c) => c.ok === false)).toHaveLength(2);
  });
});
