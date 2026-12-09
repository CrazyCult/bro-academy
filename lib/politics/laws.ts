import type { SourceId } from '@/lib/rules/types';

/**
 * Registre des lois du jeu (Parliament & Laws, Government Offices, International Organizations, War & the Front ;
 * pages mises à jour le 5 décembre 2026, relues le 10). Documentation d'un jeu, pas d'institutions réelles.
 */

export type Majority = 'simple' | 'two-thirds-cast' | 'two-thirds-eligible' | 'two-thirds-mps' | 'decree' | 'unstated';
export type LawCategory = 'economy' | 'foreign' | 'interior' | 'territory' | 'defense' | 'general' | 'other' | 'regime';
export type Lang = 'fr' | 'en';
type T = Record<Lang, string>;

export type LawEntry = {
  id: string;
  category: LawCategory;
  name: T;
  /** Qui peut l'adopter directement (sans vote). */
  direct: T;
  majority: Majority;
  /** Loi de délibération : durée complète sauf si tous ont voté ou qu'un officiel signe. */
  deliberation?: boolean;
  /** Durée complète obligatoire même si tout le monde a voté. */
  fullTime?: boolean;
  effect: T;
  conditions?: T;
  regimes?: T;
  sourceIds: SourceId[];
};

export const MAJORITY_LABELS: Record<Majority, T> = {
  simple: { fr: 'Majorité simple (Oui > Non)', en: 'Simple majority (Yes > No)' },
  'two-thirds-cast': { fr: '2/3 des exprimés', en: '2/3 of votes cast' },
  'two-thirds-eligible': { fr: '2/3 de tous les éligibles', en: '2/3 of all eligible voters' },
  'two-thirds-mps': { fr: 'Oui de 2/3 des élus', en: 'Yes from 2/3 of MPs' },
  decree: { fr: 'Décret, sans vote', en: 'Decree, no vote' },
  unstated: { fr: 'Non précisée par le Book', en: 'Not stated in the Book' },
};

export const CATEGORY_LABELS: Record<LawCategory, T> = {
  economy: { fr: 'Économie', en: 'Economy' },
  foreign: { fr: 'Affaires étrangères', en: 'Foreign affairs' },
  interior: { fr: 'Intérieur', en: 'Interior' },
  territory: { fr: 'Territoire', en: 'Territory' },
  defense: { fr: 'Défense', en: 'Defense' },
  general: { fr: 'Identité de l’État', en: 'State identity' },
  other: { fr: 'Autres', en: 'Other' },
  regime: { fr: 'Régime', en: 'Regime' },
};

const NONE: T = { fr: 'Aucun (vote obligatoire)', en: 'None (vote required)' };
const CHAMBER: T = { fr: 'Aucun (chambre seule)', en: 'None (chamber only)' };
const PL: SourceId[] = ['parliament'];

