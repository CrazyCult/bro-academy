import type { Source, SourceId } from './types';

/** Sources de référence (Partie A §6). Consultées le 7 décembre 2026, relues le 9 décembre pour la phase 2. */
export const SOURCES: Record<SourceId, Source> = {
  'update-29': {
    id: 'update-29',
    title: 'Update 29',
    url: 'https://book.parlamentum.org/docs/en/update-29',
    usage: 'Équilibrage, changements depuis U28',
  },
  'minor-updates': {
    id: 'minor-updates',
    title: 'Minor updates',
    url: 'https://book.parlamentum.org/docs/en/minor-updates',
    usage: 'Correctifs intermédiaires',
  },
  'formula-reference': {
    id: 'formula-reference',
    title: 'Formula Reference',
    url: 'https://book.parlamentum.org/docs/en/formula-reference',
    usage: 'Équations et arrondis (màj du 6 décembre, relue le 9)',
  },
  leveling: {
    id: 'leveling',
    title: 'Leveling & Training',
    url: 'https://book.parlamentum.org/docs/en/leveling-training',
    usage: 'XP, paliers et entraînements',
  },
  stats: {
    id: 'stats',
    title: 'Stats',
    url: 'https://book.parlamentum.org/docs/en/stats',
    usage: 'Compétences',
  },
  daily: {
    id: 'daily',
    title: 'Daily Systems',
    url: 'https://book.parlamentum.org/docs/en/daily-systems',
    usage: 'Récompenses, événements, Premium',
  },
  convoys: {
    id: 'convoys',
    title: 'Convoys',
    url: 'https://book.parlamentum.org/docs/en/convoys',
    usage: 'Convois',
  },
  companies: {
    id: 'companies',
    title: 'Companies & Production',
    url: 'https://book.parlamentum.org/docs/en/companies-production',
    usage: 'Entreprises',
  },
  theory: {
    id: 'theory',
    title: 'Theory',
    url: 'https://book.parlamentum.org/docs/en/theory',
    usage: 'Modèle économique',
  },
  energy: {
    id: 'energy',
    title: 'Energy & Work',
    url: 'https://book.parlamentum.org/docs/en/energy-work',
    usage: 'Énergie et travail',
  },
  politics: {
    id: 'politics',
    title: 'Politique',
    url: 'https://book.parlamentum.org/docs/fr/politics',
    usage: 'Partis, élections, sièges (relu le 9 décembre)',
  },
  offices: {
    id: 'offices',
    title: 'Government offices',
    url: 'https://book.parlamentum.org/docs/en/government-offices',
    usage: 'Pouvoirs, à vérifier avant publication',
  },
  parliament: {
    id: 'parliament',
    title: 'Parliament & laws',
    url: 'https://book.parlamentum.org/docs/en/parliament-laws',
    usage: 'Lois et majorités (relu le 9 décembre)',
  },
  war: {
    id: 'war',
    title: 'Guerre',
    url: 'https://book.parlamentum.org/docs/fr/war',
    usage: 'Guerres (déroulement non repris ; dégâts depuis Formula Reference)',
  },
};

export const SOURCE_CHECKED_AT = '2026-12-09';
