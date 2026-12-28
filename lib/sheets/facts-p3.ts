import { fmtInt, fmtNum } from '@/lib/formatting';
import { companyLevelExp } from '@/lib/formulas/industry';
import { travelMinutesU29 } from '@/lib/formulas/logistics';
import type { Ruleset } from '@/lib/rules/u29-2026-12-28';
import type { Fact } from './facts';

/** Repères clés des fiches de la phase 3, tous tirés du référentiel actif. */
export function phase3Facts(rs: Ruleset, id: string): Fact[] {
  const pct = (x: number) => `${fmtNum(x * 100, 0)} %`;
  switch (id) {
    case '06': {
      const f = rs.companies.founding.value;
      return [
        { value: '7', unit: 'matières', label: 'extraites par les Resource Plants' },
        { value: '5 + 5', unit: 'matières', label: 'par composant de Light Industry' },
        { value: '4', unit: 'armes', label: 'valeur d’un navire ou d’un drone de même tier' },
        { value: `${f.raw}–${f.heavy}`, unit: 'gold', label: `fondation, niveau ${f.minLevel} requis` },
      ];
    }
    case '11':
      return [
        { value: `${rs.war.hours.value.land} h`, unit: 'guerre', label: 'les dégâts totaux décident' },
        { value: 'lieu', unit: 'camp', label: 'on combat pour qui tient la région où l’on est' },
        { value: `${pct(rs.war.devastation.value.base)}–${pct(rs.war.devastation.value.base + rs.war.devastation.value.coef)}`, unit: 'rasé', label: 'bâtiments perdus par le perdant' },
        { value: `${rs.war.failedAttackCooldownDays.value} j`, unit: 'attente', label: 'après une attaque ratée sur la même région' },
      ];
    case '12':
      return [
        { value: '24 + 24 h', unit: 'phases', label: 'débarquement puis assaut' },
        { value: `${rs.combat.heavyBlock.value}`, unit: 'énergie', label: 'bloc entier par frappe de navires' },
        { value: '⌊(A − D) / 2⌋', unit: 'avance', label: 'de l’attaquant à l’assaut' },
        { value: 'toute', unit: 'distance', label: 'entre deux côtes de la même mer' },
      ];
    case '13': {
      const r = rs.war.rebellion.value;
      return [
        { value: `${r.points}`, unit: 'soutiens', label: 'joueurs présents pour lancer la rébellion' },
        { value: `${r.supportGold}`, unit: 'gold brûlés', label: 'par soutien' },
        { value: `${r.cooldownDays} j`, unit: 'attente', label: 'après une rébellion écrasée' },
        { value: `${r.newStateCitizens}`, unit: 'citoyens actifs', label: 'pour former un nouvel État' },
      ];
    }
    case '14':
      return [
        { value: `+${pct(rs.combat.militaryIndexBonus.value.coef)}`, unit: 'militaire', label: 'à l’indice 10, électricité pleine' },
        { value: `+${pct(rs.combat.nationalismBonus.value)}`, unit: 'nationalisme', label: 'idéologie de l’État' },
        { value: `+${pct(rs.combat.forwardCommandMax.value)}`, unit: 'commandement', label: 'convoi au niveau maximal' },
        { value: `×${fmtNum(rs.combat.capitalLossFactor.value, 1)}`, unit: 'malus', label: 'capitale perdue < 30 jours' },
      ];
    case '15':
      return [
        { value: '1 440', unit: 'énergie / jour', label: 'régénération sans bonus' },
        { value: `${rs.energy.foodDailyUnits.value.base}`, unit: 'rations / jour', label: `${rs.energy.foodDailyUnits.value.premium} en Premium` },
        { value: fmtNum(rs.energy.drinkPrice.value, 2), unit: 'gold / point', label: 'boissons, 10 min entre deux' },
        { value: `${rs.goldRush.dailyCap.value}`, unit: 'gold / jour', label: 'Gold Rush du week-end' },
      ];
    case '17': {
      const s = rs.government.salaryBase.value;
      return [
        { value: '4', unit: 'ministres', label: 'Économie, Étrangères, Intérieur, Défense' },
        { value: `${s.president}`, unit: 'gold / région', label: 'base du président, × City Score' },
        { value: `${rs.government.addressCooldownHours.value} h`, unit: 'adresse', label: 'entre deux adresses à la nation' },
        { value: `${rs.government.inactivityDays.value} j`, unit: 'inactivité', label: 'libèrent tout office' },
      ];
    }
    case '19':
      return [
        { value: '5', unit: 'régimes', label: 'démocratie par défaut' },
        { value: '2/3', unit: 'des éligibles', label: 'pour la plupart des lois de régime' },
        { value: `${rs.government.dictatorshipWins.value.wins} / ${rs.government.monarchyWins.value}`, unit: 'victoires', label: 'pour proposer dictature / monarchie' },
        { value: `${rs.government.militaryRuleDays.value} j`, unit: 'régime militaire', label: 'puis retour à la démocratie' },
      ];
    case '20': {
      const e = rs.ideologies.effects.value;
      return [
        { value: `+${pct(e.nationalism.damage ?? 0)}`, unit: 'dégâts', label: 'Nationalisme' },
        { value: `+${pct(e.socialism.work ?? 0)}`, unit: 'production', label: 'Socialisme' },
        { value: `−${pct(-(e.liberalism.training ?? 0))}`, unit: 'entraînement', label: 'Libéralisme' },
        { value: `+${pct(e.conservatism.regen ?? 0)}`, unit: 'régénération', label: `Conservatisme ; changement après ${rs.ideologies.changeCooldownDays.value} j` },
      ];
    }
    case '21':
      return [
        { value: '2/3', unit: 'des exprimés', label: 'autonomie, indépendance, vente, union' },
        { value: '0–50 %', unit: 'part du centre', label: 'des taxes d’une région autonome' },
        { value: '7 j', unit: 'offre', label: 'durée d’une offre de vente ou d’union' },
        { value: '1 / 7 j', unit: 'indépendance', label: 'au plus une région tous les 7 jours' },
      ];
    case '22': {
      const o = rs.organizations;
      return [
        { value: fmtInt(o.foundingGold.value), unit: 'gold', label: 'fondation, brûlés depuis le trésor' },
        { value: '2', unit: 'types', label: 'sécurité et coopération' },
        { value: `${o.sgTermDays.value} j`, unit: 'mandat', label: 'du Secrétaire général' },
        { value: `${o.lists.value.max}`, unit: 'États max', label: `par liste, ${o.lists.value.perMember} par membre` },
      ];
    }
    case '23':
      return [
        { value: '6', unit: 'bâtiments', label: '1 à 25 par loi' },
        { value: '10', unit: 'électricité', label: 'produite par une centrale' },
        { value: '0–10', unit: 'indices', label: 'rangs en dixièmes des régions' },
        { value: '×1,3', unit: 'couronne', label: 'première ville du jour' },
      ];
    case '24':
      return [
        { value: '155', unit: 'gold', label: 'pour finir la Chronicle (+ kit et devise)' },
        { value: 'niv. 5', unit: 'vote', label: 'avec 3 jours de citoyenneté' },
        { value: 'niv. 10', unit: 'parti', label: 'fonder un parti' },
        { value: `niv. ${rs.companies.founding.value.minLevel}`, unit: 'entreprise', label: 'fonder une entreprise' },
      ];
    case '25':
      return [
        { value: `${rs.combat.xpPer10.value.weapons[0]}–${rs.combat.xpPer10.value.heavy[4]}`, unit: 'XP / 10 énergie', label: 'au combat, ×2 en Heure dorée' },
        { value: '+3 %', unit: 'stockage', label: 'par point de Force' },
        { value: '5 → 305', unit: 'dégâts / arme', label: 'de 0 à 300 de Force (T1)' },
        { value: '×1 → ×3', unit: 'tier', label: 'de T1 à T5' },
      ];
    case '26':
      return [
        { value: `${rs.companies.maxWorkers.value}`, unit: 'travailleurs', label: 'au plus, un par niveau' },
        { value: '÷ 100', unit: 'salaire', label: 'base + Économie × multiplicateur ÷ 100' },
        { value: fmtInt(companyLevelExp(rs, 'factory', 1, 10)), unit: 'EXP', label: 'pour une usine T1 au niveau 10' },
        { value: pct(rs.companies.closeRefund.value), unit: 'remboursé', label: 'à la fermeture' },
      ];
    case '27':
      return [
        { value: '00:00', unit: 'UTC', label: 'remise à zéro quotidienne' },
        { value: '3', unit: 'missions', label: 'par jour : 40 gold, 80 en Premium ; 3 de plus par semaine' },
        { value: '17–18 h', unit: 'UTC', label: 'Heure dorée' },
        { value: '15–17 h', unit: 'UTC', label: 'Gold Rush, week-end' },
      ];
    case '28':
      return [
        { value: '1 h – 7 j', unit: 'événement', label: 'durée d’un événement en direct' },
        { value: fmtInt(rs.liveEvents.maxRewards.value.gold), unit: 'gold max', label: 'par contributeur' },
        { value: pct(rs.liveEvents.consolation.value), unit: 'consolation', label: 'si au moins la moitié de l’objectif' },
        { value: '1/1000', unit: 'part minimale', label: 'dans un événement majeur' },
      ];
    case '29':
      return [
        { value: '00:00', unit: 'UTC', label: 'missions non réclamées perdues' },
        { value: '72 h', unit: 'annonce', label: 'avant expiration' },
        { value: '3 j', unit: 'vote', label: 'après un changement de citoyenneté' },
        { value: '10 000', unit: 'énergie', label: 'avant la fatigue de travail' },
      ];
    case '30':
      return [
        { value: '15 × n²', unit: 'gold / 7 j', label: 'loyer de l’entrepôt' },
        { value: '1–10', unit: 'niveaux', label: 'place × niveau' },
        { value: pct(rs.warehouse.endBuyback.value), unit: 'rachat', label: 'du surplus à l’expiration' },
        { value: `${rs.warehouse.listingHours.value} h`, unit: 'annonce', label: 'durée de vie' },
      ];
    case '31':
      return [
        { value: `${travelMinutesU29(rs, 1000, 1)} min`, unit: '1 000 km', label: `en T1 ; ${travelMinutesU29(rs, 1000, 5)} min en T5` },
        { value: `${rs.travel.maxPermits.value}`, unit: 'permis', label: 'de travail à la fois' },
        { value: `${rs.travel.citizenshipCooldownDays.value} j`, unit: 'citoyenneté', label: 'entre deux changements' },
        { value: '2 + 1', unit: 'par minute', label: 'céréales + pétrole par région, frontières fermées' },
      ];
    case '32':
      return [
        { value: `niv. ${rs.contracts.minLevel.value}`, unit: 'contrats', label: 'pour les deux joueurs' },
        { value: `${rs.contracts.perDay.value.base}`, unit: 'par jour', label: `${rs.contracts.perDay.value.premium} en Premium` },
        { value: '5–20', unit: 'gold', label: 'frais de notaire par pays' },
        { value: 'T1–T5', unit: 'coursier', label: 'billet selon la distance' },
      ];
    case '33':
      return [
        { value: `${rs.companies.founding.value.heavy}`, unit: 'gold', label: 'fonder une Drone Factory ou une Shipyard' },
        { value: '2 : 1 : 1', unit: 'drone T1', label: 'électronique : construction : carburant' },
        { value: `${rs.combat.heavyBlock.value}`, unit: 'énergie', label: 'bloc entier par frappe' },
        { value: '90 → 9', unit: 'étagère', label: 'drones T1 à T5 au départ' },
      ];
    case '34':
      return [
        { value: `${rs.press.weeklyAward.value.journalist}`, unit: 'gold', label: 'journaliste de la semaine' },
        { value: `${rs.press.weeklyAward.value.newspaper}`, unit: 'gold', label: 'journal de la semaine' },
        { value: '3 / 1', unit: 'points', label: 'par like / par vue unique' },
        { value: `${rs.press.newspaperCost.value}`, unit: 'gold', label: 'fonder un journal' },
      ];
    default:
      return [];
  }
}