export const LAWS: LawEntry[] = [
  // Économie
  { id: 'new-building', category: 'economy', name: { fr: 'Nouveau bâtiment', en: 'New building' }, direct: { fr: 'Ministre de l’Économie seul', en: 'Economy minister only' }, majority: 'simple', effect: { fr: '1 à 25 bâtiments d’un type dans une région ; gold du trésor et les sept matières du stock, requis à l’adoption.', en: '1–25 buildings of one type in one region; treasury gold and all seven raws, both required when enacted.' }, sourceIds: ['parliament', 'infrastructure'] },
  { id: 'tax-rate', category: 'economy', name: { fr: 'Fixer un taux de taxe', en: 'Set a tax rate' }, direct: { fr: 'Ministre de l’Économie ou président', en: 'Economy minister or president' }, majority: 'simple', effect: { fr: 'Revenu, import, production ou export, de 0 à 50 %. Revenu et production : régions non autonomes.', en: 'Income, import, production or export, 0–50%. Income and production apply to non-autonomous regions.' }, sourceIds: PL },
  { id: 'notary-fee', category: 'economy', name: { fr: 'Frais de notaire', en: 'Set the notary fee' }, direct: { fr: 'Ministre de l’Économie ou président', en: 'Economy minister or president' }, majority: 'simple', effect: { fr: '5, 10, 15 ou 20 gold par contrat (5 pour un nouvel État).', en: '5, 10, 15 or 20 gold per contract (5 for a new state).' }, sourceIds: ['parliament', 'contracts'] },
  { id: 'fx-order', category: 'economy', name: { fr: 'Ordre FX du gouvernement', en: 'Government FX order' }, direct: { fr: 'Ministre de l’Économie seul', en: 'Economy minister only' }, majority: 'simple', effect: { fr: 'Un ordre d’achat et un de vente par devise ; un nouvel ordre remplace l’ancien. Retrait par une loi « Remove FX order ».', en: 'One buy and one sell order per currency; a new order replaces the standing one. Cancelled by “Remove FX order”.' }, sourceIds: PL },
  { id: 'export-ban', category: 'economy', name: { fr: 'Interdire / autoriser un export', en: 'Ban / lift an export' }, direct: { fr: 'Ministre de l’Économie ou président', en: 'Economy minister or president' }, majority: 'simple', effect: { fr: 'Matières, nourriture, armes, billets, composants, navires, drones ; les annonces globales en cours sont retirées. S’applique aussi aux contrats.', en: 'Raws, food, weapons, tickets, components, ships, drones; live global listings are removed. Also applies to contracts.' }, sourceIds: ['parliament', 'contracts'] },
  // Affaires étrangères
  { id: 'borders', category: 'foreign', name: { fr: 'Ouvrir / fermer les frontières', en: 'Open / close borders' }, direct: { fr: 'Ministre des Affaires étrangères ou président', en: 'Foreign minister or president' }, majority: 'simple', effect: { fr: 'Fermées : seuls citoyens et titulaires d’un permis entrent ; coût de 2 céréales + 1 pétrole par région possédée et par minute ; réouverture automatique quand le stock s’épuise.', en: 'Closed: only citizens and permit holders enter; costs 2 grain + 1 oil per owned region per minute; reopens automatically when the stockpile runs out.' }, sourceIds: ['parliament', 'travel'] },
  { id: 'alliance', category: 'foreign', name: { fr: 'Proposer / rompre une alliance', en: 'Propose / end an alliance' }, direct: { fr: 'Ministre des Affaires étrangères ou président', en: 'Foreign minister or president' }, majority: 'simple', effect: { fr: 'Pacte de non-agression de 90 jours, à accepter sous 3 jours ; la rupture est immédiate.', en: '90-day non-aggression pact, to be accepted within 3 days; ending it is immediate.' }, conditions: { fr: 'Impossible avec un État en guerre contre soi.', en: 'Not with a state at war with you.' }, sourceIds: ['parliament', 'war'] },
  { id: 'embargo', category: 'foreign', name: { fr: 'Embargo / levée', en: 'Impose / lift an embargo' }, direct: { fr: 'Ministre des Affaires étrangères ou président', en: 'Foreign minister or president' }, majority: 'simple', effect: { fr: 'Masque les annonces globales et bloque les contrats entre les deux États ; met fin à l’accord commercial. Seul l’État qui l’a imposé le lève.', en: 'Hides global listings and blocks contracts between the two states; ends any trade agreement. Only the imposing state can lift it.' }, sourceIds: PL },
  { id: 'trade-agreement', category: 'foreign', name: { fr: 'Accord commercial', en: 'Trade agreement' }, direct: { fr: 'Ministre des Affaires étrangères ou président', en: 'Foreign minister or president' }, majority: 'simple', effect: { fr: '30 jours sans taxe à l’import dans les deux sens ; ne se renouvelle pas ; chaque côté peut y mettre fin.', en: '30 days of zero import tax both ways; never renews itself; either side can end it.' }, conditions: { fr: 'Bloqué par un embargo ou un accord/offre en cours ; une guerre y met fin.', en: 'Blocked by an embargo or a live agreement or offer; a war ends it.' }, sourceIds: ['parliament', 'war'] },
  // Intérieur
  { id: 'move-capital', category: 'interior', name: { fr: 'Déplacer la capitale', en: 'Move the capital' }, direct: { fr: 'Président seul', en: 'President only' }, majority: 'simple', effect: { fr: 'Dans l’État, jamais vers une région autonome.', en: 'Within the state, never to an autonomous region.' }, conditions: { fr: 'Une fois par 30 jours ; bloqué si la capitale est contestée et pendant 30 jours après sa chute.', en: 'Once per 30 days; blocked while the capital is contested and for 30 days after it falls.' }, sourceIds: ['parliament', 'war'] },
  { id: 'resize', category: 'interior', name: { fr: 'Redimensionner le parlement', en: 'Resize parliament' }, direct: CHAMBER, majority: 'simple', effect: { fr: '20, 40 ou 60 sièges, redistribués aussitôt sur les voix de la dernière élection.', en: '20, 40 or 60 seats, re-divided at once on the last election’s votes.' }, sourceIds: PL },
  { id: 'immigration', category: 'interior', name: { fr: 'Politique d’immigration', en: 'Set immigration policy' }, direct: { fr: 'Ministre de l’Intérieur ou président', en: 'Interior minister or president' }, majority: 'simple', effect: { fr: 'Manuelle (défaut) ou automatique ; passer en automatique approuve la file, sauf les détenteurs de deux permis.', en: 'Manual (default) or automatic; switching to automatic approves the queue, except applicants already holding two permits.' }, sourceIds: ['parliament', 'travel'] },
  { id: 'ideology', category: 'interior', name: { fr: 'Adopter une idéologie d’État', en: 'Adopt a state ideology' }, direct: CHAMBER, majority: 'simple', effect: { fr: 'Nationalisme, Socialisme, Libéralisme ou Conservatisme : bonus à plat dans toutes les régions.', en: 'Nationalism, Socialism, Liberalism or Conservatism: a flat bonus in every region.' }, conditions: { fr: 'Changement possible 30 jours après l’adoption.', en: 'Can change 30 days after adoption.' }, sourceIds: ['parliament', 'infrastructure'] },
  // Territoire
  { id: 'independence', category: 'territory', name: { fr: 'Déclarer une région indépendante', en: 'Declare a region independent' }, direct: NONE, majority: 'two-thirds-cast', deliberation: true, effect: { fr: 'La région devient aussitôt un État souverain, quelle que soit sa population ; bouclier de 7 jours.', en: 'The region becomes a sovereign state at once, whatever its population; 7-day shield.' }, conditions: { fr: 'Une par 7 jours ; ni la capitale, ni la dernière région, ni une région contestée, ni pendant les 30 jours de perte de capitale.', en: 'Max one every 7 days; not the capital, the last region, a contested region, or during the capital-loss window.' }, sourceIds: ['parliament', 'citizenship'] },
  { id: 'sell-region', category: 'territory', name: { fr: 'Vendre / céder une région', en: 'Sell / cede a region' }, direct: NONE, majority: 'two-thirds-cast', deliberation: true, effect: { fr: 'Contre du gold ou rien. L’acheteur vote « Accepter un achat de région » à 2/3 des exprimés (offre portée par son président).', en: 'For gold or nothing. The buyer votes “Accept a region purchase” at 2/3 cast (put by its president).' }, conditions: { fr: 'Offre valable 7 jours, une offre par région ; impossible pendant les 30 jours de perte de capitale.', en: 'Offer lapses after 7 days, one per region; not during the capital-loss window.' }, sourceIds: ['parliament', 'offices', 'war'] },
  { id: 'grant-autonomy', category: 'territory', name: { fr: 'Accorder l’autonomie', en: 'Grant autonomy' }, direct: NONE, majority: 'two-thirds-cast', deliberation: true, effect: { fr: 'Trésor propre (vide au départ) et gouverneur ; taux de l’État au départ ; part du centre à 0 %. Nombre illimité.', en: 'Own treasury (starts empty) and governor; starts at the state’s rates; centre’s share 0%. No limit on count.' }, conditions: { fr: 'Jamais la capitale.', en: 'Never the capital.' }, sourceIds: ['parliament', 'infrastructure'] },
  { id: 'revoke-autonomy', category: 'territory', name: { fr: 'Révoquer l’autonomie', en: 'Revoke autonomy' }, direct: NONE, majority: 'two-thirds-cast', deliberation: true, effect: { fr: 'Le trésor revient à l’État, le gouverneur part.', en: 'Treasury returns to the state and the governor leaves.' }, conditions: { fr: 'Refusée si une guerre vise la région.', en: 'Refused while a war targets the region.' }, sourceIds: PL },
  { id: 'governor', category: 'territory', name: { fr: 'Nommer un gouverneur', en: 'Appoint a governor' }, direct: { fr: 'Chambre ; président ou ministre de l’Intérieur depuis la page du pays', en: 'Chamber; president or Interior minister from the country page' }, majority: 'simple', effect: { fr: 'Un gouverneur nommé par la loi est protégé 7 jours.', en: 'A law-seated governor is protected for 7 days.' }, sourceIds: ['parliament', 'offices'] },
  { id: 'autonomy-share', category: 'territory', name: { fr: 'Part de la région autonome', en: 'Autonomous region’s share' }, direct: CHAMBER, majority: 'simple', effect: { fr: '0 à 50 % des taxes de la région envoyés au trésor de l’État.', en: '0–50% of the region’s taxes sent to the state treasury.' }, sourceIds: PL },
  { id: 'join-state', category: 'territory', name: { fr: 'Rejoindre un autre État', en: 'Join another state' }, direct: NONE, majority: 'two-thirds-cast', deliberation: true, effect: { fr: 'Offre d’union valable 7 jours ; l’autre État vote « Accueillir un État » à 2/3 des exprimés. Régions, citoyens, trésor (or, devises, stocks) et partis passent ; l’État qui rejoint disparaît ; ses citoyens attendent 3 jours pour voter.', en: 'Union offer for 7 days; the other state votes “Take in a state” at 2/3 cast. Regions, citizens, treasury (gold, currencies, storage) and parties transfer; the joining state ends; its citizens wait 3 days to vote.' }, conditions: { fr: 'Refusé en guerre, dans les 30 jours après la perte d’une capitale en guerre, sous embargo, avec une autre offre d’union en cours, ou 14 jours après que l’autre État en a accueilli un.', en: 'Refused during war, within 30 days of losing a capital in war, under an embargo, with another union offer pending, or for 14 days after the other state last took one in.' }, sourceIds: ['parliament', 'citizenship'] },
  // Défense
  { id: 'declare-war', category: 'defense', name: { fr: 'Déclarer la guerre', en: 'Declare war' }, direct: { fr: 'Ministre de la Défense ou président', en: 'Defense minister or president' }, majority: 'simple', deliberation: true, effect: { fr: 'Région d’appui et cible ; casus belli ≤ 280 caractères ; la guerre commence dès l’adoption. Met fin à l’accord commercial.', en: 'Staging region and target; casus belli up to 280 characters; war starts on passage. Ends any trade agreement.' }, conditions: { fr: 'Pas contre un allié ni une région protégée ; une guerre par région ; terrestre : région d’appui frontalière ; 3 jours après une attaque ratée sur la même région.', en: 'Not against an ally or a protected region; one war per region; land: bordering staging region; 3 days after a failed attack on the same region.' }, sourceIds: ['parliament', 'war'] },
  { id: 'org-war', category: 'defense', name: { fr: 'Guerre d’organisation', en: 'Declare an organization war' }, direct: { fr: 'Ministre de la Défense ou président', en: 'Defense minister or president' }, majority: 'unstated', effect: { fr: 'Depuis sa capitale contre une région d’un État sur liste rouge, frontalière d’un membre ; terrestre, 24 h ; échec = capitale rasée.', en: 'From your capital against a region of a red-listed state bordering a member; land, 24 h; failure razes the capital.' }, conditions: { fr: 'Une à la fois ; liste rouge d’une organisation de sécurité.', en: 'One at a time; red list of a security organization.' }, sourceIds: ['parliament', 'organizations', 'war'] },
  // Général
  { id: 'rename', category: 'general', name: { fr: 'Renommer l’État, couleur, drapeau', en: 'Rename the state, colour, flag' }, direct: CHAMBER, majority: 'simple', effect: { fr: 'Nom de 2 à 40 caractères ; couleur sur la carte ; image du drapeau.', en: '2–40 character name; map colour; flag image.' }, sourceIds: PL },
  // Autres
  { id: 'transfer', category: 'other', name: { fr: 'Transférer un budget', en: 'Transfer budget' }, direct: { fr: 'Ministre de l’Économie vers ses régions autonomes seulement', en: 'Economy minister, to own autonomous regions only' }, majority: 'simple', effect: { fr: 'Gold, devise, matières, nourriture, armes, billets. Vers un autre État : toujours la chambre.', en: 'Gold, currency, raws, food, weapons, tickets. To another state: always the chamber.' }, sourceIds: PL },
  { id: 'early-parliamentary', category: 'other', name: { fr: 'Législatives anticipées', en: 'Call early parliamentary election' }, direct: CHAMBER, majority: 'simple', deliberation: true, effect: { fr: 'Ouvre un scrutin immédiatement ; le cycle de 14 jours repart de là.', en: 'Opens a ballot at once; the 14-day cycle restarts from it.' }, conditions: { fr: 'Refusée si un scrutin est ouvert et pendant 7 jours après le dernier.', en: 'Refused while one is open and for 7 days after the last closed.' }, sourceIds: ['parliament', 'offices'] },
  { id: 'early-presidential', category: 'other', name: { fr: 'Présidentielle anticipée', en: 'Call early presidential election' }, direct: CHAMBER, majority: 'unstated', deliberation: true, effect: { fr: 'Ouvre une présidentielle.', en: 'Opens a presidential ballot.' }, conditions: { fr: 'Parlement en place ; refusée si une présidentielle est programmée ou ouverte.', en: 'Needs a sitting parliament; refused while a presidential ballot is scheduled or open.' }, sourceIds: ['parliament', 'offices'] },
  { id: 'threshold', category: 'other', name: { fr: 'Seuil électoral', en: 'Set the electoral threshold' }, direct: CHAMBER, majority: 'two-thirds-cast', fullTime: true, effect: { fr: '0, 3 ou 5 % ; s’applique au prochain scrutin législatif. Tout État démarre à 0 %.', en: '0, 3 or 5%; applies from the next parliamentary ballot. Every state starts at 0%.' }, regimes: { fr: 'Démocratie et monarchie', en: 'Democracy and monarchy' }, sourceIds: PL },
  { id: 'no-confidence', category: 'other', name: { fr: 'Motion de défiance', en: 'Vote of no confidence' }, direct: CHAMBER, majority: 'two-thirds-cast', fullTime: true, effect: { fr: 'Révoque le président (ou le Premier ministre d’une monarchie) et ouvre une présidentielle anticipée.', en: 'Removes the president (or a monarchy’s prime minister) and opens an early presidential ballot.' }, conditions: { fr: 'Refusée sans président, pendant une présidentielle ouverte ou avec une autre motion en vote.', en: 'Refused with no president, an open presidential ballot, or another motion in vote.' }, regimes: { fr: 'Démocratie et monarchie', en: 'Democracy and monarchy' }, sourceIds: ['parliament', 'offices'] },
  // Régime
  { id: 'dictatorship', category: 'regime', name: { fr: 'Devenir une dictature', en: 'Become a dictatorship' }, direct: NONE, majority: 'two-thirds-eligible', effect: { fr: 'Le président devient Leader ; fin du parlement, des ministères et des élections.', en: 'President becomes Leader; parliament, ministries and elections end.' }, conditions: { fr: 'Le président en exercice a gagné 3 présidentielles d’affilée, chacune au moins 7 jours après la précédente.', en: 'Sitting president has won 3 presidential elections in a row, each at least 7 days after the last.' }, sourceIds: ['parliament', 'offices'] },
  { id: 'monarchy', category: 'regime', name: { fr: 'Proclamer la monarchie', en: 'Proclaim a monarchy' }, direct: NONE, majority: 'two-thirds-eligible', effect: { fr: 'Suivie d’un scrutin de couronnement de 24 h.', en: 'Followed by a 24-hour coronation ballot.' }, conditions: { fr: 'Le président en exercice a gagné 5 présidentielles d’affilée.', en: 'Sitting president has won 5 presidential elections in a row.' }, sourceIds: PL },
  { id: 'republic', category: 'regime', name: { fr: 'Proclamer la République', en: 'Proclaim the Republic' }, direct: NONE, majority: 'two-thirds-eligible', effect: { fr: 'Fin de la monarchie ; le Monarque vote et ne peut pas opposer son veto.', en: 'Ends the monarchy; the Monarch votes and cannot veto it.' }, regimes: { fr: 'Monarchie', en: 'Monarchy' }, sourceIds: PL },
  { id: 'one-party', category: 'regime', name: { fr: 'Déclarer un État à parti unique', en: 'Declare a one-party state' }, direct: NONE, majority: 'two-thirds-eligible', effect: { fr: 'Tous les sièges au plus grand parti ; son chef devient chef d’État ; fin des élections.', en: 'All seats go to the largest party; its leader becomes head of state; elections stop.' }, conditions: { fr: 'Démocratie, au moins un parti avec un siège.', en: 'Democracy, at least one party holding a seat.' }, sourceIds: PL },
  { id: 'end-one-party', category: 'regime', name: { fr: 'Fin du parti unique', en: 'End the one-party state' }, direct: NONE, majority: 'two-thirds-mps', effect: { fr: 'Retour à la démocratie ; élection au premier minuit UTC au moins 72 h plus tard.', en: 'Returns to democracy with an election at the first UTC midnight at least 72 hours later.' }, regimes: { fr: 'Parti unique', en: 'One-party state' }, sourceIds: PL },
  { id: 'military-rule', category: 'regime', name: { fr: 'Déclarer le régime militaire', en: 'Declare military rule' }, direct: NONE, majority: 'two-thirds-eligible', effect: { fr: 'Un conseil (ministre de la Défense + deux généraux) gouverne guerre, taxes, budget et ordres FX pendant exactement 14 jours, puis retour à la démocratie.', en: 'A council (Defense minister plus two generals) rules war, taxes, budget and FX orders for exactly 14 days, then democracy returns.' }, conditions: { fr: 'Démocratie en guerre, avec un ministre de la Défense.', en: 'Democracy, at war, with a Defense minister.' }, sourceIds: ['parliament', 'offices'] },
  { id: 'restore-democracy', category: 'regime', name: { fr: 'Restaurer la démocratie', en: 'Restore democracy' }, direct: { fr: 'Décret du Leader', en: 'Leader’s decree' }, majority: 'decree', effect: { fr: 'Une élection législative suit.', en: 'A parliamentary election follows.' }, regimes: { fr: 'Dictature', en: 'Dictatorship' }, sourceIds: PL },
];

