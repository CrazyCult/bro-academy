'use client';

import { tr, trNode } from '@/lib/tr';
import { AlertTriangle, ChevronRight, Info, OctagonAlert } from 'lucide-react';
import type { ReactNode } from 'react';

export type Tone = 'neutral' | 'positive' | 'warning' | 'danger' | 'accent';

const TONE: Record<Tone, string> = {
  neutral: 'var(--text)',
  positive: 'var(--positive)',
  warning: 'var(--warning)',
  danger: 'var(--danger)',
  accent: 'var(--accent)',
};

/* ---------- ResultMetric ---------- */

export function ResultMetric({
  label, value, unit, sub, tone = 'neutral', size = 'secondary', testId,
}: {
  label: string;
  /** Valeur déjà formatée, ou null si inconnue (affiche « — »). */
  value: string | null;
  unit?: string;
  sub?: ReactNode;
  tone?: Tone;
  size?: 'primary' | 'secondary' | 'small';
  testId?: string;
}) {
  const cls = size === 'primary' ? 'result-primary' : size === 'secondary' ? 'result-secondary' : 'text-[17px] font-[680] num leading-6';
  return (
    <div className="min-w-0" data-testid={testId}>
      <div className="label text-muted">{tr(label)}</div>
      <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2">
        <span className={cls} style={{ color: value === null ? 'var(--muted)' : TONE[tone] }}>
          {value === null ? '—' : tr(value)}
        </span>
        {unit && value !== null ? <span className="text-[14px] font-semibold text-muted">{tr(unit)}</span> : null}
      </div>
      {sub ? <div className="meta mt-0.5">{trNode(sub)}</div> : null}
    </div>
  );
}

export function MetricGrid({ children, cols = 3 }: { children: ReactNode; cols?: 2 | 3 | 4 }) {
  const c = cols === 4 ? 'sm:grid-cols-2 lg:grid-cols-4' : cols === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-3';
  return <div className={`grid grid-cols-2 gap-x-5 gap-y-4 ${c}`}>{children}</div>;
}

/* ---------- Notices (RuleNotice) ---------- */

export function Notice({ tone = 'info', title, children }: { tone?: 'info' | 'warning' | 'danger'; title?: string; children: ReactNode }) {
  const Icon = tone === 'info' ? Info : tone === 'warning' ? AlertTriangle : OctagonAlert;
  const color = tone === 'info' ? 'var(--info)' : tone === 'warning' ? 'var(--warning)' : 'var(--danger)';
  const bg = tone === 'info' ? 'var(--info-bg)' : tone === 'warning' ? 'var(--warning-bg)' : 'var(--danger-bg)';
  return (
    <div
      className="flex gap-3 rounded-lg border px-3 py-2.5 text-[13.5px] leading-[20px]"
      style={{ borderColor: `color-mix(in srgb, ${color} 45%, transparent)`, background: bg }}
      role={tone === 'danger' ? 'alert' : undefined}
    >
      <Icon size={16} aria-hidden="true" className="mt-0.5 flex-none" style={{ color }} />
      <div className="min-w-0">
        {title ? <div className="font-semibold">{tr(title)}</div> : null}
        <div>{trNode(children)}</div>
      </div>
    </div>
  );
}

/* ---------- Disclosure générique ---------- */

export function Disclosure({ title, children, open = false, meta }: { title: string; children: ReactNode; open?: boolean; meta?: ReactNode }) {
  return (
    <details className="disclosure border-t border-line" open={open || undefined}>
      <summary>
        <ChevronRight size={16} aria-hidden="true" className="chev text-muted" />
        <span className="flex-1">{tr(title)}</span>
        {meta ? <span className="meta">{trNode(meta)}</span> : null}
      </summary>
      <div className="pb-4">{children}</div>
    </details>
  );
}

/* ---------- ResultBreakdown : tableau libellé / valeur ---------- */

export type BreakdownRow = { label: ReactNode; value: string | null; unit?: string; note?: ReactNode; strong?: boolean; tone?: Tone };

export function ResultBreakdown({ rows, caption }: { rows: BreakdownRow[]; caption?: string }) {
  return (
    <div className="scroll-x">
      <table className="tbl">
        {caption ? <caption className="sr-only">{tr(caption)}</caption> : null}
        <tbody>
          {rows.map((r, k) => (
            <tr key={k}>
              <td style={{ fontWeight: r.strong ? 650 : undefined }}>
                {trNode(r.label)}
                {r.note ? <div className="meta">{trNode(r.note)}</div> : null}
              </td>
              <td className="n" style={{ fontWeight: r.strong ? 680 : 560, color: r.value === null ? 'var(--muted)' : r.tone ? TONE[r.tone] : undefined }}>
                {r.value ?? '—'}
                {r.unit && r.value !== null ? <span className="ml-1 text-[12px] font-medium text-muted">{tr(r.unit)}</span> : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ---------- FormulaDisclosure ---------- */

export function FormulaDisclosure({ formula, assumptions, warnings }: { formula?: string; assumptions: string[]; warnings?: string[] }) {
  return (
    <Disclosure title={tr("Formules et hypothèses")} meta={`${assumptions.length} hypothèse${assumptions.length > 1 ? 's' : ''}`}>
      {formula ? <pre className="formula mb-3">{formula.split('\n').map((l) => tr(l)).join('\n')}</pre> : null}
      <ul className="m-0 flex list-disc flex-col gap-1 pl-5 text-[13.5px]">
        {assumptions.map((a) => (
          <li key={a}>{tr(a)}</li>
        ))}
      </ul>
      {warnings && warnings.length ? (
        <ul className="mt-3 flex list-none flex-col gap-2 p-0">
          {warnings.map((w) => (
            <li key={w}>
              <Notice tone="warning">{tr(w)}</Notice>
            </li>
          ))}
        </ul>
      ) : null}
    </Disclosure>
  );
}
