import { companyLevelExp } from '@/lib/formulas/industry';
import { fmtInt, fmtNum } from '@/lib/formatting';
import { energyCapLevel } from '@/lib/formulas/progression';
import { budget } from '@/lib/formulas/gold';
import { weaponsPer10 } from '@/lib/formulas/combat';
import { damagePerWeaponU29 } from '@/lib/formulas/combat-u29';
import { upgradeStep } from '@/lib/formulas/economy-u29';
import type { Ruleset } from '@/lib/rules/u29-2026-12-06';
import { phase3Facts } from './facts-p3';

/**
 * Repères clés des fiches (Partie B §6.4) : toujours calculés depuis le référentiel,
 * jamais recopiés dans le texte. Servent aussi au résumé Discord.
 */
export type Fact = { value: string; unit: string; label: string };

function weeklyRecurring(rs: Ruleset, premium: boolean): number {
  const r = budget(rs, {
    days: 7, premiumMode: premium ? 'all' : 'none', premiumDays: 0, missionsPerDay: rs.daily.missionsPerDay.value, resupply: true,
    streakStart: 1, missedDays: [], goldRushDays: 0, goldRushEnergy: 0, drinksBought: 0, consumables: 0, otherExpenses: 0,
    tradeNet: 0, levelFrom: null, levelTo: null, otherOneOff: 0, weeklyWar: false, weeklyOthers: 0, weeklyLevel: null,
  });
  return r.ok ? r.value.result.recurring : 0;
}

