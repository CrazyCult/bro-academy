'use client';

import { tr } from '@/lib/tr';
import { useEffect, useState } from 'react';
import type { ToolMeta } from '@/lib/tools/registry';
import { ToolGlyph } from '@/components/ui/icons';
import { ToolRenderer } from '@/components/calculators/ToolRenderer';

/**
 * Zone interactive d'une fiche : sélecteur d'outil nommé (tabs) + CalculatorShell.
 * Les outils déjà ouverts restent montés (masqués) pour ne pas perdre leur configuration.
 */
export function SheetToolZone({ tools }: { tools: ToolMeta[] }) {
  const [active, setActive] = useState(tools[0]?.id ?? '');
  const [visited, setVisited] = useState<string[]>(tools[0] ? [tools[0].id] : []);

  useEffect(() => {
    const p = new URLSearchParams(window.location.search).get('outil');
    if (p && tools.some((t) => t.id === p)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- sélection initiale depuis l'URL partagée
      setActive(p);
      setVisited((v) => (v.includes(p) ? v : [...v, p]));
    }
  }, [tools]);

  const select = (id: string) => {
    setActive(id);
    setVisited((v) => (v.includes(id) ? v : [...v, id]));
    const url = new URL(window.location.href);
    url.searchParams.set('outil', id);
    url.searchParams.delete('s');
    window.history.replaceState(window.history.state, '', url.toString());
  };

  const onKey = (e: React.KeyboardEvent, idx: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const n = (idx + (e.key === 'ArrowRight' ? 1 : -1) + tools.length) % tools.length;
    const t = tools[n];
    if (t) {
      select(t.id);
      document.getElementById(`tab-${t.id}`)?.focus();
    }
  };

  if (tools.length === 0) return null;

  return (
    <div className="flex flex-col gap-3">
      {tools.length > 1 ? (
        <div role="tablist" aria-label={tr("Outils de la fiche")} className="scroll-x flex gap-1.5 pb-1">
          {tools.map((t, k) => (
            <button
              key={t.id}
              id={`tab-${t.id}`}
              type="button"
              role="tab"
              aria-selected={active === t.id}
              aria-controls={`panel-${t.id}`}
              tabIndex={active === t.id ? 0 : -1}
              onClick={() => select(t.id)}
              onKeyDown={(e) => onKey(e, k)}
              className="btn btn-sm flex-none"
              style={
                active === t.id
                  ? { borderColor: 'var(--accent)', background: 'var(--accent-bg)', color: 'var(--text)', boxShadow: 'inset 0 -2px 0 var(--accent)' }
                  : { borderColor: 'var(--border)', color: 'var(--muted)' }
              }
            >
              <ToolGlyph icon={t.icon} size={16} />
              {tr(t.title)}
            </button>
          ))}
        </div>
      ) : null}
      {tools.map((t) =>
        visited.includes(t.id) ? (
          <div key={t.id} id={`panel-${t.id}`} role="tabpanel" aria-labelledby={`tab-${t.id}`} hidden={active !== t.id}>
            <ToolRenderer id={t.id} context="sheet" syncUrl={active === t.id} />
          </div>
        ) : null,
      )}
    </div>
  );
}
