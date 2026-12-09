import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { KeyFacts, RelatedSheets, Section, SourceList } from '@/components/content/blocks';
import { SheetActions } from '@/components/content/SheetActions';
import { SheetToolZone } from '@/components/content/SheetToolZone';
import { CategoryTag } from '@/components/ui/CategoryMark';
import { SHEET_BODIES } from '@/content';
import { PUBLISHED_SHEETS, categoryLabel, getSheetBySlug, sheetHref } from '@/lib/catalog';
import { fmtDateIso } from '@/lib/formatting';
import { LOCALES } from '@/lib/i18n';
import { activeRuleset as rs } from '@/lib/rules/registry';
import { SOURCES } from '@/lib/rules/sources';
import { sheetFacts } from '@/lib/sheets/facts';
import { toolsForSheet } from '@/lib/tools/registry';

export const dynamicParams = false;

export function generateStaticParams() {
  return LOCALES.flatMap((locale) => PUBLISHED_SHEETS.filter((s) => SHEET_BODIES[locale]?.[s.id]).map((s) => ({ locale, slug: s.slug })));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const s = getSheetBySlug(slug);
  if (!s) return {};
  return {
    title: `Fiche ${s.id} — ${s.title}`,
    description: s.summary,
    alternates: { canonical: sheetHref(s) },
    openGraph: { title: `Fiche ${s.id} — ${s.title} · BRO Academy`, description: s.summary },
  };
}

export default async function SheetPage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  const sheet = getSheetBySlug(slug);
  const Body = sheet ? SHEET_BODIES[locale]?.[sheet.id] : undefined;
  if (!sheet || !Body) notFound();
  const tools = toolsForSheet(sheet.id);
  const facts = sheetFacts(rs, sheet.id);
  const outdated = sheet.ruleset !== rs.id || sheet.status === 'outdated';
  const discord = [
    `**BRO Academy · FICHE ${sheet.id} — ${sheet.title}** (${rs.label})`,
    ...facts.map((f) => `• ${f.value} ${f.unit} — ${f.label}`),
    `Calculateurs : ${tools.map((t) => t.title).join(', ')}`,
    `{URL}`,
    `Guide communautaire non officiel · référentiel ${rs.gameVersion}`,
  ].join('\n');

  const anchors = [
    ...(tools.length ? [{ id: 'simuler', label: 'Simuler' }] : []),
    { id: 'comprendre', label: 'Comprendre' },
    { id: 'exemples', label: 'Exemples' },
    { id: 'sources', label: 'Sources' },
  ];

  return (
    <article className="flex flex-col gap-6" data-sheet={sheet.id}>
      <header className="flex flex-col gap-4">
        <nav aria-label="Fil d’Ariane" className="meta">
          <Link href="/fr/fiches/" className="underline-offset-2 hover:underline">Bibliothèque</Link>
          <span aria-hidden="true"> / </span>
          <Link href={`/fr/fiches/?category=${sheet.category}`} className="underline-offset-2 hover:underline">{categoryLabel(sheet.category)}</Link>
          <span aria-hidden="true"> / </span>
          <span aria-current="page">Fiche {sheet.id}</span>
        </nav>
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="flex min-w-0 flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="micro num" style={{ color: 'var(--accent)' }}>Fiche {sheet.id}</span>
              <CategoryTag id={sheet.category} />
              <span className="tag num">{rs.label}</span>
              <span className="meta">Vérifiée le {fmtDateIso(sheet.reviewedAt)}</span>
            </div>
            <h1 className="h1 m-0">{sheet.title}</h1>
            <p className="m-0 max-w-[68ch] text-[16px] text-muted">{sheet.subtitle}</p>
          </div>
          <SheetActions
            discordText={discord}
            path={sheetHref(sheet)}
            sheetId={sheet.id}
            title={sheet.title}
            card={{
              sheetLabel: `FICHE ${sheet.id}`,
              version: rs.label,
              kicker: categoryLabel(sheet.category),
              title: sheet.title,
              subtitle: sheet.subtitle,
              panels: [
                { title: 'Repères clés', rows: facts.map((f) => ({ label: f.label, value: `${f.value} ${f.unit}` })) },
                { title: 'Calculateurs', text: tools.map((t) => `${t.title} : ${t.benefit}.`) },
                { title: 'À retenir', text: [sheet.summary] },
              ],
              sources: sheet.sourceIds.map((id) => SOURCES[id].title).join(', ') + ' — Parlamentum Book',
            }}
          />
        </div>
        {outdated ? (
          <div className="rounded-lg border px-3 py-2 text-[14px]" style={{ borderColor: 'var(--warning)', background: 'var(--warning-bg)' }}>
            Fiche rédigée pour le référentiel {sheet.ruleset} : certaines valeurs peuvent avoir changé depuis {rs.label}.
          </div>
        ) : null}
        <KeyFacts facts={facts} />
        <nav aria-label="Sections de la fiche" className="no-print scroll-x flex gap-1 border-b border-line">
          {anchors.map((a, k) => (
            <a key={a.id} href={`#${a.id}`} className="px-3 py-2.5 text-[14px] font-semibold no-underline" style={{ color: k === 0 ? 'var(--text)' : 'var(--muted)', boxShadow: k === 0 ? 'inset 0 -2px 0 var(--accent)' : undefined }}>
              {a.label}
            </a>
          ))}
        </nav>
      </header>

      {tools.length ? (
        <section id="simuler" aria-label="Simuler" className="scroll-mt-24">
          <SheetToolZone tools={tools} />
        </section>
      ) : null}

      <Body />

      {sheet.related.length ? (
        <Section id="liees" title="Fiches liées" kicker="Aller plus loin">
          <RelatedSheets ids={sheet.related} />
        </Section>
      ) : null}

      <Section id="sources" title="Sources et version" kicker="Sources">
        <SourceList sourceIds={sheet.sourceIds} sheet={sheet} />
      </Section>
    </article>
  );
}
