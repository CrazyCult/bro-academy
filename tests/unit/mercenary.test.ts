import { describe, expect, it } from 'vitest';
import { activeRuleset as rs } from '@/lib/rules/registry';
import { strike } from '@/lib/formulas/combat-u29';
import { MERC_DEFAULTS, simplifyMerc } from '@/components/calculators/shared-defaults';
import { advisedPriceRaw, breakevenPrice, evaluatePrice, mercenary, roundUp, weaponCraftCost, type MercInput } from '@/lib/formulas/mercenary';

function v<T>(c: { ok: true; value: { result: T; warnings: string[] } } | { ok: false; errors: unknown[] }) {
  if (!c.ok) throw new Error(JSON.stringify(c.errors));
  return { ...c.value.result, warnings: c.value.warnings };
}
const N5 = () => [null, null, null, null, null] as (number | null)[];
const BASE: MercInput = {
  level: 41, strength: 100, energy: 300, militaryIndex: 0, electricity: 0, crown: 1, nationalism: false, forwardCommandLevel: 0, capitalLost: false,
  regenBonus: 0, conservatism: false, hospitalLevel: 0, startUtcHour: null, premium: false, checkInMinutes: 10,
  mode: 'capacity', goal: 'minCost', durationHours: 1, targetDamage: null, maxDelayHours: null, offerGold: null, offerBasis: 'target', budget: null,
  primary: 'w1', filler: null,
  weaponPrices: [0.72, null, null, null, null], dronePrices: [2.4, null, null, null, null], weaponStock: N5(), droneStock: N5(), weaponClient: N5(), droneClient: N5(), buyMunitions: true,
  consumables: 'none', foodTier: 1, foodPrice: null, foodStock: null, foodClient: null, foodEatenToday: 0, drinkStock: null,
  travelCost: null, otherCost: null, opportunity: false, workGoldPerEnergy: null,
  pricing: 'margin', margin: 25, minFee: null, feeRate: 0, fixedFee: null, roundStep: 0.01,
};
const dmgOf = (energy: number, unit: 'weapons' | 'drones' = 'weapons', tier = 1) => {
  const s = strike(rs, { level: 41, strength: 100, energy, tier, unit, stock: null, militaryIndex: 0, electricity: 0, crown: 1, nationalism: false, forwardCommandLevel: 0, capitalLost: false });
  if (!s.ok) throw new Error('strike');
  return s.value.result;
};

describe('Tarification — cas de référence du cahier des charges', () => {
  const P = { feeRate: 0, fixedFee: 0, method: 'margin' as const, minFee: 0, step: 0 };
  it('coût 170, marge 0 → équilibre 170', () => {
    expect(breakevenPrice({ cost: 170, feeRate: 0, fixedFee: 0 })).toBe(170);
    expect(advisedPriceRaw({ ...P, cost: 170, margin: 0 })).toBe(170);
  });
  it('coût 170, marge 25 % → 226,666…', () => expect(advisedPriceRaw({ ...P, cost: 170, margin: 0.25 })).toBeCloseTo(226.6666667, 6));
  it('offre 200 pour 170 → bénéfice 30, marge 15 %', () => {
    const e = evaluatePrice(200, 170, 0, 0);
    expect(e.profit).toBeCloseTo(30, 9);
    expect(e.realMargin).toBeCloseTo(0.15, 9);
    expect(e.status).toBe('profit');
  });
  it('offre 150 pour 170 → perte 20', () => {
    const e = evaluatePrice(150, 170, 0, 0);
    expect(e.profit).toBeCloseTo(-20, 9);
    expect(e.status).toBe('loss');
  });
  it('coût 100, frais 10 %, marge 20 % → 142,857…', () => {
    expect(advisedPriceRaw({ ...P, cost: 100, feeRate: 0.1, margin: 0.2 })).toBeCloseTo(142.8571429, 6);
    const e = evaluatePrice(100 / 0.7, 100, 0.1, 0);
    expect(e.realMargin).toBeCloseTo(0.2, 9);
  });
  it('coût nul, sans rémunération minimale → équilibre 0, aucune division par zéro', () => {
    expect(breakevenPrice({ cost: 0, feeRate: 0, fixedFee: 0 })).toBe(0);
    expect(advisedPriceRaw({ ...P, cost: 0, margin: 0.25 })).toBe(0);
    const e = evaluatePrice(0, 0, 0, 0);
    expect(e.realMargin).toBeNull();
    expect(e.status).toBe('breakeven');
  });
  it('frais fixes, rémunération minimale, majoration et arrondi au pas de paiement', () => {
    expect(breakevenPrice({ cost: 100, feeRate: 0, fixedFee: 15 })).toBe(115);
    expect(advisedPriceRaw({ ...P, cost: 0, margin: 0.25, minFee: 50 })).toBe(50);
    expect(advisedPriceRaw({ ...P, cost: 100, margin: 0.25, method: 'markup' })).toBe(125);
    expect(roundUp(226.6666, 1)).toBe(227);
    expect(roundUp(226, 1)).toBe(226);
    expect(roundUp(226.0001, 5)).toBe(230);
  });
});

