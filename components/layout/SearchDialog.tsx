'use client';

import { tr } from '@/lib/tr';
import { BookOpen, Calculator, Search, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { buildIndex, search, type SearchDoc } from '@/lib/search';
import { useLocale } from '@/components/i18n/LocaleProvider';

type Ctx = { open: (trigger?: HTMLElement | null) => void };
const SearchCtx = createContext<Ctx>({ open: () => {} });

export function useSearch() {
  return useContext(SearchCtx);
}

const INDEXES = { fr: buildIndex('fr'), en: buildIndex('en') } as const;
const EXAMPLES = ['01', 'force', 'gold', 'T5', 'heure dorée', 'convoi'];

export function SearchProvider({ children }: { children: ReactNode }) {
  const [isOpen, setOpen] = useState(false);
  const trigger = useRef<HTMLElement | null>(null);

  const open = useCallback((t?: HTMLElement | null) => {
    trigger.current = t ?? (document.activeElement as HTMLElement | null);
    setOpen(true);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        open();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const close = useCallback(() => {
    setOpen(false);
    requestAnimationFrame(() => trigger.current?.focus());
  }, []);

  return (
    <SearchCtx.Provider value={{ open }}>
      {children}
      {isOpen ? <SearchDialog onClose={close} /> : null}
    </SearchCtx.Provider>
  );
}

function SearchDialog({ onClose }: { onClose: () => void }) {
  const INDEX = INDEXES[useLocale()];
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const listId = useId();
  const res = useMemo(() => search(INDEX, q), [q, INDEX]);
  const flat: SearchDoc[] = [...res.sheets, ...res.tools];

  useEffect(() => {
    input.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const go = (d: SearchDoc | undefined) => {
    if (!d) return;
    onClose();
    router.push(d.href);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(flat.length - 1, a + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      go(flat[active]);
    } else if (e.key === 'Tab') {
      // piège de focus minimal : le dialogue garde le focus
      const nodes = Array.from(document.querySelectorAll<HTMLElement>('[data-search-dialog] button, [data-search-dialog] input'));
      if (nodes.length === 0) return;
      const i = nodes.indexOf(document.activeElement as HTMLElement);
      const n = e.shiftKey ? (i <= 0 ? nodes.length - 1 : i - 1) : (i + 1) % nodes.length;
      e.preventDefault();
      nodes[n]?.focus();
    }
  };

  const renderGroup = (title: string, items: SearchDoc[], offset: number, Icon: typeof BookOpen) =>
    items.length ? (
      <div role="group" aria-label={title} className="py-1">
        <div className="micro px-3 pt-2 pb-1 text-muted">{title}</div>
        {items.map((d, k) => {
          const idx = offset + k;
          const sel = idx === active;
          return (
            <div
              key={d.kind + d.id}
              id={`${listId}-${idx}`}
              role="option"
              aria-selected={sel}
              onMouseEnter={() => setActive(idx)}
              onClick={() => go(d)}
              className="mx-1 flex cursor-pointer items-start gap-3 rounded-lg px-3 py-2"
              style={{ background: sel ? 'var(--surface-raised)' : undefined, boxShadow: sel ? 'inset 2px 0 0 var(--accent)' : undefined }}
            >
              <Icon size={16} aria-hidden="true" className="mt-1 flex-none text-muted" />
              <div className="min-w-0">
                <div className="text-[14px] font-semibold">
                  {d.kind === 'sheet' ? <span className="num mr-2 text-accent">{d.number}</span> : null}
                  {tr(d.title)}
                  {d.kind === 'tool' ? <span className="meta ml-2">{tr("Fiche ")}{d.number}</span> : null}
                </div>
                <div className="meta truncate">{tr(d.summary)}</div>
              </div>
            </div>
          );
        })}
      </div>
    ) : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center p-3 pt-[8vh]"
      style={{ background: 'color-mix(in srgb, var(--bg) 70%, transparent)', backdropFilter: 'blur(2px)' }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={tr("Rechercher une fiche ou un calculateur")}
        data-search-dialog
        className="panel w-full max-w-[640px] overflow-hidden"
        style={{ boxShadow: '0 20px 60px rgb(0 0 0 / 0.35)' }}
        onKeyDown={onKeyDown}
      >
        <div className="flex items-center gap-2 border-b border-line px-3">
          <Search size={18} aria-hidden="true" className="text-muted" />
          <input
            ref={input}
            role="combobox"
            aria-expanded={flat.length > 0}
            aria-controls={listId}
            aria-activedescendant={flat.length ? `${listId}-${active}` : undefined}
            aria-label={tr("Rechercher")}
            placeholder={tr("Rechercher une fiche ou un outil…")}
            className="h-14 w-full bg-transparent text-[16px] outline-none"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setActive(0);
            }}
          />
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label={tr("Fermer la recherche")}>
            <X size={16} aria-hidden="true" />
            <span className="hidden sm:inline">{tr("Échap")}</span>
          </button>
        </div>
        <div id={listId} role="listbox" aria-label={tr("Résultats")} className="max-h-[60vh] overflow-y-auto pb-2">
          {q.trim() === '' ? (
            <div className="px-4 py-4">
              <p className="meta mb-2">{tr("Exemples de recherche")}</p>
              <div className="flex flex-wrap gap-2">
                {EXAMPLES.map((x) => (
                  <button key={x} type="button" className="btn btn-sm" onClick={() => setQ(x)}>
                    {x}
                  </button>
                ))}
              </div>
            </div>
          ) : flat.length === 0 ? (
            <div className="px-4 py-6">
              <p className="text-[14px]">{tr("Aucun résultat pour « ")}{q} ».</p>
              <p className="meta mt-1">{tr("Essaie un numéro de fiche (01 à 34), « force », « élections », « entrepôt » ou « navire ».")}</p>
            </div>
          ) : (
            <>
              {renderGroup('Fiches', res.sheets, 0, BookOpen)}
              {renderGroup('Calculateurs', res.tools, res.sheets.length, Calculator)}
            </>
          )}
        </div>
        <div className="meta flex gap-4 border-t border-line px-4 py-2">
          <span>{tr("↑ ↓ naviguer")}</span>
          <span>{tr("Entrée ouvrir")}</span>
          <span>{tr("Échap fermer")}</span>
        </div>
      </div>
    </div>
  );
}

export function SearchButton({ variant = 'bar' }: { variant?: 'bar' | 'icon' | 'hero' }) {
  const { open } = useSearch();
  if (variant === 'icon') {
    return (
      <button type="button" className="btn btn-ghost btn-sm" aria-label={tr("Rechercher (Ctrl K)")} onClick={(e) => open(e.currentTarget)}>
        <Search size={18} aria-hidden="true" />
      </button>
    );
  }
  const hero = variant === 'hero';
  return (
    <button
      type="button"
      onClick={(e) => open(e.currentTarget)}
      aria-label={tr("Rechercher une fiche ou un outil (Ctrl K)")}
      className={`field flex items-center gap-3 text-left text-muted ${hero ? 'h-12! text-[15px]' : ''}`}
      style={{ cursor: 'text' }}
    >
      <Search size={hero ? 18 : 16} aria-hidden="true" />
      <span className="flex-1 truncate">{tr("Rechercher une fiche ou un outil…")}</span>
      <kbd className="tag hidden sm:inline-flex">{tr("Ctrl K")}</kbd>
    </button>
  );
}
