'use client';

import { pick, tr } from '@/lib/tr';
import { Check, Copy, Link2, Printer } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { CardSpec } from '@/lib/export/card';
import { ExportPngButton } from '@/components/ui/ExportDialog';
import { FavoriteButton } from '@/components/ui/FavoriteButton';

/** Actions secondaires d'une fiche : copier le résumé Discord, copier le lien, imprimer. Aucune n'envoie de message. */
export function SheetActions({ discordText, path, sheetId, title, card }: { discordText: string; path: string; sheetId: string; title: string; card: Omit<CardSpec, 'url'> }) {
  const [done, setDone] = useState<string | null>(null);
  const [fallback, setFallback] = useState<string | null>(null);

  const copy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setFallback(null);
      setDone(label);
      setTimeout(() => setDone(null), 2200);
    } catch {
      setFallback(text);
    }
  };

  const fullUrl = () => window.location.origin + path;

  // Sections repliées : ouvertes à l'impression (puis refermées), et quand l'adresse vise l'une d'elles (#comprendre).
  useEffect(() => {
    const folds = () => Array.from(document.querySelectorAll<HTMLDetailsElement>('details.fold'));
    let reopened: HTMLDetailsElement[] = [];
    const before = () => { reopened = folds().filter((d) => !d.open); reopened.forEach((d) => (d.open = true)); };
    const after = () => { reopened.forEach((d) => (d.open = false)); reopened = []; };
    const fromHash = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      if (!id) return;
      const d = document.getElementById(id)?.querySelector<HTMLDetailsElement>('details.fold');
      if (d) d.open = true;
    };
    fromHash();
    window.addEventListener('beforeprint', before);
    window.addEventListener('afterprint', after);
    window.addEventListener('hashchange', fromHash);
    return () => {
      window.removeEventListener('beforeprint', before);
      window.removeEventListener('afterprint', after);
      window.removeEventListener('hashchange', fromHash);
    };
  }, []);

  return (
    <div className="no-print flex flex-col items-start gap-2 md:items-end">
      <div className="flex flex-wrap gap-1.5">
        <FavoriteButton kind="sheet" id={sheetId} label={pick(`la fiche ${sheetId}, ${title},`, `sheet ${sheetId}, ${tr(title)},`)} />
        <ExportPngButton build={() => ({ ...card, url: fullUrl().replace(/^https?:\/\//, '') })} />
        <button type="button" className="btn btn-sm" onClick={() => copy(discordText.replace('{URL}', fullUrl()), tr('Résumé Discord copié'))}>
          <Copy size={15} aria-hidden="true" />
          {tr("Résumé Discord")}
        </button>
        <button type="button" className="btn btn-sm btn-ghost" onClick={() => copy(fullUrl(), 'Lien copié')}>
          <Link2 size={15} aria-hidden="true" />
          {tr("Copier le lien")}
        </button>
        <button type="button" className="btn btn-sm btn-ghost" onClick={() => window.print()}>
          <Printer size={15} aria-hidden="true" />
          {tr("Imprimer")}
        </button>
      </div>
      <span className="meta inline-flex min-h-[17px] items-center gap-1" aria-live="polite">
        {done ? (
          <>
            <Check size={14} aria-hidden="true" style={{ color: 'var(--positive)' }} />
            {done}
          </>
        ) : null}
      </span>
      {fallback ? (
        <textarea className="field h-32 w-full py-2 font-mono text-[12px] md:w-[420px]" readOnly value={fallback} aria-label={tr("Texte à copier manuellement")} onFocus={(e) => e.currentTarget.select()} />
      ) : null}
    </div>
  );
}
