'use client';

import { tr } from '@/lib/tr';
import { z } from 'zod';
import { fmtGold, fmtNum } from '@/lib/formatting';
import { trade, type TradeInput, type TradeResult } from '@/lib/formulas/economy-u29';
import { getTool } from '@/lib/tools/registry';
import { CalculatorShell } from '../shared/CalculatorShell';
import { InputSection, NumericField, Segmented, ToggleField } from '../shared/fields';
import { MetricGrid, ResultBreakdown, ResultMetric } from '../shared/results';
import type { ToolDef } from '../shared/types';
import { BUDGET_DEFAULTS } from '../shared-defaults';

const schema: z.ZodType<TradeInput> = z.object({
  market: z.enum(['local', 'global']), quantity: z.number(), buyPrice: z.number(), sellPrice: z.number(), sellerRate: z.number(),
  buyerImportRate: z.number(), buyWithImport: z.boolean(), tradeAgreement: z.boolean(), stateless: z.boolean(),
});
const DEFAULTS: TradeInput = { market: 'local', quantity: 100, buyPrice: 1, sellPrice: 1.3, sellerRate: 0.1, buyerImportRate: 0, buyWithImport: false, tradeAgreement: false, stateless: false };

function Inputs({ value: v, onChange }: { value: TradeInput; onChange: (n: TradeInput) => void }) {
  const set = (p: Partial<TradeInput>) => onChange({ ...v, ...p });
  return (
    <>
      <InputSection title={tr("Opération")}>
        <Segmented name="market" label={tr("Marché de revente")} value={v.market} options={[{ value: 'local', label: 'Local' }, { value: 'global', label: 'Global' }]} onChange={(market) => set({ market })} className="sm:col-span-2" />
        <NumericField name="quantity" label={tr("Quantité")} integer value={v.quantity} onChange={(x) => set({ quantity: x ?? 1 })} />
        <NumericField name="buyPrice" label={tr("Prix d’achat unitaire")} value={v.buyPrice} onChange={(x) => set({ buyPrice: x ?? 0 })} />
        <NumericField name="sellPrice" label={tr("Prix de vente unitaire")} value={v.sellPrice} onChange={(x) => set({ sellPrice: x ?? 0 })} />
        <NumericField name="sellerRate" label={v.market === 'local' ? tr('Taxe sur le revenu (vendeur)') : tr('Taxe à l’export (pays du vendeur)')} unit="%" scale={100} value={v.sellerRate} onChange={(x) => set({ sellerRate: x ?? 0 })} help="Taux affiché sur la page du pays (0 à 50 %)." />
      </InputSection>
      {v.market === 'global' ? (
        <InputSection title={tr("Achat au marché global")}>
          <ToggleField name="buyWithImport" label={tr("Mon achat a payé la taxe à l’import")} checked={v.buyWithImport} onChange={(buyWithImport) => set({ buyWithImport })} />
          <NumericField name="buyerImportRate" label={tr("Taxe à l’import de mon pays")} unit="%" scale={100} value={v.buyerImportRate} onChange={(x) => set({ buyerImportRate: x ?? 0 })} />
          <ToggleField name="tradeAgreement" label={tr("Accord commercial actif (import à 0)")} checked={v.tradeAgreement} onChange={(tradeAgreement) => set({ tradeAgreement })} />
          <ToggleField name="stateless" label={tr("Je n’ai pas de pays (prélèvement de 10 %)")} checked={v.stateless} onChange={(stateless) => set({ stateless })} />
        </InputSection>
      ) : null}
    </>
  );
}

function Results({ r: calc, input: i }: { r: { result: TradeResult }; input: TradeInput }) {
  const r = calc.result;
  return (
    <>
      <MetricGrid cols={3}>
        <div className="col-span-2 sm:col-span-3">
          <ResultMetric size="primary" tone={r.margin >= 0 ? 'accent' : 'danger'} label={tr("Marge nette")} value={(r.margin < 0 ? '−' : '') + fmtGold(Math.abs(r.margin))} testId="trade-margin" sub={`${fmtNum(r.marginPerUnit, 4)} par unité`} />
        </div>
        <ResultMetric label={tr("Prix de vente d’équilibre")} value={r.breakEvenSell === null ? null : fmtNum(r.breakEvenSell, 2)} sub="au centime, taxes comprises" />
        <ResultMetric label={tr("Taxes payées")} value={fmtGold(r.importTax + r.sellerTax)} />
        <ResultMetric label={tr("Rendement")} value={r.buyCost ? `${fmtNum((r.margin / r.buyCost) * 100, 1)} %` : null} sub="marge / coût d’achat" />
      </MetricGrid>
      <ResultBreakdown
        rows={[
          { label: 'Achat', value: fmtGold(i.quantity * i.buyPrice) },
          { label: 'Taxe à l’import', value: fmtGold(r.importTax) },
          { label: 'Coût total', value: fmtGold(r.buyCost), strong: true },
          { label: 'Revente brute', value: fmtGold(r.revenue) },
          { label: i.market === 'local' ? tr('Taxe sur le revenu') : tr('Taxe à l’export'), value: fmtGold(r.sellerTax) },
          { label: 'Revente nette', value: fmtGold(r.net), strong: true },
        ]}
      />
    </>
  );
}

export const tradeDef: ToolDef<TradeInput, TradeResult> = {
  meta: getTool('commerce')!,
  schema,
  defaults: DEFAULTS,
  exampleNote: 'Exemple fictif : 100 unités achetées 1 et revendues 1,3 au marché local, taxe de 10 %.',
  compute: (rules, i) => trade(rules, i),
  Inputs,
  Results,
  formula: 'taxe = ⌊montant × taux⌋ au centime, minimum 0,01 ; marge = revente − taxe vendeur − (achat + taxe import)',
  transfers: [{ to: 'budget-or', label: 'Ajouter cette marge à mes revenus', hint: 'Envoie la marge nette comme gain commercial déjà net.', build: (r) => ({ ...BUDGET_DEFAULTS, tradeNet: Math.round(r.margin * 100) / 100 }) }],
  compare: (r) => [
    { id: 'margin', label: 'Marge nette', value: r.margin, format: fmtGold, kind: 'gain' },
    { id: 'taxes', label: 'Taxes', value: r.importTax + r.sellerTax, format: fmtGold, kind: 'cost' },
    { id: 'be', label: 'Prix d’équilibre', value: r.breakEvenSell, format: (n) => fmtNum(n, 2), kind: 'neutral' },
  ],
  copy: (r, i) => ({ inputs: `${i.quantity} unités, achat ${i.buyPrice}, vente ${i.sellPrice}, marché ${i.market}`, outputs: `marge nette ${fmtGold(r.margin)} ; équilibre ${r.breakEvenSell ?? '—'}` }),
  summary: (r) => `Marge nette ${fmtGold(r.margin)}.`,
  labels: { market: 'marché', quantity: 'quantité', buyPrice: 'prix d’achat', sellPrice: 'prix de vente', sellerRate: 'taxe vendeur', buyerImportRate: 'taxe import', buyWithImport: 'import payé', tradeAgreement: 'accord commercial', stateless: 'sans pays' },
};

export default function TradeTool(props: { context: 'sheet' | 'standalone'; syncUrl: boolean }) {
  return <CalculatorShell def={tradeDef} {...props} />;
}
