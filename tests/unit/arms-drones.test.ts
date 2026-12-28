import { describe, expect, it } from 'vitest';
import { activeRuleset as rs } from '@/lib/rules/registry';
import { armsRoi, type ArmsInput } from '@/lib/formulas/arms-drones';
import { damagePerWeaponU29 } from '@/lib/formulas/combat-u29';

function v<T>(c: { ok: true; value: { result: T; warnings: string[] } } | { ok: false; errors: unknown[] }) {
  if (!c.ok) throw new Error(JSON.stringify(c.errors));
  return { ...c.value.result, warnings: c.value.warnings };
}

const N5 = [null, null, null, null, null];
const BASE: ArmsInput = {
  level: 41, strength: 100, energy: 300, militaryIndex: 0, electricity: 0, crown: 1, nationalism: false, forwardCommandLevel: 0, capitalLost: false,
  prices: [0.72, null, null, null, null], dronePrices: [2.4, null, null, null, null], weaponStock: [...N5], droneStock: [...N5],
  mode: 'energy', budget: null, targetDamage: null, countDrinks: false,
};
const dpw = damagePerWeaponU29(rs, 100);
const line = (p: { lines: { key: string; units: number; blocks: number; energy: number }[] } | null, key: string) => p?.lines.find((l) => l.key === key);

describe('Fiche 10 — armes et drones : scénario niveau 41, 300 énergie, T1 0,72 / drone 2,40', () => {
  const r = v(armsRoi(rs, BASE));

  it('6 armes par bloc de 10 et 6 drones par bloc de 40 au niveau 41', () => {
    expect(r.perBlock).toBe(6);
  });

  it('100 % armes : 30 blocs, 180 armes, 129,60 gold, toute l’énergie', () => {
    const w = r.rows.find((x) => x.key === 'w1')!;
    expect(w.units).toBe(180);
    expect(w.energySpent).toBe(300);
    expect(w.energyLeft).toBe(0);
    expect(w.cost).toBeCloseTo(129.6, 6);
    expect(w.damage).toBeCloseTo(180 * dpw, 6);
  });

  it('100 % drones : 7 blocs de 40, 42 drones (= 184,8 armes), 20 énergie restante, 100,80 gold', () => {
    const d = r.rows.find((x) => x.key === 'd1')!;
    expect(d.units).toBe(42);
    expect(d.energySpent).toBe(280);
    expect(d.energyLeft).toBe(20);
    expect(d.cost).toBeCloseTo(100.8, 6);
    expect(d.damage).toBeCloseTo(184.8 * dpw, 6);
  });

  it('drone plus rentable par dégât : 2,40 < 4,4 × 0,72 = 3,168', () => {
    expect(r.best).toBe('d1');
    const be = r.breakeven[0]!;
    expect(be.maxDronePrice).toBeCloseTo(3.168, 9);
    expect(be.maxWeaponPrice).toBeCloseTo(2.4 / 4.4, 9);
    expect(be.winner).toBe('drones');
  });

  it('combinaison optimale : 42 drones + 12 armes pour l’énergie résiduelle, plus de dégâts que 100 % armes, 109,44 gold', () => {
    const o = r.plans.optimized!;
    expect(line(o, 'd1')?.units).toBe(42);
    expect(line(o, 'w1')?.units).toBe(12);
    expect(o.damage).toBeCloseTo((184.8 + 12) * dpw, 6);
    expect(o.cost).toBeCloseTo(109.44, 6);
    expect(o.energyLeft).toBe(0);
    expect(o.damage).toBeGreaterThan(r.plans.weapons!.damage);
    // XP : 280 énergie aux drones T1 (22 par 10) + 20 aux armes T1 (20 par 10)
    expect(o.xp).toBe(28 * 22 + 2 * 20);
    expect(o.damage).toBeGreaterThan(r.plans.drones!.damage);
  });

  it('économie à dégâts égaux : 196,8 armes à 0,72 = 141,696 gold contre 109,44', () => {
    const be = r.breakeven[0]!;
    expect(be.weaponsBarCost).toBeCloseTo(129.6, 6);
    expect(be.mixedBarCost).toBeCloseTo(109.44, 6);
    expect(be.savings).toBeCloseTo(32.256, 6);
    expect(be.savingsPct).toBeCloseTo(32.256 / 141.696, 6);
  });
});

