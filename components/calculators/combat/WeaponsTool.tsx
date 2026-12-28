'use client';

import { useState } from 'react';
import { pick, tr } from '@/lib/tr';
import { z } from 'zod';
import { fmtInt, fmtNum, fmtPct } from '@/lib/formatting';
import { ARMS_TARGETS, armsRoi, type ArmsInput, type ArmsMode, type ArmsResult, type MunitionRow, type PlanSummary } from '@/lib/formulas/arms-drones';
import { getTool } from '@/lib/tools/registry';
import { CalculatorShell } from '../shared/CalculatorShell';
import { BarList, ChartPanel } from '../shared/charts';
import { InputSection, NumericField, Segmented, ToggleField } from '../shared/fields';
import { MetricGrid, Notice, ResultMetric } from '../shared/results';
import { applyFields, type ToolDef } from '../shared/types';
import { MERC_DEFAULTS, MILBUDGET_DEFAULTS } from '../shared-defaults';
import type { MunKey } from '@/lib/formulas/mercenary';
import { STRIKE_BASE_DEFAULTS, StrikeFields, strikeBaseShape, strikeLabels } from './StrikeFields';

type R = ArmsResult;
const N5 = () => [null, null, null, null, null] as (number | null)[];
const list5 = (d: (number | null)[]) => z.array(z.number().nullable()).length(5).default(d);

/* Anciennes URL, favoris et scénarios (prix des armes seuls) : les nouveaux champs prennent leur valeur par défaut. */
const schema: z.ZodType<ArmsInput> = z.object({
  ...strikeBaseShape,
  prices: z.array(z.number().nullable()).length(5),
  dronePrices: list5(N5()),
  weaponStock: list5(N5()),
  droneStock: list5(N5()),
  mode: z.enum(['energy', 'budget', 'target', 'stock']).default('energy'),
  budget: z.number().nullable().default(null),
  targetDamage: z.number().nullable().default(null),
  countDrinks: z.boolean().default(false),
}) as unknown as z.ZodType<ArmsInput>;

export const ARMS_DEFAULTS: ArmsInput = {
  ...STRIKE_BASE_DEFAULTS, prices: N5(), dronePrices: N5(), weaponStock: N5(), droneStock: N5(),
  mode: 'energy', budget: null, targetDamage: null, countDrinks: false,
};

const MODES: { value: ArmsMode; label: string }[] = [
  { value: 'energy', label: 'Énergie limitée' },
  { value: 'budget', label: 'Budget limité' },
  { value: 'target', label: 'Objectif de dégâts' },
  { value: 'stock', label: 'Mes stocks' },
];
const MODE_HELP: Record<ArmsMode, string> = {
  energy: 'Le plus de dégâts possible avec l’énergie saisie ; le budget, facultatif, plafonne les achats.',
  budget: 'Le plus de dégâts possible avec ton budget ; l’énergie n’est pas limitée (boissons comptées si tu le demandes).',
  target: 'Le coût le plus bas pour atteindre ton objectif de dégâts ; l’énergie n’est pas limitée.',
  stock: 'Le plus de dégâts possible avec ton énergie, en utilisant seulement ce que tu possèdes déjà.',
};

const label = (key: string) => `${key.startsWith('w') ? 'Arme' : 'Drone'} T${key.slice(1)}`;
const unitWord = (key: string, n: number) => (key.startsWith('w') ? (n > 1 ? 'armes' : 'arme') : n > 1 ? 'drones' : 'drone');
const short = (n: number) => (n >= 1_000_000 ? `${fmtNum(n / 1_000_000, 1)} M` : `${fmtInt(n / 1000)} k`);

/* ---------- Entrées ---------- */

