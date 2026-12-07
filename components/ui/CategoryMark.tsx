import type { CategoryId } from '@/lib/catalog';
import { categoryLabel } from '@/lib/catalog';

const VAR: Record<CategoryId, string> = {
  progression: 'var(--cat-progression)',
  economie: 'var(--cat-economie)',
  militaire: 'var(--cat-militaire)',
  politique: 'var(--cat-politique)',
  diplomatie: 'var(--cat-diplomatie)',
  guides: 'var(--cat-guides)',
};

/** Une catégorie n'est jamais identifiée par la couleur seule : forme + libellé (Partie B §2.1). */
const SHAPE: Record<CategoryId, string> = {
  progression: 'M5 1 L9 9 L1 9 Z',
  economie: 'M5 1 A4 4 0 1 1 4.99 1 Z',
  militaire: 'M1 1 H9 V9 H1 Z',
  politique: 'M5 0.5 L9.5 5 L5 9.5 L0.5 5 Z',
  diplomatie: 'M1 3 H9 V7 H1 Z',
  guides: 'M2 1 H8 L8 9 L5 7 L2 9 Z',
};

export function categoryColor(id: CategoryId): string {
  return VAR[id];
}

export function CategoryDot({ id, size = 10 }: { id: CategoryId; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 10 10" aria-hidden="true" style={{ flex: 'none' }}>
      <path d={SHAPE[id]} fill={VAR[id]} />
    </svg>
  );
}

export function CategoryTag({ id }: { id: CategoryId }) {
  return (
    <span className="tag" style={{ color: VAR[id] }}>
      <CategoryDot id={id} size={9} />
      <span style={{ color: 'var(--text)' }}>{categoryLabel(id)}</span>
    </span>
  );
}
