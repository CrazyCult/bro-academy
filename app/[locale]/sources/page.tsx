import { tr } from '@/lib/tr';
import { setRenderLocale, type Locale } from '@/lib/i18n';
import { pageMeta } from '@/lib/seo';
import type { Metadata } from 'next';
import { fmtDateIso } from '@/lib/formatting';
import { activeRuleset as rs, listRulesByStatus } from '@/lib/rules/registry';
import { SOURCES, SOURCE_CHECKED_AT } from '@/lib/rules/sources';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  return pageMeta(locale, "sources/", "Sources et divergences");
}

const STATUS = { provisional: 'À confirmer', conflict: 'Divergence', unknown: 'Inconnu', verified: 'Vérifié' } as const;

export default async function SourcesPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = (await params).locale as Locale;
  setRenderLocale(locale);
  const open = listRulesByStatus(rs, ['provisional', 'conflict', 'unknown']);
  return (
    <div className="flex max-w-[1000px] flex-col gap-7">
      <header className="flex flex-col gap-1">
        <div className="micro text-muted">{tr("Référence")}</div>
        <h1 className="h1 m-0">{tr("Sources et divergences")}</h1>
        <p className="m-0 max-w-[70ch] text-muted">
          {tr('Référentiel actif :')} <strong className="text-text">{tr(rs.gameVersion)}</strong> (<span className="num">{rs.id}</span>). {tr('Pages du Parlamentum Book consultées le')} {fmtDateIso(SOURCE_CHECKED_AT)}. {tr('BRO Academy en donne des résumés originaux, pas une copie.')}
        </p>
      </header>
      <section aria-labelledby="src-h">
        <h2 id="src-h" className="h2 m-0 mb-3">{tr("Sources de référence")}</h2>
        <div className="scroll-x rounded-xl border border-line bg-surface">
          <table className="tbl">
            <thead><tr><th>{tr("Identifiant")}</th><th>{tr("Page")}</th><th>{tr("Usage")}</th></tr></thead>
            <tbody>
              {Object.values(SOURCES).map((s) => (
                <tr key={s.id}>
                  <td className="num">{s.id}</td>
                  <td><a href={s.url} className="text-accent underline underline-offset-2" rel="noopener noreferrer">{tr(s.title)}</a></td>
                  <td>{tr(s.usage)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section aria-labelledby="div-h">
        <h2 id="div-h" className="h2 m-0 mb-1">{tr("Règles non confirmées")}</h2>
        <p className="meta mt-0 mb-3">{tr("Chaque règle du référentiel porte un statut. Celles-ci sont utilisées en mode estimation, signalées dans les outils, ou réservées aux fiches non publiées.")}</p>
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {open.map(({ path, rule }) => (
            <li key={path} className="rounded-xl border border-line bg-surface p-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="tag" style={{ color: rule.status === 'conflict' ? 'var(--danger)' : 'var(--warning)' }}>{tr(STATUS[rule.status])}</span>
                <code className="text-[12.5px]">{path}</code>
                <span className="meta">{tr(rule.unit)}{tr(" · sources : ")}{rule.sourceIds.join(', ')}</span>
              </div>
              {rule.note ? <p className="m-0 mt-1.5 text-[14px]">{tr(rule.note)}</p> : null}
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="pol-h" className="prose-lab">
        <h2 id="pol-h" className="h2">{tr("Politique éditoriale")}</h2>
        <ul>
          <li>{tr("Quand deux pages du Book divergent, la plus récente l’emporte et la règle reste marquée « conflit » tant qu’un test en jeu ne l’a pas confirmée.")}</li>
          <li>{tr("Blocs d’énergie de combat : la page War & the Front (5 décembre) confirme qu’un bloc partiel compte comme un bloc entier.")}</li>
          <li>{tr("Fatigue : Energy & Work (5 décembre) confirme la courbe logarithmique ; les paliers du correctif du 9 novembre sont remplacés.")}</li>
          <li>{tr("Parrainage : une recrue est qualifiée à la réclamation de l’Acte I du tutoriel (Daily Systems et First Steps, 5 décembre).")}</li>
          <li>{tr("Formules déduites d’un tableau (EXP d’entreprise) : affichées comme telles et marquées provisoires.")}</li>
          <li>{tr("Boissons gratuites : coût d’achat nul, valeur d’opportunité positive ; dépense réelle et valeur estimée restent distinctes.")}</li>
          <li>{tr("Les anciennes fiches en image ne font pas foi ; elles sont corrigées lors de leur migration.")}</li>
        </ul>
      </section>
    </div>
  );
}
