'use client';

import { tr } from '@/lib/tr';
import Link from 'next/link';
import { z } from 'zod';
import { fmtDuration, fmtGold, fmtNum } from '@/lib/formatting';
import { convoyRoi, type RoiResult } from '@/lib/formulas/convoys';
import { ROI_DEFAULTS, type RoiUi } from '../shared-defaults';
import { applyFields } from '../shared/types';
import { activeRuleset as rs } from '@/lib/rules/registry';
import { SKILL_LABELS, STRUCTURE_LABELS, STRUCTURE_ORDER } from '@/lib/rules/u29-2026-12-06';
import { getTool, toolHref } from '@/lib/tools/registry';
import { CalculatorShell } from '../shared/CalculatorShell';
import { InputSection, NumericField, Segmented } from '../shared/fields';
import { MetricGrid, Notice, ResultMetric } from '../shared/results';
import type { ToolDef } from '../shared/types';
import { reductionsSchema, ReductionFields } from '../training/reductions';
import { StructureCard, bonusText } from './shared';

export type { RoiUi };

const schema: z.ZodType<RoiUi> = z.object({
  type: z.enum(['hospital', 'academy', 'workshop', 'command']),
  level: z.number(),
  materialsValue: z.number().nullable(),
  hospital: z.object({ capShare: z.number(), energyValue: z.number().nullable() }),
  academy: z.object({ skill: z.enum(['strength', 'education', 'economy']), from: z.number(), to: z.number(), education: z.number(), reductions: reductionsSchema }),
  workshop: z.object({ units: z.number().nullable(), industryFactor: z.number(), netPrice: z.number().nullable() }),
  command: z.object({ damage: z.number().nullable(), otherBonus: z.number() }),
});

const DEFAULTS: RoiUi = ROI_DEFAULTS;

function fmtUnit(value: number | null, unit: string): string | null {
  if (value === null) return null;
  if (unit === 's') return fmtDuration(value);
  if (unit === 'gold') return fmtGold(value);
  return fmtNum(value, unit === 'énergie' || unit === 'dégâts' || unit === 'unités' ? 1 : 0);
}

