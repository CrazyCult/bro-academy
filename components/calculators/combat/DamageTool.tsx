'use client';

import { tr } from '@/lib/tr';
import { z } from 'zod';
import { fmtInt, fmtNum, fmtPct } from '@/lib/formatting';
import { strike, type StrikeInput, type StrikeResult, type Unit } from '@/lib/formulas/combat-u29';
import { getTool } from '@/lib/tools/registry';
import { CalculatorShell } from '../shared/CalculatorShell';
import { InputSection, NumericField, Segmented } from '../shared/fields';
import { MetricGrid, ResultBreakdown, ResultMetric } from '../shared/results';
import { MILBUDGET_DEFAULTS } from '../shared-defaults';
import { applyFields, type ToolDef } from '../shared/types';
import { STRIKE_BASE_DEFAULTS, StrikeFields, strikeBaseShape, strikeLabels } from './StrikeFields';

const schema: z.ZodType<StrikeInput> = z.object({ ...strikeBaseShape, tier: z.number(), stock: z.number().nullable(), unit: z.enum(['weapons', 'drones', 'ships']) });
const DEFAULTS: StrikeInput = { ...STRIKE_BASE_DEFAULTS, tier: 1, stock: null, unit: 'weapons' };
const UNIT_LABEL: Record<Unit, string> = { weapons: 'armes', drones: 'drones', ships: 'navires' };

function Inputs({ value: v, onChange }: { value: StrikeInput; onChange: (n: StrikeInput) => void }) {
  return (
    <StrikeFields value={v} onChange={onChange}>
      <InputSection title={tr("Matériel")}>
        <Segmented name="unit" label={tr("Type")} value={v.unit} options={[{ value: 'weapons', label: 'Armes' }, { value: 'drones', label: 'Drones' }, { value: 'ships', label: 'Navires (débarquement)' }]} onChange={(unit) => onChange({ ...v, unit })} className="sm:col-span-2" />
        <Segmented name="tier" label={tr("Tier")} value={String(v.tier) as '1'} options={[1, 2, 3, 4, 5].map((t) => ({ value: String(t) as '1', label: `T${t}` }))} onChange={(t) => onChange({ ...v, tier: Number(t) })} />
        <NumericField name="stock" label={`Stock de ${UNIT_LABEL[v.unit]} T${v.tier}`} integer optional value={v.stock} onChange={(stock) => onChange({ ...v, stock })} />
      </InputSection>
    </StrikeFields>
  );
}

function Results({ r: calc, input: i }: { r: { result: StrikeResult }; input: StrikeInput }) {
  const r = calc.result;
  return (
    <>
      <MetricGrid cols={3}>
        <div className="col-span-2 sm:col-span-3">
          <ResultMetric size="primary" tone="accent" label={tr("Dégâts théoriques")} value={fmtInt(r.damage)} unit="dégâts" testId="damage-total"
            sub={r.blocks ? `tirage : ${fmtInt(r.range.min)} à ${fmtInt(r.range.max)}, jusqu’à ${fmtInt(r.range.critMax)} en critique` : 'Aucune frappe possible'} />
        </div>
        <ResultMetric label={`${UNIT_LABEL[i.unit][0]!.toUpperCase()}${UNIT_LABEL[i.unit].slice(1)} consommé(e)s`} value={fmtInt(r.units)} sub={`${r.perBlock} par bloc de ${r.blockEnergy} énergie`} />
        <ResultMetric label={tr("Énergie dépensée")} value={fmtInt(r.energySpent)} unit="énergie" sub={r.energyLeft ? `${fmtInt(r.energyLeft)} restent dans la barre` : undefined} tone={r.limitedByStock ? 'warning' : 'neutral'} />
        <ResultMetric label={tr("XP de combat")} value={fmtInt(r.xp)} unit="XP" sub="hors Heure dorée (×2)" />
      </MetricGrid>
      <ResultBreakdown
        rows={[
          { label: 'Dégâts par arme (Force)', value: fmtNum(r.damagePerWeapon, 2) },
          { label: `Équivalent armes${i.unit !== 'weapons' ? tr(' (×4,4 par unité)') : ''}`, value: fmtInt(r.weaponEquivalent) },
          { label: `Multiplicateur de tier T${i.tier}`, value: `×${fmtNum(r.tierMultiplier, 1)}` },
          { label: 'Bonus additionnés', value: `+${fmtPct(r.bonus, 1)}`, note: `militaire ${fmtPct(r.bonusParts.military, 1)} · nationalisme ${fmtPct(r.bonusParts.nationalism, 0)} · commandement ${fmtPct(r.bonusParts.command, 1)}` },
          { label: 'Malus de capitale', value: `×${fmtNum(r.capitalFactor, 2)}` },
          { label: 'Espérance avant arrondi (critiques compris)', value: fmtInt(r.expected), note: 'moyenne statistique, pas un score garanti' },
          { label: 'Dégâts par énergie', value: r.energySpent ? fmtNum(r.damage / r.energySpent, 1) : null, strong: true },
        ]}
      />
    </>
  );
}

