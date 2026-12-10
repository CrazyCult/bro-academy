'use client';

import { tr } from '@/lib/tr';
import { z } from 'zod';
import { fmtInt, fmtPct } from '@/lib/formatting';
import { naval, type NavalInput, type NavalResult } from '@/lib/formulas/military';
import { getTool } from '@/lib/tools/registry';
import { CalculatorShell } from '../shared/CalculatorShell';
import { BarList, ChartPanel } from '../shared/charts';
import { InputSection, ToggleField } from '../shared/fields';
import { MetricGrid, Notice, ResultMetric } from '../shared/results';
import type { ToolDef } from '../shared/types';
import { NO_SIDE_BONUS } from '../shared-defaults';
import { SideEditor, newRow, sideShape } from './SideEditor';

const schema: z.ZodType<NavalInput> = z.object({ attacker: sideShape, defender: sideShape, assaultAttacker: sideShape, assaultDefender: sideShape, includeAssault: z.boolean() });
const ship = (k: number, count: number, energy: number) => ({ ...newRow(k, 'ships'), count, energy });
const DEFAULTS: NavalInput = {
  attacker: { name: 'Flotte attaquante', bonuses: { ...NO_SIDE_BONUS }, rows: [{ ...ship(0, 6, 400), label: 'Marins' }] },
  defender: { name: 'Flotte défensive', bonuses: { ...NO_SIDE_BONUS }, rows: [{ ...ship(0, 4, 400), label: 'Garde côtière' }] },
  assaultAttacker: { name: 'Assaut — attaquants', bonuses: { ...NO_SIDE_BONUS }, rows: [{ ...newRow(0), label: 'Troupes', count: 8 }] },
  assaultDefender: { name: 'Assaut — défenseurs', bonuses: { ...NO_SIDE_BONUS }, rows: [{ ...newRow(0), label: 'Défense', count: 8 }] },
  includeAssault: true,
};

function Inputs({ value: v, onChange }: { value: NavalInput; onChange: (n: NavalInput) => void }) {
  return (
    <>
      <p className="meta m-0">{tr("1. Débarquement (24 h) : navires seulement, des deux côtés.")}</p>
      <SideEditor prefix="attacker" side={v.attacker} onChange={(attacker) => onChange({ ...v, attacker })} units={['ships']} />
      <SideEditor prefix="defender" side={v.defender} onChange={(defender) => onChange({ ...v, defender })} units={['ships']} />
      <InputSection title={tr("2. Assaut (24 h)")}>
        <ToggleField name="includeAssault" label={tr("Simuler aussi l’assaut si le débarquement réussit")} checked={v.includeAssault} onChange={(includeAssault) => onChange({ ...v, includeAssault })} />
      </InputSection>
      {v.includeAssault ? (
        <>
          <SideEditor prefix="assaultAttacker" side={v.assaultAttacker} onChange={(assaultAttacker) => onChange({ ...v, assaultAttacker })} legend="Attaquants (depuis leur région côtière)" />
          <SideEditor prefix="assaultDefender" side={v.assaultDefender} onChange={(assaultDefender) => onChange({ ...v, assaultDefender })} legend="Défenseurs (région ciblée)" />
        </>
      ) : null}
    </>
  );
}

