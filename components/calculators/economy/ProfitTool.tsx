'use client';

import { tr } from '@/lib/tr';
import { z } from 'zod';
import { fmtGold, fmtInt, fmtNum } from '@/lib/formatting';
import { profit, type ProfitInput, type ProfitResult } from '@/lib/formulas/industry';
import { COMPONENT_LABELS, COMPONENT_ORDER, PRODUCT_LABELS, itemLabel, type ProductKind } from '@/lib/formulas/recipes';
import { MATERIAL_LABELS, MATERIAL_ORDER } from '@/lib/rules/u29-2026-12-06';
import { getTool } from '@/lib/tools/registry';
import { CalculatorShell } from '../shared/CalculatorShell';
import { AdvancedOptions, InputSection, NumericField, Segmented, SelectField } from '../shared/fields';
import { MetricGrid, Notice, ResultBreakdown, ResultMetric } from '../shared/results';
import { applyFields, type ToolDef } from '../shared/types';
import { BUDGET_DEFAULTS, PROFIT_DEFAULTS, goalFrom, wageFrom } from '../shared-defaults';

const KINDS: ProductKind[] = ['raw', 'food', 'weapon', 'ticket', 'component', 'ship', 'drone'];
const schema: z.ZodType<ProfitInput> = z.object({
  kind: z.enum(['raw', 'food', 'weapon', 'ticket', 'component', 'ship', 'drone']),
  tier: z.number(),
  raw: z.enum(['grain', 'cotton', 'wood', 'iron', 'coal', 'copper', 'oil']),
  component: z.enum(['construction', 'fuel', 'electronics']),
  units: z.number(),
  energy: z.number(),
  pay: z.enum(['self', 'wage', 'share']),
  wageBase: z.number(),
  wageMultiplier: z.number(),
  workerEconomy: z.number(),
  share: z.number(),
  productionTax: z.number(),
  sellPrice: z.number().nullable(),
  sellTax: z.number(),
  inputPrices: z.record(z.string(), z.number().nullable()) as z.ZodType<ProfitInput['inputPrices']>,
  investment: z.number().nullable(),
  shiftsPerDay: z.number(),
});

function inputKeys(i: ProfitInput): string[] {
  if (i.kind === 'raw') return [];
  if (i.kind === 'food') return ['grain'];
  if (i.kind === 'weapon') return ['iron'];
  if (i.kind === 'ticket') return ['oil'];
  if (i.kind === 'component') return { construction: ['iron', 'wood'], fuel: ['coal', 'oil'], electronics: ['copper', 'cotton'] }[i.component];
  return [...COMPONENT_ORDER];
}

