'use client';

import { pick, tr } from '@/lib/tr';
import { z } from 'zod';
import { fmtGold, fmtInt } from '@/lib/formatting';
import { COMPANY_LABELS, companyUpgrade, type CompanyKind, type UpgradeInput, type UpgradeResult } from '@/lib/formulas/economy-u29';
import { companyLevelExp } from '@/lib/formulas/industry';
import { activeRuleset as rs } from '@/lib/rules/registry';
import { getTool } from '@/lib/tools/registry';
import { CalculatorShell } from '../shared/CalculatorShell';
import { InputSection, NumericField, SelectField, ToggleField } from '../shared/fields';
import { Disclosure, MetricGrid, Notice, ResultMetric } from '../shared/results';
import type { ToolDef } from '../shared/types';
import { goalFrom } from '../shared-defaults';

const KINDS = Object.keys(COMPANY_LABELS) as CompanyKind[];
const schema: z.ZodType<UpgradeInput> = z.object({ kind: z.enum(['raw', 'factory', 'light', 'heavy']), ironMine: z.boolean(), tier: z.number(), from: z.number(), to: z.number(), materialPrice: z.number().nullable() });
const DEFAULTS: UpgradeInput = { kind: 'factory', ironMine: false, tier: 1, from: 1, to: 5, materialPrice: null };

function Inputs({ value: v, onChange }: { value: UpgradeInput; onChange: (n: UpgradeInput) => void }) {
  const set = (p: Partial<UpgradeInput>) => onChange({ ...v, ...p });
  return (
    <>
      <InputSection title={tr("Entreprise")}>
        <SelectField name="kind" label={tr("Type")} value={v.kind} options={KINDS.map((k) => ({ value: k, label: COMPANY_LABELS[k] }))} onChange={(kind) => set({ kind })} className="sm:col-span-2" />
        {v.kind === 'raw' ? <ToggleField name="ironMine" label={tr("C’est une mine de fer")} checked={v.ironMine} onChange={(ironMine) => set({ ironMine })} /> : null}
        {v.kind === 'factory' ? <SelectField name="tier" label={tr("Tier de l’usine")} value={String(v.tier)} options={[1, 2, 3, 4, 5].map((t) => ({ value: String(t), label: `T${t}` }))} onChange={(t) => set({ tier: Number(t) })} /> : null}
      </InputSection>
      <InputSection title={tr("Niveaux")}>
        <NumericField name="from" label={tr("Niveau actuel")} integer value={v.from} onChange={(x) => set({ from: x ?? 1 })} />
        <NumericField name="to" label={tr("Niveau visé")} integer value={v.to} onChange={(x) => set({ to: x ?? 1 })} slider={{ min: 1, max: 30 }} />
        <NumericField name="materialPrice" label={tr("Prix d’une unité du matériau brûlé")} unit="gold" optional value={v.materialPrice} onChange={(materialPrice) => set({ materialPrice })} className="sm:col-span-2" />
      </InputSection>
    </>
  );
}

/** EXP cumulée de from à to. */
function expTotal(i: UpgradeInput): number {
  let t = 0;
  for (let n = i.from + 1; n <= i.to; n++) t += companyLevelExp(rs, i.kind, i.tier, n);
  return t;
}

