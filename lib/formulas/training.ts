import type { SkillId } from '@/lib/rules/types';
import { SKILL_LABELS, type Ruleset } from '@/lib/rules/u29-2026-12-06';
import { Check, fail, ok, UI_LIMITS, UI_LIMIT_NOTE } from './result';

export type Reductions = {
  /** Bonus Éducation régional effectif, fraction (0–0,25). */
  regional: number;
  liberalism: boolean;
  /** Niveau d'académie de convoi (0–10). */
  academyLevel: number;
  premium: boolean;
};

export const NO_REDUCTIONS: Reductions = { regional: 0, liberalism: false, academyLevel: 0, premium: false };

/** Coût d'un entraînement de a à z : somme des points visés (a+1..z). */
export function trainingCost(rs: Ruleset, from: number, to: number): number {
  return (rs.training.costPerTargetPoint.value * (to * (to + 1) - from * (from + 1))) / 2;
}

export function baseSeconds(rs: Ruleset, targetPoint: number, education: number): number {
  const { coef, exp, eduFactor, minSeconds } = rs.training.baseTime.value;
  return Math.max(minSeconds, Math.round((coef * Math.pow(targetPoint, exp)) / (1 + eduFactor * education)));
}

export function reductionTotal(rs: Ruleset, r: Reductions): number {
  const red = rs.training.reductions;
  return r.regional + (r.liberalism ? red.liberalism.value : 0) + r.academyLevel * red.academyPerLevel.value + (r.premium ? red.premium.value : 0);
}

export function reductionFactor(rs: Ruleset, r: Reductions): number {
  return Math.max(rs.training.minFactor.value, 1 - reductionTotal(rs, r));
}

export function finalSeconds(rs: Ruleset, base: number, factor: number): number {
  return Math.max(rs.training.baseTime.value.minSeconds, Math.round(base * factor));
}

export type TrainingStep = {
  point: number;
  cost: number;
  education: number;
  baseSeconds: number;
  seconds: number;
  cumSeconds: number;
  cumCost: number;
};

/**
 * Simule les étapes d'un entraînement. Si la compétence est l'Éducation,
 * chaque étape utilise l'Éducation avant cette étape (Partie A §7).
 * `factorAt(i, startSeconds)` permet d'appliquer une réduction limitée dans le temps (académie).
 */
export function simulateSteps(
  rs: Ruleset,
  skill: SkillId,
  from: number,
  to: number,
  education: number,
  factorAt: (stepIndex: number, startSeconds: number) => number,
): TrainingStep[] {
  const steps: TrainingStep[] = [];
  let cum = 0;
  let cumCost = 0;
  for (let p = from + 1; p <= to; p++) {
    const edu = skill === 'education' ? p - 1 : education;
    const b = baseSeconds(rs, p, edu);
    const s = finalSeconds(rs, b, factorAt(steps.length, cum));
    cum += s;
    cumCost += rs.training.costPerTargetPoint.value * p;
    steps.push({ point: p, cost: rs.training.costPerTargetPoint.value * p, education: edu, baseSeconds: b, seconds: s, cumSeconds: cum, cumCost });
  }
  return steps;
}

export type TrainingInput = {
  skill: SkillId;
  from: number;
  to: number;
  education: number;
  reductions: Reductions;
  /** Réserve d'or facultative. */
  gold: number | null;
  /** Mode planning : fenêtre de disponibilité quotidienne (heures locales). */
  planning: { enabled: boolean; startHour: number; windowStart: number; windowEnd: number };
};

export type TrainingResult = {
  points: number;
  cost: number;
  baseSecondsTotal: number;
  seconds: number;
  secondsNoBonus: number;
  savedSeconds: number;
  reduction: number;
  factor: number;
  goldMissing: number | null;
  steps: TrainingStep[];
  eduComparison: { education: number; seconds: number }[] | null;
  planning: { seconds: number; idleSeconds: number } | null;
};

export function validateReductions(c: Check, rs: Ruleset, r: Reductions) {
  const max = rs.training.reductions.regionalMax.value;
  c.num('regional', 'Bonus régional', r.regional, 0, max);
  c.int('academyLevel', 'Niveau d’académie', r.academyLevel, 0, rs.convoys.maxLevel.value);
}

