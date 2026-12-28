import type { Rule, RuleStatus, SourceId } from './types';
import { U29_2026_12_10 } from './u29-2026-12-10';

/**
 * Référentiel U29 — relevé du 28 décembre 2026.
 * Reprend u29-2026-12-10 et applique les correctifs des 19, 23, 26 et 28 décembre (Minor updates),
 * recoupés avec Formula Reference, War & the Front, Live Events et Companies (màj 26 décembre),
 * Leveling & Training, Daily Systems, Energy & Work et The Press (màj 24 décembre).
 * Notes de lecture : docs/book/minor-updates-2026-12.md.
 */
const CHECKED = '2026-12-28';
const FIX_1226 = 'U29 + correctif 2026-12-26';

function r<T>(value: T, unit: string, sourceIds: SourceId[], status: RuleStatus = 'verified', note?: string, effectiveFrom = FIX_1226): Rule<T> {
  return { value, unit, sourceIds, status, note, effectiveFrom, checkedAt: CHECKED };
}

const base = U29_2026_12_10;

const WORK_XP = r(
  { low: 4, high: 2, highFrom: 16 },
  'XP / 10 énergie de travail (niveaux 1–15, puis dès le niveau 16)',
  ['minor-updates', 'leveling', 'energy', 'formula-reference'],
  'verified',
  'Le niveau au début du poste décide.',
);

export const U29_2026_12_28 = {
  ...base,
  id: 'u29-2026-12-28',
  publishedAt: '2026-12-28',
  gameVersion: 'Update 29 + correctifs jusqu’au 28 décembre 2026',

  progression: {
    ...base.progression,
    xpPer10Work: WORK_XP,
    /** XP par 10 énergie de frappe : voir combat.xpPer10 (selon l'unité et le tier). */
    xpPer10Combat: r({ min: 20, max: 33 }, 'XP / 10 énergie de combat, selon l’équipement', ['minor-updates', 'leveling']),
  },

  combat: {
    ...base.combat,
    xpPer10: r(
      { weapons: [20, 22.5, 25, 27.5, 30], heavy: [22, 24.75, 27.5, 30.25, 33] },
      'XP / 10 énergie (T1..T5), armes puis drones et navires',
      ['minor-updates', 'formula-reference', 'war', 'leveling'],
    ),
    heavyBlock: r(40, 'énergie par bloc (navires, drones)', ['formula-reference', 'war'], 'verified', 'Blocs entiers uniquement, minimum 40.', 'U29'),
    heavyWeaponEquivalent: r(4.4, 'armes par navire / drone (dégâts)', ['minor-updates', 'formula-reference', 'war'], 'verified', 'La matière contenue reste celle de 4 armes du même tier.'),
    /** Contenu en matière d'un drone ou d'un navire, en armes du même tier (inchangé). */
    heavyRawEquivalent: r(4, 'armes par navire / drone (matière)', ['war', 'companies'], 'verified', undefined, 'U29'),
  },

  production: { ...base.production, workXpPer10: WORK_XP },

  daily: {
    ...base.daily,
    weekly: r(
      { warGoldPerLevel: 5, warMinGold: 50, warBars: 10, rotating: 2, rotatingGold: 50, bonus: 150, bonusPremium: 200 },
      'gold / semaine (lundi 00:00 UTC)',
      ['daily', 'minor-updates'],
      'verified',
      'Le bonus s’ajoute aux récompenses des trois missions. Gold seulement, aucune XP.',
    ),
  },

  warPrizes: {
    goldPer10kRaws: r(5, 'gold / 10 000 matières brûlées', ['war', 'minor-updates']),
    warEnd: r({ shares: [0.5, 0.3, 0.2], minStrikersPerSide: 5, minRaws: 100000 }, 'parts du Top 3, les deux camps confondus', ['war', 'minor-updates']),
    weekly: r([0.4, 0.25, 0.15, 0.1, 0.1], 'parts du Top 5 de la semaine', ['war', 'minor-updates']),
  },

  press: {
    ...base.press,
    tip: r({ gold: 10, authorShare: 5, ownerShare: 5, minLevel: 10, minAccountDays: 7 }, 'gold, niveau, jours', ['press', 'minor-updates']),
    cooldownMinutes: r(60, 'minutes entre deux articles', ['press', 'minor-updates']),
  },
};

export type Ruleset = typeof U29_2026_12_28;
export type { BuildingId, IndexId, IdeologyId, ComponentId } from './u29-2026-12-10';
