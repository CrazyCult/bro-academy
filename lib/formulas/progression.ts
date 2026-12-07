import type { Ruleset } from '@/lib/rules/u29-2026-12-06';
import { Check, fail, ok, UI_LIMITS, UI_LIMIT_NOTE } from './result';

/** Seuil d'XP cumulée pour atteindre le niveau n (n ≥ 1). */
export function xpThreshold(rs: Ruleset, level: number): number {
  const { coef, exp } = rs.progression.xpThreshold.value;
  if (level <= 1) return 0;
  return Math.floor(coef * Math.pow(level - 1, exp));
}

/** Niveau correspondant à une XP cumulée (plus grand n tel que seuil(n) ≤ xp). */
export function levelFromXp(rs: Ruleset, xp: number): number {
  let n = 1;
  while (n < UI_LIMITS.levelMax && xpThreshold(rs, n + 1) <= xp) n++;
  return n;
}

export function energyMax(rs: Ruleset, level: number): number {
  const { base, perLevel, cap } = rs.progression.energyMax.value;
  return Math.min(cap, base + perLevel * (level - 1));
}

/** Niveau à partir duquel l'énergie maximale n'augmente plus. */
export function energyCapLevel(rs: Ruleset): number {
  const { base, perLevel, cap } = rs.progression.energyMax.value;
  return 1 + Math.ceil((cap - base) / perLevel);
}

/** Gold des récompenses de niveau pour passer de `from` à `to` (niveaux from+1..to). */
export function levelRewardsGold(rs: Ruleset, from: number, to: number): number {
  let g = 0;
  for (let n = from + 1; n <= to; n++) g += rs.progression.levelRewardPerLevel.value * n;
  return g;
}

export type XpInput = {
  mode: 'total' | 'level';
  totalXp: number | null;
  level: number | null;
  xpInLevel: number | null;
  targetLevel: number;
  /** Part de l'énergie consacrée au travail (0–100). Le reste va au combat. */
  workShare: number;
  /** Part de l'énergie dépensée pendant l'Heure dorée (0–100). */
  goldenShare: number;
  missionsPerDay: number;
  resupplyPerDay: number;
  /** Budget quotidien d'énergie, facultatif, pour une prévision en jours. */
  dailyEnergy: number | null;
};

export type XpResult = {
  currentLevel: number;
  currentTotalXp: number;
  xpInLevel: number;
  levelSpan: number;
  targetThreshold: number;
  remainingXp: number;
  xpPer10: number;
  energyNeeded: number;
  fixedDailyXp: number;
  levelGold: number;
  energyMaxNow: number;
  energyMaxTarget: number;
  daily: { xpPerDay: number; days: number | null } | null;
  milestones: { level: number; threshold: number; remaining: number }[];
};

export function xpPlan(rs: Ruleset, i: XpInput) {
  const c = new Check();
  let total = 0;
  if (i.mode === 'total') {
    if (c.int('totalXp', 'XP totale', i.totalXp, 0)) total = i.totalXp as number;
  } else {
    const lvlOk = c.int('level', 'Niveau actuel', i.level, 1, UI_LIMITS.levelMax);
    const inOk = c.int('xpInLevel', 'XP dans le niveau', i.xpInLevel, 0);
    if (lvlOk && inOk) {
      const lvl = i.level as number;
      const span = xpThreshold(rs, lvl + 1) - xpThreshold(rs, lvl);
      if ((i.xpInLevel as number) >= span) {
        c.add(`XP dans le niveau : doit être inférieure à ${span} (écart entre les niveaux ${lvl} et ${lvl + 1}).`, 'xpInLevel');
      } else total = xpThreshold(rs, lvl) + (i.xpInLevel as number);
    }
  }
  c.int('targetLevel', 'Niveau cible', i.targetLevel, 1, UI_LIMITS.levelMax);
  c.num('workShare', 'Part travail', i.workShare, 0, 100);
  c.num('goldenShare', 'Part en Heure dorée', i.goldenShare, 0, 100);
  c.int('missionsPerDay', 'Missions par jour', i.missionsPerDay, 0, rs.daily.missionsPerDay.value);
  c.int('resupplyPerDay', 'Ravitaillement', i.resupplyPerDay, 0, 1);
  c.optInt('dailyEnergy', 'Énergie par jour', i.dailyEnergy, 1);
  if (c.failed) return fail<XpResult>(c.errors);

  const currentLevel = levelFromXp(rs, total);
  if (i.targetLevel < currentLevel) {
    return fail<XpResult>([
      { field: 'targetLevel', message: `Le niveau cible (${i.targetLevel}) est inférieur au niveau actuel (${currentLevel}).` },
    ]);
  }
  const targetThreshold = xpThreshold(rs, i.targetLevel);
  const remainingXp = Math.max(0, targetThreshold - total);

  const g = rs.progression.goldenHourMultiplier.value;
  const golden = i.goldenShare / 100;
  const work = i.workShare / 100;
  const base10 = work * rs.progression.xpPer10Work.value + (1 - work) * rs.progression.xpPer10Combat.value;
  const xpPer10 = base10 * (1 - golden + golden * g);
  const energyNeeded = xpPer10 > 0 ? Math.ceil(remainingXp / xpPer10) * 10 : 0;
  const fixedDailyXp = i.missionsPerDay * rs.progression.xpPerMission.value + i.resupplyPerDay * rs.progression.xpPerResupply.value;

  let daily: XpResult['daily'] = null;
  if (i.dailyEnergy !== null) {
    const xpPerDay = Math.floor(i.dailyEnergy / 10) * xpPer10 + fixedDailyXp;
    daily = { xpPerDay, days: remainingXp === 0 ? 0 : xpPerDay > 0 ? Math.ceil(remainingXp / xpPerDay) : null };
  }

  const milestones: XpResult['milestones'] = [];
  for (let n = currentLevel + 1; n <= i.targetLevel && milestones.length < 400; n++) {
    const t = xpThreshold(rs, n);
    milestones.push({ level: n, threshold: t, remaining: Math.max(0, t - total) });
  }

  const warnings: string[] = [];
  if (daily && daily.days === null) warnings.push('Aucune XP quotidienne avec ces hypothèses : délai non calculable.');
  if (i.targetLevel >= UI_LIMITS.levelMax) warnings.push(UI_LIMIT_NOTE);

  const result: XpResult = {
    currentLevel,
    currentTotalXp: total,
    xpInLevel: total - xpThreshold(rs, currentLevel),
    levelSpan: xpThreshold(rs, currentLevel + 1) - xpThreshold(rs, currentLevel),
    targetThreshold,
    remainingXp,
    xpPer10,
    energyNeeded,
    fixedDailyXp,
    levelGold: levelRewardsGold(rs, currentLevel, i.targetLevel),
    energyMaxNow: energyMax(rs, currentLevel),
    energyMaxTarget: energyMax(rs, i.targetLevel),
    daily,
    milestones,
  };

  return ok(rs, result, {
    sourceIds: ['leveling', 'formula-reference', 'daily'],
    assumptions: [
      `Seuil cumulé : floor(${rs.progression.xpThreshold.value.coef} × (n−1)^${rs.progression.xpThreshold.value.exp}).`,
      `${rs.progression.xpPer10Work.value} XP / 10 énergie de travail, ${rs.progression.xpPer10Combat.value} XP / 10 énergie de combat, ×${g} pendant l’Heure dorée.`,
      'Missions et ravitaillement : gains fixes, non doublés pendant l’Heure dorée.',
      'Énergie théorique hors gains fixes, par tranches entières de 10.',
    ],
    warnings,
  });
}
