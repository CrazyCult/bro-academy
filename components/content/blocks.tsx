import { tr, trNode } from '@/lib/tr';
import { AlertTriangle, ChevronDown, Lightbulb } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { fmtDateIso } from '@/lib/formatting';
import { getSheetById, sheetHref, type PublishedSheet } from '@/lib/catalog';
import { activeRuleset as rs, listRulesByStatus } from '@/lib/rules/registry';
import { SOURCES } from '@/lib/rules/sources';
import type { SourceId } from '@/lib/rules/types';
import type { Fact } from '@/lib/sheets/facts';
import { CategoryDot } from '@/components/ui/CategoryMark';

/* ---------- Gabarit de fiche (Partie B §6) ---------- */

export function KeyFacts({ facts }: { facts: Fact[] }) {
  return (
    <dl className="m-0 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line lg:grid-cols-4" style={{ background: 'var(--border)' }}>
      {facts.map((f) => (
        <div key={tr(f.label)} className="bg-surface px-4 py-3">
          <dt className="sr-only">{tr(f.label)}</dt>
          <dd className="m-0">
            <span className="num text-[22px] leading-7 font-bold" style={{ color: "var(--accent)" }}>{tr(f.value)}</span>
            <span className="ml-1.5 text-[13px] font-semibold text-muted">{tr(f.unit)}</span>
            <span className="meta mt-0.5 block">{tr(f.label)}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Sections repliées par défaut sur toutes les fiches (menu déroulant), pour alléger la lecture. */
const FOLDED_SECTIONS = new Set(['comprendre']);

export function Section({ id, title, children, kicker }: { id: string; title: string; children: ReactNode; kicker?: string }) {
  if (FOLDED_SECTIONS.has(id)) {
    return (
      <section id={id} aria-labelledby={`${id}-h`} className="scroll-mt-24 border-t border-line pt-6">
        <details className="fold" data-fold={id}>
          <summary>
            <span className="min-w-0 flex-1">
              {kicker ? <span className="micro mb-1 block text-muted">{kicker}</span> : null}
              <h2 id={`${id}-h`} className="h2 m-0">{title}</h2>
            </span>
            <ChevronDown className="chev shrink-0 text-muted" size={22} aria-hidden="true" />
          </summary>
          <div className="prose-lab pt-4">{children}</div>
        </details>
      </section>
    );
  }
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="scroll-mt-24 border-t border-line pt-6">
      {kicker ? <div className="micro mb-1 text-muted">{kicker}</div> : null}
      <h2 id={`${id}-h`} className="h2 m-0 mb-4">{title}</h2>
      <div className="prose-lab">{children}</div>
    </section>
  );
}

/** Conseil communautaire, distinct d'une règle officielle (Partie A §5.5). */
export function Advice({ title = 'Conseil BRO', children }: { title?: string; children: ReactNode }) {
  return (
    <aside className="my-4 rounded-xl border px-4 py-3" style={{ borderColor: 'color-mix(in srgb, var(--accent) 40%, transparent)', background: 'var(--accent-bg)' }}>
      <div className="mb-1 flex items-center gap-2 text-[13px] font-semibold" style={{ color: 'var(--accent)' }}>
        <Lightbulb size={16} aria-hidden="true" />
        {trNode(title)} · {tr('conseil, pas une règle du jeu')}
      </div>
      <div className="text-[14.5px] [&>p:last-child]:mb-0">{children}</div>
    </aside>
  );
}

export function Caution({ title, children }: { title: string; children: ReactNode }) {
  return (
    <aside className="my-4 rounded-xl border px-4 py-3" style={{ borderColor: 'color-mix(in srgb, var(--warning) 45%, transparent)', background: 'var(--warning-bg)' }}>
      <div className="mb-1 flex items-center gap-2 text-[13px] font-semibold" style={{ color: 'var(--warning)' }}>
        <AlertTriangle size={16} aria-hidden="true" />
        {title}
      </div>
      <div className="text-[14.5px] [&>p:last-child]:mb-0">{children}</div>
    </aside>
  );
}

export function Faq({ items }: { items: { q: string; a: ReactNode }[] }) {
  return (
    <div className="flex flex-col gap-2">
      {items.map((it) => (
        <details key={it.q} className="disclosure rounded-xl border border-line bg-surface px-4">
          <summary>
            <span className="flex-1">{it.q}</span>
          </summary>
          <div className="pb-3 text-[14.5px]">{it.a}</div>
        </details>
      ))}
    </div>
  );
}

export function Formula({ children }: { children: string }) {
  return <pre className="formula my-3">{children}</pre>;
}

export function Card({ title, children, mark }: { title: string; children: ReactNode; mark?: string }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-4">
      <div className="mb-1 flex items-center justify-between gap-2">
        <h3 className="h3 m-0">{title}</h3>
        {mark ? <span className="tag">{mark}</span> : null}
      </div>
      <div className="text-[14px] text-muted [&>p:last-child]:mb-0">{children}</div>
    </div>
  );
}

export function CardGrid({ children }: { children: ReactNode }) {
  return <div className="not-prose my-4 grid max-w-none gap-3 sm:grid-cols-2">{children}</div>;
}

/* ---------- Sources et fiches liées ---------- */

export function SourceList({ sourceIds, sheet }: { sourceIds: SourceId[]; sheet: PublishedSheet }) {
  // Règles encore ouvertes (à confirmer ou en conflit) qui reposent sur une source de la fiche.
  const notes = listRulesByStatus(rs, ['provisional', 'conflict', 'unknown']).map((x) => x.rule).filter((r) => r.note && r.sourceIds.some((s) => sourceIds.includes(s))) as { note: string; status: string }[];
  return (
    <div className="flex flex-col gap-3">
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {sourceIds.map((id) => (
          <li key={id} className="flex flex-wrap items-baseline gap-x-3 text-[14px]">
            <a href={SOURCES[id].url} className="font-semibold text-accent underline underline-offset-2" rel="noopener noreferrer">
              {SOURCES[id].title}
            </a>
            <span className="meta">{tr(SOURCES[id].usage)}{tr(" · Parlamentum Book")}</span>
          </li>
        ))}
      </ul>
      <p className="meta m-0">
        {tr('Consultées le')} {fmtDateIso(sheet.reviewedAt)}{tr(" · référentiel ")}<span className="num">{sheet.ruleset}</span> ({tr(rs.gameVersion)}). {tr('Les anciennes infographies ne font pas foi.')}
      </p>
      {notes.length ? (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {notes.map((n) => (
            <li key={n.note} className="flex gap-2 text-[13.5px]">
              <span className="tag flex-none" style={{ color: n.status === 'conflict' ? 'var(--danger)' : 'var(--warning)' }}>
                {n.status === "conflict" ? tr("Divergence") : tr("À confirmer")}
              </span>
              <span>{tr(n.note)}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export function RelatedSheets({ ids }: { ids: string[] }) {
  const sheets = ids.map((id) => getSheetById(id)).filter((s): s is PublishedSheet => Boolean(s));
  if (!sheets.length) return null;
  return (
    <ul className="m-0 grid list-none gap-2 p-0 sm:grid-cols-2">
      {sheets.map((s) => (
        <li key={s.id}>
          <Link href={sheetHref(s)} className="flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3 no-underline hover:bg-raised">
            <span className="num text-[15px] font-bold" style={{ color: 'var(--accent)' }}>{s.id}</span>
            <CategoryDot id={s.category} />
            <span className="min-w-0">
              <span className="block text-[14.5px] font-semibold">{tr(s.title)}</span>
              <span className="meta block truncate">{tr(s.summary)}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
