'use client';

import { z } from 'zod';
import { fmtDuration, fmtInt, fmtNum, fmtPct } from '@/lib/formatting';
import {
  DURATION_PRESETS, MARGIN_PRESETS, MUN_KEYS, mercenary, weaponCraftCost,
  type MercInput, type MercMode, type MercResult, type MunKey, type OptGoal, type Policy, type Strategy,
} from '@/lib/formulas/mercenary';
import { activeRuleset as rs } from '@/lib/rules/registry';
import { getTool } from '@/lib/tools/registry';
import { pick, tr } from '@/lib/tr';
import { CalculatorShell } from '../shared/CalculatorShell';
import { BarList, ChartPanel } from '../shared/charts';
import { AdvancedOptions, InputSection, NumericField, Segmented, SelectField, ToggleField } from '../shared/fields';
import { MetricGrid, Notice, ResultMetric } from '../shared/results';
import { CopyBlock } from '../shared/CopyBlock';
import { applyFields, type ToolDef } from '../shared/types';
import { MERC_DEFAULTS, simplifyMerc as simplify, type MercUiDefaults } from '../shared-defaults';
import { StrikeFields, strikeBaseShape, strikeLabels } from './StrikeFields';

type R = MercResult;
/** Entrées de l'outil : celles du moteur + l'interrupteur de mode avancé (la version simple masque le reste). */
export type MercUi = MercUiDefaults;
const N5 = () => [null, null, null, null, null] as (number | null)[];
const list5 = (d: (number | null)[]) => z.array(z.number().nullable()).length(5).default(d);

const schema: z.ZodType<MercUi> = z.object({
  advanced: z.boolean().default(false),
  ...strikeBaseShape,
  regenBonus: z.number().default(0),
  conservatism: z.boolean().default(false),
  hospitalLevel: z.number().int().default(0),
  startUtcHour: z.number().nullable().default(null),
  premium: z.boolean().default(false),
  checkInMinutes: z.number().default(10),
  mode: z.enum(['capacity', 'quote', 'offer', 'optimize']).default('capacity'),
  goal: z.enum(['minCost', 'maxDamageBudget', 'maxDamageDuration', 'maxProfit']).default('minCost'),
  durationHours: z.number().default(1),
  targetDamage: z.number().nullable().default(null),
  maxDelayHours: z.number().nullable().default(null),
  offerGold: z.number().nullable().default(null),
  offerBasis: z.enum(['target', 'duration']).default('target'),
  budget: z.number().nullable().default(null),
  primary: z.enum(MUN_KEYS as [MunKey, ...MunKey[]]).default('w1'),
  filler: z.number().int().nullable().default(1),
  weaponPrices: list5(N5()), dronePrices: list5(N5()), weaponStock: list5(N5()), droneStock: list5(N5()), weaponClient: list5(N5()), droneClient: list5(N5()),
  buyMunitions: z.boolean().default(true),
  makeWeapons: z.boolean().default(false),
  craftTier: z.number().int().default(1),
  ironPrice: z.number().nullable().default(null),
  craftExtra: z.number().nullable().default(null),
  consumables: z.enum(['none', 'stock', 'buy']).default('none'),
  foodTier: z.number().int().default(1),
  foodPrice: z.number().nullable().default(null),
  foodStock: z.number().nullable().default(null),
  foodClient: z.number().nullable().default(null),
  foodEatenToday: z.number().int().default(0),
  drinkStock: z.number().nullable().default(null),
  travelCost: z.number().nullable().default(null),
  otherCost: z.number().nullable().default(null),
  opportunity: z.boolean().default(false),
  workGoldPerEnergy: z.number().nullable().default(null),
  pricing: z.enum(['margin', 'markup']).default('margin'),
  margin: z.number().default(25),
  minFee: z.number().nullable().default(null),
  feeRate: z.number().default(0),
  fixedFee: z.number().nullable().default(null),
  roundStep: z.number().default(1),
}) as unknown as z.ZodType<MercUi>;


const MODES: { value: MercMode; label: string }[] = [
  { value: 'capacity', label: 'Capacité de frappe' },
  { value: 'quote', label: 'Devis pour un objectif' },
  { value: 'offer', label: 'Analyser une offre' },
  { value: 'optimize', label: 'Optimiser' },
];
const MODE_HELP: Record<MercMode, string> = {
  capacity: 'Dégâts possibles sur une durée, avec leur coût et le prix à demander.',
  quote: 'Ressources, durée minimale, prix d’équilibre et prix conseillé pour atteindre un objectif de dégâts.',
  offer: 'Le client propose un montant : bénéfice, marge réelle, tarif par million et par heure.',
  optimize: 'Compare les équipements et les consommables autorisés pour l’objectif choisi.',
};
const GOALS: { value: OptGoal; label: string }[] = [
  { value: 'minCost', label: 'Coût minimal pour un objectif de dégâts' },
  { value: 'maxDamageBudget', label: 'Dégâts maximaux pour un budget' },
  { value: 'maxDamageDuration', label: 'Dégâts maximaux pour une durée' },
  { value: 'maxProfit', label: 'Bénéfice maximal pour une rémunération' },
];
const POLICY: { value: Policy; label: string }[] = [
  { value: 'none', label: 'Aucun' },
  { value: 'stock', label: 'Stock seulement' },
  { value: 'buy', label: 'Achats autorisés' },
];
const QUICK_TARGETS = [500_000, 1_000_000, 5_000_000] as const;

const munLabel = (k: string) => (k.startsWith('f') ? `Nourriture T${k.slice(1)}` : `${k.startsWith('w') ? 'Arme' : 'Drone'} T${k.slice(1)}`);
const durLabel = (h: number) => (Math.round(h * 60) === 1440 ? '24 h' : fmtDuration(Math.round(h * 3600)));
const short = (n: number) => (n >= 1_000_000 ? `${fmtNum(n / 1_000_000, 1)} M` : `${fmtInt(n / 1000)} k`);
const policyLabel = (p: Policy) => POLICY.find((x) => x.value === p)!.label;
const strategyLabel = (s: Strategy) => `${tr(munLabel(s.loadout.primary))}${s.loadout.filler && s.loadout.primary.startsWith('d') ? ` + ${tr(munLabel(`w${s.loadout.filler}`))}` : ''} · ${tr(policyLabel(s.policy))}${s.justEnough ? pick(' (juste assez de boissons)', ' (just enough drinks)') : ''}`;

/* ---------- Entrées ---------- */

/** Armes faites dans son usine : prix du fer et autres coûts, prix de revient affiché aussitôt. */
function CraftFields({ v, set, tier }: { v: MercUi; set: (p: Partial<MercUi>) => void; tier: number }) {
  if (!v.makeWeapons) return null;
  const c = weaponCraftCost(rs, Math.min(5, Math.max(1, tier)), v.ironPrice ?? 0, v.craftExtra ?? 0);
  return (
    <>
      <NumericField name="ironPrice" label={tr('Prix d’achat du fer brut')} unit="gold" value={v.ironPrice ?? null} onChange={(ironPrice) => set({ ironPrice })} help={tr('Pour 1 fer, taxes comprises.')} />
      <NumericField name="craftExtra" label={tr('Autres coûts par arme')} unit="gold" optional value={v.craftExtra ?? null} onChange={(craftExtra) => set({ craftExtra })} help={tr('Salaires versés, transport… Vide si tu travailles toi-même.')} />
      <p className="m-0 text-[14px] leading-6 sm:col-span-2" data-testid="merc-craft-cost">
        {v.ironPrice == null
          ? pick(`Recette : ${c.iron} fer par arme T${tier}. Saisis le prix du fer pour voir ton prix de revient.`, `Recipe: ${c.iron} iron per T${tier} weapon. Enter the iron price to see your cost.`)
          : <>{pick('Prix de revient', 'Cost to make')} : <strong>{fmtNum(c.unitCost, 4)} gold</strong> {pick(`par arme T${tier} (${c.iron} fer)`, `per T${tier} weapon (${c.iron} iron)`)}</>}
      </p>
    </>
  );
}

