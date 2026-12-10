'use client';

import { tr } from '@/lib/tr';
import { Plus, Trash2 } from 'lucide-react';
import { z } from 'zod';
import type { FighterRow, Side, SideBonuses } from '@/lib/formulas/military';
import { NumericField, SelectField, ToggleField } from '../shared/fields';

export const bonusesShape = z.object({ militaryIndex: z.number(), electricity: z.number(), crown: z.number(), nationalism: z.boolean(), capitalLost: z.boolean() });
export const rowShape = z.object({
  label: z.string().max(40),
  count: z.number(),
  level: z.number(),
  strength: z.number(),
  energy: z.number(),
  tier: z.number(),
  unit: z.enum(['weapons', 'drones', 'ships']),
  stock: z.number().nullable(),
  forwardCommandLevel: z.number(),
});
export const sideShape = z.object({ name: z.string().max(40), bonuses: bonusesShape, rows: z.array(rowShape).max(20) });

export const newRow = (k: number, unit: FighterRow['unit'] = 'weapons'): FighterRow => ({ label: `Groupe ${k + 1}`, count: 1, level: 30, strength: 100, energy: 300, tier: 1, unit, stock: null, forwardCommandLevel: 0 });

const UNIT_LABEL = { weapons: 'Armes', drones: 'Drones', ships: 'Navires' } as const;

export function BonusFields({ prefix, value: b, onChange }: { prefix: string; value: SideBonuses; onChange: (b: SideBonuses) => void }) {
  const set = (p: Partial<SideBonuses>) => onChange({ ...b, ...p });
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      <NumericField name={`${prefix}.militaryIndex`} label={tr("Indice militaire")} value={b.militaryIndex} onChange={(x) => set({ militaryIndex: x ?? 0 })} help="Région du front de ce camp" />
      <NumericField name={`${prefix}.electricity`} label={tr("Électricité")} value={b.electricity} onChange={(x) => set({ electricity: x ?? 0 })} />
      <SelectField name={`${prefix}.crown`} label={tr("Couronne")} value={String(b.crown)} options={[{ value: '1', label: 'Aucune' }, { value: '1.3', label: '×1,3' }, { value: '1.2', label: '×1,2' }, { value: '1.1', label: '×1,1' }]} onChange={(c) => set({ crown: Number(c) })} />
      <ToggleField name={`${prefix}.nationalism`} label={tr("Nationalisme (+10 %)")} checked={b.nationalism} onChange={(nationalism) => set({ nationalism })} />
      <ToggleField name={`${prefix}.capitalLost`} label={tr("Capitale perdue < 30 j (×0,9)")} checked={b.capitalLost} onChange={(capitalLost) => set({ capitalLost })} />
    </div>
  );
}

/** Éditeur d'un camp : bonus communs + lignes anonymes (nombre de joueurs identiques par ligne). */
export function SideEditor({ prefix, side, onChange, units = ['weapons', 'drones'], showBonuses = true, legend }: { prefix: string; side: Side; onChange: (s: Side) => void; units?: FighterRow['unit'][]; showBonuses?: boolean; legend?: string }) {
  const setRow = (k: number, p: Partial<FighterRow>) => onChange({ ...side, rows: side.rows.map((x, j) => (j === k ? { ...x, ...p } : x)) });
  return (
    <fieldset className="m-0 min-w-0 rounded-xl border border-line p-3">
      <legend className="micro px-1 text-muted">{tr(legend ?? side.name)}</legend>
      {showBonuses ? (
        <div className="mb-3">
          <BonusFields prefix={`${prefix}.bonuses`} value={side.bonuses} onChange={(bonuses) => onChange({ ...side, bonuses })} />
        </div>
      ) : null}
      <div className="flex flex-col gap-3">
        {side.rows.map((r, k) => (
          <div key={k} className="rounded-lg border border-line p-2">
            <div className="mb-2 flex items-center gap-2">
              <label className="flex min-w-0 flex-1 flex-col">
                <span className="sr-only">{tr("Nom du groupe ")}{k + 1}</span>
                <input className="field" value={r.label} maxLength={40} onChange={(e) => setRow(k, { label: e.target.value })} />
              </label>
              <button type="button" className="btn btn-sm btn-ghost" aria-label={`${tr('Retirer')} ${tr(r.label) || `${tr('le groupe')} ${k + 1}`}`} disabled={side.rows.length <= 1} onClick={() => onChange({ ...side, rows: side.rows.filter((_, j) => j !== k) })}>
                <Trash2 size={15} aria-hidden="true" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <NumericField name={`${prefix}.rows.${k}.count`} label={tr("Joueurs")} integer value={r.count} onChange={(x) => setRow(k, { count: x ?? 0 })} />
              <NumericField name={`${prefix}.rows.${k}.level`} label={tr("Niveau")} integer value={r.level} onChange={(x) => setRow(k, { level: x ?? 1 })} />
              <NumericField name={`${prefix}.rows.${k}.strength`} label={tr("Force")} integer value={r.strength} onChange={(x) => setRow(k, { strength: x ?? 0 })} />
              <NumericField name={`${prefix}.rows.${k}.energy`} label={tr("Énergie / joueur")} integer value={r.energy} onChange={(x) => setRow(k, { energy: x ?? 0 })} />
              {units.length > 1 ? <SelectField name={`${prefix}.rows.${k}.unit`} label={tr("Avec")} value={r.unit} options={units.map((u) => ({ value: u, label: UNIT_LABEL[u] }))} onChange={(unit) => setRow(k, { unit })} /> : null}
              <SelectField name={`${prefix}.rows.${k}.tier`} label={tr("Tier")} value={String(r.tier)} options={[1, 2, 3, 4, 5].map((t) => ({ value: String(t), label: `T${t}` }))} onChange={(t) => setRow(k, { tier: Number(t) })} />
              <NumericField name={`${prefix}.rows.${k}.stock`} label={tr("Stock / joueur")} integer optional value={r.stock} onChange={(stock) => setRow(k, { stock })} />
              <NumericField name={`${prefix}.rows.${k}.forwardCommandLevel`} label={tr("Commandement")} integer value={r.forwardCommandLevel} onChange={(x) => setRow(k, { forwardCommandLevel: x ?? 0 })} />
            </div>
          </div>
        ))}
        <button type="button" className="btn btn-sm self-start" disabled={side.rows.length >= 20} onClick={() => onChange({ ...side, rows: [...side.rows, newRow(side.rows.length, units[0])] })}>
          <Plus size={15} aria-hidden="true" />
          {tr("Ajouter un groupe")}
        </button>
      </div>
    </fieldset>
  );
}
