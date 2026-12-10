'use client';

import { tr } from '@/lib/tr';
import { z } from 'zod';
import { fmtInt, fmtNum, fmtPct } from '@/lib/formatting';
import { teamCombat, type SideResult, type TeamInput, type TeamResult } from '@/lib/formulas/military';
import { getTool } from '@/lib/tools/registry';
import { CalculatorShell } from '../shared/CalculatorShell';
import { BarList, ChartPanel } from '../shared/charts';
import { InputSection, Segmented } from '../shared/fields';
import { MetricGrid, Notice, ResultMetric } from '../shared/results';
import type { ToolDef } from '../shared/types';
import { NO_SIDE_BONUS } from '../shared-defaults';
import { SideEditor, newRow, sideShape } from './SideEditor';

const schema: z.ZodType<TeamInput> = z.object({ mode: z.enum(['land', 'rebellion']), attacker: sideShape, defender: sideShape });
const DEFAULTS: TeamInput = {
  mode: 'land',
  attacker: { name: 'Attaquants', bonuses: { ...NO_SIDE_BONUS }, rows: [{ ...newRow(0), label: 'Noyau actif', count: 8 }, { ...newRow(1), label: 'Renforts', count: 5, level: 20, strength: 40, energy: 200 }] },
  defender: { name: 'Défenseurs', bonuses: { ...NO_SIDE_BONUS, militaryIndex: 4, electricity: 10 }, rows: [{ ...newRow(0), label: 'Défense', count: 10, level: 25, strength: 80 }] },
};

function Inputs({ value: v, onChange }: { value: TeamInput; onChange: (n: TeamInput) => void }) {
  return (
    <>
      <InputSection title={tr("Guerre")}>
        <Segmented name="mode" label={tr("Type")} value={v.mode} options={[{ value: 'land', label: 'Terrestre' }, { value: 'rebellion', label: 'Rébellion' }]} onChange={(mode) => onChange({ ...v, mode })} help="Une rébellion se joue dans une seule région ; chacun choisit son camp." className="sm:col-span-2" />
      </InputSection>
      <SideEditor prefix="attacker" side={v.attacker} onChange={(attacker) => onChange({ ...v, attacker })} legend={v.mode === 'rebellion' ? 'Rebelles' : tr('Attaquants (région d’appui)')} />
      <SideEditor prefix="defender" side={v.defender} onChange={(defender) => onChange({ ...v, defender })} legend={v.mode === 'rebellion' ? 'Loyalistes' : tr('Défenseurs (région contestée)')} />
    </>
  );
}

function SideTable({ s }: { s: SideResult }) {
  return (
    <div className="scroll-x rounded-xl border border-line">
      <table className="tbl">
        <caption className="meta px-3 pt-2 text-left">{tr(s.name)}</caption>
        <thead><tr><th>{tr("Groupe")}</th><th className="n">{tr("Joueurs")}</th><th className="n">{tr("Dégâts attendus")}</th><th className="n">{tr("Unités brûlées")}</th><th className="n">{tr("Énergie")}</th></tr></thead>
        <tbody>
          {s.rows.map((r, k) => <tr key={k}><td>{r.label}</td><td className="n">{fmtInt(r.count)}</td><td className="n">{fmtInt(r.expected)}</td><td className="n">{fmtInt(r.units)}</td><td className="n">{fmtInt(r.energy)}</td></tr>)}
          <tr className="font-bold"><td>{tr("Total")}</td><td className="n">{fmtInt(s.rows.reduce((a, r) => a + r.count, 0))}</td><td className="n">{fmtInt(s.expected)}</td><td className="n">{fmtInt(s.units)}</td><td className="n">{fmtInt(s.energy)}</td></tr>
        </tbody>
      </table>
    </div>
  );
}

