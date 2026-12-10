'use client';

import { tr } from '@/lib/tr';
import { z } from 'zod';
import { fmtDateIso, fmtGold, fmtInt, fmtNum, fmtPct } from '@/lib/formatting';
import { convoy, convoyLevelTable, pricePerUnit, type ConvoyResult, type PriceUnit } from '@/lib/formulas/convoys';
import { Check, fail } from '@/lib/formulas/result';
import { activeRuleset as rs } from '@/lib/rules/registry';
import type { ConvoyStructureId, MaterialId } from '@/lib/rules/types';
import { MATERIAL_LABELS, MATERIAL_ORDER, STRUCTURE_LABELS, STRUCTURE_ORDER } from '@/lib/rules/u29-2026-12-06';
import { getTool } from '@/lib/tools/registry';
import { CalculatorShell } from '../shared/CalculatorShell';
import { BarList, ChartPanel } from '../shared/charts';
import { AdvancedOptions, InputSection, NumericField, SelectField, Segmented, TextField, ToggleField } from '../shared/fields';
import { Disclosure, MetricGrid, Notice, ResultMetric } from '../shared/results';
import type { ToolDef } from '../shared/types';
import { StructureCard, bonusText } from './shared';
import { ROI_DEFAULTS, goalFrom, type RoiUi } from '../shared-defaults';
import { applyFields } from '../shared/types';

type Mat = Record<MaterialId, number | null>;
export type ConvoyUi = {
  basket: Record<ConvoyStructureId, { on: boolean; level: number }>;
  playerLevel: number;
  premium: boolean;
  occupied: number;
  stock: Mat;
  prices: Mat;
  priceUnit: PriceUnit;
  priceKind: 'global' | 'local' | 'personal';
  extraFees: number | null;
  openDate: string;
  completionDate: string;
  tableType: ConvoyStructureId;
};

const n = z.number().nullable();
const mat = z.object({ grain: n, cotton: n, wood: n, iron: n, coal: n, copper: n, oil: n });
const slot = z.object({ on: z.boolean(), level: z.number() });

const schema: z.ZodType<ConvoyUi> = z.object({
  basket: z.object({ hospital: slot, academy: slot, workshop: slot, command: slot }),
  playerLevel: z.number(),
  premium: z.boolean(),
  occupied: z.number(),
  stock: mat,
  prices: mat,
  priceUnit: z.enum(['unit', 'hundred']),
  priceKind: z.enum(['global', 'local', 'personal']),
  extraFees: z.number().nullable(),
  openDate: z.string().max(10),
  completionDate: z.string().max(10),
  tableType: z.enum(['hospital', 'academy', 'workshop', 'command']),
});

const empty = (): Mat => ({ grain: null, cotton: null, wood: null, iron: null, coal: null, copper: null, oil: null });

const DEFAULTS: ConvoyUi = {
  basket: {
    hospital: { on: true, level: 5 },
    academy: { on: false, level: 5 },
    workshop: { on: false, level: 5 },
    command: { on: false, level: 5 },
  },
  playerLevel: 25,
  premium: false,
  occupied: 0,
  stock: empty(),
  prices: empty(),
  priceUnit: 'hundred',
  priceKind: 'global',
  extraFees: null,
  openDate: '',
  completionDate: '',
  tableType: 'hospital',
};

const PRICE_KIND: Record<ConvoyUi['priceKind'], string> = { global: 'Marché global', local: 'Marché local (converti)', personal: 'Prix personnel' };

function compute(rules: typeof rs, i: ConvoyUi) {
  const items = STRUCTURE_ORDER.filter((t) => i.basket[t].on).map((t) => ({ type: t, level: i.basket[t].level }));
  const c = new Check();
  if (i.openDate && !/^\d{4}-\d{2}-\d{2}$/.test(i.openDate)) c.add('Date d’ouverture invalide.', 'openDate');
  if (c.failed) return fail<ConvoyResult>(c.errors);
  return convoy(rules, {
    items,
    playerLevel: i.playerLevel,
    premium: i.premium,
    occupied: i.occupied,
    stock: i.stock,
    prices: i.prices,
    priceUnit: i.priceUnit,
    priceKind: PRICE_KIND[i.priceKind],
    extraFees: i.extraFees,
    openDate: i.openDate || null,
    completionDate: i.completionDate || null,
  });
}

