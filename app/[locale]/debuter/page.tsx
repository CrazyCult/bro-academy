import { tr, trNode } from '@/lib/tr';
import { getRenderLocale, setRenderLocale, type Locale } from '@/lib/i18n';
import { pageMeta } from '@/lib/seo';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Advice } from '@/components/content/blocks';
import { GoldenHour, LevelUnlocksTable, WeeklyGold } from '@/components/content/ruleTables';
import { getSheetById, sheetHref } from '@/lib/catalog';
import { getTool, toolHref } from '@/lib/tools/registry';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  return pageMeta(locale, "debuter/", "Débuter", "Parcours guidé du nouveau joueur Parlamentum avec BRO Academy.");
}

export default async function Start({ params }: { params: Promise<{ locale: string }> }) {
  const locale = (await params).locale as Locale;
  setRenderLocale(locale);
  const steps = [
    { n: 1, title: 'Prendre ses récompenses chaque jour', text: <>{tr("Ravitaillement et trois missions, avant le changement de jour UTC :")} <WeeklyGold /> {tr("sur une semaine complète, sans Premium.")}</>, tool: 'budget-or', sheet: '03' },
    { n: 2, title: 'Dépenser son énergie au bon moment', text: <>{tr("L’XP vient de l’énergie dépensée ; elle est doublée pendant l’Heure dorée,")} <GoldenHour />.</>, tool: 'xp-niveau', sheet: '01' },
    { n: 3, title: 'Lancer un entraînement en continu', text: <>{tr("Une compétence à la fois, payée en gold. L’Éducation raccourcit tous les entraînements suivants.")}</>, tool: 'entrainement', sheet: '01' },
    { n: 4, title: 'Surveiller son stockage', text: <>{tr("La capacité est calculée par article : un surplus se repère avant d’acheter.")}</>, tool: 'stockage', sheet: '01' },
    { n: 5, title: 'Préparer son premier convoi', text: <>{tr("Le premier emplacement normal arrive au niveau 25 (ou plus tôt avec Premium).")}</>, tool: 'convoi', sheet: '02' },
  ];
  return (
    <div className="flex max-w-[980px] flex-col gap-7">
      <header className="flex flex-col gap-1">
        <div className="micro text-muted">{tr("Débuter")}</div>
        <h1 className="h1 m-0">{tr("Parcours du nouveau joueur")}</h1>
        <p className="m-0 max-w-[68ch] text-muted">{tr("Cinq étapes, chacune reliée à sa fiche et à un calculateur. Rien n’est automatisé : tu joues, le laboratoire t’aide à décider.")}</p>
      </header>
      <ol className="m-0 flex list-none flex-col gap-3 p-0">
        {steps.map((s) => {
          const t = getTool(s.tool);
          const sh = getSheetById(s.sheet);
          return (
            <li key={s.n} className="panel grid grid-cols-[2.5rem_minmax(0,1fr)] gap-3 p-4 md:grid-cols-[2.5rem_minmax(0,1fr)_auto] md:items-center">
              <span className="num flex h-9 w-9 items-center justify-center rounded-full text-[15px] font-bold" style={{ background: 'var(--accent-bg)', color: 'var(--accent)' }}>{s.n}</span>
              <div>
                <h2 className="h3 m-0">{tr(s.title)}</h2>
                <p className="m-0 mt-0.5 text-[14.5px] text-muted">{trNode(s.text)}</p>
              </div>
              <div className="col-span-2 flex flex-wrap gap-2 md:col-span-1">
                {sh ? <Link href={sheetHref(sh, getRenderLocale())} className="btn btn-sm btn-ghost">{tr("Fiche ")}{sh.id}</Link> : null}
                {t ? <Link href={toolHref(t.id, getRenderLocale())} className="btn btn-sm btn-primary">{tr(t.title)}</Link> : null}
              </div>
            </li>
          );
        })}
      </ol>
      <section aria-labelledby="unlock-h">
        <h2 id="unlock-h" className="h2 m-0">{tr("Ce que chaque niveau débloque")}</h2>
        <LevelUnlocksTable />
      </section>
      <Advice title={tr("Routine quotidienne")}>
        <p>{tr("Ravitaillement, missions, entraînement, travail, événement du jour, vérification du stockage. Une liste à suivre toi-même : le site ne réclame rien à ta place.")}</p>
      </Advice>
    </div>
  );
}
