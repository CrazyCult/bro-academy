import { describe, expect, it } from 'vitest';
import { activeRuleset as rs } from '@/lib/rules/registry';
import { wages, type WageInput } from '@/lib/formulas/wages';
import { production } from '@/lib/formulas/economy-u29';
import { WAGE_DEFAULTS, wageFrom } from '@/components/calculators/shared-defaults';

function v<T>(c: { ok: true; value: { result: T; warnings: string[] } } | { ok: false; errors: unknown[] }) {
  if (!c.ok) throw new Error(JSON.stringify(c.errors));
  return { ...c.value.result, warnings: c.value.warnings };
}

/** Cas du cahier : 100 unités relevées pour un poste de 100 énergie, change 1 gold = 100 EUC, sans taxe ni frais. */
const T = (p: Partial<WageInput> = {}): WageInput =>
  wageFrom({
    kind: 'raw', raw: 'iron', source: 'observed', observedBasis: 'shift', observedUnits: 100, energy: 100,
    sellPrice: 0.05, fx: 100, saleTax: 0, productionTax: 0, incomeTax: 0, margin: 0, market: 'global',
    wageBase: 0, wageMultiplier: 0, economy: 0, profiles: [], ...p,
  });

describe('Cas obligatoires du cahier des charges (§5)', () => {
  it('mine à l’équilibre : CA 5 G, salaire max 0,50 G = 50 EUC / 10 énergie', () => {
    const r = v(wages(rs, T()));
    expect(r.main.revenue).toBeCloseTo(5);
    expect(r.main.wMaxGold).toBeCloseTo(0.5);
    expect(r.advice.wMaxLocal).toBeCloseTo(50);
  });

  it('marge 20 % : cible 0,40 G = 40 EUC / 10 énergie, bénéfice 1 G', () => {
    const r = v(wages(rs, T({ margin: 0.2, wageBase: 40 })));
    expect(r.main.wTargetGold).toBeCloseTo(0.4);
    expect(r.advice.wTargetLocal).toBeCloseTo(40);
    expect(r.advice.baseTargetLocal).toBeCloseTo(40);
    expect(r.main.wage.profit).toBeCloseTo(1);
    expect(r.main.wage.margin).toBeCloseTo(0.2);
  });

  it('taxes cumulées 10 % + 10 % : Qnet 90, CA 4,05 G, max 40,5 et cible 32,4 EUC', () => {
    const r = v(wages(rs, T({ productionTax: 0.1, saleTax: 0.1, margin: 0.2 })));
    expect(r.main.taxUnits).toBe(10);
    expect(r.main.netUnits).toBe(90);
    expect(r.main.revenue).toBeCloseTo(4.05);
    expect(r.advice.wMaxLocal).toBeCloseTo(40.5);
    expect(r.advice.wTargetLocal).toBeCloseTo(32.4);
  });

  it('part 80 % : salarié 80, État 10, patron 10 = 0,50 G', () => {
    const r = v(wages(rs, T({ productionTax: 0.1, pay: 'share', share: 0.8 })));
    expect(r.main.share.workerUnits).toBe(80);
    expect(r.main.taxUnits).toBe(10);
    expect(r.main.share.ownerUnits).toBe(10);
    expect(r.main.share.ownerRevenue).toBeCloseTo(0.5);
  });

  it('part 90 % : salarié 90, patron 0, bénéfice nul', () => {
    const r = v(wages(rs, T({ productionTax: 0.1, pay: 'share', share: 0.9 })));
    expect(r.main.share.workerUnits).toBe(90);
    expect(r.main.share.ownerUnits).toBe(0);
    expect(r.main.share.profit).toBeCloseTo(0);
    expect(r.warnings.join(' ')).toMatch(/le patron ne reçoit rien/);
  });

  it('part 100 % : salarié plafonné à 90, jamais de stock négatif', () => {
    const r = v(wages(rs, T({ productionTax: 0.1, pay: 'share', share: 1 })));
    expect(r.main.share.workerUnits).toBe(90);
    expect(r.main.share.ownerUnits).toBe(0);
  });

  it('usine T1 : CA 60 G, intrants 50 G, salaire max 1 G / 10 E, cible 20 % impossible', () => {
    const r = v(wages(rs, T({ kind: 'weapon', tier: 1, sellPrice: 0.6, inputPrices: { iron: 0.05 }, margin: 0.2 })));
    expect(r.main.revenue).toBeCloseTo(60);
    expect(r.main.inputCost).toBeCloseTo(50);
    expect(r.main.wMaxGold).toBeCloseTo(1);
    expect(r.advice.possible).toBe(false);
    expect(r.advice.lossWithoutWage).toBe(false);
    expect(r.warnings.join(' ')).toMatch(/Marge cible impossible même sans salaire/);
  });

  it('usine T1 prix de guerre 0,70 G : cible 6 G au total, soit 0,60 G / 10 E', () => {
    const r = v(wages(rs, T({ kind: 'weapon', tier: 1, sellPrice: 0.7, inputPrices: { iron: 0.05 }, margin: 0.2 })));
    expect(r.main.revenue).toBeCloseTo(70);
    expect(r.main.labourTarget).toBeCloseTo(6);
    expect(r.main.wTargetGold).toBeCloseTo(0.6);
  });

  it('salaire net : 5 G bruts, impôt 10 % → 4,50 G net, le patron débourse 5 G', () => {
    const r = v(wages(rs, T({ wageBase: 50, incomeTax: 0.1 })));
    expect(r.main.wage.grossGold).toBeCloseTo(5);
    expect(r.main.wage.netGold).toBeCloseTo(4.5);
    expect(r.main.wage.profit).toBeCloseTo(0); // 5 G de CA − 5 G de salaire brut
  });

  it('cas limites : Q = 0, énergie 0, change inconnu, prix 0, Économie 0 → aucun NaN ni Infinity', () => {
    const cases: Partial<WageInput>[] = [
      { observedUnits: 0 }, { energy: 0 }, { fx: null }, { fx: 0 }, { sellPrice: 0 }, { sellPrice: null }, { economy: 0, wageMultiplier: 10 },
    ];
    for (const c of cases) {
      const r = v(wages(rs, T(c)));
      const flat = JSON.stringify(r, (_k, x) => (typeof x === 'number' && !Number.isFinite(x) ? 'BAD' : x));
      expect(flat).not.toContain('BAD');
    }
    expect(v(wages(rs, T({ observedUnits: 0 }))).warnings.join(' ')).toMatch(/Production nulle/);
    expect(v(wages(rs, T({ fx: null }))).advice.wMaxLocal).toBeNull();
    expect(v(wages(rs, T({ fx: null }))).main.wMaxGold).toBeCloseTo(0.5);
    expect(v(wages(rs, T({ economy: 0, wageMultiplier: 10 }))).advice.multMax).toBeNull();
  });
});

