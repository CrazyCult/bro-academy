'use client';

import { tr } from '@/lib/tr';
import Link from 'next/link';
import { fmtGold, fmtInt } from '@/lib/formatting';
import { goal, type GoalResult } from '@/lib/formulas/gold';
import { getTool, toolHref } from '@/lib/tools/registry';
import { CalculatorShell } from '../shared/CalculatorShell';
import { InputSection, NumericField } from '../shared/fields';
import { MetricGrid, Notice, ResultMetric } from '../shared/results';
import type { ToolDef } from '../shared/types';
import { applyFields } from '../shared/types';

import { GOAL_DEFAULTS, goalSchema, type GoalUi } from './goal-shared';

function Inputs({ value: v, onChange }: { value: GoalUi; onChange: (n: GoalUi) => void }) {
  const set = (p: Partial<GoalUi>) => onChange({ ...v, ...p });
  const training = getTool('entrainement');
  const budget = getTool('budget-or');
  return (
    <>
      <InputSection title={tr("Objectif")}>
        <NumericField name="goal" label={tr("Montant visé")} unit="gold" value={v.goal} onChange={(x) => set({ goal: x ?? 0 })}
          help={training ? <>{tr("Coût d’entraînement importable depuis")} <Link className="underline" href={toolHref(training.id)}>{tr("Entraînement")}</Link> {tr("(« Financer cet objectif »).")}</> : undefined} />
        <NumericField name="reserve" label={tr("Réserve actuelle")} unit="gold" value={v.reserve} onChange={(x) => set({ reserve: x ?? 0 })} />
        <NumericField name="keep" label={tr("Réserve minimale à conserver")} unit="gold" value={v.keep} onChange={(x) => set({ keep: x ?? 0 })} help="Gold que tu ne veux pas dépenser." />
        <NumericField name="netPerDay" label={tr("Revenu net par jour")} unit="gold/j" optional value={v.netPerDay} onChange={(netPerDay) => set({ netPerDay })}
          help={budget ? <>{tr("À estimer avec")} <Link className="underline" href={toolHref(budget.id)}>{tr("Revenus en or")}</Link> {tr("(« Utiliser ce revenu net »).")}</> : undefined} />
      </InputSection>
    </>
  );
}

function Results({ r: calc, input: i }: { r: { result: GoalResult }; input: GoalUi }) {
  const r = calc.result;
  const pct = r.needed > 0 ? Math.min(1, i.reserve / r.needed) : 1;
  return (
    <>
      <MetricGrid cols={3}>
        <div className="col-span-2 sm:col-span-3">
          <ResultMetric size="primary" tone={r.covered ? 'positive' : 'accent'} label={tr("Délai théorique")} value={r.days === null ? null : fmtInt(r.days)} unit={r.days === 1 ? 'jour' : 'jours'} testId="goal-days"
            sub={r.covered ? 'Réserve suffisante dès maintenant' : r.days === null ? 'Non calculable avec ces entrées' : `à ${fmtGold(i.netPerDay ?? 0)} gold nets par jour`} />
        </div>
        <ResultMetric label={tr("Or manquant")} value={fmtGold(r.shortfall)} unit="gold" tone={r.shortfall > 0 ? 'danger' : 'positive'} />
        <ResultMetric label={tr("Besoin total")} value={fmtGold(r.needed)} unit="gold" sub="objectif + réserve conservée" />
        <ResultMetric label={tr("Réserve actuelle")} value={fmtGold(i.reserve)} unit="gold" />
      </MetricGrid>
      <div>
        <div className="mb-1.5 flex justify-between text-[13px]">
          <span className="label">{tr("Couverture du besoin")}</span>
          <span className="num text-muted">{Math.round(pct * 100)} %</span>
        </div>
        <div className="h-3 overflow-hidden rounded" style={{ background: 'var(--surface-raised)' }} role="img" aria-label={tr(`${Math.round(pct * 100)} % du besoin couvert`)}>
          <div className="h-full rounded" style={{ width: `${pct * 100}%`, background: r.covered ? 'var(--positive)' : 'var(--accent-solid)' }} />
        </div>
      </div>
      {i.netPerDay !== null && i.netPerDay <= 0 && !r.covered ? <Notice tone="warning">{tr("Revenu net nul ou négatif : l’objectif n’est pas atteignable sans changer d’hypothèse.")}</Notice> : null}
    </>
  );
}

export const goalDef: ToolDef<GoalUi, GoalResult> = {
  meta: getTool('financer-objectif')!,
  schema: goalSchema,
  defaults: GOAL_DEFAULTS,
  exampleNote: 'Objectif = coût de Force 58 → 100 ; réserve et revenu fictifs, à remplacer.',
  compute: (rules, i) => goal(rules, i),
  Inputs,
  Results,
  formula: ['manque = max(0, objectif + réserve conservée − réserve actuelle)', 'délai = ceil(manque / revenu net par jour)   si revenu > 0'].join('\n'),
  profile: (p, i) => applyFields(i, [['reserve', 'réserve actuelle', p.gold]]),
  compare: (r) => [
    { id: 'shortfall', label: 'Or manquant', value: r.shortfall, format: fmtGold, unit: 'gold', kind: 'cost' },
    { id: 'days', label: 'Délai théorique', value: r.days, format: fmtInt, unit: 'jours', kind: 'time' },
  ],
  copy: (r, i) => ({
    inputs: `objectif ${fmtGold(i.goal)} gold, réserve ${fmtGold(i.reserve)}, à conserver ${fmtGold(i.keep)}, revenu net ${i.netPerDay === null ? 'non renseigné' : fmtGold(i.netPerDay) + ' gold/j'}`,
    outputs: `manque ${fmtGold(r.shortfall)} gold, délai ${r.days === null ? 'non calculable' : `${r.days} jours`}`,
  }),
  summary: (r) => `Or manquant ${fmtGold(r.shortfall)}, délai ${r.days === null ? 'non calculable' : `${r.days} jours`}.`,
  labels: { reserve: 'réserve', goal: 'objectif', keep: 'réserve conservée', netPerDay: 'revenu net' },
};

export default function GoalTool(props: { context: 'sheet' | 'standalone'; syncUrl: boolean }) {
  return <CalculatorShell def={goalDef} {...props} />;
}
