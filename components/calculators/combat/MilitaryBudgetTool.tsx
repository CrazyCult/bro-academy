'use client';

import { tr } from '@/lib/tr';
import { z } from 'zod';
import { fmtGold, fmtInt } from '@/lib/formatting';
import { militaryBudget, type BudgetMilInput, type BudgetMilResult } from '@/lib/formulas/military';
import { activeRuleset as rs } from '@/lib/rules/registry';
import { getTool } from '@/lib/tools/registry';
import { CalculatorShell } from '../shared/CalculatorShell';
import { AdvancedOptions, InputSection, NumericField, Segmented, SelectField } from '../shared/fields';
import { MetricGrid, ResultBreakdown, ResultMetric } from '../shared/results';
import { applyFields, type ToolDef } from '../shared/types';
import { NO_SIDE_BONUS, goalFrom } from '../shared-defaults';
import { BonusFields, bonusesShape } from './SideEditor';

const schema: z.ZodType<BudgetMilInput> = z.object({
  fighters: z.number(), level: z.number(), strength: z.number(), days: z.number(), regenEnergyPerDay: z.number(), foodTier: z.number(), foodUnitsPerDay: z.number(),
  drinkEnergyPerDay: z.number(), tier: z.number(), unit: z.enum(['weapons', 'drones', 'ships']), weaponPrice: z.number().nullable(), foodPrice: z.number().nullable(), stockWeapons: z.number(), bonuses: bonusesShape,
});
const DEFAULTS: BudgetMilInput = { fighters: 10, level: 30, strength: 100, days: 1, regenEnergyPerDay: 1440, foodTier: 1, foodUnitsPerDay: 10, drinkEnergyPerDay: 0, tier: 1, unit: 'weapons', weaponPrice: null, foodPrice: null, stockWeapons: 0, bonuses: { ...NO_SIDE_BONUS } };

function Inputs({ value: v, onChange }: { value: BudgetMilInput; onChange: (n: BudgetMilInput) => void }) {
  const set = (p: Partial<BudgetMilInput>) => onChange({ ...v, ...p });
  const bonusCount = (v.bonuses.militaryIndex > 0 ? 1 : 0) + (v.bonuses.nationalism ? 1 : 0) + (v.bonuses.capitalLost ? 1 : 0);
  return (
    <>
      <InputSection title={tr("Effectif")} cols={3}>
        <NumericField name="fighters" label={tr("Combattants")} integer value={v.fighters} onChange={(x) => set({ fighters: x ?? 1 })} />
        <NumericField name="level" label={tr("Niveau moyen")} integer value={v.level} onChange={(x) => set({ level: x ?? 1 })} />
        <NumericField name="strength" label={tr("Force moyenne")} integer value={v.strength} onChange={(x) => set({ strength: x ?? 0 })} />
        <NumericField name="days" label={tr("Jours de guerre")} integer value={v.days} onChange={(x) => set({ days: x ?? 1 })} help={tr('Une attaque dure 24 h : plus d’un jour = plusieurs combats, ou un débarquement puis un assaut.')} />
      </InputSection>
      <InputSection title={tr("Énergie par combattant et par jour")} cols={3}>
        <NumericField name="regenEnergyPerDay" label={tr("Régénération")} unit="énergie" value={v.regenEnergyPerDay} onChange={(x) => set({ regenEnergyPerDay: x ?? 0 })} help="1 440 sans bonus (1 par minute)." />
        <SelectField name="foodTier" label={tr("Nourriture")} value={String(v.foodTier)} options={rs.energy.foodEnergy.value.map((e, k) => ({ value: String(k + 1), label: `T${k + 1} · ${e}` }))} onChange={(t) => set({ foodTier: Number(t) })} />
        <NumericField name="foodUnitsPerDay" label={tr("Rations / jour")} integer value={v.foodUnitsPerDay} onChange={(x) => set({ foodUnitsPerDay: x ?? 0 })} help="10 max, 20 Premium." />
        <NumericField name="drinkEnergyPerDay" label={tr("Énergie en boissons")} value={v.drinkEnergyPerDay} onChange={(x) => set({ drinkEnergyPerDay: x ?? 0 })} />
      </InputSection>
      <InputSection title={tr("Équipement et prix")}>
        <Segmented name="unit" label={tr("Avec")} value={v.unit} options={[{ value: 'weapons', label: 'Armes' }, { value: 'drones', label: 'Drones' }, { value: 'ships', label: 'Navires' }]} onChange={(unit) => set({ unit })} className="sm:col-span-2" />
        <SelectField name="tier" label={tr("Tier")} value={String(v.tier)} options={[1, 2, 3, 4, 5].map((t) => ({ value: String(t), label: `T${t}` }))} onChange={(t) => set({ tier: Number(t) })} />
        <NumericField name="stockWeapons" label={tr("Stock commun existant")} integer value={v.stockWeapons} onChange={(x) => set({ stockWeapons: x ?? 0 })} />
        <NumericField name="weaponPrice" label={tr("Prix unitaire")} optional value={v.weaponPrice} onChange={(weaponPrice) => set({ weaponPrice })} />
        <NumericField name="foodPrice" label={tr("Prix d’une ration")} optional value={v.foodPrice} onChange={(foodPrice) => set({ foodPrice })} />
      </InputSection>
      <AdvancedOptions title={tr("Bonus du front")} active={bonusCount}>
        <div className="sm:col-span-2"><BonusFields prefix="bonuses" value={v.bonuses} onChange={(bonuses) => set({ bonuses })} /></div>
      </AdvancedOptions>
    </>
  );
}

