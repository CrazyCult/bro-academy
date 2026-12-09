'use client';

import { tr } from '@/lib/tr';
import { z } from 'zod';
import type { StrikeInput } from '@/lib/formulas/combat-u29';
import { AdvancedOptions, InputSection, NumericField, SelectField, ToggleField } from '../shared/fields';

/** Champs communs aux outils de combat (fiches 09 et 10). */
export type StrikeBase = Omit<StrikeInput, 'tier' | 'stock' | 'unit'>;

export const strikeBaseShape = {
  level: z.number(), strength: z.number(), energy: z.number(), militaryIndex: z.number(), electricity: z.number(),
  crown: z.number(), nationalism: z.boolean(), forwardCommandLevel: z.number(), capitalLost: z.boolean(),
};

export const STRIKE_BASE_DEFAULTS: StrikeBase = {
  level: 30, strength: 100, energy: 300, militaryIndex: 0, electricity: 0, crown: 1, nationalism: false, forwardCommandLevel: 0, capitalLost: false,
};

export const strikeLabels: Record<string, string> = {
  level: 'niveau', strength: 'Force', energy: 'énergie', militaryIndex: 'indice militaire', electricity: 'électricité', crown: 'couronne',
  nationalism: 'nationalisme', forwardCommandLevel: 'commandement avancé', capitalLost: 'perte de capitale',
};

export function bonusCount(v: StrikeBase): number {
  return (v.militaryIndex > 0 ? 1 : 0) + (v.nationalism ? 1 : 0) + (v.forwardCommandLevel > 0 ? 1 : 0) + (v.capitalLost ? 1 : 0);
}

export function StrikeFields<T extends StrikeBase>({ value: v, onChange, children }: { value: T; onChange: (n: T) => void; children?: React.ReactNode }) {
  const set = (p: Partial<StrikeBase>) => onChange({ ...v, ...p });
  return (
    <>
      <InputSection title={tr("Combattant")} cols={3}>
        <NumericField name="level" label={tr("Niveau")} integer value={v.level} onChange={(x) => set({ level: x ?? 1 })} />
        <NumericField name="strength" label={tr("Force")} integer value={v.strength} onChange={(x) => set({ strength: x ?? 0 })} />
        <NumericField name="energy" label={tr("Énergie")} unit="énergie" integer value={v.energy} onChange={(x) => set({ energy: x ?? 0 })} slider={{ min: 0, max: 300, step: 10 }} />
      </InputSection>
      {children}
      <AdvancedOptions title={tr("Bonus de la région et du convoi")} active={bonusCount(v)}>
        <NumericField name="militaryIndex" label={tr("Indice militaire de la région de frappe")} value={v.militaryIndex} onChange={(x) => set({ militaryIndex: x ?? 0 })} help="0 à 10" />
        <NumericField name="electricity" label={tr("Indice électricité")} value={v.electricity} onChange={(x) => set({ electricity: x ?? 0 })} help="0 à 10" />
        <SelectField
          name="crown"
          label={tr("Couronne (classement de ville)")}
          value={String(v.crown) as '1' | '1.1' | '1.2' | '1.3'}
          options={[{ value: '1', label: 'Aucune (×1)' }, { value: '1.3', label: '1re ville (×1,3)' }, { value: '1.2', label: '2e ville (×1,2)' }, { value: '1.1', label: '3e ville (×1,1)' }]}
          onChange={(c) => set({ crown: Number(c) })}
        />
        <NumericField name="forwardCommandLevel" label={tr("Commandement avancé (convoi)")} unit="niveau" integer value={v.forwardCommandLevel} onChange={(x) => set({ forwardCommandLevel: x ?? 0 })} />
        <ToggleField name="nationalism" label={tr("État propriétaire nationaliste (+10 %)")} checked={v.nationalism} onChange={(nationalism) => set({ nationalism })} help="L’État qui possède la région de frappe, pas ta citoyenneté." />
        <ToggleField name="capitalLost" label={tr("Ton pays a perdu sa capitale il y a moins de 30 jours (×0,9)")} checked={v.capitalLost} onChange={(capitalLost) => set({ capitalLost })} />
      </AdvancedOptions>
    </>
  );
}
