import type { Rule, RuleStatus, SourceId } from './types';
import { U29_2026_12_06 } from './u29-2026-12-06';

/**
 * Référentiel U29 — relevé du 9 décembre 2026.
 * Reprend intégralement u29-2026-12-06 et ajoute les règles relues le 9 décembre dans :
 * Formula Reference (màj 2026-12-06), Parties & Elections (2026-12-05), Parliament & Laws (2026-12-05),
 * Minor Updates (2026-12-09). Une seule valeur change : l'arrondi des blocs d'énergie de combat.
 */
const CHECKED = '2026-12-09';

function r<T>(value: T, unit: string, sourceIds: SourceId[], status: RuleStatus = 'verified', note?: string, effectiveFrom = 'U29'): Rule<T> {
  return { value, unit, sourceIds, status, note, effectiveFrom, checkedAt: CHECKED };
}

export const U29_2026_12_09 = {
  ...U29_2026_12_06,
  id: 'u29-2026-12-09',
  publishedAt: '2026-12-09',
  gameVersion: 'Update 29 + correctifs du 6 décembre 2026, Book relu le 9 décembre',

  combat: {
    ...U29_2026_12_06.combat,
    /** Formula Reference 2026-12-06 : toute l'énergie est dépensée, minimum 10, par blocs de 10 arrondis au supérieur. */
    energyBlock: r(
      { size: 10, rounding: 'ceil' as const, minEnergy: 10 },
      'énergie',
      ['formula-reference', 'update-29'],
      'provisional',
      'Formula Reference (màj 6 décembre) : blocs de 10 arrondis au supérieur, minimum 10 énergie. L’annonce U29 parlait de blocs entiers : à confirmer sur une frappe dont l’énergie n’est pas un multiple de 10.',
    ),
    damage: r({ base: 5, coef: 300, strengthRef: 300, exp: 0.9 }, 'dégâts / arme', ['formula-reference', 'update-29']),
    tierMultiplier: r([1, 1.5, 2, 2.5, 3], '× (T1..T5)', ['formula-reference']),
    militaryIndexBonus: r({ coef: 0.2 }, '0,20 × (militaire/10) × (électricité/10) × couronne', ['formula-reference']),
    nationalismBonus: r(0.1, 'bonus additif', ['formula-reference', 'politics']),
    forwardCommandMax: r(0.08, 'bonus additif max', ['formula-reference', 'convoys']),
    capitalLossFactor: r(0.9, '× pendant 30 jours après perte de la capitale', ['formula-reference']),
    roll: r({ swing: 0.1, critChance: 0.05, critMultiplier: 1.5 }, 'tirage par frappe', ['formula-reference']),
    xpPer10: r(20, 'XP / 10 énergie', ['formula-reference', 'leveling']),
    heavyBlock: r(40, 'énergie par bloc (navires, drones)', ['formula-reference', 'war'], 'verified', 'Blocs entiers uniquement, minimum 40 ; chaque unité compte pour 4 armes de son tier.'),
    heavyWeaponEquivalent: r(4, 'armes par navire / drone', ['formula-reference']),
  },

  energy: {
    ...U29_2026_12_06.energy,
    regenPerMinute: r(1, 'énergie / minute', ['formula-reference']),
    foodEnergy: r([10, 20, 30, 40, 50], 'énergie / unité (T1..T5)', ['formula-reference']),
    foodDailyUnits: r({ base: 10, premium: 20 }, 'unités / jour UTC', ['formula-reference']),
    drinkCooldownMinutes: r(10, 'minutes entre deux usages', ['formula-reference']),
    goldenHourRegenMultiplier: r(2, '× régénération pendant l’Heure dorée', ['formula-reference']),
    conservatismRegen: r(0.25, 'part de régénération', ['formula-reference', 'politics']),
    regenStacking: r(
      'additive',
      'convention',
      ['formula-reference', 'theory'],
      'provisional',
      'Indice de santé, conservatisme et hôpital de campagne s’additionnent ; la formule de l’indice de santé (page Theory) n’est pas reprise : saisis ta part régionale.',
    ),
  },

  production: {
    skill: r({ eco: 0.02, edu: 0.015, level: 0.005, cap: 99 }, 'Mskill = 1 + 99b/(99+b)', ['formula-reference']),
    rawCompanyPerLevel: r(0.01, 'm_RAW = 1 + 0,01 (niveau − 1)', ['formula-reference']),
    mfgPerLevel: r(0.02, 'm_MFG = rendement du tier × (1 + 0,02 (niveau − 1))', ['formula-reference']),
    tierYield: r([1, 0.8, 0.65, 0.5, 0.4], 'rendement T1..T5', ['formula-reference']),
    rawYield: r(0.9, 'y_raw des producteurs de matières premières', ['formula-reference']),
    industry: r({ coef: 0.25, socialism: 0.15, workshopMax: 0.1 }, 'm_industry', ['formula-reference']),
    crown: r([1.3, 1.2, 1.1], 'couronne des 3 premières villes', ['formula-reference']),
    pioneer: r(
      { full: 1.1, fullUpTo: 10, goneAt: 20 },
      'm_pioneer',
      ['formula-reference', 'minor-updates'],
      'provisional',
      'Correctif du 6 décembre : plein jusqu’à 10 actifs, disparu à 20. La forme exacte de la décroissance n’est pas documentée : saisis le facteur affiché en jeu entre 10 et 20 actifs.',
    ),
    crowdMin: r(0.5, 'm_crowd minimum (réserve régionale vide)', ['formula-reference'], 'provisional', 'Valeur entre 0,5 et 1 sous la moitié de la réserve : forme exacte non documentée, à saisir.'),
    fatigue: r(
      { F: 10000, K: 5000, premiumF: 12500, premiumK: 6250 },
      'E_eff = F + K ln(1 + (E−F)/K) au-delà de F',
      ['formula-reference', 'minor-updates'],
      'conflict',
      'Formula Reference (6 décembre) décrit une courbe logarithmique ; le correctif du 9 novembre décrivait des paliers (×0,75 puis ×0,5). La courbe la plus récente est retenue.',
    ),
    capitalLossFactor: r(0.9, '× pendant 30 jours', ['formula-reference']),
    rawPerUnit: r([10, 20, 35, 60, 100], 'matière première par unité manufacturée (T1..T5)', ['formula-reference']),
    ticketOilPerUnit: r([25, 50, 90, 150, 250], 'pétrole par billet (T1..T5)', ['formula-reference']),
    lightIndustryRaws: r({ first: 5, second: 5 }, 'matières par composant', ['formula-reference'], 'provisional', 'Les deux matières de chaque composant ne sont pas listées dans Formula Reference.'),
    workXpPer10: r(4, 'XP / 10 énergie', ['formula-reference']),
  },

  companies: {
    upgrade: r({ goldPerLevel: 15, burnCoef: 18, burnExp: 1.5 }, '15n gold ; burn = round(18 (n−1)^1,5)', ['formula-reference', 'companies']),
    upgradeExp: r(null, 'EXP entreprise requise', ['formula-reference'], 'unknown', 'Formula Reference mentionne « l’EXP que le niveau exige » sans la chiffrer.'),
    productStore: r({ raw: 2000, factory: 3000 }, 'unités × niveau', ['formula-reference', 'minor-updates'], 'verified', undefined, 'U29 + correctif 2026-12-06'),
    factoryRawStore: r([18000, 22500, 27000, 31500, 36000], 'unités × niveau (T1..T5)', ['formula-reference', 'minor-updates'], 'verified', undefined, 'U29 + correctif 2026-12-06'),
    inputLine: r(6000, 'unités × niveau par ligne d’input', ['formula-reference']),
  },

  market: {
    tax: r({ rounding: 'floor' as const, minMoneyTax: 0.01, minRate: 0, maxRate: 0.5 }, 'taxe = floor(montant × taux)', ['formula-reference']),
    frontierLevy: r(0.1, 'taux sans pays', ['formula-reference']),
  },

  politics: {
    partyFounding: r({ minLevel: 10, gold: 50 }, 'niveau / gold', ['politics']),
    cycleDays: r(14, 'jours entre deux scrutins législatifs', ['politics']),
    firstBallotDelayHours: r(72, 'premier minuit UTC au moins 72 h après la création de l’État', ['politics']),
    ballotHours: r(24, 'heures', ['politics']),
    presidentialDelayHours: r(24, 'heures après la clôture du scrutin législatif', ['politics']),
    noParliamentRetryDays: r(3, 'jours après clôture si personne n’a voté et pas encore de parlement', ['politics']),
    voter: r({ minLevel: 5, citizenDays: 3 }, 'niveau / jours de citoyenneté', ['politics']),
    seatMethod: r('largest-remainder', 'méthode', ['politics']),
    seatSizes: r([20, 40, 60], 'sièges', ['politics', 'parliament']),
    thresholds: r([0, 0.03, 0.05], 'seuil électoral', ['politics', 'parliament']),
    ties: r('more-votes-then-older-party', 'égalité au dernier siège', ['politics']),
    lawHours: r(24, 'heures de vote', ['parliament']),
    earlyElectionCooldownDays: r(7, 'jours après la clôture du dernier scrutin législatif', ['parliament']),
  },
};

export type Ruleset = typeof U29_2026_12_09;
