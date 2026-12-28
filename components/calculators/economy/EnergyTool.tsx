'use client';

import { tr } from '@/lib/tr';
import { z } from 'zod';
import { fmtDuration, fmtGold, fmtInt, fmtNum } from '@/lib/formatting';
import { energyPlan, type EnergyInput, type EnergyResult } from '@/lib/formulas/economy-u29';
import { activeRuleset as rs } from '@/lib/rules/registry';
import { getTool } from '@/lib/tools/registry';
import { CalculatorShell } from '../shared/CalculatorShell';
import { AdvancedOptions, InputSection, NumericField, SelectField, ToggleField } from '../shared/fields';
import { MetricGrid, ResultBreakdown, ResultMetric } from '../shared/results';
import { applyFields, type ToolDef } from '../shared/types';
import { PRODUCTION_DEFAULTS } from '../shared-defaults';

const schema: z.ZodType<EnergyInput> = z.object({
  level: z.number(), current: z.number(), regenBonus: z.number(), conservatism: z.boolean(), hospitalLevel: z.number(), startUtcHour: z.number().nullable(),
  premium: z.boolean(), foodTier: z.number(), foodUsedToday: z.number(), drinkStock: z.number().nullable(), horizonHours: z.number(),
});
const DEFAULTS: EnergyInput = { level: 25, current: 40, regenBonus: 0, conservatism: false, hospitalLevel: 0, startUtcHour: null, premium: false, foodTier: 1, foodUsedToday: 0, drinkStock: null, horizonHours: 2 };

function Inputs({ value: v, onChange }: { value: EnergyInput; onChange: (n: EnergyInput) => void }) {
  const set = (p: Partial<EnergyInput>) => onChange({ ...v, ...p });
  const regenCount = (v.regenBonus > 0 ? 1 : 0) + (v.conservatism ? 1 : 0) + (v.hospitalLevel > 0 ? 1 : 0) + (v.startUtcHour !== null ? 1 : 0);
  return (
    <>
      <InputSection title={tr("Barre d’énergie")} cols={3}>
        <NumericField name="level" label={tr("Niveau")} integer value={v.level} onChange={(x) => set({ level: x ?? 1 })} />
        <NumericField name="current" label={tr("Énergie actuelle")} integer value={v.current} onChange={(x) => set({ current: x ?? 0 })} />
        <NumericField name="horizonHours" label={tr("Dans combien de temps ?")} unit="h" value={v.horizonHours} onChange={(x) => set({ horizonHours: x ?? 1 })} />
      </InputSection>
      <AdvancedOptions title={tr("Vitesse de régénération")} active={regenCount}>
        <NumericField name="regenBonus" label={tr("Part régionale (indice de santé)")} unit="%" value={v.regenBonus} onChange={(x) => set({ regenBonus: x ?? 0 })} help="Bonus affiché en jeu pour la région où tu te trouves." />
        <NumericField name="hospitalLevel" label={tr("Hôpital de campagne (convoi)")} unit="niveau" integer value={v.hospitalLevel} onChange={(x) => set({ hospitalLevel: x ?? 0 })} />
        <ToggleField name="conservatism" label={tr("État conservateur (+25 %)")} checked={v.conservatism} onChange={(conservatism) => set({ conservatism })} />
        <NumericField name="startUtcHour" label={tr("Heure UTC actuelle")} unit="h" optional value={v.startUtcHour} onChange={(startUtcHour) => set({ startUtcHour })} help="Pour compter l’Heure dorée (17–18 h UTC, régénération ×2)." />
      </AdvancedOptions>
      <InputSection title={tr("Remplir plus vite")}>
        <SelectField name="foodTier" label={tr("Nourriture")} value={String(v.foodTier)} options={rs.energy.foodEnergy.value.map((e, k) => ({ value: String(k + 1), label: `T${k + 1} · ${e} énergie` }))} onChange={(t) => set({ foodTier: Number(t) })} />
        <NumericField name="foodUsedToday" label={tr("Unités déjà mangées aujourd’hui")} integer value={v.foodUsedToday} onChange={(x) => set({ foodUsedToday: x ?? 0 })} />
        <NumericField name="drinkStock" label={tr("Boissons en stock")} integer optional value={v.drinkStock} onChange={(drinkStock) => set({ drinkStock })} />
        <ToggleField name="premium" label={tr("Premium (20 rations / jour)")} checked={v.premium} onChange={(premium) => set({ premium })} className="self-end" />
      </InputSection>
    </>
  );
}