function Inputs({ value: v, onChange }: { value: ArmsInput; onChange: (n: ArmsInput) => void }) {
  const set = (p: Partial<ArmsInput>) => onChange({ ...v, ...p });
  const setAt = (key: 'prices' | 'dronePrices' | 'weaponStock' | 'droneStock', k: number, x: number | null) => set({ [key]: v[key].map((q, j) => (j === k ? x : q)) } as Partial<ArmsInput>);
  return (
    <StrikeFields value={v} onChange={onChange}>
      <InputSection title={tr('Objectif')} cols={1}>
        <Segmented name="mode" label={tr('Optimiser pour')} value={v.mode} options={MODES} onChange={(mode) => set({ mode })} help={MODE_HELP[v.mode]} />
        {v.mode === 'energy' || v.mode === 'budget' ? (
          <NumericField name="budget" label={tr('Budget')} unit="gold" optional={v.mode === 'energy'} value={v.budget} onChange={(budget) => set({ budget })} />
        ) : null}
        {v.mode === 'target' ? (
          <div className="grid gap-2">
            <NumericField name="targetDamage" label={tr('Dégâts à atteindre')} unit="dégâts" integer value={v.targetDamage} onChange={(targetDamage) => set({ targetDamage })} />
            <div className="flex flex-wrap gap-2" role="group" aria-label={tr('Objectifs rapides')}>
              {ARMS_TARGETS.map((t) => (
                <button key={t} type="button" className="btn btn-ghost btn-sm" aria-pressed={v.targetDamage === t} onClick={() => set({ targetDamage: t })}>
                  {short(t)}
                </button>
              ))}
            </div>
          </div>
        ) : null}
        {v.mode === 'budget' || v.mode === 'target' ? (
          <ToggleField name="countDrinks" label={tr('Acheter en boissons l’énergie qui dépasse ma barre (0,10 gold le point)')} checked={v.countDrinks} onChange={(countDrinks) => set({ countDrinks })}
            help={tr('Les boissons font aussi partie du coût : un tier élevé consomme moins d’énergie pour les mêmes dégâts.')} />
        ) : null}
      </InputSection>
      {v.mode !== 'target' && v.mode !== 'budget' ? null : (
        <p className="meta m-0">{tr('L’énergie saisie plus haut sert de barre : énergie gratuite déjà disponible, et taille des barres pour compter les pleins.')}</p>
      )}
      <fieldset className="m-0 min-w-0 border-0 p-0">
        <legend className="micro mb-3 p-0 text-muted">{tr('Prix du marché (gold l’unité) et stocks possédés')}</legend>
        <div className="grid grid-cols-[auto_repeat(4,minmax(0,1fr))] items-end gap-x-3 gap-y-2" data-testid="arms-price-grid">
          <span />
          <span className="label text-muted">{tr('Prix arme')}</span>
          <span className="label text-muted">{tr('Prix drone')}</span>
          <span className="label text-muted">{tr('Stock armes')}</span>
          <span className="label text-muted">{tr('Stock drones')}</span>
          {[0, 1, 2, 3, 4].map((k) => (
            <PriceRow key={k} k={k} v={v} setAt={setAt} />
          ))}
        </div>
        <p className="meta mt-2">{tr('Une case vide = prix inconnu ou rien en stock. Le stock possédé est utilisé en premier et ne coûte rien ; sans prix, une munition n’est utilisée que dans la limite du stock.')}</p>
      </fieldset>
    </StrikeFields>
  );
}

function PriceRow({ k, v, setAt }: { k: number; v: ArmsInput; setAt: (key: 'prices' | 'dronePrices' | 'weaponStock' | 'droneStock', k: number, x: number | null) => void }) {
  return (
    <>
      <span className="pb-2.5 text-[14px] font-semibold">T{k + 1}</span>
      <NumericField name={`prices.${k}`} label={`Prix arme T${k + 1}`} optional value={v.prices[k] ?? null} onChange={(x) => setAt('prices', k, x)} className="arms-cell" />
      <NumericField name={`dronePrices.${k}`} label={`Prix drone T${k + 1}`} optional value={v.dronePrices[k] ?? null} onChange={(x) => setAt('dronePrices', k, x)} className="arms-cell" />
      <NumericField name={`weaponStock.${k}`} label={`Stock armes T${k + 1}`} integer optional value={v.weaponStock[k] ?? null} onChange={(x) => setAt('weaponStock', k, x)} className="arms-cell" />
      <NumericField name={`droneStock.${k}`} label={`Stock drones T${k + 1}`} integer optional value={v.droneStock[k] ?? null} onChange={(x) => setAt('droneStock', k, x)} className="arms-cell" />
    </>
  );
}