export function sheetFacts(rs: Ruleset, sheetId: string): Fact[] {
  switch (sheetId) {
    case '01': {
      const e = rs.progression.energyMax.value;
      return [
        { value: fmtInt(e.cap), unit: 'énergie max', label: `atteinte au niveau ${energyCapLevel(rs)}` },
        { value: `${rs.progression.levelRewardPerLevel.value} ×`, unit: 'niveau atteint', label: 'gold par niveau gagné' },
        { value: fmtInt(rs.training.costPerTargetPoint.value), unit: 'gold / point visé', label: 'coût d’un entraînement, sans énergie' },
        { value: `×${rs.progression.goldenHourMultiplier.value}`, unit: 'XP', label: `Heure dorée, ${rs.progression.goldenHourUtc.value.startHour}–${rs.progression.goldenHourUtc.value.endHour} h UTC` },
      ];
    }
    case '02':
      return [
        { value: `${rs.convoys.feeCoef.value} × L²`, unit: 'gold', label: 'frais d’ouverture au niveau L' },
        { value: '× L²', unit: 'matériaux', label: 'quantités du niveau 1 multipliées' },
        { value: `${rs.convoys.buildDays.value} + ${rs.convoys.bonusDays.value}`, unit: 'jours', label: 'chantier puis bonus' },
        { value: rs.convoys.slotLevels.value.join(' / '), unit: 'niveaux', label: `emplacements normaux, +${rs.convoys.premiumExtraSlots.value} Premium` },
      ];
    case '03':
      return [
        { value: fmtInt(weeklyRecurring(rs, false)), unit: 'gold / semaine', label: `récompenses quotidiennes ; ${fmtInt(weeklyRecurring(rs, true))} avec Premium` },
        { value: `≤ ${fmtInt(rs.goldRush.dailyCap.value)}`, unit: 'gold / jour', label: `Gold Rush, sam. et dim. ${rs.goldRush.hoursUtc.value.startHour}–${rs.goldRush.hoursUtc.value.endHour} h UTC` },
        { value: `${fmtNum(rs.worldBank.minPrice100.value, 2)}–${fmtNum(rs.worldBank.maxPrice100.value, 2)}`, unit: 'gold / 100', label: 'prix de rachat de la Banque mondiale' },
        { value: `1 → ${rs.worldBank.fxUnitsPerGold.value}`, unit: 'gold → devise', label: 'conversion à la Banque mondiale, sans rachat garanti' },
      ];
    case '04': {
      const u = rs.companies.upgrade.value;
      return [
        { value: `${u.goldPerLevel} × n`, unit: 'gold', label: 'pour passer au niveau n' },
        { value: fmtInt(upgradeStep(rs, 5).burn), unit: 'unités brûlées', label: 'pour passer au niveau 5 (fer ou produit)' },
        { value: `${fmtInt(rs.companies.productStore.value.factory)} × L`, unit: 'unités', label: 'stock de produit d’une usine' },
        { value: fmtInt(companyLevelExp(rs, 'raw', 1, 5)), unit: 'EXP', label: 'requise au niveau 5 (Resource Plant, formule déduite)' },
      ];
    }
    case '05': {
      const f = rs.production.fatigue.value;
      return [
        { value: `×${fmtNum(rs.production.rawYield.value, 2)}`, unit: 'y_raw', label: 'rendement des producteurs de matière' },
        { value: fmtInt(f.F), unit: 'énergie / jour', label: `avant fatigue ; ${fmtInt(f.premiumF)} Premium` },
        { value: `${rs.production.rawPerUnit.value[0]}–${rs.production.rawPerUnit.value[4]}`, unit: 'matière / unité', label: 'usines T1 à T5' },
        { value: `×${fmtNum(rs.production.pioneer.value.full, 2)}`, unit: 'pionnier', label: `jusqu’à ${rs.production.pioneer.value.fullUpTo} joueurs actifs` },
      ];
    }
    case '07': {
      const t = rs.market.tax.value;
      return [
        { value: `${fmtNum(t.minRate * 100, 0)}–${fmtNum(t.maxRate * 100, 0)} %`, unit: 'taux', label: 'taxes fixées par chaque pays' },
        { value: '⌊ ⌋', unit: 'arrondi', label: `au centime inférieur, minimum ${fmtNum(t.minMoneyTax, 2)}` },
        { value: '0 %', unit: 'import', label: 'avec un accord commercial actif' },
        { value: `${fmtNum(rs.market.frontierLevy.value * 100, 0)} %`, unit: 'prélèvement', label: 'pour un joueur sans pays' },
      ];
    }
    case '08': {
      const e = rs.energy;
      return [
        { value: `${e.regenPerMinute.value} / min`, unit: 'régénération', label: `×${e.goldenHourRegenMultiplier.value} pendant l’Heure dorée` },
        { value: `${e.foodEnergy.value[0]}–${e.foodEnergy.value[4]}`, unit: 'énergie / ration', label: `${e.foodDailyUnits.value.base} rations par jour, ${e.foodDailyUnits.value.premium} Premium` },
        { value: fmtNum(e.drinkPrice.value, 2), unit: 'gold / point', label: `boissons, ${e.drinkCooldownMinutes.value} min entre deux` },
        { value: `+${fmtNum(e.conservatismRegen.value * 100, 0)} %`, unit: 'régénération', label: 'en État conservateur' },
      ];
    }
    case '09': {
      const b = rs.combat.energyBlock.value;
      return [
        { value: `${b.size}`, unit: 'énergie / bloc', label: `arrondi au supérieur, minimum ${b.minEnergy}` },
        { value: fmtInt(weaponsPer10(rs, 30)), unit: 'armes / bloc', label: 'au niveau 30' },
        { value: fmtNum(damagePerWeaponU29(rs, 100), 1), unit: 'dégâts / arme T1', label: 'à 100 de Force, avant bonus' },
        { value: `±${fmtNum(rs.combat.roll.value.swing * 100, 0)} %`, unit: 'tirage', label: `critique ×${rs.combat.roll.value.critMultiplier} (${fmtNum(rs.combat.roll.value.critChance * 100, 0)} %)` },
      ];
    }
    case '10': {
      const m = rs.combat.tierMultiplier.value;
      return [
        { value: `×${m[0]} → ×${m[4]}`, unit: 'dégâts', label: 'multiplicateur T1 à T5' },
        { value: fmtNum(rs.combat.heavyWeaponEquivalent.value, 1), unit: 'armes', label: 'par drone ou navire du même tier' },
        { value: `${rs.combat.heavyBlock.value}`, unit: 'énergie', label: 'bloc entier des drones et navires' },
        { value: '/ 1 000', unit: 'dégâts', label: 'comparer le coût des tiers à prix saisis' },
      ];
    }
    case '16': {
      const p = rs.politics;
      return [
        { value: `${p.cycleDays.value} j`, unit: 'cycle', label: `scrutins de ${p.ballotHours.value} h` },
        { value: `niv. ${p.voter.value.minLevel}`, unit: 'électeur', label: `et ${p.voter.value.citizenDays} jours de citoyenneté` },
        { value: p.seatSizes.value.join('/'), unit: 'sièges', label: 'au plus fort reste' },
        { value: p.thresholds.value.map((t) => fmtNum(t * 100, 0)).join('/') + ' %', unit: 'seuil', label: 'des voix valides de parti' },
      ];
    }
    case '18':
      return [
        { value: 'Oui > Non', unit: 'loi ordinaire', label: 'abstention neutre, égalité = rejet' },
        { value: '2/3', unit: 'des exprimés', label: 'souveraineté, seuil, censure' },
        { value: '2/3', unit: 'des éligibles', label: 'changement de régime, silence = Non' },
        { value: `${rs.politics.lawHours.value} h`, unit: 'vote', label: '12 h en État à parti unique' },
      ];
    default:
      return phase3Facts(rs, sheetId);
  }
}
