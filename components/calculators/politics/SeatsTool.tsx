'use client';

import { tr } from '@/lib/tr';
import { Plus, Trash2 } from 'lucide-react';
import { z } from 'zod';
import { fmtInt, fmtNum, fmtPct } from '@/lib/formatting';
import { seatSimulation, type SeatInput, type SeatResult } from '@/lib/formulas/politics';
import { activeRuleset as rs } from '@/lib/rules/registry';
import { getTool } from '@/lib/tools/registry';
import { CalculatorShell } from '../shared/CalculatorShell';
import { BarList, ChartPanel } from '../shared/charts';
import { InputSection, NumericField, Segmented } from '../shared/fields';
import { MetricGrid, Notice, ResultMetric } from '../shared/results';
import type { ToolDef } from '../shared/types';
import { MAJORITY_DEFAULTS } from '../shared-defaults';

const schema: z.ZodType<SeatInput> = z.object({
  seats: z.number(),
  threshold: z.number(),
  parties: z.array(z.object({ name: z.string().max(40), votes: z.number(), age: z.number(), members: z.number().nullable() })).max(20),
});

const DEFAULTS: SeatInput = {
  seats: 20,
  threshold: 0,
  parties: [
    { name: 'Parti A', votes: 25, age: 2, members: 22 },
    { name: 'Parti B', votes: 16, age: 1, members: 14 },
    { name: 'Parti C', votes: 1, age: 3, members: null },
  ],
};

const COLORS = ['var(--accent-solid)', 'var(--cat-progression)', 'var(--cat-militaire)', 'var(--cat-diplomatie)', 'var(--cat-politique)', 'var(--cat-guides)'];

function Inputs({ value: v, onChange }: { value: SeatInput; onChange: (n: SeatInput) => void }) {
  const set = (p: Partial<SeatInput>) => onChange({ ...v, ...p });
  const setParty = (k: number, p: Partial<SeatInput['parties'][number]>) => set({ parties: v.parties.map((x, j) => (j === k ? { ...x, ...p } : x)) });
  return (
    <>
      <InputSection title={tr("Parlement")}>
        <Segmented name="seats" label={tr("Taille")} value={String(v.seats) as '20' | '40' | '60'} options={rs.politics.seatSizes.value.map((n) => ({ value: String(n) as '20' | '40' | '60', label: `${n} sièges` }))} onChange={(x) => set({ seats: Number(x) })} />
        <Segmented
          name="threshold"
          label={tr("Seuil électoral")}
          value={String(v.threshold) as '0' | '0.03' | '0.05'}
          options={rs.politics.thresholds.value.map((t) => ({ value: String(t) as '0' | '0.03' | '0.05', label: fmtPct(t, 0) }))}
          onChange={(x) => set({ threshold: Number(x) })}
          help="0 % par défaut ; se change par une loi à deux tiers."
        />
      </InputSection>
      <fieldset className="m-0 min-w-0 border-0 p-0">
        <legend className="micro mb-3 p-0 text-muted">{tr("Partis et voix (hypothèses)")}</legend>
        <div className="flex flex-col gap-3">
          {v.parties.map((p, k) => (
            <div key={k} className="rounded-xl border border-line p-3">
              <div className="mb-2 flex items-center gap-2">
                <span className="h-3 w-3 flex-none rounded-sm" style={{ background: COLORS[k % COLORS.length] }} aria-hidden="true" />
                <label className="flex min-w-0 flex-1 flex-col">
                  <span className="sr-only">{tr("Nom du parti ")}{k + 1}</span>
                  <input className="field" value={p.name} maxLength={40} onChange={(e) => setParty(k, { name: e.target.value })} />
                </label>
                <button type="button" className="btn btn-sm btn-ghost" aria-label={`${tr('Retirer')} ${tr(p.name)}`} onClick={() => set({ parties: v.parties.filter((_, j) => j !== k) })} disabled={v.parties.length <= 1}>
                  <Trash2 size={15} aria-hidden="true" />
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <NumericField name={`parties.${k}.votes`} label={tr("Voix")} integer value={p.votes} onChange={(x) => setParty(k, { votes: x ?? 0 })} />
                <NumericField name={`parties.${k}.age`} label={tr("Ancienneté")} integer value={p.age} onChange={(x) => setParty(k, { age: x ?? 1 })} help="1 = le plus ancien" />
                <NumericField name={`parties.${k}.members`} label={tr("Membres")} integer optional value={p.members} onChange={(x) => setParty(k, { members: x })} />
              </div>
            </div>
          ))}
          <button type="button" className="btn btn-sm self-start" disabled={v.parties.length >= 20} onClick={() => set({ parties: [...v.parties, { name: `Parti ${String.fromCharCode(65 + v.parties.length)}`, votes: 0, age: v.parties.length + 1, members: null }] })}>
            <Plus size={15} aria-hidden="true" />
            {tr("Ajouter un parti")}
          </button>
        </div>
      </fieldset>
    </>
  );
}

