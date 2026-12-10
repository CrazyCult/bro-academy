'use client';

import { tr } from '@/lib/tr';
import { CheckCircle2, CircleHelp, XCircle } from 'lucide-react';
import { z } from 'zod';
import { fmtGold, fmtInt, fmtNum } from '@/lib/formatting';
import { worldBank, type BankInput, type BankResult } from '@/lib/formulas/gold';
import { activeRuleset as rs } from '@/lib/rules/registry';
import { MATERIAL_LABELS, MATERIAL_ORDER } from '@/lib/rules/u29-2026-12-06';
import { getTool } from '@/lib/tools/registry';
import { CalculatorShell } from '../shared/CalculatorShell';
import { BarList, ChartPanel } from '../shared/charts';
import { AdvancedOptions, InputSection, NumericField, Segmented, SelectField } from '../shared/fields';
import { MetricGrid, Notice, ResultMetric } from '../shared/results';
import type { ToolDef } from '../shared/types';
import { applyFields } from '../shared/types';


const schema: z.ZodType<BankInput> = z.object({
  material: z.string().max(20),
  quantity: z.number(),
  avgPrice: z.number().nullable(),
  avgUnit: z.enum(['unit', 'hundred']),
  playerLevel: z.number().nullable(),
  envelope: z.number().nullable(),
  marketPrice: z.number().nullable(),
  marketUnit: z.enum(['unit', 'hundred']),
  marketFees: z.number(),
});

const DEFAULTS: BankInput = {
  material: 'iron', quantity: 1000, avgPrice: 5, avgUnit: 'hundred', playerLevel: null, envelope: null, marketPrice: null, marketUnit: 'hundred', marketFees: 0,
};

function Inputs({ value: v, onChange }: { value: BankInput; onChange: (n: BankInput) => void }) {
  const set = (p: Partial<BankInput>) => onChange({ ...v, ...p });
  const b = rs.worldBank;
  return (
    <>
      <InputSection title={tr("Vente")}>
        <SelectField name="material" label={tr("Matière première")} value={v.material} options={[...MATERIAL_ORDER.map((m) => ({ value: m, label: MATERIAL_LABELS[m] })), { value: 'other', label: 'Autre matière première' }]} onChange={(material) => set({ material })} help="N’influence pas le calcul : seul le cours compte." />
        <NumericField name="quantity" label={tr("Quantité")} unit="unités" integer value={v.quantity} onChange={(x) => set({ quantity: x ?? 0 })} help={`Minimum ${b.minQuantity.value} unités.`} />
        <NumericField name="avgPrice" label={tr("Cours moyen global sur 7 jours")} unit={v.avgUnit === 'hundred' ? 'gold/100' : 'gold/u'} value={v.avgPrice} onChange={(avgPrice) => set({ avgPrice })} help="Relevé par toi dans le jeu : le site ne connaît aucun cours." />
        <Segmented name="avgUnit" label={tr("Unité du cours")} value={v.avgUnit} options={[{ value: 'hundred', label: '/ 100 unités' }, { value: 'unit', label: '/ unité' }]} onChange={(avgUnit) => set({ avgUnit })} />
        <NumericField name="playerLevel" label={tr("Niveau joueur")} integer optional value={v.playerLevel} onChange={(playerLevel) => set({ playerLevel })} help={`Niveau ${b.minLevel.value} requis.`} />
        <NumericField name="envelope" label={tr("Enveloppe collective restante")} unit="gold" optional value={v.envelope} onChange={(envelope) => set({ envelope })} help={`${fmtInt(b.dailyEnvelope.value)} gold par jour pour tous ; si tu la connais.`} />
      </InputSection>
      <AdvancedOptions title={tr("Comparer avec une vente au marché")} active={v.marketPrice !== null ? 1 : 0} defaultOpen={v.marketPrice !== null}>
        <NumericField name="marketPrice" label={tr("Prix de vente au marché")} unit={v.marketUnit === 'hundred' ? 'gold/100' : 'gold/u'} optional value={v.marketPrice} onChange={(marketPrice) => set({ marketPrice })} />
        <Segmented name="marketUnit" label={tr("Unité")} value={v.marketUnit} options={[{ value: 'hundred', label: '/ 100' }, { value: 'unit', label: '/ unité' }]} onChange={(marketUnit) => set({ marketUnit })} />
        <NumericField name="marketFees" label={tr("Taxes et frais de marché")} unit="%" value={v.marketFees} onChange={(x) => set({ marketFees: x ?? 0 })} className="sm:col-span-2" />
      </AdvancedOptions>
    </>
  );
}

