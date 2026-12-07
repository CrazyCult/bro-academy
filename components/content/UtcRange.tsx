'use client';

import { useEffect, useState } from 'react';

/**
 * Plage horaire UTC avec conversion dans le fuseau IANA du navigateur
 * (heure d'été/hiver gérée par Intl, aucun décalage codé en dur — Partie A §12).
 */
export function UtcRange({ startHour, endHour, days }: { startHour: number; endHour: number; days?: number[] }) {
  const [local, setLocal] = useState<string | null>(null);

  useEffect(() => {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const now = new Date();
      const at = (h: number) => {
        const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), h, 0, 0));
        return new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: tz }).format(d);
      };
      // eslint-disable-next-line react-hooks/set-state-in-effect -- le fuseau n'est connu que côté navigateur
      setLocal(`${at(startHour)}–${at(endHour)} heure locale (${tz})`);
    } catch {
      setLocal(null);
    }
  }, [startHour, endHour]);

  const dayNames = days?.map((d) => ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'][d]).join(' et ');
  return (
    <span>
      {dayNames ? `${dayNames}, ` : ''}
      {startHour} h–{endHour} h UTC{local ? `, soit ${local}` : ''}
    </span>
  );
}