/** Armes à fabriquer : fer à prévoir et comparaison avec le marché. */
function CraftSummary({ r }: { r: R }) {
  const c = r.craft;
  if (!c || c.units <= 0) return null;
  const gain = c.saving === null || c.marketPrice === null ? null : c.saving > 0.005
    ? pick(`Tu économises ${fmtNum(c.saving, 2)} gold par rapport au marché (${fmtNum(c.marketPrice, 4)} gold l’arme).`, `You save ${fmtNum(c.saving, 2)} gold compared with the market (${fmtNum(c.marketPrice, 4)} gold per weapon).`)
    : c.saving < -0.005
      ? pick(`Acheter au marché coûterait ${fmtNum(-c.saving, 2)} gold de moins.`, `Buying on the market would cost ${fmtNum(-c.saving, 2)} gold less.`)
      : pick('Même coût qu’au marché.', 'Same cost as on the market.');
  return (
    <div className="rounded-xl border border-line p-4 text-[14px] leading-6" data-testid="merc-craft">
      <strong>{pick(`À fabriquer : ${fmtInt(c.units)} armes T${c.tier}`, `To make: ${fmtInt(c.units)} T${c.tier} weapons`)}</strong>
      <p className="m-0">{pick(`Il te faut ${fmtInt(c.iron)} fer (${fmtNum(c.ironCost, 2)} gold), soit ${fmtNum(c.unitCost, 4)} gold par arme.`, `You need ${fmtInt(c.iron)} iron (${fmtNum(c.ironCost, 2)} gold), i.e. ${fmtNum(c.unitCost, 4)} gold per weapon.`)} {gain}</p>
      <p className="meta mt-1 mb-0">{pick('Fabrique-les avant le combat : l’énergie passée à l’usine n’est plus disponible pour frapper, et elle n’est pas comptée ici.', 'Make them before the battle: energy spent at the factory can no longer be used to strike, and it is not counted here.')}</p>
    </div>
  );
}

function SimpleInputs({ v, set }: { v: MercUi; set: (p: Partial<MercUi>) => void }) {
  const slot = Number(v.primary.slice(1)) - 1;
  const key = v.primary.startsWith('w') ? 'weaponPrices' : 'dronePrices';
  const price = v[key][slot] ?? null;
  const making = Boolean(v.makeWeapons) && v.primary.startsWith('w');
  const mode = v.mode === 'optimize' ? 'capacity' : v.mode;
  const byDuration = mode === 'capacity' || (mode === 'offer' && v.offerBasis === 'duration');
  return (
    <>
      <InputSection title={tr('Mode')} cols={1}>
        <Segmented name="mode" label={tr('Je veux')} value={mode} options={MODES.filter((m) => m.value !== 'optimize')} onChange={(m) => set({ mode: m })} help={MODE_HELP[mode]} />
        {mode === 'offer' ? (
          <Segmented name="offerBasis" label={tr('L’offre porte sur')} value={v.offerBasis} options={[{ value: 'target', label: 'Un objectif de dégâts' }, { value: 'duration', label: 'Une durée' }]} onChange={(offerBasis) => set({ offerBasis })} />
        ) : null}
      </InputSection>
      <InputSection title={tr('Contrat')} cols={2}>
        {byDuration ? (
          <div className="sm:col-span-2 grid gap-2">
            <NumericField name="durationHours" label={tr('Durée du contrat')} unit="h" value={v.durationHours} onChange={(x) => set({ durationHours: x ?? 0 })} />
            <div className="flex flex-wrap gap-2" role="group" aria-label={tr('Durées rapides')}>
              {DURATION_PRESETS.map((h) => (
                <button key={h} type="button" className="btn btn-ghost btn-sm" aria-pressed={v.durationHours === h} onClick={() => set({ durationHours: h })}>{durLabel(h)}</button>
              ))}
            </div>
          </div>
        ) : (
          <div className="sm:col-span-2 grid gap-2">
            <NumericField name="targetDamage" label={tr('Objectif de dégâts')} unit="dégâts" integer value={v.targetDamage} onChange={(targetDamage) => set({ targetDamage })} />
            <div className="flex flex-wrap gap-2" role="group" aria-label={tr('Objectifs rapides')}>
              {QUICK_TARGETS.map((t) => (
                <button key={t} type="button" className="btn btn-ghost btn-sm" aria-pressed={v.targetDamage === t} onClick={() => set({ targetDamage: t })}>{short(t)}</button>
              ))}
            </div>
          </div>
        )}
        {byDuration ? null : (
          <ToggleField name="fastest" label={tr('Délai le plus rapide')} checked={v.consumables !== 'none'} onChange={(on) => set({ consumables: on ? 'buy' : 'none' })} className="sm:col-span-2"
            help={tr('Coché : boissons à chaque connexion, tu finis au plus tôt mais c’est plus cher. Décoché : la façon la moins chère qui tient en 24 h.')} />
        )}
        {mode === 'offer' ? <NumericField name="offerGold" label={tr('Montant proposé par le client')} unit="gold" value={v.offerGold} onChange={(offerGold) => set({ offerGold })} /> : null}
      </InputSection>
      <InputSection title={tr('Équipement')} cols={2}>
        <SelectField name="primary" label={tr('Je tire avec')} value={v.primary} options={MUN_KEYS.map((k) => ({ value: k, label: munLabel(k) }))} onChange={(primary) => set({ primary })} />
        <NumericField name="simplePrice" label={tr('Prix unitaire au marché')} unit="gold" value={price} onChange={(x) => set({ [key]: v[key].map((q, k) => (k === slot ? x : q)) } as Partial<MercUi>)} optional={making} help={making ? tr('Facultatif : pour comparer avec tes armes faites maison.') : undefined} />
        {v.primary.startsWith('w') ? (
          <ToggleField name="makeWeapons" label={tr('Je fabrique mes armes dans mon usine')} checked={v.makeWeapons ?? false} onChange={(makeWeapons) => set({ makeWeapons })} className="sm:col-span-2" />
        ) : null}
        {making ? <CraftFields v={v} set={set} tier={slot + 1} /> : null}
        {byDuration ? <ToggleField name="simpleDrinks" label={tr('Acheter des boissons pour frapper plus souvent (0,10 gold l’énergie)')} checked={v.consumables !== 'none'} onChange={(on) => set({ consumables: on ? 'buy' : 'none' })} className="sm:col-span-2" /> : null}
      </InputSection>
      <InputSection title={tr('Ta marge')} cols={1}>
        <div className="grid gap-2">
          <NumericField name="margin" label={tr('Marge')} unit="%" value={v.margin} onChange={(x) => set({ margin: x ?? 0 })} help={tr('Part du prix qui est ton bénéfice : 25 % = prix = coût / 0,75.')} />
          <div className="flex flex-wrap gap-2" role="group" aria-label={tr('Tarifs rapides')}>
            {MARGIN_PRESETS.map((m) => (
              <button key={m} type="button" className="btn btn-ghost btn-sm" aria-pressed={v.margin === m} onClick={() => set({ margin: m })}>{m === 0 ? tr('Équilibre') : `${m} %`}</button>
            ))}
          </div>
        </div>
      </InputSection>
    </>
  );
}