function Results({ r: calc, input: i }: { r: { result: SeatResult }; input: SeatInput }) {
  const r = calc.result;
  const lead = [...r.rows].sort((a, b) => b.seats - a.seats)[0];
  return (
    <>
      <MetricGrid cols={3}>
        <div className="col-span-2 sm:col-span-3">
          <ResultMetric size="primary" tone="accent" label={`${tr('Sièges de')} ${lead ? tr(lead.name) : '—'}`} value={lead ? `${lead.seats} / ${i.seats}` : null} testId="seats-lead"
            sub={lead ? `${fmtPct(lead.share, 1)} des voix → ${fmtPct(lead.seatShare, 1)} des sièges` : undefined} />
        </div>
        <ResultMetric label={tr("Majorité absolue")} value={fmtInt(r.majority)} unit="sièges" />
        <ResultMetric label={tr("Deux tiers")} value={fmtInt(r.twoThirds)} unit="sièges" sub="de tous les sièges, arrondi au supérieur" />
        <ResultMetric label={tr("Quotient")} value={fmtNum(r.quota, 2)} unit="voix / siège" sub={`${fmtInt(r.totalVotes)} voix au total`} />
      </MetricGrid>

      <ChartPanel title={tr("Répartition des sièges")} unit="sièges" table={<SeatTable r={r} />}>
        <BarList max={i.seats} bars={r.rows.map((x, k) => ({ label: tr(x.name), value: x.seats, display: tr(`${x.seats} sièges`), segments: [{ value: 1, color: COLORS[k % COLORS.length]!, label: x.name }] }))} />
      </ChartPanel>
      <SeatTable r={r} />
      {!r.thresholdApplied && i.threshold > 0 ? <Notice tone="info">{tr("Aucun parti n’atteint le seuil : il est ignoré pour ce scrutin.")}</Notice> : null}
    </>
  );
}

function SeatTable({ r }: { r: SeatResult }) {
  return (
    <div className="scroll-x rounded-xl border border-line">
      <table className="tbl">
        <thead><tr><th>{tr("Parti")}</th><th className="n">{tr("Voix")}</th><th className="n">{tr("Part")}</th><th className="n">{tr("Quotient exact")}</th><th className="n">{tr("Sièges")}</th><th className="n">{tr("+1 siège avec")}</th></tr></thead>
        <tbody>
          {r.rows.map((x, k) => (
            <tr key={x.name + k}>
              <td>{tr(x.name)}{!x.eligible && x.votes > 0 ? <span className="tag ml-2">{tr("sous le seuil")}</span> : null}{x.vacant ? <span className="tag ml-2" style={{ color: 'var(--warning)' }}>{x.vacant}{tr(" vacant")}{x.vacant > 1 ? 's' : ''}</span> : null}</td>
              <td className="n">{fmtInt(x.votes)}</td>
              <td className="n">{fmtPct(x.share, 1)}</td>
              <td className="n">{fmtNum(x.quota, 3)}{x.remainderSeat ? <span className="meta block">{tr("+1 au reste")}</span> : null}</td>
              <td className="n font-bold">{x.seats}</td>
              <td className="n">{r.nextSeatVotes[k]?.votes == null ? '—' : tr(`+${fmtInt(r.nextSeatVotes[k]!.votes!)} voix`)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export const seatsDef: ToolDef<SeatInput, SeatResult> = {
  transfers: [
    {
      to: 'majorite',
      label: 'Tester une loi avec ce parlement',
      hint: 'Envoie la taille, les sièges vacants et les sièges du premier parti comme Oui.',
      build: (r, i) => {
        const lead = [...r.rows].sort((a, b) => b.seats - a.seats)[0];
        return { ...MAJORITY_DEFAULTS, seats: i.seats, vacant: r.rows.reduce((a, x) => a + x.vacant, 0), yes: lead?.seats ?? 0, no: 0, abstain: 0 };
      },
    },
  ],
  meta: getTool('sieges')!,
  schema,
  defaults: DEFAULTS,
  exampleNote: 'Partis et voix fictifs : remplace-les par les résultats ou tes hypothèses.',
  compute: (rules, i) => seatSimulation(rules, i),
  Inputs,
  Results,
  formula: ['quotient = voix du parti × sièges / voix des partis au-dessus du seuil', 'sièges = partie entière, puis 1 siège par plus fort reste', 'égalité : plus de voix, puis parti le plus ancien'].join('\n'),
  compare: (r, i) => [
    ...r.rows.slice(0, 4).map((x) => ({ id: `seats-${x.name}`, label: `${tr('Sièges')} ${tr(x.name)}`, value: x.seats, format: fmtInt, kind: 'neutral' as const })),
    { id: 'quota', label: 'Quotient', value: r.quota, format: (n: number) => fmtNum(n, 2), unit: 'voix', kind: 'neutral' },
    { id: 'size', label: 'Taille du parlement', value: i.seats, format: fmtInt, kind: 'neutral' },
  ],
  copy: (r, i) => ({
    inputs: `${i.seats} sièges, seuil ${fmtPct(i.threshold, 0)} ; ${i.parties.map((p) => `${p.name} ${p.votes} voix`).join(', ')}`,
    outputs: r.rows.map((x) => `${tr(x.name)} ${tr(`${x.seats} sièges`)}`).join(', '),
  }),
  summary: (r) => r.rows.map((x) => `${tr(x.name)} ${tr(`${x.seats} sièges`)}`).join(', '),
  labels: { seats: 'taille du parlement', threshold: 'seuil', parties: 'partis' },
};

export default function SeatsTool(props: { context: 'sheet' | 'standalone'; syncUrl: boolean }) {
  return <CalculatorShell def={seatsDef} {...props} />;
}
