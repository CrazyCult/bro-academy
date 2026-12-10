import { tr } from '@/lib/tr';
import { getRenderLocale, setRenderLocale, type Locale } from '@/lib/i18n';
import { pageMeta } from '@/lib/seo';
import type { Metadata } from 'next';
import { LibraryList } from '@/components/content/LibraryList';
import { CategoryDot } from '@/components/ui/CategoryMark';
import { CATEGORIES, PLANNED_SHEETS, PUBLISHED_SHEETS, categoryLabel } from '@/lib/catalog';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  return pageMeta(locale, "fiches/", "Bibliothèque des fiches", "Fiches numérotées BRO Academy : progression, convois, or.");
}

export default async function LibraryPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = (await params).locale as Locale;
  setRenderLocale(locale);
  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-1">
        <div className="micro text-muted">{tr("Bibliothèque")}</div>
        <h1 className="h1 m-0">{tr("Fiches")}</h1>
        <p className="m-0 max-w-[68ch] text-muted">
          {PUBLISHED_SHEETS.length} fiches publiées, chacune avec ses calculateurs, ses sources et sa version de règles. Numéros stables : un lien vers une fiche ne change jamais.
        </p>
      </header>
      <LibraryList />
      {PLANNED_SHEETS.length === 0 ? (
        <p id="feuille-de-route" className="meta m-0 border-t border-line pt-6">{tr("La collection est complète : toutes les fiches prévues sont publiées. Les mises à jour de règles sont suivies dans le journal.")}</p>
      ) : (
      <section id="feuille-de-route" aria-labelledby="roadmap-h" className="scroll-mt-24 border-t border-line pt-6">
        <h2 id="roadmap-h" className="h2 m-0">{tr("Feuille de route")}</h2>
        <p className="meta mt-1 mb-4 max-w-[68ch]">
          {tr("Sujets prévus, sans date de livraison. Ils ne sont pas encore publiés : ni lien, ni résultat de recherche tant que leur contenu n’est pas vérifié.")}
        </p>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {CATEGORIES.map((c) => {
            const items = PLANNED_SHEETS.filter((s) => s.category === c.id);
            if (!items.length) return null;
            return (
              <div key={c.id} className="rounded-xl border border-line p-4">
                <h3 className="h3 m-0 mb-2 flex items-center gap-2"><CategoryDot id={c.id} />{categoryLabel(c.id)}</h3>
                <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
                  {items.map((s) => (
                    <li key={s.id} className="grid grid-cols-[2rem_minmax(0,1fr)_auto] gap-2 text-[13.5px]">
                      <span className="num text-muted">{s.id}</span>
                      <span>{tr(s.title)}<span className="meta block">{tr(s.summary)}</span></span>
                      <span className="tag">{s.phase}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>
      )}
    </div>
  );
}
