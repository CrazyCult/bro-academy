'use client';

import { tr } from '@/lib/tr';
import { z } from 'zod';
import { fmtInt, fmtNum } from '@/lib/formatting';
import { weaponRoi, type WeaponRoiInput, type WeaponRoiRow } from '@/lib/formulas/combat-u29';
import { getTool } from '@/lib/tools/registry';
import { CalculatorShell } from '../shared/CalculatorShell';
import { BarList, ChartPanel } from '../shared/charts';
import { InputSection, NumericField } from '../shared/fields';
import { MetricGrid, Notice, ResultMetric } from '../shared/results';
import { applyFields, type ToolDef } from '../shared/types';
import { MILBUDGET_DEFAULTS } from '../shared-defaults';
import { STRIKE_BASE_DEFAULTS, StrikeFields, strikeBaseShape, strikeLabels } from './StrikeFields';

type R = { rows: WeaponRoiRow[]; best: number | null; xp: number };
const schema: z.ZodType<WeaponRoiInput> = z.object({ ...strikeBaseShape, prices: z.array(z.number().nullable()).length(5) });
const DEFAULTS: WeaponRoiInput = { ...STRIKE_BASE_DEFAULTS, prices: [null, null, null, null, null] };

function Inputs({ value: v, onChange }: { value: WeaponRoiInput; onChange: (n: WeaponRoiInput) => void }) {
  return (
    <StrikeFields value={v} onChange={onChange}>
      <InputSection title={tr("Prix d’une arme (gold), relevés au marché")} cols={3}>
        {v.prices.map((p, k) => (
          <NumericField key={k} name={`prices.${k}`} label={`T${k + 1}`} unit="gold" optional value={p} onChange={(x) => onChange({ ...v, prices: v.prices.map((q, j) => (j === k ? x : q)) })} />
        ))}
      </InputSection>
    </StrikeFields>
  );
}

function Results({ r: calc }: { r: { result: R }; input: WeaponRoiInput }) {
  const r = calc.result;
  const best = r.rows.find((x) => x.tier === r.best);
  const priced = r.rows.filter((x) => x.costPer1000 !== null);
  return (
    <>
      <MetricGrid cols={3}>
        <div className="col-span-2 sm:col-span-3">
          <ResultMetric size="primary" tone="accent" label={tr("Tier le moins cher par dégât")} value={best ? `T${best.tier}` : null} testId="weapons-best"
            sub={best ? `${fmtNum(best.costPer1000!, 2)} gold pour 1 000 dégâts` : 'Saisis au moins un prix'} />
        </div>
        <ResultMetric label={tr("Armes brûlées (tous tiers)")} value={fmtInt(r.rows[0]?.weapons ?? 0)} sub="ne dépend pas du tier" />
        <ResultMetric label={tr("XP (tous tiers)")} value={fmtInt(r.xp)} unit="XP" sub="identique quel que soit le tier" />
      </MetricGrid>
      <div className="scroll-x rounded-xl border border-line">
        <table className="tbl">
          <thead><tr><th>{tr("Tier")}</th><th className="n">{tr("Dégâts")}</th><th className="n">{tr("Dégâts / énergie")}</th><th className="n">{tr("Coût")}</th><th className="n">{tr("Gold / 1 000 dégâts")}</th></tr></thead>
          <tbody>
            {r.rows.map((x) => (
              <tr key={x.tier} style={{ fontWeight: x.tier === r.best ? 700 : undefined }}>
                <td>T{x.tier}{x.tier === r.best ? ' ✓' : ''}</td>
                <td className="n">{fmtInt(x.damage)}</td>
                <td className="n">{fmtNum(x.damagePerEnergy, 1)}</td>
                <td className="n">{x.cost === null ? '—' : fmtNum(x.cost, 2)}</td>
                <td className="n">{x.costPer1000 === null ? '—' : fmtNum(x.costPer1000, 2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {priced.length ? (
        <ChartPanel title={tr("Coût pour 1 000 dégâts")} unit="gold" table={<p className="meta m-0">{tr("Voir le tableau ci-dessus.")}</p>}>
          <BarList bars={priced.map((x) => ({ label: `T${x.tier}`, value: x.costPer1000!, display: fmtNum(x.costPer1000!, 2), highlight: x.tier === r.best }))} />
        </ChartPanel>
      ) : (
        <Notice tone="info">{tr("Le site ne connaît aucun cours : saisis les prix observés au marché pour comparer les tiers.")}</Notice>
      )}
    </>
  );
}

export const weaponsDef: ToolDef<WeaponRoiInput, R> = {
  transfers: [
    {
      to: 'budget-militaire',
      label: 'Budgéter avec le tier le plus rentable',
      hint: 'Envoie le tier au meilleur coût par dégât et son prix.',
      build: (r, i) => (r.best === null ? null : { ...MILBUDGET_DEFAULTS, level: i.level, strength: i.strength, tier: r.best, weaponPrice: i.prices[r.best - 1] ?? null, bonuses: { militaryIndex: i.militaryIndex, electricity: i.electricity, crown: i.crown, nationalism: i.nationalism, capitalLost: i.capitalLost } }),
    },
  ],
  meta: getTool('armes')!,
  schema,
  defaults: DEFAULTS,
  exampleNote: 'Exemple : niveau 30, Force 100, 300 énergie ; prix à saisir.',
  compute: (rules, i) => weaponRoi(rules, i),
  Inputs,
  Results,
  formula: 'coût / 1 000 dégâts = (armes brûlées × prix du tier) / dégâts du tier × 1 000\ndégâts du tier = dégâts T1 × 1 / 1,5 / 2 / 2,5 / 3',
  profile: (p, i) => applyFields(i, [['level', 'niveau', p.level], ['strength', 'Force', p.strength]]),
  compare: (r) => [
    { id: 'best', label: 'Tier le moins cher', value: r.best, format: (n) => `T${n}`, kind: 'neutral' },
    ...r.rows.map((x) => ({ id: `c${x.tier}`, label: `Gold / 1 000 dégâts T${x.tier}`, value: x.costPer1000, format: (n: number) => fmtNum(n, 2), kind: 'cost' as const })),
  ],
  copy: (r, i) => ({
    inputs: `niveau ${i.level}, Force ${i.strength}, ${i.energy} énergie ; prix ${i.prices.map((p, k) => `T${k + 1} ${p ?? '—'}`).join(', ')}`,
    outputs: r.rows.map((x) => `T${x.tier} ${x.costPer1000 === null ? '—' : fmtNum(x.costPer1000, 2)}`).join(', ') + ' gold / 1 000 dégâts',
  }),
  summary: (r) => (r.best ? `T${r.best} est le moins cher par dégât.` : 'Prix à saisir.'),
  labels: { ...strikeLabels, prices: 'prix' },
};

export default function WeaponsTool(props: { context: 'sheet' | 'standalone'; syncUrl: boolean }) {
  return <CalculatorShell def={weaponsDef} {...props} />;
}
