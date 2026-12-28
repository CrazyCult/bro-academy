'use client';

import { tr } from '@/lib/tr';
import { z } from 'zod';
import { fmtGold, fmtInt, fmtSigned } from '@/lib/formatting';
import { budget, type BudgetResult } from '@/lib/formulas/gold';
import { fail } from '@/lib/formulas/result';
import { activeRuleset as rs } from '@/lib/rules/registry';
import { getTool } from '@/lib/tools/registry';
import { UtcRange } from '@/components/content/UtcRange';
import { CalculatorShell } from '../shared/CalculatorShell';
import { BarList, ChartPanel } from '../shared/charts';
import { AdvancedOptions, InputSection, NumericField, Segmented, TextField, ToggleField } from '../shared/fields';
import { Disclosure, MetricGrid, ResultBreakdown, ResultMetric } from '../shared/results';
import type { ToolDef } from '../shared/types';
import { BUDGET_DEFAULTS, goalFrom, type BudgetUi } from '../shared-defaults';
import { applyFields } from '../shared/types';

export type { BudgetUi };

const schema: z.ZodType<BudgetUi> = z.object({
  days: z.number(),
  premiumMode: z.enum(['none', 'all', 'first']),
  premiumDays: z.number(),
  missionsPerDay: z.number(),
  resupply: z.boolean(),
  streakStart: z.number(),
  missedDaysText: z.string().max(200),
  goldRushDays: z.number(),
  goldRushEnergy: z.number(),
  drinksBought: z.number(),
  consumables: z.number(),
  otherExpenses: z.number(),
  tradeNet: z.number(),
  levelFrom: z.number().nullable(),
  levelTo: z.number().nullable(),
  otherOneOff: z.number(),
  // Ajoutés le 28 décembre : absents des anciens liens et scénarios.
  weeklyWar: z.boolean().default(false),
  weeklyOthers: z.number().default(0),
  weeklyLevel: z.number().nullable().default(null),
});

const DEFAULTS: BudgetUi = BUDGET_DEFAULTS;

function parseDays(text: string): number[] | null {
  const t = text.trim();
  if (!t) return [];
  const parts = t.split(/[\s,;]+/).filter(Boolean);
  const out = parts.map((p) => (/^\d+$/.test(p) ? Number(p) : NaN));
  return out.some((x) => Number.isNaN(x)) ? null : [...new Set(out)].sort((a, b) => a - b);
}

function compute(rules: typeof rs, i: BudgetUi) {
  const missed = parseDays(i.missedDaysText);
  if (missed === null) return fail<BudgetResult>([{ field: 'missedDaysText', message: 'Jours manqués : numéros séparés par des virgules (ex. 3, 10).' }]);
  const { missedDaysText: _ignored, ...rest } = i;
  void _ignored;
  return budget(rules, { ...rest, missedDays: missed });
}

const KIND_COLOR: Record<BudgetResult['sources'][number]['kind'], string> = {
  recurrent: 'var(--accent-solid)',
  event: 'var(--info)',
  oneoff: 'var(--cat-diplomatie)',
  trade: 'var(--cat-politique)',
};
const KIND_LABEL: Record<BudgetResult['sources'][number]['kind'], string> = {
  recurrent: 'récurrent', event: 'événement', oneoff: 'ponctuel', trade: 'commerce',
};

