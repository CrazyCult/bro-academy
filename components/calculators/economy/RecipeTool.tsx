'use client';

import { tr } from '@/lib/tr';
import { z } from 'zod';
import { fmtGold, fmtInt, fmtNum } from '@/lib/formatting';
import { COMPONENT_LABELS, COMPONENT_ORDER, ITEM_ORDER, PRODUCT_LABELS, itemLabel, recipe, type ItemKey, type ProductKind, type RecipeInput, type RecipeResult } from '@/lib/formulas/recipes';
import { MATERIAL_ORDER } from '@/lib/rules/u29-2026-12-06';
import { getTool } from '@/lib/tools/registry';
import { CalculatorShell } from '../shared/CalculatorShell';
import { AdvancedOptions, InputSection, NumericField, SelectField } from '../shared/fields';
import { MetricGrid, Notice, ResultMetric } from '../shared/results';
import type { ToolDef } from '../shared/types';
import { goalFrom, profitFrom } from '../shared-defaults';
import { STRIKE_BASE_DEFAULTS } from '../combat/StrikeFields';

const KINDS: ProductKind[] = ['food', 'weapon', 'ticket', 'component', 'ship', 'drone'];
const itemRecord = z.record(z.string(), z.number().nullable());
const schema: z.ZodType<RecipeInput> = z.object({
  kind: z.enum(['raw', 'food', 'weapon', 'ticket', 'component', 'ship', 'drone']),
  tier: z.number(),
  raw: z.enum(['grain', 'cotton', 'wood', 'iron', 'coal', 'copper', 'oil']),
  component: z.enum(['construction', 'fuel', 'electronics']),
  quantity: z.number(),
  stocks: z.record(z.string(), z.number()) as z.ZodType<RecipeInput['stocks']>,
  prices: itemRecord as z.ZodType<RecipeInput['prices']>,
  productPrice: z.number().nullable(),
});
const DEFAULTS: RecipeInput = { kind: 'ship', tier: 1, raw: 'iron', component: 'construction', quantity: 10, stocks: {}, prices: {}, productPrice: null };

/** Objets réellement utilisés par la recette choisie (pour n'afficher que les champs utiles). */
function usedItems(i: RecipeInput): ItemKey[] {
  if (i.kind === 'food') return ['grain'];
  if (i.kind === 'weapon') return ['iron'];
  if (i.kind === 'ticket') return ['oil'];
  if (i.kind === 'component') {
    const m = { construction: ['iron', 'wood'], fuel: ['coal', 'oil'], electronics: ['copper', 'cotton'] } as const;
    return [...m[i.component]];
  }
  return [...COMPONENT_ORDER, ...MATERIAL_ORDER.filter((m) => m !== 'grain')];
}

function Inputs({ value: v, onChange }: { value: RecipeInput; onChange: (n: RecipeInput) => void }) {
  const set = (p: Partial<RecipeInput>) => onChange({ ...v, ...p });
  const used = usedItems(v);
  const stockCount = used.filter((k) => (v.stocks[k] ?? 0) > 0).length;
  return (
    <>
      <InputSection title={tr("Produit")} cols={3}>
        <SelectField name="kind" label={tr("Produit")} value={v.kind} options={KINDS.map((k) => ({ value: k, label: PRODUCT_LABELS[k] }))} onChange={(kind) => set({ kind })} />
        {v.kind === 'component' ? (
          <SelectField name="component" label={tr("Composant")} value={v.component} options={COMPONENT_ORDER.map((c) => ({ value: c, label: COMPONENT_LABELS[c] }))} onChange={(component) => set({ component })} />
        ) : (
          <SelectField name="tier" label={tr("Tier")} value={String(v.tier)} options={[1, 2, 3, 4, 5].map((t) => ({ value: String(t), label: `T${t}` }))} onChange={(t) => set({ tier: Number(t) })} />
        )}
        <NumericField name="quantity" label={tr("Quantité voulue")} integer value={v.quantity} onChange={(x) => set({ quantity: x ?? 1 })} />
      </InputSection>
      <AdvancedOptions title={tr("Ce que j’ai déjà en stock")} active={stockCount}>
        {used.map((k) => (
          <NumericField key={k} name={`stocks.${k}`} label={itemLabel(k)} integer optional value={v.stocks[k] ?? null} onChange={(x) => set({ stocks: { ...v.stocks, [k]: x ?? 0 } })} />
        ))}
      </AdvancedOptions>
      <InputSection title={tr("Prix du marché (facultatifs)")}>
        {used.map((k) => (
          <NumericField key={k} name={`prices.${k}`} label={`Prix — ${itemLabel(k)}`} optional value={v.prices[k] ?? null} onChange={(x) => set({ prices: { ...v.prices, [k]: x } })} />
        ))}
        <NumericField name="productPrice" label={tr("Prix du produit fini")} optional value={v.productPrice} onChange={(productPrice) => set({ productPrice })} help="Pour comparer fabriquer et acheter." />
      </InputSection>
    </>
  );
}

