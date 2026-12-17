'use client';

import { tr } from '@/lib/tr';
import { z } from 'zod';
import { fmtDateTime, fmtDuration, fmtGold, fmtInt, fmtNum, fmtPct } from '@/lib/formatting';
import { training, type TrainingResult } from '@/lib/formulas/training';
import { TRAINING_DEFAULTS, type TrainingUi } from './defaults';
import { activeRuleset as rs } from '@/lib/rules/registry';
import { SKILL_LABELS } from '@/lib/rules/u29-2026-12-06';
import { getTool } from '@/lib/tools/registry';
import { CalculatorShell } from '../shared/CalculatorShell';
import { BarList, ChartPanel, LineChart } from '../shared/charts';
import { AdvancedOptions, InputSection, NumericField, Segmented, TextField, ToggleField } from '../shared/fields';
import { Disclosure, MetricGrid, ResultMetric } from '../shared/results';
import type { ToolDef } from '../shared/types';
import { goalFrom } from '../shared-defaults';
import { applyFields } from '../shared/types';
import { reductionsSchema, ReductionFields, reductionsSummary, countReductions } from './reductions';

export type { TrainingUi };

const skillSchema = z.enum(['strength', 'education', 'economy']);

export const trainingSchema: z.ZodType<TrainingUi> = z.object({
  skill: skillSchema,
  from: z.number(),
  to: z.number(),
  education: z.number(),
  reductions: reductionsSchema,
  gold: z.number().nullable(),
  planning: z.object({ enabled: z.boolean(), startHour: z.number(), windowStart: z.number(), windowEnd: z.number() }),
  startDate: z.string().max(10),
});


function endMs(i: TrainingUi, seconds: number): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(i.startDate)) return null;
  const [y, m, d] = i.startDate.split('-').map(Number);
  const start = new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1, i.planning.enabled ? i.planning.startHour : 0, 0, 0).getTime();
  return start + seconds * 1000;
}

function Inputs({ value: v, onChange }: { value: TrainingUi; onChange: (n: TrainingUi) => void }) {
  const set = (p: Partial<TrainingUi>) => onChange({ ...v, ...p });
  const isEdu = v.skill === 'education';
  return (
    <>
      <InputSection title={tr("Essentiels")}>
        <Segmented
          name="skill"
          label={tr("Compétence")}
          className="sm:col-span-2"
          value={v.skill}
          options={(['strength', 'education', 'economy'] as const).map((s) => ({ value: s, label: SKILL_LABELS[s] }))}
          onChange={(skill) => set({ skill })}
        />
        <NumericField name="from" label={tr("Valeur actuelle")} unit="pts" integer value={v.from} onChange={(x) => set({ from: x ?? 0 })} />
        <NumericField name="to" label={tr("Cible")} unit="pts" integer value={v.to} onChange={(x) => set({ to: x ?? 0 })} slider={{ min: 0, max: 300 }} />
        {isEdu ? (
          <p className="meta sm:col-span-2">
            Éducation entraînée : chaque étape utilise l’Éducation atteinte avant cette étape (de {v.from} à {Math.max(v.from, v.to - 1)}).
          </p>
        ) : (
          <NumericField name="education" label={tr("Éducation actuelle")} unit="pts" integer value={v.education} onChange={(x) => set({ education: x ?? 0 })} help="Constante pendant l’entraînement d’une autre compétence." />
        )}
        <ToggleField
          name="premium"
          label={`Premium (−${fmtNum(rs.training.reductions.premium.value * 100, 0)} % de durée)`}
          checked={v.reductions.premium}
          onChange={(premium) => set({ reductions: { ...v.reductions, premium } })}
          className="self-end"
        />
      </InputSection>

      <AdvancedOptions title={tr("Bonus régionaux et académie")} active={countReductions({ ...v.reductions, premium: false })} summary={reductionsSummary({ ...v.reductions, premium: false })}>
        <ReductionFields value={v.reductions} onChange={(reductions) => set({ reductions })} />
      </AdvancedOptions>

      <AdvancedOptions
        title={tr("Réserve d’or et planning")}
        active={(v.gold !== null ? 1 : 0) + (v.planning.enabled ? 1 : 0) + (v.startDate ? 1 : 0)}
        summary={[v.gold !== null ? `réserve ${fmtGold(v.gold)} gold` : '', v.planning.enabled ? `disponible ${v.planning.windowStart} h–${v.planning.windowEnd} h` : '', v.startDate ? `départ le ${v.startDate}` : ''].filter(Boolean).join(' · ')}
      >
        <NumericField name="gold" label={tr("Gold disponible")} unit="gold" optional value={v.gold} onChange={(gold) => set({ gold })} />
        <TextField name="startDate" type="date" label={tr("Date de départ (facultative)")} value={v.startDate} onChange={(startDate) => set({ startDate })} help="Pour afficher une date de fin dans ton fuseau horaire." />
        <ToggleField
          name="planning"
          className="sm:col-span-2"
          label={tr("Mode planning : je relance seulement quand je suis connecté")}
          checked={v.planning.enabled}
          onChange={(enabled) => set({ planning: { ...v.planning, enabled } })}
          help="Le site ne lance aucun entraînement : il estime l’effet de tes heures de présence."
        />
        {v.planning.enabled ? (
          <>
            <NumericField name="startHour" label={tr("Heure de départ")} unit="h" integer value={v.planning.startHour} onChange={(x) => set({ planning: { ...v.planning, startHour: x ?? 0 } })} />
            <div className="grid grid-cols-2 gap-3">
              <NumericField name="windowStart" label={tr("Présent de")} unit="h" integer value={v.planning.windowStart} onChange={(x) => set({ planning: { ...v.planning, windowStart: x ?? 0 } })} />
              <NumericField name="windowEnd" label={tr("à")} unit="h" integer value={v.planning.windowEnd} onChange={(x) => set({ planning: { ...v.planning, windowEnd: x ?? 0 } })} />
            </div>
          </>
        ) : null}
      </AdvancedOptions>
    </>
  );
}

