'use client';

import { tr } from '@/lib/tr';
import { Search, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { CATEGORIES, PUBLISHED_SHEETS, type CategoryId } from '@/lib/catalog';
import { normalize } from '@/lib/search';
import { CategoryDot } from '@/components/ui/CategoryMark';
import { SheetListItem } from './cards';

/** Bibliothèque filtrable ; filtres persistés dans l'URL (?category=…&q=…). */
export function LibraryList() {
  const [cat, setCat] = useState<CategoryId | 'all'>('all');
  const [q, setQ] = useState('');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const c = p.get('category');
    /* eslint-disable react-hooks/set-state-in-effect -- lecture initiale des filtres partagés dans l'URL */
    if (c && CATEGORIES.some((x) => x.id === c)) setCat(c as CategoryId);
    setQ(p.get('q') ?? '');
    setReady(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  useEffect(() => {
    if (!ready) return;
    const url = new URL(window.location.href);
    if (cat === 'all') url.searchParams.delete('category');
    else url.searchParams.set('category', cat);
    if (q.trim()) url.searchParams.set('q', q.trim());
    else url.searchParams.delete('q');
    window.history.replaceState(window.history.state, '', url.toString());
  }, [cat, q, ready]);

  const list = useMemo(() => {
    const nq = normalize(q);
    return PUBLISHED_SHEETS.filter((s) => cat === 'all' || s.category === cat).filter((s) => {
      if (!nq) return true;
      const hay = normalize([s.id, s.title, s.summary, ...s.keywords].join(' '));
      return nq.split(' ').every((w) => hay.includes(w));
    });
  }, [cat, q]);

  const counts = Object.fromEntries(CATEGORIES.map((c) => [c.id, PUBLISHED_SHEETS.filter((s) => s.category === c.id).length]));
  const filtered = cat !== 'all' || q.trim() !== '';

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <div className="relative w-full md:max-w-[360px]">
          <Search size={16} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
          <label htmlFor="lib-q" className="sr-only">{tr("Filtrer les fiches")}</label>
          <input id="lib-q" className="field pl-9" placeholder={tr("Filtrer : numéro, sujet, mot-clé…")} value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="scroll-x flex gap-1.5" role="group" aria-label={tr("Catégories")}>
          <button type="button" className="btn btn-sm flex-none" aria-pressed={cat === 'all'} onClick={() => setCat('all')} style={cat === 'all' ? { borderColor: 'var(--accent)', background: 'var(--accent-bg)' } : undefined}>
            {tr('Toutes')} <span className="num text-muted">{PUBLISHED_SHEETS.length}</span>
          </button>
          {CATEGORIES.map((c) => (
            <button key={c.id} type="button" className="btn btn-sm flex-none" aria-pressed={cat === c.id} onClick={() => setCat(c.id)} disabled={counts[c.id] === 0}
              style={cat === c.id ? { borderColor: 'var(--accent)', background: 'var(--accent-bg)' } : undefined}>
              <CategoryDot id={c.id} />
              {tr(c.label)} <span className="num text-muted">{counts[c.id]}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="flex items-center justify-between">
        <p className="meta m-0" aria-live="polite">
          {list.length}{tr(" fiche")}{list.length > 1 ? 's' : ''}{tr(" publiée")}{list.length > 1 ? 's' : ''}{filtered ? tr(' correspondant aux filtres') : ''}
        </p>
        {filtered ? (
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => { setCat('all'); setQ(''); }}>
            <X size={15} aria-hidden="true" />
            {tr("Effacer les filtres")}
          </button>
        ) : null}
      </div>
      {list.length ? (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {list.map((s) => (
            <li key={s.id}><SheetListItem sheet={s} /></li>
          ))}
        </ul>
      ) : (
        <div className="panel panel-pad">
          <p className="m-0 font-semibold">{tr("Aucune fiche publiée ne correspond.")}</p>
          <p className="meta mt-1 mb-3">{tr("Essaie « force », « convoi », « élections », « entrepôt » ou un numéro de fiche (01 à 34).")}</p>
          <button type="button" className="btn btn-sm" onClick={() => { setCat('all'); setQ(''); }}>{tr("Effacer les filtres")}</button>
        </div>
      )}
    </div>
  );
}