export function training(rs: Ruleset, i: TrainingInput) {
  const c = new Check();
  c.int('from', 'Valeur actuelle', i.from, 0, UI_LIMITS.skillMax);
  c.int('to', 'Cible', i.to, 0, UI_LIMITS.skillMax);
  if (i.skill !== 'education') c.int('education', 'Éducation actuelle', i.education, 0, UI_LIMITS.skillMax);
  validateReductions(c, rs, i.reductions);
  c.optNum('gold', 'Réserve d’or', i.gold, 0);
  if (i.planning.enabled) {
    c.int('startHour', 'Heure de départ', i.planning.startHour, 0, 23);
    c.int('windowStart', 'Début de disponibilité', i.planning.windowStart, 0, 23);
    c.int('windowEnd', 'Fin de disponibilité', i.planning.windowEnd, 1, 24);
    if (!c.failed && i.planning.windowEnd <= i.planning.windowStart) c.add('La fin de disponibilité doit être après le début.', 'windowEnd');
  }
  if (c.failed) return fail<TrainingResult>(c.errors);
  if (i.to < i.from) {
    return fail<TrainingResult>([{ field: 'to', message: `La cible (${i.to}) est inférieure à la valeur actuelle (${i.from}).` }]);
  }

  const education = i.skill === 'education' ? i.from : i.education;
  const factor = reductionFactor(rs, i.reductions);
  const steps = simulateSteps(rs, i.skill, i.from, i.to, education, () => factor);
  const plain = simulateSteps(rs, i.skill, i.from, i.to, education, () => 1);
  const seconds = steps.at(-1)?.cumSeconds ?? 0;
  const secondsNoBonus = plain.at(-1)?.cumSeconds ?? 0;
  const cost = trainingCost(rs, i.from, i.to);

  let eduComparison: TrainingResult['eduComparison'] = null;
  if (i.skill !== 'education') {
    const values = [...new Set([0, 25, 50, 75, 100, i.education])].sort((a, b) => a - b);
    eduComparison = values.map((e) => ({
      education: e,
      seconds: simulateSteps(rs, i.skill, i.from, i.to, e, () => factor).at(-1)?.cumSeconds ?? 0,
    }));
  }

  let planning: TrainingResult['planning'] = null;
  if (i.planning.enabled) planning = planWindow(steps.map((s) => s.seconds), i.planning);

  const assumptions = [
    'Coût = somme des points visés ; aucun coût d’énergie.',
    'Une seule compétence progresse à la fois ; durée théorique continue, relance immédiate.',
    i.skill === 'education'
      ? 'Éducation entraînée : chaque étape utilise l’Éducation avant cette étape.'
      : `Éducation constante à ${i.education} pendant tout l’entraînement.`,
    `Réductions cumulées : ${(reductionTotal(rs, i.reductions) * 100).toFixed(1).replace('.', ',')} % (facteur ${factor.toFixed(3).replace('.', ',')}, plancher ${rs.training.minFactor.value.toString().replace('.', ',')}).`,
  ];
  if (i.planning.enabled) {
    assumptions.push('Planning : une étape qui se termine hors de la fenêtre attend le début de la fenêtre suivante. Journées de 24 h (changement d’heure ignoré).');
  }
  const warnings = [rs.training.roundingAfterReductions.note ?? ''].filter(Boolean);
  if (i.reductions.regional > 0) warnings.push('Bonus régional saisi manuellement : vérifie la valeur effective en jeu.');
  if (i.to >= UI_LIMITS.skillMax) warnings.push(UI_LIMIT_NOTE);

  return ok(
    rs,
    {
      points: i.to - i.from,
      cost,
      baseSecondsTotal: plain.reduce((a, s) => a + s.baseSeconds, 0),
      seconds,
      secondsNoBonus,
      savedSeconds: secondsNoBonus - seconds,
      reduction: reductionTotal(rs, i.reductions),
      factor,
      goldMissing: i.gold === null ? null : Math.max(0, cost - i.gold),
      steps,
      eduComparison,
      planning,
    },
    {
      sourceIds: ['leveling', 'stats', 'formula-reference', 'update-29', 'convoys'],
      status: 'exact-model',
      assumptions,
      warnings,
    },
  );
}

/**
 * Planning avec fenêtre de disponibilité quotidienne : le joueur relance
 * immédiatement pendant la fenêtre ; une étape terminée hors fenêtre attend.
 * Retourne la durée totale (en secondes) depuis l'heure de départ.
 */
export function planWindow(
  stepSeconds: number[],
  p: { startHour: number; windowStart: number; windowEnd: number },
): { seconds: number; idleSeconds: number } {
  const DAY = 86400;
  const ws = p.windowStart * 3600;
  const we = p.windowEnd * 3600;
  let t = p.startHour * 3600;
  const t0 = t;
  let idle = 0;
  const nextAvailable = (x: number) => {
    const day = Math.floor(x / DAY);
    const tod = x - day * DAY;
    if (tod >= ws && tod < we) return x;
    if (tod < ws) return day * DAY + ws;
    return (day + 1) * DAY + ws;
  };
  for (const s of stepSeconds) {
    const start = nextAvailable(t);
    idle += start - t;
    t = start + s;
  }
  return { seconds: t - t0, idleSeconds: idle };
}

/* ---------- Planificateur multi-compétences (Partie A §7 B) ---------- */

export type SkillTriple = Record<SkillId, number>;