function Results({ r: calc, input: i }: { r: { result: TrainingResult }; input: TrainingUi }) {
  const r = calc.result;
  const end = endMs(i, r.planning ? r.planning.seconds : r.seconds);
  const points = [{ x: i.from, y: 0 }, ...r.steps.map((s) => ({ x: s.point, y: s.cumCost }))];
  return (
    <>
      <MetricGrid cols={3}>
        <div className="col-span-2 sm:col-span-3">
          <ResultMetric size="primary" tone="accent" label={tr("Coût total")} value={fmtGold(r.cost)} unit="gold" testId="training-cost"
            sub={`${tr(SKILL_LABELS[i.skill])} ${i.from} → ${i.to}`} />
        </div>
        <ResultMetric label={tr("Entraînements")} value={fmtInt(r.points)} unit={r.points > 1 ? tr('étapes') : tr('étape')} testId="training-steps" />
        <ResultMetric label={tr("Durée théorique continue")} value={fmtDuration(r.seconds)} testId="training-duration"
          sub={r.savedSeconds > 0 ? `−${fmtDuration(r.savedSeconds)} grâce aux bonus` : 'Sans réduction'} />
        <ResultMetric
          label={tr("Gold manquant")}
          value={r.goldMissing === null ? null : fmtGold(r.goldMissing)}
          unit="gold"
          tone={r.goldMissing ? 'danger' : 'positive'}
          sub={r.goldMissing === null ? 'Renseigne ta réserve dans les options' : r.goldMissing === 0 ? 'Réserve suffisante' : undefined}
        />
        {r.planning ? (
          <ResultMetric label={tr("Avec tes heures de présence")} value={fmtDuration(r.planning.seconds)} sub={`dont ${fmtDuration(r.planning.idleSeconds)} d’attente hors connexion`} />
        ) : null}
        {end !== null ? <ResultMetric size="small" label={tr("Fin estimée (heure locale)")} value={fmtDateTime(end)} sub={r.planning ? tr('selon le planning') : tr('relance immédiate')} /> : null}
        {r.reduction > 0 ? <ResultMetric size="small" label={tr("Réduction de durée appliquée")} value={fmtPct(1 - r.factor)} sub={`facteur ${fmtNum(r.factor, 3)}`} /> : null}
      </MetricGrid>

      {r.steps.length > 1 ? (
        <ChartPanel
          title={tr("Coût cumulé jusqu’à la cible")}
          unit="gold"
          table={<StepsTable r={r} limit={12} />}
        >
          <LineChart points={points} xLabel={`${tr(SKILL_LABELS[i.skill])} atteinte`} yLabel="gold cumulés" formatX={(n) => fmtInt(n)} formatY={(n) => fmtInt(n)} marker={points.at(-1)} />
        </ChartPanel>
      ) : null}

      {r.eduComparison && r.points > 0 ? (
        <ChartPanel
          title={tr("Durée selon l’Éducation (mêmes bonus)")}
          unit="durée"
          table={
            <table className="tbl">
              <thead><tr><th>{tr("Éducation")}</th><th className="n">{tr("Durée")}</th></tr></thead>
              <tbody>
                {r.eduComparison.map((e) => (
                  <tr key={e.education}><td>{e.education}{e.education === i.education ? tr(' (actuelle)') : ''}</td><td className="n">{fmtDuration(e.seconds)}</td></tr>
                ))}
              </tbody>
            </table>
          }
        >
          <BarList
            bars={r.eduComparison.map((e) => ({
              label: `${tr('Éducation')} ${e.education}${e.education === i.education ? tr(' · actuelle') : ''}`,
              value: e.seconds,
              display: fmtDuration(e.seconds),
              highlight: e.education === i.education,
            }))}
          />
        </ChartPanel>
      ) : null}

      {r.steps.length ? (
        <Disclosure title={`Détail des ${r.steps.length} étapes`} meta="temps de base et final par point">
          <StepsTable r={r} />
        </Disclosure>
      ) : null}
    </>
  );
}

