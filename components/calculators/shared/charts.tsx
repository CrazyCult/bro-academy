'use client';

import { tr, trNode } from '@/lib/tr';
import { BarChart3, Table } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

/**
 * ChartPanel : chaque graphique a un titre, une unité et un tableau de remplacement (Partie B §7.3).
 */
export function ChartPanel({ title, unit, children, table }: { title: string; unit: string; children: ReactNode; table: ReactNode }) {
  const [asTable, setAsTable] = useState(false);
  const id = useId();
  return (
    <figure className="m-0 rounded-xl border border-line bg-input p-3" aria-labelledby={id}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <figcaption id={id} className="label">
          {tr(title)} <span className="meta font-normal">({tr(unit)})</span>
        </figcaption>
        <button type="button" className="btn btn-ghost btn-sm no-print" aria-pressed={asTable} onClick={() => setAsTable((v) => !v)}>
          {asTable ? <BarChart3 size={15} aria-hidden="true" /> : <Table size={15} aria-hidden="true" />}
          {asTable ? 'Graphique' : 'Tableau'}
        </button>
      </div>
      {asTable ? table : children}
    </figure>
  );
}

/* ---------- Barres horizontales (comparaisons) ---------- */

export type Bar = { label: ReactNode; value: number; display: string; highlight?: boolean; segments?: { value: number; color: string; label: string }[] };

export function BarList({ bars, max }: { bars: Bar[]; max?: number }) {
  const m = max ?? Math.max(...bars.map((b) => Math.abs(b.value)), 0);
  return (
    <ul className="m-0 flex list-none flex-col gap-2 p-0">
      {bars.map((b, k) => {
        const w = m > 0 ? (Math.max(0, b.value) / m) * 100 : 0;
        return (
          <li key={k} className="grid grid-cols-[minmax(0,9.5rem)_minmax(0,1fr)_auto] items-center gap-3 text-[13px] sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)_auto]">
            <span className="truncate" style={{ fontWeight: b.highlight ? 650 : 500 }}>
              {trNode(b.label)}
            </span>
            <span className="relative h-3.5 overflow-hidden rounded" style={{ background: 'var(--surface-raised)' }} aria-hidden="true">
              {b.segments ? (
                <span className="absolute inset-y-0 left-0 flex" style={{ width: `${w}%` }}>
                  {b.segments.map((s, i) => {
                    const total = b.segments!.reduce((a, x) => a + x.value, 0) || 1;
                    return <span key={i} title={s.label ? tr(s.label) : undefined} style={{ width: `${(s.value / total) * 100}%`, background: s.color }} />;
                  })}
                </span>
              ) : (
                <span
                  className="absolute inset-y-0 left-0 rounded"
                  style={{ width: `${w}%`, background: b.highlight ? 'var(--accent-solid)' : 'color-mix(in srgb, var(--accent-solid) 45%, var(--surface-raised))' }}
                />
              )}
            </span>
            <span className="num text-right font-semibold whitespace-nowrap">{b.display}</span>
          </li>
        );
      })}
    </ul>
  );
}

/* ---------- Courbe (coût cumulé, progression) ---------- */

export type Point = { x: number; y: number };

export function LineChart({
  points, xLabel, yLabel, formatX, formatY, height = 180, marker,
}: {
  points: Point[];
  xLabel: string;
  yLabel: string;
  formatX: (n: number) => string;
  formatY: (n: number) => string;
  height?: number;
  marker?: Point | null;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  const pad = { l: w < 420 ? 44 : 58, r: 12, t: 10, b: 34 };
  const iw = Math.max(0, w - pad.l - pad.r);
  const ih = height - pad.t - pad.b;
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  const y1 = Math.max(...ys, 0);
  const sx = (x: number) => pad.l + (x1 === x0 ? 0 : ((x - x0) / (x1 - x0)) * iw);
  const sy = (y: number) => pad.t + ih - (y1 === 0 ? 0 : (y / y1) * ih);
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join('');
  const ticksY = [0, 0.5, 1].map((f) => f * y1);
  const nX = w < 420 ? 3 : 5;
  const ticksX = Array.from({ length: nX }, (_, i) => Math.round(x0 + ((x1 - x0) * i) / (nX - 1)));

  return (
    <div ref={ref} style={{ height }} className="w-full">
      {w > 0 && points.length > 1 ? (
        <svg width={w} height={height} role="img" aria-label={`${tr(yLabel)} — ${tr(xLabel)}`}>
          {ticksY.map((t, i) => (
            <g key={i}>
              <line x1={pad.l} x2={pad.l + iw} y1={sy(t)} y2={sy(t)} stroke="var(--border)" strokeDasharray={i === 0 ? undefined : '3 4'} />
              <text x={pad.l - 6} y={sy(t) + 4} textAnchor="end" fontSize="11" fill="var(--muted)" className="num">
                {formatY(t)}
              </text>
            </g>
          ))}
          {[...new Set(ticksX)].map((t) => (
            <text key={t} x={sx(t)} y={height - 16} textAnchor="middle" fontSize="11" fill="var(--muted)" className="num">
              {formatX(t)}
            </text>
          ))}
          <text x={pad.l + iw / 2} y={height - 2} textAnchor="middle" fontSize="11" fill="var(--muted)">
            {xLabel}
          </text>
          <path d={`${path}L${sx(x1)},${sy(0)}L${sx(x0)},${sy(0)}Z`} fill="color-mix(in srgb, var(--accent-solid) 14%, transparent)" />
          <path d={path} fill="none" stroke="var(--accent)" strokeWidth="2" />
          {marker ? <circle cx={sx(marker.x)} cy={sy(marker.y)} r="4" fill="var(--accent-solid)" stroke="var(--surface)" strokeWidth="2" /> : null}
        </svg>
      ) : null}
    </div>
  );
}
