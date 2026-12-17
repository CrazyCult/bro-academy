'use client';

import { tr } from '@/lib/tr';
import { z } from 'zod';
import { fmtDuration, fmtGold, fmtNum } from '@/lib/formatting';
import { ALL_ORDERS, NO_REDUCTIONS, multiPlan, orderKey, orderLabel, type MultiInput, type MultiResult, type OrderResult } from '@/lib/formulas/training';
import type { SkillId } from '@/lib/rules/types';
import { SKILL_LABELS } from '@/lib/rules/u29-2026-12-06';
import { getTool } from '@/lib/tools/registry';
import { CalculatorShell } from '../shared/CalculatorShell';
import { BarList, ChartPanel } from '../shared/charts';
import { AdvancedOptions, InputSection, NumericField, SelectField } from '../shared/fields';
import { Disclosure, MetricGrid, ResultMetric } from '../shared/results';
import type { ToolDef } from '../shared/types';
import { applyFields } from '../shared/types';
import { goalFrom } from '../shared-defaults';
import { ReductionFields, countReductions, reductionsSchema, reductionsSummary } from './reductions';

type Objective = 'end' | 'strength' | 'economy' | 'education';
export type PlanUi = MultiInput & { objective: Objective };

const SKILLS: SkillId[] = ['strength', 'education', 'economy'];
const triple = z.object({ strength: z.number(), education: z.number(), economy: z.number() });

const schema: z.ZodType<PlanUi> = z.object({
  current: triple,
  target: triple,
  order: z.array(z.enum(['strength', 'education', 'economy'])).length(3),
  reductions: reductionsSchema,
  playerLevel: z.number().nullable(),
  objective: z.enum(['end', 'strength', 'economy', 'education']),
});

const DEFAULTS: PlanUi = {
  current: { strength: 58, education: 30, economy: 20 },
  target: { strength: 100, education: 60, economy: 40 },
  order: ['education', 'strength', 'economy'],
  reductions: { ...NO_REDUCTIONS },
  playerLevel: null,
  objective: 'end',
};

const OBJECTIVES: { value: Objective; label: string }[] = [
  { value: 'end', label: 'Tout terminer le plus tôt' },
  { value: 'strength', label: 'Atteindre la Force cible le plus tôt' },
  { value: 'economy', label: 'Atteindre l’Économie cible le plus tôt' },
  { value: 'education', label: 'Atteindre l’Éducation cible le plus tôt' },
];

const SKILL_COLOR: Record<SkillId, string> = {
  strength: 'var(--cat-militaire)',
  education: 'var(--cat-progression)',
  economy: 'var(--cat-economie)',
};

function objectiveTime(o: OrderResult, obj: Objective): number {
  return obj === 'end' ? o.seconds : o.reachedAt[obj];
}

function Inputs({ value: v, onChange }: { value: PlanUi; onChange: (n: PlanUi) => void }) {
  const set = (p: Partial<PlanUi>) => onChange({ ...v, ...p });
  return (
    <>
      <InputSection title={tr("Compétences : actuelles → cibles")} cols={1}>
        {SKILLS.map((s) => (
          <div key={s} className="grid grid-cols-2 gap-3">
            <NumericField name={`current.${s}`} label={tr(`${SKILL_LABELS[s]} actuelle`)} unit="pts" integer value={v.current[s]} onChange={(x) => set({ current: { ...v.current, [s]: x ?? 0 } })} />
            <NumericField name={`target.${s}`} label={tr(`${SKILL_LABELS[s]} cible`)} unit="pts" integer value={v.target[s]} onChange={(x) => set({ target: { ...v.target, [s]: x ?? 0 } })} />
          </div>
        ))}
      </InputSection>
      <InputSection title={tr("Ordre et objectif")} cols={1}>
        <SelectField
          name="order"
          label={tr("Ordre étudié")}
          value={orderKey(v.order)}
          options={ALL_ORDERS.map((o) => ({ value: orderKey(o), label: orderLabel(o) }))}
          onChange={(k) => set({ order: k.split('>') as SkillId[] })}
        />
        <SelectField name="objective" label={tr("Objectif pour classer les ordres")} value={v.objective} options={OBJECTIVES} onChange={(objective) => set({ objective })} help="Aucun ordre n’est « optimal » sans objectif : le classement dépend de celui-ci." />
      </InputSection>
      <AdvancedOptions title={tr("Réductions de durée et niveau")} active={countReductions(v.reductions) + (v.playerLevel !== null ? 1 : 0)} summary={reductionsSummary(v.reductions)}>
        <ReductionFields value={v.reductions} onChange={(reductions) => set({ reductions })} withPremium />
        <NumericField name="playerLevel" label={tr("Niveau joueur")} integer optional value={v.playerLevel} onChange={(playerLevel) => set({ playerLevel })} help="Ajoute la part du niveau au paramètre b." />
      </AdvancedOptions>
    </>
  );
}

