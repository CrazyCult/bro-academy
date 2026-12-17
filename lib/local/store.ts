import { z } from 'zod';

/**
 * Stockage local versionné (Partie B §9) : profil, favoris, scénarios.
 * - Écriture uniquement sur action explicite de l'utilisateur.
 * - Toute lecture est validée par Zod ; une donnée corrompue est ignorée, jamais propagée.
 * - Aucune donnée ne quitte le navigateur. Préfixe commun pour « Effacer les données locales ».
 */
export const PREFIX = 'bro-academy:';
export const KEYS = {
  theme: `${PREFIX}theme`,
  profile: `${PREFIX}profile.v1`,
  favorites: `${PREFIX}favorites.v1`,
  scenarios: `${PREFIX}scenarios.v1`,
} as const;

const EVENT = 'bro-academy:local-change';

function storage(): Storage | null {
  try {
    if (typeof window === 'undefined') return null;
    const s = window.localStorage;
    const probe = `${PREFIX}probe`;
    s.setItem(probe, '1');
    s.removeItem(probe);
    return s;
  } catch {
    return null;
  }
}

export function localAvailable(): boolean {
  return storage() !== null;
}

export function readJson<T>(key: string, schema: z.ZodType<T>): T | null {
  const s = storage();
  if (!s) return null;
  try {
    const raw = s.getItem(key);
    if (raw === null) return null;
    const parsed = schema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function writeJson<T>(key: string, value: T): boolean {
  const s = storage();
  if (!s) return false;
  try {
    s.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new CustomEvent(EVENT, { detail: key }));
    return true;
  } catch {
    return false;
  }
}

export function removeKey(key: string): void {
  const s = storage();
  if (!s) return;
  try {
    s.removeItem(key);
    window.dispatchEvent(new CustomEvent(EVENT, { detail: key }));
  } catch {
    /* ignore */
  }
}

/** Efface toutes les clés du site ; renvoie le nombre de clés supprimées. */
export function clearAll(): number {
  const s = storage();
  if (!s) return 0;
  const keys = Object.keys(s).filter((k) => k.startsWith(PREFIX));
  keys.forEach((k) => s.removeItem(k));
  window.dispatchEvent(new CustomEvent(EVENT, { detail: '*' }));
  return keys.length;
}

/** Abonnement aux changements (même onglet et autres onglets). */
export function subscribe(cb: () => void): () => void {
  const on = () => cb();
  window.addEventListener(EVENT, on);
  window.addEventListener('storage', on);
  return () => {
    window.removeEventListener(EVENT, on);
    window.removeEventListener('storage', on);
  };
}

/* ---------- Profil joueur (aucun identifiant Parlamentum, aucun jeton) ---------- */

export const ProfileSchema = z.object({
  level: z.number().int().min(1).max(1000),
  // Seul le niveau est obligatoire : une compétence vide n'écrase rien dans les calculateurs.
  strength: z.number().int().min(0).max(3000).nullable(),
  education: z.number().int().min(0).max(3000).nullable(),
  economy: z.number().int().min(0).max(3000).nullable(),
  premium: z.boolean(),
  gold: z.number().min(0).nullable(),
  updatedAt: z.string(),
});
export type Profile = z.infer<typeof ProfileSchema>;

export const readProfile = () => readJson(KEYS.profile, ProfileSchema);
export const saveProfile = (p: Profile) => writeJson(KEYS.profile, ProfileSchema.parse(p));

/* ---------- Favoris ---------- */

export const FavoriteSchema = z.object({ kind: z.enum(['sheet', 'tool']), id: z.string().max(64), addedAt: z.string() });
export type Favorite = z.infer<typeof FavoriteSchema>;
const FavoritesSchema = z.array(FavoriteSchema).max(200);

export const readFavorites = (): Favorite[] => readJson(KEYS.favorites, FavoritesSchema) ?? [];

export function isFavorite(kind: Favorite['kind'], id: string): boolean {
  return readFavorites().some((f) => f.kind === kind && f.id === id);
}

export function toggleFavorite(kind: Favorite['kind'], id: string): boolean {
  const list = readFavorites();
  const exists = list.some((f) => f.kind === kind && f.id === id);
  const next = exists ? list.filter((f) => !(f.kind === kind && f.id === id)) : [...list, { kind, id, addedAt: new Date().toISOString() }];
  writeJson(KEYS.favorites, next);
  return !exists;
}

/* ---------- Scénarios sauvegardés ---------- */

export const SavedScenarioSchema = z.object({
  id: z.string().max(40),
  toolId: z.string().max(64),
  name: z.string().min(1).max(80),
  savedAt: z.string(),
  rulesetId: z.string().max(40),
  a: z.unknown(),
  b: z.unknown().optional(),
});
export type SavedScenario = z.infer<typeof SavedScenarioSchema>;
const ScenariosSchema = z.array(SavedScenarioSchema).max(300);

export const MAX_SCENARIOS_PER_TOOL = 30;

export const readScenarios = (toolId?: string): SavedScenario[] => {
  const all = readJson(KEYS.scenarios, ScenariosSchema) ?? [];
  return toolId ? all.filter((s) => s.toolId === toolId) : all;
};

export function saveScenario(s: Omit<SavedScenario, 'id' | 'savedAt'>): { ok: true; id: string } | { ok: false; reason: string } {
  const all = readScenarios();
  if (all.filter((x) => x.toolId === s.toolId).length >= MAX_SCENARIOS_PER_TOOL) {
    return { ok: false, reason: `Limite de ${MAX_SCENARIOS_PER_TOOL} scénarios pour cet outil : supprime-en un.` };
  }
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const ok = writeJson(KEYS.scenarios, [...all, { ...s, id, savedAt: new Date().toISOString() }]);
  return ok ? { ok: true, id } : { ok: false, reason: 'Stockage local indisponible dans ce navigateur.' };
}

export function deleteScenario(id: string): void {
  writeJson(KEYS.scenarios, readScenarios().filter((s) => s.id !== id));
}

export function renameScenario(id: string, name: string): void {
  writeJson(KEYS.scenarios, readScenarios().map((s) => (s.id === id ? { ...s, name: name.slice(0, 80) } : s)));
}