function Results({ r: calc, input: i }: { r: { result: RecipeResult }; input: RecipeInput }) {
  const r = calc.result;
  const cheapest = [
    { k: 'make', label: 'tout fabriquer', v: r.makeCost },
    { k: 'buyc', label: 'acheter les composants', v: r.buyComponentsCost },
    { k: 'buyp', label: 'acheter le produit', v: r.buyProductCost },
  ].filter((x) => x.v !== null) as { k: string; label: string; v: number }[];
  const best = cheapest.length > 1 ? cheapest.reduce((a, b) => (b.v < a.v ? b : a)) : null;
  return (
    <>
      <MetricGrid cols={3}>
        <div className="col-span-2 sm:col-span-3">
          <ResultMetric size="primary" tone="accent" label={tr("Coût des matières manquantes")} value={r.makeCost === null ? null : fmtGold(r.makeCost)} testId="recipe-cost"
            sub={r.makeCost === null ? 'Prix des matières à saisir' : `${fmtInt(i.quantity)} × ${tr(PRODUCT_LABELS[i.kind])}${i.kind === 'component' ? '' : ` T${i.tier}`}, composants fabriqués soi-même`} />
        </div>
        <ResultMetric label={tr("Matière par unité")} value={fmtInt(r.rawContentPerUnit)} unit="unités" sub="composants développés" />
        <ResultMetric label={tr("Acheter les composants")} value={r.buyComponentsCost === null ? null : fmtGold(r.buyComponentsCost)} sub={r.buyComponentsCost === null ? tr('navires et drones, prix à saisir') : tr('au lieu de les fabriquer')} />
        <ResultMetric label={tr("Acheter le produit")} value={r.buyProductCost === null ? null : fmtGold(r.buyProductCost)} />
      </MetricGrid>
      {best ? <Notice tone="info">{tr("Au prix saisi, l’option la moins chère est :")} <strong>{best.label}</strong> ({fmtGold(best.v)}). Le temps de travail et les salaires ne sont pas comptés.</Notice> : null}
      <div className="scroll-x rounded-xl border border-line">
        <table className="tbl">
          <caption className="meta px-3 pt-2 text-left">{tr("Besoins, du composant à la matière")}</caption>
          <thead><tr><th>{tr("Objet")}</th><th className="n">{tr("Par unité")}</th><th className="n">{tr("Total")}</th><th className="n">{tr("En stock")}</th><th className="n">{tr("Manque")}</th><th className="n">{tr("Coût")}</th></tr></thead>
          <tbody>
            {r.lines.map((l) => (
              <tr key={l.key}>
                <td>{l.stage === 'component' ? <strong>{l.label}</strong> : <span className="pl-3">{l.label}</span>}</td>
                <td className="n">{fmtNum(l.perUnit, 2)}</td>
                <td className="n">{fmtInt(l.gross)}</td>
                <td className="n">{fmtInt(l.stock)}</td>
                <td className="n font-bold">{fmtInt(l.missing)}</td>
                <td className="n">{l.cost === null ? '—' : fmtGold(l.cost)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {r.production.length ? (
        <div className="scroll-x rounded-xl border border-line">
          <table className="tbl">
            <caption className="meta px-3 pt-2 text-left">{tr("Unités à produire par type d’entreprise")}</caption>
            <tbody>{r.production.map((p) => <tr key={p.label}><td>{p.label}</td><td className="n">{fmtInt(p.units)}</td></tr>)}</tbody>
          </table>
        </div>
      ) : null}
    </>
  );
}

export const recipeDef: ToolDef<RecipeInput, RecipeResult> = {
  meta: getTool('recette')!,
  schema,
  defaults: DEFAULTS,
  exampleNote: 'Exemple : 10 navires T1, sans stock ni prix.',
  compute: (rules, i) => recipe(rules, i),
  Inputs,
  Results,
  formula: ['Usine : matière × quantité (nourriture = céréales, armes = fer, billets = pétrole)', 'Composant = 5 + 5 matières', 'Navire / drone = matériaux de construction + carburant + électronique selon le tier'].join('\n'),
  transfers: [
    { to: 'financer-objectif', label: 'Financer cette fabrication', hint: 'Envoie le coût des matières manquantes comme objectif.', build: (r) => (r.makeCost === null ? null : goalFrom({ goal: Math.round(r.makeCost * 100) / 100 })) },
    {
      to: 'rentabilite',
      label: 'Calculer la rentabilité de ce produit',
      hint: 'Envoie le produit, le tier et les prix des intrants.',
      build: (_r, i) => (i.kind === 'raw' ? null : profitFrom({ kind: i.kind, tier: i.tier, component: i.component, inputPrices: i.prices, sellPrice: i.productPrice })),
    },
  ],
  compare: (r) => [
    { id: 'make', label: 'Coût des manques', value: r.makeCost, format: fmtGold, unit: 'gold', kind: 'cost' },
    { id: 'buyc', label: 'Acheter les composants', value: r.buyComponentsCost, format: fmtGold, unit: 'gold', kind: 'cost' },
    { id: 'raw', label: 'Matière par unité', value: r.rawContentPerUnit, format: fmtInt, kind: 'neutral' },
  ],
  copy: (r, i) => ({
    inputs: `${fmtInt(i.quantity)} × ${tr(PRODUCT_LABELS[i.kind])}${i.kind === 'component' ? ` (${tr(COMPONENT_LABELS[i.component])})` : ` T${i.tier}`}`,
    outputs: r.lines.filter((l) => l.missing > 0).map((l) => `${l.label} ${fmtInt(l.missing)}`).join(', ') + (r.makeCost === null ? '' : ` — ${fmtGold(r.makeCost)}`),
  }),
  summary: (r) => `${r.lines.filter((l) => l.missing > 0).length} objets à réunir.`,
  labels: { kind: 'produit', tier: 'tier', component: 'composant', quantity: 'quantité', productPrice: 'prix du produit', ...Object.fromEntries(ITEM_ORDER.flatMap((k) => [[`stocks.${k}`, `stock ${itemLabel(k)}`], [`prices.${k}`, `prix ${itemLabel(k)}`]])) },
};

export default function RecipeTool(props: { context: 'sheet' | 'standalone'; syncUrl: boolean }) {
  return <CalculatorShell def={recipeDef} {...props} />;
}
