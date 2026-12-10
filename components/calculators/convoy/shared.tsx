'use client';

import { tr } from '@/lib/tr';
import { GraduationCap, Hospital, Swords, Wrench, type LucideIcon } from 'lucide-react';
import { fmtNum } from '@/lib/formatting';
import { activeRuleset as rs } from '@/lib/rules/registry';
import type { ConvoyStructureId } from '@/lib/rules/types';
import { STRUCTURE_LABELS } from '@/lib/rules/u29-2026-12-06';

export const STRUCTURE_ICONS: Record<ConvoyStructureId, LucideIcon> = {
  hospital: Hospital,
  academy: GraduationCap,
  workshop: Wrench,
  command: Swords,
};

export function bonusText(type: ConvoyStructureId, level: number): string {
  const b = rs.convoys.structures.value[type].bonusPerLevel * level * 100;
  const sign = type === 'academy' ? '−' : '+';
  return `${sign}${fmtNum(b, 1)} % ${tr(STRUCTURE_LABELS[type].effect)}`;
}

/** Carte compacte de structure : bouton bascule (ajout / retrait du panier). */
export function StructureCard({ type, selected, onToggle, level }: { type: ConvoyStructureId; selected: boolean; onToggle: () => void; level?: number }) {
  const Icon = STRUCTURE_ICONS[type];
  const per = rs.convoys.structures.value[type].bonusPerLevel * 100;
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onToggle}
      className="flex min-h-[64px] w-full cursor-pointer items-start gap-2.5 rounded-lg border p-2.5 text-left"
      style={{
        borderColor: selected ? 'var(--accent)' : 'var(--border)',
        background: selected ? 'var(--accent-bg)' : 'var(--surface-input)',
        boxShadow: selected ? 'inset 0 0 0 1px var(--accent)' : undefined,
      }}
    >
      <Icon size={20} aria-hidden="true" className="mt-0.5 flex-none" style={{ color: selected ? 'var(--accent)' : 'var(--muted)' }} />
      <span className="min-w-0">
        <span className="block text-[14px] font-semibold">{tr(STRUCTURE_LABELS[type].short)}</span>
        <span className="meta block">
          {selected && level ? bonusText(type, level) : tr(`${type === 'academy' ? '−' : '+'}${fmtNum(per, 1)} % / niveau`)}
        </span>
      </span>
    </button>
  );
}
