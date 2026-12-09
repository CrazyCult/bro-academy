'use client';

import { tr } from '@/lib/tr';
import { z } from 'zod';
import { fmtNum } from '@/lib/formatting';
import type { Reductions } from '@/lib/formulas/training';
import { activeRuleset as rs } from '@/lib/rules/registry';
import { NumericField, ToggleField } from '../shared/fields';

export const reductionsSchema: z.ZodType<Reductions> = z.object({
  regional: z.number(),
  liberalism: z.boolean(),
  academyLevel: z.number(),
  premium: z.boolean(),
});

export function countReductions(r: Reductions): number {
  return (r.regional > 0 ? 1 : 0) + (r.liberalism ? 1 : 0) + (r.academyLevel > 0 ? 1 : 0) + (r.premium ? 1 : 0);
}

export function reductionsSummary(r: Reductions): string {
  const red = rs.training.reductions;
  return [
    r.premium ? `Premium −${fmtNum(red.premium.value * 100, 0)} %` : '',
    r.regional > 0 ? `régional −${fmtNum(r.regional * 100, 1)} %` : '',
    r.liberalism ? `libéralisme −${fmtNum(red.liberalism.value * 100, 0)} %` : '',
    r.academyLevel > 0 ? `académie niv. ${r.academyLevel} −${fmtNum(r.academyLevel * red.academyPerLevel.value * 100, 0)} %` : '',
  ]
    .filter(Boolean)
    .join(', ');
}

/** Champs de réduction de durée (sans Premium, affiché dans les essentiels). */
export function ReductionFields({ value: v, onChange, withPremium = false }: { value: Reductions; onChange: (r: Reductions) => void; withPremium?: boolean }) {
  const red = rs.training.reductions;
  return (
    <>
      <NumericField
        name="regional"
        label={tr("Bonus Éducation régional effectif")}
        unit="%"
        scale={100}
        value={v.regional}
        onChange={(x) => onChange({ ...v, regional: x ?? 0 })}
        help={`Valeur affichée en jeu, jusqu’à ${fmtNum(red.regionalMax.value * 100, 0)} % hors effet crown. Aucun bonus local n’est supposé.`}
      />
      <NumericField
        name="academyLevel"
        label={tr("Académie de campagne (convoi)")}
        unit="niveau"
        integer
        value={v.academyLevel}
        onChange={(x) => onChange({ ...v, academyLevel: x ?? 0 })}
        help={`−${fmtNum(red.academyPerLevel.value * 100, 0)} % par niveau, 0 si aucune.`}
      />
      <ToggleField
        name="liberalism"
        label={`Idéologie libéralisme (−${fmtNum(red.liberalism.value * 100, 0)} %)`}
        checked={v.liberalism}
        onChange={(liberalism) => onChange({ ...v, liberalism })}
      />
      {withPremium ? (
        <ToggleField name="premium" label={`Premium (−${fmtNum(red.premium.value * 100, 0)} %)`} checked={v.premium} onChange={(premium) => onChange({ ...v, premium })} />
      ) : null}
    </>
  );
}
