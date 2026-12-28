'use client';

import { tr } from '@/lib/tr';
import { z } from 'zod';
import { fmtGold, fmtInt, fmtNum } from '@/lib/formatting';
import { goldRush, type GoldRushInput, type GoldRushResult } from '@/lib/formulas/gold';
import { weaponsPer10 } from '@/lib/formulas/combat';
import { activeRuleset as rs } from '@/lib/rules/registry';
import { getTool } from '@/lib/tools/registry';
import { UtcRange } from '@/components/content/UtcRange';
import { CalculatorShell } from '../shared/CalculatorShell';
import { InputSection, NumericField, Segmented, SelectField } from '../shared/fields';
import { MetricGrid, Notice, ResultBreakdown, ResultMetric } from '../shared/results';
import type { ToolDef } from '../shared/types';
import { applyFields } from '../shared/types';
import { BUDGET_DEFAULTS } from '../shared-defaults';

const schema: z.ZodType<GoldRushInput> = z.object({
  spent: z.number(),
  remaining: z.number(),
  source: z.enum(['free', 'drinks', 'food']),
  foodTier: z.number(),
  foodPrice: z.number().nullable(),
  playerLevel: z.number(),
  weaponPrice: z.number().nullable(),
});

const DEFAULTS: GoldRushInput = { spent: 0, remaining: 300, source: 'free', foodTier: 1, foodPrice: null, playerLevel: 30, weaponPrice: null };

function Inputs({ value: v, onChange }: { value: GoldRushInput; onChange: (n: GoldRushInput) => void }) {
  const set = (p: Partial<GoldRushInput>) => onChange({ ...v, ...p });
  const g = rs.goldRush;
  return (
    <>
      <p className="meta m-0">
        Gold Rush : <UtcRange startHour={g.hoursUtc.value.startHour} endHour={g.hoursUtc.value.endHour} days={[...g.weekdaysUtc.value]} />. {tr('Frappes uniquement.')}
      </p>
      <InputSection title={tr("Énergie éligible aujourd’hui")}>
        <NumericField name="spent" label={tr("Déjà dépensée en frappes")} unit="énergie" integer value={v.spent} onChange={(x) => set({ spent: x ?? 0 })} help="Les tranches de 10 se cumulent sur la journée." />
        <NumericField name="remaining" label={tr("Encore à dépenser")} unit="énergie" integer value={v.remaining} onChange={(x) => set({ remaining: x ?? 0 })} slider={{ min: 0, max: 1200, step: 10 }} />
      </InputSection>
      <InputSection title={tr("Coûts")}>
        <Segmented
          name="source"
          label={tr("Source de l’énergie")}
          className="sm:col-span-2"
          value={v.source}
          options={[{ value: 'free', label: 'Régénération' }, { value: 'drinks', label: 'Boissons achetées' }, { value: 'food', label: 'Nourriture' }]}
          onChange={(source) => set({ source })}
        />
        {v.source === 'food' ? (
          <>
            <SelectField name="foodTier" label={tr("Tier de nourriture")} value={String(v.foodTier)} options={rs.energy.foodEnergy.value.map((e, k) => ({ value: String(k + 1), label: `T${k + 1} · ${e} énergie` }))} onChange={(t) => set({ foodTier: Number(t) })} />
            <NumericField name="foodPrice" label={tr("Prix d’une unité")} unit="gold" optional value={v.foodPrice} onChange={(foodPrice) => set({ foodPrice })} />
          </>
        ) : null}
        <NumericField name="playerLevel" label={tr("Niveau joueur")} integer value={v.playerLevel} onChange={(x) => set({ playerLevel: x ?? 1 })} help={`${weaponsPer10(rs, v.playerLevel >= 1 ? v.playerLevel : 1)} arme(s) par tranche de 10 énergie à ce niveau.`} />
        <NumericField name="weaponPrice" label={tr("Prix d’une arme utilisée")} unit="gold" optional value={v.weaponPrice} onChange={(weaponPrice) => set({ weaponPrice })} help="Cours que tu paies ou valeur de revente." />
      </InputSection>
    </>
  );
}