function Inputs({ value: v, onChange }: { value: ConvoyUi; onChange: (x: ConvoyUi) => void }) {
  const set = (p: Partial<ConvoyUi>) => onChange({ ...v, ...p });
  const priced = MATERIAL_ORDER.filter((m) => v.prices[m] !== null).length;
  const stocked = MATERIAL_ORDER.filter((m) => v.stock[m] !== null).length;
  return (
    <>
      <fieldset className="m-0 min-w-0 border-0 p-0">
        <legend className="micro mb-3 p-0 text-muted">{tr("Panier de simulation")}</legend>
        <div className="grid grid-cols-2 gap-2">
          {STRUCTURE_ORDER.map((t) => (
            <StructureCard
              key={t}
              type={t}
              selected={v.basket[t].on}
              level={v.basket[t].level}
              onToggle={() => set({ basket: { ...v.basket, [t]: { ...v.basket[t], on: !v.basket[t].on } } })}
            />
          ))}
        </div>
        <p className="meta mt-2">{tr("Une seule structure de chaque type à la fois. Le site ne construit rien : il simule.")}</p>
        {STRUCTURE_ORDER.some((t) => v.basket[t].on) ? (
          <div className="mt-3 grid grid-cols-2 gap-3">
            {STRUCTURE_ORDER.filter((t) => v.basket[t].on).map((t) => (
              <NumericField
                key={t}
                name={`level.${t}`}
                label={`${tr('Niveau')} ${tr(STRUCTURE_LABELS[t].short)}`}
                integer
                value={v.basket[t].level}
                onChange={(x) => set({ basket: { ...v.basket, [t]: { ...v.basket[t], level: x ?? 1 } } })}
                slider={{ min: 1, max: rs.convoys.maxLevel.value }}
              />
            ))}
          </div>
        ) : null}
      </fieldset>

      <InputSection title={tr("Profil et emplacements")} cols={3}>
        <NumericField name="playerLevel" label={tr("Niveau joueur")} integer value={v.playerLevel} onChange={(x) => set({ playerLevel: x ?? 1 })} />
        <NumericField name="occupied" label={tr("Déjà occupés")} unit="empl." integer value={v.occupied} onChange={(x) => set({ occupied: x ?? 0 })} help="Chantiers ou structures hors panier." />
        <ToggleField name="premium" label={tr("Premium (+1 emplacement)")} checked={v.premium} onChange={(premium) => set({ premium })} className="self-center" />
      </InputSection>

      <AdvancedOptions title={tr("Stock et prix des matériaux")} active={(priced > 0 ? 1 : 0) + (stocked > 0 ? 1 : 0)} summary={`${priced} prix, ${stocked} stocks saisis`} defaultOpen>
        <Segmented
          name="priceUnit"
          label={tr("Unité des prix")}
          value={v.priceUnit}
          options={[{ value: 'hundred', label: 'gold / 100 unités' }, { value: 'unit', label: 'gold / unité' }]}
          onChange={(priceUnit) => set({ priceUnit })}
        />
        <SelectField
          name="priceKind"
          label={tr("Type de prix")}
          value={v.priceKind}
          options={(['global', 'local', 'personal'] as const).map((k) => ({ value: k, label: PRICE_KIND[k] }))}
          onChange={(priceKind) => set({ priceKind })}
          help="Coûts exprimés en gold : convertis toi-même un prix local avec ton taux de change."
        />
        <div className="sm:col-span-2">
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)] gap-x-2 gap-y-2" role="group" aria-label={tr("Stock et prix par matériau")}>
            <span className="label text-muted">{tr("Matériau")}</span>
            <span className="label text-muted">{tr("Stock")}</span>
            <span className="label text-muted">{tr('Prix')} ({v.priceUnit === 'hundred' ? '/100' : '/u'})</span>
            {MATERIAL_ORDER.map((m) => (
              <MaterialRow key={m} m={m} v={v} set={set} />
            ))}
          </div>
          <p className="meta mt-2">{tr("Champs vides : quantités calculées, mais coût inconnu (jamais remplacé par zéro).")}</p>
        </div>
      </AdvancedOptions>

      <AdvancedOptions title={tr("Frais et dates")} active={(v.extraFees !== null ? 1 : 0) + (v.openDate ? 1 : 0) + (v.completionDate ? 1 : 0)}>
        <NumericField name="extraFees" label={tr("Frais éventuels")} unit="gold" optional value={v.extraFees} onChange={(extraFees) => set({ extraFees })} help="Ex. transport, achat ponctuel." className="sm:col-span-2" />
        <TextField name="openDate" type="date" label={tr("Date d’ouverture du chantier")} value={v.openDate} onChange={(openDate) => set({ openDate })} />
        <TextField name="completionDate" type="date" label={tr("Date d’achèvement (facultative)")} value={v.completionDate} onChange={(completionDate) => set({ completionDate })} />
      </AdvancedOptions>
    </>
  );
}

