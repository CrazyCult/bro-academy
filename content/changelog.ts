/**
 * Journal des changements de règles (Partie A §16). Une entrée par référentiel ou publication.
 * Les fiches citées doivent exister ; vérifié par les tests.
 */
export type ChangeEntry = { date: string; ruleset: string; title: string; items: string[]; sheets: string[] };

export const CHANGELOG: ChangeEntry[] = [
  {
    date: '2026-12-09',
    ruleset: 'u29-2026-12-09',
    title: 'Phase 2 : économie, combat, élections et parlement',
    items: [
      'Publication des fiches 04 (entreprises), 05 (production), 07 (marchés), 08 (énergie), 09 (dégâts), 10 (armes), 16 (élections) et 18 (parlement) avec neuf calculateurs.',
      'Combat : blocs de 10 énergie arrondis au supérieur, minimum 10 (Formula Reference du 6 décembre) ; le Gold Rush suit la même règle.',
      'Entreprises : 15 × n gold et round(18 × (n − 1)^1,5) unités brûlées par niveau ; l’EXP requise n’est pas chiffrée.',
      'Élections : électeurs de niveau 5 avec 3 jours de citoyenneté, plus fort reste, seuils 0/3/5 %, cycle de 14 jours.',
      'Conflit signalé : courbe de fatigue (Formula Reference) contre paliers (correctif du 9 novembre).',
      'Fiche 06 (chaînes de production) maintenue en feuille de route : correspondance produits → matières incomplète.',
    ],
    sheets: ['04', '05', '07', '08', '09', '10', '16', '18'],
  },
  {
    date: '2026-12-07',
    ruleset: 'u29-2026-12-06',
    title: 'U29 + correctifs du 6 décembre : référentiel initial',
    items: [
      'Publication des fiches 01 (progression), 02 (convois) et 03 (or) avec dix calculateurs.',
      'Convois : frais 3 × L² gold et matériaux × L² (coûts U29).',
      'Gold Rush : le travail n’est plus éligible ; plafond de 100 gold par jour.',
      'Banque mondiale : rachat des matières premières entre 2,50 et 5,00 gold pour 100 unités.',
      'Stockage : capacités par article ; entrepôts et nouveau stockage d’usine documentés pour les fiches 04 et 30 (en préparation).',
      'Divergences signalées : blocs d’énergie de 10, arrondi des durées d’entraînement, conditions du parrainage.',
    ],
    sheets: ['01', '02', '03'],
  },
];
