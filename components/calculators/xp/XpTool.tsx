'use client';

import { pick, tr } from '@/lib/tr';
import { z } from 'zod';
import { fmtGold, fmtInt, fmtNum } from '@/lib/formatting';
import { energyCapLevel, strikeXpPer10, xpPlan, type XpInput, type XpResult } from '@/lib/formulas/progression';
import { activeRuleset as rs } from '@/lib/rules/registry';
import { getTool } from '@/lib/tools/registry';
import { CalculatorShell } from '../shared/CalculatorShell';
import { AdvancedOptions, InputSection, NumericField, Segmented } from '../shared/fields';
import { Disclosure, MetricGrid, Notice, ResultMetric } from '../shared/results';
import type { ToolDef } from '../shared/types';
import { applyFields } from '../shared/types';
import { BUDGET_DEFAULTS } from '../shared-defaults';
import { UtcRange } from '@/components/content/UtcRange';

const schema: z.ZodType<XpInput> = z.object({
  mode: z.enum(['total', 'level']),
  totalXp: z.number().nullable(),
  level: z.number().nullable(),
  xpInLevel: z.number().nullable(),
  targetLevel: z.number(),
  workShare: z.number(),
  // Ajoutés le 28 décembre : absents des anciens liens et scénarios.
  combatUnit: z.enum(['weapons', 'heavy']).default('weapons'),
  combatTier: z.number().default(1),
  goldenShare: z.number(),
  missionsPerDay: z.number(),
  resupplyPerDay: z.number(),
  dailyEnergy: z.number().nullable(),
});

const DEFAULTS: XpInput = {
  mode: 'level',
  totalXp: null,
  level: 20,
  xpInLevel: 0,
  targetLevel: 25,
  workShare: 50,
  combatUnit: 'weapons',
  combatTier: 1,
  goldenShare: 0,
  missionsPerDay: 3,
  resupplyPerDay: 1,
  dailyEnergy: null,
};

function Inputs({ value: v, onChange }: { value: XpInput; onChange: (n: XpInput) => void }) {
  const set = (p: Partial<XpInput>) => onChange({ ...v, ...p });
  const gh = rs.progression.goldenHourUtc.value;
  const w = rs.progression.xpPer10Work.value;
  return (
    <>
      <InputSection title={tr("Situation actuelle")}>
        <Segmented
          name="mode"
          label={tr("Je connais")}
          className="sm:col-span-2"
          value={v.mode}
          options={[
            { value: 'level', label: 'Niveau + XP du niveau' },
            { value: 'total', label: 'XP totale' },
          ]}
          onChange={(mode) => set({ mode })}
          help="La barre d’XP du jeu montre la progression dans le niveau, pas forcément le total."
        />
        {v.mode === 'total' ? (
          <NumericField name="totalXp" label={tr("XP totale cumulée")} unit="XP" integer value={v.totalXp} onChange={(totalXp) => set({ totalXp })} className="sm:col-span-2" />
        ) : (
          <>
            <NumericField name="level" label={tr("Niveau actuel")} integer value={v.level} onChange={(level) => set({ level })} />
            <NumericField name="xpInLevel" label={tr("XP déjà acquise dans ce niveau")} unit="XP" integer value={v.xpInLevel} onChange={(xpInLevel) => set({ xpInLevel })} />
          </>
        )}
        <NumericField name="targetLevel" label={tr("Niveau cible")} integer value={v.targetLevel} onChange={(x) => set({ targetLevel: x ?? 1 })} slider={{ min: 1, max: 100 }} />
      </InputSection>

      <InputSection title={tr("Répartition de l’activité")}>
        <NumericField name="workShare" label={tr("Part de l’énergie au travail")} unit="%" value={v.workShare} onChange={(x) => set({ workShare: x ?? 0 })} slider={{ min: 0, max: 100, step: 5 }} help={`Le reste en combat. Travail : ${w.low} XP / 10 énergie jusqu’au niveau ${w.highFrom - 1}, ${w.high} ensuite.`} />
        {v.workShare < 100 ? (
          <>
            <Segmented name="combatUnit" label={tr("Équipement de combat")} value={v.combatUnit} options={[{ value: 'weapons', label: 'Armes' }, { value: 'heavy', label: 'Drones ou navires' }]} onChange={(combatUnit) => set({ combatUnit })} />
            <Segmented name="combatTier" label={tr("Tier")} value={String(v.combatTier) as '1'} options={[1, 2, 3, 4, 5].map((t) => ({ value: String(t) as '1', label: `T${t}` }))} onChange={(t) => set({ combatTier: Number(t) })} help={pick(`${fmtNum(strikeXpPer10(rs, v.combatUnit === 'heavy', v.combatTier), 2)} XP / 10 énergie en combat.`, `${fmtNum(strikeXpPer10(rs, v.combatUnit === 'heavy', v.combatTier), 2)} XP / 10 energy in combat.`)} />
          </>
        ) : null}
        <NumericField
          name="goldenShare"
          label={tr("Part dépensée en Heure dorée")}
          unit="%"
          value={v.goldenShare}
          onChange={(x) => set({ goldenShare: x ?? 0 })}
          slider={{ min: 0, max: 100, step: 5 }}
          help={<>{tr("XP ×")}{rs.progression.goldenHourMultiplier.value}{tr(" pendant ")}<UtcRange startHour={gh.startHour} endHour={gh.endHour} /></>}
        />
      </InputSection>

      <AdvancedOptions title={tr("Gains fixes et prévision en jours")} active={(v.dailyEnergy !== null ? 1 : 0)} summary={v.dailyEnergy !== null ? `${fmtInt(v.dailyEnergy)} énergie par jour` : ''} defaultOpen>
        <NumericField name="missionsPerDay" label={tr("Missions réclamées par jour")} integer value={v.missionsPerDay} onChange={(x) => set({ missionsPerDay: x ?? 0 })} help={`${rs.progression.xpPerMission.value} XP chacune, non doublées.`} />
        <NumericField name="resupplyPerDay" label={tr("Ravitaillement par jour (0 ou 1)")} integer value={v.resupplyPerDay} onChange={(x) => set({ resupplyPerDay: x ?? 0 })} help={`${rs.progression.xpPerResupply.value} XP, non doublés.`} />
        <NumericField name="dailyEnergy" label={tr("Énergie dépensée par jour")} unit="énergie" integer optional value={v.dailyEnergy} onChange={(dailyEnergy) => set({ dailyEnergy })} help="Hypothèse de disponibilité, nécessaire pour une prévision en jours." className="sm:col-span-2" />
      </AdvancedOptions>
    </>
  );
}

