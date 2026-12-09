'use client';

import { useSyncExternalStore } from 'react';
import { readFavorites, readProfile, readScenarios, subscribe, type Favorite, type Profile, type SavedScenario } from './store';

/*
 * Hooks de lecture réactive du stockage local. Le rendu serveur voit toujours « vide »,
 * le client se met à jour après hydratation : pas de divergence d'hydratation.
 * Les instantanés sont mémorisés par contenu sérialisé pour rester stables entre deux lectures.
 */
function cached<T>(read: () => T, empty: T) {
  let lastRaw = '';
  let last: T = empty;
  return () => {
    const v = read();
    const raw = JSON.stringify(v);
    if (raw !== lastRaw) {
      lastRaw = raw;
      last = v;
    }
    return last;
  };
}

const profileSnap = cached<Profile | null>(readProfile, null);
const favSnap = cached<Favorite[]>(readFavorites, []);
const scenarioSnap = cached<SavedScenario[]>(() => readScenarios(), []);
const EMPTY_FAV: Favorite[] = [];
const EMPTY_SC: SavedScenario[] = [];

export function useProfile(): Profile | null {
  return useSyncExternalStore(subscribe, profileSnap, () => null);
}

export function useFavorites(): Favorite[] {
  return useSyncExternalStore(subscribe, favSnap, () => EMPTY_FAV);
}

export function useScenarios(toolId?: string): SavedScenario[] {
  const all = useSyncExternalStore(subscribe, scenarioSnap, () => EMPTY_SC);
  return toolId ? all.filter((s) => s.toolId === toolId) : all;
}
