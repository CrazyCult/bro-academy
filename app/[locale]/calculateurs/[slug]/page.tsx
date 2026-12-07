import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ToolRenderer } from '@/components/calculators/ToolRenderer';
import { getSheetById, sheetHref } from '@/lib/catalog';
import { LOCALES } from '@/lib/i18n';
import { PUBLISHED_TOOLS, getTool } from '@/lib/tools/registry';

export const dynamicParams = false;

export function generateStaticParams() {
  return LOCALES.flatMap((locale) => PUBLISHED_TOOLS.map((t) => ({ locale, slug: t.id })));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const t = getTool(slug);
  if (!t) return {};
  return { title: `${t.title} — calculateur`, description: t.benefit, alternates: { canonical: `/fr/calculateurs/${t.id}/` } };
}

export default async function ToolPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const tool = getTool(slug);
  if (!tool) notFound();
  const sheet = getSheetById(tool.sheetId);
  return (
    <div className="flex flex-col gap-5">
      <nav aria-label="Fil d’Ariane" className="meta">
        <Link href="/fr/calculateurs/" className="underline-offset-2 hover:underline">Calculateurs</Link>
        <span aria-hidden="true"> / </span>
        <span aria-current="page">{tool.title}</span>
      </nav>
      <header className="flex flex-col gap-1">
        <h1 className="h1 m-0">{tool.title}</h1>
        <p className="m-0 text-muted">
          {tool.benefit}.{' '}
          {sheet ? (
            <>
              Théorie et sources dans la{' '}
              <Link href={sheetHref(sheet)} className="text-accent underline underline-offset-2">
                fiche {sheet.id} — {sheet.title}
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
