'use client';

import { tr } from '@/lib/tr';
import { z } from 'zod';
import { fmtGold, fmtInt, fmtNum } from '@/lib/formatting';
import { COMPANY_LABELS, production, type CompanyKind, type ProductionInput, type ProductionResult } from '@/lib/formulas/economy-u29';
import { getTool } from '@/lib/tools/registry';
import { CalculatorShell } from '../shared/CalculatorShell';
import { AdvancedOptions, InputSection, NumericField, SelectField, ToggleField } from '../shared/fields';
import { MetricGrid, ResultBreakdown, ResultMetric } from '../shared/results';
import { applyFields, type ToolDef } from '../shared/types';
import { PRODUCTION_DEFAULTS, profitFrom, wageFrom } from '../shared-defaults';

const KINDS = Object.keys(COMPANY_LABELS) as CompanyKind[];
const schema: z.ZodType<ProductionInput> = z.object({
  level: z.number(), education: z.number(), economy: z.number(), kind: z.enum(['raw', 'factory', 'light', 'heavy']), companyLevel: z.number(), tier: z.number(),
  ownResource: z.boolean(), resourceBonus: z.number(), industry: z.number(), electricity: z.number(), crown: z.number(), socialism: z.boolean(), workshopLevel: z.number(),
  crowd: z.number(), pioneer: z.number(), capitalLost: z.boolean(), premium: z.boolean(), energyBefore: z.number(), shiftEnergy: z.number(), unitPrice: z.number().nullable(),
});
const DEFAULTS: ProductionInput = PRODUCTION_DEFAULTS;

function Inputs({ value: v, onChange }: { value: ProductionInput; onChange: (n: ProductionInput) => void }) {
  const set = (p: Partial<ProductionInput>) => onChange({ ...v, ...p });
  const region = (v.industry > 0 ? 1 : 0) + (v.socialism ? 1 : 0) + (v.workshopLevel > 0 ? 1 : 0) + (v.crowd < 1 ? 1 : 0) + (v.pioneer > 1 ? 1 : 0) + (v.capitalLost ? 1 : 0) + (v.ownResource ? 1 : 0);
  return (
    <>
      <InputSection title={tr("Travailleur")} cols={3}>
        <NumericField name="level" label={tr("Niveau")} integer value={v.level} onChange={(x) => set({ level: x ?? 1 })} />
        <NumericField name="economy" label={tr("Économie")} integer value={v.economy} onChange={(x) => set({ economy: x ?? 0 })} />
        <NumericField name="education" label={tr("Éducation")} integer value={v.education} onChange={(x) => set({ education: x ?? 0 })} />
      </InputSection>
      <InputSection title={tr("Entreprise et poste")}>
        <SelectField name="kind" label={tr("Type")} value={v.kind} options={KINDS.map((k) => ({ value: k, label: COMPANY_LABELS[k] }))} onChange={(kind) => set({ kind })} className="sm:col-span-2" />
        <NumericField name="companyLevel" label={tr("Niveau d’entreprise")} integer value={v.companyLevel} onChange={(x) => set({ companyLevel: x ?? 1 })} />
        {v.kind === 'factory' || v.kind === 'heavy' ? <SelectField name="tier" label={tr("Tier")} value={String(v.tier)} options={[1, 2, 3, 4, 5].map((t) => ({ value: String(t), label: `T${t}` }))} onChange={(t) => set({ tier: Number(t) })} /> : <div />}
        <NumericField name="shiftEnergy" label={tr("Énergie du poste")} unit="énergie" integer value={v.shiftEnergy} onChange={(x) => set({ shiftEnergy: x ?? 0 })} />
        <NumericField name="energyBefore" label={tr("Énergie de travail déjà dépensée aujourd’hui")} integer value={v.energyBefore} onChange={(x) => set({ energyBefore: x ?? 0 })} help="Fatigue au-delà de 10 000 (12 500 Premium)." />
        <ToggleField name="premium" label={tr("Premium")} checked={v.premium} onChange={(premium) => set({ premium })} />
        <NumericField name="unitPrice" label={tr("Prix d’une unité produite")} unit="gold" optional value={v.unitPrice} onChange={(unitPrice) => set({ unitPrice })} />
      </InputSection>
      <AdvancedOptions title={tr("Région de l’entreprise")} active={region}>
        {v.kind === 'raw' ? (
          <>
            <ToggleField name="ownResource" label={tr("Produit la ressource propre à la région")} checked={v.ownResource} onChange={(ownResource) => set({ ownResource })} />
            <NumericField name="resourceBonus" label={tr("Bonus de ressource de la région")} unit="%" value={v.resourceBonus} onChange={(x) => set({ resourceBonus: x ?? 0 })} />
          </>
        ) : null}
        <NumericField name="industry" label={tr("Indice industrie")} value={v.industry} onChange={(x) => set({ industry: x ?? 0 })} help="0 à 10" />
        <NumericField name="electricity" label={tr("Indice électricité")} value={v.electricity} onChange={(x) => set({ electricity: x ?? 0 })} help="0 à 10" />
        <SelectField name="crown" label={tr("Couronne")} value={String(v.crown)} options={[{ value: '1', label: 'Aucune' }, { value: '1.3', label: '1re ville ×1,3' }, { value: '1.2', label: '2e ville ×1,2' }, { value: '1.1', label: '3e ville ×1,1' }]} onChange={(c) => set({ crown: Number(c) })} />
        <NumericField name="workshopLevel" label={tr("Atelier mobile (convoi)")} unit="niveau" integer value={v.workshopLevel} onChange={(x) => set({ workshopLevel: x ?? 0 })} />
        <ToggleField name="socialism" label={tr("État socialiste (+0,15)")} checked={v.socialism} onChange={(socialism) => set({ socialism })} />
        <NumericField name="crowd" label={tr("Facteur d’affluence")} value={v.crowd} onChange={(x) => set({ crowd: x ?? 1 })} help="1 si la réserve régionale est au moins à moitié pleine ; jusqu’à 0,5." />
        <NumericField name="pioneer" label={tr("Facteur pionnier")} value={v.pioneer} onChange={(x) => set({ pioneer: x ?? 1 })} help="1,10 jusqu’à 10 actifs ; 1 à partir de 20." />
        <ToggleField name="capitalLost" label={tr("Pays de l’entreprise privé de capitale (<30 j, ×0,9)")} checked={v.capitalLost} onChange={(capitalLost) => set({ capitalLost })} />
      </AdvancedOptions>
    </>
  );
}

