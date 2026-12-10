'use client';

import { tr } from '@/lib/tr';
import { CheckCircle2, XCircle } from 'lucide-react';
import { z } from 'zod';
import { fmtInt } from '@/lib/formatting';
import { LAW_RULES, majority, type LawRule, type MajorityInput, type MajorityResult } from '@/lib/formulas/politics';
import { getTool } from '@/lib/tools/registry';
import { CalculatorShell } from '../shared/CalculatorShell';
import { InputSection, NumericField, SelectField, ToggleField } from '../shared/fields';
import { MetricGrid, Notice, ResultMetric } from '../shared/results';
import type { ToolDef } from '../shared/types';

const schema: z.ZodType<MajorityInput> = z.object({
  rule: z.enum(['simple', 'two-thirds-cast', 'two-thirds-eligible', 'one-party-simple']),
  seats: z.number(), president: z.boolean(), vacant: z.number(), yes: z.number(), no: z.number(), abstain: z.number(),
});

const DEFAULTS: MajorityInput = { rule: 'simple', seats: 20, president: true, vacant: 0, yes: 9, no: 7, abstain: 2 };

function Inputs({ value: v, onChange }: { value: MajorityInput; onChange: (n: MajorityInput) => void }) {
  const set = (p: Partial<MajorityInput>) => onChange({ ...v, ...p });
  return (
    <>
      <InputSection title={tr("Type de loi")} cols={1}>
        <SelectField name="rule" label={tr("Seuil applicable")} value={v.rule} options={(Object.keys(LAW_RULES) as LawRule[]).map((k) => ({ value: k, label: LAW_RULES[k].label }))} onChange={(rule) => set({ rule })} help={LAW_RULES[v.rule].detail} />
      </InputSection>
      <InputSection title={tr("Votants")}>
        <NumericField name="seats" label={tr("Sièges")} integer value={v.seats} onChange={(x) => set({ seats: x ?? 20 })} help="20, 40 ou 60 selon la loi de taille." />
        <NumericField name="vacant" label={tr("Sièges vacants")} integer value={v.vacant} onChange={(x) => set({ vacant: x ?? 0 })} />
        <ToggleField name="president" label={tr("Le président vote")} checked={v.president} onChange={(president) => set({ president })} className="sm:col-span-2" help="En monarchie constitutionnelle, le monarque vote aussi : compte-le comme un siège." />
      </InputSection>
      <InputSection title={tr("Votes (hypothèse ou décompte en cours)")} cols={3}>
        <NumericField name="yes" label={tr("Oui")} integer value={v.yes} onChange={(x) => set({ yes: x ?? 0 })} />
        <NumericField name="no" label={tr("Non")} integer value={v.no} onChange={(x) => set({ no: x ?? 0 })} />
        <NumericField name="abstain" label={tr("Abstentions")} integer value={v.abstain} onChange={(x) => set({ abstain: x ?? 0 })} />
      </InputSection>
    </>
  );
}

function Results({ r: calc, input: i }: { r: { result: MajorityResult }; input: MajorityInput }) {
  const r = calc.result;
  const Icon = r.passes ? CheckCircle2 : XCircle;
  return (
    <>
      <div className="flex items-center gap-3 rounded-xl border px-4 py-3" style={{ borderColor: r.passes ? 'var(--positive)' : 'var(--danger)' }}>
        <Icon size={28} aria-hidden="true" style={{ color: r.passes ? 'var(--positive)' : 'var(--danger)' }} />
        <div>
          <div className="result-secondary" data-testid="majority-outcome">{r.passes ? tr('Adoptée') : tr('Rejetée')}{tr(" avec ces votes")}</div>
          <div className="meta">{tr(r.explanation)}</div>
        </div>
      </div>
      <MetricGrid cols={3}>
        <ResultMetric label={tr("Oui nécessaires")} value={fmtInt(r.yesNeeded)} sub={`${r.margin >= 0 ? '+' : '−'}${fmtInt(Math.abs(r.margin))} par rapport aux Oui saisis`} tone={r.margin >= 0 ? 'positive' : 'danger'} />
        <ResultMetric label={tr("Votants éligibles")} value={fmtInt(r.voters)} sub={`${tr(`${i.seats - i.vacant} sièges occupés`)}${i.president ? tr(' + président') : ''}`} />
        <ResultMetric label={tr("N’ont pas voté")} value={fmtInt(r.notVoted)} />
      </MetricGrid>
      {r.certain ? (
        <Notice tone="info" title={tr("Issue déjà certaine")}>{tr("Les votants restants ne peuvent plus changer le résultat : ")}{r.certain === 'pass' ? 'adoption' : 'rejet'}{tr(" acquis")}{i.rule === 'simple' ? tr(' ; une loi ordinaire se règle alors sans attendre (sauf lois de délibération).') : '.'}</Notice>
      ) : i.rule === 'two-thirds-cast' ? (
        <Notice tone="info">{tr("Ces lois durent toujours 24 h complètes, même si tout le monde a voté.")}</Notice>
      ) : null}
    </>
  );
}

export const majorityDef: ToolDef<MajorityInput, MajorityResult> = {
  meta: getTool('majorite')!,
  schema,
  defaults: DEFAULTS,
  exampleNote: 'Votes fictifs pour un parlement de 20 sièges avec président.',
  compute: (rules, i) => majority(rules, i),
  Inputs,
  Results,
  formula: ['ordinaire : Oui > Non (abstention neutre, égalité = rejet)', 'deux tiers des exprimés : Oui ≥ 2/3 × (Oui + Non)', 'deux tiers des éligibles : Oui ≥ ⌈2/3 × (sièges occupés + président)⌉'].join('\n'),
  compare: (r) => [
    { id: 'needed', label: 'Oui nécessaires', value: r.yesNeeded, format: fmtInt, kind: 'neutral' },
    { id: 'margin', label: 'Marge', value: r.margin, format: fmtInt, kind: 'gain' },
    { id: 'voters', label: 'Votants éligibles', value: r.voters, format: fmtInt, kind: 'neutral' },
  ],
  copy: (r, i) => ({
    inputs: `${LAW_RULES[i.rule].label}, ${i.seats} sièges (${i.vacant} vacants)${i.president ? tr(' + président') : ''} ; Oui ${i.yes}, Non ${i.no}, Abst. ${i.abstain}`,
    outputs: `${r.passes ? tr('adoptée') : tr('rejetée')} ; ${r.yesNeeded} Oui nécessaires`,
  }),
  summary: (r) => `${r.passes ? 'Adoptée' : 'Rejetée'} ; ${r.yesNeeded} Oui nécessaires.`,
  labels: { rule: 'type de loi', seats: 'sièges', president: 'président', vacant: 'vacants', yes: 'Oui', no: 'Non', abstain: 'abstentions' },
};

export default function MajorityTool(props: { context: 'sheet' | 'standalone'; syncUrl: boolean }) {
  return <CalculatorShell def={majorityDef} {...props} />;
}
