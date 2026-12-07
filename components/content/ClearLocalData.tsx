'use client';

import { Trash2 } from 'lucide-react';
import { useState } from 'react';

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
            const keys = Object.keys(localStorage).filter((k) => k.startsWith('bro-academy:'));
            keys.forEach((k) => localStorage.removeItem(k));
            document.documentElement.setAttribute('data-theme', 'dark');
            setMsg(keys.length ? `${keys.length} donnée${keys.length > 1 ? 's' : ''} locale${keys.length > 1 ? 's' : ''} effacée${keys.length > 1 ? 's' : ''}.` : 'Aucune donnée locale à effacer.');
          } catch {
            setMsg('Stockage local indisponible dans ce navigateur.');
          }
        }}
      >
        <Trash2 size={15} aria-hidden="true" />
        Effacer les données locales
      </button>
      <span className="meta" aria-live="polite">{msg}</span>
    </div>
  );
}
