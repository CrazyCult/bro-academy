'use client';

import { tr } from '@/lib/tr';
import { Plus, Trash2 } from 'lucide-react';
import { z } from 'zod';
import { fmtGold, fmtInt } from '@/lib/formatting';
import { WAREHOUSE_FAMILY_LABELS, warehousePlan, type WarehouseInput, type WarehouseResult } from '@/lib/formulas/logistics';
import { activeRuleset as rs } from '@/lib/rules/registry';
import type { StorageFamilyId } from '@/lib/rules/types';
import { getTool } from '@/lib/tools/registry';
import { CalculatorShell } from '../shared/CalculatorShell';
import { InputSection, NumericField, SelectField } from '../shared/fields';
import { MetricGrid, Notice, ResultMetric } from '../shared/results';
import type { ToolDef } from '../shared/types';
import { goalFrom } from '../shared-defaults';

const FAMILIES: StorageFamilyId[] = ['raw', 'component', 'food', 'weapon', 'ticket', 'ship', 'drone'];
const TIERED = new Set<StorageFamilyId>(['food', 'weapon', 'ticket', 'ship', 'drone']);
const item = z.object({ label: z.string().max(40), family: z.enum(['raw', 'component', 'food', 'weapon', 'ticket', 'ship', 'drone']), tier: z.number(), quantity: z.number(), price: z.number().nullable(), shelfRoom: z.number().nullable() });
const schema: z.ZodType<WarehouseInput> = z.object({ level: z.number(), weeks: z.number(), items: z.array(item).max(20) });
const DEFAULTS: WarehouseInput = {
  level: 2,
  weeks: 1,
  items: [
    { label: 'Fer', family: 'raw', tier: 1, quantity: 120000, price: null, shelfRoom: null },
    { label: 'Armes T3', family: 'weapon', tier: 3, quantity: 8000, price: null, shelfRoom: null },
  ],
};

function Inputs({ value: v, onChange }: { value: WarehouseInput; onChange: (n: WarehouseInput) => void }) {
  const set = (p: Partial<WarehouseInput>) => onChange({ ...v, ...p });
  const setItem = (k: number, p: Partial<WarehouseInput['items'][number]>) => set({ items: v.items.map((x, j) => (j === k ? { ...x, ...p } : x)) });
  return (
    <>
      <InputSection title={tr("Location")}>
        <NumericField name="level" label={tr("Niveau d’entrepôt")} integer value={v.level} onChange={(x) => set({ level: x ?? 1 })} slider={{ min: 1, max: rs.warehouse.maxLevel.value }} />
        <NumericField name="weeks" label={tr("Semaines de location")} integer value={v.weeks} onChange={(x) => set({ weeks: x ?? 1 })} />
      </InputSection>
      <fieldset className="m-0 min-w-0 border-0 p-0">
        <legend className="micro mb-3 p-0 text-muted">{tr("Ce que tu veux entreposer")}</legend>
        <div className="flex flex-col gap-3">
          {v.items.map((it, k) => (
            <div key={k} className="rounded-xl border border-line p-3">
              <div className="mb-2 flex items-center gap-2">
                <label className="flex min-w-0 flex-1 flex-col">
                  <span className="sr-only">{tr("Nom de la ligne ")}{k + 1}</span>
                  <input className="field" value={it.label} maxLength={40} onChange={(e) => setItem(k, { label: e.target.value })} />
                </label>
                <button type="button" className="btn btn-sm btn-ghost" aria-label={`${tr('Retirer')} ${tr(it.label) || `${tr('la ligne')} ${k + 1}`}`} onClick={() => set({ items: v.items.filter((_, j) => j !== k) })} disabled={v.items.length <= 1}>
                  <Trash2 size={15} aria-hidden="true" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                <SelectField name={`items.${k}.family`} label={tr("Type")} value={it.family} options={FAMILIES.map((f) => ({ value: f, label: WAREHOUSE_FAMILY_LABELS[f] }))} onChange={(family) => setItem(k, { family })} />
                {TIERED.has(it.family) ? <SelectField name={`items.${k}.tier`} label={tr("Tier")} value={String(it.tier)} options={[1, 2, 3, 4, 5].map((t) => ({ value: String(t), label: `T${t}` }))} onChange={(t) => setItem(k, { tier: Number(t) })} /> : <div />}
                <NumericField name={`items.${k}.quantity`} label={tr("Quantité")} integer value={it.quantity} onChange={(x) => setItem(k, { quantity: x ?? 0 })} />
                <NumericField name={`items.${k}.shelfRoom`} label={tr("Place libre sur l’étagère")} integer optional value={it.shelfRoom} onChange={(shelfRoom) => setItem(k, { shelfRoom })} />
                <NumericField name={`items.${k}.price`} label={tr("Prix moyen global")} optional value={it.price} onChange={(price) => setItem(k, { price })} />
              </div>
            </div>
          ))}
          <button type="button" className="btn btn-sm self-start" disabled={v.items.length >= 20} onClick={() => set({ items: [...v.items, { label: `Objet ${v.items.length + 1}`, family: 'raw', tier: 1, quantity: 0, price: null, shelfRoom: null }] })}>
            <Plus size={15} aria-hidden="true" />
            {tr("Ajouter un objet")}
          </button>
        </div>
      </fieldset>
    </>
  );
}