function Results({ r: calc, input: i }: { r: { result: EnergyResult }; input: EnergyInput }) {
  const r = calc.result;
  return (
    <>
      <MetricGrid cols={3}>
        <div className="col-span-2 sm:col-span-3">
          <ResultMetric size="primary" tone="accent" label={tr("Barre pleine dans")} value={r.minutesToFull === null ? null : r.minutesToFull === 0 ? 'déjà pleine' : fmtDuration(r.minutesToFull * 60)} testId="energy-full"
            sub={`${fmtInt(i.current)} / ${fmtInt(r.max)} · ${fmtNum(r.regenPerMinute, 2)} énergie par minute`} />
        </div>
        <ResultMetric label={`Énergie dans ${fmtNum(i.horizonHours, 2)} h`} value={fmtInt(Math.floor(r.energyAtHorizon))} sub={r.lostAtCap > 0 ? `${fmtInt(r.lostAtCap)} perdue(s) au plafond` : 'rien de perdu'} tone={r.lostAtCap > 0 ? 'warning' : 'neutral'} />
        <ResultMetric label={tr("Remplir aux boissons")} value={fmtGold(r.drinksCost)} unit="gold" sub={`${fmtInt(r.drinksToFull)} boissons${i.drinkStock !== null && r.drinksToFull < r.deficit ? tr(' (stock insuffisant)') : ''}`} />
        <ResultMetric label={tr("Nourriture possible aujourd’hui")} value={fmtInt(r.foodEnergyAllowed)} unit="énergie" sub={`${fmtInt(r.foodUnitsAllowed)} rations restantes ; ${fmtInt(r.foodUnitsToFull)} pour remplir`} />
      </MetricGrid>
      <ResultBreakdown
        rows={[
          { label: 'Déficit actuel', value: fmtInt(r.deficit), unit: 'énergie' },
          { label: 'XP d’une barre pleine au travail', value: fmtInt(r.xpIfWork), unit: 'XP' },
          { label: 'XP d’une barre pleine en combat (armes T1)', value: fmtInt(r.xpIfFight), unit: 'XP' },
        ]}
      />
    </>
  );
}

export const energyDef: ToolDef<EnergyInput, EnergyResult> = {
  meta: getTool('energie')!,
  schema,
  defaults: DEFAULTS,
  exampleNote: 'Exemple : niveau 25 avec 40 énergie, sans bonus.',
  compute: (rules, i) => energyPlan(rules, i),
  Inputs,
  Results,
  formula: ['max = min(300 ; 100 + 5 × (niveau − 1))', 'régénération = 1/min × (1 + santé + conservatisme + hôpital), ×2 en Heure dorée', 'boissons : 0,10 gold par point ; nourriture : 10 à 50 par ration, 10 rations/jour (20 Premium)'].join('\n'),
  profile: (p, i) => applyFields(i, [['level', 'niveau', p.level], ['premium', 'Premium', p.premium]]),
  transfers: [
    {
      to: 'production',
      label: 'Produire avec cette énergie',
      hint: 'Envoie l’énergie disponible à l’horizon comme énergie du poste.',
      build: (r, i) => (r.energyAtHorizon < 10 ? null : { ...PRODUCTION_DEFAULTS, level: i.level, premium: i.premium, shiftEnergy: Math.floor(r.energyAtHorizon) }),
    },
  ],
  compare: (r) => [
    { id: 'full', label: 'Temps avant barre pleine', value: r.minutesToFull === null ? null : r.minutesToFull * 60, format: fmtDuration, kind: 'time' },
    { id: 'horizon', label: 'Énergie à l’horizon', value: Math.floor(r.energyAtHorizon), format: fmtInt, kind: 'gain' },
    { id: 'drinks', label: 'Coût en boissons', value: r.drinksCost, format: fmtGold, unit: 'gold', kind: 'cost' },
  ],
  copy: (r, i) => ({
    inputs: `niveau ${i.level}, ${i.current} énergie, bonus régional ${i.regenBonus} %`,
    outputs: `pleine dans ${r.minutesToFull === null ? '?' : fmtDuration(r.minutesToFull * 60)} ; remplir aux boissons ${fmtGold(r.drinksCost)} gold`,
  }),
  summary: (r) => `Barre pleine dans ${r.minutesToFull === null ? 'plus de 48 h' : fmtDuration(r.minutesToFull * 60)}.`,
  labels: { level: 'niveau', current: 'énergie actuelle', regenBonus: 'bonus régional', conservatism: 'conservatisme', hospitalLevel: 'hôpital', startUtcHour: 'heure UTC', premium: 'Premium', foodTier: 'nourriture', foodUsedToday: 'rations mangées', drinkStock: 'boissons', horizonHours: 'horizon' },
};

export default function EnergyTool(props: { context: 'sheet' | 'standalone'; syncUrl: boolean }) {
  return <CalculatorShell def={energyDef} {...props} />;
}