describe('Capacité de frappe', () => {
  it('1 h sans consommables, barre pleine au départ, connexion toutes les 10 min : dégâts = strike() sur l’énergie dépensée', () => {
    const r = v(mercenary(rs, BASE));
    const m = r.main!;
    // 300 au départ + 60 de régénération ; frappes de 300 puis de 10 en 10.
    expect(m.energySpent).toBe(360);
    expect(m.regenLost).toBe(0);
    expect(r.parts!.initial).toBeCloseTo(dmgOf(300).damage, 6);
    expect(m.damage).toBeCloseTo(dmgOf(300).damage + 6 * dmgOf(10).damage, 6);
    expect(r.parts!.regen).toBeCloseTo(6 * dmgOf(10).damage, 6);
    expect(r.parts!.consumables).toBe(0);
    expect(m.costs.munitionsCash).toBeCloseTo((180 + 36) * 0.72, 6);
  });

  it('énergie initiale nulle : seule la régénération compte ; plafond : énergie perdue si on ne se connecte pas', () => {
    const r = v(mercenary(rs, { ...BASE, energy: 0 }));
    expect(r.parts!.initial).toBe(0);
    expect(r.main!.energySpent).toBe(60);
    const lazy = v(mercenary(rs, { ...BASE, energy: 300, durationHours: 2, checkInMinutes: 120 }));
    // départ plein, connexion à 0 et 120 min : 120 min de régénération mais la barre se vide à t=0 → rien de perdu
    expect(lazy.main!.regenLost).toBe(0);
    const capped = v(mercenary(rs, { ...BASE, energy: 0, durationHours: 6, checkInMinutes: 360 }));
    expect(capped.main!.regenLost).toBe(60); // 360 min de régénération, plafond 300
    expect(capped.main!.energySpent).toBe(300);
  });

  it('boissons achetées : un plein toutes les 10 min, coût 0,10 gold par énergie', () => {
    const r = v(mercenary(rs, { ...BASE, consumables: 'buy' }));
    const m = r.main!;
    // t=0 : frappe 300, plein 300, frappe ; puis à chaque connexion : frappe 10, plein 300, frappe (cooldown 10 min)
    expect(m.drinks.bought).toBe(300 * 7);
    expect(m.costs.drinksCash).toBeCloseTo(210, 6);
    expect(r.parts!.consumables).toBeGreaterThan(0);
    expect(m.energySpent).toBe(300 + 60 + 2100);
  });

  it('nourriture : jamais au-dessus du maximum, limite quotidienne, stock d’abord', () => {
    const r = v(mercenary(rs, { ...BASE, energy: 0, consumables: 'stock', foodTier: 5, foodStock: 30, foodPrice: 1, durationHours: 0.5 }));
    // 10 unités par jour : 6 unités au départ (300), puis 1 par connexion tant qu'il en reste dans la limite
    expect(r.main!.food.own).toBe(10);
    expect(r.main!.food.bought).toBe(0);
    expect(r.main!.costs.foodEcon).toBe(10);
    expect(r.main!.costs.foodCash).toBe(0);
  });

  it('stock insuffisant sans achat : munitions épuisées signalées', () => {
    const r = v(mercenary(rs, { ...BASE, buyMunitions: false, weaponStock: [100, null, null, null, null] }));
    expect(r.main!.munitions.w1!.units).toBeLessThanOrEqual(100);
    expect(r.main!.munitionsOut).toBe(true);
    expect(r.warnings.some((w) => w.startsWith('Munitions épuisées'))).toBe(true);
  });

  it('drones + armes en complément : 42 drones et 12 armes pour une barre de 300 au niveau 41', () => {
    const r = v(mercenary(rs, { ...BASE, durationHours: 0.01, primary: 'd1', filler: 1 }));
    expect(r.main!.munitions.d1!.units).toBe(42);
    expect(r.main!.munitions.w1!.units).toBe(12);
    expect(r.main!.costs.munitionsCash).toBeCloseTo(109.44, 6);
  });
});

