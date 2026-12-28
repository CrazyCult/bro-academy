import { pick, tr } from '@/lib/tr';
import { fmtDuration, fmtGold, fmtInt, fmtNum, fmtPct } from '@/lib/formatting';
import { convoyFee, convoyMaterials, convoyRoi } from '@/lib/formulas/convoys';
import { UtcRange } from './UtcRange';
import { bankPayout, bankPrice100, budget, goldRushGold } from '@/lib/formulas/gold';
import { energyMax, levelRewardsGold, xpThreshold } from '@/lib/formulas/progression';
import { NO_REDUCTIONS, training } from '@/lib/formulas/training';
import { activeRuleset as rs } from '@/lib/rules/registry';
import { isRule } from '@/lib/rules/registry';
import { MATERIAL_LABELS, MATERIAL_ORDER, STORAGE_FAMILY_LABELS, STRUCTURE_LABELS, STRUCTURE_ORDER } from '@/lib/rules/u29-2026-12-06';
import { STORAGE_FAMILIES } from '@/lib/formulas/storage';

/*
 * Shortcodes MDX : chaque tableau et chaque chiffre de fiche est calculé
 * à partir du référentiel actif au moment du build. Aucun chiffre n'est recopié.
 */

function Tbl({ children, caption }: { children: React.ReactNode; caption: string }) {
  return (
    <div className="scroll-x my-4 rounded-xl border border-line bg-surface" style={{ maxWidth: '100%' }}>
      <table className="tbl">
        <caption className="meta px-3 pt-2 text-left">{tr(caption)}</caption>
        {children}
      </table>
    </div>
  );
}

/** Valeur ponctuelle du référentiel : <R path="goldRush.dailyCap" /> */
export function R({ path, pct, decimals }: { path: string; pct?: boolean; decimals?: number }) {
  let node: unknown = rs;
  for (const k of path.split('.')) {
    // Accepte « a.b.value.c » comme « a.b.c » : on entre dans la valeur d'une règle si la clé n'est pas un champ de la règle.
    if (isRule(node) && !(k in node)) node = node.value;
    node = (node as Record<string, unknown>)?.[k];
  }
  const v = isRule(node) ? node.value : node;
  if (typeof v !== 'number') throw new Error(`Référentiel : chemin non numérique ${path}`);
  const text = pct ? fmtPct(v, decimals ?? 0) : fmtNum(v, decimals ?? 2);
  return <span className="num font-semibold">{text}</span>;
}

export function SkillEffectsTable() {
  const s = rs.skills;
  const pts = (x: number) => fmtNum(x * 100, 1);
  return (
    <Tbl caption="Effets des compétences et du niveau (référentiel U29)">
      <thead><tr><th>{tr("Indicateur")}</th><th>{tr("Effet principal")}</th><th>{tr("Autres effets")}</th></tr></thead>
      <tbody>
        <tr><td><strong>{tr("Force")}</strong></td><td>{tr("Dégâts par arme")}</td><td>{tr("Stockage : +")}{pts(s.storagePerStrength.value)}{tr(" % de capacité de base par point")}</td></tr>
        <tr><td><strong>{tr("Éducation")}</strong></td><td>{tr("Durée des entraînements")}</td><td>+{pts(s.productiveBonusPerEducation.value)}{tr(" point de pourcentage au bonus de compétence productive par point")}</td></tr>
        <tr><td><strong>{tr("Économie")}</strong></td><td>{tr("Production et salaire")}</td><td>+{pts(s.productiveBonusPerEconomy.value)}{tr(" points au bonus productif, +")}{pts(s.storagePerEconomy.value)}{tr(" % de stockage de base par point")}</td></tr>
        <tr><td><strong>{tr("Niveau")}</strong></td><td>{tr("Énergie maximale et armes par frappe")}</td><td>+{pts(s.productiveBonusPerLevel.value)}{tr(" point au bonus productif, +")}{pts(s.storagePerLevel.value)}{tr(" % de stockage de base par niveau après le premier")}</td></tr>
      </tbody>
    </Tbl>
  );
}

export function LevelUnlocksTable() {
  return (
    <Tbl caption="Déblocages par niveau">
      <thead><tr><th className="n">{tr("Niveau")}</th><th>{tr("Déblocage")}</th><th className="n">{tr("Énergie max")}</th></tr></thead>
      <tbody>
        {rs.progression.unlocks.value.map((u) => (
          <tr key={u.level}><td className="n">{u.level}</td><td>{tr(u.label)}</td><td className="n">{energyMax(rs, u.level)}</td></tr>
        ))}
      </tbody>
    </Tbl>
  );
}

