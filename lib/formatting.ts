import { LOCALE_META, getRenderLocale } from '@/lib/i18n';

/**
 * Formatage selon la langue de rendu (français par défaut). La mise en forme est séparée
 * des valeurs brutes : on ne reparse jamais une valeur formatée (Partie B §10).
 */
const NNBSP = ' ';
const intl = () => LOCALE_META[getRenderLocale()].intl;
const en = () => getRenderLocale() === 'en';

export function fmtNum(n: number, maxDecimals = 2, minDecimals = 0): string {
  return new Intl.NumberFormat(intl(), { maximumFractionDigits: maxDecimals, minimumFractionDigits: minDecimals }).format(n);
}

export function fmtInt(n: number): string {
  return fmtNum(Math.round(n), 0);
}

/** Gold : entier si rond, sinon deux décimales. */
export function fmtGold(n: number): string {
  return Number.isInteger(Math.round(n * 100) / 100) ? fmtNum(n, 0) : fmtNum(n, 2, 2);
}

export function fmtSigned(n: number, f: (x: number) => string = (x) => fmtNum(x)): string {
  if (n === 0) return f(0);
  return (n > 0 ? '+' : '−') + f(Math.abs(n));
}

export function fmtPct(fraction: number, decimals = 1): string {
  return fmtNum(fraction * 100, decimals) + (en() ? '' : NNBSP) + '%';
}

export function fmtPoints(fraction: number, decimals = 1): string {
  return fmtNum(fraction * 100, decimals) + NNBSP + 'pts';
}

/** Durée lisible : « 5 j 12 h 22 min », secondes affichées sous 1 h. */
export function fmtDuration(totalSeconds: number): string {
  const s = Math.round(Math.abs(totalSeconds));
  if (s === 0) return '0 s';
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const parts: string[] = [];
  if (d) parts.push(`${d}${NNBSP}${en() ? 'd' : 'j'}`);
  if (h) parts.push(`${h}${NNBSP}h`);
  if (m) parts.push(`${m}${NNBSP}min`);
  if (sec && d === 0 && h === 0) parts.push(`${sec}${NNBSP}s`);
  return (totalSeconds < 0 ? '−' : '') + parts.join(' ');
}

export function fmtDateIso(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat(intl(), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1)),
  );
}

export function fmtDateTime(ms: number, timeZone?: string): string {
  return new Intl.DateTimeFormat(intl(), {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone,
  }).format(new Date(ms));
}

/* ---------- Saisie FR (Partie A §12, Partie B §7.2) ---------- */

export type ParseResult = { ok: true; value: number | null } | { ok: false; message: string };

/**
 * Accepte « 3 339 », « 3 339 » (espaces insécables), « 12,5 ».
 * Refuse les formes ambiguës (« 1.234 ») au lieu de les interpréter en silence.
 */
export function parseFrNumber(raw: string, opts: { integer?: boolean; optional?: boolean } = {}): ParseResult {
  if (en()) return parseEnNumber(raw, opts);
  const t = raw.trim();
  if (t === '') return opts.optional ? { ok: true, value: null } : { ok: false, message: 'Valeur requise.' };
  const compact = t.replace(/[\s  ]/g, '');
  if (/^-?\d{1,3}(\.\d{3})+$/.test(compact)) {
    return { ok: false, message: 'Saisie ambiguë : utilise une espace pour les milliers et une virgule pour les décimales.' };
  }
  const norm = compact.replace(',', '.');
  if (!/^[-−]?\d+(\.\d+)?$/.test(norm) && !/^[-−]?\.\d+$/.test(norm)) return { ok: false, message: 'Nombre invalide.' };
  const v = Number(norm.replace('−', '-'));
  if (!Number.isFinite(v)) return { ok: false, message: 'Nombre invalide.' };
  if (opts.integer && !Number.isInteger(v)) return { ok: false, message: 'Nombre entier attendu.' };
  return { ok: true, value: v };
}

/** Saisie EN : « 3,339 » ou « 3339 », « 12.5 ». Refuse « 1,5 » (virgule ambiguë). */
export function parseEnNumber(raw: string, opts: { integer?: boolean; optional?: boolean } = {}): ParseResult {
  const t = raw.trim();
  if (t === '') return opts.optional ? { ok: true, value: null } : { ok: false, message: 'Value required.' };
  const compact = t.replace(/[\s  ]/g, '');
  if (/,/.test(compact) && !/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(compact)) {
    return { ok: false, message: 'Ambiguous input: use a comma for thousands and a dot for decimals.' };
  }
  const norm = compact.replace(/,/g, '');
  if (!/^[-−]?\d+(\.\d+)?$/.test(norm) && !/^[-−]?\.\d+$/.test(norm)) return { ok: false, message: 'Invalid number.' };
  const v = Number(norm.replace('−', '-'));
  if (!Number.isFinite(v)) return { ok: false, message: 'Invalid number.' };
  if (opts.integer && !Number.isInteger(v)) return { ok: false, message: 'Whole number expected.' };
  return { ok: true, value: v };
}

export function toFieldString(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '';
  if (en()) return new Intl.NumberFormat('en-GB', { maximumFractionDigits: 6, useGrouping: Math.abs(v) >= 10000 }).format(v);
  return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 6, useGrouping: Math.abs(v) >= 10000 }).format(v).replace(/ | /g, ' ');
}
