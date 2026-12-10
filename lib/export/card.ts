import { tr } from '@/lib/tr';
/**
 * Export PNG Discord (Partie A §13, Partie B §12) — rendu canvas déterministe, sans IA.
 * Gabarit portrait 1200 × 1600, padding 64, fond uni, corps ≥ 28 px.
 * Un contenu trop long est réparti sur plusieurs cartes plutôt que réduit.
 */
export type CardRow = { label: string; value: string };
export type CardPanel = { title: string; rows?: CardRow[]; text?: string[] };
export type CardSpec = {
  /** Ex. « FICHE 01 » ; le numéro appartient à la fiche, pas à la page d'export. */
  sheetLabel: string;
  version: string;
  kicker: string;
  title: string;
  subtitle?: string;
  panels: CardPanel[];
  sources: string;
  url: string;
};

export const CARD = { w: 1200, h: 1600, pad: 64 } as const;

const C = {
  bg: '#0b111b',
  panel: '#111b29',
  border: '#2a3a50',
  text: '#edf2f8',
  muted: '#a6b5c9',
  accent: '#e5bc62',
};

const FONT = '"Inter Variable", Inter, system-ui, sans-serif';
const f = (size: number, weight = 400) => `${weight} ${size}px ${FONT}`;

type Ctx = CanvasRenderingContext2D;

function wrap(ctx: Ctx, text: string, maxW: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width <= maxW || !line) line = test;
    else {
      lines.push(line);
      line = w;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** Hauteur d'un panneau, calculée avec les mêmes règles que son dessin. */
function panelHeight(ctx: Ctx, p: CardPanel, innerW: number): number {
  let h = 28 + 40 + 16; // marge haute + titre + espace
  ctx.font = f(28);
  for (const r of p.rows ?? []) {
    ctx.font = f(30, 700);
    const vw = Math.min(ctx.measureText(r.value).width, innerW * 0.55);
    ctx.font = f(28);
    const lines = wrap(ctx, r.label, innerW - vw - 24);
    h += Math.max(lines.length * 36, 40) + 14;
  }
  for (const t of p.text ?? []) {
    ctx.font = f(28);
    h += wrap(ctx, t, innerW).length * 38 + 10;
  }
  return h + 20;
}

function drawHeader(ctx: Ctx, s: CardSpec, page: number, pages: number): number {
  const { w, pad } = CARD;
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, w, CARD.h);
  ctx.textBaseline = 'alphabetic';
  ctx.font = f(34, 800);
  ctx.fillStyle = C.accent;
  ctx.fillText('BRO', pad, pad + 30);
  const bw = ctx.measureText('BRO ').width;
  ctx.fillStyle = C.text;
  ctx.font = f(34, 600);
  ctx.fillText('Academy', pad + bw, pad + 30);
  ctx.font = f(26, 700);
  ctx.fillStyle = C.accent;
  const right = `${s.sheetLabel} · ${s.version}${pages > 1 ? ` · ${page}/${pages}` : ''}`;
  ctx.fillText(right, w - pad - ctx.measureText(right).width, pad + 28);
  ctx.fillStyle = C.border;
  ctx.fillRect(pad, pad + 56, w - 2 * pad, 2);
  let y = pad + 112;
  ctx.font = f(24, 700);
  ctx.fillStyle = C.muted;
  ctx.fillText(s.kicker.toUpperCase(), pad, y);
  y += 22;
  ctx.font = f(54, 750);
  ctx.fillStyle = C.text;
  for (const l of wrap(ctx, s.title, w - 2 * pad).slice(0, 2)) {
    y += 62;
    ctx.fillText(l, pad, y);
  }
  if (s.subtitle) {
    ctx.font = f(28);
    ctx.fillStyle = C.muted;
    for (const l of wrap(ctx, s.subtitle, w - 2 * pad).slice(0, 2)) {
      y += 40;
      ctx.fillText(l, pad, y);
    }
  }
  return y + 36;
}

function drawFooter(ctx: Ctx, s: CardSpec) {
  const { w, h, pad } = CARD;
  ctx.fillStyle = C.border;
  ctx.fillRect(pad, h - pad - 92, w - 2 * pad, 2);
  ctx.font = f(24);
  ctx.fillStyle = C.muted;
  const src = wrap(ctx, `${tr('Sources :')} ${s.sources}`, w - 2 * pad).slice(0, 2);
  src.forEach((l, i) => ctx.fillText(l, pad, h - pad - 54 + i * 30));
  ctx.font = f(24, 700);
  ctx.fillStyle = C.accent;
  ctx.fillText(s.url, pad, h - pad + 12);
  ctx.font = f(22);
  ctx.fillStyle = C.muted;
  const note = tr('Guide communautaire non officiel');
  ctx.fillText(note, w - pad - ctx.measureText(note).width, h - pad + 12);
}

