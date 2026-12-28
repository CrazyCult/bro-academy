import { describe, expect, it } from 'vitest';
import { activeRuleset as rs } from '@/lib/rules/registry';
import { allocateSeats, electionCalendar, firstBallot, majority, seatSimulation } from '@/lib/formulas/politics';
import { strike, weaponRoi, damagePerWeaponU29 } from '@/lib/formulas/combat-u29';
import { companyUpgrade, effectiveEnergy, energyPlan, moneyTax, production, skillMultiplierU29, trade, upgradeStep, type ProductionInput } from '@/lib/formulas/economy-u29';
import { goldRush } from '@/lib/formulas/gold';

function v<T>(c: { ok: true; value: { result: T } } | { ok: false; errors: unknown[] }): T {
  if (!c.ok) throw new Error(JSON.stringify(c.errors));
  return c.value.result;
}

const P = (name: string, votes: number, age = 1, members: number | null = null) => ({ name, votes, age, members });

describe('Fiche 16 — sièges (plus forts restes)', () => {
  it('20 sièges, BRO 25 / AFRP 16 → 12 / 8', () => {
    const r = allocateSeats(20, 0, [P('BRO', 25, 1), P('AFRP', 16, 2)]);
    expect(r.rows.map((x) => x.seats)).toEqual([12, 8]);
    expect(r.rows.reduce((a, x) => a + x.seats, 0)).toBe(20);
  });
  it('seuil de 5 % : un parti sous le seuil n’a aucun siège', () => {
    const r = allocateSeats(20, 0.05, [P('A', 60), P('B', 36), P('C', 4)]);
    expect(r.rows[2]!.seats).toBe(0);
    expect(r.rows[0]!.seats + r.rows[1]!.seats).toBe(20);
  });
  it('seuil ignoré si aucun parti ne l’atteint', () => {
    const parties = Array.from({ length: 25 }, (_, k) => P(`P${k}`, 1, k + 1));
    const r = allocateSeats(20, 0.05, parties);
    expect(r.thresholdApplied).toBe(false);
    expect(r.rows.reduce((a, x) => a + x.seats, 0)).toBe(20);
  });
  it('égalité de reste : plus de voix, puis parti le plus ancien', () => {
    // 3 partis à égalité parfaite pour 20 sièges : 6/6/6 + 2 restes ; égalité totale → les deux plus anciens.
    const r = allocateSeats(20, 0, [P('Jeune', 10, 3), P('Ancien', 10, 1), P('Moyen', 10, 2)]);
    expect(r.rows.find((x) => x.name === 'Ancien')!.seats).toBe(7);
    expect(r.rows.find((x) => x.name === 'Moyen')!.seats).toBe(7);
    expect(r.rows.find((x) => x.name === 'Jeune')!.seats).toBe(6);
  });
  it('parti sans voix : aucun siège ; aucune voix : erreur explicite', () => {
    expect(allocateSeats(20, 0, [P('A', 10), P('B', 0)]).rows[1]!.seats).toBe(0);
    expect(seatSimulation(rs, { seats: 20, threshold: 0, parties: [P('A', 0)] }).ok).toBe(false);
  });
  it('sièges vacants si le parti a moins de membres que de sièges ; voix pour le siège suivant', () => {
    const r = v(seatSimulation(rs, { seats: 40, threshold: 0, parties: [P('BRO', 35, 1, 22), P('AFRP', 17, 2, 14)] }));
    expect(r.rows[0]!.seats).toBe(27);
    expect(r.rows[0]!.vacant).toBe(5);
    expect(r.twoThirds).toBe(27);
    expect(r.nextSeatVotes[1]!.votes).toBeGreaterThan(0);
  });
  it('taille de parlement et seuil hors règles refusés', () => {
    expect(seatSimulation(rs, { seats: 30, threshold: 0, parties: [P('A', 1)] }).ok).toBe(false);
    expect(seatSimulation(rs, { seats: 20, threshold: 0.04, parties: [P('A', 1)] }).ok).toBe(false);
  });
});