describe('Coûts : stock, client, opportunité', () => {
  it('stock possédé : coût économique compté, décaissement nul ; fournitures du client : ni l’un ni l’autre', () => {
    const own = v(mercenary(rs, { ...BASE, durationHours: 0.01, weaponStock: [500, null, null, null, null] }));
    expect(own.main!.costs.munitionsCash).toBe(0);
    expect(own.main!.costs.munitionsEcon).toBeCloseTo(180 * 0.72, 6);
    const cl = v(mercenary(rs, { ...BASE, durationHours: 0.01, weaponClient: [100, null, null, null, null] }));
    expect(cl.main!.munitions.w1!.client).toBe(100);
    expect(cl.main!.costs.munitionsEcon).toBeCloseTo(80 * 0.72, 6);
    expect(cl.clientSupplies).toEqual([{ key: 'w1', units: 100 }]);
  });

  it('prix inconnu ≠ zéro : stock sans prix signalé ; prix nul explicite accepté', () => {
    const unk = v(mercenary(rs, { ...BASE, durationHours: 0.01, weaponPrices: N5(), weaponStock: [500, null, null, null, null] }));
    expect(unk.main!.costs.unknownValue).toBe(true);
    const none = v(mercenary(rs, { ...BASE, durationHours: 0.01, weaponPrices: N5(), buyMunitions: true }));
    expect(none.main).toBeNull();
    const zero = v(mercenary(rs, { ...BASE, durationHours: 0.01, weaponPrices: [0, null, null, null, null] }));
    expect(zero.main!.damage).toBeGreaterThan(0);
    expect(zero.main!.costs.full).toBe(0);
    expect(zero.breakeven).toBe(0);
  });

  it('coût d’opportunité sur l’énergie naturelle seulement (pas sur les boissons)', () => {
    const r = v(mercenary(rs, { ...BASE, consumables: 'buy', opportunity: true, workGoldPerEnergy: 0.05 }));
    expect(r.main!.naturalSpent).toBe(360);
    expect(r.main!.costs.opportunity).toBeCloseTo(18, 6);
    expect(r.main!.costs.full).toBeCloseTo(r.main!.costs.directEcon + 18, 6);
  });
});

describe('Devis, offre, optimisation', () => {
  it('devis : durée minimale pour l’objectif, prix d’équilibre et prix conseillé arrondi', () => {
    const r = v(mercenary(rs, { ...BASE, mode: 'quote', targetDamage: 100_000, consumables: 'buy', roundStep: 1 }));
    expect(r.feasible).toBe(true);
    expect(r.main!.damage).toBeGreaterThanOrEqual(100_000);
    expect(r.advised).toBe(Math.ceil(r.advisedRaw! - 1e-9));
    expect(r.advisedRaw).toBeCloseTo(r.breakeven! / 0.75, 6);
  });

  it('devis impossible dans le délai : déficit et contrainte, aucun devis réalisable', () => {
    const r = v(mercenary(rs, { ...BASE, mode: 'quote', targetDamage: 10_000_000, maxDelayHours: 1, consumables: 'none' }));
    expect(r.feasible).toBe(false);
    expect(r.deficit!).toBeGreaterThan(0);
    expect(r.limits).toContain('time');
    expect(r.warnings.some((w) => w.startsWith('Objectif irréalisable'))).toBe(true);
  });

  it('devis : choisit la politique la moins chère qui tient le délai (sans boissons si le délai le permet)', () => {
    const slow = v(mercenary(rs, { ...BASE, mode: 'quote', targetDamage: 50_000, maxDelayHours: 24, consumables: 'buy' }));
    expect(slow.main!.policy).toBe('none');
    const fast = v(mercenary(rs, { ...BASE, mode: 'quote', targetDamage: 200_000, maxDelayHours: 1, consumables: 'buy' }));
    expect(fast.main!.policy).toBe('buy');
  });

  it('analyse d’offre : bénéfice = recette nette − coût ; cohérente avec le devis', () => {
    const q = v(mercenary(rs, { ...BASE, mode: 'quote', targetDamage: 100_000, consumables: 'buy' }));
    const o = v(mercenary(rs, { ...BASE, mode: 'offer', offerBasis: 'target', targetDamage: 100_000, offerGold: 500, consumables: 'buy' }));
    expect(o.main!.costs.full).toBeCloseTo(q.main!.costs.full, 6);
    expect(o.offerEval!.profit).toBeCloseTo(500 - q.main!.costs.full, 6);
    expect(o.perMillion).toBeCloseTo((500 / o.main!.damage) * 1e6, 6);
  });

  it('optimisation : coût minimal pour un objectif → drones moins chers que 4 armes', () => {
    const r = v(mercenary(rs, { ...BASE, mode: 'optimize', goal: 'minCost', targetDamage: 200_000, consumables: 'buy' }));
    expect(r.main!.loadout.primary).toBe('d1');
    expect(r.strategies.length).toBeGreaterThan(1);
  });

  it('optimisation : budget plafonné jamais dépassé', () => {
    const r = v(mercenary(rs, { ...BASE, mode: 'optimize', goal: 'maxDamageBudget', budget: 100, durationHours: 2, consumables: 'buy' }));
    expect(r.main!.costs.cash).toBeLessThanOrEqual(100 + 1e-9);
  });

  it('validation : durée nulle, marge invalide, énergie hors bornes (ramenée au maximum du niveau), offre manquante', () => {
    expect(mercenary(rs, { ...BASE, durationHours: 0 }).ok).toBe(false);
    expect(mercenary(rs, { ...BASE, margin: 96 }).ok).toBe(false);
    expect(mercenary(rs, { ...BASE, margin: 60, feeRate: 40 }).ok).toBe(false);
    expect(mercenary(rs, { ...BASE, energy: 301 }).ok).toBe(false);
    const low = v(mercenary(rs, { ...BASE, level: 30, energy: 300 }));
    expect(low.main!.startEnergy).toBe(245);
    expect(low.warnings.some((w) => w.startsWith('Énergie au départ ramenée'))).toBe(true);
    expect(mercenary(rs, { ...BASE, mode: 'offer' }).ok).toBe(false);
  });
});

