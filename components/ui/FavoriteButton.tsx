'use client';

import { pick, tr } from '@/lib/tr';
import { Star } from 'lucide-react';
import { toggleFavorite, type Favorite } from '@/lib/local/store';
import { useFavorites } from '@/lib/local/useLocal';

/** Ajoute ou retire une fiche / un outil des favoris locaux (action explicite, aucun envoi). */
export function FavoriteButton({ kind, id, label }: { kind: Favorite['kind']; id: string; label: string }) {
  const favs = useFavorites();
  const on = favs.some((f) => f.kind === kind && f.id === id);
  return (
    <button
      type="button"
      className="btn btn-sm btn-ghost"
      aria-pressed={on}
      title={tr(on ? tr('Retirer des favoris') : tr('Ajouter aux favoris'))}
      aria-label={pick(`${on ? 'Retirer' : 'Ajouter'} ${label} ${on ? 'des' : 'aux'} favoris`, `${on ? 'Remove' : 'Add'} ${label} ${on ? 'from' : 'to'} favourites`)}
      onClick={() => toggleFavorite(kind, id)}
    >
      <Star size={16} aria-hidden="true" fill={on ? 'var(--accent-solid)' : 'none'} style={{ color: on ? 'var(--accent)' : undefined }} />
      <span className="hidden sm:inline">{on ? 'Favori' : 'Favori'}</span>
    </button>
  );
}