function Results({ r: calc }: { r: { result: ProductionResult }; input: ProductionInput }) {
  const r = calc.result;
  return (
    <>
      <MetricGrid cols={3}>
        <div className="col-span-2 sm:col-span-3">
          <ResultMetric size="primary" tone="accent" label={tr("Unités produites")} value={fmtInt(r.units)} unit="unités" testId="production-units" sub={`${fmtNum(r.u, 3)} unités par bloc de 10 énergie`} />
        </div>
        <ResultMetric label={tr("Énergie facturée")} value={fmtInt(r.energyCharged)} unit="énergie" sub="seule l’énergie des unités entières" />
        <ResultMetric label={tr("Perte de fatigue")} value={fmtNum(r.fatigueLoss, 1)} unit="énergie" tone={r.fatigueLoss > 0 ? 'warning' : 'neutral'} />
        <ResultMetric label={tr("Valeur")} value={r.value === null ? null : fmtGold(r.value)} unit="gold" sub={r.value === null ? tr('prix à saisir') : tr('brute, avant parts et taxes')} />
      </MetricGrid>
      <ResultBreakdown
        rows={[
          { label: 'Paramètre b', value: fmtNum(r.b, 3) },
          { label: 'Multiplicateur de compétence', value: `×${fmtNum(r.mSkill, 3)}` },
          { label: 'Multiplicateur d’entreprise', value: `×${fmtNum(r.mCompany, 3)}` },
          { label: 'Taux de base u0', value: fmtNum(r.u0, 3) },
          { label: 'Facteur industriel', value: `×${fmtNum(r.mIndustry, 3)}` },
          { label: 'Énergie effective du poste', value: fmtNum(r.eEff, 1) },
          { label: 'Matière consommée', value: r.rawNeeded === null ? null : fmtInt(r.rawNeeded), unit: 'unités', note: r.rawPerUnit === null ? 'usines seulement' : `${r.rawPerUnit} par unité` },
          { label: 'XP du poste', value: fmtInt(r.xp), unit: 'XP', note: 'non affectée par la fatigue' },
        ]}
      />
    </>
  );
}

