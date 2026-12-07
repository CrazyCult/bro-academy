import { fmtInt, fmtNum } from '@/lib/formatting';
import { energyCapLevel } from '@/lib/formulas/progression';
import { budget } from '@/lib/formulas/gold';
import type { Ruleset } from '@/lib/rules/u29-2026-12-06';

/**
 * Repères clés des fiches (Partie B §6.4) : toujours calculés depuis le référentiel,
 * jamais recopiés dans le texte. Servent aussi au résumé Discord.
 */
export type Fact = { value: string; unit: string; label: string };

function weeklyRecurring(rs: Ruleset, premium: boolean): number {
  const r = budget(rs, {
    days: 7, premiumMode: premium ? 'all' : 'none', premiumDays: 0, missionsPerDay: rs.daily.missionsPerDay.value, resupply: true,
    streakStart: 1, missedDays: [], goldRushDays: 0, goldRushEnergy: 0, drinksBought: 0, consumables: 0, otherExpenses: 0,
    tradeNet: 0, levelFrom: null, levelTo: null, otherOneOff: 0,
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
        { value: fmtInt(weeklyRecurring(rs, false)), unit: 'gold / semaine', label: `récompenses récurrentes ; ${fmtInt(weeklyRecurring(rs, true))} avec Premium` },
        { value: `≤ ${fmtInt(rs.goldRush.dailyCap.value)}`, unit: 'gold / jour', label: `Gold Rush, sam. et dim. ${rs.goldRush.hoursUtc.value.startHour}–${rs.goldRush.hoursUtc.value.endHour} h UTC` },
        { value: `${fmtNum(rs.worldBank.minPrice100.value, 2)}–${fmtNum(rs.worldBank.maxPrice100.value, 2)}`, unit: 'gold / 100', label: 'prix de rachat de la Banque mondiale' },
        { value: `1 → ${rs.worldBank.fxUnitsPerGold.value}`, unit: 'gold → devise', label: 'conversion à la Banque mondiale, sans rachat garanti' },
      ];
    default:
      return [];
  }
}
