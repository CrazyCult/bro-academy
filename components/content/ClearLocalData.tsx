'use client';

import { tr } from '@/lib/tr';
import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { clearAll } from '@/lib/local/store';

/** Efface toutes les clés locales du site (préfixe bro-academy:). */
export function ClearLocalData() {
  const [msg, setMsg] = useState('');
  return (
    <div className="not-prose flex flex-wrap items-center gap-3">
      <button
        type="button"
        className="btn btn-sm"
        onClick={() => {
          try {
            const n = clearAll();
            document.documentElement.setAttribute('data-theme', 'dark');
            setMsg(n ? `${n} donnée${n > 1 ? 's' : ''} locale${n > 1 ? 's' : ''} effacée${n > 1 ? 's' : ''}.` : 'Aucune donnée locale à effacer.');
          } catch {
            setMsg('Stockage local indisponible dans ce navigateur.');
          }
        }}
      >
        <Trash2 size={15} aria-hidden="true" />
        {tr("Effacer les données locales")}
      </button>
      <span className="meta" aria-live="polite">{msg}</span>
    </div>
  );
}