export function XpThresholdTable({ levels = [2, 5, 10, 15, 20, 25, 30, 41, 50, 100] }: { levels?: number[] }) {
  return (
    <Tbl caption="Seuils d’XP cumulée, énergie maximale et gold de niveaux depuis le niveau 1">
      <thead><tr><th className="n">{tr("Niveau")}</th><th className="n">{tr("XP cumulée")}</th><th className="n">{tr("Énergie max")}</th><th className="n">{tr("Gold de niveaux cumulés")}</th></tr></thead>
      <tbody>
        {levels.map((l) => (
          <tr key={l}><td className="n">{l}</td><td className="n">{fmtInt(xpThreshold(rs, l))}</td><td className="n">{energyMax(rs, l)}</td><td className="n">{fmtGold(levelRewardsGold(rs, 1, l))}</td></tr>
        ))}
      </tbody>
    </Tbl>
  );
}

export function EducationFactorTable({ values = [25, 50, 75, 100] }: { values?: number[] }) {
  const f = rs.training.baseTime.value.eduFactor;
  return (
    <Tbl caption="Effet de l’Éducation sur la durée (hors autres bonus)">
      <thead><tr><th className="n">{tr("Éducation")}</th><th className="n">{tr("Facteur de durée")}</th><th className="n">{tr("Diminution")}</th><th className="n">{tr("Contribution au paramètre b")}</th></tr></thead>
      <tbody>
        {values.map((e) => {
          const factor = 1 / (1 + f * e);
          return (
            <tr key={e}>
              <td className="n">{e}</td>
              <td className="n">{fmtNum(factor, 4)}</td>
              <td className="n">{fmtPct(1 - factor, 1)}</td>
              <td className="n">+{fmtNum(e * rs.skills.productiveBonusPerEducation.value * 100, 1)}{tr(" pts")}</td>
            </tr>
          );
        })}
      </tbody>
    </Tbl>
  );
}

export function TrainingExamplesTable() {
  const cases = [
    { from: 50, to: 100, education: 50, premium: false },
    { from: 58, to: 100, education: 50, premium: false },
    { from: 58, to: 100, education: 50, premium: true },
    { from: 72, to: 168, education: 50, premium: false },
  ];
  return (
    <Tbl caption="Exemples calculés par le moteur (Force, aucun autre bonus)">
      <thead><tr><th>{tr("Entraînement")}</th><th className="n">{tr("Points")}</th><th className="n">{tr("Coût")}</th><th className="n">{tr("Durée théorique")}</th></tr></thead>
      <tbody>
        {cases.map((c) => {
          const r = training(rs, { skill: 'strength', from: c.from, to: c.to, education: c.education, reductions: { ...NO_REDUCTIONS, premium: c.premium }, gold: null, planning: { enabled: false, startHour: 0, windowStart: 0, windowEnd: 24 } });
          if (!r.ok) return null;
          return (
            <tr key={`${c.from}-${c.to}-${c.premium}`}>
              <td>{tr("Force ")}{c.from} → {c.to}, {tr('Éducation')} {c.education}{c.premium ? tr(', Premium') : ''}</td>
              <td className="n">{r.value.result.points}</td>
              <td className="n">{fmtGold(r.value.result.cost)}{tr(" gold")}</td>
              <td className="n">{fmtDuration(r.value.result.seconds)}</td>
            </tr>
          );
        })}
      </tbody>
    </Tbl>
  );
}

export function StorageBaseTable() {
  const base = rs.storage.base.value;
  return (
    <Tbl caption="Capacité de base par article (niveau 1, compétences à 0)">
      <thead><tr><th>{tr("Famille")}</th><th className="n">{tr("T1")}</th><th className="n">{tr("T2")}</th><th className="n">{tr("T3")}</th><th className="n">{tr("T4")}</th><th className="n">{tr("T5")}</th></tr></thead>
      <tbody>
        {STORAGE_FAMILIES.map((f) => (
          <tr key={f}>
            <td>{tr(STORAGE_FAMILY_LABELS[f])}</td>
            {base[f].length === 1 ? <td className="n" colSpan={5} style={{ textAlign: 'left' }}>{fmtInt(base[f][0] ?? 0)} {tr("(tous tiers)")}</td> : base[f].map((b, k) => <td key={k} className="n">{fmtInt(b)}</td>)}
          </tr>
        ))}
      </tbody>
    </Tbl>
  );
}

/* ---------- Fiche 02 ---------- */