function MaterialRow({ m, v, set }: { m: MaterialId; v: ConvoyUi; set: (p: Partial<ConvoyUi>) => void }) {
  return (
    <>
      <span className="self-center text-[14px] font-medium">{tr(MATERIAL_LABELS[m])}</span>
      <NumericField name={`stock.${m}`} label={`Stock ${tr(MATERIAL_LABELS[m])}`} integer optional value={v.stock[m]} onChange={(x) => set({ stock: { ...v.stock, [m]: x } })} className="[&_label]:sr-only" />
      <NumericField name={`price.${m}`} label={`${tr('Prix')} ${tr(MATERIAL_LABELS[m])}`} optional value={v.prices[m]} onChange={(x) => set({ prices: { ...v.prices, [m]: x } })} className="[&_label]:sr-only" />
    </>
  );
}

function Results({ r: calc, input: i }: { r: { result: ConvoyResult }; input: ConvoyUi }) {
  const r = calc.result;
  const tableType = r.items.some((x) => x.type === i.tableType) ? i.tableType : (r.items[0]?.type ?? i.tableType);
  const rows = convoyLevelTable(rs, tableType, i.prices, i.priceUnit);
  return (
    <>
      <MetricGrid cols={3}>
        <div className="col-span-2 sm:col-span-3">
          <ResultMetric size="primary" tone="accent" label={tr("Frais d’ouverture")} value={fmtGold(r.fees)} unit="gold" testId="convoy-fees"
            sub={r.items.map((x) => `${tr(STRUCTURE_LABELS[x.type].short)} ${tr('niv.')} ${x.level}`).join(' + ') + ` · ${tr('avant matériaux')}`} />
        </div>
        <ResultMetric label={tr("Coût complet")} value={r.fullCost === null ? null : fmtGold(r.fullCost)} unit="gold" sub={r.fullCost === null ? tr('Prix manquants') : tr('frais + valeur des matériaux')} />
        <ResultMetric label={tr("Achat des manquants")} value={r.missingCost === null ? null : fmtGold(r.missingCost)} unit="gold" sub={r.cashCost === null ? undefined : `trésorerie : ${fmtGold(r.cashCost)} gold`} />
        <ResultMetric
          label={tr("Emplacements")}
          value={`${fmtInt(r.slots.needed)} / ${fmtInt(r.slots.total - r.slots.occupied)}`}
          tone={r.slots.feasible ? 'positive' : 'danger'}
          sub={r.slots.feasible ? `${r.slots.free} libre${r.slots.free > 1 ? 's' : ''} après le panier` : 'insuffisants'}
        />
      </MetricGrid>

      <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
        {r.items.map((x) => (
          <li key={x.type} className="tag" style={{ color: 'var(--text)' }}>
            {tr(STRUCTURE_LABELS[x.type].short)} {x.level} : {bonusText(x.type, x.level)}
          </li>
        ))}
      </ul>

      {!r.slots.feasible ? (
        <Notice tone="warning" title={tr("Scénario non réalisable pour ce profil")}>
          {r.slots.total}{tr(" emplacement")}{r.slots.total > 1 ? 's' : ''}{tr(" au niveau ")}{i.playerLevel}{i.premium ? tr(' avec Premium') : ''} ({rs.convoys.slotLevels.value.join(', ')} débloquent les emplacements normaux). Les coûts restent affichés.
        </Notice>
      ) : null}

      <div className="scroll-x rounded-xl border border-line">
        <table className="tbl">
          <caption className="sr-only">{tr("Matériaux requis")}</caption>
          <thead>
            <tr>
              <th>{tr("Matériau")}</th>
              <th className="n">{tr("Requis")}</th>
              <th className="n">{tr("Stock")}</th>
              <th className="n">{tr("Manquants")}</th>
              <th className="n">{tr("Prix / u")}</th>
              <th className="n">{tr("Coût manquants")}</th>
            </tr>
          </thead>
          <tbody>
            {r.materials.map((m) => (
              <tr key={m.material}>
                <td>{tr(MATERIAL_LABELS[m.material])}</td>
                <td className="n">{fmtInt(m.required)}</td>
                <td className="n">{fmtInt(m.stock)}</td>
                <td className="n" style={{ color: m.missing > 0 ? 'var(--warning)' : undefined, fontWeight: 600 }}>{fmtInt(m.missing)}</td>
                <td className="n">{m.unitPrice === null ? '—' : fmtNum(m.unitPrice, 4)}</td>
                <td className="n">{m.missingCost === null ? <span className="meta">{tr("prix manquant")}</span> : fmtGold(m.missingCost)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td>{tr("Total")}</td>
              <td className="n">{fmtInt(r.materials.reduce((a, m) => a + m.required, 0))}</td>
              <td className="n" />
              <td className="n">{fmtInt(r.materials.reduce((a, m) => a + m.missing, 0))}</td>
              <td className="n meta">{tr("valeur : ")}{r.materialsValue === null ? '—' : fmtGold(r.materialsValue)}</td>
              <td className="n">{r.missingCost === null ? '—' : fmtGold(r.missingCost)}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-line px-3 py-2">
          <div className="label text-muted">{tr("Échéance du chantier")}</div>
          <div className="text-[15px] font-semibold">{r.dates.buildDeadline ? fmtDateIso(r.dates.buildDeadline) : '—'}</div>
          <div className="meta">{tr("ouverture + ")}{rs.convoys.buildDays.value}{tr(" jours")}{r.dates.buildDeadline ? '' : tr(' (date d’ouverture à saisir)')}</div>
        </div>
        <div className="rounded-lg border border-line px-3 py-2">
          <div className="label text-muted">{tr("Fin du bonus")}</div>
          <div className="text-[15px] font-semibold">{r.dates.bonusEnd ? fmtDateIso(r.dates.bonusEnd) : '—'}</div>
          <div className="meta">{tr("achèvement + ")}{rs.convoys.bonusDays.value}{tr(" jours")}{r.dates.bonusEnd ? '' : tr(' (date d’achèvement à saisir)')}</div>
        </div>
      </div>

      <ChartPanel
        title={`${tr(STRUCTURE_LABELS[tableType].short)} : ${tr('niveaux 1 à 10')}`}
        unit={rows.some((x) => x.perPoint !== null) ? tr('gold par point de bonus') : tr('frais en gold')}
        table={<LevelsTable rows={rows} type={tableType} />}
      >
        {rows.some((x) => x.perPoint !== null) ? (
          <BarList bars={rows.map((x) => ({ label: `Niveau ${x.level} · ${fmtPct(x.bonus, 1)}`, value: x.perPoint ?? 0, display: x.perPoint === null ? '—' : fmtNum(x.perPoint, 1), highlight: r.items.some((it) => it.type === tableType && it.level === x.level) }))} />
        ) : (
          <>
            <BarList bars={rows.map((x) => ({ label: `Niveau ${x.level} · ${fmtPct(x.bonus, 1)}`, value: x.fee, display: `${fmtGold(x.fee)} gold`, highlight: r.items.some((it) => it.type === tableType && it.level === x.level) }))} />
            <p className="meta mt-2">{tr("Saisis les prix des matériaux pour comparer le coût complet par point de bonus.")}</p>
          </>
        )}
      </ChartPanel>
      <Disclosure title={tr("Tableau des niveaux 1 à 10")} meta={STRUCTURE_LABELS[tableType].name}>
        <LevelsTable rows={rows} type={tableType} />
      </Disclosure>
    </>
  );
}

function LevelsTable({ rows, type }: { rows: ReturnType<typeof convoyLevelTable>; type: ConvoyStructureId }) {
  return (
    <div className="scroll-x">
      <table className="tbl">
        <thead>
          <tr><th className="n">{tr("Niv.")}</th><th className="n">{tr("Bonus")}</th><th className="n">{tr("Frais")}</th><th className="n">{tr("× matériaux")}</th><th className="n">{tr("Unités")}</th><th className="n">{tr("Coût complet")}</th><th className="n">{tr("Gold / point")}</th></tr>
        </thead>
        <tbody>
          {rows.map((x) => (
            <tr key={x.level}>
              <td className="n">{x.level}</td>
              <td className="n">{type === 'academy' ? '−' : '+'}{fmtPct(x.bonus, 1)}</td>
              <td className="n">{fmtGold(x.fee)}</td>
              <td className="n">×{x.multiplier}</td>
              <td className="n">{fmtInt(x.units)}</td>
              <td className="n">{x.value === null ? '—' : fmtGold(x.value)}</td>
              <td className="n">{x.perPoint === null ? '—' : fmtNum(x.perPoint, 1)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}


export const convoyDef: ToolDef<ConvoyUi, ConvoyResult> = {
  meta: getTool('convoi')!,
  schema,
  defaults: DEFAULTS,
  exampleNote: 'Hôpital niveau 5, joueur niveau 25 (cas de référence du cahier des charges). Prix non renseignés.',
  compute,
  Inputs,
  Results,
  formula: ['frais(L) = 3 × L²                     [gold]', 'matériaux(L) = base niveau 1 × L²   [unités]', 'emplacements = niveaux 25 / 50 / 100 atteints (+1 Premium)'].join('\n'),
  profile: (p, i) => applyFields(i, [
    ['playerLevel', 'niveau joueur', p.level],
    ['premium', 'Premium', p.premium],
  ]),
  transfers: [
    ...STRUCTURE_ORDER.map((t) => ({
      to: 'amortissement-convoi',
      label: `${tr('Amortir :')} ${tr(STRUCTURE_LABELS[t].name)}`,
      hint: 'Envoie le type, le niveau et la valeur des matériaux si tous les prix sont saisis.',
      build: (r: ConvoyResult, input: ConvoyUi): RoiUi | null => {
        const it = r.items.find((x) => x.type === t);
        if (!it) return null;
        const parts = MATERIAL_ORDER.map((m) => {
          const pu = pricePerUnit(input.prices[m], input.priceUnit);
          return pu === null ? null : it.materials[m] * pu;
        });
        const mv = parts.some((x) => x === null) ? null : (parts as number[]).reduce((a, b) => a + b, 0);
        return { ...ROI_DEFAULTS, type: it.type, level: it.level, materialsValue: mv === null ? null : Math.round(mv * 100) / 100 };
      },
    })),
    {
      to: 'financer-objectif',
      label: 'Financer ce panier',
      hint: 'Envoie le coût de trésorerie (frais + manquants) comme objectif ; sinon les seuls frais.',
      build: (r: ConvoyResult) => goalFrom({ goal: Math.round(((r.cashCost ?? r.fees + r.extraFees) * 100)) / 100 }),
    },
  ],
  compare: (r) => [
    { id: 'fees', label: 'Frais d’ouverture', value: r.fees, format: fmtGold, unit: 'gold', kind: 'cost' },
    { id: 'units', label: 'Matériaux requis', value: r.materials.reduce((a, m) => a + m.required, 0), format: fmtInt, unit: 'unités', kind: 'cost' },
    { id: 'missing', label: 'Achat des manquants', value: r.missingCost, format: fmtGold, unit: 'gold', kind: 'cost' },
    { id: 'full', label: 'Coût complet', value: r.fullCost, format: fmtGold, unit: 'gold', kind: 'cost' },
    { id: 'free', label: 'Emplacements libres après', value: r.slots.free, format: fmtInt, kind: 'neutral' },
  ],
  copy: (r) => ({
    inputs: r.items.map((x) => `${STRUCTURE_LABELS[x.type].short} niveau ${x.level}`).join(', '),
    outputs: `frais ${fmtGold(r.fees)} gold ; matériaux ${MATERIAL_ORDER.map((m) => `${tr(MATERIAL_LABELS[m])} ${fmtInt(r.materials.find((x) => x.material === m)?.required ?? 0)}`).join(', ')} ; coût complet ${r.fullCost === null ? 'inconnu (prix manquants)' : fmtGold(r.fullCost) + ' gold'}`,
  }),
  summary: (r) => `Frais ${fmtGold(r.fees)} gold, coût complet ${r.fullCost === null ? 'inconnu' : fmtGold(r.fullCost) + ' gold'}.`,
  labels: {
    'basket.hospital.on': 'hôpital', 'basket.academy.on': 'académie', 'basket.workshop.on': 'atelier', 'basket.command.on': 'commandement',
    'basket.hospital.level': 'niveau hôpital', 'basket.academy.level': 'niveau académie', 'basket.workshop.level': 'niveau atelier', 'basket.command.level': 'niveau commandement',
    playerLevel: 'niveau joueur', premium: 'Premium', occupied: 'emplacements occupés', priceUnit: 'unité des prix', priceKind: 'type de prix',
    extraFees: 'frais éventuels', openDate: 'date d’ouverture', completionDate: 'date d’achèvement', tableType: 'tableau affiché',
    ...Object.fromEntries(MATERIAL_ORDER.flatMap((m) => [[`stock.${m}`, `stock ${MATERIAL_LABELS[m].toLowerCase()}`], [`prices.${m}`, `prix ${MATERIAL_LABELS[m].toLowerCase()}`]])),
  },
};

export default function ConvoyTool(props: { context: 'sheet' | 'standalone'; syncUrl: boolean }) {
  return <CalculatorShell def={convoyDef} {...props} />;
}
