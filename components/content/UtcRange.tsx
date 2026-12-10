'use client';

import { useEffect, useState } from 'react';
import { useLocale } from '@/components/i18n/LocaleProvider';

/**
 * Plage horaire UTC avec conversion dans le fuseau IANA du navigateur
 * (heure d'été/hiver gérée par Intl, aucun décalage codé en dur — Partie A §12).
 */
export function UtcRange({ startHour, endHour, days }: { startHour: number; endHour: number; days?: number[] }) {
  const en = useLocale() === 'en';
  const [local, setLocal] = useState<string | null>(null);

  useEffect(() => {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const now = new Date();
      const at = (h: number) => {
        const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), h, 0, 0));
        return new Intl.DateTimeFormat(en ? 'en-GB' : 'fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: tz }).format(d);
      };
      // eslint-disable-next-line react-hooks/set-state-in-effect -- le fuseau n'est connu que côté navigateur
      setLocal(`${at(startHour)}–${at(endHour)} ${en ? 'local time' : 'heure locale'} (${tz})`);
    } catch {
      setLocal(null);
    }
  }, [startHour, endHour, en]);

  const names = en ? ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] : ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  const dayNames = days?.map((d) => names[d]).join(en ? ' and ' : ' et ');
  return (
    <span>
      {dayNames ? `${dayNames}, ` : ''}
      {en ? `${String(startHour).padStart(2, '0')}:00–${String(endHour).padStart(2, '0')}:00 UTC` : `${startHour} h–${endHour} h UTC`}{local ? `${en ? ', i.e. ' : ', soit '}${local}` : ''}
    </span>
  );
}