function Results({ r: calc, input: i }: { r: { result: BudgetMilResult }; input: BudgetMilInput }) {
  const r = calc.result;
  const unitName = i.unit === 'weapons' ? 'armes' : i.unit === 'drones' ? 'drones' : 'navires';
  return (
    <>
      <MetricGrid cols={3}>
        <div className="col-span-2 sm:col-span-3">
          <ResultMetric size="primary" tone="accent" label={tr("Budget total")} value={r.total === null ? null : `${fmtGold(r.total)}`} testId="milbudget-total" sub={r.total === null ? 'Prix à saisir' : `${fmtInt(i.fighters)} combattants, ${i.days} jour${i.days > 1 ? 's' : ''}`} />
        </div>
        <ResultMetric label={`${unitName[0]!.toUpperCase()}${unitName.slice(1)} à acheter`} value={fmtInt(r.unitsToBuy)} sub={`${fmtInt(r.unitsNeeded)} nécessaires T${i.tier}`} />
        <ResultMetric label={tr("Dégâts attendus")} value={fmtInt(r.expectedDamage)} sub="sur toute la période" />
        <ResultMetric label={tr("Gold Rush possible")} value={fmtInt(r.goldRushMax * i.fighters)} unit="gold / jour" sub="si les frappes tombent un week-end, 15–17 h UTC" />
      </MetricGrid>
      <ResultBreakdown
        rows={[
          { label: 'Énergie par combattant et par jour', value: fmtInt(r.energyPerFighterDay) },
          { label: 'Énergie totale', value: fmtInt(r.totalEnergy) },
          { label: `${unitName} T${i.tier}`, value: r.weaponCost === null ? null : fmtGold(r.weaponCost), note: `${fmtInt(r.unitsToBuy)} unités` },
          { label: 'Rations', value: r.foodCost === null ? null : fmtGold(r.foodCost), note: `${fmtInt(r.foodUnits)} rations` },
          { label: 'Boissons', value: fmtGold(r.drinkCost), note: `${fmtInt(r.drinks)} boissons à 0,10` },
          { label: 'Total', value: r.total === null ? null : fmtGold(r.total), strong: true },
        ]}
      />
    </>
  );
}

export const militaryBudgetDef: ToolDef<BudgetMilInput, BudgetMilResult> = {
  meta: getTool('budget-militaire')!,
  schema,
  defaults: DEFAULTS,
  exampleNote: 'Exemple fictif : 10 combattants niveau 30, Force 100, une journée de régénération et 10 rations T1.',
  compute: (rules, i) => militaryBudget(rules, i),
  Inputs,
  Results,
  formula: ['énergie = régénération + rations × énergie du tier + boissons', 'armes = blocs de 10 énergie × armes par bloc (niveau)', 'budget = armes × prix + rations × prix + boissons × 0,10'].join('\n'),
  profile: (p, i) => applyFields(i, [['level', 'niveau', p.level], ['strength', 'Force', p.strength]]),
  transfers: [{ to: 'financer-objectif', label: 'Financer ce budget', hint: 'Envoie le budget total comme objectif.', build: (r) => (r.total === null ? null : goalFrom({ goal: Math.round(r.total * 100) / 100 })) }],
  compare: (r) => [
    { id: 'total', label: 'Budget total', value: r.total, format: fmtGold, kind: 'cost' },
    { id: 'units', label: 'Unités à acheter', value: r.unitsToBuy, format: fmtInt, kind: 'cost' },
    { id: 'dmg', label: 'Dégâts attendus', value: r.expectedDamage, format: fmtInt, kind: 'gain' },
  ],
  copy: (r, i) => ({ inputs: `${i.fighters} combattants, ${i.days} j, T${i.tier}`, outputs: `${fmtInt(r.unitsToBuy)} unités à acheter ; budget ${r.total === null ? '—' : fmtGold(r.total)} ; ${fmtInt(r.expectedDamage)} dégâts attendus` }),
  summary: (r) => `${fmtInt(r.unitsToBuy)} unités à acheter.`,
  labels: { fighters: 'combattants', level: 'niveau', strength: 'Force', days: 'jours', regenEnergyPerDay: 'régénération', foodTier: 'nourriture', foodUnitsPerDay: 'rations', drinkEnergyPerDay: 'boissons', tier: 'tier', unit: 'équipement', weaponPrice: 'prix unitaire', foodPrice: 'prix ration', stockWeapons: 'stock' },
};

export default function MilitaryBudgetTool(props: { context: 'sheet' | 'standalone'; syncUrl: boolean }) {
  return <CalculatorShell def={militaryBudgetDef} {...props} />;
}