export function ConvoyStructuresTable() {
  return (
    <Tbl caption="Structures de convoi et bonus">
      <thead><tr><th>{tr("Structure")}</th><th className="n">{tr("Par niveau")}</th><th className="n">{tr("Niveau 5")}</th><th className="n">{tr("Niveau 10")}</th></tr></thead>
      <tbody>
        {STRUCTURE_ORDER.map((t) => {
          const b = rs.convoys.structures.value[t].bonusPerLevel;
          const sign = t === 'academy' ? '−' : '+';
          return (
            <tr key={t}>
              <td><strong>{tr(STRUCTURE_LABELS[t].name)}</strong><div className="meta">{tr(STRUCTURE_LABELS[t].effect)}</div></td>
              <td className="n">{sign}{fmtPct(b, 1)}</td>
              <td className="n">{sign}{fmtPct(b * 5, 0)}</td>
              <td className="n">{sign}{fmtPct(b * 10, 0)}</td>
            </tr>
          );
        })}
      </tbody>
    </Tbl>
  );
}

export function ConvoyCostTable() {
  return (
    <Tbl caption="Coûts U29 par niveau de structure">
      <thead><tr><th className="n">{tr("Niveau")}</th><th className="n">{tr("Frais")}</th><th className="n">{tr("Multiplicateur matériaux")}</th></tr></thead>
      <tbody>
        {Array.from({ length: rs.convoys.maxLevel.value }, (_, k) => k + 1).map((L) => (
          <tr key={L}><td className="n">{L}</td><td className="n">{fmtGold(convoyFee(rs, L))}{tr(" gold")}</td><td className="n">×{L * L}</td></tr>
        ))}
      </tbody>
    </Tbl>
  );
}

export function ConvoyMaterialsTable({ level = 1 }: { level?: number }) {
  return (
    <Tbl caption={`Matériaux requis au niveau ${level}`}>
      <thead><tr><th>{tr("Structure")}</th>{MATERIAL_ORDER.map((m) => <th key={m} className="n">{tr(MATERIAL_LABELS[m])}</th>)}</tr></thead>
      <tbody>
        {STRUCTURE_ORDER.map((t) => {
          const mats = convoyMaterials(rs, t, level);
          return (
            <tr key={t}><td>{tr(STRUCTURE_LABELS[t].short)}</td>{MATERIAL_ORDER.map((m) => <td key={m} className="n">{fmtInt(mats[m])}</td>)}</tr>
          );
        })}
      </tbody>
    </Tbl>
  );
}

/* ---------- Fiche 03 ---------- */

/** XP par 10 énergie selon l'activité et l'équipement. */
export function XpSourcesTable() {
  const w = rs.progression.xpPer10Work.value;
  const x = rs.combat.xpPer10.value;
  return (
    <Tbl caption="XP pour 10 énergie, hors Heure dorée">
      <thead><tr><th>{tr("Activité")}</th>{[1, 2, 3, 4, 5].map((t) => <th key={t} className="n">T{t}</th>)}</tr></thead>
      <tbody>
        <tr><td>{tr("Frappe aux armes")}</td>{x.weapons.map((v, k) => <td key={k} className="n">{fmtNum(v, 2)}</td>)}</tr>
        <tr><td>{tr("Frappe aux drones ou navires")}</td>{x.heavy.map((v, k) => <td key={k} className="n">{fmtNum(v, 2)}</td>)}</tr>
        <tr><td>{tr(`Travail, niveaux 1 à ${w.highFrom - 1}`)}</td><td className="n" colSpan={5}>{w.low}</td></tr>
        <tr><td>{tr(`Travail, dès le niveau ${w.highFrom}`)}</td><td className="n" colSpan={5}>{w.high}</td></tr>
      </tbody>
    </Tbl>
  );
}

/** Missions hebdomadaires (gold). */
export function WeeklyMissionsTable() {
  const w = rs.daily.weekly.value;
  const rows: [string, string][] = [
    [`Guerre, chaque semaine : ${w.warBars} barres pleines en frappes`, `${w.warGoldPerLevel} × niveau, minimum ${w.warMinGold}`],
    ['Travail : 5 barres pleines en postes', `${w.rotatingGold}`],
    ['Réagir à 15 articles', `${w.rotatingGold}`],
    ['Commenter 5 articles d’autres joueurs (3 mots au moins)', `${w.rotatingGold}`],
    ['Faire 5 vols', `${w.rotatingGold}`],
    ['Écrire un article qui obtient 5 likes', `${w.rotatingGold}`],
    ['Bonus si les trois missions sont faites', `+${w.bonus}, ou +${w.bonusPremium} en Premium`],
  ];
  return (
    <Tbl caption="Missions hebdomadaires : la guerre et deux autres, identiques pour tous">
      <thead><tr><th>{tr("Mission")}</th><th className="n">{tr("Gold")}</th></tr></thead>
      <tbody>{rows.map(([l, v]) => <tr key={l}><td>{tr(l)}</td><td className="n">{tr(v)}</td></tr>)}</tbody>
    </Tbl>
  );
}

