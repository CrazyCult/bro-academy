'use client';

import { tr } from '@/lib/tr';
import { z } from 'zod';
import { fmtInt, fmtNum } from '@/lib/formatting';
import { STORAGE_FAMILIES, storage, type StorageInput, type StorageResult } from '@/lib/formulas/storage';
import { activeRuleset as rs } from '@/lib/rules/registry';
import type { StorageFamilyId } from '@/lib/rules/types';
import { STORAGE_FAMILY_LABELS } from '@/lib/rules/u29-2026-12-06';
import { getTool } from '@/lib/tools/registry';
import { CalculatorShell } from '../shared/CalculatorShell';
import { AdvancedOptions, InputSection, NumericField, SelectField } from '../shared/fields';
import { MetricGrid, Notice, ResultMetric } from '../shared/results';
import type { ToolDef } from '../shared/types';
import { applyFields } from '../shared/types';


const schema: z.ZodType<StorageInput> = z.object({
  level: z.number(),
  strength: z.number(),
  economy: z.number(),
  check: z.object({
    family: z.enum(['raw', 'component', 'food', 'weapon', 'ticket', 'ship', 'drone']),
    tier: z.number(),
    quantity: z.number().nullable(),
  }),
});

const DEFAULTS: StorageInput = { level: 25, strength: 58, economy: 30, check: { family: 'raw', tier: 1, quantity: null } };

function Inputs({ value: v, onChange }: { value: StorageInput; onChange: (n: StorageInput) => void }) {
  const set = (p: Partial<StorageInput>) => onChange({ ...v, ...p });
  const tiers = rs.storage.base.value[v.check.family].length;
  return (
    <>
      <InputSection title={tr("Profil")} cols={3}>
        <NumericField name="level" label={tr("Niveau")} integer value={v.level} onChange={(x) => set({ level: x ?? 1 })} />
        <NumericField name="strength" label={tr("Force")} unit="pts" integer value={v.strength} onChange={(x) => set({ strength: x ?? 0 })} />
        <NumericField name="economy" label={tr("Économie")} unit="pts" integer value={v.economy} onChange={(x) => set({ economy: x ?? 0 })} />
      </InputSection>
      <AdvancedOptions title={tr("Vérifier un article")} active={v.check.quantity !== null ? 1 : 0} summary={v.check.quantity !== null ? `${fmtInt(v.check.quantity)} unités` : ''} defaultOpen>
        <SelectField
          name="family"
          label={tr("Famille")}
          value={v.check.family}
          options={STORAGE_FAMILIES.map((f) => ({ value: f, label: STORAGE_FAMILY_LABELS[f] }))}
          onChange={(family: StorageFamilyId) => set({ check: { ...v.check, family, tier: 1 } })}
        />
        {tiers > 1 ? (
          <SelectField
            name="tier"
            label={tr("Tier")}
            value={String(v.check.tier)}
            options={Array.from({ length: tiers }, (_, k) => ({ value: String(k + 1), label: `T${k + 1}` }))}
            onChange={(t) => set({ check: { ...v.check, tier: Number(t) } })}
          />
        ) : <div />}
        <NumericField name="quantity" label={tr("Quantité détenue")} unit="unités" integer optional value={v.check.quantity} onChange={(quantity) => set({ check: { ...v.check, quantity } })} className="sm:col-span-2" />
      </AdvancedOptions>
    </>
  );
}

