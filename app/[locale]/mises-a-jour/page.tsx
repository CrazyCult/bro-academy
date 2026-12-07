import type { Metadata } from 'next';
import Link from 'next/link';
import { CHANGELOG } from '@/content/changelog';
import { getSheetById, sheetHref } from '@/lib/catalog';
import { fmtDateIso } from '@/lib/formatting';

export const metadata: Metadata = { title: 'Mises à jour des règles', alternates: { canonical: '/fr/mises-a-jour/' } };

export default function Changes() {
  return (
    <div className="flex max-w-[900px] flex-col gap-6">
      <header className="flex flex-col gap-1">
        <div className="micro text-muted">Référence</div>
        <h1 className="h1 m-0">Mises à jour</h1>
        <p className="m-0 text-muted">Changements de règles et fiches concernées. Pas de fil d’actualités : seulement ce qui modifie un calcul.</p>
      </header>
      <ol className="m-0 flex list-none flex-col gap-4 p-0">
        {CHANGELOG.map((c) => (
          <li key={c.date + c.ruleset} className="panel panel-pad">
            <div className="meta mb-1">{fmtDateIso(c.date)} · référentiel <span className="num">{c.ruleset}</span></div>
            <h2 className="h3 m-0 mb-2">{c.title}</h2>
            <ul className="m-0 mb-3 flex list-disc flex-col gap-1 pl-5 text-[14.5px]">
              {c.items.map((i) => <li key={i}>{i}</li>)}
            </ul>
            <div className="flex flex-wrap gap-2">
              {c.sheets.map((id) => {
                const s = getSheetById(id);
                return s ? <Link key={id} href={sheetHref(s)} className="btn btn-sm">Fiche {s.id} — {s.shortTitle}</Link> : null;
              })}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