describe('Version simple', () => {
  it('ignore les réglages masqués (stocks, fournitures, nourriture, frais) et ne garde que le prix de l’équipement choisi', () => {
    const ui = { ...MERC_DEFAULTS, advanced: false, level: 41, energy: 300, primary: 'd1' as const,
      weaponPrices: [0.72, 1, null, null, null], dronePrices: [2.4, 5, null, null, null], weaponStock: [999, null, null, null, null], droneClient: [50, null, null, null, null],
      foodStock: 20, travelCost: 30, feeRate: 10, opportunity: true, workGoldPerEnergy: 1, mode: 'optimize' as const, consumables: 'stock' as const };
    const s = simplifyMerc(ui);
    expect(s.weaponPrices).toEqual([null, null, null, null, null]);
    expect(s.dronePrices).toEqual([2.4, null, null, null, null]);
    expect(s.droneClient).toEqual([null, null, null, null, null]);
    expect(s.filler).toBeNull();
    expect(s.mode).toBe('capacity');
    expect(s.consumables).toBe('buy');
    expect(s.preferPolicy).toBe('buy');
    expect([s.travelCost, s.feeRate, s.opportunity, s.foodStock]).toEqual([null, 0, false, null]);
    const r = v(mercenary(rs, s));
    expect(r.main!.munitions.d1!.units).toBeGreaterThan(0);
    expect(r.main!.munitions.w1).toBeUndefined();
    expect(r.main!.costs.travel).toBe(0);
  });

  it('devis : la case « boissons » décide de la stratégie retenue si elle tient en 24 h', () => {
    const ui = { ...MERC_DEFAULTS, level: 42, strength: 111, energy: 300, mode: 'quote' as const, targetDamage: 500_000, margin: 0, primary: 'w1' as const, weaponPrices: [0.6, null, null, null, null] };
    const wet = v(mercenary(rs, simplifyMerc({ ...ui, consumables: 'buy' })));
    expect(wet.main!.policy).toBe('buy');
    expect(wet.main!.minutes).toBeLessThan(6 * 60);
    expect(wet.main!.drinks.bought).toBeGreaterThan(0);
    const dry = v(mercenary(rs, simplifyMerc({ ...ui, consumables: 'none' })));
    // Une attaque dure 24 h : sans boissons l'objectif n'est pas atteint, le devis prend juste assez de boissons.
    expect(dry.windowHours).toBe(24);
    expect(dry.switched).toBe(true);
    expect(dry.strategies.find((x) => x.policy === 'none')!.feasible).toBe(false);
    expect(dry.main!.justEnough).toBe(true);
    expect(dry.main!.minutes).toBeLessThanOrEqual(24 * 60);
    expect(dry.main!.costs.full).toBeLessThan(wet.main!.costs.full);
    // Les deux façons restent calculées pour la comparaison affichée.
    expect(dry.strategies.map((x) => x.policy)).toEqual(expect.arrayContaining(['none', 'buy']));
  });

  it('niveau 47, Force 130, 1 M de dégâts, T1 à 0,56 : jamais plus de 24 h, minimum de boissons', () => {
    const ui = { ...MERC_DEFAULTS, level: 47, strength: 130, energy: 300, mode: 'quote' as const, targetDamage: 1_000_000, margin: 0, primary: 'w1' as const, weaponPrices: [0.56, null, null, null, null], consumables: 'none' as const };
    const r = v(mercenary(rs, simplifyMerc(ui)));
    const full = r.strategies.find((x) => x.policy === 'buy' && !x.justEnough)!;
    expect(full.costs.full).toBeCloseTo(4810.8, 1);
    expect(r.feasible).toBe(true);
    expect(r.main!.damage).toBeGreaterThanOrEqual(1_000_000);
    expect(r.main!.minutes).toBeLessThanOrEqual(24 * 60);
    expect(r.main!.drinks.bought).toBeLessThan(full.drinks.bought);
    expect(r.main!.costs.full).toBeLessThan(full.costs.full);
  });

  it('objectif facile : sans boissons retenu ; objectif énorme : irréalisable, aucun prix', () => {
    const ui = { ...MERC_DEFAULTS, level: 47, strength: 130, energy: 300, mode: 'quote' as const, primary: 'w1' as const, weaponPrices: [0.56, null, null, null, null], consumables: 'none' as const };
    const easy = v(mercenary(rs, simplifyMerc({ ...ui, targetDamage: 100_000 })));
    expect(easy.main!.policy).toBe('none');
    expect(easy.switched).toBe(false);
    const huge = v(mercenary(rs, simplifyMerc({ ...ui, targetDamage: 50_000_000 })));
    expect(huge.feasible).toBe(false);
    expect(huge.limits).toContain('time');
  });

  it('contrat de plus de 24 h : signalé comme plusieurs combats', () => {
    const r = v(mercenary(rs, { ...BASE, durationHours: 48 }));
    expect(r.warnings.some((w) => w.startsWith('Une attaque dure 24 h'))).toBe(true);
    expect(v(mercenary(rs, { ...BASE, durationHours: 24 })).warnings.some((w) => w.startsWith('Une attaque'))).toBe(false);
  });
});