export type MultiInput = {
  current: SkillTriple;
  target: SkillTriple;
  order: SkillId[];
  reductions: Reductions;
  playerLevel: number | null;
};

export type Segment = {
  skill: SkillId;
  from: number;
  to: number;
  cost: number;
  seconds: number;
  startSeconds: number;
  endSeconds: number;
  bAfter: number;
};

export type OrderResult = {
  order: SkillId[];
  segments: Segment[];
  cost: number;
  seconds: number;
  reachedAt: Record<SkillId, number>;
};

export type MultiResult = {
  chosen: OrderResult;
  orders: OrderResult[];
  bBefore: number;
  bAfter: number;
};

export const ALL_ORDERS: SkillId[][] = [
  ['education', 'strength', 'economy'],
  ['education', 'economy', 'strength'],
  ['strength', 'education', 'economy'],
  ['strength', 'economy', 'education'],
  ['economy', 'education', 'strength'],
  ['economy', 'strength', 'education'],
];

export function orderKey(o: SkillId[]): string {
  return o.join('>');
}

export function orderLabel(o: SkillId[]): string {
  return o.map((s) => SKILL_LABELS[s]).join(' → ');
}

/** Contribution des compétences (et du niveau si connu) au paramètre b de production, en points. */
export function productiveB(rs: Ruleset, edu: number, eco: number, level: number | null): number {
  const s = rs.skills;
  return (
    100 *
    (s.productiveBonusPerEconomy.value * eco +
      s.productiveBonusPerEducation.value * edu +
      (level !== null ? s.productiveBonusPerLevel.value * (level - 1) : 0))
  );
}

function runOrder(rs: Ruleset, i: MultiInput, order: SkillId[]): OrderResult {
  const factor = reductionFactor(rs, i.reductions);
  const state: SkillTriple = { ...i.current };
  const segments: Segment[] = [];
  let t = 0;
  let cost = 0;
  const reachedAt: Record<SkillId, number> = { strength: 0, education: 0, economy: 0 };
  for (const sk of order) {
    const from = state[sk];
    const to = i.target[sk];
    if (to <= from) {
      reachedAt[sk] = 0;
      continue;
    }
    const steps = simulateSteps(rs, sk, from, to, state.education, () => factor);
    const secs = steps.at(-1)?.cumSeconds ?? 0;
    const c = trainingCost(rs, from, to);
    state[sk] = to;
    segments.push({
      skill: sk,
      from,
      to,
      cost: c,
      seconds: secs,
      startSeconds: t,
      endSeconds: t + secs,
      bAfter: productiveB(rs, state.education, state.economy, i.playerLevel),
    });
    t += secs;
    cost += c;
    reachedAt[sk] = t;
  }
  return { order, segments, cost, seconds: t, reachedAt };
}

export function multiPlan(rs: Ruleset, i: MultiInput) {
  const c = new Check();
  for (const sk of ['strength', 'education', 'economy'] as SkillId[]) {
    c.int(`current.${sk}`, `${SKILL_LABELS[sk]} actuelle`, i.current[sk], 0, UI_LIMITS.skillMax);
    c.int(`target.${sk}`, `${SKILL_LABELS[sk]} cible`, i.target[sk], 0, UI_LIMITS.skillMax);
  }
  validateReductions(c, rs, i.reductions);
  c.optInt('playerLevel', 'Niveau joueur', i.playerLevel, 1, UI_LIMITS.levelMax);
  if (c.failed) return fail<MultiResult>(c.errors);
  for (const sk of ['strength', 'education', 'economy'] as SkillId[]) {
    if (i.target[sk] < i.current[sk]) {
      c.add(`${SKILL_LABELS[sk]} : la cible est inférieure à la valeur actuelle.`, `target.${sk}`);
    }
  }
  if (c.failed) return fail<MultiResult>(c.errors);

  const orders = ALL_ORDERS.map((o) => runOrder(rs, i, o));
  const chosen = orders.find((o) => orderKey(o.order) === orderKey(i.order)) ?? runOrder(rs, i, i.order);
  return ok(
    rs,
    {
      chosen,
      orders,
      bBefore: productiveB(rs, i.current.education, i.current.economy, i.playerLevel),
      bAfter: productiveB(rs, i.target.education, i.target.economy, i.playerLevel),
    },
    {
      sourceIds: ['leveling', 'stats', 'formula-reference', 'update-29'],
      assumptions: [
        'Le coût total ne dépend pas de l’ordre ; seule la durée change, via l’Éducation.',
        'Chaque compétence est entraînée en un bloc, de sa valeur actuelle à sa cible.',
        'Relance immédiate entre les étapes, réductions constantes sur tout le plan.',
        'Bonus productif : contribution au paramètre b (points), pas une hausse directe de la production.',
      ],
      warnings: [rs.training.roundingAfterReductions.note ?? ''].filter(Boolean),
    },
  );
}
