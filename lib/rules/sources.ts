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
    usage: 'Correctifs intermédiaires (relu le 28 décembre)',
  },
  'formula-reference': {
    id: 'formula-reference',
    title: 'Formula Reference',
    url: 'https://book.parlamentum.org/docs/en/formula-reference',
    usage: 'Équations et arrondis (màj du 26 décembre, relue le 28)',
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
    title: 'Parties & Elections',
    url: 'https://book.parlamentum.org/docs/en/politics',
    usage: 'Partis, élections, sièges (relu le 9 décembre)',
  },
  offices: {
    id: 'offices',
    title: 'Government Offices',
    url: 'https://book.parlamentum.org/docs/en/government-offices',
    usage: 'Cabinet, régimes, gouverneurs, salaires (relu le 10 décembre)',
  },
  parliament: {
    id: 'parliament',
    title: 'Parliament & Laws',
    url: 'https://book.parlamentum.org/docs/en/parliament-laws',
    usage: 'Lois et majorités (relu le 9 décembre)',
  },
  war: {
    id: 'war',
    title: 'War & the Front',
    url: 'https://book.parlamentum.org/docs/en/war',
    usage: 'Guerres, navale, rébellions, primes, dévastation (relu le 28 décembre)',
  },
  organizations: { id: 'organizations', title: 'International Organizations', url: 'https://book.parlamentum.org/docs/en/organizations', usage: 'Organisations de sécurité et de coopération' },
  citizenship: { id: 'citizenship', title: 'Citizenship & the World Map', url: 'https://book.parlamentum.org/docs/en/citizenship-world', usage: 'Citoyenneté, formation et dissolution des États' },
  infrastructure: { id: 'infrastructure', title: 'Infrastructure & Region Capacity', url: 'https://book.parlamentum.org/docs/en/infrastructure-regions', usage: 'Bâtiments, indices, électricité, capacité régionale' },
  travel: { id: 'travel', title: 'Travel, Permits & Moving Abroad', url: 'https://book.parlamentum.org/docs/en/travel-permits', usage: 'Vols, frontières, permis, citoyenneté' },
  warehouse: { id: 'warehouse', title: 'The Warehouse', url: 'https://book.parlamentum.org/docs/en/warehouse', usage: 'Entrepôt, loyers, capacités, expiration' },
  contracts: { id: 'contracts', title: 'Contracts', url: 'https://book.parlamentum.org/docs/en/contracts', usage: 'Contrats, billets de coursier, frais de notaire' },
  press: { id: 'press', title: 'The Press — Writing Articles', url: 'https://book.parlamentum.org/docs/en/press-articles', usage: 'Articles, journaux, récompenses hebdomadaires' },
  'live-events': { id: 'live-events', title: 'Live Events — Community Goals', url: 'https://book.parlamentum.org/docs/en/live-events', usage: 'Événements communautaires' },
  'getting-started': { id: 'getting-started', title: 'First Steps — the Chronicle', url: 'https://book.parlamentum.org/docs/en/getting-started', usage: 'Inscription, départ, tutoriel' },
};

export const SOURCE_CHECKED_AT = '2026-12-28';
