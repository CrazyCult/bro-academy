'use client';

import { tr } from '@/lib/tr';
import { z } from 'zod';
import { fmtDuration, fmtInt, fmtNum } from '@/lib/formatting';
import { IDEOLOGY_LABELS, ideologyCompare, type IdeologyInput, type IdeologyResult } from '@/lib/formulas/industry';
import { getTool } from '@/lib/tools/registry';
import { CalculatorShell } from '../shared/CalculatorShell';
import { AdvancedOptions, InputSection, NumericField, SelectField } from '../shared/fields';
import { MetricGrid, Notice, ResultMetric } from '../shared/results';
import type { ToolDef } from '../shared/types';

const schema: z.ZodType<IdeologyInput> = z.object({
  industry: z.number(), electricity: z.number(), crown: z.number(), workshopLevel: z.number(), baseUnits: z.number(), trainingSeconds: z.number(),
  trainingCut: z.number(), regenBonus: z.number(), damageBonus: z.number(), baseDamage: z.number(),
});
const DEFAULTS: IdeologyInput = { industry: 5, electricity: 10, crown: 1, workshopLevel: 0, baseUnits: 50, trainingSeconds: 28800, trainingCut: 0, regenBonus: 0, damageBonus: 0, baseDamage: 15000 };

function Inputs({ value: v, onChange }: { value: IdeologyInput; onChange: (n: IdeologyInput) => void }) {
  const set = (p: Partial<IdeologyInput>) => onChange({ ...v, ...p });
  const other = (v.trainingCut > 0 ? 1 : 0) + (v.regenBonus > 0 ? 1 : 0) + (v.damageBonus > 0 ? 1 : 0) + (v.workshopLevel > 0 ? 1 : 0);
  return (
    <>
      <InputSection title={tr("Ta situation, sans idéologie")}>
        <NumericField name="baseUnits" label={tr("Unités d’un poste")} value={v.baseUnits} onChange={(x) => set({ baseUnits: x ?? 0 })} />
        <NumericField name="baseDamage" label={tr("Dégâts d’une frappe")} value={v.baseDamage} onChange={(x) => set({ baseDamage: x ?? 0 })} help="Avec tes autres bonus." />
        <NumericField name="trainingSeconds" label={tr("Entraînement avant réductions")} unit="s" integer value={v.trainingSeconds} onChange={(x) => set({ trainingSeconds: x ?? 0 })} help="28 800 s = 8 h." />
      </InputSection>
      <InputSection title={tr("Région de travail")} cols={3}>
        <NumericField name="industry" label={tr("Indice industrie")} value={v.industry} onChange={(x) => set({ industry: x ?? 0 })} />
        <NumericField name="electricity" label={tr("Électricité")} value={v.electricity} onChange={(x) => set({ electricity: x ?? 0 })} />
        <SelectField name="crown" label={tr("Couronne")} value={String(v.crown)} options={[{ value: '1', label: 'Aucune' }, { value: '1.3', label: '×1,3' }, { value: '1.2', label: '×1,2' }, { value: '1.1', label: '×1,1' }]} onChange={(c) => set({ crown: Number(c) })} />
      </InputSection>
      <AdvancedOptions title={tr("Autres bonus déjà acquis")} active={other}>
        <NumericField name="workshopLevel" label={tr("Atelier mobile")} unit="niveau" integer value={v.workshopLevel} onChange={(x) => set({ workshopLevel: x ?? 0 })} />
        <NumericField name="trainingCut" label={tr("Autres réductions d’entraînement")} unit="%" scale={100} value={v.trainingCut} onChange={(x) => set({ trainingCut: x ?? 0 })} />
        <NumericField name="regenBonus" label={tr("Autres bonus de régénération")} unit="%" scale={100} value={v.regenBonus} onChange={(x) => set({ regenBonus: x ?? 0 })} />
        <NumericField name="damageBonus" label={tr("Bonus de frappe déjà inclus")} unit="%" scale={100} value={v.damageBonus} onChange={(x) => set({ damageBonus: x ?? 0 })} />
      </AdvancedOptions>
    </>
  );
}