function Results({ r: calc }: { r: { result: NavalResult }; input: NavalInput }) {
  const r = calc.result;
  const A = r.landingAttacker.expected;
  const D = r.landingDefender.expected;
  return (
    <>
      <MetricGrid cols={3}>
        <div className="col-span-2 sm:col-span-3">
          <ResultMetric size="primary" tone={r.landingWon ? 'accent' : 'danger'} label={tr("Débarquement")} value={r.landingWon ? tr('réussi') : tr('repoussé')} testId="naval-landing"
            sub={`${fmtInt(A)} contre ${fmtInt(D)} dégâts attendus${r.landingWon ? ` ; avance d’assaut ${fmtInt(r.headStart)}` : ' : la guerre s’arrête, rien n’est rasé'}`} />
        </div>
        <ResultMetric label={tr("Avance de l’attaquant")} value={r.landingWon ? fmtInt(r.headStart) : null} sub="⌊(A − D) / 2⌋, défenseur à 0" />
        <ResultMetric label={tr("Assaut")} value={r.assaultLeader === null ? null : r.assaultLeader === 'attacker' ? tr('région prise') : tr('repoussé')} tone={r.assaultLeader === 'attacker' ? 'positive' : r.assaultLeader ? 'danger' : 'neutral'}
          sub={r.assaultTotalAttacker === null ? 'non simulé' : `${fmtInt(r.assaultTotalAttacker)} (avance comprise) contre ${fmtInt(r.assaultDefender!.expected)}`} />
        <ResultMetric label={tr("Bâtiments rasés")} value={r.devastation === null ? null : fmtPct(r.devastation, 0)} sub={r.assaultLeader === 'attacker' ? 'dans la région prise' : r.assaultLeader ? 'dans la région côtière de l’attaquant' : undefined} />
      </MetricGrid>
      <ChartPanel title={tr("Débarquement : dégâts attendus")} unit="dégâts" table={<table className="tbl"><tbody><tr><td>{r.landingAttacker.name}</td><td className="n">{fmtInt(A)}</td></tr><tr><td>{r.landingDefender.name}</td><td className="n">{fmtInt(D)}</td></tr></tbody></table>}>
        <BarList max={Math.max(A, D, 1)} bars={[{ label: r.landingAttacker.name, value: A, display: fmtInt(A), segments: [{ value: 1, color: 'var(--cat-militaire)', label: 'A' }] }, { label: r.landingDefender.name, value: D, display: fmtInt(D), segments: [{ value: 1, color: 'var(--cat-progression)', label: 'D' }] }]} />
      </ChartPanel>
      <Notice tone="info">{tr("Chaque navire frappe comme 4 armes de son tier, par blocs entiers de 40 énergie ; nombre de navires par bloc = même règle de niveau que les armes.")}</Notice>
    </>
  );
}

export const navalDef: ToolDef<NavalInput, NavalResult> = {
  meta: getTool('naval')!,
  schema,
  defaults: DEFAULTS,
  exampleNote: 'Exemple fictif : 6 marins contre 4 au débarquement, puis 8 contre 8 à l’assaut.',
  compute: (rules, i) => naval(rules, i),
  Inputs,
  Results,
  formula: ['débarquement : navires, blocs de 40 énergie, 1 navire = 4 armes du tier', 'attaquant strictement devant → assaut avec ⌊(A − D)/2⌋ d’avance', 'assaut : règles terrestres, armes ou drones'].join('\n'),
  compare: (r) => [
    { id: 'A', label: 'Débarquement attaquants', value: r.landingAttacker.expected, format: fmtInt, kind: 'gain' },
    { id: 'D', label: 'Débarquement défenseurs', value: r.landingDefender.expected, format: fmtInt, kind: 'neutral' },
    { id: 'head', label: 'Avance d’assaut', value: r.headStart, format: fmtInt, kind: 'gain' },
  ],
  copy: (r) => ({ inputs: `${r.landingAttacker.name} vs ${r.landingDefender.name}`, outputs: `débarquement ${r.landingWon ? `réussi, avance ${fmtInt(r.headStart)}` : 'repoussé'}${r.assaultLeader ? ` ; assaut ${r.assaultLeader === 'attacker' ? tr('gagné') : 'perdu'}` : ''}` }),
  summary: (r) => `Débarquement ${r.landingWon ? tr('réussi') : tr('repoussé')}.`,
  labels: { includeAssault: 'assaut simulé' },
};

export default function NavalTool(props: { context: 'sheet' | 'standalone'; syncUrl: boolean }) {
  return <CalculatorShell def={navalDef} {...props} />;
}
