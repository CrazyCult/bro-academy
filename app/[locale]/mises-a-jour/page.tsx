import { tr } from '@/lib/tr';
import { getRenderLocale, setRenderLocale, type Locale } from '@/lib/i18n';
import { pageMeta } from '@/lib/seo';
import type { Metadata } from 'next';
import Link from 'next/link';
import { CHANGELOG } from '@/content/changelog';
import { getSheetById, sheetHref } from '@/lib/catalog';
import { fmtDateIso } from '@/lib/formatting';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  return pageMeta(locale, "mises-a-jour/", "Mises à jour des règles");
}

export default async function Changes({ params }: { params: Promise<{ locale: string }> }) {
  const locale = (await params).locale as Locale;
  setRenderLocale(locale);
  return (
    <div className="flex max-w-[900px] flex-col gap-6">
      <header className="flex flex-col gap-1">
        <div className="micro text-muted">{tr("Référence")}</div>
        <h1 className="h1 m-0">{tr("Mises à jour")}</h1>
        <p className="m-0 text-muted">{tr("Changements de règles et fiches concernées. Pas de fil d’actualités : seulement ce qui modifie un calcul.")}</p>
      </header>
      <ol className="m-0 flex list-none flex-col gap-4 p-0">
        {CHANGELOG.map((c) => (
          <li key={c.date + c.ruleset} className="panel panel-pad">
            <div className="meta mb-1">{fmtDateIso(c.date)}{tr(" · référentiel ")}<span className="num">{c.ruleset}</span></div>
            <h2 className="h3 m-0 mb-2">{tr(c.title)}</h2>
            <ul className="m-0 mb-3 flex list-disc flex-col gap-1 pl-5 text-[14.5px]">
              {c.items.map((i) => <li key={i}>{tr(i)}</li>)}
            </ul>
            <div className="flex flex-wrap gap-2">
              {c.sheets.map((id) => {
                const s = getSheetById(id);
                return s ? <Link key={id} href={sheetHref(s, getRenderLocale())} className="btn btn-sm">{tr("Fiche ")}{s.id} — {tr(s.shortTitle)}</Link> : null;
              })}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