function Inputs({ value: v, onChange }: { value: RoiUi; onChange: (n: RoiUi) => void }) {
  const set = (p: Partial<RoiUi>) => onChange({ ...v, ...p });
  const convoyTool = getTool('convoi');
  return (
    <>
      <fieldset className="m-0 min-w-0 border-0 p-0">
        <legend className="micro mb-3 p-0 text-muted">{tr("Structure")}</legend>
        <div className="grid grid-cols-2 gap-2">
          {STRUCTURE_ORDER.map((t) => (
            <StructureCard key={t} type={t} selected={v.type === t} level={v.level} onToggle={() => set({ type: t })} />
          ))}
        </div>
      </fieldset>
      <InputSection title={tr("Coût")}>
        <NumericField name="level" label={tr("Niveau du convoi")} integer value={v.level} onChange={(x) => set({ level: x ?? 1 })} slider={{ min: 1, max: rs.convoys.maxLevel.value }} />
        <NumericField
          name="materialsValue"
          label={tr("Valeur des matériaux")}
          unit="gold"
          optional
          value={v.materialsValue}
          onChange={(materialsValue) => set({ materialsValue })}
          help={convoyTool ? <>{tr("Calculée dans l’outil")} <Link href={toolHref(convoyTool.id)} className="underline">{tr("Convois")}</Link> {tr("(bouton « Amortir »).")}</> : undefined}
        />
      </InputSection>

      {v.type === 'hospital' ? (
        <InputSection title={tr("Usage prévu sur 7 jours")}>
          <NumericField name="capShare" label={tr("Temps passé barre pleine")} unit="%" value={v.hospital.capShare} onChange={(x) => set({ hospital: { ...v.hospital, capShare: x ?? 0 } })} slider={{ min: 0, max: 100, step: 5 }} help="Pendant ce temps, la régénération est perdue." />
          <NumericField name="energyValue" label={tr("Valeur d’une énergie")} unit="gold" optional value={v.hospital.energyValue} onChange={(energyValue) => set({ hospital: { ...v.hospital, energyValue } })} help={`Repère : une boisson achetée coûte ${fmtNum(rs.energy.drinkPrice.value, 2)} gold pour ${rs.energy.drinkEnergy.value} énergie.`} />
        </InputSection>
      ) : null}

      {v.type === 'academy' ? (
        <>
          <InputSection title={tr("Planning d’entraînement comparé")}>
            <Segmented
              name="skill"
              label={tr("Compétence")}
              className="sm:col-span-2"
              value={v.academy.skill}
              options={(['strength', 'education', 'economy'] as const).map((s) => ({ value: s, label: SKILL_LABELS[s] }))}
              onChange={(skill) => set({ academy: { ...v.academy, skill } })}
            />
            <NumericField name="from" label={tr("Valeur actuelle")} integer value={v.academy.from} onChange={(x) => set({ academy: { ...v.academy, from: x ?? 0 } })} />
            <NumericField name="to" label={tr("Cible")} integer value={v.academy.to} onChange={(x) => set({ academy: { ...v.academy, to: x ?? 0 } })} />
            <NumericField name="education" label={tr("Éducation")} integer value={v.academy.education} onChange={(x) => set({ academy: { ...v.academy, education: x ?? 0 } })} />
          </InputSection>
          <InputSection title={tr("Autres réductions (hors académie évaluée)")}>
            <ReductionFields value={{ ...v.academy.reductions }} onChange={(reductions) => set({ academy: { ...v.academy, reductions } })} withPremium />
          </InputSection>
        </>
      ) : null}

      {v.type === 'workshop' ? (
        <InputSection title={tr("Production sur 7 jours")}>
          <NumericField name="units" label={tr("Unités produites sans convoi")} unit="unités" optional value={v.workshop.units} onChange={(units) => set({ workshop: { ...v.workshop, units } })} help="Production prévue sur la période active." />
          <NumericField name="industryFactor" label={tr("Facteur industriel actuel")} value={v.workshop.industryFactor} onChange={(x) => set({ workshop: { ...v.workshop, industryFactor: x ?? 1 } })} help="1 si aucun autre bonus industriel." />
          <NumericField name="netPrice" label={tr("Prix net par unité")} unit="gold" optional value={v.workshop.netPrice} onChange={(netPrice) => set({ workshop: { ...v.workshop, netPrice } })} help="Après taxes et frais." className="sm:col-span-2" />
        </InputSection>
      ) : null}

      {v.type === 'command' ? (
        <InputSection title={tr("Combat sur 7 jours")}>
          <NumericField name="damage" label={tr("Dégâts prévus sans convoi")} unit="dégâts" optional value={v.command.damage} onChange={(damage) => set({ command: { ...v.command, damage } })} />
          <NumericField name="otherBonus" label={tr("Autres bonus de dégâts")} unit="%" value={v.command.otherBonus} onChange={(x) => set({ command: { ...v.command, otherBonus: x ?? 0 } })} help="Bonus militaire régional, nationalisme…" />
        </InputSection>
      ) : null}
    </>
  );
}

