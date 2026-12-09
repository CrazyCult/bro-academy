import { tr } from '@/lib/tr';
import { getRenderLocale, setRenderLocale, type Locale } from '@/lib/i18n';
import { pageMeta } from '@/lib/seo';
import type { Metadata } from 'next';
import { ToolCard } from '@/components/content/cards';
import { CategoryDot } from '@/components/ui/CategoryMark';
import { CATEGORIES } from '@/lib/catalog';
import { PUBLISHED_TOOLS } from '@/lib/tools/registry';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  return pageMeta(locale, "calculateurs/", "Calculateurs", "Tous les calculateurs BRO Academy, accessibles sans parcourir la théorie.");
}

const GOALS: Record<string, string> = {
  progression: 'Progresser : compétences, XP, stockage, convois',
  economie: 'Gagner et dépenser de l’or',
};

export default async function ToolsPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = (await params).locale as Locale;
  setRenderLocale(locale);
  const groups = CATEGORIES.map((c) => ({ c, tools: PUBLISHED_TOOLS.filter((t) => t.category === c.id) })).filter((g) => g.tools.length);
  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-1">
        <div className="micro text-muted">{tr("Laboratoire")}</div>
        <h1 className="h1 m-0">{tr("Calculateurs")}</h1>
        <p className="m-0 max-w-[68ch] text-muted">
          {PUBLISHED_TOOLS.length} outils fonctionnels, calculés dans ton navigateur, sans compte ni connexion au jeu. Chaque outil compare deux scénarios et renvoie à sa fiche.
        </p>
      </header>
      {groups.map(({ c, tools }) => (
        <section key={c.id} aria-labelledby={`g-${c.id}`}>
          <h2 id={`g-${c.id}`} className="h2 m-0 mb-3 flex items-center gap-2"><CategoryDot id={c.id} size={12} />{GOALS[c.id] ?? c.label}</h2>
          <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2 xl:grid-cols-3">
            {tools.map((t) => <li key={t.id}><ToolCard tool={t} /></li>)}
          </ul>
        </section>
      ))}
    </div>
  );
}