describe('Salaire, part et point mort', () => {
  it('production non rentable même sans salaire : aucun salaire conseillé', () => {
    const r = v(wages(rs, T({ kind: 'weapon', sellPrice: 0.4, inputPrices: { iron: 0.05 } })));
    expect(r.advice.lossWithoutWage).toBe(true);
    expect(r.advice.possible).toBe(false);
    expect(r.warnings.join(' ')).toMatch(/non rentable même sans salaire/);
  });

  it('base conseillée avec multiplicateur : B = W − Éco × M ÷ 100 ; M max avec la base saisie', () => {
    const r = v(wages(rs, T({ economy: 50, wageMultiplier: 20, wageBase: 30 })));
    // W max 50 EUC ; bonus 50 × 20 ÷ 100 = 10 → base max 40 ; M max = (50 − 30) × 100 ÷ 50 = 40
    expect(r.advice.baseMaxLocal).toBeCloseTo(40);
    expect(r.advice.multMax).toBeCloseTo(40);
  });

  it('part conseillée : jamais 100 % ; marge 20 % sans taxe → 80 %', () => {
    const r = v(wages(rs, T({ pay: 'share', margin: 0.2 })));
    expect(r.shareAdvice.target).toBeCloseTo(0.8);
    expect(r.shareAdvice.breakEven).toBe(1);
    const r0 = v(wages(rs, T({ pay: 'share', margin: 0 })));
    expect(r0.shareAdvice.target).toBeLessThan(1);
  });

  it('part : marge inatteignable → aucune part conseillée', () => {
    const r = v(wages(rs, T({ kind: 'weapon', pay: 'share', sellPrice: 0.6, inputPrices: { iron: 0.05 }, margin: 0.2 })));
    expect(r.shareAdvice.target).toBeNull();
  });

  it('point mort : prix minimal au centime pour payer 0,40 G / 10 E sur 100 fer', () => {
    const r = v(wages(rs, T({ wageBase: 40 })));
    // salaire 4 G pour 100 fer → 0,04 G le fer
    expect(r.breakEvenPrice.wage).toBeCloseTo(0.04);
  });

  it('marché local avec impôt minimum d’un centime ; contrat direct sans taxe', () => {
    const loc = v(wages(rs, T({ observedUnits: 1, sellPrice: 0.05, saleTax: 0.1, market: 'local' })));
    expect(loc.main.saleTaxPaid).toBe(0.01);
    const ctr = v(wages(rs, T({ saleTax: 0.1, market: 'contract' })));
    expect(ctr.main.saleTaxPaid).toBe(0);
    expect(ctr.main.revenue).toBeCloseTo(5);
  });

  it('prix en monnaie de l’État convertis avec le change', () => {
    const r = v(wages(rs, T({ priceCurrency: 'local', sellPrice: 5 })));
    expect(r.priceGold).toBeCloseTo(0.05);
    expect(r.main.revenue).toBeCloseTo(5);
    const noFx = v(wages(rs, T({ priceCurrency: 'local', sellPrice: 5, fx: null })));
    expect(noFx.priceGold).toBeNull();
    expect(noFx.warnings.join(' ')).toMatch(/taux de change requis/);
  });

  it('fatigue : un poste au-delà de 10 000 énergie réduit production et salaire', () => {
    const r = v(wages(rs, T({ observedBasis: 'per100', observedUnits: 100, energyBefore: 10000, energy: 1000, wageBase: 10 })));
    expect(r.fatigue).toBe(true);
    expect(r.main.eEff).toBeLessThan(1000);
    expect(r.main.units).toBe(Math.floor(r.main.eEff));
    expect(r.main.wage.grossLocal).toBeLessThan(1000);
  });

  it('relevé par 10 énergie : ⌊E × relevé ÷ 10⌋, sans bonus réappliqué', () => {
    const r = v(wages(rs, T({ observedBasis: 'per10', observedUnits: 7.5, energy: 300, industry: 10, electricity: 10 })));
    expect(r.main.units).toBe(225);
  });

  it('moteur U29 : même production que le calculateur de production', () => {
    const i = wageFrom({ level: 42, economy: 50, education: 52, energy: 300, companyLevel: 5, sellPrice: 0.05 });
    const r = v(wages(rs, i));
    const p = production(rs, { level: 42, education: 52, economy: 50, kind: 'raw', companyLevel: 5, tier: 1, ownResource: false, resourceBonus: 0, industry: 0, electricity: 0, crown: 1, socialism: false, workshopLevel: 0, crowd: 1, pioneer: 1, capitalLost: false, premium: false, energyBefore: 0, shiftEnergy: 300, unitPrice: null });
    if (!p.ok) throw new Error('production');
    expect(r.main.units).toBe(p.value.result.units);
  });

  it('profils : offre commune limitée par le profil le plus faible', () => {
    // Sans multiplicateur, le débutant (qui produit le moins) limite l'offre commune.
    expect(v(wages(rs, wageFrom({ sellPrice: 0.06, fx: 10, wageMultiplier: 0 }))).common?.limiting).toBe('Débutant');
    // Avec un multiplicateur fort, c'est l'avancé : son bonus d'Économie coûte plus que ce qu'il produit en plus.
    const r = v(wages(rs, wageFrom({ sellPrice: 0.06, fx: 10, wageMultiplier: 10 })));
    expect(r.profiles).toHaveLength(3);
    expect(r.common?.limiting).toBe('Avancé');
    const bases = r.profiles.map((p) => p.baseTargetLocal ?? Infinity);
    expect(r.common?.baseLocal).toBe(Math.min(...bases));
  });

  it('sensibilité : 0,04 / 0,05 / 0,06 G le fer, salaire cible croissant', () => {
    const r = v(wages(rs, T({ margin: 0.2, sensPrices: [0.04, 0.05, 0.06, null, null] })));
    expect(r.sensitivity.prices).toEqual([0.04, 0.05, 0.06]);
    const row = r.sensitivity.rows[0]!.values;
    expect(row).toEqual([32, 40, 48]);
  });

  it('valeurs par défaut valides', () => {
    expect(wages(rs, WAGE_DEFAULTS).ok).toBe(true);
  });
});