function Results({ r: calc, input: i }: { r: { result: RoiResult }; input: RoiUi }) {
  const r = calc.result;
  const main = r.gain[0];
  return (
    <>
      <MetricGrid cols={3}>
        <div className="col-span-2 sm:col-span-3">
          <ResultMetric size="primary" tone="accent" label={main?.label ?? 'Gain'} value={main ? fmtUnit(main.value, main.unit) : null} unit={main && main.unit !== 's' ? main.unit : undefined}
            sub={`${tr(`${STRUCTURE_LABELS[r.type].name} niveau ${i.level}`)} · ${bonusText(r.type, i.level)} · ${tr(`${rs.convoys.bonusDays.value} jours`)}`} />
        </div>
        <ResultMetric label={tr("Frais d’ouverture")} value={fmtGold(r.fee)} unit="gold" />
        <ResultMetric label={tr("Coût des matières")} value={r.materialsValue === null ? null : fmtGold(r.materialsValue)} unit="gold" sub={r.materialsValue === null ? 'à saisir' : undefined} />
        {r.gain[1] ? <ResultMetric label={r.gain[1].label} value={fmtUnit(r.gain[1].value, r.gain[1].unit)} unit={r.gain[1].unit !== 's' ? r.gain[1].unit : undefined} /> : null}
        {r.type === 'hospital' || r.type === 'workshop' ? (
          <ResultMetric
            label={tr("Solde (gain − coût)")}
            value={r.net === null ? null : (r.net >= 0 ? '+' : '−') + fmtGold(Math.abs(r.net))}
            unit="gold"
            tone={r.net === null ? 'neutral' : r.net >= 0 ? 'positive' : 'danger'}
            sub={r.net === null ? tr('Valeur ou coût manquant') : tr('estimation, pas une garantie')}
          />
        ) : null}
      </MetricGrid>

      <div className="scroll-x rounded-xl border border-line">
        <table className="tbl">
          <caption className="sr-only">{tr("Comparaison avec et sans structure")}</caption>
          <thead><tr><th>{tr("Sur la période active")}</th><th className="n">{tr("Sans")}</th><th className="n">{tr("Avec")}</th><th className="n">{tr("Écart")}</th></tr></thead>
          <tbody>
            {r.detail.map((d) => (
              <tr key={d.label}>
                <td>{tr(d.label)}</td>
                <td className="n">{fmtUnit(d.without, d.unit) ?? '—'}</td>
                <td className="n">{fmtUnit(d.with, d.unit) ?? '—'}</td>
                <td className="n">{d.with === null || d.without === null ? '—' : fmtUnit(d.with - d.without, d.unit)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {r.type === 'command' ? <Notice tone="info">{tr("Les dégâts ne sont pas convertis en gold : compare-les à ton objectif militaire.")}</Notice> : null}
      {r.type === 'academy' ? <Notice tone="info">{tr("Gain en temps uniquement. Le coût reste en gold : décide selon ton échéance.")}</Notice> : null}
    </>
  );
}

export const roiDef: ToolDef<RoiUi, RoiResult> = {
  meta: getTool('amortissement-convoi')!,
  schema,
  defaults: DEFAULTS,
  exampleNote: 'Hôpital niveau 10, aucune perte au plafond (scénario de référence, pas une garantie).',
  compute: (rules, i) => convoyRoi(rules, i),
  Inputs,
  Results,
  formula: [
    'Hôpital : énergie + = 7 j × 1 440 min × 1 énergie/min × bonus × (1 − temps au plafond)',
    'Académie : durée(plan sans) − durée(plan avec), réduction limitée aux 7 jours actifs',
    'Atelier : unités × bonus / facteur industriel actuel',
    'Commandement : dégâts × bonus / (1 + autres bonus)',
  ].join('\n'),
  profile: (p, i) => applyFields(i, [
    ['academy.from', 'valeur actuelle (académie)', i.academy.skill === 'strength' ? p.strength : i.academy.skill === 'education' ? p.education : p.economy],
    ['academy.education', 'Éducation', p.education],
    ['academy.reductions.premium', 'Premium', p.premium],
  ]),
  compare: (r) => [
    { id: 'gain', label: r.gain[0]?.label ?? 'Gain', value: r.gain[0]?.value ?? null, format: (n) => fmtUnit(n, r.gain[0]?.unit ?? '') ?? '—', unit: r.gain[0]?.unit === 's' ? undefined : r.gain[0]?.unit, kind: r.gain[0]?.unit === 's' ? 'neutral' : 'gain' },
    { id: 'fee', label: 'Frais d’ouverture', value: r.fee, format: fmtGold, unit: 'gold', kind: 'cost' },
    { id: 'cost', label: 'Coût total', value: r.cost, format: fmtGold, unit: 'gold', kind: 'cost' },
    { id: 'net', label: 'Solde', value: r.net, format: fmtGold, unit: 'gold', kind: 'gain' },
  ],
  copy: (r, i) => ({
    inputs: `${STRUCTURE_LABELS[i.type].name} niveau ${i.level}${i.materialsValue !== null ? `, matériaux ${fmtGold(i.materialsValue)} gold` : ''}`,
    outputs: r.gain.map((g) => `${g.label} ${fmtUnit(g.value, g.unit) ?? '—'}${g.unit !== 's' ? ' ' + g.unit : ''}`).join(' ; ') + ` ; frais ${fmtGold(r.fee)} gold`,
  }),
  summary: (r) => `${r.gain[0]?.label ?? 'Gain'} : ${r.gain[0] ? fmtUnit(r.gain[0].value, r.gain[0].unit) ?? 'inconnu' : 'inconnu'}.`,
  labels: {
    type: 'structure', level: 'niveau', materialsValue: 'valeur des matériaux',
    'hospital.capShare': 'temps au plafond', 'hospital.energyValue': 'valeur d’une énergie',
    'academy.skill': 'compétence', 'academy.from': 'valeur actuelle', 'academy.to': 'cible', 'academy.education': 'Éducation',
    'workshop.units': 'unités produites', 'workshop.industryFactor': 'facteur industriel', 'workshop.netPrice': 'prix net',
    'command.damage': 'dégâts', 'command.otherBonus': 'autres bonus',
  },
};

export default function RoiTool(props: { context: 'sheet' | 'standalone'; syncUrl: boolean }) {
  return <CalculatorShell def={roiDef} {...props} />;
}