/* ---------- Résultats ---------- */

type SortKey = 'key' | 'price' | 'units' | 'energySpent' | 'energyLeft' | 'damage' | 'cost' | 'damagePerEnergy' | 'damagePerGold' | 'costPer1000';
const COLS: { key: SortKey; label: string; num: boolean }[] = [
  { key: 'key', label: 'Équipement', num: false },
  { key: 'price', label: 'Prix unitaire', num: true },
  { key: 'units', label: 'Quantité', num: true },
  { key: 'energySpent', label: 'Énergie dépensée', num: true },
  { key: 'energyLeft', label: 'Énergie restante', num: true },
  { key: 'damage', label: 'Dégâts', num: true },
  { key: 'cost', label: 'Coût (gold)', num: true },
  { key: 'damagePerEnergy', label: 'Dégâts / énergie', num: true },
  { key: 'damagePerGold', label: 'Dégâts / gold', num: true },
  { key: 'costPer1000', label: 'Gold / 1 000 dégâts', num: true },
];

function sortValue(r: MunitionRow, k: SortKey): number | string | null {
  if (k === 'key') return `${r.kind === 'weapons' ? 0 : 1}${r.tier}`;
  if (!r.available && k !== 'price') return null;
  return r[k] as number | null;
}

function MunitionTable({ r }: { r: R }) {
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'key', dir: 1 });
  const rows = [...r.rows].sort((a, b) => {
    const x = sortValue(a, sort.key), y = sortValue(b, sort.key);
    if (x === null && y === null) return 0;
    if (x === null) return 1;
    if (y === null) return -1;
    return (x < y ? -1 : x > y ? 1 : 0) * sort.dir;
  });
  const toggle = (key: SortKey) => setSort((s) => ({ key, dir: s.key === key ? (s.dir === 1 ? -1 : 1) : key === 'damage' || key === 'damagePerEnergy' || key === 'damagePerGold' ? -1 : 1 }));
  const dash = (n: number | null, d = 2) => (n === null ? '—' : fmtNum(n, d));
  return (
    <div className="scroll-x rounded-xl border border-line">
      <table className="tbl" data-testid="arms-table">
        <caption className="sr-only">{tr('Chaque équipement utilisé seul avec ton énergie')}</caption>
        <thead>
          <tr>
            {COLS.map((c) => (
              <th key={c.key} className={c.num ? 'n' : undefined} aria-sort={sort.key === c.key ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}>
                <button type="button" className="sort-btn" onClick={() => toggle(c.key)}>
                  {tr(c.label)}
                  <span aria-hidden="true">{sort.key === c.key ? (sort.dir === 1 ? ' ▲' : ' ▼') : ''}</span>
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((x) => {
            const best = x.key === r.best;
            return (
              <tr key={x.key} data-key={x.key} style={{ fontWeight: best ? 700 : undefined, background: best ? 'color-mix(in srgb, var(--accent) 10%, transparent)' : undefined, opacity: x.available ? 1 : 0.55 }}>
                <td>{tr(label(x.key))}{best ? ' ✓' : ''}{x.available && x.limitedByStock ? <span className="meta"> {tr('(stock)')}</span> : null}</td>
                <td className="n">{dash(x.price)}</td>
                <td className="n">{x.available ? fmtInt(x.units) : '—'}</td>
                <td className="n">{x.available ? fmtInt(x.energySpent) : '—'}</td>
                <td className="n">{x.available ? fmtInt(x.energyLeft) : '—'}</td>
                <td className="n">{x.available ? fmtInt(x.damage) : '—'}</td>
                <td className="n">{x.available ? dash(x.cost) : '—'}</td>
                <td className="n">{x.available ? fmtNum(x.damagePerEnergy, 1) : '—'}</td>
                <td className="n">{x.available ? dash(x.damagePerGold, 1) : '—'}</td>
                <td className="n">{x.available ? dash(x.costPer1000) : '—'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function composition(p: PlanSummary): string {
  return p.lines.map((l) => `${fmtInt(l.units)} ${tr(unitWord(l.key, l.units))} T${l.tier}`).join(' + ');
}

function ScenarioTable({ r, i }: { r: R; i: ArmsInput }) {
  const ref = r.plans.weapons;
  const items: { id: string; name: string; p: PlanSummary | null }[] = [
    { id: 'weapons', name: '100 % armes', p: r.plans.weapons },
    { id: 'drones', name: '100 % drones', p: r.plans.drones },
    { id: 'optimized', name: 'Combinaison optimisée', p: r.plans.optimized },
  ];
  const energyCol = i.mode === 'energy' || i.mode === 'stock';
  return (
    <div className="scroll-x rounded-xl border border-line">
      <table className="tbl" data-testid="arms-scenarios">
        <thead>
          <tr>
            <th>{tr('Scénario')}</th><th>{tr('Composition')}</th><th className="n">{tr('Dégâts')}</th><th className="n">{tr('Coût (gold)')}</th>
            <th className="n">{energyCol ? tr('Énergie dépensée / restante') : tr('Énergie nécessaire')}</th><th className="n">{tr('Gold / 1 000 dégâts')}</th><th className="n">{tr('Écart vs 100 % armes')}</th>
          </tr>
        </thead>
        <tbody>
          {items.map(({ id, name, p }) => (
            <tr key={id} data-scenario={id} style={{ fontWeight: id === 'optimized' ? 700 : undefined }}>
              <td>{tr(name)}</td>
              <td>{p ? composition(p) : tr('impossible avec ces prix et stocks')}</td>
              <td className="n">{p ? fmtInt(p.damage) : '—'}</td>
              <td className="n">{p ? fmtNum(p.cost, 2) : '—'}</td>
              <td className="n">{p ? (energyCol ? `${fmtInt(p.energyUsed)} / ${fmtInt(p.energyLeft ?? 0)}` : fmtInt(p.energyUsed)) : '—'}</td>
              <td className="n">{p && p.damage > 0 && p.cost > 0 ? fmtNum((p.cost / p.damage) * 1000, 2) : '—'}</td>
              <td className="n">{p && ref && id !== 'weapons' ? deltaText(p, ref, i.mode) : '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function deltaText(p: PlanSummary, ref: PlanSummary, mode: ArmsMode): string {
  if (mode === 'target') return `${fmtNum(p.cost - ref.cost, 2)} gold`;
  const dd = p.damage - ref.damage, dc = p.cost - ref.cost;
  return `${dd >= 0 ? '+' : ''}${fmtInt(dd)} ${tr('dégâts')} · ${dc >= 0 ? '+' : ''}${fmtNum(dc, 2)} gold`;
}

function Results({ r: calc, input: i }: { r: { result: R }; input: ArmsInput }) {
  const r = calc.result;
  const o = r.plans.optimized;
  const ref = r.plans.weapons;
  const bestRow = r.rows.find((x) => x.key === r.best);
  const plans = [
    { name: '100 % armes', p: r.plans.weapons },
    { name: '100 % drones', p: r.plans.drones },
    { name: 'Optimisé', p: o },
  ].filter((x): x is { name: string; p: PlanSummary } => x.p !== null);
  const headline =
    i.mode === 'target'
      ? { label: 'Coût minimal pour l’objectif', value: o ? fmtNum(o.cost, 2) : null, unit: 'gold', sub: o ? pick(`${fmtInt(o.damage)} dégâts · ${fmtNum(o.bars ?? 0, 1)} barre(s) d’énergie`, `${fmtInt(o.damage)} damage · ${fmtNum(o.bars ?? 0, 1)} energy bar(s)`) : 'Objectif impossible avec ces prix' }
      : i.mode === 'budget'
        ? { label: 'Dégâts maximaux avec ton budget', value: o ? fmtInt(o.damage) : null, unit: 'dégâts', sub: o ? pick(`${fmtNum(o.cost, 2)} gold dépensés sur ${fmtNum(i.budget ?? 0, 2)}`, `${fmtNum(o.cost, 2)} gold spent out of ${fmtNum(i.budget ?? 0, 2)}`) : 'Budget trop faible' }
        : { label: 'Dégâts de la combinaison optimisée', value: o ? fmtInt(o.damage) : null, unit: 'dégâts', sub: o ? pick(`${fmtNum(o.cost, 2)} gold · ${fmtInt(o.energyUsed)} énergie dépensée, ${fmtInt(o.energyLeft ?? 0)} restante`, `${fmtNum(o.cost, 2)} gold · ${fmtInt(o.energyUsed)} energy spent, ${fmtInt(o.energyLeft ?? 0)} left`) : 'Aucune munition utilisable' };
  const save = o && ref ? ref.cost - o.cost : null;
  if (!r.rows.some((x) => x.available)) {
    return (
      <>
        <Notice tone="info">{i.mode === 'stock' ? tr('Mode stocks : saisis au moins un stock (armes ou drones) qui couvre un bloc.') : tr('Le site ne connaît aucun cours : saisis les prix observés au marché pour comparer les équipements.')}</Notice>
        <MunitionTable r={r} />
      </>
    );
  }
  const pricedRows = r.rows.filter((x) => x.available && x.costPer1000 !== null);
  return (
    <>
      <MetricGrid cols={3}>
        <div className="col-span-2 sm:col-span-3">
          <ResultMetric size="primary" tone="accent" label={headline.label} value={headline.value} unit={headline.unit} sub={headline.sub} testId="arms-headline" />
        </div>
        <ResultMetric label={i.mode === 'stock' ? 'Équipement le plus fort' : 'Équipement le plus rentable'} value={bestRow ? label(bestRow.key) : null} testId="arms-best"
          sub={bestRow ? (bestRow.costPer1000 !== null && i.mode !== 'stock' ? pick(`${fmtNum(bestRow.costPer1000, 2)} gold pour 1 000 dégâts`, `${fmtNum(bestRow.costPer1000, 2)} gold per 1,000 damage`) : pick(`${fmtInt(bestRow.damage)} dégâts avec ta barre`, `${fmtInt(bestRow.damage)} damage with your bar`)) : 'Saisis au moins un prix'} />
        <ResultMetric label="Économie par rapport à 100 % armes" value={save === null || i.mode === 'stock' ? null : fmtNum(save, 2)} unit="gold" testId="arms-saving"
          sub={save !== null && ref && ref.cost > 0 && i.mode !== 'budget' ? fmtPct(save / ref.cost) : i.mode === 'budget' && o && ref ? pick(`${o.damage >= ref.damage ? '+' : ''}${fmtInt(o.damage - ref.damage)} dégâts pour le même budget`, `${o.damage >= ref.damage ? '+' : ''}${fmtInt(o.damage - ref.damage)} damage for the same budget`) : undefined} tone={save !== null && save > 0 ? 'positive' : 'neutral'} />
        <ResultMetric label={o?.drinks ? 'Énergie (dont boissons)' : 'XP de la combinaison'} value={o ? (o.drinks ? `${fmtInt(o.energyUsed)}` : fmtInt(o.xp)) : null} unit={o?.drinks ? 'énergie' : 'XP'}
          sub={o?.drinks ? pick(`${fmtInt(o.drinks)} boissons · ${fmtNum(o.drinkCost, 2)} gold`, `${fmtInt(o.drinks)} drinks · ${fmtNum(o.drinkCost, 2)} gold`) : o ? pick(`${fmtInt(o.energyUsed)} énergie dépensée`, `${fmtInt(o.energyUsed)} energy spent`) : undefined} />
      </MetricGrid>

      {o ? (
        <div className="rounded-xl border border-line px-4 py-3" data-testid="arms-plan">
          <div className="label text-muted">{tr('Combinaison optimisée, dans l’ordre de tir')}</div>
          <ol className="m-0 mt-1 list-decimal pl-5 text-[14.5px] leading-6">
            {[...o.lines].sort((a, b) => (a.kind === b.kind ? b.tier - a.tier : a.kind === 'drones' ? -1 : 1)).map((l) => (
              <li key={l.key}>
                {`${fmtInt(l.units)} ${tr(unitWord(l.key, l.units))} T${l.tier}`}
                <span className="meta">
                  {' — '}
                  {l.kind === 'drones' ? `${fmtInt(l.blocks)} ${tr('bloc(s) de 40 énergie')}` : `${fmtInt(l.blocks)} ${tr('bloc(s) de 10 énergie')}`}
                  {`, ${fmtInt(l.damage)} ${tr('dégâts')}`}
                  {l.fromStock ? `, ${fmtInt(l.fromStock)} ${tr('pris dans ton stock')}` : ''}
                  {l.bought ? `, ${fmtInt(l.bought)} ${tr('à acheter')} (${fmtNum(l.cost, 2)} gold)` : ''}
                </span>
              </li>
            ))}
          </ol>
          {o.lines.some((l) => l.kind === 'drones') && o.lines.some((l) => l.kind === 'weapons') ? (
            <p className="meta mt-1 mb-0">{tr('Tire d’abord les drones (blocs de 40), puis les armes : la dernière frappe d’armes dépense toute l’énergie restante, arrondie au bloc de 10 supérieur.')}</p>
          ) : null}
        </div>
      ) : null}

      <ScenarioTable r={r} i={i} />

      {plans.length ? (
        <div className="grid gap-4">
          <ChartPanel title={tr('Dégâts')} unit="dégâts" table={<p className="meta m-0">{tr('Voir le tableau des scénarios.')}</p>}>
            <BarList bars={plans.map((x) => ({ label: tr(x.name), value: x.p.damage, display: fmtInt(x.p.damage), highlight: x.name === 'Optimisé' }))} />
          </ChartPanel>
          <ChartPanel title={tr('Coût total')} unit="gold" table={<p className="meta m-0">{tr('Voir le tableau des scénarios.')}</p>}>
            <BarList bars={plans.map((x) => ({ label: tr(x.name), value: x.p.cost, display: fmtNum(x.p.cost, 2), highlight: x.name === 'Optimisé' }))} />
          </ChartPanel>
          <ChartPanel title={tr('Gold pour 1 000 dégâts')} unit="gold" table={<p className="meta m-0">{tr('Voir le tableau des scénarios.')}</p>}>
            <BarList bars={plans.filter((x) => x.p.damage > 0).map((x) => ({ label: tr(x.name), value: (x.p.cost / x.p.damage) * 1000, display: fmtNum((x.p.cost / x.p.damage) * 1000, 2), highlight: x.name === 'Optimisé' }))} />
          </ChartPanel>
        </div>
      ) : null}

      <h3 className="h3 m-0">{tr('Chaque équipement seul, avec ta barre d’énergie')}</h3>
      <MunitionTable r={r} />
      {pricedRows.length ? (
        <ChartPanel title={tr('Coût pour 1 000 dégâts par équipement')} unit="gold" table={<p className="meta m-0">{tr('Voir le tableau ci-dessus.')}</p>}>
          <BarList bars={pricedRows.map((x) => ({ label: tr(label(x.key)), value: x.costPer1000!, display: fmtNum(x.costPer1000!, 2), highlight: x.key === r.best }))} />
        </ChartPanel>
      ) : (
        <Notice tone="info">{tr('Le site ne connaît aucun cours : saisis les prix observés au marché pour comparer les équipements.')}</Notice>
      )}

      <h3 className="h3 m-0">{tr('Seuils de rentabilité armes / drones')}</h3>
      <div className="scroll-x rounded-xl border border-line">
        <table className="tbl" data-testid="arms-breakeven">
          <thead>
            <tr>
              <th>{tr('Tier')}</th><th className="n">{tr('Prix arme')}</th><th className="n">{tr('Prix drone')}</th>
              <th className="n">{tr('Drone rentable sous')}</th><th className="n">{tr('Arme rentable sous')}</th>
              <th className="n">{tr('Barre en armes')}</th><th className="n">{tr('Barre drones + armes')}</th><th className="n">{tr('Économie à dégâts égaux')}</th><th>{tr('Verdict')}</th>
            </tr>
          </thead>
          <tbody>
            {r.breakeven.map((b) => (
              <tr key={b.tier}>
                <td>T{b.tier}</td>
                <td className="n">{b.weaponPrice === null ? '—' : fmtNum(b.weaponPrice, 2)}</td>
                <td className="n">{b.dronePrice === null ? '—' : fmtNum(b.dronePrice, 2)}</td>
                <td className="n">{b.maxDronePrice === null ? '—' : fmtNum(b.maxDronePrice, 2)}</td>
                <td className="n">{b.maxWeaponPrice === null ? '—' : fmtNum(b.maxWeaponPrice, 3)}</td>
                <td className="n">{b.weaponsBarCost === null ? '—' : fmtNum(b.weaponsBarCost, 2)}</td>
                <td className="n">{b.mixedBarCost === null ? '—' : fmtNum(b.mixedBarCost, 2)}</td>
                <td className="n">{b.savings === null ? '—' : `${fmtNum(b.savings, 2)} (${fmtPct(b.savingsPct ?? 0)})`}</td>
                <td>{b.winner === null ? '—' : b.winner === 'drones' ? tr('drones') : b.winner === 'weapons' ? tr('armes') : tr('égalité')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="meta m-0">{tr('Un drone frappe comme 4,4 armes du même tier : il est rentable tant qu’il coûte moins de 4,4 armes. « Barre drones + armes » : drones par blocs de 40, puis armes pour l’énergie résiduelle, soit plus de dégâts qu’en armes seules. L’économie compare ce coût à celui des mêmes dégâts en armes seules ; négative, les armes seules sont moins chères.')}</p>
    </>
  );
}

/* ---------- Définition ---------- */

function bestOfKind(r: R, kind: 'weapons' | 'drones'): MunitionRow | null {
  return r.rows.filter((x) => x.kind === kind && x.available && x.costPer1000 !== null).reduce<MunitionRow | null>((a, x) => (!a || x.costPer1000! < a.costPer1000! ? x : a), null);
}

export const weaponsDef: ToolDef<ArmsInput, R> = {
  transfers: [
    {
      to: 'budget-militaire',
      label: 'Budgéter avec l’équipement le plus rentable',
      hint: 'Envoie le type (armes ou drones), le tier au meilleur coût par dégât et son prix.',
      build: (r, i) => {
        const best = r.rows.find((x) => x.key === r.best && x.price !== null);
        if (!best) return null;
        return { ...MILBUDGET_DEFAULTS, level: i.level, strength: i.strength, tier: best.tier, unit: best.kind, weaponPrice: best.price, bonuses: { militaryIndex: i.militaryIndex, electricity: i.electricity, crown: i.crown, nationalism: i.nationalism, capitalLost: i.capitalLost } };
      },
    },
    {
      to: 'mercenaire',
      label: 'Chiffrer un contrat mercenaire avec ces prix',
      hint: 'Envoie niveau, Force, énergie, bonus, prix et stocks, et l’équipement le plus rentable, vers le simulateur de contrats.',
      build: (r, i) => {
        const best = (r.best ?? 'w1') as MunKey;
        return { ...MERC_DEFAULTS, advanced: [...i.weaponStock, ...i.droneStock].some((x) => x !== null), level: i.level, strength: i.strength, energy: i.energy, militaryIndex: i.militaryIndex, electricity: i.electricity, crown: i.crown, nationalism: i.nationalism, forwardCommandLevel: i.forwardCommandLevel, capitalLost: i.capitalLost, weaponPrices: i.prices, dronePrices: i.dronePrices, weaponStock: i.weaponStock, droneStock: i.droneStock, primary: best, filler: best.startsWith('d') ? 1 : null };
      },
    },
    {
      to: 'degats',
      label: 'Détailler une frappe avec l’équipement le plus rentable',
      hint: 'Envoie niveau, Force, énergie, bonus, type et tier vers le calculateur de dégâts.',
      build: (r, i) => {
        const best = r.rows.find((x) => x.key === r.best);
        if (!best) return null;
        return { level: i.level, strength: i.strength, energy: i.energy, militaryIndex: i.militaryIndex, electricity: i.electricity, crown: i.crown, nationalism: i.nationalism, forwardCommandLevel: i.forwardCommandLevel, capitalLost: i.capitalLost, tier: best.tier, unit: best.kind, stock: null };
      },
    },
  ],
  meta: getTool('armes')!,
  schema,
  defaults: ARMS_DEFAULTS,
  exampleNote: 'Exemple : niveau 30, Force 100, 300 énergie ; prix et stocks à saisir.',
  compute: (rules, i) => armsRoi(rules, i),
  Inputs,
  Results,
  formula: [
    'armes / bloc de 10 énergie = drones / bloc de 40 énergie = 1 + ⌊15 × (niveau/120)^0,9⌋',
    'armes : blocs de 10 arrondis au supérieur (toute l’énergie) ; drones : blocs de 40 entiers, le reste reste',
    '1 drone = 4,4 armes du même tier ; dégâts = équivalent armes × dégâts/arme × tier × bonus',
    'drone rentable si prix drone < 4,4 × prix arme (même tier)',
    'coût / 1 000 dégâts = (unités achetées × prix) / dégâts × 1 000',
  ].join('\n'),
  profile: (p, i) => applyFields(i, [['level', 'niveau', p.level], ['strength', 'Force', p.strength]]),
  compare: (r) => {
    const fmt2 = (n: number) => fmtNum(n, 2);
    const o = r.plans.optimized;
    const w = bestOfKind(r, 'weapons'), d = bestOfKind(r, 'drones');
    return [
      { id: 'damage', label: 'Dégâts (combinaison optimisée)', value: o?.damage ?? null, format: fmtInt, kind: 'gain' },
      { id: 'cost', label: 'Coût (combinaison optimisée)', value: o?.cost ?? null, format: fmt2, unit: 'gold', kind: 'cost' },
      { id: 'per1000', label: 'Gold / 1 000 dégâts (optimisé)', value: o && o.damage > 0 ? (o.cost / o.damage) * 1000 : null, format: fmt2, kind: 'cost' },
      { id: 'bestWeapon', label: 'Meilleure arme : gold / 1 000 dégâts', value: w?.costPer1000 ?? null, format: fmt2, kind: 'cost' },
      { id: 'bestDrone', label: 'Meilleur drone : gold / 1 000 dégâts', value: d?.costPer1000 ?? null, format: fmt2, kind: 'cost' },
    ];
  },
  copy: (r, i) => {
    const o = r.plans.optimized;
    const p = (a: (number | null)[]) => a.map((x, k) => `T${k + 1} ${x ?? '—'}`).join(', ');
    return {
      inputs: `niveau ${i.level}, Force ${i.strength}, ${i.energy} énergie ; mode ${MODES.find((m) => m.value === i.mode)?.label} ; armes ${p(i.prices)} ; drones ${p(i.dronePrices)}`,
      outputs: o ? `${composition(o)} : ${fmtInt(o.damage)} dégâts pour ${fmtNum(o.cost, 2)} gold${r.best ? ` ; le plus rentable : ${label(r.best)}` : ''}` : 'aucune combinaison possible',
    };
  },
  summary: (r) => {
    const o = r.plans.optimized;
    return o ? pick(`Combinaison optimisée : ${composition(o)}, ${fmtInt(o.damage)} dégâts pour ${fmtNum(o.cost, 2)} gold.`, `Optimised mix: ${composition(o)}, ${fmtInt(o.damage)} damage for ${fmtNum(o.cost, 2)} gold.`) : 'Prix ou stocks à saisir.';
  },
  labels: {
    ...strikeLabels, prices: 'prix des armes', dronePrices: 'prix des drones', weaponStock: 'stock d’armes', droneStock: 'stock de drones',
    mode: 'mode', budget: 'budget', targetDamage: 'objectif de dégâts', countDrinks: 'boissons comptées',
  },
};

export default function WeaponsTool(props: { context: 'sheet' | 'standalone'; syncUrl: boolean }) {
  return <CalculatorShell def={weaponsDef} {...props} />;
}