function drawPanel(ctx: Ctx, p: CardPanel, n: number, y: number, height: number) {
  const { w, pad } = CARD;
  const x = pad;
  const pw = w - 2 * pad;
  ctx.fillStyle = C.panel;
  ctx.strokeStyle = C.border;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, pw, height, 16);
  ctx.fill();
  ctx.stroke();
  const ix = x + 32;
  const iw = pw - 64;
  let cy = y + 28;
  ctx.fillStyle = C.accent;
  ctx.beginPath();
  ctx.arc(ix + 18, cy + 18, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = C.bg;
  ctx.font = f(22, 800);
  const nt = String(n);
  ctx.fillText(nt, ix + 18 - ctx.measureText(nt).width / 2, cy + 26);
  ctx.fillStyle = C.text;
  ctx.font = f(32, 700);
  ctx.fillText(p.title, ix + 52, cy + 30);
  cy += 40 + 16;
  for (const r of p.rows ?? []) {
    ctx.font = f(30, 700);
    const vw = Math.min(ctx.measureText(r.value).width, iw * 0.55);
    ctx.font = f(28);
    const lines = wrap(ctx, r.label, iw - vw - 24);
    ctx.fillStyle = C.muted;
    lines.forEach((l, i) => ctx.fillText(l, ix, cy + 30 + i * 36));
    ctx.font = f(30, 700);
    ctx.fillStyle = C.text;
    ctx.fillText(r.value, ix + iw - vw, cy + 30, iw * 0.55);
    cy += Math.max(lines.length * 36, 40) + 14;
  }
  for (const t of p.text ?? []) {
    ctx.font = f(28);
    ctx.fillStyle = C.text;
    for (const l of wrap(ctx, t, iw)) {
      ctx.fillText(l, ix, cy + 30);
      cy += 38;
    }
    cy += 10;
  }
}

/** Répartit les panneaux en pages ; un panneau trop grand est coupé en lignes. */
export function paginate(ctx: Ctx, s: CardSpec): CardPanel[][] {
  const innerW = CARD.w - 2 * CARD.pad - 64;
  const bodyTop = drawHeaderHeight(ctx, s);
  const avail = CARD.h - CARD.pad - 120 - bodyTop;
  const pages: CardPanel[][] = [[]];
  let used = 0;
  const pushPanel = (p: CardPanel) => {
    const h = panelHeight(ctx, p, innerW) + 24;
    if (used + h > avail && pages[pages.length - 1]!.length) {
      pages.push([]);
      used = 0;
    }
    pages[pages.length - 1]!.push(p);
    used += h;
  };
  for (const p of s.panels) {
    if (panelHeight(ctx, p, innerW) + 24 <= avail) {
      pushPanel(p);
      continue;
    }
    // Panneau trop long : découpe en morceaux qui tiennent sur une carte.
    let chunk: CardPanel = { title: p.title, rows: [], text: [] };
    const flush = () => {
      if ((chunk.rows?.length ?? 0) + (chunk.text?.length ?? 0)) pushPanel(chunk);
      chunk = { title: `${p.title} (suite)`, rows: [], text: [] };
    };
    for (const r of p.rows ?? []) {
      const trial = { ...chunk, rows: [...(chunk.rows ?? []), r] };
      if (panelHeight(ctx, trial, innerW) + 24 > avail) flush();
      chunk.rows!.push(r);
    }
    for (const t of p.text ?? []) {
      const trial = { ...chunk, text: [...(chunk.text ?? []), t] };
      if (panelHeight(ctx, trial, innerW) + 24 > avail) flush();
      chunk.text!.push(t);
    }
    flush();
  }
  return pages.filter((pg) => pg.length);
}

function drawHeaderHeight(ctx: Ctx, s: CardSpec): number {
  // Même calcul que drawHeader sans dessiner.
  ctx.font = f(54, 750);
  let y = CARD.pad + 134 + Math.min(2, wrap(ctx, s.title, CARD.w - 2 * CARD.pad).length) * 62;
  if (s.subtitle) {
    ctx.font = f(28);
    y += Math.min(2, wrap(ctx, s.subtitle, CARD.w - 2 * CARD.pad).length) * 40;
  }
  return y + 36;
}

/** Dessine toutes les cartes ; renvoie un canvas par page. Navigateur uniquement. */
export async function renderCards(s: CardSpec): Promise<HTMLCanvasElement[]> {
  try {
    await Promise.all([document.fonts.load(f(54, 750)), document.fonts.load(f(28)), document.fonts.load(f(30, 700))]);
  } catch {
    /* police système en repli */
  }
  const probe = document.createElement('canvas').getContext('2d');
  if (!probe) throw new Error('Canvas indisponible');
  const pages = paginate(probe, s);
  return pages.map((panels, i) => {
    const canvas = document.createElement('canvas');
    canvas.width = CARD.w;
    canvas.height = CARD.h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas indisponible');
    let y = drawHeader(ctx, s, i + 1, pages.length);
    let n = pages.slice(0, i).reduce((a, p) => a + p.length, 0);
    const innerW = CARD.w - 2 * CARD.pad - 64;
    for (const p of panels) {
      const h = panelHeight(ctx, p, innerW);
      drawPanel(ctx, p, ++n, y, h);
      y += h + 24;
    }
    drawFooter(ctx, s);
    return canvas;
  });
}

export function slugFile(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
}
