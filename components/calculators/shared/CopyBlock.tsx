'use client';

import { useState } from 'react';
import { tr } from '@/lib/tr';

/** Bloc de texte prêt à copier (devis, résumé Discord). */
export function CopyBlock({ title, text, testId }: { title: string; text: string; testId: string }) {
  const [done, setDone] = useState(false);
  return (
    <div className="rounded-xl border border-line px-4 py-3" data-testid={testId}>
      <div className="flex items-center justify-between gap-3">
        <span className="label text-muted">{title}</span>
        <button type="button" className="btn btn-ghost btn-sm" onClick={async () => { try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 2000); } catch { setDone(false); } }}>
          {done ? tr('Copié') : tr('Copier')}
        </button>
      </div>
      <pre className="m-0 mt-2 whitespace-pre-wrap break-words text-[13px] leading-5">{text}</pre>
    </div>
  );
}
