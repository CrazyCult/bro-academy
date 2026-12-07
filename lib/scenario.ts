import type { z } from 'zod';

/**
 * Codec URL versionné des scénarios (Partie B §13).
 * Format : ?s=<base64url(JSON {v, t, r, a, b?})>. Aucune donnée personnelle,
 * taille bornée, validation par schéma à la lecture.
 */
export const SCENARIO_VERSION = 1;
export const MAX_SCENARIO_LENGTH = 4000;

export type Envelope<I> = { v: number; t: string; r: string; a: I; b?: I };

function toBase64Url(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(s: string): string {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4);
  const bin = atob(b64);
  const bytes = Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function encodeScenario<I>(env: Envelope<I>): string {
  return toBase64Url(JSON.stringify(env));
}

export type DecodeResult<I> =
  | { ok: true; a: I; b: I | null; rulesetId: string }
  | { ok: false; reason: string };

export function decodeScenario<I>(param: string, toolId: string, schema: z.ZodType<I>): DecodeResult<I> {
  if (param.length > MAX_SCENARIO_LENGTH) return { ok: false, reason: 'Lien trop long.' };
  let parsed: unknown;
  try {
    parsed = JSON.parse(fromBase64Url(param));
  } catch {
    return { ok: false, reason: 'Lien illisible.' };
  }
  if (!parsed || typeof parsed !== 'object') return { ok: false, reason: 'Lien illisible.' };
  const env = parsed as Partial<Envelope<unknown>>;
  if (env.v !== SCENARIO_VERSION) return { ok: false, reason: 'Version de lien non prise en charge.' };
  if (env.t !== toolId) return { ok: false, reason: 'Ce lien concerne un autre calculateur.' };
  const a = schema.safeParse(env.a);
  if (!a.success) return { ok: false, reason: 'Paramètres invalides dans le lien.' };
  let b: I | null = null;
  if (env.b !== undefined) {
    const pb = schema.safeParse(env.b);
    if (!pb.success) return { ok: false, reason: 'Paramètres du scénario B invalides.' };
    b = pb.data;
  }
  return { ok: true, a: a.data, b, rulesetId: typeof env.r === 'string' ? env.r : '' };
}

/** Construit l'URL d'un outil avec un scénario (utilisé pour les envois explicites entre outils). */
export function scenarioHref<I>(base: string, toolId: string, rulesetId: string, a: I, b?: I | null): string {
  const s = encodeScenario<I>({ v: SCENARIO_VERSION, t: toolId, r: rulesetId, a, ...(b ? { b } : {}) });
  return `${base}?s=${s}`;
}