function Results({ r: calc, input: i }: { r: { result: WarehouseResult }; input: WarehouseInput }) {
  const r = calc.result;
  return (
    <>
      <MetricGrid cols={3}>
        <div className="col-span-2 sm:col-span-3">
          <ResultMetric size="primary" tone="accent" label={`Loyer du niveau ${i.level}`} value={`${fmtGold(r.rent)} gold`} testId="warehouse-rent" sub={`pour 7 jours ; ${fmtGold(r.periodCost)} gold sur ${i.weeks} semaine${i.weeks > 1 ? 's' : ''}`} />
        </div>
        <ResultMetric label={tr("Niveau minimal pour tout")} value={r.minLevelAll === null ? null : String(r.minLevelAll)} sub={r.minLevelRent === null ? 'au-delà du niveau 10' : `${fmtGold(r.minLevelRent)} gold / 7 jours`} />
        <ResultMetric label={tr("Par jour")} value={fmtGold(r.rentPerDay)} unit="gold" />
        <ResultMetric label={tr("Rachat à l’expiration")} value={r.expiryGold === null ? null : fmtGold(r.expiryGold)} unit="gold" sub={r.expiryGold === null ? tr('place libre et prix à saisir') : tr('50 % du prix, surplus hors étagères')} />
      </MetricGrid>
      {r.rows.some((x) => !x.fits) ? <Notice tone="warning">{tr("Le dépôt d’une ligne dépasse la place de ce niveau : le jeu refuse le surplus.")}</Notice> : null}
      <div className="scroll-x rounded-xl border border-line">
        <table className="tbl">
          <thead><tr><th>{tr("Objet")}</th><th className="n">{tr("Quantité")}</th><th className="n">{tr("Place")}</th><th className="n">{tr("Surplus")}</th><th className="n">{tr("Niveau min.")}</th><th className="n">{tr("Rachat")}</th></tr></thead>
          <tbody>
            {r.rows.map((x, k) => (
              <tr key={k}>
                <td>{x.label}</td>
                <td className="n">{fmtInt(x.quantity)}</td>
                <td className="n">{fmtInt(x.capacity)}</td>
                <td className="n" style={{ color: x.surplus ? 'var(--warning)' : undefined }}>{fmtInt(x.surplus)}</td>
                <td className="n">{x.minLevel ?? '> 10'}</td>
                <td className="n">{x.expiryGold === null ? '—' : fmtGold(x.expiryGold)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="scroll-x rounded-xl border border-line">
        <table className="tbl">
          <caption className="meta px-3 pt-2 text-left">{tr("Loyer par niveau (7 jours)")}</caption>
          <tbody><tr>{r.rentTable.map((x) => <td key={x.level} className="n"><span className="meta block">{tr("niv. ")}{x.level}</span>{fmtInt(x.rent)}</td>)}</tr></tbody>
        </table>
      </div>
    </>
  );
}

export const warehouseDef: ToolDef<WarehouseInput, WarehouseResult> = {
  meta: getTool('entrepot')!,
  schema,
  defaults: DEFAULTS,
  exampleNote: 'Exemple fictif : 120 000 fer et 8 000 armes T3 dans un entrepôt de niveau 2.',
  compute: (rules, i) => warehousePlan(rules, i),
  Inputs,
  Results,
  formula: ['loyer = 15 × n² gold pour 7 jours', 'place = capacité du niveau 1 × n, par objet et par tier', 'expiration : surplus hors étagères racheté à 50 % du prix moyen'].join('\n'),
  transfers: [{ to: 'financer-objectif', label: 'Financer la location', hint: 'Envoie le loyer de la période comme objectif.', build: (r) => goalFrom({ goal: r.periodCost }) }],
  compare: (r) => [
    { id: 'rent', label: 'Loyer / 7 jours', value: r.rent, format: fmtGold, unit: 'gold', kind: 'cost' },
    { id: 'period', label: 'Coût de la période', value: r.periodCost, format: fmtGold, unit: 'gold', kind: 'cost' },
    { id: 'min', label: 'Niveau minimal', value: r.minLevelAll, format: fmtInt, kind: 'neutral' },
  ],
  copy: (r, i) => ({ inputs: `entrepôt niveau ${i.level}, ${i.items.length} objets`, outputs: `loyer ${fmtGold(r.rent)} gold / 7 j ; niveau minimal ${r.minLevelAll ?? '> 10'}` }),
  summary: (r) => `Loyer ${fmtGold(r.rent)} gold ; niveau minimal ${r.minLevelAll ?? 'au-delà de 10'}.`,
  labels: { level: 'niveau', weeks: 'semaines' },
};

export default function WarehouseTool(props: { context: 'sheet' | 'standalone'; syncUrl: boolean }) {
  return <CalculatorShell def={warehouseDef} {...props} />;
}