describe('Armes et drones — cas limites', () => {
  it('drone plus cher que 4,4 armes : les armes sont plus rentables, mais les drones font plus de dégâts par barre', () => {
    const r = v(armsRoi(rs, { ...BASE, dronePrices: [3.3, null, null, null, null] }));
    expect(r.best).toBe('w1');
    expect(r.breakeven[0]!.winner).toBe('weapons');
    expect(r.breakeven[0]!.savings!).toBeLessThan(0);
    // Énergie limitée sans budget : dégâts maximaux d'abord ; avec le budget d'une barre d'armes, le gold redevient la limite.
    expect(line(r.plans.optimized, 'd1')?.units).toBe(42);
    const b = v(armsRoi(rs, { ...BASE, mode: 'budget', budget: 129.6, dronePrices: [3.3, null, null, null, null] }));
    expect(b.plans.optimized!.lines.map((l) => l.key)).toEqual(['w1']);
  });

  it('un drone entre 4 et 4,4 fois le prix de l’arme est devenu rentable', () => {
    const r = v(armsRoi(rs, { ...BASE, dronePrices: [3, null, null, null, null] }));
    expect(r.best).toBe('d1');
    expect(r.breakeven[0]!.winner).toBe('drones');
  });

  it('énergie résiduelle non multiple de 10 : la dernière frappe d’armes arrondit au bloc supérieur', () => {
    const r = v(armsRoi(rs, { ...BASE, energy: 295 }));
    const o = r.plans.optimized!;
    expect(line(o, 'd1')?.units).toBe(42); // 280 énergie
    expect(line(o, 'w1')?.blocks).toBe(2); // 15 énergie → 2 blocs
    expect(o.energyUsed).toBe(295);
    expect(o.energyLeft).toBe(0);
  });

  it('moins de 40 énergie : aucun drone, avertissement', () => {
    const r = v(armsRoi(rs, { ...BASE, energy: 30 }));
    expect(r.rows.find((x) => x.key === 'd1')!.units).toBe(0);
    expect(r.plans.optimized!.lines.map((l) => l.key)).toEqual(['w1']);
    expect(r.warnings.some((w) => w.includes('40 énergie'))).toBe(true);
  });

  it('prix manquants : une munition sans prix ni stock est ignorée ; aucun prix ni stock → invitation à saisir, sans erreur', () => {
    const r = v(armsRoi(rs, { ...BASE, dronePrices: [...N5] }));
    expect(r.rows.find((x) => x.key === 'd1')!.available).toBe(false);
    expect(r.plans.drones).toBeNull();
    expect(r.warnings.some((w) => w.startsWith('Prix manquants'))).toBe(true);
    const none = v(armsRoi(rs, { ...BASE, prices: [...N5], dronePrices: [...N5] }));
    expect(none.plans.optimized).toBeNull();
    expect(none.best).toBeNull();
    expect(none.warnings.some((w) => w.startsWith('Saisis au moins un prix'))).toBe(true);
  });

  it('stock gratuit utilisé d’abord ; stock insuffisant sans prix : énergie couverte seulement', () => {
    // 20 drones T1 en stock (3 blocs) et plus de prix de drone : 18 drones gratuits + armes.
    const r = v(armsRoi(rs, { ...BASE, dronePrices: [...N5], droneStock: [20, null, null, null, null] }));
    const o = r.plans.optimized!;
    expect(line(o, 'd1')?.units).toBe(18);
    expect(line(o, 'w1')?.units).toBe(180 - 72);
    expect(o.cost).toBeCloseTo((180 - 72) * 0.72, 6);
    const d = r.rows.find((x) => x.key === 'd1')!;
    expect(d.limitedByStock).toBe(true);
    expect(d.energySpent).toBe(120);
    expect(d.cost).toBe(0);
  });

  it('mode stocks : seulement ce que l’on possède, plus haut tier d’abord', () => {
    const r = v(armsRoi(rs, { ...BASE, mode: 'stock', prices: [0.72, null, 2.3, null, null], weaponStock: [60, null, 60, null, null], droneStock: [12, null, null, null, null] }));
    const o = r.plans.optimized!;
    expect(line(o, 'w3')?.units).toBe(60); // T3 en priorité (×2)
    expect(o.purchaseCost).toBe(0);
    expect(o.units).toBeLessThanOrEqual(132);
    // 60 T3 (100 énergie) + 12 drones (80) + 60 T1 (100) = 280 énergie ; 20 restants faute de stock
    expect(o.energyLeft).toBe(20);
    expect(r.best).toBe('w3');
  });

  it('budget limité en mode énergie : ne dépasse jamais le budget', () => {
    const r = v(armsRoi(rs, { ...BASE, budget: 50 }));
    const o = r.plans.optimized!;
    expect(o.cost).toBeLessThanOrEqual(50 + 1e-9);
    // 50 gold : 3 blocs de drones (43,20) + 1 bloc d'armes (4,32) = 47,52 → 3 × 4,4 + 1 = 14,2 blocs d'armes
    expect(o.damage).toBeCloseTo(14.2 * 6 * dpw, 6);
    expect(o.cost).toBeCloseTo(47.52, 6);
  });

  it('mode budget (énergie non limitée) : maximise les dégâts, boissons comptées si demandé', () => {
    const r = v(armsRoi(rs, { ...BASE, mode: 'budget', budget: 1000 }));
    const o = r.plans.optimized!;
    expect(o.cost).toBeLessThanOrEqual(1000 + 1e-9);
    expect(line(o, 'd1')!.units).toBeGreaterThan(0);
    // 1000 / 14,40 par bloc de drones = 69 blocs (993,60) ; le reste (6,40) achète 1 bloc d'armes (4,32)
    expect(o.damage).toBeCloseTo((69 * 4.4 + 1) * 6 * dpw, 6);
    const d = v(armsRoi(rs, { ...BASE, mode: 'budget', budget: 1000, countDrinks: true }));
    expect(d.plans.optimized!.cost).toBeLessThanOrEqual(1000 + 1e-9);
    expect(d.plans.optimized!.drinkCost).toBeGreaterThan(0);
    expect(d.plans.optimized!.damage).toBeLessThan(o.damage);
  });

  it('mode objectif : atteint l’objectif au moindre coût et donne énergie et barres nécessaires', () => {
    const r = v(armsRoi(rs, { ...BASE, mode: 'target', targetDamage: 1_000_000 }));
    const o = r.plans.optimized!;
    expect(o.reachedTarget).toBe(true);
    expect(o.damage).toBeGreaterThanOrEqual(1_000_000);
    // moins cher qu'en armes seules
    expect(o.cost).toBeLessThan(r.plans.weapons!.cost);
    expect(o.bars).toBeCloseTo(o.energyUsed / 300, 9);
    // surplus inférieur à un bloc de drones
    expect(o.damage - 1_000_000).toBeLessThan(24 * 6 * dpw / 2 + 1e-6);
  });

  it('tiers différents : T3 à moins de 2 × T1 fait plus de dégâts pour la même énergie et moins cher par dégât', () => {
    const r = v(armsRoi(rs, { ...BASE, prices: [0.72, null, 1.3, null, null], dronePrices: [...N5] }));
    expect(r.best).toBe('w3');
    expect(r.plans.optimized!.lines.map((l) => l.key)).toEqual(['w3']);
    expect(r.rows.find((x) => x.key === 'w3')!.damagePerEnergy).toBeCloseTo(2 * r.rows.find((x) => x.key === 'w1')!.damagePerEnergy, 9);
  });

  it('validation : prix nul refusé, mode budget sans budget refusé', () => {
    expect(armsRoi(rs, { ...BASE, prices: [0, null, null, null, null] }).ok).toBe(false);
    expect(armsRoi(rs, { ...BASE, mode: 'budget' }).ok).toBe(false);
    expect(armsRoi(rs, { ...BASE, mode: 'target' }).ok).toBe(false);
  });
});

