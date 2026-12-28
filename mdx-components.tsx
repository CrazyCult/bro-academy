import type { MDXComponents } from 'mdx/types';
import { Advice, Card, CardGrid, Caution, Faq, Formula, Section } from '@/components/content/blocks';
import {
  BankExamples, ConvoyCostTable, ConvoyMaterialsTable, ConvoyStructuresTable, DailyRewardsTable, EducationFactorTable,
  GoldRushExamples, LevelUnlocksTable, GoldenHour, GoldRushHours, ConvoyFeeAt, HospitalExtraEnergy, WeeklyGold, GoldRushGold, BankPrice, BankPayout, R, SkillEffectsTable, StorageBaseTable, StreakTable, TrainingExamplesTable, WarPrizesTable, WeeklyMissionsTable, XpSourcesTable, XpThresholdTable,
} from '@/components/content/ruleTables';
import {
  CompanyStoresTable, DamagePerWeaponTable, EnergyFillTable, FatigueTable, FoodTable, LawRulesTable, ProductionUnits, SeatExampleTable, SeatRulesTable,
  SkillMultiplierTable, StrikeDamage, TaxExamples, TierYieldTable, TwoThirdsEligible, UpgradeCostTable, UpgradeTotal, WeaponsPerBlockTable,
} from '@/components/content/phase2Tables';
import {
  BuildingsTable, CompanyExpTable, ComponentRecipeTable, CourierTable, CrownBonusTable, DevastationTable, FactoryRawTable, FlightTable, FoundingTable, Gold,
  HeavyRecipeTable, IdeologyEffectsTable, LawsTable, LiveEventsTable, OfficesTable, RegimesTable, SalaryTable, WarehouseTable,
} from '@/components/content/phase3Tables';
import { UtcRange } from '@/components/content/UtcRange';
import { ToolLink } from '@/components/content/ToolLink';

/**
 * Composants MDX autorisés (Partie A §11) : liste fermée, explicitement enregistrée.
 * Le MDX provient uniquement du dépôt éditorial ; aucun contenu public arbitraire.
 */
const ALLOWED = {
  Section, Advice, Caution, Faq, Formula, Card, CardGrid, R, UtcRange, ToolLink,
  SkillEffectsTable, LevelUnlocksTable, XpThresholdTable, EducationFactorTable, TrainingExamplesTable, StorageBaseTable,
  ConvoyStructuresTable, ConvoyCostTable, ConvoyMaterialsTable,
  DailyRewardsTable, StreakTable, GoldRushExamples, BankExamples, WarPrizesTable, WeeklyMissionsTable, XpSourcesTable,
  GoldenHour, GoldRushHours, ConvoyFeeAt, HospitalExtraEnergy, WeeklyGold, GoldRushGold, BankPrice, BankPayout,
  UpgradeCostTable, UpgradeTotal, CompanyStoresTable, TierYieldTable, SkillMultiplierTable, FatigueTable, ProductionUnits, TaxExamples,
  FoodTable, EnergyFillTable, WeaponsPerBlockTable, DamagePerWeaponTable, StrikeDamage, SeatRulesTable, SeatExampleTable, LawRulesTable, TwoThirdsEligible,
  BuildingsTable, CompanyExpTable, ComponentRecipeTable, CourierTable, CrownBonusTable, DevastationTable, FactoryRawTable, FlightTable, FoundingTable, Gold,
  HeavyRecipeTable, IdeologyEffectsTable, LawsTable, LiveEventsTable, OfficesTable, RegimesTable, SalaryTable, WarehouseTable,
};

export function useMDXComponents(components: MDXComponents): MDXComponents {
  return { ...components, ...ALLOWED };
}