function Results({ r: calc, input: i }: { r: { result: UpgradeResult }; input: UpgradeInput }) {
  const r = calc.result;
  return (
    <>
      <MetricGrid cols={3}>
        <div className="col-span-2 sm:col-span-3">
          <ResultMetric size="primary" tone="accent" label={tr("Coût total")} value={r.total === null ? null : fmtGold(r.total)} unit="gold" testId="upgrade-total" sub={r.total === null ? 'Prix du matériau à saisir' : `niveau ${i.from} → ${i.to}`} />
        </div>
        <ResultMetric label={tr("Gold")} value={fmtGold(r.gold)} unit="gold" />
        <ResultMetric label={tr("Matériau brûlé")} value={fmtInt(r.burn)} unit="unités" sub={r.material} />
        <ResultMetric label={tr("EXP d’entreprise")} value={fmtInt(expTotal(i))} sub="1 EXP par unité produite ; formule déduite du tableau du Book" />
      </MetricGrid>
      <Notice tone="info">{pick(
        `EXP requise : tableau du Book (niveaux 2, 5, 10, 50), dont la formule ${i.kind === 'raw' ? '200' : '275'} × (n − 1)^1,5${i.kind === 'factory' || i.kind === 'heavy' ? ' × rendement du tier' : ''} retombe exactement ; statut provisoire. Une entreprise gagne 1 EXP par unité produite.`,
        `Required EXP: the Book’s table (levels 2, 5, 10, 50), matched exactly by the derived formula ${i.kind === 'raw' ? '200' : '275'} × (n − 1)^1.5${i.kind === 'factory' || i.kind === 'heavy' ? ' × tier yield' : ''}; provisional status. A company gains 1 EXP per unit produced.`,
      )}</Notice>
      <div className="scroll-x rounded-xl border border-line">
        <table className="tbl">
          <caption className="meta px-3 pt-2 text-left">{tr("Stocks de l’entreprise (correctif du 6 décembre)")}</caption>
          <thead><tr><th className="n">{tr("Niveau")}</th><th className="n">{tr("Stock de produit")}</th>{i.kind === 'factory' ? <th className="n">{tr("Stock de matière T")}{i.tier}</th> : null}{i.kind === 'light' || i.kind === 'heavy' ? <th className="n">{tr("Ligne d’input")}</th> : null}</tr></thead>
          <tbody>
            {r.stores.map((s) => (
              <tr key={s.level}><td className="n">{s.level}</td><td className="n">{fmtInt(s.product)}</td>{s.rawStore !== null ? <td className="n">{fmtInt(s.rawStore)}</td> : null}{s.inputLine !== null ? <td className="n">{fmtInt(s.inputLine)}</td> : null}</tr>
            ))}
          </tbody>
        </table>
      </div>
      {r.steps.length ? (
        <Disclosure title={`Détail des ${r.steps.length} améliorations`}>
          <table className="tbl">
            <thead><tr><th className="n">{tr("Vers le niveau")}</th><th className="n">{tr("Gold")}</th><th className="n">{tr("Burn")}</th></tr></thead>
            <tbody>{r.steps.map((s) => <tr key={s.level}><td className="n">{s.level}</td><td className="n">{fmtGold(s.gold)}</td><td className="n">{fmtInt(s.burn)}</td></tr>)}</tbody>
          </table>
        </Disclosure>
      ) : null}
    </>
  );
}

export const upgradeDef: ToolDef<UpgradeInput, UpgradeResult> = {
  meta: getTool('entreprise')!,
  schema,
  defaults: DEFAULTS,
  exampleNote: 'Exemple : usine T1 du niveau 1 au niveau 5 ; prix du fer à saisir.',
  compute: (rules, i) => companyUpgrade(rules, i),
  Inputs,
  Results,
  formula: 'vers le niveau n : 15 × n gold + round(18 × (n − 1)^1,5) unités brûlées + EXP (200 ou 275 × (n − 1)^1,5)',
  transfers: [{ to: 'financer-objectif', label: 'Financer ces améliorations', hint: 'Envoie le coût total (ou le seul gold si le prix manque).', build: (r) => goalFrom({ goal: Math.round((r.total ?? r.gold) * 100) / 100 }) }],
  compare: (r) => [
    { id: 'gold', label: 'Gold', value: r.gold, format: fmtGold, unit: 'gold', kind: 'cost' },
    { id: 'burn', label: 'Matériau brûlé', value: r.burn, format: fmtInt, unit: 'unités', kind: 'cost' },
    { id: 'total', label: 'Coût total', value: r.total, format: fmtGold, unit: 'gold', kind: 'cost' },
  ],
  copy: (r, i) => ({ inputs: `${tr(COMPANY_LABELS[i.kind])}, niveau ${i.from} → ${i.to}`, outputs: `${fmtGold(r.gold)} gold + ${fmtInt(r.burn)} ${r.material}${r.total !== null ? ` = ${fmtGold(r.total)} gold` : ''} + ${fmtInt(expTotal(i))} EXP` }),
  summary: (r) => `${fmtGold(r.gold)} gold et ${fmtInt(r.burn)} unités brûlées.`,
  labels: { kind: 'type', ironMine: 'mine de fer', tier: 'tier', from: 'niveau actuel', to: 'niveau visé', materialPrice: 'prix du matériau' },
};

export default function UpgradeTool(props: { context: 'sheet' | 'standalone'; syncUrl: boolean }) {
  return <CalculatorShell def={upgradeDef} {...props} />;
}