function Results({ r: calc, input: i }: { r: { result: StorageResult }; input: StorageInput }) {
  const r = calc.result;
  const raw = r.rows.find((x) => x.family === 'raw')?.tiers[0]?.capacity ?? 0;
  const comp = r.rows.find((x) => x.family === 'component')?.tiers[0]?.capacity ?? 0;
  const maxTiers = 5;
  return (
    <>
      <MetricGrid cols={3}>
        <ResultMetric size="secondary" tone="accent" label={tr("Par matière première")} value={fmtInt(raw)} unit="unités" />
        <ResultMetric size="secondary" label={tr("Par type de composant")} value={fmtInt(comp)} unit="unités" />
        <ResultMetric size="secondary" label={tr("Multiplicateur")} value={`×${fmtNum(r.multiplier, 2)}`} sub="sur la capacité de base" />
      </MetricGrid>

      {r.check ? (
        <Notice tone={r.check.surplus > 0 ? 'warning' : 'info'} title={`${tr(STORAGE_FAMILY_LABELS[i.check.family])}${rs.storage.base.value[i.check.family].length > 1 ? ` T${i.check.tier}` : ''}`}>
          Capacité {fmtInt(r.check.capacity)}{tr(" pour ")}{fmtInt(r.check.quantity)}{tr(" détenues :")}{' '}
          {r.check.surplus > 0 ? <strong>{tr("surplus de ")}{fmtInt(r.check.surplus)}{tr(" unités")}</strong> : <>{tr("place libre ")}{fmtInt(r.check.free)}{tr(" unités")}</>}.
        </Notice>
      ) : null}

      <div className="scroll-x rounded-xl border border-line">
        <table className="tbl">
          <caption className="sr-only">{tr("Capacité par article et par tier")}</caption>
          <thead>
            <tr>
              <th scope="col">{tr("Famille")}</th>
              {Array.from({ length: maxTiers }, (_, k) => (
                <th key={k} scope="col" className="n">T{k + 1}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {r.rows.map((row) => (
              <tr key={row.family}>
                <th scope="row" className="text-[13.5px] font-medium" style={{ color: 'var(--text)', whiteSpace: 'normal' }}>{tr(row.label)}</th>
                {row.tiers.length === 1 ? (
                  <td className="n" colSpan={maxTiers} style={{ textAlign: 'left' }}>
                    <strong>{fmtInt(row.tiers[0]!.capacity)}</strong> <span className="meta">{tr("tous tiers · base ")}{fmtInt(row.tiers[0]!.base)}</span>
                  </td>
                ) : (
                  row.tiers.map((t) => (
                    <td key={t.tier} className="n">
                      <strong>{fmtInt(t.capacity)}</strong>
                      <div className="meta">{tr("base ")}{fmtInt(t.base)}</div>
                    </td>
                  ))
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="meta m-0">{tr("Boissons énergisantes : aucune place de stockage. Place supplémentaire : entrepôt loué, fiche 30.")}</p>
    </>
  );
}

export const storageDef: ToolDef<StorageInput, StorageResult> = {
  meta: getTool('stockage')!,
  schema,
  defaults: DEFAULTS,
  exampleNote: 'Niveau 25, Force 58, Économie 30 : valeurs à remplacer par les tiennes.',
  compute: (rules, i) => storage(rules, i),
  Inputs,
  Results,
  formula: 'capacité = floor(base × (1 + 0,15 × (niveau − 1) + 0,03 × Force + 0,02 × Économie))   [par article]',
  profile: (p, i) => applyFields(i, [
    ['level', 'niveau', p.level],
    ['strength', 'Force', p.strength],
    ['economy', 'Économie', p.economy],
  ]),
  compare: (r) => [
    { id: 'mult', label: 'Multiplicateur', value: r.multiplier, format: (n) => fmtNum(n, 2), kind: 'neutral' },
    { id: 'raw', label: 'Par matière première', value: r.rows.find((x) => x.family === 'raw')?.tiers[0]?.capacity ?? null, format: fmtInt, unit: 'unités', kind: 'gain' },
    { id: 'food1', label: 'Nourriture T1', value: r.rows.find((x) => x.family === 'food')?.tiers[0]?.capacity ?? null, format: fmtInt, unit: 'unités', kind: 'gain' },
    { id: 'weapon5', label: 'Armes T5', value: r.rows.find((x) => x.family === 'weapon')?.tiers[4]?.capacity ?? null, format: fmtInt, unit: 'unités', kind: 'gain' },
    ...(r.check ? [{ id: 'surplus', label: 'Surplus de l’article vérifié', value: r.check.surplus, format: fmtInt, unit: 'unités', kind: 'neutral' as const }] : []),
  ],
  copy: (r, i) => ({
    inputs: `niveau ${i.level}, Force ${i.strength}, Économie ${i.economy}`,
    outputs: `×${fmtNum(r.multiplier, 2)} ; matière première ${fmtInt(r.rows[0]?.tiers[0]?.capacity ?? 0)} ; composant ${fmtInt(r.rows[1]?.tiers[0]?.capacity ?? 0)} par article`,
  }),
  summary: (r) => `Multiplicateur de stockage ${fmtNum(r.multiplier, 2)}.`,
  labels: { level: 'niveau', strength: 'Force', economy: 'Économie', 'check.family': 'famille vérifiée', 'check.tier': 'tier vérifié', 'check.quantity': 'quantité vérifiée' },
};

export default function StorageTool(props: { context: 'sheet' | 'standalone'; syncUrl: boolean }) {
  return <CalculatorShell def={storageDef} {...props} />;
}
