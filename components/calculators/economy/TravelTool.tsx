'use client';

import { tr } from '@/lib/tr';
import { z } from 'zod';
import { fmtGold, fmtInt } from '@/lib/formatting';
import { travelPlan, type TravelInput, type TravelResult } from '@/lib/formulas/logistics';
import { getTool } from '@/lib/tools/registry';
import { CalculatorShell } from '../shared/CalculatorShell';
import { AdvancedOptions, InputSection, NumericField, SelectField, TextField, ToggleField } from '../shared/fields';
import { MetricGrid, Notice, ResultMetric } from '../shared/results';
import type { ToolDef } from '../shared/types';

type Ui = Omit<TravelInput, 'departUtc'> & { departUtc: string };
const schema: z.ZodType<Ui> = z.object({
  distanceKm: z.number(),
  tier: z.number(),
  departUtc: z.string().max(20),
  ticketPrices: z.array(z.number().nullable()).length(5),
  bordersOpen: z.boolean(),
  destinationIndependent: z.boolean(),
  hasRight: z.boolean(),
});
const DEFAULTS: Ui = { distanceKm: 1200, tier: 1, departUtc: '', ticketPrices: [null, null, null, null, null], bordersOpen: true, destinationIndependent: false, hasRight: false };

const fmtMin = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`);
const fmtUtc = (iso: string) => `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC`;

function Inputs({ value: v, onChange }: { value: Ui; onChange: (n: Ui) => void }) {
  const set = (p: Partial<Ui>) => onChange({ ...v, ...p });
  const priced = v.ticketPrices.filter((x) => x !== null).length;
  return (
    <>
      <InputSection title={tr("Trajet")}>
        <NumericField name="distanceKm" label={tr("Distance")} unit="km" integer value={v.distanceKm} onChange={(x) => set({ distanceKm: x ?? 0 })} help="Distance réelle entre les deux régions (panneau Travel)." />
        <SelectField name="tier" label={tr("Billet")} value={String(v.tier)} options={[1, 2, 3, 4, 5].map((t) => ({ value: String(t), label: `T${t}` }))} onChange={(t) => set({ tier: Number(t) })} />
        <TextField name="departUtc" label={tr("Départ (UTC)")} type="datetime-local" value={v.departUtc} onChange={(departUtc) => set({ departUtc })} />
      </InputSection>
      <InputSection title={tr("Droit d’entrer")}>
        <ToggleField name="destinationIndependent" label={tr("Destination indépendante")} checked={v.destinationIndependent} onChange={(destinationIndependent) => set({ destinationIndependent })} />
        {!v.destinationIndependent ? <ToggleField name="bordersOpen" label={tr("Frontières ouvertes")} checked={v.bordersOpen} onChange={(bordersOpen) => set({ bordersOpen })} /> : null}
        {!v.destinationIndependent && !v.bordersOpen ? <ToggleField name="hasRight" label={tr("Citoyen ou permis de travail approuvé")} checked={v.hasRight} onChange={(hasRight) => set({ hasRight })} /> : null}
      </InputSection>
      <AdvancedOptions title={tr("Prix des billets")} active={priced}>
        {v.ticketPrices.map((p, k) => (
          <NumericField key={k} name={`ticketPrices.${k}`} label={`Billet T${k + 1}`} optional value={p} onChange={(x) => set({ ticketPrices: v.ticketPrices.map((y, j) => (j === k ? x : y)) })} />
        ))}
      </AdvancedOptions>
    </>
  );
}

function Results({ r: calc, input: i }: { r: { result: TravelResult }; input: Ui }) {
  const r = calc.result;
  return (
    <>
      <MetricGrid cols={3}>
        <div className="col-span-2 sm:col-span-3">
          <ResultMetric size="primary" tone={r.allowed ? 'accent' : 'danger'} label={`Durée du vol en T${i.tier}`} value={fmtMin(r.minutes)} testId="travel-minutes" sub={r.arrivalUtc ? `Arrivée ${fmtUtc(r.arrivalUtc)}` : 'Saisis l’heure de départ pour l’arrivée'} />
        </div>
        <ResultMetric label={tr("Coût du billet")} value={r.rows[i.tier - 1]?.price == null ? null : fmtGold(r.rows[i.tier - 1]!.price!)} />
        <ResultMetric label={tr("Billet de coursier (contrat)")} value={`T${r.courierTier}`} sub="à cette distance, pour chaque côté" />
        <ResultMetric label={tr("Entrée")} value={r.allowed ? tr('autorisée') : tr('refusée')} tone={r.allowed ? 'positive' : 'danger'} />
      </MetricGrid>
      <Notice tone={r.allowed ? 'info' : 'warning'}>{r.allowedReason}</Notice>
      <div className="scroll-x rounded-xl border border-line">
        <table className="tbl">
          <caption className="meta px-3 pt-2 text-left">{tr("Tous les billets pour ")}{fmtInt(i.distanceKm)}{tr(" km")}</caption>
          <thead><tr><th>{tr("Billet")}</th><th className="n">{tr("Durée")}</th><th className="n">{tr("Gain vs T1")}</th><th className="n">{tr("Prix")}</th></tr></thead>
          <tbody>
            {r.rows.map((x) => (
              <tr key={x.tier} className={x.tier === i.tier ? 'font-bold' : undefined}>
                <td>T{x.tier}</td>
                <td className="n">{fmtMin(x.minutes)}</td>
                <td className="n">{x.tier === 1 ? '—' : `−${fmtMin(r.rows[0]!.minutes - x.minutes)}`}</td>
                <td className="n">{x.price === null ? '—' : fmtGold(x.price)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export const travelDef: ToolDef<Ui, TravelResult> = {
  meta: getTool('voyage')!,
  schema,
  defaults: DEFAULTS,
  exampleNote: 'Exemple : 1 200 km en billet T1, frontières ouvertes.',
  compute: (rules, i) => travelPlan(rules, { ...i, departUtc: i.departUtc || null }),
  Inputs,
  Results,
  formula: 'durée = round(10 + km × 0,0235 × facteur) min ; facteurs T1..T5 = 1 ; 0,75 ; 0,55 ; 0,38 ; 0,25',
  compare: (r) => [
    { id: 'min', label: 'Durée', value: r.minutes * 60, format: (s) => fmtMin(Math.round(s / 60)), kind: 'time' },
    { id: 'courier', label: 'Tier de coursier', value: r.courierTier, format: fmtInt, kind: 'neutral' },
  ],
  copy: (r, i) => ({ inputs: `${fmtInt(i.distanceKm)} km, billet T${i.tier}`, outputs: `${fmtMin(r.minutes)}${r.arrivalUtc ? `, arrivée ${fmtUtc(r.arrivalUtc)}` : ''} ; entrée ${r.allowed ? tr('autorisée') : tr('refusée')}` }),
  summary: (r) => `Vol de ${fmtMin(r.minutes)}, entrée ${r.allowed ? tr('autorisée') : tr('refusée')}.`,
  labels: { distanceKm: 'distance', tier: 'billet', departUtc: 'départ', bordersOpen: 'frontières ouvertes', destinationIndependent: 'destination indépendante', hasRight: 'citoyen ou permis' },
};

export default function TravelTool(props: { context: 'sheet' | 'standalone'; syncUrl: boolean }) {
  return <CalculatorShell def={travelDef} {...props} />;
}
