import type { MDXComponents } from 'mdx/types';
import { Advice, Card, CardGrid, Caution, Faq, Formula, Section } from '@/components/content/blocks';
import {
  BankExamples, ConvoyCostTable, ConvoyMaterialsTable, ConvoyStructuresTable, DailyRewardsTable, EducationFactorTable,
  GoldRushExamples, LevelUnlocksTable, GoldenHour, GoldRushHours, ConvoyFeeAt, HospitalExtraEnergy, WeeklyGold, GoldRushGold, BankPrice, BankPayout, R, SkillEffectsTable, StorageBaseTable, StreakTable, TrainingExamplesTable, XpThresholdTable,
} from '@/components/content/ruleTables';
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
  DailyRewardsTable, StreakTable, GoldRushExamples, BankExamples,
  GoldenHour, GoldRushHours, ConvoyFeeAt, HospitalExtraEnergy, WeeklyGold, GoldRushGold, BankPrice, BankPayout,
};

export function useMDXComponents(components: MDXComponents): MDXComponents {
  return { ...components, ...ALLOWED };
}