function Results({ r: calc, input: i }: { r: { result: MultiResult }; input: PlanUi }) {
  const r = calc.result;
  const c = r.chosen;
  const best = Math.min(...r.orders.map((o) => objectiveTime(o, i.objective)));
  const objLabel = OBJECTIVES.find((o) => o.value === i.objective)?.label ?? '';
  const max = Math.max(...r.orders.map((o) => o.seconds));
  return (
    <>
      <MetricGrid cols={3}>
        <div className="col-span-2 sm:col-span-3">
          <ResultMetric size="primary" tone="accent" label={tr("Coût global")} value={fmtGold(r.chosen.cost)} unit="gold" sub="Identique quel que soit l’ordre" />
        </div>
        <ResultMetric label={tr("Durée totale (ordre étudié)")} value={fmtDuration(c.seconds)} sub={orderLabel(c.order)} />
        <ResultMetric
          label={tr("Écart avec l’ordre le plus favorable")}
          value={objectiveTime(c, i.objective) === best ? '0' : `+${fmtDuration(objectiveTime(c, i.objective) - best)}`}
          sub={tr(objLabel)}
        />
        <ResultMetric label={tr("Paramètre b (compétences)")} value={`${fmtNum(r.bBefore, 1)} → ${fmtNum(r.bAfter, 1)}`} unit="pts" sub="Contribution au bonus productif" />
      </MetricGrid>

      <ChartPanel
        title={tr("Durée par ordre d’entraînement")}
        unit="durée, segments par compétence"
        table={
          <div className="scroll-x">
            <table className="tbl">
              <thead><tr><th>{tr("Ordre")}</th><th className="n">{tr("Durée totale")}</th><th className="n">{tr("Force atteinte")}</th><th className="n">{tr("Éducation atteinte")}</th><th className="n">{tr("Économie atteinte")}</th></tr></thead>
              <tbody>
                {r.orders.map((o) => (
                  <tr key={orderKey(o.order)}>
                    <td>{orderLabel(o.order)}</td>
                    <td className="n">{fmtDuration(o.seconds)}</td>
                    {SKILLS.map((s) => <td key={s} className="n">{fmtDuration(o.reachedAt[s])}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        }
      >
        <BarList
          max={max}
          bars={r.orders.map((o) => ({
            label: `${orderLabel(o.order)}${orderKey(o.order) === orderKey(i.order) ? ' ●' : ''}`,
            value: o.seconds,
            display: `${fmtDuration(objectiveTime(o, i.objective))}${objectiveTime(o, i.objective) === best ? ' ✓' : ''}`,
            highlight: orderKey(o.order) === orderKey(i.order),
            segments: o.segments.map((s) => ({ value: s.seconds, color: SKILL_COLOR[s.skill], label: tr(SKILL_LABELS[s.skill]) })),
          }))}
        />
        <p className="meta mt-2 flex flex-wrap gap-x-4">
          {SKILLS.map((s) => (
            <span key={s} className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: SKILL_COLOR[s] }} aria-hidden="true" />
              {tr(SKILL_LABELS[s])}
            </span>
          ))}
          <span>{tr("Valeur affichée : ")}{tr(objLabel).toLowerCase()}{tr(" · ✓ plus favorable · ● ordre étudié")}</span>
        </p>
      </ChartPanel>

      <Disclosure title={tr("Séquence de l’ordre étudié")} open meta={orderLabel(c.order)}>
        <div className="scroll-x">
          <table className="tbl">
            <thead><tr><th>{tr("Étape")}</th><th className="n">{tr("Coût")}</th><th className="n">{tr("Durée")}</th><th className="n">{tr("Fin (cumul)")}</th><th className="n">{tr("b après")}</th></tr></thead>
            <tbody>
              {c.segments.length === 0 ? (
                <tr><td colSpan={5} className="meta">{tr("Toutes les cibles sont déjà atteintes.")}</td></tr>
              ) : (
                c.segments.map((s) => (
                  <tr key={s.skill}>
                    <td>{tr(SKILL_LABELS[s.skill])} {s.from} → {s.to}</td>
                    <td className="n">{fmtGold(s.cost)}{tr(" gold")}</td>
                    <td className="n">{fmtDuration(s.seconds)}</td>
                    <td className="n">{fmtDuration(s.endSeconds)}</td>
                    <td className="n">{fmtNum(s.bAfter, 1)}{tr(" pts")}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Disclosure>
    </>
  );
}

export const planDef: ToolDef<PlanUi, MultiResult> = {
  meta: getTool('plan-competences')!,
  schema,
  defaults: DEFAULTS,
  exampleNote: 'Force 58 → 100, Éducation 30 → 60, Économie 20 → 40 : valeurs à remplacer par les tiennes.',
  compute: (rules, i) => multiPlan(rules, i),
  Inputs,
  Results,
  formula: [
    'coût total = Σ coûts par compétence (indépendant de l’ordre)',
    'durée d’une étape = f(point visé, Éducation au moment de l’étape)',
    'b (pts) = 2 × Économie + 1,5 × Éducation (+ 0,5 × (niveau − 1))',
  ].join('\n'),
  profile: (p, i) => applyFields(i, [
    ['current.strength', 'Force actuelle', p.strength],
    ['current.education', 'Éducation actuelle', p.education],
    ['current.economy', 'Économie actuelle', p.economy],
    ['target.strength', 'Force cible', p.strength === null ? null : Math.max(i.target.strength, p.strength)],
    ['target.education', 'Éducation cible', p.education === null ? null : Math.max(i.target.education, p.education)],
    ['target.economy', 'Économie cible', p.economy === null ? null : Math.max(i.target.economy, p.economy)],
    ['reductions.premium', 'Premium', p.premium],
    ['playerLevel', 'niveau joueur', p.level],
  ]),
  transfers: [
    { to: 'financer-objectif', label: 'Financer ce plan', hint: 'Envoie le coût global comme objectif.', build: (r) => (r.chosen.cost > 0 ? goalFrom({ goal: r.chosen.cost }) : null) },
  ],
  compare: (r, i) => [
    { id: 'cost', label: 'Coût global', value: r.chosen.cost, format: fmtGold, unit: 'gold', kind: 'cost' },
    { id: 'duration', label: 'Durée totale', value: r.chosen.seconds, format: fmtDuration, kind: 'time' },
    { id: 'objective', label: 'Temps pour l’objectif', value: objectiveTime(r.chosen, i.objective), format: fmtDuration, kind: 'time' },
    { id: 'b', label: 'Paramètre b final', value: r.bAfter, format: (n) => fmtNum(n, 1), unit: 'pts', kind: 'neutral' },
  ],
  copy: (r, i) => ({
    inputs: SKILLS.map((s) => `${tr(SKILL_LABELS[s])} ${i.current[s]} → ${i.target[s]}`).join(', ') + `, ordre ${orderLabel(i.order)}`,
    outputs: `${fmtGold(r.chosen.cost)} gold, ${fmtDuration(r.chosen.seconds)}`,
  }),
  summary: (r) => `Coût global ${fmtGold(r.chosen.cost)} gold, durée ${fmtDuration(r.chosen.seconds)}.`,
  labels: {
    'current.strength': 'Force actuelle', 'current.education': 'Éducation actuelle', 'current.economy': 'Économie actuelle',
    'target.strength': 'Force cible', 'target.education': 'Éducation cible', 'target.economy': 'Économie cible',
    order: 'ordre', objective: 'objectif', playerLevel: 'niveau joueur',
    'reductions.premium': 'Premium', 'reductions.regional': 'bonus régional', 'reductions.liberalism': 'libéralisme', 'reductions.academyLevel': 'académie',
  },
};

export default function PlanTool(props: { context: 'sheet' | 'standalone'; syncUrl: boolean }) {
  return <CalculatorShell def={planDef} {...props} />;
}
