'use client';

import { tr } from '@/lib/tr';
import { z } from 'zod';
import { fmtGold, fmtInt, fmtNum, fmtPct } from '@/lib/formatting';
import { BUILDING_LABELS, BUILDING_ORDER, INDEX_LABELS, infrastructure, type InfraInput, type InfraResult } from '@/lib/formulas/industry';
import { activeRuleset as rs } from '@/lib/rules/registry';
import { MATERIAL_LABELS } from '@/lib/rules/u29-2026-12-06';
import type { BuildingId } from '@/lib/rules/u29-2026-12-10';
import { getTool } from '@/lib/tools/registry';
import { CalculatorShell } from '../shared/CalculatorShell';
import { AdvancedOptions, InputSection, NumericField, SelectField } from '../shared/fields';
import { MetricGrid, Notice, ResultMetric } from '../shared/results';
import type { ToolDef } from '../shared/types';
import { goalFrom } from '../shared-defaults';

const bid = z.enum(['hospital', 'school', 'militaryBase', 'missileSystem', 'industrialZone', 'powerPlant']);
const schema: z.ZodType<InfraInput> = z.object({
  counts: z.object({ hospital: z.number(), school: z.number(), militaryBase: z.number(), missileSystem: z.number(), industrialZone: z.number(), powerPlant: z.number() }),
  building: bid,
  add: z.number(),
  indexes: z.object({ health: z.number(), education: z.number(), industry: z.number(), military: z.number() }),
  expectedIndex: z.number().nullable(),
  crown: z.number(),
  rawPrices: z.record(z.string(), z.number().nullable()) as z.ZodType<InfraInput['rawPrices']>,
});
const DEFAULTS: InfraInput = {
  counts: { hospital: 2, school: 2, militaryBase: 0, missileSystem: 0, industrialZone: 1, powerPlant: 1 },
  building: 'industrialZone',
  add: 2,
  indexes: { health: 4, education: 4, industry: 3, military: 0 },
  expectedIndex: 5,
  crown: 1,
  rawPrices: {},
};

const BONUS_LABEL = { health: 'régénération', education: 'temps d’entraînement', industry: 'production', military: 'dégâts' } as const;

function Inputs({ value: v, onChange }: { value: InfraInput; onChange: (n: InfraInput) => void }) {
  const set = (p: Partial<InfraInput>) => onChange({ ...v, ...p });
  const def = rs.infrastructure.buildings.value[v.building];
  const priced = Object.values(v.rawPrices).filter((x) => x !== null && x !== undefined).length;
  return (
    <>
      <InputSection title={tr("Chantier")}>
        <SelectField name="building" label={tr("Bâtiment")} value={v.building} options={BUILDING_ORDER.map((b) => ({ value: b, label: BUILDING_LABELS[b] }))} onChange={(building: BuildingId) => set({ building })} />
        <NumericField name="add" label={tr("Nombre à construire")} integer value={v.add} onChange={(x) => set({ add: x ?? 1 })} help="1 à 25 par loi." />
        {def.index !== 'electricity' ? (
          <NumericField name="expectedIndex" label={`Indice ${tr(INDEX_LABELS[def.index])} attendu après`} optional value={v.expectedIndex} onChange={(expectedIndex) => set({ expectedIndex })} help="Les indices sont des rangs entre régions : estime-le d’après le classement." />
        ) : null}
        <SelectField name="crown" label={tr("Couronne de la ville")} value={String(v.crown)} options={[{ value: '1', label: 'Aucune' }, { value: '1.3', label: '1re ×1,3' }, { value: '1.2', label: '2e ×1,2' }, { value: '1.1', label: '3e ×1,1' }]} onChange={(c) => set({ crown: Number(c) })} />
      </InputSection>
      <InputSection title={tr("Bâtiments déjà dans la région")} cols={3}>
        {BUILDING_ORDER.map((b) => (
          <NumericField key={b} name={`counts.${b}`} label={tr(BUILDING_LABELS[b])} integer value={v.counts[b]} onChange={(x) => set({ counts: { ...v.counts, [b]: x ?? 0 } })} />
        ))}
      </InputSection>
      <InputSection title={tr("Indices actuels (affichés en jeu)")} cols={2}>
        {(['health', 'education', 'industry', 'military'] as const).map((k) => (
          <NumericField key={k} name={`indexes.${k}`} label={`Indice ${tr(INDEX_LABELS[k])}`} value={v.indexes[k]} onChange={(x) => set({ indexes: { ...v.indexes, [k]: x ?? 0 } })} />
        ))}
      </InputSection>
      <AdvancedOptions title={tr("Prix des matières (pour chiffrer la facture)")} active={priced}>
        {(Object.keys(MATERIAL_LABELS) as (keyof typeof MATERIAL_LABELS)[]).map((m) => (
          <NumericField key={m} name={`rawPrices.${m}`} label={tr(MATERIAL_LABELS[m])} optional value={v.rawPrices[m] ?? null} onChange={(x) => set({ rawPrices: { ...v.rawPrices, [m]: x } })} />
        ))}
      </AdvancedOptions>
    </>
  );
}

