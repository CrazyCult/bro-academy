/**
 * Journal des changements de règles (Partie A §16). Une entrée par référentiel ou publication.
 * Les fiches citées doivent exister ; vérifié par les tests.
 */
export type ChangeEntry = { date: string; ruleset: string; title: string; items: string[]; sheets: string[] };

export const CHANGELOG: ChangeEntry[] = [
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