function Results({ r: calc }: { r: { result: IdeologyResult }; input: IdeologyInput }) {
  const r = calc.result;
  const base = r.rows[0]!;
  const pct = (a: number, b: number) => (b === 0 ? '—' : `${a >= b ? '+' : '−'}${fmtNum((Math.abs(a - b) / b) * 100, 1)} %`);
  return (
    <>
      <MetricGrid cols={2}>
        <ResultMetric label={tr("Facteur industriel de la région")} value={`×${fmtNum(r.mIndustry, 3)}`} sub="le socialisme ajoute +0,15 à ce facteur" testId="ideology-mindustry" />
        <ResultMetric label={tr("Régénération sans idéologie")} value={fmtNum(base.regenPerHour, 0)} unit="énergie / h" />
      </MetricGrid>
      <div className="scroll-x rounded-xl border border-line">
        <table className="tbl">
          <thead><tr><th>{tr("Idéologie")}</th><th className="n">{tr("Unités / poste")}</th><th className="n">{tr("Entraînement")}</th><th className="n">{tr("Régénération / h")}</th><th className="n">{tr("Dégâts / frappe")}</th></tr></thead>
          <tbody>
            {r.rows.map((x) => (
              <tr key={x.id}>
                <td>{tr(IDEOLOGY_LABELS[x.id])}</td>
                <td className="n">{fmtNum(x.units, 2)}{x.id !== 'none' && x.units !== base.units ? <span className="meta block">{pct(x.units, base.units)}</span> : null}</td>
                <td className="n">{fmtDuration(x.trainingSeconds)}{x.id !== 'none' && x.trainingSeconds !== base.trainingSeconds ? <span className="meta block">{pct(x.trainingSeconds, base.trainingSeconds)}</span> : null}</td>
                <td className="n">{fmtNum(x.regenPerHour, 0)}{x.id !== 'none' && x.regenPerHour !== base.regenPerHour ? <span className="meta block">{pct(x.regenPerHour, base.regenPerHour)}</span> : null}</td>
                <td className="n">{fmtInt(x.damage)}{x.id !== 'none' && x.damage !== base.damage ? <span className="meta block">{pct(x.damage, base.damage)}</span> : null}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Notice tone="info">{tr("Une idéologie s’applique à toutes les régions de l’État et ne se change que 30 jours après son adoption : choisis selon ce que fait la majorité des citoyens.")}</Notice>
    </>
  );
}

export const ideologyDef: ToolDef<IdeologyInput, IdeologyResult> = {
  meta: getTool('ideologies')!,
  schema,
  defaults: DEFAULTS,
  exampleNote: 'Exemple : région à 5 d’industrie et 10 d’électricité, poste de 50 unités, entraînement de 8 h, frappe de 15 000.',
  compute: (rules, i) => ideologyCompare(rules, i),
  Inputs,
  Results,
  formula: ['Nationalisme +0,10 au bonus de frappe', 'Socialisme +0,15 au facteur industriel', 'Libéralisme −0,15 au temps d’entraînement (plancher 1/10)', 'Conservatisme +0,25 à la régénération'].join('\n'),
  compare: (r) => r.rows.slice(1).map((x) => ({ id: `u-${x.id}`, label: `${tr('Unités')} (${tr(IDEOLOGY_LABELS[x.id])})`, value: x.units, format: (n: number) => fmtNum(n, 2), kind: 'gain' as const })),
  copy: (r) => ({ inputs: `facteur industriel ×${fmtNum(r.mIndustry, 3)}`, outputs: r.rows.map((x) => `${tr(IDEOLOGY_LABELS[x.id])} ${fmtNum(x.units, 1)} u.`).join(' ; ') }),
  summary: () => 'Comparaison des quatre idéologies.',
  labels: { industry: 'industrie', electricity: 'électricité', crown: 'couronne', workshopLevel: 'atelier', baseUnits: 'unités', trainingSeconds: 'entraînement', trainingCut: 'réductions', regenBonus: 'régénération', damageBonus: 'bonus de frappe', baseDamage: 'dégâts' },
};

export default function IdeologyTool(props: { context: 'sheet' | 'standalone'; syncUrl: boolean }) {
  return <CalculatorShell def={ideologyDef} {...props} />;
}