function Inputs({ value: v, onChange }: { value: MercUi; onChange: (n: MercUi) => void }) {
  const set = (p: Partial<MercUi>) => onChange({ ...v, ...p });
  const toggle = (
    <ToggleField name="advanced" label={tr('Mode avancé')} checked={v.advanced} onChange={(advanced) => set({ advanced })}
      help={tr('Stocks, fournitures du client, nourriture, régénération, frais, optimisation et comparaison des stratégies.')} />
  );
  if (!v.advanced) {
    return (
      <StrikeFields value={v} onChange={onChange}>
        <p className="meta -mt-2 mb-0">{tr('Énergie : celle que tu auras au début du contrat (pas forcément une barre pleine).')}</p>
        {toggle}
        <SimpleInputs v={v} set={set} />
      </StrikeFields>
    );
  }
  type ListKey = 'weaponPrices' | 'dronePrices' | 'weaponStock' | 'droneStock' | 'weaponClient' | 'droneClient';
  const setAt = (key: ListKey, k: number, x: number | null) => set({ [key]: v[key].map((q, j) => (j === k ? x : q)) } as Partial<MercUi>);
  const needDuration = v.mode === 'capacity' || (v.mode === 'offer' && v.offerBasis === 'duration') || (v.mode === 'optimize' && (v.goal === 'maxDamageBudget' || v.goal === 'maxDamageDuration'));
  const needTarget = !needDuration;
  const grid = (kind: 'w' | 'd') => {
    const pre = kind === 'w' ? 'weapon' : 'drone';
    const word = kind === 'w' ? 'arme' : 'drone';
    return (
      <div className="grid grid-cols-[auto_repeat(3,minmax(0,1fr))] items-end gap-x-3 gap-y-2" data-testid={`merc-grid-${kind}`}>
        <span />
        <span className="label text-muted">{tr('Prix')}</span>
        <span className="label text-muted">{tr('Mon stock')}</span>
        <span className="label text-muted">{tr('Fourni par le client')}</span>
        {[0, 1, 2, 3, 4].map((k) => (
          <Row key={k} k={k}>
            <NumericField name={`${pre}Prices.${k}`} label={`Prix ${word} T${k + 1}`} optional value={v[`${pre}Prices` as ListKey][k] ?? null} onChange={(x) => setAt(`${pre}Prices` as ListKey, k, x)} className="arms-cell" />
            <NumericField name={`${pre}Stock.${k}`} label={`Mon stock ${word} T${k + 1}`} integer optional value={v[`${pre}Stock` as ListKey][k] ?? null} onChange={(x) => setAt(`${pre}Stock` as ListKey, k, x)} className="arms-cell" />
            <NumericField name={`${pre}Client.${k}`} label={`Fourni par le client ${word} T${k + 1}`} integer optional value={v[`${pre}Client` as ListKey][k] ?? null} onChange={(x) => setAt(`${pre}Client` as ListKey, k, x)} className="arms-cell" />
          </Row>
        ))}
      </div>
    );
  };
  return (
    <StrikeFields value={v} onChange={onChange}>
      <p className="meta -mt-2 mb-0">{tr('Énergie : celle que tu auras au début du contrat (pas forcément une barre pleine).')}</p>
      {toggle}

      <InputSection title={tr('Mode')} cols={1}>
        <Segmented name="mode" label={tr('Je veux')} value={v.mode} options={MODES} onChange={(mode) => set({ mode })} help={MODE_HELP[v.mode]} />
        {v.mode === 'optimize' ? <SelectField name="goal" label={tr('Objectif d’optimisation')} value={v.goal} options={GOALS} onChange={(goal) => set({ goal })} /> : null}
        {v.mode === 'offer' ? (
          <Segmented name="offerBasis" label={tr('L’offre porte sur')} value={v.offerBasis} options={[{ value: 'target', label: 'Un objectif de dégâts' }, { value: 'duration', label: 'Une durée' }]} onChange={(offerBasis) => set({ offerBasis })} />
        ) : null}
      </InputSection>

      <InputSection title={tr('Contrat')} cols={2}>
        {needDuration ? (
          <div className="sm:col-span-2 grid gap-2">
            <NumericField name="durationHours" label={tr('Durée du contrat')} unit="h" value={v.durationHours} onChange={(x) => set({ durationHours: x ?? 0 })} />
            <div className="flex flex-wrap gap-2" role="group" aria-label={tr('Durées rapides')}>
              {DURATION_PRESETS.map((h) => (
                <button key={h} type="button" className="btn btn-ghost btn-sm" aria-pressed={v.durationHours === h} onClick={() => set({ durationHours: h })}>{durLabel(h)}</button>
              ))}
            </div>
          </div>
        ) : null}
        {needTarget ? (
          <>
            <div className="grid gap-2">
              <NumericField name="targetDamage" label={tr('Objectif de dégâts')} unit="dégâts" integer value={v.targetDamage} onChange={(targetDamage) => set({ targetDamage })} />
              <div className="flex flex-wrap gap-2" role="group" aria-label={tr('Objectifs rapides')}>
                {QUICK_TARGETS.map((t) => (
                  <button key={t} type="button" className="btn btn-ghost btn-sm" aria-pressed={v.targetDamage === t} onClick={() => set({ targetDamage: t })}>{short(t)}</button>
                ))}
              </div>
            </div>
            <NumericField name="maxDelayHours" label={tr('Délai maximal')} unit="h" optional value={v.maxDelayHours} onChange={(maxDelayHours) => set({ maxDelayHours })} help={tr('Vide : 24 h, la durée d’une attaque.')} />
          </>
        ) : null}
        {v.mode === 'offer' || (v.mode === 'optimize' && v.goal === 'maxProfit') ? (
          <NumericField name="offerGold" label={tr('Montant proposé par le client')} unit="gold" value={v.offerGold} onChange={(offerGold) => set({ offerGold })} />
        ) : null}
        <NumericField name="budget" label={tr('Budget d’achats')} unit="gold" optional={!(v.mode === 'optimize' && v.goal === 'maxDamageBudget')} value={v.budget} onChange={(budget) => set({ budget })} help={tr('Plafonne l’argent dépensé (achats, déplacement, autres).')} />
      </InputSection>

      <InputSection title={tr('Équipement')} cols={2}>
        <SelectField name="primary" label={tr('Équipement principal')} value={v.primary} options={MUN_KEYS.map((k) => ({ value: k, label: munLabel(k) }))} onChange={(primary) => set({ primary })} help={v.mode === 'optimize' ? tr('En mode optimisation, tous les équipements utilisables sont comparés.') : undefined} />
        {v.primary.startsWith('d') ? (
          <SelectField name="filler" label={tr('Armes pour l’énergie restante')} value={String(v.filler ?? 0)} options={[{ value: '0', label: 'Aucune' }, ...[1, 2, 3, 4, 5].map((t) => ({ value: String(t), label: `Arme T${t}` }))]} onChange={(x) => set({ filler: x === '0' ? null : Number(x) })} help={tr('Les drones frappent par blocs de 40 ; le reste peut partir en armes.')} />
        ) : <span className="hidden sm:block" />}
        <ToggleField name="buyMunitions" label={tr('Acheter les munitions qui manquent')} checked={v.buyMunitions} onChange={(buyMunitions) => set({ buyMunitions })} className="sm:col-span-2" />
        <ToggleField name="makeWeapons" label={tr('Je fabrique mes armes dans mon usine')} checked={v.makeWeapons ?? false} onChange={(makeWeapons) => set({ makeWeapons })} className="sm:col-span-2"
          help={tr('Le prix de revient remplace le prix du marché pour ce tier.')} />
        {v.makeWeapons ? <SelectField name="craftTier" label={tr('Tier de mon usine')} value={String(v.craftTier ?? 1)} options={[1, 2, 3, 4, 5].map((t) => ({ value: String(t), label: `T${t}` }))} onChange={(x) => set({ craftTier: Number(x) })} /> : null}
        <CraftFields v={v} set={set} tier={v.craftTier ?? 1} />
      </InputSection>
      <fieldset className="m-0 min-w-0 border-0 p-0">
        <legend className="micro mb-3 p-0 text-muted">{tr('Armes : prix (gold l’unité), stock et fournitures du client')}</legend>
        {grid('w')}
      </fieldset>
      <fieldset className="m-0 min-w-0 border-0 p-0">
        <legend className="micro mb-3 p-0 text-muted">{tr('Drones : prix, stock et fournitures du client')}</legend>
        {grid('d')}
        <p className="meta mt-2">{tr('Case vide = prix inconnu (jamais compté comme gratuit) ou rien en stock. Le client fournit d’abord, puis ton stock, puis les achats.')}</p>
      </fieldset>

      <InputSection title={tr('Énergie et consommables')} cols={2}>
        <Segmented name="consumables" label={tr('Consommables')} value={v.consumables} options={POLICY} onChange={(consumables) => set({ consumables })} className="sm:col-span-2"
          help={tr('Aucun : régénération seule (la nourriture fournie par le client reste utilisée). Stock : ce que tu possèdes. Achats : stock puis achats.')} />
        <NumericField name="checkInMinutes" label={tr('Connexion toutes les')} unit="min" integer value={v.checkInMinutes} onChange={(x) => set({ checkInMinutes: x ?? 10 })} help={tr('Entre deux connexions, la régénération au-delà du maximum est perdue.')} />
        <NumericField name="startUtcHour" label={tr('Heure de début (UTC)')} unit="h" optional value={v.startUtcHour} onChange={(startUtcHour) => set({ startUtcHour })} help={tr('Pour l’Heure dorée et le compteur de nourriture.')} />
        <SelectField name="foodTier" label={tr('Nourriture')} value={String(v.foodTier)} options={[1, 2, 3, 4, 5].map((t) => ({ value: String(t), label: `T${t} (${t * 10} énergie)` }))} onChange={(x) => set({ foodTier: Number(x) })} />
        <NumericField name="foodPrice" label={tr('Prix de la nourriture')} unit="gold" optional value={v.foodPrice} onChange={(foodPrice) => set({ foodPrice })} />
        <NumericField name="foodStock" label={tr('Mon stock de nourriture')} integer optional value={v.foodStock} onChange={(foodStock) => set({ foodStock })} />
        <NumericField name="foodClient" label={tr('Nourriture fournie par le client')} integer optional value={v.foodClient} onChange={(foodClient) => set({ foodClient })} />
        <NumericField name="foodEatenToday" label={tr('Unités déjà mangées aujourd’hui')} integer value={v.foodEatenToday} onChange={(x) => set({ foodEatenToday: x ?? 0 })} />
        <NumericField name="drinkStock" label={tr('Mon stock de boissons')} integer optional value={v.drinkStock} onChange={(drinkStock) => set({ drinkStock })} help={tr('Les boissons ne s’échangent pas par contrat : le client ne peut pas en fournir.')} />
        <ToggleField name="premium" label={tr('Premium (20 unités de nourriture par jour)')} checked={v.premium} onChange={(premium) => set({ premium })} />
        <AdvancedOptions title={tr('Régénération')} active={(v.regenBonus ? 1 : 0) + (v.conservatism ? 1 : 0) + (v.hospitalLevel ? 1 : 0)}>
          <NumericField name="regenBonus" label={tr('Santé régionale')} unit="%" value={v.regenBonus} onChange={(x) => set({ regenBonus: x ?? 0 })} help={tr('Jusqu’à +50 % dans une région entièrement équipée.')} />
          <NumericField name="hospitalLevel" label={tr('Hôpital de campagne (convoi)')} unit="niveau" integer value={v.hospitalLevel} onChange={(x) => set({ hospitalLevel: x ?? 0 })} />
          <ToggleField name="conservatism" label={tr('Région tenue par un État conservateur (+25 %)')} checked={v.conservatism} onChange={(conservatism) => set({ conservatism })} />
        </AdvancedOptions>
      </InputSection>

      <InputSection title={tr('Coûts et tarification')} cols={2}>
        <NumericField name="travelCost" label={tr('Frais de déplacement')} unit="gold" optional value={v.travelCost} onChange={(travelCost) => set({ travelCost })} />
        <NumericField name="otherCost" label={tr('Autres dépenses du contrat')} unit="gold" optional value={v.otherCost} onChange={(otherCost) => set({ otherCost })} />
        <ToggleField name="opportunity" label={tr('Compter le coût d’opportunité (travail non fait)')} checked={v.opportunity} onChange={(opportunity) => set({ opportunity })} />
        {v.opportunity ? <NumericField name="workGoldPerEnergy" label={tr('Revenu net du travail par énergie')} unit="gold" value={v.workGoldPerEnergy} onChange={(workGoldPerEnergy) => set({ workGoldPerEnergy })} help={tr('Voir le calculateur de rentabilité industrielle.')} /> : <span className="hidden sm:block" />}
        <Segmented name="pricing" label={tr('Méthode')} value={v.pricing} options={[{ value: 'margin', label: 'Marge sur le prix' }, { value: 'markup', label: 'Majoration du coût' }]} onChange={(pricing) => set({ pricing })} className="sm:col-span-2"
          help={tr('Marge sur le prix : 25 % = un quart du prix facturé est du bénéfice (prix = coût / 0,75). Majoration : 25 % de plus que le coût (prix = coût × 1,25).')} />
        <div className="grid gap-2 sm:col-span-2">
          <NumericField name="margin" label={v.pricing === 'margin' ? tr('Marge') : tr('Majoration')} unit="%" value={v.margin} onChange={(x) => set({ margin: x ?? 0 })} />
          <div className="flex flex-wrap gap-2" role="group" aria-label={tr('Tarifs rapides')}>
            {MARGIN_PRESETS.map((m) => (
              <button key={m} type="button" className="btn btn-ghost btn-sm" aria-pressed={v.margin === m} onClick={() => set({ margin: m })}>{m === 0 ? tr('Équilibre') : `${m} %`}</button>
            ))}
          </div>
        </div>
        <NumericField name="minFee" label={tr('Rémunération minimale')} unit="gold" optional value={v.minFee} onChange={(minFee) => set({ minFee })} help={tr('Bénéfice plancher, utile si le contrat ne coûte presque rien.')} />
        <NumericField name="fixedFee" label={tr('Frais fixes de réception')} unit="gold" optional value={v.fixedFee} onChange={(fixedFee) => set({ fixedFee })} help={tr('Billet de coursier brûlé à l’acceptation ; notaire (5 à 20 gold par pays) seulement si c’est toi qui envoies le contrat.')} />
        <NumericField name="feeRate" label={tr('Frais proportionnels')} unit="%" value={v.feeRate} onChange={(x) => set({ feeRate: x ?? 0 })} help={tr('Hypothèse : un contrat n’a aucune taxe dans le jeu.')} />
        <SelectField name="roundStep" label={tr('Arrondir le prix au')} value={String(v.roundStep)} options={[{ value: '0.01', label: '0,01 gold' }, { value: '1', label: '1 gold' }, { value: '5', label: '5 gold' }, { value: '10', label: '10 gold' }]} onChange={(x) => set({ roundStep: Number(x) })} />
      </InputSection>
    </StrikeFields>
  );
}