function Inputs({ value: v, onChange }: { value: BudgetUi; onChange: (n: BudgetUi) => void }) {
  const set = (p: Partial<BudgetUi>) => onChange({ ...v, ...p });
  const gr = rs.goldRush;
  const wk = rs.daily.weekly.value;
  const expenses = (v.drinksBought > 0 ? 1 : 0) + (v.consumables > 0 ? 1 : 0) + (v.otherExpenses > 0 ? 1 : 0);
  const events = (v.goldRushDays > 0 ? 1 : 0) + (v.tradeNet !== 0 ? 1 : 0) + (v.levelFrom !== null ? 1 : 0) + (v.otherOneOff > 0 ? 1 : 0);
  return (
    <>
      <InputSection title={tr("Récompenses quotidiennes")}>
        <NumericField name="days" label={tr("Période")} unit="jours" integer value={v.days} onChange={(x) => set({ days: x ?? 1 })} slider={{ min: 1, max: 30 }} />
        <NumericField name="streakStart" label={tr("Série de connexion au départ")} unit="jour" integer value={v.streakStart} onChange={(x) => set({ streakStart: x ?? 1 })} help="1 à 7 ; repart à 1 après le jour 7." />
        <Segmented
          name="premiumMode"
          label={tr("Premium")}
          className="sm:col-span-2"
          value={v.premiumMode}
          options={[{ value: 'none', label: 'Non' }, { value: 'all', label: 'Toute la période' }, { value: 'first', label: 'Premiers jours' }]}
          onChange={(premiumMode) => set({ premiumMode })}
        />
        {v.premiumMode === 'first' ? (
          <NumericField name="premiumDays" label={tr("Jours Premium (au début)")} unit="jours" integer value={v.premiumDays} onChange={(x) => set({ premiumDays: x ?? 0 })} />
        ) : null}
        <NumericField name="missionsPerDay" label={tr("Missions réclamées par jour")} integer value={v.missionsPerDay} onChange={(x) => set({ missionsPerDay: x ?? 0 })} help={`Bonus seulement avec ${rs.daily.missionsPerDay.value} missions.`} />
        <ToggleField name="resupply" label={tr("Ravitaillement chaque jour")} checked={v.resupply} onChange={(resupply) => set({ resupply })} className="self-end" />
        <TextField name="missedDaysText" label={tr("Jours manqués (numéros)")} placeholder={tr("ex. 3, 10")} value={v.missedDaysText} onChange={(missedDaysText) => set({ missedDaysText })} help="Aucun gain ce jour-là ; la série repart au jour 1." className="sm:col-span-2" />
      </InputSection>

      <InputSection title={tr("Missions hebdomadaires")}>
        <ToggleField name="weeklyWar" label={tr("Mission de guerre chaque semaine")} checked={v.weeklyWar} onChange={(weeklyWar) => set({ weeklyWar })} help={`Dépenser ${wk.warBars} barres pleines en frappes : ${wk.warGoldPerLevel} gold × niveau, ${wk.warMinGold} au minimum.`} className="sm:col-span-2" />
        {v.weeklyWar ? (
          <NumericField name="weeklyLevel" label={tr("Niveau du joueur")} integer value={v.weeklyLevel} onChange={(weeklyLevel) => set({ weeklyLevel })} />
        ) : null}
        <NumericField name="weeklyOthers" label={tr("Autres missions de la semaine")} integer value={v.weeklyOthers} onChange={(x) => set({ weeklyOthers: x ?? 0 })} help={`0 à ${wk.rotating}, ${wk.rotatingGold} gold chacune ; ${wk.bonus} gold de plus si les trois sont faites, ${wk.bonusPremium} en Premium.`} />
      </InputSection>

      <AdvancedOptions title={tr("Activité et événements")} active={events}>
        <NumericField name="goldRushDays" label={tr("Jours de Gold Rush joués")} unit="jours" integer value={v.goldRushDays} onChange={(x) => set({ goldRushDays: x ?? 0 })} help={<UtcRange startHour={gr.hoursUtc.value.startHour} endHour={gr.hoursUtc.value.endHour} days={[...gr.weekdaysUtc.value]} />} />
        <NumericField name="goldRushEnergy" label={tr("Énergie en frappes par jour de Gold Rush")} unit="énergie" integer value={v.goldRushEnergy} onChange={(x) => set({ goldRushEnergy: x ?? 0 })} help={`Plafond ${gr.dailyCap.value} gold / jour.`} />
        <NumericField name="tradeNet" label={tr("Gains commerciaux nets")} unit="gold" value={v.tradeNet} onChange={(x) => set({ tradeNet: x ?? 0 })} help="Déjà nets de taxes et frais : non soustraits une seconde fois." className="sm:col-span-2" />
        <NumericField name="levelFrom" label={tr("Niveau au début")} integer optional value={v.levelFrom} onChange={(levelFrom) => set({ levelFrom })} />
        <NumericField name="levelTo" label={tr("Niveau atteint")} integer optional value={v.levelTo} onChange={(levelTo) => set({ levelTo })} />
        <NumericField name="otherOneOff" label={tr("Autres gains ponctuels")} unit="gold" value={v.otherOneOff} onChange={(x) => set({ otherOneOff: x ?? 0 })} help="Succès, parrainage (saisie manuelle)…" className="sm:col-span-2" />
      </AdvancedOptions>

      <AdvancedOptions title={tr("Dépenses et consommables")} active={expenses}>
        <NumericField name="drinksBought" label={tr("Boissons achetées")} unit="boissons" integer value={v.drinksBought} onChange={(x) => set({ drinksBought: x ?? 0 })} help={`${rs.energy.drinkPrice.value.toString().replace('.', ',')} gold l’unité.`} />
        <NumericField name="consumables" label={tr("Autres consommables")} unit="gold" value={v.consumables} onChange={(x) => set({ consumables: x ?? 0 })} help="Armes, nourriture…" />
        <NumericField name="otherExpenses" label={tr("Autres dépenses")} unit="gold" value={v.otherExpenses} onChange={(x) => set({ otherExpenses: x ?? 0 })} className="sm:col-span-2" />
      </AdvancedOptions>
    </>
  );
}

