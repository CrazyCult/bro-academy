'use client';

import { tr } from '@/lib/tr';
import { Monitor, Moon, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';
import { THEME_KEY } from './ThemeScript';

type Pref = 'dark' | 'light' | 'system';
const ORDER: Pref[] = ['dark', 'light', 'system'];
const LABEL: Record<Pref, string> = { dark: 'Sombre', light: 'Clair', system: 'Système' };

function apply(p: Pref) {
  const t = p === 'system' ? (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : p;
  document.documentElement.setAttribute('data-theme', t);
}

export function ThemeToggle({ withLabel = false }: { withLabel?: boolean }) {
  const [pref, setPref] = useState<Pref | null>(null);

  useEffect(() => {
    let p: Pref = 'dark';
    try {
      const v = localStorage.getItem(THEME_KEY);
      if (v === 'light' || v === 'system' || v === 'dark') p = v;
    } catch {
      /* stockage indisponible : thème par défaut */
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lecture unique d'une préférence locale après montage
    setPref(p);
  }, []);

  useEffect(() => {
    if (pref !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const on = () => apply('system');
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [pref]);

  const current = pref ?? 'dark';
  const next = ORDER[(ORDER.indexOf(current) + 1) % ORDER.length] as Pref;
  const Icon = current === 'dark' ? Moon : current === 'light' ? Sun : Monitor;

  return (
    <button
      type="button"
      className={withLabel ? 'btn w-full justify-start' : 'btn btn-ghost btn-sm'}
      aria-label={`${tr('Thème : ')}${tr(LABEL[current])}. ${tr('Passer à')} ${tr(LABEL[next])}`}
      title={`${tr('Thème : ')}${tr(LABEL[current])}`}
      onClick={() => {
        setPref(next);
        apply(next);
        try {
          localStorage.setItem(THEME_KEY, next);
        } catch {
          /* ignore */
        }
      }}
    >
      <Icon size={16} aria-hidden="true" />
      {withLabel ? <span>{tr("Thème : ")}{tr(LABEL[current])}</span> : null}
    </button>
  );
}