describe('Armes fabriquées dans son usine', () => {
  const ui = { ...MERC_DEFAULTS, level: 47, strength: 130, energy: 300, mode: 'quote' as const, targetDamage: 1_000_000, margin: 0, primary: 'w1' as const, weaponPrices: [0.56, null, null, null, null], consumables: 'buy' as const };
  it('fer à 0,05 : 0,50 gold par arme T1, le coût du devis baisse de 0,06 par arme', () => {
    expect(weaponCraftCost(rs, 1, 0.05, 0)).toEqual({ iron: 10, unitCost: 0.5 });
    expect(weaponCraftCost(rs, 3, 0.05, 0.1)).toEqual({ iron: 35, unitCost: 1.85 });
    const buy = v(mercenary(rs, simplifyMerc(ui)));
    const make = v(mercenary(rs, simplifyMerc({ ...ui, makeWeapons: true, ironPrice: 0.05 })));
    const units = make.main!.munitions.w1!.units;
    expect(units).toBe(6930);
    expect(make.main!.costs.full).toBeCloseTo(buy.main!.costs.full - units * 0.06, 6);
    expect(make.craft).toMatchObject({ tier: 1, ironPerUnit: 10, unitCost: 0.5, units, iron: 69300, marketPrice: 0.56 });
    expect(make.craft!.saving).toBeCloseTo(units * 0.06, 6);
    expect(buy.craft).toBeNull();
  });
  it('autres coûts ajoutés ; prix du marché facultatif', () => {
    const r = v(mercenary(rs, simplifyMerc({ ...ui, makeWeapons: true, ironPrice: 0.05, craftExtra: 0.1, weaponPrices: N5() })));
    expect(r.craft!.unitCost).toBe(0.6);
    expect(r.craft!.saving).toBeNull();
    expect(r.feasible).toBe(true);
  });
  it('sans prix du fer : aucun devis, l’arme n’est pas gratuite ; sans effet avec des drones', () => {
    const r = v(mercenary(rs, simplifyMerc({ ...ui, makeWeapons: true, ironPrice: null })));
    expect(r.main).toBeNull();
    expect(r.warnings.some((w) => w.startsWith('Saisis le prix du fer'))).toBe(true);
    const d = v(mercenary(rs, simplifyMerc({ ...ui, primary: 'd1', dronePrices: [2.4, null, null, null, null], makeWeapons: true, ironPrice: 0.05 })));
    expect(d.craft).toBeNull();
  });
});
