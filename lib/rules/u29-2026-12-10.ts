import type { Rule, RuleStatus, SourceId } from './types';
import { U29_2026_12_09 } from './u29-2026-12-09';

/**
 * Référentiel U29 — relevé du 10 décembre 2026 (phase 3).
 * Reprend u29-2026-12-09 et ajoute ce que la relecture complète du Book a apporté :
 * Companies & Production (6 déc.), Energy & Work, War & the Front, Government Offices,
 * Parliament & Laws, Infrastructure & Region Capacity, Travel, Warehouse, Contracts,
 * International Organizations, Citizenship, Press, Live Events (tous 5 déc. sauf mention).
 * Aucune valeur de jeu n'est modifiée ; plusieurs statuts passent à « vérifié ».
 * Notes de lecture : docs/book/*.md.
 */
const CHECKED = '2026-12-10';

function r<T>(value: T, unit: string, sourceIds: SourceId[], status: RuleStatus = 'verified', note?: string, effectiveFrom = 'U29'): Rule<T> {
  return { value, unit, sourceIds, status, note, effectiveFrom, checkedAt: CHECKED };
}

const base = U29_2026_12_09;

export type BuildingId = 'hospital' | 'school' | 'militaryBase' | 'missileSystem' | 'industrialZone' | 'powerPlant';
export type IndexId = 'health' | 'education' | 'industry' | 'military' | 'electricity';
export type IdeologyId = 'nationalism' | 'socialism' | 'liberalism' | 'conservatism';
export type ComponentId = 'construction' | 'fuel' | 'electronics';

/** Ordre des matières dans les factures du Book : céréales, coton, bois, fer, charbon, cuivre, pétrole. */
type RawBill = [number, number, number, number, number, number, number];