describe('Fiche 18 — majorités', () => {
  const base = { seats: 20, president: true, vacant: 0, yes: 0, no: 0, abstain: 0 } as const;
  it('loi ordinaire : Oui > Non, égalité = rejet ; 11 Oui sur 21 votants = issue certaine', () => {
    expect(v(majority(rs, { ...base, rule: 'simple', yes: 5, no: 5 })).passes).toBe(false);
    expect(v(majority(rs, { ...base, rule: 'simple', yes: 6, no: 5, abstain: 3 })).passes).toBe(true);
    expect(v(majority(rs, { ...base, rule: 'simple', yes: 11 })).certain).toBe('pass');
  });
  it('deux tiers des exprimés : Oui ≥ 2 × Non ; durée pleine', () => {
    expect(v(majority(rs, { ...base, rule: 'two-thirds-cast', yes: 10, no: 5 })).passes).toBe(true);
    expect(v(majority(rs, { ...base, rule: 'two-thirds-cast', yes: 9, no: 5 })).passes).toBe(false);
    expect(v(majority(rs, { ...base, rule: 'two-thirds-cast', yes: 20 })).certain).toBeNull();
  });
  it('deux tiers des éligibles : 21 votants → 14 Oui, abstention = Non', () => {
    const r = v(majority(rs, { ...base, rule: 'two-thirds-eligible', yes: 13, abstain: 8 }));
    expect(r.yesNeeded).toBe(14);
    expect(r.passes).toBe(false);
    expect(r.certain).toBe('fail');
  });
  it('trop de votes : erreur', () => {
    expect(majority(rs, { ...base, rule: 'simple', yes: 20, no: 2 }).ok).toBe(false);
  });
});

describe('Fiche 16 — calendrier', () => {
  it('premier scrutin : premier minuit UTC au moins 72 h après la création', () => {
    expect(new Date(firstBallot(Date.parse('2026-12-02T10:00:00Z'), 72)).toISOString()).toBe('2026-12-06T00:00:00.000Z');
    expect(new Date(firstBallot(Date.parse('2026-12-02T00:00:00Z'), 72)).toISOString()).toBe('2026-12-05T00:00:00.000Z');
  });
  it('cycle de 14 jours, présidentielle 24 h après la clôture, vote 3 jours après la citoyenneté', () => {
    const r = v(electionCalendar(rs, { stateFormed: null, lastParliamentaryOpen: '2026-12-08T00:00:00Z', citizenSince: '2026-12-07T01:00:00Z', cycles: 2 }));
    expect(r.events[0]).toMatchObject({ kind: 'parliamentary', start: '2026-12-08T00:00:00.000Z', end: '2026-12-09T00:00:00.000Z' });
    expect(r.events[1]).toMatchObject({ kind: 'presidential', start: '2026-12-10T00:00:00.000Z' });
    expect(r.events[2]!.start).toBe('2026-12-22T00:00:00.000Z');
    expect(r.voterFrom).toBe('2026-12-10T01:00:00.000Z');
  });
});

