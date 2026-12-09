import type { Ruleset } from '@/lib/rules/u29-2026-12-06';
import { Check, fail, ok } from './result';

/*
 * Fiches 16 et 18 — règles relues le 9 décembre 2026 dans « Parties & Elections »
 * et « Parliament & Laws » (màj 5 décembre). Simulations conditionnelles : les votes
 * saisis sont des hypothèses, jamais une prédiction.
 */

/* ---------- Répartition des sièges : plus forts restes, seuil, égalités ---------- */

export type SeatParty = { name: string; votes: number; /** rang d'ancienneté : 1 = le plus ancien */ age: number; members: number | null };

export type SeatInput = { seats: number; threshold: number; parties: SeatParty[] };

export type SeatRow = {
  name: string;
  votes: number;
  share: number;
  eligible: boolean;
  quota: number;
  automatic: number;
  remainder: number;
  remainderSeat: boolean;
  seats: number;
  seatShare: number;
  vacant: number;
};

export type SeatResult = {
  totalVotes: number;
  quota: number;
  thresholdApplied: boolean;
  rows: SeatRow[];
  remainderSeats: number;
  majority: number;
  twoThirds: number;
  /** Voix supplémentaires nécessaires à chaque parti pour gagner un siège, toutes choses égales par ailleurs. */
  nextSeatVotes: { name: string; votes: number | null }[];
};

export function allocateSeats(seats: number, threshold: number, parties: SeatParty[]): { rows: SeatRow[]; quota: number; thresholdApplied: boolean; totalVotes: number } {
  const total = parties.reduce((a, p) => a + p.votes, 0);
  const withVotes = parties.filter((p) => p.votes > 0);
  let thresholdApplied = threshold > 0;
  let eligible = withVotes.filter((p) => total > 0 && p.votes / total >= threshold);
  // Si aucun parti n'atteint le seuil, il est ignoré pour ce scrutin.
  if (eligible.length === 0) {
    eligible = withVotes;
    thresholdApplied = false;
  }
  const eligibleVotes = eligible.reduce((a, p) => a + p.votes, 0);
  const quota = eligibleVotes > 0 ? eligibleVotes / seats : 0;
  const rows: SeatRow[] = parties.map((p) => {
    const isEl = eligible.includes(p);
    const q = isEl && eligibleVotes > 0 ? (p.votes * seats) / eligibleVotes : 0;
    const auto = Math.floor(q + 1e-12);
    return { name: p.name, votes: p.votes, share: total ? p.votes / total : 0, eligible: isEl, quota: q, automatic: auto, remainder: q - auto, remainderSeat: false, seats: auto, seatShare: 0, vacant: 0 };
  });
  let left = seats - rows.reduce((a, r) => a + r.automatic, 0);
  const order = rows
    .map((r, k) => ({ r, k }))
    .filter(({ r }) => r.eligible)
    // Plus fort reste ; égalité → plus de voix ; puis parti le plus ancien.
    .sort((x, y) => y.r.remainder - x.r.remainder || y.r.votes - x.r.votes || (parties[x.k]!.age - parties[y.k]!.age));
  for (const { r } of order) {
    if (left <= 0) break;
    r.seats += 1;
    r.remainderSeat = true;
    left -= 1;
  }
  for (const [k, r] of rows.entries()) {
    r.seatShare = r.seats / seats;
    const m = parties[k]!.members;
    r.vacant = m === null ? 0 : Math.max(0, r.seats - m);
  }
  return { rows, quota, thresholdApplied, totalVotes: total };
}