function Results({ r: calc, input: i }: { r: { result: BudgetResult }; input: BudgetUi }) {
  const r = calc.result;
  const nonZero = r.sources.filter((s) => s.gold !== 0);
  return (
    <>
      <MetricGrid cols={3}>
        <div className="col-span-2 sm:col-span-3">
          <ResultMetric size="primary" tone={r.net >= 0 ? 'accent' : 'danger'} label={tr("Gold net")} value={(r.net < 0 ? '−' : '') + fmtGold(Math.abs(r.net))} unit="gold" testId="budget-net"
            sub={`sur ${i.days} jour${i.days > 1 ? 's' : ''} · ${fmtGold(r.netPerDay)} gold / jour en moyenne`} />
        </div>
        <ResultMetric label={tr("Récompenses récurrentes (brut)")} value={fmtGold(r.recurring)} unit="gold" testId="budget-recurring" />
        <ResultMetric label={tr("Dépenses")} value={fmtGold(r.expensesTotal)} unit="gold" tone={r.expensesTotal > 0 ? 'danger' : 'neutral'} />
        <ResultMetric label={tr("Boissons gagnées")} value={fmtInt(r.drinksEarned)} unit="boissons" sub="non comptées comme du gold" />
      </MetricGrid>

      <ChartPanel
        title={tr("Gold par source")}
        unit="gold"
        table={
          <ResultBreakdown
            rows={[
              ...r.sources.map((s) => ({ label: `${tr(s.label)} (${tr(KIND_LABEL[s.kind])})`, value: fmtGold(s.gold), unit: 'gold' })),
              ...r.expenses.map((e) => ({ label: `− ${e.label}`, value: fmtGold(e.gold), unit: 'gold' })),
              { label: 'Gold net', value: fmtGold(r.net), unit: 'gold', strong: true },
            ]}
          />
        }
      >
        {nonZero.length ? (
          <BarList bars={nonZero.map((s) => ({ label: s.label, value: s.gold, display: `${fmtGold(s.gold)}`, segments: [{ value: 1, color: KIND_COLOR[s.kind], label: tr(KIND_LABEL[s.kind]) }] }))} />
        ) : (
          <p className="meta m-0">{tr("Aucun gain avec ces entrées.")}</p>
        )}
        <p className="meta mt-2 flex flex-wrap gap-x-4">
          {(Object.keys(KIND_LABEL) as (keyof typeof KIND_LABEL)[]).map((k) => (
            <span key={k} className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: KIND_COLOR[k] }} aria-hidden="true" />
              {tr(KIND_LABEL[k])}
            </span>
          ))}
        </p>
      </ChartPanel>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-line p-3">
          <div className="label mb-2">{tr("Premium ou non, mêmes entrées")}</div>
          <ResultBreakdown
            rows={[
              { label: 'Sans Premium', value: fmtGold(r.premiumCompare.withoutPremium), unit: 'gold', note: `dont ${fmtGold(r.premiumCompare.recurringWithout)} récurrents` },
              { label: 'Avec Premium', value: fmtGold(r.premiumCompare.withPremium), unit: 'gold', note: `dont ${fmtGold(r.premiumCompare.recurringWith)} récurrents` },
              { label: 'Écart', value: fmtSigned(r.premiumCompare.withPremium - r.premiumCompare.withoutPremium, fmtGold), unit: 'gold', strong: true },
            ]}
          />
        </div>
        <div className="rounded-xl border border-line p-3">
          <div className="label mb-2">{tr("Projection récurrente")}</div>
          <ResultBreakdown rows={r.projection.map((p) => ({ label: `${p.days} jours`, value: fmtGold(p.recurring), unit: 'gold', note: `${fmtInt(p.drinks)} boissons` }))} />
          <p className="meta mt-1 mb-0">{tr("Sans jour manqué ; Gold Rush, commerce et gains ponctuels exclus.")}</p>
        </div>
      </div>

      <Disclosure title={tr("Détail jour par jour")} meta={`${r.days.length} jours`}>
        <div className="scroll-x max-h-[360px] overflow-y-auto">
          <table className="tbl">
            <thead><tr><th className="n">{tr("Jour")}</th><th>{tr("Statut")}</th><th className="n">{tr("Série")}</th><th className="n">{tr("Gold")}</th><th className="n">{tr("Boissons")}</th></tr></thead>
            <tbody>
              {r.days.map((d) => (
                <tr key={d.day}>
                  <td className="n">{d.day}</td>
                  <td>{d.played ? (d.premium ? tr('joué · Premium') : tr('joué')) : 'manqué'}</td>
                  <td className="n">{d.streakDay ?? '—'}</td>
                  <td className="n">{fmtGold(d.gold)}</td>
                  <td className="n">{fmtInt(d.drinks)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Disclosure>
    </>
  );
}


export const budgetDef: ToolDef<BudgetUi, BudgetResult> = {
  meta: getTool('budget-or')!,
  schema,
  defaults: DEFAULTS,
  exampleNote: 'Semaine complète sans Premium (scénario de référence du cahier des charges).',
  compute,
  Inputs,
  Results,
  formula: [
    'journée complète = ravitaillement 10 + 3 missions × 10 + bonus 10 = 50 gold',
    'série : jours 1–5 boissons, jour 6 : 50 gold, jour 7 : 100 gold',
    'Premium : ×2 sur ces récompenses',
    'semaine : max(50 ; 5 × niveau) pour la guerre + 50 par autre mission + 150 si les trois (200 Premium)',
    'Gold Rush = min(100, floor(énergie / 10)) gold par jour',
  ].join('\n'),
  profile: (p, i) => applyFields(i, [['weeklyLevel', 'niveau', p.level], ['premiumMode', 'Premium', p.premium ? (i.premiumMode === 'first' ? 'first' : 'all') : 'none']]),
  transfers: [
    {
      to: 'financer-objectif',
      label: 'Utiliser ce revenu net pour un objectif',
      hint: 'Envoie le gold net moyen par jour comme revenu quotidien.',
      build: (r) => (r.netPerDay > 0 ? goalFrom({ netPerDay: Math.round(r.netPerDay * 100) / 100 }) : null),
    },
  ],
  compare: (r) => [
    { id: 'net', label: 'Gold net', value: r.net, format: fmtGold, unit: 'gold', kind: 'gain' },
    { id: 'recurring', label: 'Récurrent brut', value: r.recurring, format: fmtGold, unit: 'gold', kind: 'gain' },
    { id: 'events', label: 'Gold Rush brut', value: r.events, format: fmtGold, unit: 'gold', kind: 'gain' },
    { id: 'expenses', label: 'Dépenses', value: r.expensesTotal, format: fmtGold, unit: 'gold', kind: 'cost' },
    { id: 'drinks', label: 'Boissons gagnées', value: r.drinksEarned, format: fmtInt, kind: 'gain' },
  ],
  copy: (r, i) => ({
    inputs: `${i.days} jours, Premium ${i.premiumMode === 'none' ? 'non' : i.premiumMode === 'all' ? 'oui' : `${i.premiumDays} jours`}, ${i.missionsPerDay} missions/jour, série au jour ${i.streakStart}`,
    outputs: `net ${fmtGold(r.net)} gold (récurrent ${fmtGold(r.recurring)}, Gold Rush ${fmtGold(r.events)}, ponctuel ${fmtGold(r.oneOff)}, commerce ${fmtGold(r.trade)}, dépenses ${fmtGold(r.expensesTotal)}) ; ${fmtInt(r.drinksEarned)} boissons`,
  }),
  summary: (r) => `Gold net ${fmtGold(r.net)}, dont ${fmtGold(r.recurring)} de récompenses récurrentes.`,
  labels: {
    days: 'période', premiumMode: 'Premium', premiumDays: 'jours Premium', missionsPerDay: 'missions', resupply: 'ravitaillement', streakStart: 'série de départ',
    missedDaysText: 'jours manqués', goldRushDays: 'jours de Gold Rush', goldRushEnergy: 'énergie Gold Rush', drinksBought: 'boissons achetées',
    consumables: 'consommables', otherExpenses: 'autres dépenses', tradeNet: 'commerce', levelFrom: 'niveau de départ', levelTo: 'niveau atteint', otherOneOff: 'gains ponctuels',
    weeklyWar: 'mission de guerre hebdomadaire', weeklyOthers: 'autres missions hebdomadaires', weeklyLevel: 'niveau',
  },
};

export default function BudgetTool(props: { context: 'sheet' | 'standalone'; syncUrl: boolean }) {
  return <CalculatorShell def={budgetDef} {...props} />;
}
