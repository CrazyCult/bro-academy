import type { Metadata } from 'next';
import { fmtDateIso } from '@/lib/formatting';
import { activeRuleset as rs, listRulesByStatus } from '@/lib/rules/registry';
import { SOURCES, SOURCE_CHECKED_AT } from '@/lib/rules/sources';

export const metadata: Metadata = { title: 'Sources et divergences', alternates: { canonical: '/fr/sources/' } };

const STATUS = { provisional: 'À confirmer', conflict: 'Divergence', unknown: 'Inconnu', verified: 'Vérifié' } as const;

export default function SourcesPage() {
  const open = listRulesByStatus(rs, ['provisional', 'conflict', 'unknown']);
  return (
    <div className="flex max-w-[1000px] flex-col gap-7">
      <header className="flex flex-col gap-1">
        <div className="micro text-muted">Référence</div>
        <h1 className="h1 m-0">Sources et divergences</h1>
        <p className="m-0 max-w-[70ch] text-muted">
          Référentiel actif : <strong className="text-text">{rs.gameVersion}</strong> (<span className="num">{rs.id}</span>). Pages du Parlamentum Book consultées le {fmtDateIso(SOURCE_CHECKED_AT)}. BRO Academy en donne des résumés originaux, pas une copie.
        </p>
      </header>
      <section aria-labelledby="src-h">
        <h2 id="src-h" className="h2 m-0 mb-3">Sources de référence</h2>
        <div className="scroll-x rounded-xl border border-line bg-surface">
          <table className="tbl">
            <thead><tr><th>Identifiant</th><th>Page</th><th>Usage</th></tr></thead>
            <tbody>
              {Object.values(SOURCES).map((s) => (
                <tr key={s.id}>
                  <td className="num">{s.id}</td>
                  <td><a href={s.url} className="text-accent underline underline-offset-2" rel="noopener noreferrer">{s.title}</a></td>
                  <td>{s.usage}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section aria-labelledby="div-h">
        <h2 id="div-h" className="h2 m-0 mb-1">Règles non confirmées</h2>
        <p className="meta mt-0 mb-3">Chaque règle du référentiel porte un statut. Celles-ci sont utilisées en mode estimation, signalées dans les outils, ou réservées aux fiches non publiées.</p>
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {open.map(({ path, rule }) => (
            <li key={path} className="rounded-xl border border-line bg-surface p-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="tag" style={{ color: rule.status === 'conflict' ? 'var(--danger)' : 'var(--warning)' }}>{STATUS[rule.status]}</span>
                <code className="text-[12.5px]">{path}</code>
                <span className="meta">{rule.unit} · sources : {rule.sourceIds.join(', ')}</span>
              </div>
              {rule.note ? <p className="m-0 mt-1.5 text-[14px]">{rule.note}</p> : null}
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="pol-h" className="prose-lab">
        <h2 id="pol-h" className="h2">Politique éditoriale</h2>
        <ul>
          <li>U29 : les frappes dépensent des blocs entiers de 10 énergie ; Formula Reference décrit encore un arrondi supérieur. Le site retient les blocs entiers et attend un test en jeu pour les cas non multiples de 10.</li>
          <li>La page Leveling & Training décrit encore une Force linéaire : le site suit la courbe U29 et la page Stats.</li>
          <li>Parrainage : conditions contradictoires entre Daily Systems et le correctif du 13 novembre ; aucune éligibilité simulée.</li>
          <li>Boissons gratuites : coût d’achat nul, valeur d’opportunité positive ; dépense réelle et valeur estimée restent distinctes.</li>
          <li>Les anciennes fiches en image ne font pas foi ; elles sont corrigées lors de leur migration.</li>
        </ul>
      </section>
    </div>
  );
}