function Results({ r: calc, input: i }: { r: { result: GoldRushResult }; input: GoldRushInput }) {
  const r = calc.result;
  return (
    <>
      <MetricGrid cols={3}>
        <div className="col-span-2 sm:col-span-3">
          <ResultMetric size="primary" tone={r.margin === null ? 'neutral' : r.margin >= 0 ? 'accent' : 'danger'} label={tr("Marge")}
            value={r.margin === null ? null : (r.margin < 0 ? '−' : '') + fmtGold(Math.abs(r.margin))} unit="gold"
            sub={r.margin === null ? tr('Renseigne le prix des armes (et de la nourriture) pour la marge') : tr('gain incrémental − coûts')} />
        </div>
        <ResultMetric label={tr("Gain Gold Rush incrémental")} value={fmtGold(r.incremental)} unit="gold" sub={`${r.before} → ${r.after} sur le plafond de ${rs.goldRush.dailyCap.value}`} />
        <ResultMetric label={tr("Coût total")} value={r.cost === null ? null : fmtGold(r.cost)} unit="gold" />
        <ResultMetric label={tr("XP de combat")} value={fmtInt(r.xp)} unit="XP" sub="armes T1, hors Heure dorée ; jusqu’à +50 % en T5" />
      </MetricGrid>
      <ResultBreakdown
        rows={[
          { label: 'Énergie utilisée (tranches entières)', value: fmtInt(r.energyUsed), unit: 'énergie', note: `${r.blocks} tranches de 10` },
          { label: 'Armes consommées', value: fmtInt(r.weapons), unit: 'armes', note: `${weaponsPer10(rs, i.playerLevel)} par tranche au niveau ${i.playerLevel}` },
          { label: 'Coût des armes', value: r.weaponCost === null ? null : fmtGold(r.weaponCost), unit: 'gold', note: r.weaponCost === null ? 'prix manquant' : undefined },
          { label: 'Coût de l’énergie', value: r.energyCost === null ? null : fmtNum(r.energyCost, 2), unit: 'gold', note: r.energyCostDetail },
          { label: 'Gain Gold Rush brut', value: fmtGold(r.incremental), unit: 'gold', tone: 'positive' },
          { label: 'Marge', value: r.margin === null ? null : fmtNum(r.margin, 2), unit: 'gold', strong: true },
        ]}
      />
      {i.source === 'drinks' ? (
        <Notice tone="info">
          Une boisson à {fmtNum(rs.energy.drinkPrice.value, 2)}{tr(" gold couvre ")}{rs.energy.drinkEnergy.value}{tr(" énergie : 10 énergie coûtent ")}{fmtNum(rs.energy.drinkPrice.value * 10, 2)}{tr(" gold et rapportent ")}{rs.goldRush.goldPer10Energy.value} gold. Le gain est compensé avant même le coût des armes.
        </Notice>
      ) : null}
    </>
  );
}

export const goldRushDef: ToolDef<GoldRushInput, GoldRushResult> = {
  meta: getTool('gold-rush')!,
  schema,
  defaults: DEFAULTS,
  exampleNote: '300 énergie de régénération au niveau 30 ; prix des armes à saisir.',
  compute: (rules, i) => goldRush(rules, i),
  Inputs,
  Results,
  formula: ['gain(jour) = min(100, floor(énergie cumulée en frappes / 10))   [gold]', 'incrément = gain(déjà + à dépenser) − gain(déjà)', 'armes = tranches × (1 + floor(15 × (niveau / 120)^0,9))'].join('\n'),
  profile: (p, i) => applyFields(i, [['playerLevel', 'niveau joueur', p.level]]),
  transfers: [
    {
      to: 'budget-or',
      label: 'Ajouter ce Gold Rush à mes revenus',
      hint: 'Envoie une journée de Gold Rush avec l’énergie totale du jour, et le coût des boissons si elles sont achetées.',
      build: (r, i) => ({
        ...BUDGET_DEFAULTS,
        goldRushDays: 1,
        goldRushEnergy: i.spent + r.energyUsed,
        drinksBought: i.source === 'drinks' ? r.energyUsed : 0,
        consumables: r.weaponCost ?? 0,
      }),
    },
  ],
  compare: (r) => [
    { id: 'gain', label: 'Gain incrémental', value: r.incremental, format: fmtGold, unit: 'gold', kind: 'gain' },
    { id: 'cost', label: 'Coût total', value: r.cost, format: (n) => fmtNum(n, 2), unit: 'gold', kind: 'cost' },
    { id: 'margin', label: 'Marge', value: r.margin, format: (n) => fmtNum(n, 2), unit: 'gold', kind: 'gain' },
    { id: 'weapons', label: 'Armes consommées', value: r.weapons, format: fmtInt, kind: 'cost' },
  ],
  copy: (r, i) => ({
    inputs: `${i.spent} énergie déjà dépensée, ${i.remaining} à dépenser, source ${i.source === 'free' ? 'régénération' : i.source === 'drinks' ? 'boissons' : 'nourriture'}, niveau ${i.playerLevel}`,
    outputs: `gain ${fmtGold(r.incremental)} gold, coût ${r.cost === null ? 'inconnu' : fmtNum(r.cost, 2) + ' gold'}, marge ${r.margin === null ? 'inconnue' : fmtNum(r.margin, 2) + ' gold'}`,
  }),
  summary: (r) => `Gain Gold Rush ${fmtGold(r.incremental)} gold, marge ${r.margin === null ? 'inconnue' : fmtNum(r.margin, 2) + ' gold'}.`,
  labels: { spent: 'énergie déjà dépensée', remaining: 'énergie à dépenser', source: 'source d’énergie', foodTier: 'tier de nourriture', foodPrice: 'prix nourriture', playerLevel: 'niveau joueur', weaponPrice: 'prix des armes' },
};

export default function GoldRushTool(props: { context: 'sheet' | 'standalone'; syncUrl: boolean }) {
  return <CalculatorShell def={goldRushDef} {...props} />;
}