export const damageDef: ToolDef<StrikeInput, StrikeResult> = {
  meta: getTool('degats')!,
  schema,
  defaults: DEFAULTS,
  exampleNote: 'Exemple : niveau 30, Force 100, 300 énergie en armes T1, sans bonus.',
  compute: (rules, i) => strike(rules, i),
  Inputs,
  Results,
  formula: ['armes / 10 énergie = 1 + ⌊15 × (niveau/120)^0,9⌋', 'dégâts / arme = 5 + 300 × (Force/300)^0,9', 'dégâts = armes × dégâts/arme × tier × (1 + militaire + nationalisme + commandement) × capitale', 'tirage = ⌊dégâts × U(0,9 ; 1,1) × (1,5 si critique 5 %)⌋, minimum 1'].join('\n'),
  profile: (p, i) => applyFields(i, [['level', 'niveau', p.level], ['strength', 'Force', p.strength]]),
  transfers: [
    {
      to: 'armes',
      label: 'Comparer le coût par dégât des armes et drones',
      hint: 'Envoie niveau, Force, énergie et bonus vers le comparateur armes et drones T1 à T5.',
      build: (_r, i) => ({ level: i.level, strength: i.strength, energy: i.energy, militaryIndex: i.militaryIndex, electricity: i.electricity, crown: i.crown, nationalism: i.nationalism, forwardCommandLevel: i.forwardCommandLevel, capitalLost: i.capitalLost, prices: [null, null, null, null, null] }),
    },
    {
      to: 'budget-militaire',
      label: 'Budgéter un groupe de combattants comme moi',
      hint: 'Envoie niveau, Force, tier, équipement et bonus vers le budget militaire.',
      build: (_r, i) => ({ ...MILBUDGET_DEFAULTS, level: i.level, strength: i.strength, tier: i.tier, unit: i.unit, bonuses: { militaryIndex: i.militaryIndex, electricity: i.electricity, crown: i.crown, nationalism: i.nationalism, capitalLost: i.capitalLost } }),
    },
  ],
  compare: (r) => [
    { id: 'damage', label: 'Dégâts théoriques', value: r.damage, format: fmtInt, kind: 'gain' },
    { id: 'units', label: 'Unités consommées', value: r.units, format: fmtInt, kind: 'cost' },
    { id: 'energy', label: 'Énergie dépensée', value: r.energySpent, format: fmtInt, kind: 'cost' },
    { id: 'dpe', label: 'Dégâts par énergie', value: r.energySpent ? r.damage / r.energySpent : null, format: (n) => fmtNum(n, 1), kind: 'gain' },
  ],
  copy: (r, i) => ({
    inputs: `niveau ${i.level}, Force ${i.strength}, ${i.energy} énergie, ${UNIT_LABEL[i.unit]} T${i.tier}, bonus +${fmtPct(r.bonus, 1)}`,
    outputs: `${fmtInt(r.damage)} dégâts théoriques (${fmtInt(r.range.min)}–${fmtInt(r.range.max)}), ${fmtInt(r.units)} ${UNIT_LABEL[i.unit]}, ${fmtInt(r.xp)} XP`,
  }),
  summary: (r) => `${fmtInt(r.damage)} dégâts théoriques.`,
  labels: { ...strikeLabels, tier: 'tier', stock: 'stock', unit: 'type de matériel' },
};

export default function DamageTool(props: { context: 'sheet' | 'standalone'; syncUrl: boolean }) {
  return <CalculatorShell def={damageDef} {...props} />;
}