function Row({ k, children }: { k: number; children: React.ReactNode }) {
  return (
    <>
      <span className="pb-2.5 text-[14px] font-semibold">T{k + 1}</span>
      {children}
    </>
  );
}

/* ---------- Devis et résumé ---------- */

function equipmentText(s: Strategy): string {
  return (Object.entries(s.munitions) as [MunKey, NonNullable<Strategy['munitions'][MunKey]>][])
    .filter(([, u]) => u.units > 0)
    .map(([k, u]) => `${fmtInt(u.units)} × ${tr(munLabel(k))}`)
    .join(', ') || '—';
}
function consumablesText(s: Strategy, foodTier: number): string {
  const parts: string[] = [];
  const food = s.food.client + s.food.own + s.food.bought;
  if (food) parts.push(`${fmtInt(food)} × ${tr(munLabel(`f${foodTier}`))}`);
  const drinks = s.drinks.own + s.drinks.bought;
  if (drinks) parts.push(pick(`${fmtInt(drinks)} boissons`, `${fmtInt(drinks)} drinks`));
  return parts.join(', ') || pick('aucun', 'none');
}

export function clientQuote(r: R, i: MercInput): string | null {
  const s = r.main;
  if (!s || !r.feasible || r.quoted === null) return null;
  const supplies = r.clientSupplies.length ? r.clientSupplies.map((x) => `${fmtInt(x.units)} × ${tr(munLabel(x.key))}`).join(', ') : pick('aucune', 'none');
  const hyp = [
    pick(`niveau ${i.level}, Force ${i.strength}`, `level ${i.level}, Strength ${i.strength}`),
    pick(`énergie au départ ${fmtInt(s.startEnergy)}`, `starting energy ${fmtInt(s.startEnergy)}`),
    pick(`connexion toutes les ${i.checkInMinutes} min`, `check-in every ${i.checkInMinutes} min`),
    pick('dégâts théoriques avant tirage', 'theoretical damage before the roll'),
  ].join(' ; ');
  return [
    'CONTRAT MERCENAIRE / MERCENARY CONTRACT',
    `${pick('Dégâts estimés', 'Estimated damage')} : ${fmtInt(s.damage)}`,
    `${pick('Durée', 'Duration')} : ${durLabel(s.minutes / 60)}`,
    `${pick('Équipements', 'Equipment')} : ${equipmentText(s)}`,
    `${pick('Consommables', 'Consumables')} : ${consumablesText(s, i.foodTier)}`,
    `${pick('Ressources à fournir par le client', 'Resources supplied by the client')} : ${supplies}`,
    `${pick('Prix demandé', 'Price')} : ${fmtNum(r.quoted, 2)} G`,
    `${pick('Hypothèses', 'Assumptions')} : ${hyp}`,
  ].join('\n');
}

