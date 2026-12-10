'use client';

import { tr } from '@/lib/tr';
import { z } from 'zod';
import { fmtDateTime } from '@/lib/formatting';
import { electionCalendar, type CalendarInput, type CalendarResult } from '@/lib/formulas/politics';
import { getTool } from '@/lib/tools/registry';
import { CalculatorShell } from '../shared/CalculatorShell';
import { InputSection, NumericField, TextField } from '../shared/fields';
import { MetricGrid, ResultMetric } from '../shared/results';
import type { ToolDef } from '../shared/types';

/** Les champs date-heure sont saisis en UTC (format AAAA-MM-JJTHH:MM) pour éviter toute ambiguïté de fuseau. */
type Ui = { stateFormed: string; lastOpen: string; citizenSince: string; cycles: number };

const schema: z.ZodType<Ui> = z.object({ stateFormed: z.string().max(20), lastOpen: z.string().max(20), citizenSince: z.string().max(20), cycles: z.number() });
const DEFAULTS: Ui = { stateFormed: '', lastOpen: '2026-12-08T00:00', citizenSince: '', cycles: 3 };

const toIso = (s: string) => (s ? `${s}:00Z` : null);
const utc = (iso: string) => new Date(iso).toISOString().slice(0, 16).replace('T', ' ') + ' UTC';

function Inputs({ value: v, onChange }: { value: Ui; onChange: (n: Ui) => void }) {
  const set = (p: Partial<Ui>) => onChange({ ...v, ...p });
  return (
    <>
      <InputSection title={tr("Point de départ (heures UTC)")} cols={1}>
        <TextField name="lastParliamentaryOpen" type="datetime-local" label={tr("Ouverture du dernier scrutin législatif")} value={v.lastOpen} onChange={(lastOpen) => set({ lastOpen })} help="Affichée sur la page Élections. Prioritaire sur la date de création." />
        <TextField name="stateFormed" type="datetime-local" label={tr("Ou : création de l’État (nouvel État)")} value={v.stateFormed} onChange={(stateFormed) => set({ stateFormed })} />
      </InputSection>
      <InputSection title={tr("Options")}>
        <TextField name="citizenSince" type="datetime-local" label={tr("Citoyen depuis (UTC, facultatif)")} value={v.citizenSince} onChange={(citizenSince) => set({ citizenSince })} help="Pour savoir à partir de quand ce joueur peut voter." />
        <NumericField name="cycles" label={tr("Cycles affichés")} integer value={v.cycles} onChange={(x) => set({ cycles: x ?? 3 })} />
      </InputSection>
    </>
  );
}

function Results({ r: calc }: { r: { result: CalendarResult }; input: Ui }) {
  const r = calc.result;
  const next = r.events[0];
  return (
    <>
      <MetricGrid cols={2}>
        <ResultMetric size="secondary" tone="accent" label={tr("Premier scrutin du calendrier")} value={next ? next.label : null} sub={next ? `${utc(next.start)} → ${utc(next.end)}` : undefined} testId="calendar-next" />
        <ResultMetric size="secondary" label={tr("Ce joueur vote à partir de")} value={r.voterFrom ? utc(r.voterFrom) : null} sub={r.voterFrom ? `soit ${fmtDateTime(Date.parse(r.voterFrom))} heure locale, s’il a le niveau 5` : 'Renseigne la date de citoyenneté'} />
      </MetricGrid>
      <div className="scroll-x rounded-xl border border-line">
        <table className="tbl">
          <thead><tr><th>{tr("Scrutin")}</th><th>{tr("Ouverture (UTC)")}</th><th>{tr("Clôture (UTC)")}</th><th>{tr("Heure locale")}</th></tr></thead>
          <tbody>
            {r.events.map((e) => (
              <tr key={e.label}>
                <td className="font-semibold" style={{ color: e.kind === 'parliamentary' ? 'var(--accent)' : undefined }}>{e.label}</td>
                <td className="whitespace-nowrap">{utc(e.start)}</td>
                <td className="whitespace-nowrap">{utc(e.end)}</td>
                <td className="whitespace-nowrap">{fmtDateTime(Date.parse(e.start))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="meta m-0">{tr("Base : ")}{r.basis === 'last' ? tr('dernier scrutin législatif saisi') : tr('création de l’État')}.</p>
    </>
  );
}

export const calendarDef: ToolDef<Ui, CalendarResult> = {
  meta: getTool('calendrier-electoral')!,
  schema,
  defaults: DEFAULTS,
  exampleNote: 'Exemple : dernier scrutin législatif ouvert le 8 décembre à minuit UTC.',
  compute: (rules, i) => electionCalendar(rules, { stateFormed: toIso(i.stateFormed), lastParliamentaryOpen: toIso(i.lastOpen), citizenSince: toIso(i.citizenSince), cycles: i.cycles }),
  Inputs,
  Results,
  formula: ['1er scrutin = premier minuit UTC ≥ création + 72 h', 'suivants = ouverture précédente + 14 jours ; durée 24 h', 'présidentielle = clôture des législatives + 24 h', 'droit de vote = niveau 5 et citoyenneté + 3 jours'].join('\n'),
  compare: (r) => [{ id: 'first', label: 'Premier scrutin (timestamp)', value: r.events[0] ? Date.parse(r.events[0].start) : null, format: (n) => utc(new Date(n).toISOString()), kind: 'neutral' }],
  copy: (r) => ({ inputs: `base : ${r.basis === 'last' ? tr('dernier scrutin') : tr('création de l’État')}`, outputs: r.events.map((e) => `${e.label} ${utc(e.start)}`).join(' ; ') }),
  summary: (r) => (r.events[0] ? `${r.events[0].label} le ${utc(r.events[0].start)}.` : 'Aucun scrutin.'),
  labels: { stateFormed: 'création de l’État', lastOpen: 'dernier scrutin', citizenSince: 'citoyenneté', cycles: 'cycles' },
};

export default function CalendarTool(props: { context: 'sheet' | 'standalone'; syncUrl: boolean }) {
  return <CalculatorShell def={calendarDef} {...props} />;
}