function Results({ r: calc }: { r: { result: XpResult }; input: XpInput }) {
  const r = calc.result;
  const pct = r.levelSpan > 0 ? r.xpInLevel / r.levelSpan : 0;
  const capLvl = energyCapLevel(rs);
  return (
    <>
      <MetricGrid cols={3}>
        <div className="col-span-2 sm:col-span-3">
          <ResultMetric size="primary" tone="accent" label={tr("XP restante")} value={fmtInt(r.remainingXp)} unit="XP" sub={`Seuil cumulé du niveau cible : ${fmtInt(r.targetThreshold)} XP`} testId="xp-remaining" />
        </div>
        <ResultMetric label={tr("Niveau actuel")} value={fmtInt(r.currentLevel)} sub={`${fmtInt(r.currentTotalXp)} XP cumulées`} />
        <ResultMetric label={tr("Énergie théorique")} value={fmtInt(r.energyNeeded)} unit="énergie" sub={r.xpPer10After === null ? pick(`${fmtNum(r.xpPer10, 2)} XP / 10 énergie, hors gains fixes`, `${fmtNum(r.xpPer10, 2)} XP / 10 energy, excluding fixed gains`) : pick(`${fmtNum(r.xpPer10, 2)} puis ${fmtNum(r.xpPer10After, 2)} XP / 10 énergie dès le niveau ${rs.progression.xpPer10Work.value.highFrom}`, `${fmtNum(r.xpPer10, 2)} then ${fmtNum(r.xpPer10After, 2)} XP / 10 energy from level ${rs.progression.xpPer10Work.value.highFrom}`)} />
        <ResultMetric label={tr("Gold des niveaux")} value={fmtGold(r.levelGold)} unit="gold" sub={`${rs.progression.levelRewardPerLevel.value} × chaque niveau atteint`} />
        {r.daily ? (
          <ResultMetric
            label={tr("Délai estimé")}
            value={r.daily.days === null ? null : fmtInt(r.daily.days)}
            unit={tr(r.daily.days === 1 ? 'jour' : 'jours')}
            sub={`${fmtInt(r.daily.xpPerDay)} XP par jour dont ${fmtInt(r.fixedDailyXp)} de gains fixes`}
          />
        ) : (
          <ResultMetric label={tr("Délai estimé")} value={null} sub="Renseigne une énergie par jour" />
        )}
        <ResultMetric size="small" label={tr("Énergie max")} value={`${fmtInt(r.energyMaxNow)} → ${fmtInt(r.energyMaxTarget)}`} sub={`Plafond atteint au niveau ${capLvl}`} />
      </MetricGrid>

      <div>
        <div className="mb-1.5 flex justify-between text-[13px]">
          <span className="label">{tr("Progression dans le niveau ")}{r.currentLevel}</span>
          <span className="num text-muted">{fmtInt(r.xpInLevel)} / {fmtInt(r.levelSpan)}{tr(" XP")}</span>
        </div>
        <div className="h-3 overflow-hidden rounded" style={{ background: 'var(--surface-raised)' }} role="img" aria-label={tr(`${fmtNum(pct * 100, 0)} % du niveau`)}>
          <div className="h-full rounded" style={{ width: `${pct * 100}%`, background: 'var(--accent-solid)' }} />
        </div>
      </div>

      {r.currentLevel >= capLvl ? (
        <Notice tone="info">{tr("Énergie maximale déjà au plafond : les niveaux suivants ne l’augmentent plus, mais restent utiles (armes par frappe, bonus productif, stockage, emplacements de convoi).")}</Notice>
      ) : null}

      {r.milestones.length ? (
        <Disclosure title={tr("Paliers jusqu’au niveau cible")} open={r.milestones.length <= 8} meta={`${r.milestones.length} niveau${r.milestones.length > 1 ? 'x' : ''}`}>
          <div className="scroll-x max-h-[360px] overflow-y-auto">
            <table className="tbl">
              <thead><tr><th className="n">{tr("Niveau")}</th><th className="n">{tr("Seuil cumulé")}</th><th className="n">{tr("XP restante")}</th><th className="n">{tr("Récompense")}</th></tr></thead>
              <tbody>
                {r.milestones.map((m) => (
                  <tr key={m.level}>
                    <td className="n">{m.level}</td>
                    <td className="n">{fmtInt(m.threshold)}</td>
                    <td className="n">{fmtInt(m.remaining)}</td>
                    <td className="n">{fmtGold(rs.progression.levelRewardPerLevel.value * m.level)}{tr(" gold")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Disclosure>
      ) : null}
    </>
  );
}

export const xpDef: ToolDef<XpInput, XpResult> = {
  meta: getTool('xp-niveau')!,
  schema,
  defaults: DEFAULTS,
  exampleNote: 'Niveau 20 vers 25, moitié travail, moitié combat aux armes T1.',
  compute: (rules, i) => xpPlan(rules, i),
  Inputs,
  Results,
  formula: [
    'seuil(n) = floor(5,32 × (n − 1)^2,6986)          [XP cumulée]',
    'XP / 10 énergie, travail = 4 (niveaux 1 à 15), 2 (dès le niveau 16)',
    'XP / 10 énergie, combat T1 → T5 = 20 ; 22,5 ; 25 ; 27,5 ; 30 (drones et navires : +10 %)',
    'Heure dorée : ×2 sur le travail et le combat',
    'énergie max = min(300 ; 100 + 5 × (niveau − 1))',
  ].join('\n'),
  profile: (p, i) => applyFields(i, [
    ['mode', 'mode de saisie', 'level'],
    ['level', 'niveau actuel', p.level],
    ['xpInLevel', 'XP dans le niveau', i.mode === 'level' && i.level === p.level ? i.xpInLevel : 0],
    ['targetLevel', 'niveau cible', Math.max(i.targetLevel, p.level + 1)],
  ]),
  transfers: [
    {
      to: 'budget-or',
      label: 'Compter le gold des niveaux dans mes revenus',
      hint: 'Envoie le niveau actuel et le niveau cible comme gains ponctuels.',
      build: (r, i) => (i.targetLevel > r.currentLevel ? { ...BUDGET_DEFAULTS, levelFrom: r.currentLevel, levelTo: i.targetLevel } : null),
    },
  ],
  compare: (r) => [
    { id: 'remaining', label: 'XP restante', value: r.remainingXp, format: fmtInt, unit: 'XP', kind: 'neutral' },
    { id: 'energy', label: 'Énergie théorique', value: r.energyNeeded, format: fmtInt, unit: 'énergie', kind: 'cost' },
    { id: 'days', label: 'Délai estimé', value: r.daily?.days ?? null, format: fmtInt, unit: 'jours', kind: 'time' },
    { id: 'gold', label: 'Gold des niveaux', value: r.levelGold, format: fmtGold, unit: 'gold', kind: 'gain' },
  ],
  copy: (r, i) => ({
    inputs: `niveau ${r.currentLevel} (${fmtInt(r.currentTotalXp)} XP) → ${i.targetLevel}, ${i.workShare} % travail, ${i.goldenShare} % en Heure dorée`,
    outputs: `${fmtInt(r.remainingXp)} XP restantes, ${fmtInt(r.energyNeeded)} énergie théorique, ${fmtGold(r.levelGold)} gold de niveaux${r.daily?.days != null ? `, ${r.daily.days} jours` : ''}`,
  }),
  summary: (r) => `${fmtInt(r.remainingXp)} XP restantes, ${fmtInt(r.energyNeeded)} énergie théorique.`,
  labels: {
    mode: 'mode de saisie', totalXp: 'XP totale', level: 'niveau', xpInLevel: 'XP dans le niveau', targetLevel: 'niveau cible',
    workShare: 'part travail', combatUnit: 'équipement', combatTier: 'tier', goldenShare: 'part Heure dorée', missionsPerDay: 'missions', resupplyPerDay: 'ravitaillement', dailyEnergy: 'énergie par jour',
  },
};

export default function XpTool(props: { context: 'sheet' | 'standalone'; syncUrl: boolean }) {
  return <CalculatorShell def={xpDef} {...props} />;
}