/** Primes de guerre : fin de guerre et meilleurs combattants de la semaine. */
export function WarPrizesTable() {
  const p = rs.warPrizes;
  const pool = (raws: number) => (raws / 10000) * p.goldPer10kRaws.value;
  const ex = 1000000;
  const end = p.warEnd.value.shares;
  const week = p.weekly.value;
  return (
    <Tbl caption={pick(`Primes pour ${fmtInt(ex)} matières brûlées (cagnotte de ${fmtInt(pool(ex))} gold)`, `Prizes for ${fmtInt(ex)} raws burned (pool of ${fmtInt(pool(ex))} gold)`)}>
      <thead><tr><th>{tr("Rang")}</th><th className="n">{tr("Fin de guerre")}</th><th className="n">{tr("Semaine")}</th></tr></thead>
      <tbody>
        {week.map((s, k) => (
          <tr key={k}><td>{k + 1}</td><td className="n">{end[k] === undefined ? '—' : `${fmtPct(end[k], 0)} · ${fmtGold(pool(ex) * end[k])}`}</td><td className="n">{`${fmtPct(s, 0)} · ${fmtGold(pool(ex) * s)}`}</td></tr>
        ))}
      </tbody>
    </Tbl>
  );
}

export function DailyRewardsTable() {
  const d = rs.daily;
  const m = d.premiumMultiplier.value;
  const week = (premium: boolean) => {
    const r = budget(rs, { days: 7, premiumMode: premium ? 'all' : 'none', premiumDays: 0, missionsPerDay: d.missionsPerDay.value, resupply: true, streakStart: 1, missedDays: [], goldRushDays: 0, goldRushEnergy: 0, drinksBought: 0, consumables: 0, otherExpenses: 0, tradeNet: 0, levelFrom: null, levelTo: null, otherOneOff: 0, weeklyWar: false, weeklyOthers: 0, weeklyLevel: null });
    return r.ok ? r.value.result : null;
  };
  const a = week(false);
  const b = week(true);
  const day = d.resupplyGold.value + d.missionsPerDay.value * d.missionGold.value + d.missionsBonusGold.value;
  const streakGold = d.streak.value.reduce((s, x) => s + x.gold, 0);
  const rows: [string, number][] = [
    ['Ravitaillement journalier', d.resupplyGold.value],
    [`${d.missionsPerDay.value} missions quotidiennes`, d.missionsPerDay.value * d.missionGold.value],
    [`Bonus ${d.missionsPerDay.value} missions quotidiennes`, d.missionsBonusGold.value],
    ['Journée complète', day],
    ['7 journées complètes', day * 7],
    ['Série complète de 7 jours', streakGold],
  ];
  return (
    <Tbl caption="Revenus récurrents (gold), sept jours complets et cycle de connexion complet">
      <thead><tr><th>{tr("Source")}</th><th className="n">{tr("Sans Premium")}</th><th className="n">{tr("Premium")}</th></tr></thead>
      <tbody>
        {rows.map(([l, v]) => <tr key={l}><td>{tr(l)}</td><td className="n">{fmtGold(v)}</td><td className="n">{fmtGold(v * m)}</td></tr>)}
      </tbody>
      <tfoot>
        <tr><td>{tr("Total hebdomadaire hors missions de la semaine et autres activités")}</td><td className="n">{a ? fmtGold(a.recurring) : '—'}</td><td className="n">{b ? fmtGold(b.recurring) : '—'}</td></tr>
        <tr><td className="font-normal">{tr("Boissons de la série")}</td><td className="n font-normal">{a ? fmtInt(a.drinksEarned) : '—'}</td><td className="n font-normal">{b ? fmtInt(b.drinksEarned) : '—'}</td></tr>
      </tfoot>
    </Tbl>
  );
}

export function StreakTable() {
  return (
    <Tbl caption="Série de connexion (sans Premium ; Premium double)">
      <thead><tr><th className="n">{tr("Jour")}</th><th>{tr("Récompense")}</th></tr></thead>
      <tbody>
        {rs.daily.streak.value.map((s) => (
          <tr key={s.day}><td className="n">{s.day}</td><td>{s.gold ? `${fmtGold(s.gold)} gold` : `${fmtInt(s.drinks)} boissons`}</td></tr>
        ))}
      </tbody>
    </Tbl>
  );
}