export function internalSummary(r: R): string | null {
  const s = r.main;
  if (!s) return null;
  const c = s.costs;
  const e = r.offerEval ?? r.advisedEval;
  return [
    pick('RÉSUMÉ INTERNE (ne pas envoyer au client)', 'INTERNAL SUMMARY (do not send to the client)'),
    `${pick('Dégâts', 'Damage')} : ${fmtInt(s.damage)} · ${pick('Durée', 'Duration')} : ${durLabel(s.minutes / 60)}`,
    `${pick('Coût direct économique', 'Direct economic cost')} : ${fmtNum(c.directEcon, 2)} G (${pick('décaissement', 'cash out')} ${fmtNum(c.cash, 2)} G)`,
    `${pick('Coût d’opportunité', 'Opportunity cost')} : ${fmtNum(c.opportunity, 2)} G`,
    `${pick('Seuil de rentabilité complet', 'Full break-even')} : ${fmtNum(r.breakeven ?? 0, 2)} G`,
    `${pick('Prix', 'Price')} : ${fmtNum(r.quoted ?? 0, 2)} G · ${pick('bénéfice', 'profit')} ${fmtNum(e?.profit ?? 0, 2)} G · ${pick('marge réelle', 'real margin')} ${e?.realMargin === null || e === null ? '—' : fmtPct(e.realMargin)}`,
  ].join('\n');
}

/* ---------- Résultats ---------- */



/** Version simple : d'où vient la durée, et ce que changent les boissons (temps contre gold). */
function DurationExplainer({ r, i }: { r: R; i: MercUi }) {
  const s = r.main;
  const fixedDuration = i.mode === 'capacity' || (i.mode === 'offer' && i.offerBasis === 'duration');
  if (!s) return null;
  const dry = r.strategies.find((x) => x.policy === 'none');
  const wet = r.strategies.find((x) => x.policy === 'buy' && !x.justEnough);
  const lean = r.strategies.find((x) => x.justEnough);
  const span = durLabel(r.windowHours);
  const perHour = dry && dry.minutes > 0 ? dry.regenGained / (dry.minutes / 60) : null;
  const every = Math.max(1, Math.round(i.checkInMinutes));
  const line = (x: Strategy | undefined, fr: string, en: string) => {
    if (!x) return null;
    const ok = fixedDuration || x.reachedAt !== null;
    const what = fixedDuration
      ? pick(`${fmtInt(x.damage)} dégâts`, `${fmtInt(x.damage)} damage`)
      : ok ? durLabel(x.minutes / 60) : pick(`impossible en ${span} (${fmtInt(x.damage)} dégâts seulement)`, `impossible in ${span} (only ${fmtInt(x.damage)} damage)`);
    const extra = x.drinks.bought + x.drinks.own > 0 ? pick(` (dont ${fmtNum(x.costs.drinksEcon, 2)} gold de boissons)`, ` (incl. ${fmtNum(x.costs.drinksEcon, 2)} gold for drinks)`) : '';
    return (
      <li key={x.id}>
        <strong>{pick(fr, en)}</strong> : {what}{ok ? <> · {pick('coût', 'cost')} {fmtNum(x.costs.full, 2)} gold{extra}</> : null}
        {x.id === s.id ? <span className="text-muted">{pick(' ← retenu', ' ← selected')}</span> : null}
      </li>
    );
  };
  return (
    <div className="rounded-xl border border-line p-4 text-[14px] leading-6" data-testid="merc-duration">
      {fixedDuration ? (
        <p className="m-0">{pick(`Sur ${durLabel(i.durationHours)}, en te connectant toutes les ${every} min :`, `Over ${durLabel(i.durationHours)}, logging in every ${every} min:`)}</p>
      ) : (
        <p className="m-0">
          {pick(
            `Une attaque dure ${span} au plus : le devis doit tenir dans ce délai. Durée = le temps minimum pour atteindre l’objectif si tu te connectes toutes les ${every} min, jour et nuit. Ton énergie ne remonte que d’environ ${fmtInt(perHour ?? 60)} par heure : sans boissons, c’est elle qui fixe la durée. Les boissons remplissent la barre à chaque connexion : beaucoup plus rapide, mais plus cher.`,
            `An attack lasts ${span} at most: the quote has to fit in that time. Duration = the minimum time to reach the goal if you log in every ${every} min, day and night. Your energy only refills by about ${fmtInt(perHour ?? 60)} per hour: without drinks, that sets the duration. Drinks refill the bar at each login: much faster, but more expensive.`,
          )}
        </p>
      )}
      <ul className="mt-2 mb-0 pl-5">
        {line(wet, fixedDuration ? 'Avec boissons' : 'Délai le plus rapide (avec boissons)', fixedDuration ? 'With drinks' : 'Fastest time (with drinks)')}
        {line(lean, 'Avec juste assez de boissons', 'With just enough drinks')}
        {line(dry, 'Sans boissons', 'Without drinks')}
      </ul>
      {r.switched ? <p className="mt-2 mb-0">{pick('Sans boissons, tu ne peux pas finir à temps : le devis prend donc la façon la moins chère qui y arrive. Pour finir plus tôt, coche « Délai le plus rapide ».', 'Without drinks you cannot finish in time, so the quote uses the cheapest way that does. To finish sooner, tick “Fastest time”.')}</p> : null}
    </div>
  );
}

