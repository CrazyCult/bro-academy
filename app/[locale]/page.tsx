import { tr } from '@/lib/tr';
import { getRenderLocale, setRenderLocale, type Locale } from '@/lib/i18n';
import { pageMeta } from '@/lib/seo';
import { ArrowRight, BookOpen, Calculator, GitCompareArrows } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ToolCard } from '@/components/content/cards';
import { SheetListItem } from '@/components/content/cards';
import { SearchButton } from '@/components/layout/SearchDialog';
import { CategoryDot } from '@/components/ui/CategoryMark';
import { CHANGELOG } from '@/content/changelog';
import { CATEGORIES, PUBLISHED_SHEETS, getSheetById, sheetHref } from '@/lib/catalog';
import { fmtDateIso } from '@/lib/formatting';
import { activeRuleset as rs } from '@/lib/rules/registry';
import { scenarioHref } from '@/lib/scenario';
import { PUBLISHED_TOOLS, getTool, toolHref } from '@/lib/tools/registry';
import { TRAINING_DEFAULTS } from '@/components/calculators/training/defaults';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  return pageMeta(locale, "", "BRO Academy — Laboratoire");
}

const FEATURED = ['entrainement', 'convoi', 'budget-or', 'xp-niveau', 'stockage', 'financer-objectif'];

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const locale = (await params).locale as Locale;
  setRenderLocale(locale);
  const featured = FEATURED.map((id) => getTool(id)).filter((t) => t !== undefined);
  const cats = CATEGORIES.filter((c) => PUBLISHED_SHEETS.some((s) => s.category === c.id));
  const compareHref = scenarioHref(toolHref('entrainement', getRenderLocale()), 'entrainement', rs.id, { ...TRAINING_DEFAULTS, education: 25 }, { ...TRAINING_DEFAULTS, education: 50 });
  const start = getSheetById('01');
  const doors = [
    { icon: BookOpen, title: 'Explorer', text: 'Une question, un sujet, un numéro', href: `/${getRenderLocale()}/fiches/` },
    { icon: Calculator, title: 'Calculer', text: `${PUBLISHED_TOOLS.length} outils prêts à l’emploi`, href: `/${getRenderLocale()}/calculateurs/` },
    { icon: GitCompareArrows, title: 'Comparer', text: 'Éducation 25 contre 50, côte à côte', href: compareHref },
  ];

  return (
    <div className="flex flex-col gap-9">
      <section aria-labelledby="hero-h" className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:items-end">
        <div className="flex flex-col gap-1.5">
          <div className="micro text-muted">{tr("BRO Academy / Laboratoire")}</div>
          <h1 id="hero-h" className="h1 m-0">{tr("Comprends les mécaniques. Teste tes stratégies.")}</h1>
          <p className="m-0 text-muted">{tr("Guide communautaire non officiel pour Parlamentum · référentiel ")}{tr(rs.label)}.</p>
        </div>
        <div className="flex flex-col gap-2">
          <SearchButton variant="hero" />
          <ul className="m-0 grid list-none grid-cols-3 gap-2 p-0">
            {doors.map((d) => (
              <li key={tr(d.title)}>
                <Link href={d.href} className="flex h-full items-start gap-2 rounded-lg border border-line bg-surface px-2.5 py-2 no-underline hover:bg-raised">
                  <d.icon size={16} aria-hidden="true" className="mt-0.5 flex-none" style={{ color: 'var(--accent)' }} />
                  <span className="min-w-0">
                    <span className="block text-[13.5px] font-semibold">{tr(d.title)}</span>
                    <span className="meta hidden sm:block">{tr(d.text)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="tools-h">
        <div className="mb-3 flex items-end justify-between gap-3">
          <h2 id="tools-h" className="micro m-0 text-muted">{tr("Que veux-tu calculer ?")}</h2>
          <Link href={`/${getRenderLocale()}/calculateurs/`} className="text-[13.5px] font-semibold text-accent underline-offset-2 hover:underline">
            {tr('Tous les calculateurs')} ({PUBLISHED_TOOLS.length})
          </Link>
        </div>
        <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2 xl:grid-cols-3">
          {featured.map((t) => <li key={t.id}><ToolCard tool={t} /></li>)}
        </ul>
      </section>

      <section aria-labelledby="lib-h">
        <div className="mb-3 flex items-end justify-between gap-3">
          <h2 id="lib-h" className="micro m-0 text-muted">{tr("Bibliothèque")}</h2>
          <Link href={`/${getRenderLocale()}/fiches/`} className="text-[13.5px] font-semibold text-accent underline-offset-2 hover:underline">{tr("Voir tout")}</Link>
        </div>
        <div className="scroll-x mb-3 flex gap-1.5">
          <Link href={`/${getRenderLocale()}/fiches/`} className="btn btn-sm flex-none" style={{ borderColor: 'var(--accent)', background: 'var(--accent-bg)' }}>{tr("Toutes")}</Link>
          {cats.map((c) => (
            <Link key={c.id} href={`/${getRenderLocale()}/fiches/?category=${c.id}`} className="btn btn-sm flex-none"><CategoryDot id={c.id} />{tr(c.label)}</Link>
          ))}
        </div>
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {PUBLISHED_SHEETS.map((s) => <li key={s.id}><SheetListItem sheet={s} /></li>)}
        </ul>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section aria-labelledby="start-h" className="panel panel-pad">
          <h2 id="start-h" className="micro m-0 mb-3 text-muted">{tr("Commencer ici")}</h2>
          <ol className="m-0 flex list-none flex-col gap-2 p-0">
            <li><Link href={`/${getRenderLocale()}/debuter/`} className="flex items-center justify-between gap-2 text-[14.5px] font-semibold no-underline hover:underline">{tr("Parcours du nouveau joueur")} <ArrowRight size={15} aria-hidden="true" /></Link></li>
            {start ? <li><Link href={sheetHref(start, getRenderLocale())} className="flex items-center justify-between gap-2 text-[14.5px] no-underline hover:underline">{tr("Fiche ")}{start.id} — {tr(start.title)} <ArrowRight size={15} aria-hidden="true" /></Link></li> : null}
            <li><Link href={toolHref('budget-or', getRenderLocale())} className="flex items-center justify-between gap-2 text-[14.5px] no-underline hover:underline">{tr("Estimer ses revenus de la semaine")} <ArrowRight size={15} aria-hidden="true" /></Link></li>
          </ol>
        </section>
        <section aria-labelledby="chg-h" className="panel panel-pad">
          <h2 id="chg-h" className="micro m-0 mb-3 text-muted">{tr("Dernières modifications")}</h2>
          {CHANGELOG.slice(0, 1).map((c) => (
            <div key={c.date}>
              <p className="m-0 text-[14.5px] font-semibold">{tr(c.title)}</p>
              <p className="meta m-0 mb-2">{fmtDateIso(c.date)}{tr(" · fiches ")}{c.sheets.join(', ')}</p>
              <ul className="m-0 flex list-disc flex-col gap-1 pl-5 text-[13.5px]">
                {c.items.slice(1, 4).map((i) => <li key={i}>{tr(i)}</li>)}
              </ul>
              <Link href={`/${getRenderLocale()}/mises-a-jour/`} className="mt-2 inline-block text-[13.5px] font-semibold text-accent underline-offset-2 hover:underline">{tr("Journal complet")}</Link>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