function Inputs({ value: v, onChange }: { value: ProfitInput; onChange: (n: ProfitInput) => void }) {
  const set = (p: Partial<ProfitInput>) => onChange({ ...v, ...p });
  const keys = inputKeys(v);
  return (
    <>
      <InputSection title={tr("Production du poste")} cols={3}>
        <SelectField name="kind" label={tr("Produit")} value={v.kind} options={KINDS.map((k) => ({ value: k, label: PRODUCT_LABELS[k] }))} onChange={(kind) => set({ kind })} />
        {v.kind === 'raw' ? (
          <SelectField name="raw" label={tr("Matière")} value={v.raw} options={MATERIAL_ORDER.map((m) => ({ value: m, label: MATERIAL_LABELS[m] }))} onChange={(raw) => set({ raw })} />
        ) : v.kind === 'component' ? (
          <SelectField name="component" label={tr("Composant")} value={v.component} options={COMPONENT_ORDER.map((c) => ({ value: c, label: COMPONENT_LABELS[c] }))} onChange={(component) => set({ component })} />
        ) : (
          <SelectField name="tier" label={tr("Tier")} value={String(v.tier)} options={[1, 2, 3, 4, 5].map((t) => ({ value: String(t), label: `T${t}` }))} onChange={(t) => set({ tier: Number(t) })} />
        )}
        <NumericField name="units" label={tr("Unités produites")} value={v.units} onChange={(x) => set({ units: x ?? 0 })} help="Sortie totale du poste : à reprendre du calculateur de production." />
        <NumericField name="energy" label={tr("Énergie du poste")} integer value={v.energy} onChange={(x) => set({ energy: x ?? 0 })} />
      </InputSection>
      <InputSection title={tr("Paie du travailleur")}>
        <Segmented name="pay" label={tr("Mode")} value={v.pay} options={[{ value: 'self', label: 'Je travaille moi-même' }, { value: 'wage', label: 'Salaire' }, { value: 'share', label: 'Part de production' }]} onChange={(pay) => set({ pay })} className="sm:col-span-2" />
        {v.pay === 'wage' ? (
          <>
            <NumericField name="wageBase" label={tr("Salaire de base / 10 énergie")} value={v.wageBase} onChange={(x) => set({ wageBase: x ?? 0 })} />
            <NumericField name="wageMultiplier" label={tr("Multiplicateur d’Économie")} value={v.wageMultiplier} onChange={(x) => set({ wageMultiplier: x ?? 0 })} help="0 à 50, fixé dans l’offre d’emploi." />
            <NumericField name="workerEconomy" label={tr("Économie du travailleur")} integer value={v.workerEconomy} onChange={(x) => set({ workerEconomy: x ?? 0 })} />
          </>
        ) : null}
        {v.pay === 'share' ? <NumericField name="share" label={tr("Part du travailleur")} unit="%" scale={100} value={v.share} onChange={(x) => set({ share: x ?? 0.1 })} help="10 à 100 %." /> : null}
      </InputSection>
      <InputSection title={tr("Vente")}>
        <NumericField name="sellPrice" label={tr("Prix de vente unitaire")} optional value={v.sellPrice} onChange={(sellPrice) => set({ sellPrice })} />
        <NumericField name="sellTax" label={tr("Taxe sur la vente")} unit="%" scale={100} value={v.sellTax} onChange={(x) => set({ sellTax: x ?? 0 })} help="Taxe sur le revenu (marché local) ou à l’export (global)." />
        {v.kind === 'raw' ? <NumericField name="productionTax" label={tr("Taxe de production (en nature)")} unit="%" scale={100} value={v.productionTax} onChange={(x) => set({ productionTax: x ?? 0 })} help="10 % par défaut ; Resource Plants seulement." /> : null}
      </InputSection>
      {keys.length ? (
        <InputSection title={tr("Prix des intrants")}>
          {keys.map((k) => (
            <NumericField key={k} name={`inputPrices.${k}`} label={itemLabel(k as never)} optional value={v.inputPrices[k as never] ?? null} onChange={(x) => set({ inputPrices: { ...v.inputPrices, [k]: x } })} />
          ))}
        </InputSection>
      ) : null}
      <AdvancedOptions title={tr("Amortissement")} active={v.investment !== null ? 1 : 0}>
        <NumericField name="investment" label={tr("Investissement à amortir")} unit="gold" optional value={v.investment} onChange={(investment) => set({ investment })} help="Fondation + améliorations, dans la même monnaie que les prix." />
        <NumericField name="shiftsPerDay" label={tr("Postes par jour")} value={v.shiftsPerDay} onChange={(x) => set({ shiftsPerDay: x ?? 0 })} />
      </AdvancedOptions>
    </>
  );
}

function Results({ r: calc, input: i }: { r: { result: ProfitResult }; input: ProfitInput }) {
  const r = calc.result;
  const neg = r.net !== null && r.net < 0;
  return (
    <>
      <MetricGrid cols={3}>
        <div className="col-span-2 sm:col-span-3">
          <ResultMetric size="primary" tone={neg ? 'danger' : 'accent'} label={tr("Marge nette du poste")} value={r.net === null ? null : (neg ? '−' : '') + fmtGold(Math.abs(r.net))} testId="profit-net"
            sub={r.net === null ? 'Prix de vente et d’intrants à saisir' : `${fmtNum(r.ownerUnits, 2)} unités pour le propriétaire`} />
        </div>
        <ResultMetric label={tr("Par unité vendue")} value={r.perUnit === null ? null : fmtNum(r.perUnit, 4)} />
        <ResultMetric label={tr("Pour 100 énergie")} value={r.per100Energy === null ? null : fmtNum(r.per100Energy, 2)} />
        <ResultMetric label={tr("Amortissement")} value={r.paybackShifts === null ? null : fmtInt(r.paybackShifts)} unit="postes" sub={r.paybackDays === null ? 'investissement à saisir' : `≈ ${fmtNum(r.paybackDays, 1)} jours`} />
      </MetricGrid>
      <ResultBreakdown
        rows={[
          { label: 'Unités produites', value: fmtNum(i.units, 2) },
          ...(i.kind === 'raw' ? [{ label: 'Taxe de production (en nature)', value: `−${fmtNum(r.taxUnits, 2)}` }] : []),
          ...(i.pay === 'share' ? [{ label: 'Part du travailleur', value: `−${fmtNum(r.workerUnits, 2)}` }] : []),
          { label: 'Revenu de la vente', value: r.revenue === null ? null : fmtGold(r.revenue) },
          { label: 'Taxe sur la vente', value: r.sellTax === null ? null : `−${fmtGold(r.sellTax)}` },
          { label: 'Intrants', value: r.inputCost === null ? null : `−${fmtGold(r.inputCost)}`, note: r.inputLines.map((l) => `${itemLabel(l.key)} ${fmtNum(l.quantity, 0)}`).join(', ') || undefined },
          ...(i.pay === 'wage' ? [{ label: 'Salaire', value: `−${fmtGold(r.wageCost)}`, note: `${fmtNum(r.wagePer10, 2)} par 10 énergie` }] : []),
          { label: 'Marge nette', value: r.net === null ? null : fmtGold(r.net), strong: true },
        ]}
      />
      {i.kind === 'raw' ? <Notice tone="info">{tr("Une Resource Plant n’a pas d’intrant ; la taxe de production prélève une part de la sortie en nature.")}</Notice> : null}
    </>
  );
}