describe('Fiches 09 et 10 — combat (Formula Reference 6 décembre)', () => {
  const S = { level: 30, strength: 300, energy: 100, tier: 1, unit: 'weapons' as const, stock: null, militaryIndex: 0, electricity: 0, crown: 1, nationalism: false, forwardCommandLevel: 0, capitalLost: false };
  it('Force 0 / 300 : 5 / 305 dégâts par arme', () => {
    expect(damagePerWeaponU29(rs, 0)).toBe(5);
    expect(damagePerWeaponU29(rs, 300)).toBe(305);
  });
  it('100 énergie niveau 30 : 10 blocs, 50 armes, 15 250 dégâts T1, ×3 en T5', () => {
    const r = v(strike(rs, S));
    expect(r.blocks).toBe(10);
    expect(r.units).toBe(50);
    expect(r.damage).toBeCloseTo(15250, 6);
    expect(v(strike(rs, { ...S, tier: 5 })).damage).toBeCloseTo(45750, 6);
    expect(r.xp).toBe(200);
  });
  it('énergie non multiple de 10 : bloc arrondi au supérieur ; minimum 10', () => {
    expect(v(strike(rs, { ...S, energy: 95 })).blocks).toBe(10);
    expect(v(strike(rs, { ...S, energy: 3 })).blocks).toBe(1);
  });
  it('stock insuffisant : blocs entiers couverts seulement, énergie restante', () => {
    const r = v(strike(rs, { ...S, stock: 22 }));
    expect(r.blocks).toBe(4);
    expect(r.energySpent).toBe(40);
    expect(r.energyLeft).toBe(60);
    expect(r.limitedByStock).toBe(true);
  });
  it('drones : blocs de 40 entiers, chaque drone vaut 4,4 armes ; < 40 → aucune frappe', () => {
    const r = v(strike(rs, { ...S, unit: 'drones' }));
    expect(r.blocks).toBe(2);
    expect(r.weaponEquivalent).toBeCloseTo(44, 9);
    expect(v(strike(rs, { ...S, unit: 'ships', energy: 39 })).blocks).toBe(0);
  });
  it('bonus additionnés, capitale à part ; fourchette du tirage', () => {
    const r = v(strike(rs, { ...S, militaryIndex: 10, electricity: 10, crown: 1, nationalism: true, forwardCommandLevel: 10, capitalLost: true }));
    expect(r.bonus).toBeCloseTo(0.2 + 0.1 + 0.08, 10);
    expect(r.damage).toBeCloseTo(15250 * 1.38 * 0.9, 6);
    expect(r.range.min).toBe(Math.floor(r.damage * 0.9));
    expect(r.range.critMax).toBe(Math.floor(r.damage * 1.1 * 1.5));
  });
  it('coût par dégât : le tier le moins cher pour 1 000 dégâts', () => {
    const r = v(weaponRoi(rs, { ...S, prices: [1, 1.4, 1.5, null, null] }));
    expect(r.rows[0]!.costPer1000).toBeCloseTo((50 / 15250) * 1000, 6);
    expect(r.best).toBe(3);
  });
  it('Gold Rush : armes comptées sur le bloc entamé', () => {
    const g = v(goldRush(rs, { spent: 0, remaining: 95, source: 'free', foodTier: 1, foodPrice: null, playerLevel: 30, weaponPrice: 1 }));
    expect(g.blocks).toBe(10);
    expect(g.incremental).toBe(9);
  });
});