function Results({ r: calc, input: i }: { r: { result: InfraResult }; input: InfraInput }) {
  const r = calc.result;
  const dropped = r.after.electricity < r.before.electricity;
  return (
    <>
      <MetricGrid cols={3}>
        <div className="col-span-2 sm:col-span-3">
          <ResultMetric size="primary" tone="accent" label={tr("Facture du chantier")} value={`${fmtGold(r.gold)} gold`} testId="infra-gold"
            sub={`+ ${fmtInt(r.raws.reduce((a, x) => a + x.quantity, 0))} matières${r.rawCost === null ? '' : ` (≈ ${fmtGold(r.rawCost)} au prix saisi)`}`} />
        </div>
        <ResultMetric label={tr("Électricité")} value={`${fmtNum(r.before.electricity, 1)} → ${fmtNum(r.after.electricity, 1)}`} tone={dropped ? 'warning' : 'neutral'} sub={`offre ${fmtInt(r.after.supply)} / demande ${fmtInt(r.after.demand)}`} />
        <ResultMetric label={tr("Capacité régionale")} value={`${fmtInt(r.before.capacityWorkers)} → ${fmtInt(r.after.capacityWorkers)}`} unit="travailleurs" sub={`× ${fmtInt(rs.infrastructure.capacity.value.energyPerWorker)} énergie`} />
        <ResultMetric label={tr("Coût total chiffré")} value={r.totalCost === null ? null : fmtGold(r.totalCost)} sub={r.totalCost === null ? tr('prix des 7 matières à saisir') : tr('gold + matières')} />
      </MetricGrid>
      {dropped ? <Notice tone="warning">{tr("Ce chantier consomme plus d’électricité qu’il n’en reste : tous les bonus d’indice de la région baissent. Ajoute des centrales (10 chacune).")}</Notice> : null}
      <div className="scroll-x rounded-xl border border-line">
        <table className="tbl">
          <caption className="meta px-3 pt-2 text-left">{tr("Bonus des indices, avant → après")}</caption>
          <thead><tr><th>{tr("Indice")}</th><th>{tr("Effet")}</th><th className="n">{tr("Avant")}</th><th className="n">{tr("Après")}</th></tr></thead>
          <tbody>
            {(['health', 'education', 'industry', 'military'] as const).map((k) => (
              <tr key={k}>
                <td>{tr(INDEX_LABELS[k])}</td>
                <td>{tr(BONUS_LABEL[k])}</td>
                <td className="n">{k === 'education' ? '−' : '+'}{fmtPct(r.before.bonuses[k], 1)}</td>
                <td className="n font-bold">{k === 'education' ? '−' : '+'}{fmtPct(r.after.bonuses[k], 1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="scroll-x rounded-xl border border-line">
        <table className="tbl">
          <caption className="meta px-3 pt-2 text-left">{tr("Matières pour ")}{i.add} × {tr(BUILDING_LABELS[i.building])}</caption>
          <thead><tr><th>{tr("Matière")}</th><th className="n">{tr("Quantité")}</th><th className="n">{tr("Coût")}</th></tr></thead>
          <tbody>{r.raws.map((x) => <tr key={x.key}><td>{tr(MATERIAL_LABELS[x.key])}</td><td className="n">{fmtInt(x.quantity)}</td><td className="n">{x.price === null ? '—' : fmtGold(x.price * x.quantity)}</td></tr>)}</tbody>
        </table>
      </div>
    </>
  );
}

export const infrastructureDef: ToolDef<InfraInput, InfraResult> = {
  meta: getTool('infrastructures')!,
  schema,
  defaults: DEFAULTS,
  exampleNote: 'Exemple fictif : région avec 2 hôpitaux, 2 écoles, 1 OSB et 1 centrale ; 2 OSB de plus.',
  compute: (rules, i) => infrastructure(rules, i),
  Inputs,
  Results,
  formula: ['électricité = 10 × min(1, 10 × centrales / consommation)', 'bonus = maximum × indice/10 × électricité/10 × couronne', 'capacité = 40 + 10 × industrie × électricité/10 travailleurs'].join('\n'),
  transfers: [{ to: 'financer-objectif', label: 'Financer ce chantier', hint: 'Envoie le coût total (ou le seul gold si les prix manquent).', build: (r) => goalFrom({ goal: Math.round((r.totalCost ?? r.gold) * 100) / 100 }) }],
  compare: (r) => [
    { id: 'gold', label: 'Gold', value: r.gold, format: fmtGold, kind: 'cost' },
    { id: 'elec', label: 'Électricité après', value: r.after.electricity, format: (n) => fmtNum(n, 1), kind: 'gain' },
    { id: 'industry', label: 'Bonus de production', value: r.after.bonuses.industry, format: (n) => fmtPct(n, 1), kind: 'gain' },
    { id: 'military', label: 'Bonus de dégâts', value: r.after.bonuses.military, format: (n) => fmtPct(n, 1), kind: 'gain' },
  ],
  copy: (r, i) => ({ inputs: `${i.add} × ${tr(BUILDING_LABELS[i.building])}`, outputs: `${fmtGold(r.gold)} gold + matières ; électricité ${fmtNum(r.before.electricity, 1)} → ${fmtNum(r.after.electricity, 1)}` }),
  summary: (r) => `Chantier : ${fmtGold(r.gold)} gold ; électricité ${fmtNum(r.after.electricity, 1)}.`,
  labels: { building: 'bâtiment', add: 'nombre', expectedIndex: 'indice attendu', crown: 'couronne', ...Object.fromEntries(BUILDING_ORDER.map((b) => [`counts.${b}`, BUILDING_LABELS[b]])) },
};

export default function InfrastructureTool(props: { context: 'sheet' | 'standalone'; syncUrl: boolean }) {
  return <CalculatorShell def={infrastructureDef} {...props} />;
}