export const U29_2026_12_10 = {
  ...base,
  id: 'u29-2026-12-10',
  publishedAt: '2026-12-10',
  gameVersion: 'Update 29 + correctifs du 6 décembre 2026, Book relu en entier le 10 décembre',

  /** Anciennes règles P2, toutes confirmées par la relecture du 10 décembre. */
  p2: {
    combatDamage: r(base.p2.combatDamage.value, 'dégâts / arme', ['war', 'stats', 'formula-reference'], 'verified', 'Tirage ±10 % et critiques traités à part.'),
    productionSkill: r(base.p2.productionSkill.value, 'Mskill = 1 + 99b/(99+b)', ['energy', 'stats']),
    tierYield: r(base.p2.tierYield.value, 'rendement T1..T5', ['formula-reference', 'companies']),
    companyUpgrade: r(base.p2.companyUpgrade.value, 'gold = 15n ; matériaux = round(18(n−1)^1.5)', ['companies']),
    warehouse: r(base.p2.warehouse.value, 'loyer 15n² gold / 7 j ; capacité × n', ['warehouse']),
    travel: r(base.p2.travel.value, 'minutes', ['travel', 'citizenship'], 'verified', 'La durée ne confirme pas l’autorisation du trajet.'),
  },

  training: {
    ...base.training,
    reductions: {
      ...base.training.reductions,
      regionalMax: r(0.25, 'réduction à l’indice Éducation 10, électricité pleine', ['infrastructure', 'leveling'], 'verified', 'Linéaire avec l’indice puis l’électricité, × couronne dans le Top 3 (−32,5 / −30 / −27,5 %). Saisis la réduction affichée en jeu.'),
    },
  },

  daily: {
    ...base.daily,
    referral: r(
      [
        { recruits: 1, gold: 50, premiumDays: 0 },
        { recruits: 2, gold: 100, premiumDays: 0 },
        { recruits: 3, gold: 0, premiumDays: 7 },
        { recruits: 5, gold: 50, premiumDays: 14 },
        { recruits: 10, gold: 100, premiumDays: 30 },
        { recruits: 25, gold: 300, premiumDays: 90 },
        { recruits: 50, gold: 1000, premiumDays: 180 },
      ],
      'paliers de recrues qualifiées',
      ['daily', 'getting-started'],
      'verified',
      'Une recrue est qualifiée quand elle a réclamé la récompense de l’Acte I du tutoriel (Daily Systems et First Steps, 5 décembre) ; la condition niveau 10 + 7 jours du correctif du 13 novembre est remplacée. « 1 mois » et « 3 mois » comptés 30 et 90 jours.',
    ),
  },

  combat: {
    ...base.combat,
    energyBlock: r(
      { size: 10, rounding: 'ceil' as const, minEnergy: 10 },
      'énergie',
      ['war', 'formula-reference'],
      'verified',
      'War & the Front : « Part-blocks count as whole blocks » ; toute l’énergie est dépensée, minimum 10.',
    ),
  },

  energy: {
    ...base.energy,
    healthIndexMax: r(0.5, 'régénération à l’indice Santé 10, électricité pleine', ['infrastructure', 'energy']),
    fieldHospitalMax: r(0.2, 'régénération max (convoi)', ['energy', 'convoys']),
    regenStacking: r('additive', 'convention', ['energy', 'infrastructure'], 'verified', 'Santé × électricité × couronne, idéologie et hôpital de campagne s’additionnent ; Heure dorée × 2 sur le tout.'),
  },

  production: {
    ...base.production,
    pioneer: r({ full: 1.1, fullUpTo: 10, goneAt: 20 }, 'm_pioneer, décroissance linéaire', ['infrastructure', 'energy', 'minor-updates']),
    crowd: r(
      { threshold: 0.5, floor: 0.5 },
      'm_crowd : 1 à partir de la moitié de la réserve, plancher 0,5',
      ['infrastructure', 'energy'],
      'provisional',
      'Le Book dit « baisse linéaire jusqu’à un plancher de −50 % » sous la moitié de la réserve. Lecture retenue : facteur = 0,5 + remplissage entre 0 et 50 %. À confirmer en jeu.',
    ),
    fatigue: r(
      { F: 10000, K: 5000, premiumF: 12500, premiumK: 6250 },
      'E_eff = F + K ln(1 + (E−F)/K) au-delà de F',
      ['energy', 'formula-reference'],
      'verified',
      'Energy & Work (5 décembre) confirme la courbe logarithmique sans palier ni plancher ; les paliers du correctif du 9 novembre sont remplacés.',
    ),
    lightIndustryRaws: r({ first: 5, second: 5 }, 'matières par composant', ['companies']),
    crowdMin: r(0.5, 'm_crowd minimum (réserve vide)', ['infrastructure', 'energy'], 'verified', '« never under half » ; la forme entre 0 et 50 % est dans production.crowd.'),
    rawFloor: r(0.75, 'plancher RAW (part de la production sans stats, hors y_raw)', ['energy'], 'verified', 'Ne décide jamais tant que y_raw = 0,9.'),
  },

  companies: {
    ...base.companies,
    upgradeExp: r(
      { rawBase: 200, mfgBase: 275, exp: 1.5, scaleByTierYield: true },
      'EXP = base × (n − 1)^1,5 ; Factory/Heavy × rendement du tier',
      ['companies'],
      'provisional',
      'Le Book donne un tableau (niveaux 2, 5, 10, 50 : 200/1 600/5 400/68 600 et 275/2 200/7 425/94 325). La formule en est déduite et retombe exactement sur ces quatre lignes ; elle n’est pas écrite telle quelle.',
    ),
    founding: r({ raw: 100, factory: 100, light: 250, heavy: 500, minLevel: 15 }, 'gold / niveau joueur', ['companies']),
    move: r(100, 'gold forfaitaires', ['companies']),
    closeRefund: r(0.5, 'part remboursée de la fondation et des améliorations', ['companies']),
    maxWorkers: r(50, 'travailleurs (1 par niveau)', ['companies']),
    productionTaxDefault: r(0.1, 'part en nature (Resource Plant)', ['companies']),
    expPerUnit: r(1, 'EXP par unité produite', ['companies']),
  },

  recipes: {
    factoryRaw: r({ food: 'grain', weapon: 'iron', ticket: 'oil' } as const, 'matière de chaque usine', ['companies']),
    components: r(
      { construction: { iron: 5, wood: 5 }, fuel: { coal: 5, oil: 5 }, electronics: { copper: 5, cotton: 5 } },
      'matières par composant',
      ['companies'],
    ),
    ships: r(
      [
        { construction: 2, fuel: 1, electronics: 1 },
        { construction: 4, fuel: 2, electronics: 2 },
        { construction: 6, fuel: 4, electronics: 4 },
        { construction: 12, fuel: 6, electronics: 6 },
        { construction: 20, fuel: 10, electronics: 10 },
      ] as Record<ComponentId, number>[],
      'composants par navire (T1..T5)',
      ['companies'],
    ),
    drones: r(
      [
        { electronics: 2, construction: 1, fuel: 1 },
        { electronics: 4, construction: 2, fuel: 2 },
        { electronics: 6, construction: 4, fuel: 4 },
        { electronics: 12, construction: 6, fuel: 6 },
        { electronics: 20, construction: 10, fuel: 10 },
      ] as Record<ComponentId, number>[],
      'composants par drone (T1..T5)',
      ['companies'],
    ),
  },

  wages: {
    formula: r({ economyDivisor: 100, multiplierMax: 50, rounding: 'floor-cent' as const }, 'base + Économie × multiplicateur ÷ 100 par 10 énergie', ['stats', 'companies']),
    shareMin: r(0.1, 'part de production minimale', ['companies', 'energy']),
  },

  infrastructure: {
    buildings: r(
      {
        hospital: { gold: 15, electricity: -3, index: 'health', raws: [24, 90, 30, 9, 9, 18, 12] as RawBill },
        school: { gold: 15, electricity: -2, index: 'education', raws: [24, 36, 90, 9, 9, 12, 12] as RawBill },
        militaryBase: { gold: 18, electricity: -4, index: 'military', raws: [30, 24, 24, 78, 18, 24, 24] as RawBill },
        missileSystem: { gold: 30, electricity: -6, index: 'military', raws: [12, 6, 12, 36, 24, 84, 54] as RawBill },
        industrialZone: { gold: 22, electricity: -5, index: 'industry', raws: [18, 18, 30, 36, 42, 30, 36] as RawBill },
        powerPlant: { gold: 22, electricity: 10, index: 'electricity', raws: [12, 6, 18, 30, 90, 36, 30] as RawBill },
      } as Record<BuildingId, { gold: number; electricity: number; index: IndexId; raws: RawBill }>,
      'gold, électricité (+ produit / − consomme), matières C/Co/B/F/Ch/Cu/P',
      ['infrastructure'],
    ),
    perLaw: r({ min: 1, max: 25 }, 'bâtiments d’un type par loi', ['infrastructure', 'parliament']),
    indexBonusMax: r({ health: 0.5, education: 0.25, industry: 0.25, military: 0.2 }, 'à l’indice 10, électricité pleine', ['infrastructure']),
    ranking: r('deciles', 'indices = rang en dixièmes des régions jouables', ['infrastructure'], 'verified', 'Un indice dépend du nombre de bâtiments des autres régions : il ne se calcule pas à partir de ses seuls bâtiments.'),
    capacity: r({ baseWorkers: 40, energyPerWorker: 1500, workersPerIndustryPoint: 10 }, 'travailleurs = 40 + 10 × industrie × électricité / 10', ['infrastructure'], 'verified', 'Le Book écrit « industry × electricity ÷ 10 » mais donne 140 à 10/10 et « 10 travailleurs par point » : la formule retenue retombe sur l’exemple.'),
    cityScore: r('floor-average-of-5', 'moyenne des cinq indices arrondie à l’inférieur', ['infrastructure']),
  },

  ideologies: {
    effects: r(
      { nationalism: { damage: 0.1 }, socialism: { work: 0.15 }, liberalism: { training: -0.15 }, conservatism: { regen: 0.25 } } as Record<IdeologyId, Partial<Record<'damage' | 'work' | 'training' | 'regen', number>>>,
      'bonus à plat dans toutes les régions de l’État',
      ['infrastructure', 'parliament', 'formula-reference'],
    ),
    changeCooldownDays: r(30, 'jours avant de changer', ['parliament']),
  },

  warehouse: {
    rentCoef: r(15, 'gold × n² / 7 jours', ['warehouse']),
    maxLevel: r(10, 'niveau', ['warehouse']),
    days: r(7, 'jours', ['warehouse']),
    capacityLevel1: r(base.p2.warehouse.value.capacityLevel1, 'unités par niveau', ['warehouse']),
    endBuyback: r(0.5, '× prix moyen global 7 jours (30 sinon)', ['warehouse', 'minor-updates']),
    listingHours: r(72, 'heures de vie d’une annonce', ['warehouse']),
  },

  travel: {
    flight: r(base.p2.travel.value, 'minutes', ['travel', 'citizenship']),
    closedBorderCost: r({ grain: 2, oil: 1 }, 'par région possédée et par minute', ['travel', 'parliament']),
    starterTickets: r(3, 'billets T1', ['travel', 'getting-started']),
    citizenshipCooldownDays: r(7, 'jours', ['travel', 'citizenship']),
    maxPermits: r(2, 'permis approuvés', ['travel']),
  },

  contracts: {
    minLevel: r(20, 'niveau (les deux joueurs)', ['contracts', 'leveling']),
    minAccountDays: r(3, 'jours d’ancienneté', ['contracts']),
    perDay: r({ base: 10, premium: 20 }, 'contrats envoyés / jour UTC', ['contracts']),
    courierKm: r([1000, 3000, 6000, 10000], 'bornes de distance (T1..T5)', ['contracts']),
    notaryFees: r([5, 10, 15, 20], 'gold', ['contracts', 'parliament']),
    statelessFee: r(10, 'gold brûlés', ['contracts']),
    maxLines: r(6, 'lignes par côté', ['contracts']),
  },

  war: {
    hours: r({ land: 24, rebellion: 24, landing: 24, assault: 24 }, 'heures', ['war']),
    failedAttackCooldownDays: r(3, 'jours', ['war']),
    devastation: r({ base: 0.1, coef: 0.4 }, 'rasé = 10 % + 40 % × min(1, perdant/gagnant)', ['war']),
    landingHeadStartDivisor: r(2, 'avance d’assaut = ⌊(A − D) / 2⌋', ['war']),
    capitalLossDays: r(30, 'jours', ['war']),
    rebellion: r({ points: 5, supportGold: 50, cooldownDays: 7, shieldDays: 7, newStateCitizens: 5 }, 'jauge, gold brûlés, jours', ['war', 'citizenship']),
  },

  government: {
    salaryBase: r(
      { monarch: 20, leader: 15, president: 10, councilDefense: 10, minister: 5, general: 5 },
      'gold / région possédée / jour, × (0,5 + City Score / 10)',
      ['offices'],
    ),
    governorSalary: r({ base: 5, perCityScore: 1 }, 'gold / jour', ['offices']),
    addressCooldownHours: r(6, 'heures', ['offices']),
    inactivityDays: r(15, 'jours', ['offices', 'citizenship']),
    militaryRuleDays: r(14, 'jours', ['offices', 'parliament']),
    governorProtectionDays: r(7, 'jours', ['offices', 'parliament']),
    heir: r({ minLevel: 10, citizenDays: 14, changeDays: 7 }, 'niveau / jours', ['offices']),
    royalReward: r(0.05, 'part maximale du trésor en or par semaine', ['offices']),
    vetoBlockDays: r(7, 'jours', ['parliament']),
    dictatorshipWins: r({ wins: 3, minGapDays: 7 }, 'présidentielles gagnées d’affilée', ['parliament']),
    monarchyWins: r(5, 'présidentielles gagnées d’affilée', ['parliament']),
    oneParty: r({ lawHours: 12 }, 'heures', ['parliament', 'offices']),
  },

  organizations: {
    foundingGold: r(5000, 'gold du trésor, brûlés', ['organizations']),
    sgTermDays: r(14, 'jours', ['organizations']),
    lists: r({ perMember: 3, max: 15, relistDays: 7 }, 'États', ['organizations']),
    rejoinDays: r(7, 'jours', ['organizations']),
    applicationDays: r(7, 'jours', ['organizations']),
  },

  press: {
    weeklyAward: r({ journalist: 250, newspaper: 500 }, 'gold', ['press']),
    score: r({ like: 3, view: 1 }, 'points', ['press']),
    newspaperCost: r(5, 'gold', ['press']),
    maxEditors: r(5, 'rédacteurs actifs', ['press']),
  },

  liveEvents: {
    maxRewards: r({ gold: 100000, premiumDays: 30 }, 'par contributeur', ['live-events']),
    majorMinShare: r(0.001, 'part de l’objectif', ['live-events']),
    consolation: r(0.5, 'part du gold si ≥ moitié', ['live-events']),
    rawContent: r([10, 20, 35, 60, 100], 'matière par unité T1..T5', ['live-events']),
  },
};

export type Ruleset = typeof U29_2026_12_10;