function SimpleResults({ r, i }: { r: R; i: MercUi }) {
  const s = r.main;
  if (!s) return <Notice tone="info">{i.makeWeapons && i.primary.startsWith('w') ? tr('Saisis le prix du fer brut pour voir le coût et le prix à demander.') : tr('Saisis le prix de ton équipement pour voir le coût et le prix à demander.')}</Notice>;
  const ev = r.offerEval ?? r.advisedEval;
  const isOffer = r.offerEval !== null;
  const quote = clientQuote(r, i);
  const used = (Object.entries(s.munitions) as [MunKey, NonNullable<Strategy['munitions'][MunKey]>][]).filter(([, u]) => u.units > 0).map(([k, u]) => `${fmtInt(u.units)} × ${tr(munLabel(k))}`);
  const drinks = s.drinks.own + s.drinks.bought;
  if (drinks) used.push(pick(`${fmtInt(drinks)} boissons`, `${fmtInt(drinks)} drinks`));
  return (
    <>
      {!r.feasible && r.deficit !== null ? (
        <Notice tone="warning">{pick(`Objectif impossible en ${durLabel(r.windowHours)} : il manque ${fmtInt(r.deficit)} dégâts, même avec des boissons à chaque connexion. Choisis un équipement plus fort ou partage l’objectif entre plusieurs joueurs.`, `Goal out of reach in ${durLabel(r.windowHours)}: ${fmtInt(r.deficit)} damage short, even with drinks at every login. Pick stronger equipment or split the goal between several players.`)}</Notice>
      ) : null}
      <MetricGrid cols={3}>
        <div className="col-span-2 sm:col-span-3">
          {isOffer ? (
            <ResultMetric size="primary" tone={ev?.status === 'loss' ? 'warning' : ev?.status === 'profit' ? 'positive' : 'neutral'} label="Bénéfice de l’offre" value={ev ? fmtNum(ev.profit, 2) : null} unit="gold" testId="merc-headline"
              sub={ev ? `${{ loss: tr('Déficitaire'), breakeven: tr('À l’équilibre'), profit: tr('Rentable') }[ev.status]} · ${pick(`${fmtInt(s.damage)} dégâts en ${durLabel(s.minutes / 60)}`, `${fmtInt(s.damage)} damage in ${durLabel(s.minutes / 60)}`)}` : undefined} />
          ) : (
            <ResultMetric size="primary" tone="accent" label="Prix à demander" value={r.feasible && r.advised !== null ? fmtNum(r.advised, 2) : null} unit="gold" testId="merc-headline"
              sub={pick(`pour ${fmtInt(s.damage)} dégâts en ${durLabel(s.minutes / 60)}, marge ${fmtNum(i.margin, 1)} %`, `for ${fmtInt(s.damage)} damage in ${durLabel(s.minutes / 60)}, ${fmtNum(i.margin, 1)}% margin`)} />
          )}
        </div>
        <ResultMetric label="Ce que ça te coûte" value={fmtNum(s.costs.full, 2)} unit="gold" testId="merc-breakeven" sub={tr('prix minimum pour ne pas perdre d’argent')} />
        <ResultMetric label={isOffer ? 'Statut de l’offre' : 'Ton bénéfice'} value={isOffer ? (ev ? { loss: tr('Déficitaire'), breakeven: tr('À l’équilibre'), profit: tr('Rentable') }[ev.status] : null) : ev ? fmtNum(ev.profit, 2) : null} unit={isOffer ? undefined : 'gold'} testId="merc-status"
          tone={ev?.status === 'loss' ? 'warning' : ev?.status === 'profit' ? 'positive' : 'neutral'} sub={ev?.realMargin == null ? undefined : pick(`marge réelle ${fmtPct(ev.realMargin)}`, `real margin ${fmtPct(ev.realMargin)}`)} />
        <ResultMetric label="Prix / million de dégâts" value={r.perMillion === null ? null : fmtNum(r.perMillion, 2)} unit="gold" />
      </MetricGrid>
      <p className="m-0 text-[14.5px] leading-6" data-testid="merc-simple-used">
        {pick(`Tu consommes ${used.join(' et ')}, en ${fmtInt(s.strikes)} frappe(s).`, `You use ${used.join(' and ')}, in ${fmtInt(s.strikes)} strike(s).`)}
      </p>
      <CraftSummary r={r} />
      <DurationExplainer r={r} i={i} />
      {quote ? <CopyBlock title={tr('Devis à envoyer au client')} text={quote} testId="merc-quote" /> : null}
      <p className="meta m-0">{tr('Besoin de tenir compte de ton stock, de ce que fournit le client, de la nourriture ou des frais ? Active le mode avancé.')}</p>
    </>
  );
}