function Results({ r: calc, input: i }: { r: { result: TeamResult }; input: TeamInput }) {
  const r = calc.result;
  const lead = r.leader === 'attacker' ? r.attacker.name : r.leader === 'defender' ? r.defender.name : null;
  const max = Math.max(r.attacker.max, r.defender.max, 1);
  return (
    <>
      <MetricGrid cols={3}>
        <div className="col-span-2 sm:col-span-3">
          <ResultMetric size="primary" tone="accent" label={tr("En tête sur les dégâts attendus")} value={lead ?? 'égalité (défense tenue)'} testId="team-leader"
            sub={r.ratio === null ? undefined : `rapport ${fmtNum(r.ratio, 2)} : 1 (${i.mode === 'rebellion' ? 'rebelles' : 'attaquants'} / ${i.mode === 'rebellion' ? 'loyalistes' : tr('défenseurs')})`} />
        </div>
        <ResultMetric label={r.attacker.name} value={fmtInt(r.attacker.expected)} sub={`${fmtInt(r.attacker.min)} à ${fmtInt(r.attacker.max)}`} />
        <ResultMetric label={r.defender.name} value={fmtInt(r.defender.expected)} sub={`${fmtInt(r.defender.min)} à ${fmtInt(r.defender.max)}`} />
        <ResultMetric label={tr("Bâtiments rasés")} value={fmtPct(r.devastation, 0)} sub={r.devastatedRegion} />
      </MetricGrid>
      <ChartPanel title={tr("Dégâts attendus par camp")} unit="dégâts" table={<table className="tbl"><tbody>{[r.attacker, r.defender].map((s) => <tr key={s.name}><td>{s.name}</td><td className="n">{fmtInt(s.expected)}</td></tr>)}</tbody></table>}>
        <BarList max={max} bars={[r.attacker, r.defender].map((s, k) => ({ label: s.name, value: s.expected, display: fmtInt(s.expected), segments: [{ value: 1, color: k === 0 ? 'var(--cat-militaire)' : 'var(--cat-progression)', label: s.name }] }))} />
      </ChartPanel>
      {r.attacker.min < r.defender.max && r.defender.min < r.attacker.max ? <Notice tone="info">{tr("Les fourchettes se chevauchent : le tirage (±10 %, critiques) peut renverser l’issue.")}</Notice> : null}
      <SideTable s={r.attacker} />
      <SideTable s={r.defender} />
    </>
  );
}

export const teamDef: ToolDef<TeamInput, TeamResult> = {
  meta: getTool('combat-collectif')!,
  schema,
  defaults: DEFAULTS,
  exampleNote: 'Exemple fictif : groupes anonymes, à remplacer par tes propres hypothèses de mobilisation.',
  compute: (rules, i) => teamCombat(rules, i),
  Inputs,
  Results,
  formula: ['dégâts d’un groupe = joueurs × dégâts attendus d’une frappe (formule de la fiche 09)', 'issue : l’attaquant doit être strictement devant à la fin des 24 h', 'rasé = 10 % + 40 % × min(1, dégâts du perdant / dégâts du gagnant)'].join('\n'),
  compare: (r) => [
    { id: 'att', label: 'Dégâts attaquants', value: r.attacker.expected, format: fmtInt, kind: 'gain' },
    { id: 'def', label: 'Dégâts défenseurs', value: r.defender.expected, format: fmtInt, kind: 'neutral' },
    { id: 'ratio', label: 'Rapport A / D', value: r.ratio, format: (n) => fmtNum(n, 2), kind: 'gain' },
    { id: 'dev', label: 'Bâtiments rasés', value: r.devastation, format: (n) => fmtPct(n, 0), kind: 'neutral' },
  ],
  copy: (r) => ({ inputs: `${r.attacker.name} vs ${r.defender.name}`, outputs: `${fmtInt(r.attacker.expected)} contre ${fmtInt(r.defender.expected)} dégâts attendus ; rasé ${fmtPct(r.devastation, 0)}` }),
  summary: (r) => `${r.attacker.name} ${fmtInt(r.attacker.expected)}, ${r.defender.name} ${fmtInt(r.defender.expected)}.`,
  labels: { mode: 'type de guerre' },
};

export default function TeamTool(props: { context: 'sheet' | 'standalone'; syncUrl: boolean }) {
  return <CalculatorShell def={teamDef} {...props} />;
}