export function seatSimulation(rs: Ruleset, i: SeatInput) {
  const c = new Check();
  if (!(rs.politics.seatSizes.value as readonly number[]).includes(i.seats)) c.add(`Taille du parlement : ${rs.politics.seatSizes.value.join(', ')} sièges.`, 'seats');
  if (!(rs.politics.thresholds.value as readonly number[]).includes(i.threshold)) c.add('Seuil électoral : 0 %, 3 % ou 5 %.', 'threshold');
  if (i.parties.length < 1) c.add('Ajoute au moins un parti.', 'parties');
  if (i.parties.length > 20) c.add('20 partis au maximum dans l’outil.', 'parties');
  i.parties.forEach((p, k) => {
    c.int(`parties.${k}.votes`, `Voix de ${p.name || `parti ${k + 1}`}`, p.votes, 0, 1_000_000);
    c.optInt(`parties.${k}.members`, `Membres de ${p.name || `parti ${k + 1}`}`, p.members, 0, 100_000);
    if (!p.name.trim()) c.add(`Parti ${k + 1} : nom requis.`, `parties.${k}.name`);
  });
  if (c.failed) return fail<SeatResult>(c.errors);
  if (i.parties.every((p) => p.votes === 0)) {
    return fail<SeatResult>([{ field: 'parties', message: 'Aucune voix : si personne ne vote, le parlement sortant reste en place (aucune répartition).' }]);
  }
  const base = allocateSeats(i.seats, i.threshold, i.parties);
  const nextSeatVotes = i.parties.map((p, k) => {
    // Plus petit ajout de voix (recherche bornée) qui fait gagner un siège à ce parti.
    const now = base.rows[k]!.seats;
    for (let add = 1; add <= 5000; add++) {
      const trial = i.parties.map((q, j) => (j === k ? { ...q, votes: q.votes + add } : q));
      if (allocateSeats(i.seats, i.threshold, trial).rows[k]!.seats > now) return { name: p.name, votes: add };
    }
    return { name: p.name, votes: null };
  });
  return ok(
    rs,
    {
      totalVotes: base.totalVotes,
      quota: base.quota,
      thresholdApplied: base.thresholdApplied,
      rows: base.rows,
      remainderSeats: base.rows.filter((r) => r.remainderSeat).length,
      majority: Math.floor(i.seats / 2) + 1,
      twoThirds: Math.ceil((2 * i.seats) / 3),
      nextSeatVotes,
    },
    {
      sourceIds: ['politics', 'parliament'],
      assumptions: [
        'Méthode du jeu : plus forts restes, proportionnellement aux voix des partis.',
        'Un parti sans voix n’a aucun siège. Seuil calculé sur les voix valides des partis ; ignoré si aucun parti ne l’atteint.',
        'Égalité pour le dernier siège : le parti qui a le plus de voix, puis le plus ancien (rang 1 = le plus ancien).',
        'Les sièges d’un parti sont occupés par le chef, les secrétaires puis les membres par ancienneté ; au-delà de l’effectif, ils restent vacants.',
        'Simulation à partir des voix saisies : ce n’est pas une prédiction.',
      ],
      warnings: base.rows.some((r) => r.vacant > 0) ? ['Un parti gagne plus de sièges qu’il n’a de membres : les sièges en trop restent vacants jusqu’à de nouvelles adhésions.'] : [],
    },
  );
}

/* ---------- Majorités parlementaires (fiche 18) ---------- */

export type LawRule = 'simple' | 'two-thirds-cast' | 'two-thirds-eligible' | 'one-party-simple';

export const LAW_RULES: Record<LawRule, { label: string; detail: string }> = {
  simple: { label: 'Loi ordinaire', detail: 'Adoptée si les Oui sont plus nombreux que les Non ; abstentions neutres ; égalité = rejet.' },
  'two-thirds-cast': {
    label: 'Deux tiers des exprimés',
    detail: 'Indépendance, vente/achat de région, autonomie (octroi/révocation), union, seuil électoral, motion de censure : Oui ≥ 2/3 des Oui + Non.',
  },
  'two-thirds-eligible': {
    label: 'Deux tiers des éligibles',
    detail: 'Changements de régime : Oui ≥ 2/3 de tous les votants éligibles (président + sièges, arrondi au supérieur) ; abstention et silence comptent Non.',
  },
  'one-party-simple': { label: 'État à parti unique', detail: 'Vote de 12 h, majorité simple des exprimés, même pour les lois à deux tiers (les lois de régime gardent leur seuil).' },
};

export type MajorityInput = { rule: LawRule; seats: number; president: boolean; vacant: number; yes: number; no: number; abstain: number };