export function GoldRushExamples() {
  const energies = [100, 500, 1000, 1500];
  return (
    <Tbl caption="Gain Gold Rush brut sur une journée (frappes)">
      <thead><tr><th className="n">{tr("Énergie dépensée")}</th><th className="n">{tr("Gain brut")}</th><th className="n">{tr("Coût si boissons achetées")}</th></tr></thead>
      <tbody>
        {energies.map((e) => (
          <tr key={e}><td className="n">{fmtInt(e)}</td><td className="n">{fmtGold(goldRushGold(rs, e))}{tr(" gold")}</td><td className="n">{fmtGold(e * rs.energy.drinkPrice.value)}{tr(" gold")}</td></tr>
        ))}
      </tbody>
    </Tbl>
  );
}

export function BankExamples() {
  const cases = [1, 3, 5, 7, 10];
  return (
    <Tbl caption="Prix de rachat selon le cours moyen global (exemples, pas des cours réels)">
      <thead><tr><th className="n">{tr("Cours moyen 7 j")}</th><th className="n">{tr("Prix bancaire")}</th><th className="n">{tr("Recette pour 1 000 unités")}</th></tr></thead>
      <tbody>
        {cases.map((p) => (
          <tr key={p}><td className="n">{fmtNum(p, 2)}{tr(" gold / 100")}</td><td className="n">{fmtNum(bankPrice100(rs, p), 2)}{tr(" gold / 100")}</td><td className="n">{fmtGold(bankPayout(rs, 1000, p))}{tr(" gold")}</td></tr>
        ))}
      </tbody>
    </Tbl>
  );
}

/* ---------- Valeurs en ligne calculées (pas de chiffre recopié dans le texte) ---------- */

const Num = ({ children }: { children: React.ReactNode }) => <span className="num font-semibold">{children}</span>;

export function GoldenHour() {
  const g = rs.progression.goldenHourUtc.value;
  return <UtcRange startHour={g.startHour} endHour={g.endHour} />;
}

export function GoldRushHours() {
  const g = rs.goldRush;
  return <UtcRange startHour={g.hoursUtc.value.startHour} endHour={g.hoursUtc.value.endHour} days={[...g.weekdaysUtc.value]} />;
}

export function ConvoyFeeAt({ level }: { level: number }) {
  return <Num>{fmtGold(convoyFee(rs, level))}{tr(" gold")}</Num>;
}

export function HospitalExtraEnergy({ level }: { level: number }) {
  const r = convoyRoi(rs, {
    type: 'hospital', level, materialsValue: null, hospital: { capShare: 0, energyValue: null },
    academy: { skill: 'strength', from: 0, to: 0, education: 0, reductions: NO_REDUCTIONS },
    workshop: { units: null, industryFactor: 1, netPrice: null }, command: { damage: null, otherBonus: 0 },
  });
  return <Num>{r.ok ? fmtInt(r.value.result.gain[0]?.value ?? 0) : '—'}{tr(" énergie")}</Num>;
}

export function WeeklyGold({ premium = false, what = 'gold' }: { premium?: boolean; what?: 'gold' | 'drinks' }) {
  const d = rs.daily;
  const r = budget(rs, { days: 7, premiumMode: premium ? 'all' : 'none', premiumDays: 0, missionsPerDay: d.missionsPerDay.value, resupply: true, streakStart: 1, missedDays: [], goldRushDays: 0, goldRushEnergy: 0, drinksBought: 0, consumables: 0, otherExpenses: 0, tradeNet: 0, levelFrom: null, levelTo: null, otherOneOff: 0, weeklyWar: false, weeklyOthers: 0, weeklyLevel: null });
  if (!r.ok) return <Num>—</Num>;
  return <Num>{what === 'gold' ? `${fmtGold(r.value.result.recurring)} gold` : `${fmtInt(r.value.result.drinksEarned)} boissons`}</Num>;
}

export function GoldRushGold({ energy, days = 1 }: { energy: number; days?: number }) {
  return <Num>{fmtGold(goldRushGold(rs, energy) * days)}{tr(" gold")}</Num>;
}

export function BankPrice({ p100 }: { p100: number }) {
  return <Num>{fmtNum(bankPrice100(rs, p100), 2)}{tr(" gold / 100")}</Num>;
}

export function BankPayout({ quantity, p100 }: { quantity: number; p100: number }) {
  return <Num>{fmtGold(bankPayout(rs, quantity, p100))}{tr(" gold")}</Num>;
}