function StepsTable({ r, limit }: { r: TrainingResult; limit?: number }) {
  const rows = limit && r.steps.length > limit ? [...r.steps.slice(0, limit - 1), r.steps.at(-1)!] : r.steps;
  return (
    <div className="scroll-x max-h-[420px] overflow-y-auto">
      <table className="tbl">
        <thead>
          <tr>
            <th className="n">{tr("Point visé")}</th>
            <th className="n">{tr("Coût")}</th>
            <th className="n">{tr("Éducation")}</th>
            <th className="n">{tr("Base")}</th>
            <th className="n">{tr("Final")}</th>
            <th className="n">{tr("Cumul")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((s, k) => (
            <tr key={s.point}>
              <td className="n">{limit && k === rows.length - 1 && rows.length < r.steps.length ? '… ' : ''}{s.point}</td>
              <td className="n">{fmtGold(s.cost)}</td>
              <td className="n">{s.education}</td>
              <td className="n">{fmtInt(s.baseSeconds)} s</td>
              <td className="n">{fmtInt(s.seconds)} s</td>
              <td className="n">{fmtDuration(s.cumSeconds)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}


export const trainingDef: ToolDef<TrainingUi, TrainingResult> = {
  meta: getTool('entrainement')!,
  schema: trainingSchema,
  defaults: TRAINING_DEFAULTS,
  exampleNote: 'Force 58 → 100 avec 50 d’Éducation : cas de référence du cahier des charges.',
  compute: (rules, i) => training(rules, i),
  Inputs,
  Results,
  formula: [
    'coût(a → z) = (z(z+1) − a(a+1)) / 2                 [gold]',
    'base(n, édu) = max(1, round(0,2894 × n^2,5 / (1 + 0,01 × édu)))   [s]',
    'final = max(1, round(base × max(0,1 ; 1 − réductions)))           [s]',
  ].join('\n'),
  profile: (p, i) => {
    const current = i.skill === 'strength' ? p.strength : i.skill === 'education' ? p.education : p.economy;
    return applyFields(i, [
      ['from', 'valeur actuelle', current],
      ['to', 'cible', current === null ? null : Math.max(i.to, current)],
      ['education', 'Éducation', p.education],
      ['reductions.premium', 'Premium', p.premium],
      ['gold', 'réserve d’or', p.gold],
    ]);
  },
  transfers: [
    {
      to: 'financer-objectif',
      label: 'Financer cet entraînement',
      hint: 'Envoie le coût total comme objectif, avec ta réserve si elle est saisie.',
      build: (r, i) => (r.cost > 0 ? goalFrom({ goal: r.cost, reserve: i.gold ?? 0 }) : null),
    },
  ],
  compare: (r) => [
    { id: 'cost', label: 'Coût d’entraînement', value: r.cost, format: fmtGold, unit: 'gold', kind: 'cost' },
    { id: 'steps', label: 'Entraînements', value: r.points, format: fmtInt, kind: 'count' },
    { id: 'duration', label: 'Durée théorique', value: r.seconds, format: fmtDuration, kind: 'time' },
    { id: 'missing', label: 'Gold manquant', value: r.goldMissing, format: fmtGold, unit: 'gold', kind: 'cost' },
    ...(r.planning ? [{ id: 'planning', label: 'Durée avec présence', value: r.planning.seconds, format: fmtDuration, kind: 'time' as const }] : []),
  ],
  copy: (r, i) => ({
    inputs: `${tr(SKILL_LABELS[i.skill])} ${i.from} → ${i.to}${i.skill !== 'education' ? `, ${tr('Éducation')} ${i.education}` : ''}, ${reductionsSummary(i.reductions) || tr('aucun bonus')}`,
    outputs: `${fmtGold(r.cost)} gold, ${r.points} entraînements, ${fmtDuration(r.seconds)}${r.goldMissing ? `, manque ${fmtGold(r.goldMissing)} gold` : ''}`,
  }),
  summary: (r) => `Coût total ${fmtGold(r.cost)} gold, ${r.points} entraînements, durée ${fmtDuration(r.seconds)}.`,
  labels: {
    skill: 'compétence', from: 'valeur actuelle', to: 'cible', education: 'Éducation',
    'reductions.premium': 'Premium', 'reductions.regional': 'bonus régional', 'reductions.liberalism': 'libéralisme',
    'reductions.academyLevel': 'académie', gold: 'réserve d’or', startDate: 'date de départ',
    'planning.enabled': 'mode planning', 'planning.startHour': 'heure de départ', 'planning.windowStart': 'début de présence', 'planning.windowEnd': 'fin de présence',
  },
};

export default function TrainingTool(props: { context: 'sheet' | 'standalone'; syncUrl: boolean }) {
  return <CalculatorShell def={trainingDef} {...props} />;
}
