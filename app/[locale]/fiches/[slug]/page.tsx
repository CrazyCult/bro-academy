import { tr } from '@/lib/tr';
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
import { LOCALES, setRenderLocale, type Locale } from '@/lib/i18n';
import { pageMeta } from '@/lib/seo';
import { activeRuleset as rs } from '@/lib/rules/registry';
import { SOURCES } from '@/lib/rules/sources';
import { sheetFacts } from '@/lib/sheets/facts';
import { toolsForSheet } from '@/lib/tools/registry';

export const dynamicParams = false;

export function generateStaticParams() {
  return LOCALES.flatMap((locale) => PUBLISHED_SHEETS.filter((s) => SHEET_BODIES[locale]?.[s.id]).map((s) => ({ locale, slug: s.slug })));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const locale = (await params).locale as Locale;
  const s = getSheetBySlug(slug);
  if (!s) return {};
  const title = `${tr('Fiche', locale)} ${s.id} — ${tr(s.title, locale)}`;
  const m = pageMeta(locale, `fiches/${s.slug}/`, s.title, s.summary);
  return { ...m, title, openGraph: { ...m.openGraph, title: `${title} · BRO Academy`, description: tr(s.summary, locale) } };
}

export default async function SheetPage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { slug } = await params;
  const locale = (await params).locale as Locale;
  setRenderLocale(locale);
  const sheet = getSheetBySlug(slug);
  const Body = sheet ? SHEET_BODIES[locale]?.[sheet.id] : undefined;
  if (!sheet || !Body) notFound();
  const tools = toolsForSheet(sheet.id);
  const facts = sheetFacts(rs, sheet.id);
  const outdated = sheet.ruleset !== rs.id || sheet.status === 'outdated';
  const discord = [
    `**BRO Academy · ${tr('FICHE')} ${sheet.id} — ${tr(sheet.title)}** (${tr(rs.label)})`,
    ...facts.map((f) => `• ${tr(f.value)} ${tr(f.unit)} — ${tr(f.label)}`),
    `${tr('Calculateurs')} : ${tools.map((t) => tr(t.title)).join(', ')}`,
    `{URL}`,
    `${tr('Guide communautaire non officiel')} · ${tr('référentiel')} ${tr(rs.gameVersion)}`,
  ].join('\n');

  const anchors = [
    ...(tools.length ? [{ id: 'simuler', label: tr('Simuler') }] : []),
    { id: 'comprendre', label: tr('Comprendre') },
    { id: 'exemples', label: tr('Exemples') },
    { id: 'sources', label: tr('Sources') },
  ];

  return (
    <article className="flex flex-col gap-6" data-sheet={sheet.id}>
      <header className="flex flex-col gap-4">
        <nav aria-label={tr("Fil d’Ariane")} className="meta">
          <Link href={`/${locale}/fiches/`} className="underline-offset-2 hover:underline">{tr("Bibliothèque")}</Link>
          <span aria-hidden="true"> / </span>
          <Link href={`/${locale}/fiches/?category=${sheet.category}`} className="underline-offset-2 hover:underline">{tr(categoryLabel(sheet.category))}</Link>
          <span aria-hidden="true"> / </span>
          <span aria-current="page">{tr('Fiche')} {sheet.id}</span>
        </nav>
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="flex min-w-0 flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="micro num" style={{ color: 'var(--accent)' }}>{tr('Fiche')} {sheet.id}</span>
              <CategoryTag id={sheet.category} />
              <span className="tag num">{tr(rs.label)}</span>
              <span className="meta">{tr('Vérifiée le')} {fmtDateIso(sheet.reviewedAt)}</span>
            </div>
            <h1 className="h1 m-0">{tr(sheet.title)}</h1>
            <p className="m-0 max-w-[68ch] text-[16px] text-muted">{tr(sheet.subtitle)}</p>
          </div>
          <SheetActions
            discordText={discord}
            path={sheetHref(sheet, locale)}
            sheetId={sheet.id}
            title={tr(sheet.title)}
            card={{
              sheetLabel: `${tr('FICHE')} ${sheet.id}`,
              version: rs.label,
              kicker: tr(categoryLabel(sheet.category)),
              title: tr(sheet.title),
              subtitle: tr(sheet.subtitle),
              panels: [
                { title: tr('Repères clés'), rows: facts.map((f) => ({ label: tr(f.label), value: `${tr(f.value)} ${tr(f.unit)}` })) },
                { title: tr('Calculateurs'), text: tools.map((t) => `${tr(t.title)} : ${tr(t.benefit)}.`) },
                { title: tr('À retenir'), text: [tr(sheet.summary)] },
              ],
              sources: sheet.sourceIds.map((id) => SOURCES[id].title).join(', ') + ' — Parlamentum Book',
            }}
          />
        </div>
        {outdated ? (
          <div className="rounded-lg border px-3 py-2 text-[14px]" style={{ borderColor: 'var(--warning)', background: 'var(--warning-bg)' }}>
            {tr('Fiche rédigée pour le référentiel')} {sheet.ruleset} : {tr('certaines valeurs peuvent avoir changé depuis')} {tr(rs.label)}.
          </div>
        ) : null}
        <KeyFacts facts={facts} />
        <nav aria-label={tr("Sections de la fiche")} className="no-print scroll-x flex gap-1 border-b border-line">
          {anchors.map((a, k) => (
            <a key={a.id} href={`#${a.id}`} className="px-3 py-2.5 text-[14px] font-semibold no-underline" style={{ color: k === 0 ? 'var(--text)' : 'var(--muted)', boxShadow: k === 0 ? 'inset 0 -2px 0 var(--accent)' : undefined }}>
              {tr(a.label)}
            </a>
          ))}
        </nav>
      </header>

      {tools.length ? (
        <section id="simuler" aria-label={tr("Simuler")} className="scroll-mt-24">
          <SheetToolZone tools={tools} />
        </section>
      ) : null}

      <Body />

      {sheet.related.length ? (
        <Section id="liees" title={tr("Fiches liées")} kicker={tr("Aller plus loin")}>
          <RelatedSheets ids={sheet.related} />
        </Section>
      ) : null}

      <Section id="sources" title={tr("Sources et version")} kicker={tr("Sources")}>
        <SourceList sourceIds={sheet.sourceIds} sheet={sheet} />
      </Section>
    </article>
  );
}