export type RegimeId = 'democracy' | 'monarchy' | 'one-party' | 'military' | 'dictatorship';

export type RegimeEntry = {
  id: RegimeId;
  name: T;
  head: T;
  cabinet: T;
  elections: T;
  laws: T;
  direct: T;
  salary: T;
  specials: T;
  enter: T;
  leave: T;
};

export const REGIMES: RegimeEntry[] = [
  {
    id: 'democracy',
    name: { fr: 'Démocratie (présidentielle)', en: 'Democracy (presidential)' },
    head: { fr: 'Président élu tous les 14 jours', en: 'President elected every 14 days' },
    cabinet: { fr: 'Jusqu’à 4 ministres nommés par le président', en: 'Up to 4 ministers appointed by the president' },
    elections: { fr: 'Législatives et présidentielle tous les 14 jours', en: 'Parliamentary and presidential every 14 days' },
    laws: { fr: '24 h ; simple, 2/3 exprimés ou 2/3 éligibles selon la loi ; règlement anticipé des lois ordinaires', en: '24 h; simple, 2/3 cast or 2/3 eligible depending on the law; routine laws settle early' },
    direct: { fr: 'Président et ministres adoptent directement les lois de leur ressort', en: 'President and ministers enact laws in their scope directly' },
    salary: { fr: 'Président 10, ministre 5 (par région, × City Score)', en: 'President 10, minister 5 (per region, × City Score)' },
    specials: { fr: 'Régime par défaut de tout nouvel État', en: 'Default regime of every new state' },
    enter: { fr: 'Par défaut ; restauration après dictature ; fin du parti unique ; fin du régime militaire ; proclamation de la République', en: 'Default; restored after dictatorship; end of one-party state; end of military rule; Republic proclaimed' },
    leave: { fr: 'Dictature, monarchie, parti unique ou régime militaire (lois de régime)', en: 'Dictatorship, monarchy, one-party state or military rule (regime laws)' },
  },
  {
    id: 'monarchy',
    name: { fr: 'Monarchie constitutionnelle', en: 'Constitutional monarchy' },
    head: { fr: 'Monarque à vie ; le vainqueur de la présidentielle devient Premier ministre (pouvoirs du président)', en: 'Monarch for life; the presidential winner becomes Prime Minister (president’s powers)' },
    cabinet: { fr: 'Conservé', en: 'Kept' },
    elections: { fr: 'Législatives et présidentielle (pour le Premier ministre)', en: 'Parliamentary and presidential (for the Prime Minister)' },
    laws: { fr: 'Toutes les lois durent 24 h complètes ; le Monarque vote', en: 'Every law runs the full 24 hours; the Monarch votes' },
    direct: { fr: 'Aucune adoption directe', en: 'No direct enactment' },
    salary: { fr: 'Monarque 20, Premier ministre 10, ministre 5', en: 'Monarch 20, Prime Minister 10, minister 5' },
    specials: { fr: 'Veto sur toute loi en vote (bloquée 7 jours) ; édit royal 1/jour ; récompense royale ≤ 5 % du trésor en or 1/semaine ; héritier niveau 10 + 14 jours, changeable tous les 7 jours ; abdication', en: 'Veto over any law in vote (blocked 7 days); royal edict once a day; royal reward ≤ 5% of treasury gold once a week; heir level 10 + 14 days, changeable every 7 days; abdication' },
    enter: { fr: 'Président en exercice vainqueur de 5 présidentielles d’affilée, loi à 2/3 des éligibles, puis couronnement 24 h', en: 'Sitting president with 5 presidential wins in a row, law at 2/3 eligible, then 24-hour coronation' },
    leave: { fr: 'Proclamer la République (2/3 des éligibles, Monarque inclus, sans veto)', en: 'Proclaim the Republic (2/3 eligible, Monarch included, no veto)' },
  },
  {
    id: 'one-party',
    name: { fr: 'État à parti unique', en: 'One-party state' },
    head: { fr: 'Chef du parti au pouvoir, élu par les membres tous les 14 jours (24 h)', en: 'Ruling party’s leader, elected by members every 14 days (24 h)' },
    cabinet: { fr: 'Conservé', en: 'Kept' },
    elections: { fr: 'Aucune élection législative ni présidentielle', en: 'No parliamentary or presidential elections' },
    laws: { fr: 'Seuls les membres du parti votent ; 12 h ; lois à 2/3 adoptées à la majorité simple des exprimés, sauf les lois de régime', en: 'Only ruling-party members vote; 12 h; laws needing 2/3 pass on a simple majority of votes cast, except regime laws' },
    direct: { fr: 'Les offices adoptent toujours directement', en: 'Offices still enact directly' },
    salary: { fr: 'Chef du parti 10, ministre 5', en: 'Party leader 10, minister 5' },
    specials: { fr: 'Tous les sièges au plus grand parti', en: 'All seats to the largest party' },
    enter: { fr: 'Démocratie avec au moins un parti au parlement, loi à 2/3 des éligibles', en: 'Democracy with at least one seated party, law at 2/3 eligible' },
    leave: { fr: 'Oui de 2/3 des élus ; élection au premier minuit UTC ≥ 72 h après', en: 'Yes from 2/3 of MPs; election at first UTC midnight ≥ 72 h later' },
  },
  {
    id: 'military',
    name: { fr: 'Régime militaire', en: 'Military rule' },
    head: { fr: 'Le président garde ses pouvoirs hors des lois du conseil', en: 'President keeps powers outside council laws' },
    cabinet: { fr: 'Conservé ; le président ne peut pas révoquer le ministre de la Défense', en: 'Kept; the president cannot dismiss the Defense minister' },
    elections: { fr: 'Non précisé pendant les 14 jours', en: 'Not stated during the 14 days' },
    laws: { fr: 'Guerre, taxes, budget et ordres FX : décrets du conseil (Défense + 2 généraux), 2 Oui sur 3 ; autres lois au parlement', en: 'War, tax, budget and FX: council decrees (Defense + 2 generals), two Yes of three; other laws stay with parliament' },
    direct: { fr: 'Les autres ministres gardent leurs bureaux mais ne signent pas seuls les lois du conseil', en: 'Other ministers keep their desks but cannot sign council laws alone' },
    salary: { fr: 'Ministre de la Défense 10, général 5, président 10, ministre 5', en: 'Defense minister 10, general 5, president 10, minister 5' },
    specials: { fr: 'Le ministre de la Défense nomme jusqu’à deux généraux (n’importe quels citoyens)', en: 'Defense minister names up to two generals (any citizens)' },
    enter: { fr: 'Démocratie en guerre avec un ministre de la Défense, loi à 2/3 des éligibles', en: 'Democracy at war with a Defense minister, law at 2/3 eligible' },
    leave: { fr: 'Automatique après exactement 14 jours', en: 'Automatic after exactly 14 days' },
  },
  {
    id: 'dictatorship',
    name: { fr: 'Dictature', en: 'Dictatorship' },
    head: { fr: 'Leader (l’ancien président)', en: 'Leader (the former president)' },
    cabinet: { fr: 'Supprimé : les ministres perdent leur poste, aucun nouveau', en: 'Abolished: ministers lose their posts, none may be appointed' },
    elections: { fr: 'Aucune', en: 'None' },
    laws: { fr: 'Chaque loi signée par le Leader est un décret immédiat', en: 'Every law the Leader signs is an immediate decree' },
    direct: { fr: 'Tous les bureaux servis au Leader', en: 'All desks served to the Leader' },
    salary: { fr: 'Leader 15', en: 'Leader 15' },
    specials: { fr: 'Parlement et ministères supprimés', en: 'Parliament and ministries end' },
    enter: { fr: 'Président vainqueur de 3 présidentielles d’affilée (≥ 7 jours d’écart), loi à 2/3 des éligibles', en: 'President with 3 presidential wins in a row (≥ 7 days apart), law at 2/3 eligible' },
    leave: { fr: 'Décret « Restaurer la démocratie », puis élection législative', en: '“Restore democracy” decree, then a parliamentary election' },
  },
];