describe('Fiches 04, 05, 07, 08 — économie', () => {
  it('amélioration : niveaux 2 / 5 / 10 → 18 / 144 / 486 unités ; 15n gold', () => {
    expect([2, 5, 10].map((n) => upgradeStep(rs, n).burn)).toEqual([18, 144, 486]);
    const r = v(companyUpgrade(rs, { kind: 'factory', ironMine: false, tier: 2, from: 1, to: 5, materialPrice: null }));
    expect(r.gold).toBe(15 * (2 + 3 + 4 + 5));
    expect(r.material).toBe('fer');
    expect(r.materialCost).toBeNull();
    expect(r.stores[1]).toMatchObject({ product: 15000, rawStore: 5 * 22500 });
  });
  it('Mskill = 1 sans compétences ; fatigue : identique jusqu’au seuil puis logarithmique', () => {
    expect(skillMultiplierU29(rs, 0)).toBe(1);
    expect(effectiveEnergy(rs, 10000, false)).toBe(10000);
    expect(effectiveEnergy(rs, 15000, false)).toBeCloseTo(10000 + 5000 * Math.log(2), 6);
    expect(effectiveEnergy(rs, 12500, true)).toBe(12500);
  });
  const PI: ProductionInput = {
    level: 1, education: 0, economy: 0, kind: 'raw', companyLevel: 1, tier: 1, ownResource: true, resourceBonus: 0, industry: 0, electricity: 0, crown: 1,
    socialism: false, workshopLevel: 0, crowd: 1, pioneer: 1, capitalLost: false, premium: false, energyBefore: 0, shiftEnergy: 100, unitPrice: null,
  };
  it('production : rien n’est arrondi avant les unités ; +10 % de ressource multiplie u0 par 1,1', () => {
    const a = v(production(rs, PI));
    const b = v(production(rs, { ...PI, resourceBonus: 10 }));
    expect(b.u0).toBeCloseTo(a.u0 * 1.1, 10);
    expect(a.units).toBe(Math.floor((100 * a.u) / 10));
  });
  it('usine T3 : matière = unités × 35', () => {
    const r = v(production(rs, { ...PI, kind: 'factory', tier: 3, level: 50, economy: 100, education: 50 }));
    expect(r.rawPerUnit).toBe(35);
    expect(r.rawNeeded).toBe(r.units * 35);
  });
  it('taxes : floor au centime, minimum 0,01 ; accord commercial = import nul', () => {
    expect(moneyTax(rs, 10, 0.0001)).toBe(0.01);
    expect(moneyTax(rs, 123.45, 0.1)).toBe(12.34);
    const t = v(trade(rs, { market: 'global', quantity: 100, buyPrice: 1, sellPrice: 1.5, sellerRate: 0.1, buyerImportRate: 0.2, buyWithImport: true, tradeAgreement: true, stateless: false }));
    expect(t.importTax).toBe(0);
    expect(t.margin).toBeCloseTo(150 - 15 - 100, 6);
    expect(t.breakEvenSell).toBe(1.12);
  });
  it('énergie : niveau 41, 0 énergie → 300 min ; boissons 0,10/point ; nourriture limitée à 10 unités', () => {
    const r = v(energyPlan(rs, { level: 41, current: 0, regenBonus: 0, conservatism: false, hospitalLevel: 0, startUtcHour: null, premium: false, foodTier: 5, foodUsedToday: 0, drinkStock: null, horizonHours: 2 }));
    expect(r.minutesToFull).toBe(300);
    expect(r.energyAtHorizon).toBeCloseTo(120, 6);
    expect(r.drinksCost).toBe(30);
    expect(r.foodUnitsAllowed).toBe(10);
    expect(r.foodEnergyAllowed).toBe(300);
  });
  it('énergie : l’Heure dorée double la régénération dans la fenêtre', () => {
    const r = v(energyPlan(rs, { level: 1, current: 0, regenBonus: 0, conservatism: false, hospitalLevel: 0, startUtcHour: 17, premium: false, foodTier: 1, foodUsedToday: 0, drinkStock: null, horizonHours: 1 }));
    expect(r.minutesToFull).toBe(50);
  });
});

describe('Phase 2 — fiches publiées', () => {
  it('chaque fiche publiée a quatre repères clés et un corps MDX', async () => {
    const { PUBLISHED_SHEETS } = await import('@/lib/catalog');
    const { sheetFacts } = await import('@/lib/sheets/facts');
    const { activeRuleset } = await import('@/lib/rules/registry');
    const { readdirSync } = await import('node:fs');
    const bodies = readdirSync('content/fr').map((f) => f.slice(0, 2));
    for (const s of PUBLISHED_SHEETS) {
      expect(sheetFacts(activeRuleset, s.id), s.id).toHaveLength(4);
      expect(bodies, s.id).toContain(s.id);
    }
  });
});

describe('i18n préparée', () => {
  it('le dictionnaire anglais couvre toutes les clés françaises et les deux langues sont publiées', async () => {
    const { fr } = await import('@/messages/fr');
    const { en } = await import('@/messages/en');
    const { t } = await import('@/messages');
    const { LOCALES } = await import('@/lib/i18n');
    expect(Object.keys(en).sort()).toEqual(Object.keys(fr).sort());
    expect(t('en', 'action.reset')).toBe('Reset');
    expect(LOCALES).toEqual(['fr', 'en']);
    const { tr } = await import('@/lib/tr');
    expect(tr('Économie', 'en')).toBe('Economy');
    expect(tr('Économie', 'fr')).toBe('Économie');
    // Nombres remis au format anglais ; espaces insécables et alignements ignorés.
    expect(tr('Il faut plus de Oui que de Non : 12 Oui face à 11 Non.', 'en')).toBe('More Yes than No is needed: 12 Yes against 11 No.');
    expect(tr('Barre pleine dans 3\u202fh.', 'en')).toBe('Bar full in 3 h.');
    expect(tr('Total cost 12,345 gold', 'en')).toBe('Total cost 12,345 gold');
    expect(tr('final = max(1, round(base × max(0,1 ; 1 − réductions)))           [s]', 'en')).toBe('final = max(1, round(base × max(0.1; 1 − reductions))) [s]');
  });
});