export const profitDef: ToolDef<ProfitInput, ProfitResult> = {
  meta: getTool('rentabilite')!,
  schema,
  defaults: PROFIT_DEFAULTS,
  exampleNote: 'Exemple : poste de 100 énergie produisant 50 armes T1 dans sa propre usine ; prix à saisir.',
  compute: (rules, i) => profit(rules, i),
  Inputs,
  Results,
  formula: ['salaire / 10 énergie = base + Économie × multiplicateur ÷ 100 (centime inférieur)', 'marge = vente − taxe − intrants − salaire', 'intrants = recette × unités produites'].join('\n'),
  profile: (p, i) => applyFields(i, [['workerEconomy', 'Économie', p.economy]]),
  transfers: [
    {
      to: 'salaire',
      label: 'Calculer le salaire ou la part rentable',
      hint: 'Envoie produit, unités relevées, énergie, prix, intrants et taxes (en gold) vers le calculateur de salaire.',
      build: (_r, i) => wageFrom({
        kind: i.kind, tier: i.tier, raw: i.raw, component: i.component, source: 'observed', observedBasis: 'shift', observedUnits: i.units, energy: i.energy,
        economy: i.workerEconomy, sellPrice: i.sellPrice, inputPrices: i.inputPrices, productionTax: i.productionTax, saleTax: i.sellTax, shiftsPerDay: i.shiftsPerDay,
        pay: i.pay === 'share' ? 'share' : 'wage', share: i.share,
      }),
    },
    { to: 'budget-or', label: 'Ajouter cette marge à mes revenus', hint: 'Envoie la marge nette × postes par jour comme gain commercial net.', build: (r, i) => (r.net === null ? null : { ...BUDGET_DEFAULTS, tradeNet: Math.round(r.net * Math.max(1, i.shiftsPerDay) * 100) / 100 }) },
    { to: 'financer-objectif', label: 'Financer l’investissement', hint: 'Envoie l’investissement comme objectif et la marge comme revenu quotidien.', build: (r, i) => (i.investment === null ? null : goalFrom({ goal: i.investment, netPerDay: r.net === null ? null : Math.round(r.net * i.shiftsPerDay * 100) / 100 })) },
  ],
  compare: (r) => [
    { id: 'net', label: 'Marge nette', value: r.net, format: fmtGold, kind: 'gain' },
    { id: 'per100', label: 'Marge / 100 énergie', value: r.per100Energy, format: (n) => fmtNum(n, 2), kind: 'gain' },
    { id: 'payback', label: 'Postes pour amortir', value: r.paybackShifts, format: fmtInt, kind: 'time' },
  ],
  copy: (r, i) => ({ inputs: `${fmtNum(i.units, 2)} ${tr(PRODUCT_LABELS[i.kind])}, ${i.energy} énergie, paie ${i.pay}`, outputs: `marge nette ${r.net === null ? '—' : fmtGold(r.net)}` }),
  summary: (r) => (r.net === null ? 'Marge inconnue : prix à saisir.' : `Marge nette ${fmtGold(r.net)}.`),
  labels: { kind: 'produit', tier: 'tier', raw: 'matière', component: 'composant', units: 'unités', energy: 'énergie', pay: 'mode de paie', wageBase: 'salaire de base', wageMultiplier: 'multiplicateur', workerEconomy: 'Économie', share: 'part', productionTax: 'taxe de production', sellPrice: 'prix de vente', sellTax: 'taxe sur la vente', investment: 'investissement', shiftsPerDay: 'postes par jour' },
};

export default function ProfitTool(props: { context: 'sheet' | 'standalone'; syncUrl: boolean }) {
  return <CalculatorShell def={profitDef} {...props} />;
}