export type MajorityResult = {
  voters: number;
  notVoted: number;
  passes: boolean;
  /** Oui nécessaires dans la situation actuelle des Non (ou des éligibles). */
  yesNeeded: number;
  margin: number;
  certain: 'pass' | 'fail' | null;
  explanation: string;
};

export function majority(rs: Ruleset, i: MajorityInput) {
  const c = new Check();
  c.int('seats', 'Sièges', i.seats, 1, 60);
  c.int('vacant', 'Sièges vacants', i.vacant, 0, 60);
  c.int('yes', 'Oui', i.yes, 0, 61);
  c.int('no', 'Non', i.no, 0, 61);
  c.int('abstain', 'Abstentions', i.abstain, 0, 61);
  if (c.failed) return fail<MajorityResult>(c.errors);
  const voters = i.seats - i.vacant + (i.president ? 1 : 0);
  if (i.vacant > i.seats) return fail<MajorityResult>([{ field: 'vacant', message: 'Plus de sièges vacants que de sièges.' }]);
  if (i.yes + i.no + i.abstain > voters) return fail<MajorityResult>([{ field: 'yes', message: `Plus de votes (${i.yes + i.no + i.abstain}) que de votants possibles (${voters}).` }]);
  const notVoted = voters - i.yes - i.no - i.abstain;

  let passes = false;
  let yesNeeded = 0;
  let explanation = '';
  // Issue certaine : les votants restants ne peuvent plus changer le résultat.
  let certain: MajorityResult['certain'] = null;
  if (i.rule === 'simple' || i.rule === 'one-party-simple') {
    passes = i.yes > i.no;
    yesNeeded = i.no + 1;
    if (i.yes > i.no + notVoted) certain = 'pass';
    else if (i.no >= i.yes + notVoted) certain = 'fail';
    explanation = `Il faut plus de Oui que de Non : ${yesNeeded} Oui face à ${i.no} Non.`;
  } else if (i.rule === 'two-thirds-cast') {
    const cast = i.yes + i.no;
    passes = cast > 0 && 3 * i.yes >= 2 * cast;
    yesNeeded = 2 * i.no; // Oui ≥ 2/3 (Oui+Non) ⇔ Oui ≥ 2 × Non
    yesNeeded = Math.max(yesNeeded, 1);
    if (3 * i.yes >= 2 * (i.yes + i.no + notVoted)) certain = 'pass';
    else if (3 * (i.yes + notVoted) < 2 * (i.yes + notVoted + i.no)) certain = 'fail';
    explanation = `Oui ≥ deux tiers des Oui et Non : avec ${i.no} Non, il faut au moins ${yesNeeded} Oui. Ces lois durent toujours 24 h.`;
  } else {
    yesNeeded = Math.ceil((2 * voters) / 3);
    passes = i.yes >= yesNeeded;
    if (passes) certain = 'pass';
    else if (i.yes + notVoted < yesNeeded) certain = 'fail';
    explanation = `Oui ≥ deux tiers de ${voters} votants éligibles, arrondi au supérieur : ${yesNeeded} Oui. Abstention et silence comptent Non.`;
  }
  if (i.rule === 'two-thirds-cast' || i.rule === 'one-party-simple') {
    // Durée pleine : pas de clôture anticipée pour ces textes (sauf parti unique : 12 h).
    if (i.rule === 'two-thirds-cast') certain = null;
  }
  return ok(
    rs,
    { voters, notVoted, passes, yesNeeded, margin: i.yes - yesNeeded, certain, explanation },
    {
      sourceIds: ['parliament', 'politics'],
      assumptions: [
        'Votants : les titulaires actuels des sièges, plus le président s’il est coché. Un siège vacant ne vote pas.',
        LAW_RULES[i.rule].detail,
        'Clôture anticipée : une loi ordinaire se règle dès que l’issue est certaine ; les lois de délibération (guerre, territoire, élections anticipées) et celles à deux tiers des exprimés durent toujours leur durée complète.',
      ],
      warnings: i.rule === 'one-party-simple' ? ['En État à parti unique, seuls les membres du parti au pouvoir siègent.'] : [],
    },
  );
}

/* ---------- Calendrier électoral (fiche 16) ---------- */