function Results({ r: calc, input: i }: { r: { result: R }; input: MercUi }) {
  const r = calc.result;
  if (!i.advanced) return <SimpleResults r={r} i={i} />;
  const s = r.main;
  if (!s) return <Notice tone="info">{tr('Aucune munition utilisable : saisis un prix (achat autorisé), un stock ou une fourniture du client pour l’équipement choisi.')}</Notice>;
  const c = s.costs;
  const ev = r.offerEval ?? r.advisedEval;
  const isOffer = r.offerEval !== null;
  const status = ev ? { loss: tr('Déficitaire'), breakeven: tr('À l’équilibre'), profit: tr('Rentable') }[ev.status] : null;
  const priceLabel = isOffer ? tr('Offre du client') : i.pricing === 'margin' ? pick(`Prix conseillé (marge ${fmtNum(i.margin, 1)} %)`, `Suggested price (${fmtNum(i.margin, 1)}% margin)`) : pick(`Prix conseillé (majoration ${fmtNum(i.margin, 1)} %)`, `Suggested price (${fmtNum(i.margin, 1)}% markup)`);
  const quote = clientQuote(r, i);
  const internal = internalSummary(r);
  const rows: [string, string][] = [
    [tr('Durée'), durLabel(s.minutes / 60)],
    [tr('Dégâts totaux'), fmtInt(s.damage)],
    [tr('Dégâts moyens / heure'), r.perHour === null ? '—' : fmtInt(r.perHour)],
    [tr('Coût direct (valeur consommée)'), `${fmtNum(c.directEcon, 2)} G`],
    [tr('Décaissement (argent à dépenser)'), `${fmtNum(c.cash, 2)} G`],
    [tr('Coût d’opportunité'), i.opportunity ? `${fmtNum(c.opportunity, 2)} G` : tr('non compté')],
    [tr('Seuil de rentabilité complet'), r.breakeven === null ? '—' : `${fmtNum(r.breakeven, 2)} G`],
    [priceLabel, r.quoted === null ? '—' : `${fmtNum(r.quoted, 2)} G`],
    [isOffer ? tr('Bénéfice') : tr('Bénéfice estimé'), ev ? `${fmtNum(ev.profit, 2)} G` : '—'],
    [tr('Marge réelle'), ev?.realMargin == null ? '—' : fmtPct(ev.realMargin)],
    [tr('Prix / million de dégâts'), r.perMillion === null ? '—' : `${fmtNum(r.perMillion, 2)} G`],
    [tr('Prix / 100 000 dégâts'), r.per100k === null ? '—' : `${fmtNum(r.per100k, 2)} G`],
    [tr('Prix / heure'), r.perHourPrice === null ? '—' : `${fmtNum(r.perHourPrice, 2)} G`],
  ];
  const breakdown = [
    { label: 'Équipement', value: c.munitionsEcon },
    { label: 'Nourriture', value: c.foodEcon },
    { label: 'Boissons (énergie)', value: c.drinksEcon },
    { label: 'Déplacement', value: c.travel },
    { label: 'Autres dépenses', value: c.other },
    { label: 'Opportunité', value: c.opportunity },
  ].filter((x) => x.value > 0);
  const strategies = [...r.strategies].sort((a, b) => Number(b.feasible) - Number(a.feasible) || a.costs.full - b.costs.full).slice(0, 12);
  const headline =
    r.mode === 'offer'
      ? { label: 'Bénéfice de l’offre', value: ev ? fmtNum(ev.profit, 2) : null, unit: 'gold', tone: ev?.status === 'loss' ? 'warning' : ev?.status === 'profit' ? 'positive' : 'neutral' }
      : r.mode === 'quote' || (r.mode === 'optimize' && (i.goal === 'minCost' || i.goal === 'maxProfit'))
        ? { label: r.feasible ? 'Prix conseillé' : 'Objectif irréalisable', value: r.feasible && r.advised !== null ? fmtNum(r.advised, 2) : null, unit: 'gold', tone: r.feasible ? 'accent' : 'warning' }
        : { label: pick(`Dégâts sur ${durLabel(s.minutes / 60)}`, `Damage over ${durLabel(s.minutes / 60)}`), value: fmtInt(s.damage), unit: 'dégâts', tone: 'accent' };
  return (
    <>
      {!r.feasible && r.deficit !== null ? (
        <Notice tone="warning">
          {pick(`Objectif irréalisable : il manque ${fmtInt(r.deficit)} dégâts au bout de ${durLabel(s.minutes / 60)}. Contrainte : `, `Goal out of reach: ${fmtInt(r.deficit)} damage short after ${durLabel(s.minutes / 60)}. Limit: `)}
          {r.limits.map((l) => ({ time: tr('le temps (énergie disponible)'), munitions: tr('les munitions'), budget: tr('le budget') })[l]).join(', ')}.
        </Notice>
      ) : null}
      <MetricGrid cols={3}>
        <div className="col-span-2 sm:col-span-3">
          <ResultMetric size="primary" tone={headline.tone as 'accent'} label={headline.label} value={headline.value} unit={headline.unit} testId="merc-headline"
            sub={pick(`${fmtInt(s.damage)} dégâts en ${durLabel(s.minutes / 60)} · ${strategyLabel(s)}`, `${fmtInt(s.damage)} damage in ${durLabel(s.minutes / 60)} · ${strategyLabel(s)}`)} />
        </div>
        <ResultMetric label="Seuil de rentabilité complet" value={r.breakeven === null ? null : fmtNum(r.breakeven, 2)} unit="gold" testId="merc-breakeven"
          sub={pick(`décaissement ${fmtNum(c.cash, 2)} gold`, `cash out ${fmtNum(c.cash, 2)} gold`)} />
        <ResultMetric label={isOffer ? 'Statut de l’offre' : 'Bénéfice au prix conseillé'} value={isOffer ? status : ev ? fmtNum(ev.profit, 2) : null} unit={isOffer ? undefined : 'gold'} testId="merc-status"
          sub={ev?.realMargin == null ? undefined : pick(`marge réelle ${fmtPct(ev.realMargin)}`, `real margin ${fmtPct(ev.realMargin)}`)} tone={ev?.status === 'loss' ? 'warning' : ev?.status === 'profit' ? 'positive' : 'neutral'} />
        <ResultMetric label="Prix / million de dégâts" value={r.perMillion === null ? null : fmtNum(r.perMillion, 2)} unit="gold"
          sub={r.perHourPrice === null ? undefined : pick(`${fmtNum(r.perHourPrice, 2)} gold / heure`, `${fmtNum(r.perHourPrice, 2)} gold / hour`)} />
      </MetricGrid>

      <div className="scroll-x rounded-xl border border-line">
        <table className="tbl" data-testid="merc-key">
          <caption className="sr-only">{tr('Indicateurs du contrat')}</caption>
          <tbody>{rows.map(([k, val]) => <tr key={k}><th scope="row">{k}</th><td className="n">{val}</td></tr>)}</tbody>
        </table>
      </div>

      {r.parts ? (
        <ChartPanel title={tr('D’où viennent les dégâts')} unit="dégâts" table={<p className="meta m-0">{tr('Voir le tableau des indicateurs.')}</p>}>
          <BarList bars={[
            { label: tr('Énergie au départ'), value: r.parts.initial, display: fmtInt(r.parts.initial) },
            { label: tr('Régénération naturelle'), value: r.parts.regen, display: fmtInt(r.parts.regen) },
            { label: tr('Consommables'), value: r.parts.consumables, display: fmtInt(r.parts.consumables) },
          ]} />
          {r.sustainablePerHour !== null ? (
            <p className="meta mt-2 mb-0">{pick(`Cadence soutenable sans réserve au départ (24 h, mêmes consommables) : ${fmtInt(r.sustainablePerHour)} dégâts / heure. La moyenne sur une courte durée avec une barre pleine n’est pas reproductible indéfiniment.`, `Sustainable rate without a starting reserve (24 h, same consumables): ${fmtInt(r.sustainablePerHour)} damage / hour. A short average with a full bar cannot be repeated indefinitely.`)}</p>
          ) : null}
        </ChartPanel>
      ) : null}

      {breakdown.length ? (
        <ChartPanel title={tr('Ventilation des coûts')} unit="gold" table={<p className="meta m-0">{tr('Voir le tableau des indicateurs.')}</p>}>
          <BarList bars={breakdown.map((x) => ({ label: tr(x.label), value: x.value, display: fmtNum(x.value, 2) }))} />
        </ChartPanel>
      ) : null}

      <div className="rounded-xl border border-line px-4 py-3 text-[14px] leading-6" data-testid="merc-consumption">
        <div className="label text-muted">{tr('Consommation')}</div>
        <ul className="m-0 mt-1 pl-5">
          {(Object.entries(s.munitions) as [MunKey, NonNullable<Strategy['munitions'][MunKey]>][]).filter(([, u]) => u.units > 0).map(([k, u]) => (
            <li key={k}>{`${fmtInt(u.units)} × ${tr(munLabel(k))}`}<span className="meta">{pick(` — client ${fmtInt(u.client)}, stock ${fmtInt(u.own)}, ${r.craft && k === `w${r.craft.tier}` ? 'à fabriquer' : 'à acheter'} ${fmtInt(u.bought)}`, ` — client ${fmtInt(u.client)}, stock ${fmtInt(u.own)}, ${r.craft && k === `w${r.craft.tier}` ? 'to make' : 'to buy'} ${fmtInt(u.bought)}`)}</span></li>
          ))}
          {s.food.client + s.food.own + s.food.bought > 0 ? <li>{`${fmtInt(s.food.client + s.food.own + s.food.bought)} × ${tr(munLabel(`f${i.foodTier}`))}`}<span className="meta">{pick(` — client ${fmtInt(s.food.client)}, stock ${fmtInt(s.food.own)}, à acheter ${fmtInt(s.food.bought)}`, ` — client ${fmtInt(s.food.client)}, stock ${fmtInt(s.food.own)}, to buy ${fmtInt(s.food.bought)}`)}</span></li> : null}
          {s.drinks.own + s.drinks.bought > 0 ? <li>{pick(`${fmtInt(s.drinks.own + s.drinks.bought)} boissons`, `${fmtInt(s.drinks.own + s.drinks.bought)} drinks`)}<span className="meta">{pick(` — stock ${fmtInt(s.drinks.own)}, à acheter ${fmtInt(s.drinks.bought)}`, ` — stock ${fmtInt(s.drinks.own)}, to buy ${fmtInt(s.drinks.bought)}`)}</span></li> : null}
          <li>{pick(`Énergie : ${fmtInt(s.startEnergy)} au départ + ${fmtInt(s.regenGained)} régénérées${s.regenLost >= 1 ? ` (${fmtInt(s.regenLost)} perdues au plafond)` : ''}, ${fmtInt(s.energySpent)} dépensées en ${fmtInt(s.strikes)} frappe(s), ${fmtInt(s.xp)} XP`, `Energy: ${fmtInt(s.startEnergy)} at start + ${fmtInt(s.regenGained)} regenerated${s.regenLost >= 1 ? ` (${fmtInt(s.regenLost)} lost at the cap)` : ''}, ${fmtInt(s.energySpent)} spent in ${fmtInt(s.strikes)} strike(s), ${fmtInt(s.xp)} XP`)}</li>
        </ul>
      </div>

      <CraftSummary r={r} />

      <h3 className="h3 m-0">{tr('Comparaison des stratégies')}</h3>
      <div className="scroll-x rounded-xl border border-line">
        <table className="tbl" data-testid="merc-strategies">
          <thead><tr>
            <th>{tr('Stratégie')}</th><th>{tr('Réalisable')}</th><th className="n">{tr('Durée')}</th><th className="n">{tr('Dégâts')}</th>
            <th className="n">{tr('Coût complet')}</th><th className="n">{tr('Décaissement')}</th>{isOffer || i.goal === 'maxProfit' ? <th className="n">{tr('Bénéfice')}</th> : null}
          </tr></thead>
          <tbody>
            {strategies.map((x) => (
              <tr key={x.id} data-strategy={x.id} style={{ fontWeight: x.id === s.id ? 700 : undefined }}>
                <td>{strategyLabel(x)}{x.id === s.id ? ' ✓' : ''}</td>
                <td>{x.feasible ? tr('oui') : tr('non')}</td>
                <td className="n">{durLabel(x.minutes / 60)}</td>
                <td className="n">{fmtInt(x.damage)}</td>
                <td className="n">{fmtNum(x.costs.full, 2)}</td>
                <td className="n">{fmtNum(x.costs.cash, 2)}</td>
                {isOffer || i.goal === 'maxProfit' ? <td className="n">{x.eval ? fmtNum(x.eval.profit, 2) : '—'}</td> : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {quote ? <CopyBlock title={tr('Devis client (sans prix de revient ni marge)')} text={quote} testId="merc-quote" /> : <Notice tone="info">{tr('Pas de devis client : le scénario n’est pas réalisable.')}</Notice>}
      {internal ? <CopyBlock title={tr('Résumé interne')} text={internal} testId="merc-internal" /> : null}
    </>
  );
}

/* ---------- Définition ---------- */

export const mercenaryDef: ToolDef<MercUi, R> = {
  transfers: [
    {
      to: 'armes',
      label: 'Comparer armes et drones avec ces prix',
      hint: 'Envoie niveau, Force, énergie, bonus, prix et stocks vers le comparateur armes et drones.',
      build: (r, i) => ({ level: i.level, strength: i.strength, energy: i.energy, militaryIndex: i.militaryIndex, electricity: i.electricity, crown: i.crown, nationalism: i.nationalism, forwardCommandLevel: i.forwardCommandLevel, capitalLost: i.capitalLost, prices: i.weaponPrices.map((p, k) => (r.craft && k === r.craft.tier - 1 ? r.craft.unitCost : p)), dronePrices: i.dronePrices, weaponStock: i.weaponStock, droneStock: i.droneStock, mode: 'energy', budget: null, targetDamage: null, countDrinks: false }),
    },
  ],
  meta: getTool('mercenaire')!,
  schema,
  defaults: MERC_DEFAULTS,
  exampleNote: 'Exemple : niveau 30, Force 100, barre pleine (245 énergie), 1 h ; prix à saisir.',
  compute: (rules, i) => mercenary(rules, i.advanced ? i : simplify(i)),
  Inputs,
  Results,
  formula: [
    'dégâts = frappes du calculateur de dégâts (armes : blocs de 10 arrondis ; drones : blocs de 40 entiers)',
    'énergie = départ + régénération (plafonnée entre deux connexions) + nourriture + boissons',
    'C = équipement + nourriture + boissons + déplacement + autres (+ opportunité)',
    'équilibre = (C + F) / (1 − f) ; prix conseillé = (C + F) / (1 − f − marge)',
    'bénéfice = prix × (1 − f) − F − C ; marge réelle = bénéfice / prix',
    'prix / million = prix / dégâts × 1 000 000 ; prix / heure = prix / durée',
  ].join('\n'),
  profile: (p, i) => applyFields(i, [['level', 'niveau', p.level], ['strength', 'Force', p.strength], ['premium', 'Premium', p.premium]]),
  compare: (r) => [
    { id: 'damage', label: 'Dégâts', value: r.main?.damage ?? null, format: fmtInt, kind: 'gain' },
    { id: 'hours', label: 'Durée (h)', value: r.main ? r.main.minutes / 60 : null, format: (n) => fmtNum(n, 2), kind: 'cost' },
    { id: 'cost', label: 'Coût complet', value: r.main?.costs.full ?? null, format: (n) => fmtNum(n, 2), unit: 'gold', kind: 'cost' },
    { id: 'price', label: 'Prix demandé', value: r.quoted, format: (n) => fmtNum(n, 2), unit: 'gold', kind: 'neutral' },
    { id: 'profit', label: 'Bénéfice', value: (r.offerEval ?? r.advisedEval)?.profit ?? null, format: (n) => fmtNum(n, 2), unit: 'gold', kind: 'gain' },
    { id: 'perMillion', label: 'Prix / million', value: r.perMillion, format: (n) => fmtNum(n, 2), kind: 'neutral' },
  ],
  copy: (r, i) => ({
    inputs: pick(`niveau ${i.level}, Force ${i.strength}, énergie au départ ${i.energy}`, `level ${i.level}, Strength ${i.strength}, starting energy ${i.energy}`),
    outputs: clientQuote(r, i) ?? pick('aucun devis réalisable', 'no feasible quote'),
  }),
  summary: (r) => (r.main ? pick(`${fmtInt(r.main.damage)} dégâts en ${durLabel(r.main.minutes / 60)} ; prix ${r.quoted === null ? '—' : fmtNum(r.quoted, 2)} gold.`, `${fmtInt(r.main.damage)} damage in ${durLabel(r.main.minutes / 60)}; price ${r.quoted === null ? '—' : fmtNum(r.quoted, 2)} gold.`) : 'Prix ou stocks à saisir.'),
  labels: {
    ...strikeLabels, mode: 'mode', goal: 'objectif', durationHours: 'durée', targetDamage: 'objectif de dégâts', maxDelayHours: 'délai', offerGold: 'offre', budget: 'budget',
    primary: 'équipement', filler: 'armes de complément', weaponPrices: 'prix des armes', dronePrices: 'prix des drones', weaponStock: 'stock d’armes', droneStock: 'stock de drones',
    advanced: 'mode avancé', makeWeapons: 'armes fabriquées', craftTier: 'tier de l’usine', ironPrice: 'prix du fer', craftExtra: 'autres coûts par arme', weaponClient: 'armes du client', droneClient: 'drones du client', consumables: 'consommables', margin: 'marge', feeRate: 'frais', fixedFee: 'frais fixes',
  },
};

export default function MercenaryTool(props: { context: 'sheet' | 'standalone'; syncUrl: boolean }) {
  return <CalculatorShell def={mercenaryDef} {...props} />;
}
