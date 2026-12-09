import { tr } from '@/lib/tr';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ToolRenderer } from '@/components/calculators/ToolRenderer';
import { getSheetById, sheetHref } from '@/lib/catalog';
import { LOCALES, setRenderLocale, type Locale } from '@/lib/i18n';
import { pageMeta } from '@/lib/seo';
import { PUBLISHED_TOOLS, getTool } from '@/lib/tools/registry';

export const dynamicParams = false;

export function generateStaticParams() {
  return LOCALES.flatMap((locale) => PUBLISHED_TOOLS.map((t) => ({ locale, slug: t.id })));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const locale = (await params).locale as Locale;
  const t = getTool(slug);
  if (!t) return {};
  return { ...pageMeta(locale, `calculateurs/${t.id}/`, t.title, t.benefit), title: `${tr(t.title, locale)} — ${tr('calculateur', locale)}` };
}

export default async function ToolPage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { slug } = await params;
  const locale = (await params).locale as Locale;
  setRenderLocale(locale);
  const tool = getTool(slug);
  if (!tool) notFound();
  const sheet = getSheetById(tool.sheetId);
  return (
    <div className="flex flex-col gap-5">
      <nav aria-label={tr("Fil d’Ariane")} className="meta">
        <Link href={`/${locale}/calculateurs/`} className="underline-offset-2 hover:underline">{tr("Calculateurs")}</Link>
        <span aria-hidden="true"> / </span>
        <span aria-current="page">{tr(tool.title)}</span>
      </nav>
      <header className="flex flex-col gap-1">
        <h1 className="h1 m-0">{tr(tool.title)}</h1>
        <p className="m-0 text-muted">
          {tr(tool.benefit)}.{' '}
          {sheet ? (
            <>
              {tr('Théorie et sources dans la')}{' '}
              <Link href={sheetHref(sheet, locale)} className="text-accent underline underline-offset-2">
                {tr('fiche')} {sheet.id} — {tr(sheet.title)}
              </Link>
              .
            </>
          ) : null}
        </p>
      </header>
      <ToolRenderer id={tool.id} context="standalone" syncUrl />
    </div>
  );
}