export type CalendarInput = {
  /** Création de l'État (ISO UTC) — premier scrutin à minuit UTC ≥ 72 h après. Facultatif. */
  stateFormed: string | null;
  /** Ouverture du dernier scrutin législatif connu (ISO UTC). Facultatif. */
  lastParliamentaryOpen: string | null;
  /** Date de citoyenneté d'un joueur (ISO UTC), pour savoir à partir de quand il vote. Facultatif. */
  citizenSince: string | null;
  cycles: number;
};

export type CalendarEvent = { label: string; start: string; end: string; kind: 'parliamentary' | 'presidential' };

export type CalendarResult = { events: CalendarEvent[]; voterFrom: string | null; basis: 'formed' | 'last' };

const H = 3600_000;

export function firstBallot(formedMs: number, delayHours: number): number {
  const t = formedMs + delayHours * H;
  const d = new Date(t);
  const midnight = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  return midnight === t ? t : midnight + 24 * H;
}

export function electionCalendar(rs: Ruleset, i: CalendarInput) {
  const c = new Check();
  const parse = (v: string | null, field: string, label: string) => {
    if (!v) return null;
    const t = Date.parse(v);
    if (Number.isNaN(t)) {
      c.add(`${label} : date invalide.`, field);
      return null;
    }
    return t;
  };
  const formed = parse(i.stateFormed, 'stateFormed', 'Création de l’État');
  const last = parse(i.lastParliamentaryOpen, 'lastParliamentaryOpen', 'Dernier scrutin');
  const citizen = parse(i.citizenSince, 'citizenSince', 'Citoyenneté');
  c.int('cycles', 'Nombre de cycles', i.cycles, 1, 12);
  if (formed === null && last === null) c.add('Renseigne la création de l’État ou l’ouverture du dernier scrutin législatif.', 'lastParliamentaryOpen');
  if (c.failed) return fail<CalendarResult>(c.errors);
  const p = rs.politics;
  const start = last ?? firstBallot(formed as number, p.firstBallotDelayHours.value);
  const events: CalendarEvent[] = [];
  for (let k = 0; k < i.cycles; k++) {
    const open = start + k * p.cycleDays.value * 24 * H;
    const close = open + p.ballotHours.value * H;
    const pres = close + p.presidentialDelayHours.value * H;
    events.push({ label: `Législatives ${k + 1}`, start: new Date(open).toISOString(), end: new Date(close).toISOString(), kind: 'parliamentary' });
    events.push({ label: `Présidentielle ${k + 1}`, start: new Date(pres).toISOString(), end: new Date(pres + p.ballotHours.value * H).toISOString(), kind: 'presidential' });
  }
  return ok(
    rs,
    {
      events,
      voterFrom: citizen === null ? null : new Date(citizen + p.voter.value.citizenDays * 24 * H).toISOString(),
      basis: (last !== null ? 'last' : 'formed') as CalendarResult['basis'],
    },
    {
      sourceIds: ['politics', 'parliament'],
      status: 'estimate',
      assumptions: [
        `Premier scrutin : premier minuit UTC au moins ${p.firstBallotDelayHours.value} h après la création de l’État ; ensuite tous les ${p.cycleDays.value} jours à partir de l’ouverture précédente.`,
        `Chaque scrutin dure ${p.ballotHours.value} h ; la présidentielle ouvre ${p.presidentialDelayHours.value} h après la clôture des législatives.`,
        `Pour voter : niveau ${p.voter.value.minLevel} et ${p.voter.value.citizenDays} jours de citoyenneté (un changement de région dans le même pays garde l’ancienneté).`,
        'Une élection anticipée par loi rouvre le cycle à partir de sa propre ouverture ; une panne retarde l’ouverture, le scrutin dure alors 24 h à partir de ce moment.',
        `Si personne ne vote et que l’État n’a pas encore de parlement, le scrutin est rejoué ${p.noParliamentRetryDays.value} jours après sa clôture.`,
      ],
      warnings: ['Calendrier théorique : une loi d’élections anticipées, un changement de régime ou une panne le décale.'],
    },
  );
}