/* Force brute sur de petites énergies : l'optimiseur énergie (sans budget) est exact. */
describe('Optimiseur énergie — contrôle par force brute', () => {
  const cases: Partial<ArmsInput>[] = [
    { energy: 130, prices: [0.7, 1.2, null, 3.1, null], dronePrices: [2.6, 5.2, null, null, 12], weaponStock: [10, null, 7, null, null], droneStock: [null, 3, null, null, null] },
    { energy: 95, prices: [0.5, null, 1.4, null, null], dronePrices: [1.9, null, 5.9, null, null] },
    { energy: 170, prices: [null, null, null, null, 4], dronePrices: [2.2, null, null, null, 15.5], weaponStock: [25, null, null, null, null] },
  ];
  for (const [n, c] of cases.entries()) {
    it(`cas ${n + 1}`, () => {
      const input = { ...BASE, ...c } as ArmsInput;
      const r = v(armsRoi(rs, input));
      const o = r.plans.optimized!;
      // énumération : blocs de drones par tier puis armes ; valeur = dégâts max puis coût min
      const per = r.perBlock;
      const E = input.energy;
      let bestD = -1, bestC = Infinity;
      const price = (k: 'w' | 'd', t: number) => (k === 'w' ? input.prices : input.dronePrices)[t] ?? null;
      const stock = (k: 'w' | 'd', t: number) => (k === 'w' ? input.weaponStock : input.droneStock)[t] ?? 0;
      const tm = [10, 15, 20, 25, 30];
      const cost = (k: 'w' | 'd', t: number, b: number) => {
        const u = b * per, bought = Math.max(0, u - stock(k, t));
        const p = price(k, t);
        return bought && p === null ? Infinity : bought * (p ?? 0);
      };
      const maxD = Math.floor(E / 40);
      const rec = (t: number, droneE: number, dmg: number, cst: number, kind: 'd' | 'w', wLeft: number) => {
        if (kind === 'd') {
          if (t === 5) return rec(0, droneE, dmg, cst, 'w', E - droneE <= 0 ? 0 : Math.ceil(Math.max(E - droneE, 10) / 10));
          for (let b = 0; b * 40 + droneE <= E && b <= maxD; b++) {
            const c2 = cost('d', t, b);
            if (c2 === Infinity) break;
            rec(t + 1, droneE + b * 40, dmg + b * 4.4 * tm[t]!, cst + c2, 'd', 0);
          }
          return;
        }
        if (t === 5) { if (dmg > bestD + 1e-9 || (Math.abs(dmg - bestD) < 1e-9 && cst < bestC - 1e-9)) { bestD = dmg; bestC = cst; } return; }
        for (let b = 0; b <= wLeft; b++) {
          const c2 = cost('w', t, b);
          if (c2 === Infinity) break;
          rec(t + 1, droneE, dmg + b * tm[t]!, cst + c2, 'w', wLeft - b);
        }
      };
      rec(0, 0, 0, 0, 'd', 0);
      expect(o.damage).toBeCloseTo(bestD * r.damagePerScore, 6);
      expect(o.cost).toBeCloseTo(bestC, 6);
    });
  }
});
