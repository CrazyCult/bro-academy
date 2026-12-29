/**
 * Journal des changements de règles (Partie A §16). Une entrée par référentiel ou publication.
 * Les fiches citées doivent exister ; vérifié par les tests.
 */
export type ChangeEntry = { date: string; ruleset: string; title: string; items: string[]; sheets: string[] };

export const CHANGELOG: ChangeEntry[] = [
  {
    date: '2026-12-29',
    ruleset: 'u29-2026-12-28',
    title: 'Mercenaire : armes fabriquées dans ton usine',
    items: [
      'Calculateur mercenaire : case « Je fabrique mes armes dans mon usine ». Saisis le prix d’achat du fer brut : le prix de revient remplace le prix du marché dans le coût, le prix et le devis.',
      'Le calculateur affiche le fer à prévoir et l’économie par rapport au marché ; les salaires versés peuvent être ajoutés.',
    ],
    sheets: ['15'],
  },
  {
    date: '2026-12-28',
    ruleset: 'u29-2026-12-28',
    title: 'Devis mercenaire : limité à 24 h',
    items: [
      'Calculateur mercenaire : un devis pour un objectif de dégâts doit maintenant tenir en 24 h, la durée d’une attaque. Avant, il pouvait retenir une durée de plusieurs jours sans boissons.',
      'Nouvelle façon de jouer comparée : juste assez de boissons pour finir à temps, souvent moins cher que des boissons à chaque connexion.',
      'Nouvelle case « Délai le plus rapide » : le prix, la durée et le devis passent sur la version la plus rapide.',
    ],
    sheets: ['15'],
  },
  {
    date: '2026-12-28',
    ruleset: 'u29-2026-12-28',
    title: 'Correctifs du jeu des 19 au 28 décembre',
    items: [
      'Drones et navires : chacun frappe comme 4,4 armes de son tier (avant : 4), soit 10 % de dégâts de plus à énergie égale. Tous les calculateurs de combat suivent, et le seuil de rentabilité d’un drone passe à 4,4 armes.',
      'XP de combat selon l’équipement : 20 à 30 par 10 énergie avec des armes T1 à T5, 22 à 33 avec des drones ou navires. XP de travail divisée par deux dès le niveau 16 : 2 par 10 énergie au lieu de 4.',
      'Calculateur « XP et niveau » : choix de l’équipement de combat, et passage du niveau 16 pris en compte.',
      'Nouvelles missions hebdomadaires (fiches 03 et 27), ajoutées au calculateur « Revenus en or » ; primes du Top 3 de chaque guerre et du Top 5 de la semaine (fiche 11).',
      'Presse : pourboires de 10 gold et un article par heure au plus (fiche 34). Marché : à prix égal, la première annonce arrivée passe devant (fiche 07).',
      'Événements : le Building Race devient Development Drive, ouvert aux dons à tout pays ; le Military Drill compte les dégâts (fiche 28).',
    ],
    sheets: ['01', '03', '05', '06', '07', '09', '10', '11', '12', '22', '24', '25', '27', '28', '29', '33', '34'],
  },
  {
    date: '2026-12-18',
    ruleset: 'u29-2026-12-10',
    title: 'Simulateur de salaires',
    items: [
      'Nouveau calculateur « Salaire rentable » (fiches 04, 05, 26) : salaire ou part de production maximale à offrir selon une marge cible, bénéfice du patron et gain du salarié, point mort, profils de salariés, sensibilité au prix, résumé Discord.',
      'Même moteur que les autres outils : production U29 (ou production relevée en jeu, sans bonus réappliqué), recettes, salaire par 10 énergie et taxes monétaires ; transferts depuis la production et la rentabilité industrielle.',
      'Book relu le 18 décembre (Companies & Production, Formula Reference, Markets, Tax & FX) : part calculée sur la production brute et plafonnée après la taxe de production ; taxes ⌊montant × taux⌋ avec 1 centime minimum sur l’argent, sans minimum sur la taxe en nature ; l’impôt du salarié est retenu sur son salaire.',
    ],
    sheets: ['04', '05', '26'],
  },
  {
    date: '2026-12-17',
    ruleset: 'u29-2026-12-10',
    title: 'Simulateur de contrats mercenaires',
    items: [
      'Nouveau calculateur « Rentabilité mercenaire » (fiche 15) : capacité de frappe sur une durée, devis pour un objectif de dégâts, analyse d’une offre, optimisation de l’équipement et des consommables.',
      'Simulation minute par minute : énergie de départ, régénération plafonnée entre deux connexions, nourriture (limite quotidienne), boissons (10 min d’attente), frappes du moteur de dégâts U29.',
      'Coûts séparés : décaissement, coût économique (stock compris), coût d’opportunité facultatif, fournitures du client ; tarification par marge ou majoration, frais, arrondi au pas de paiement ; devis client et résumé interne copiables.',
      'Book relu le 17 décembre (Energy & Work, Contracts) : les boissons ne s’échangent pas par contrat ; un contrat n’a aucune taxe, l’expéditeur paie le notaire, chaque partie brûle un billet de coursier.',
      'Version simple, devis : la case « boissons » décide désormais de la façon de jouer retenue (avant, la moins chère était prise, souvent sans boissons et sur plusieurs jours) ; la durée est expliquée et comparée avec et sans boissons.',
      'Profil local : seul le niveau est obligatoire (avant, le bouton restait grisé sans Éducation ni Économie, sans explication) ; un calculateur sans profil propose « Enregistrer niveau et Force comme profil ».',
    ],
    sheets: ['15'],
  },
  {
    date: '2026-12-16',
    ruleset: 'u29-2026-12-10',
    title: 'Calculateur armes et drones',
    items: [
      'Le calculateur « Rentabilité des armes » devient « Rentabilité des armes et drones » : prix et stocks T1 à T5 des deux équipements, tableau triable, comparaison 100 % armes, 100 % drones et combinaison optimisée.',
      'Optimisation en quatre modes : énergie limitée, budget limité, objectif de dégâts (avec boissons en option), stocks possédés.',
      'Seuils de rentabilité : un drone l’emporte s’il coûte moins de 4 armes du même tier ; économie par barre d’énergie en gold et en %.',
      'Book relu le 16 décembre (War & the Front, Formula Reference) : drones par blocs entiers de 40, énergie restante conservée, 1 drone = 4 armes du même tier. Le Book ne dit pas qu’une frappe peut mélanger armes et drones : une combinaison est une suite de frappes.',
    ],
    sheets: ['10', '33'],
  },
  {
    date: '2026-12-10',
    ruleset: 'u29-2026-12-10',
    title: 'Phase 3 : collection complète, version anglaise',
    items: [
      'Les 34 fiches sont publiées : politique et diplomatie (13, 17, 19–22, 31), économie (06, 23, 26, 30, 32), militaire (11, 12, 14, 15, 25, 33) et guides pratiques (24, 27–29, 34).',
      'Neuf nouveaux calculateurs (28 au total) : chaîne de fabrication, rentabilité industrielle, guerre collective, guerre navale, budget militaire, idéologies, infrastructures, entrepôt, voyages.',
      'Book relu en entier le 10 décembre : recettes complètes, EXP d’entreprise (tableau), salaire, bâtiments publics, lois et régimes, organisations, contrats, presse, événements.',
      'Incertitudes levées : blocs partiels comptés entiers (War & the Front), courbe de fatigue (Energy & Work), pionnier linéaire, parrainage.',
      'Reste provisoire : forme exacte de l’affluence sous la moitié de la réserve ; formule d’EXP déduite du tableau du Book.',
      'Version anglaise du site : interface, calculateurs, fiches et métadonnées.',
    ],
    sheets: ['06', '11', '12', '13', '17', '19', '20', '21', '22', '23', '26', '30', '31', '32', '33'],
  },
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