export const productionDef: ToolDef<ProductionInput, ProductionResult> = {
  meta: getTool('production')!,
  schema,
  defaults: DEFAULTS,
  exampleNote: 'Exemple : niveau 25, Économie et Éducation 50, producteur de matière niveau 1, 100 énergie, région sans bonus.',
  compute: (rules, i) => production(rules, i),
  Inputs,
  Results,
  formula: ['b = 0,02 Éco + 0,015 Édu + 0,005 (niveau − 1) ; Mskill = 1 + 99b/(99+b)', 'u0 = 2 × Mskill × m_entreprise × (1 + bonus ressource)', 'u = max(1, u0 × m_industrie × affluence × pionnier × y_raw)', 'unités = ⌊E_eff × u × m_capitale / 10⌋'].join('\n'),
  profile: (p, i) => applyFields(i, [['level', 'niveau', p.level], ['economy', 'Économie', p.economy], ['education', 'Éducation', p.education], ['premium', 'Premium', p.premium]]),
  transfers: [
    {
      to: 'salaire',
      label: 'Calculer le salaire que ce poste peut payer',
      hint: 'Envoie le travailleur, l’entreprise, les bonus, l’énergie et le prix vers le calculateur de salaire.',
      build: (_r, i) => wageFrom({
        kind: i.kind === 'raw' ? 'raw' : i.kind === 'light' ? 'component' : i.kind === 'heavy' ? 'ship' : 'weapon', tier: i.tier, companyLevel: i.companyLevel,
        level: i.level, economy: i.economy, education: i.education, ownResource: i.ownResource, resourceBonus: i.resourceBonus, industry: i.industry, electricity: i.electricity,
        crown: i.crown, socialism: i.socialism, workshopLevel: i.workshopLevel, crowd: i.crowd, pioneer: i.pioneer, capitalLost: i.capitalLost, premium: i.premium,
        energyBefore: i.energyBefore, energy: i.shiftEnergy, sellPrice: i.unitPrice,
      }),
    },
    {
      to: 'rentabilite',
      label: 'Calculer la rentabilité de ce poste',
      hint: 'Envoie les unités produites, l’énergie facturée et le prix ; vérifie le produit dans l’outil.',
      build: (r, i) => profitFrom({ kind: i.kind === 'raw' ? 'raw' : i.kind === 'light' ? 'component' : i.kind === 'heavy' ? 'ship' : 'weapon', tier: i.tier, units: r.units, energy: r.energyCharged, sellPrice: i.unitPrice, workerEconomy: i.economy }),
    },
  ],
  compare: (r) => [
    { id: 'units', label: 'Unités produites', value: r.units, format: fmtInt, kind: 'gain' },
    { id: 'u', label: 'Unités / 10 énergie', value: r.u, format: (n) => fmtNum(n, 3), kind: 'gain' },
    { id: 'value', label: 'Valeur', value: r.value, format: fmtGold, unit: 'gold', kind: 'gain' },
  ],
  copy: (r, i) => ({ inputs: `${tr(COMPANY_LABELS[i.kind])} niv. ${i.companyLevel}, joueur niv. ${i.level}, Éco ${i.economy}, Édu ${i.education}, ${i.shiftEnergy} énergie`, outputs: `${fmtInt(r.units)} unités (${fmtNum(r.u, 3)} / 10 énergie)` }),
  summary: (r) => `${fmtInt(r.units)} unités produites.`,
  labels: { level: 'niveau', economy: 'Économie', education: 'Éducation', kind: 'type', companyLevel: 'niveau d’entreprise', tier: 'tier', shiftEnergy: 'énergie du poste', energyBefore: 'énergie déjà dépensée', premium: 'Premium', unitPrice: 'prix', ownResource: 'ressource propre', resourceBonus: 'bonus de ressource', industry: 'industrie', electricity: 'électricité', crown: 'couronne', workshopLevel: 'atelier', socialism: 'socialisme', crowd: 'affluence', pioneer: 'pionnier', capitalLost: 'perte de capitale' },
};

export default function ProductionTool(props: { context: 'sheet' | 'standalone'; syncUrl: boolean }) {
  return <CalculatorShell def={productionDef} {...props} />;
}
