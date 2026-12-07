'use client';

import { Check, Copy, Link2, Printer } from 'lucide-react';
import { useState } from 'react';

/** Actions secondaires d'une fiche : copier le résumé Discord, copier le lien, imprimer. Aucune n'envoie de message. */
export function SheetActions({ discordText, path }: { discordText: string; path: string }) {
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

  return (
    <div className="no-print flex flex-col items-start gap-2 md:items-end">
      <div className="flex flex-wrap gap-1.5">
        <button type="button" className="btn btn-sm" onClick={() => copy(discordText.replace('{URL}', fullUrl()), 'Résumé Discord copié')}>
          <Copy size={15} aria-hidden="true" />
          Résumé Discord
        </button>
        <button type="button" className="btn btn-sm btn-ghost" onClick={() => copy(fullUrl(), 'Lien copié')}>
          <Link2 size={15} aria-hidden="true" />
          Copier le lien
        </button>
        <button type="button" className="btn btn-sm btn-ghost" onClick={() => window.print()}>
          <Printer size={15} aria-hidden="true" />
          Imprimer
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
        <textarea className="field h-32 w-full py-2 font-mono text-[12px] md:w-[420px]" readOnly value={fallback} aria-label="Texte à copier manuellement" onFocus={(e) => e.currentTarget.select()} />
      ) : null}
    </div>
  );
}