export type OfficeEntry = { id: string; name: T; powers: T; limits: T };

export const OFFICES: OfficeEntry[] = [
  { id: 'president', name: { fr: 'Président', en: 'President' }, powers: { fr: 'Nomme et révoque le cabinet et les gouverneurs. Adopte directement : taux de taxe, frais de notaire, capitale, frontières, immigration, tous les actes diplomatiques, interdictions d’export, déclarations de guerre. Seul à porter une offre d’achat de région au parlement ou à retirer une offre de vente. Adresse à la nation ; désigne la Gazette officielle.', en: 'Appoints and dismisses the cabinet and governors. Enacts directly: tax rates, notary fee, capital move, borders, immigration, every diplomacy act, export bans, war declarations. Only office that can put a region-purchase offer to parliament or withdraw a region-sale offer. Addresses the nation; designates the Official Gazette.' }, limits: { fr: 'Ne peut pas adopter directement les ordres FX ni les nouveaux bâtiments (ministre de l’Économie). Ne peut pas se nommer ministre.', en: 'Cannot directly enact FX orders or new buildings (Economy minister). Cannot appoint themselves.' } },
  { id: 'economy', name: { fr: 'Ministre de l’Économie', en: 'Economy minister' }, powers: { fr: 'Les quatre taux de taxe et les frais de notaire ; ordres FX du gouvernement ; nouveaux bâtiments en direct ; interdictions d’export ; transferts vers ses régions autonomes.', en: 'The four tax rates and the notary fee; government FX orders; new buildings directly; export bans; transfers to own autonomous regions.' }, limits: { fr: 'Un portefeuille à la fois ; citoyen de l’État.', en: 'One portfolio at a time; citizen of the state.' } },
  { id: 'foreign', name: { fr: 'Ministre des Affaires étrangères', en: 'Foreign minister' }, powers: { fr: 'Alliances (proposer, accepter, renouveler, rompre), embargos, accords commerciaux ; répond aux offres ou les envoie au parlement ; ouvre et ferme les frontières.', en: 'Alliances (propose, accept, renew, end), embargoes, trade agreements; answers offers or sends them to parliament; opens and closes borders.' }, limits: { fr: 'Perd le poste en prenant une autre citoyenneté.', en: 'Loses the post on taking another citizenship.' } },
  { id: 'interior', name: { fr: 'Ministre de l’Intérieur', en: 'Interior minister' }, powers: { fr: 'Demandes de citoyenneté et de permis ; révocation des permis ; politique d’immigration ; nomme et révoque les gouverneurs ; adresse à la nation ; Gazette officielle.', en: 'Citizenship and permit applications; revokes permits; immigration policy; appoints and dismisses governors; addresses the nation; Official Gazette.' }, limits: { fr: 'Adresse à la nation partagée avec le président : une toutes les 6 h.', en: 'Nation address shared with the president: one every 6 hours.' } },
  { id: 'defense', name: { fr: 'Ministre de la Défense', en: 'Defense minister' }, powers: { fr: 'Suit les guerres et les déclarations en vote ; déclare la guerre en direct ; dirige le conseil militaire et nomme deux généraux sous régime militaire.', en: 'Oversees wars and declarations in vote; declares war directly; heads the military council and names two generals under military rule.' }, limits: { fr: 'Sous régime militaire, le président ne peut pas le révoquer.', en: 'Under military rule, the president cannot dismiss them.' } },
  { id: 'governor', name: { fr: 'Gouverneur (région autonome)', en: 'Governor (autonomous region)' }, powers: { fr: 'Taxe sur le revenu et de production de la région (0–50 %) ; construit (1–25) depuis le trésor régional ; transferts ; une annonce par jour.', en: 'Region’s income and production tax (0–50%); builds (1–25) from the regional treasury; transfers; one announcement a day.' }, limits: { fr: 'Citoyen actif, ni chef d’État, ni ministre, ni général ; une région. Pendant une guerre sur la région : aucune sortie de fonds.', en: 'Active citizen, not head of state, minister or general; one region. During a war on the region: no funds out.' } },
];