function Results({ r: calc, input: i }: { r: { result: BankResult }; input: BankInput }) {
  const r = calc.result;
  const b = rs.worldBank;
  const bankGold = r.expectedWithEnvelope ?? r.expected;
  return (
    <>
      <MetricGrid cols={3}>
        <div className="col-span-2 sm:col-span-3">
          <ResultMetric size="primary" tone="accent" label={tr("Recette attendue")} value={fmtGold(bankGold)} unit="gold" testId="bank-expected"
            sub={r.expectedWithEnvelope !== null ? `${fmtInt(r.sellable)} unités achetables avec l’enveloppe saisie` : 'si l’enveloppe du jour est disponible'} />
        </div>
        <ResultMetric label={tr("Prix bancaire")} value={fmtNum(r.bank100, 2)} unit="gold / 100" testId="bank-price"
          sub={r.clamped === 'min' ? `plancher ${fmtNum(b.minPrice100.value, 2)} appliqué` : r.clamped === 'max' ? `plafond ${fmtNum(b.maxPrice100.value, 2)} appliqué` : `${fmtNum(b.ratioOfGlobalAverage.value * 100, 0)} % du cours ${fmtNum(r.avg100, 2)}`} />
        <ResultMetric label={tr("Vente au marché (nette)")} value={r.market ? fmtGold(r.market.net) : null} unit="gold" sub={r.market ? `brut ${fmtGold(r.market.gross)}, frais ${fmtGold(r.market.fees)}` : 'prix de marché à saisir'} />
        <ResultMetric label={tr("Écart marché − banque")} value={r.difference === null ? null : (r.difference >= 0 ? '+' : '−') + fmtGold(Math.abs(r.difference))} unit="gold" />
      </MetricGrid>

      <ul className="m-0 grid list-none gap-1.5 p-0 sm:grid-cols-3">
        {r.conditions.map((c) => {
          const Icon = c.ok === null ? CircleHelp : c.ok ? CheckCircle2 : XCircle;
          const color = c.ok === null ? 'var(--muted)' : c.ok ? 'var(--positive)' : 'var(--danger)';
          return (
            <li key={c.label} className="flex items-start gap-2 rounded-lg border border-line px-2.5 py-2 text-[13px]">
              <Icon size={16} aria-hidden="true" className="mt-0.5 flex-none" style={{ color }} />
              <span>
                {tr(c.label)}
                <span className="meta block">{c.ok === null ? 'inconnu' : c.ok ? 'rempli' : tr('non rempli')}</span>
              </span>
            </li>
          );
        })}
      </ul>

      {r.market ? (
        <ChartPanel title={tr("Recette selon le canal de vente")} unit="gold" table={
          <table className="tbl"><tbody>
            <tr><td>{tr("Banque mondiale")}</td><td className="n">{fmtGold(bankGold)}</td></tr>
            <tr><td>{tr("Marché (net)")}</td><td className="n">{fmtGold(r.market.net)}</td></tr>
          </tbody></table>
        }>
          <BarList bars={[
            { label: 'Banque mondiale', value: bankGold, display: `${fmtGold(bankGold)} gold`, highlight: bankGold >= r.market.net },
            { label: `Marché (net, ${fmtNum(i.marketFees, 1)} % de frais)`, value: r.market.net, display: `${fmtGold(r.market.net)} gold`, highlight: r.market.net > bankGold },
          ]} />
        </ChartPanel>
      ) : null}
      <Notice tone="info">{tr("Acheteur de dernier recours : la Banque mondiale ne garantit pas un bénéfice. Compare avec ton coût réel de production.")}</Notice>
    </>
  );
}

export const bankDef: ToolDef<BankInput, BankResult> = {
  meta: getTool('banque-mondiale')!,
  schema,
  defaults: DEFAULTS,
  exampleNote: 'Cas de test du cahier des charges (cours 5 gold / 100, 1 000 unités) : ce n’est pas un cours réel.',
  compute: (rules, i) => worldBank(rules, i),
  Inputs,
  Results,
  formula: ['prix bancaire /100 = clamp(0,70 × cours moyen 7 j, 2,50, 5,00)', 'recette = floor(quantité × prix / 100 × 100) / 100   [gold]'].join('\n'),
  profile: (p, i) => applyFields(i, [['playerLevel', 'niveau joueur', p.level]]),
  compare: (r) => [
    { id: 'price', label: 'Prix bancaire', value: r.bank100, format: (n) => fmtNum(n, 2), unit: 'gold/100', kind: 'neutral' },
    { id: 'expected', label: 'Recette banque', value: r.expectedWithEnvelope ?? r.expected, format: fmtGold, unit: 'gold', kind: 'gain' },
    { id: 'market', label: 'Recette marché nette', value: r.market?.net ?? null, format: fmtGold, unit: 'gold', kind: 'gain' },
  ],
  copy: (r, i) => ({
    inputs: `${fmtInt(i.quantity)} unités, cours moyen ${fmtNum(r.avg100, 2)} gold/100`,
    outputs: `prix bancaire ${fmtNum(r.bank100, 2)} gold/100, recette ${fmtGold(r.expectedWithEnvelope ?? r.expected)} gold${r.market ? `, marché net ${fmtGold(r.market.net)} gold` : ''}`,
  }),
  summary: (r) => `Prix bancaire ${fmtNum(r.bank100, 2)} gold pour 100, recette ${fmtGold(r.expectedWithEnvelope ?? r.expected)} gold.`,
  labels: { material: 'matière', quantity: 'quantité', avgPrice: 'cours moyen', avgUnit: 'unité du cours', playerLevel: 'niveau', envelope: 'enveloppe', marketPrice: 'prix marché', marketUnit: 'unité marché', marketFees: 'frais de marché' },
};

export default function BankTool(props: { context: 'sheet' | 'standalone'; syncUrl: boolean }) {
  return <CalculatorShell def={bankDef} {...props} />;
}
