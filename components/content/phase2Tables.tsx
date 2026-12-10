import { tr } from '@/lib/tr';
import { fmtDuration, fmtGold, fmtInt, fmtNum, fmtPct } from '@/lib/formatting';
import { weaponsPer10 } from '@/lib/formulas/combat';
import { damagePerWeaponU29, strike, type StrikeInput } from '@/lib/formulas/combat-u29';
import { companyUpgrade, effectiveEnergy, moneyTax, production, skillB, skillMultiplierU29, upgradeStep, type ProductionInput } from '@/lib/formulas/economy-u29';
import { LAW_RULES, allocateSeats, type LawRule, type SeatParty } from '@/lib/formulas/politics';
import { energyMax } from '@/lib/formulas/progression';
import { activeRuleset as rs } from '@/lib/rules/registry';

/*
 * Shortcodes MDX des fiches 04 à 10, 16 et 18.
 * Tous les chiffres sont recalculés depuis le référentiel actif au build : aucun n'est recopié.
 */

function Tbl({ children, caption }: { children: React.ReactNode; caption: string }) {
  return (
    <div className="scroll-x my-4 rounded-xl border border-line bg-surface" style={{ maxWidth: '100%' }}>
      <table className="tbl">
        <caption className="meta px-3 pt-2 text-left">{caption}</caption>
        {children}
      </table>
    </div>
  );
}
const Num = ({ children }: { children: React.ReactNode }) => <span className="num font-semibold">{children}</span>;

/* ---------- Fiche 04 — Entreprises ---------- */

export function UpgradeCostTable({ to = 10 }: { to?: number }) {
  const rows = Array.from({ length: to - 1 }, (_, k) => k + 2);
  let gold = 0;
  let burn = 0;
  return (
    <Tbl caption="Coût d’amélioration par niveau (hors EXP d’entreprise, non chiffrée)">
      <thead><tr><th className="n">{tr("Vers le niveau")}</th><th className="n">{tr("Gold")}</th><th className="n">{tr("Unités brûlées")}</th><th className="n">{tr("Cumul gold depuis 1")}</th><th className="n">{tr("Cumul brûlé depuis 1")}</th></tr></thead>
      <tbody>
        {rows.map((n) => {
          const s = upgradeStep(rs, n);
          gold += s.gold;
          burn += s.burn;
          return <tr key={n}><td className="n">{n}</td><td className="n">{fmtGold(s.gold)}</td><td className="n">{fmtInt(s.burn)}</td><td className="n">{fmtGold(gold)}</td><td className="n">{fmtInt(burn)}</td></tr>;
        })}
      </tbody>
    </Tbl>
  );
}

export function UpgradeTotal({ from, to, what = 'gold' }: { from: number; to: number; what?: 'gold' | 'burn' }) {
  const r = companyUpgrade(rs, { kind: 'factory', ironMine: false, tier: 1, from, to, materialPrice: null });
  if (!r.ok) throw new Error('UpgradeTotal : entrée invalide');
  return <Num>{what === 'gold' ? `${fmtGold(r.value.result.gold)} gold` : `${fmtInt(r.value.result.burn)} unités`}</Num>;
}

export function CompanyStoresTable() {
  const c = rs.companies;
  return (
    <Tbl caption="Stocks d’une entreprise, par niveau d’entreprise (correctif du 6 décembre)">
      <thead><tr><th>{tr("Stock")}</th><th className="n">{tr("Par niveau")}</th></tr></thead>
      <tbody>
        <tr><td>{tr("Produit d’un producteur de matière première")}</td><td className="n">{fmtInt(c.productStore.value.raw)}</td></tr>
        <tr><td>{tr("Produit d’une usine")}</td><td className="n">{fmtInt(c.productStore.value.factory)}</td></tr>
        {c.factoryRawStore.value.map((v, k) => <tr key={k}><td>{tr("Matière première d’une usine T")}{k + 1}</td><td className="n">{fmtInt(v)}</td></tr>)}
        <tr><td>{tr("Chaque ligne d’input (industries légère et lourde)")}</td><td className="n">{fmtInt(c.inputLine.value)}</td></tr>
      </tbody>
    </Tbl>
  );
}

/* ---------- Fiche 05 — Production ---------- */

export function TierYieldTable() {
  const p = rs.production;
  return (
    <Tbl caption="Rendement des usines et matière consommée par tier">
      <thead><tr><th>{tr("Tier")}</th><th className="n">{tr("Rendement")}</th><th className="n">{tr("Matière / unité")}</th><th className="n">{tr("Pétrole / billet")}</th></tr></thead>
      <tbody>
        {p.tierYield.value.map((y, k) => (
          <tr key={k}><td>T{k + 1}</td><td className="n">×{fmtNum(y, 2)}</td><td className="n">{fmtInt(p.rawPerUnit.value[k] ?? 0)}</td><td className="n">{fmtInt(p.ticketOilPerUnit.value[k] ?? 0)}</td></tr>
        ))}
      </tbody>
    </Tbl>
  );
}

export function SkillMultiplierTable({ profiles = [[1, 0, 0], [10, 25, 25], [25, 50, 50], [41, 100, 100], [60, 200, 200]] }: { profiles?: [number, number, number][] }) {
  return (
    <Tbl caption="Multiplicateur de compétence selon le profil">
      <thead><tr><th className="n">{tr("Niveau")}</th><th className="n">{tr("Économie")}</th><th className="n">{tr("Éducation")}</th><th className="n">{tr("b")}</th><th className="n">{tr("Mskill")}</th></tr></thead>
      <tbody>
        {profiles.map(([lvl, eco, edu]) => {
          const b = skillB(rs, lvl, edu, eco);
          return <tr key={`${lvl}-${eco}-${edu}`}><td className="n">{lvl}</td><td className="n">{eco}</td><td className="n">{edu}</td><td className="n">{fmtNum(b, 3)}</td><td className="n">×{fmtNum(skillMultiplierU29(rs, b), 3)}</td></tr>;
        })}
      </tbody>
    </Tbl>
  );
}

export function FatigueTable({ energies = [10000, 12500, 15000, 20000, 30000] }: { energies?: number[] }) {
  return (
    <Tbl caption="Énergie de travail effective dans la journée (courbe Formula Reference, statut : conflit de sources)">
      <thead><tr><th className="n">{tr("Énergie dépensée")}</th><th className="n">{tr("Effective")}</th><th className="n">{tr("Effective Premium")}</th></tr></thead>
      <tbody>
        {energies.map((e) => <tr key={e}><td className="n">{fmtInt(e)}</td><td className="n">{fmtInt(effectiveEnergy(rs, e, false))}</td><td className="n">{fmtInt(effectiveEnergy(rs, e, true))}</td></tr>)}
      </tbody>
    </Tbl>
  );
}

const PROD_BASE: ProductionInput = {
  level: 25, education: 50, economy: 50, kind: 'raw', companyLevel: 1, tier: 1, ownResource: false, resourceBonus: 0, industry: 0, electricity: 0, crown: 1,
  socialism: false, workshopLevel: 0, crowd: 1, pioneer: 1, capitalLost: false, premium: false, energyBefore: 0, shiftEnergy: 100, unitPrice: null,
};

export function ProductionUnits(props: Partial<ProductionInput> & { per10?: boolean }) {
  const { per10, ...p } = props;
  const r = production(rs, { ...PROD_BASE, ...p });
  if (!r.ok) throw new Error('ProductionUnits : entrée invalide');
  return <Num>{per10 ? fmtNum(r.value.result.u, 3) : fmtInt(r.value.result.units)}</Num>;
}

/* ---------- Fiche 07 — Marchés ---------- */

export function TaxExamples({ rate = 0.1, amounts = [0.05, 0.99, 10, 123.45] }: { rate?: number; amounts?: number[] }) {
  return (
    <Tbl caption={`Taxe au taux de ${fmtPct(rate, 0)} : arrondi au centime inférieur, minimum 0,01`}>
      <thead><tr><th className="n">{tr("Montant")}</th><th className="n">{tr("Taxe")}</th><th className="n">{tr("Reste")}</th></tr></thead>
      <tbody>
        {amounts.map((a) => {
          const t = moneyTax(rs, a, rate);
          return <tr key={a}><td className="n">{fmtNum(a, 2)}</td><td className="n">{fmtNum(t, 2)}</td><td className="n">{fmtNum(Math.round((a - t) * 100) / 100, 2)}</td></tr>;
        })}
      </tbody>
    </Tbl>
  );
}

/* ---------- Fiche 08 — Énergie ---------- */

export function FoodTable() {
  const e = rs.energy;
  return (
    <Tbl caption={`Nourriture : ${e.foodDailyUnits.value.base} rations par jour UTC (${e.foodDailyUnits.value.premium} Premium)`}>
      <thead><tr><th>{tr("Tier")}</th><th className="n">{tr("Énergie / ration")}</th><th className="n">{tr("Énergie max / jour")}</th><th className="n">{tr("Premium")}</th></tr></thead>
      <tbody>
        {e.foodEnergy.value.map((v, k) => (
          <tr key={k}><td>T{k + 1}</td><td className="n">{v}</td><td className="n">{fmtInt(v * e.foodDailyUnits.value.base)}</td><td className="n">{fmtInt(v * e.foodDailyUnits.value.premium)}</td></tr>
        ))}
      </tbody>
    </Tbl>
  );
}

export function EnergyFillTable({ levels = [1, 5, 10, 20, 30, 41] }: { levels?: number[] }) {
  const regen = rs.energy.regenPerMinute.value;
  return (
    <Tbl caption="Remplir la barre depuis zéro, sans bonus de régénération">
      <thead><tr><th className="n">{tr("Niveau")}</th><th className="n">{tr("Énergie max")}</th><th className="n">{tr("Durée")}</th><th className="n">{tr("Coût en boissons")}</th></tr></thead>
      <tbody>
        {levels.map((l) => {
          const m = energyMax(rs, l);
          return <tr key={l}><td className="n">{l}</td><td className="n">{m}</td><td className="n">{fmtDuration((m / regen) * 60)}</td><td className="n">{fmtGold(m * rs.energy.drinkPrice.value)}</td></tr>;
        })}
      </tbody>
    </Tbl>
  );
}

/* ---------- Fiches 09 et 10 — Combat ---------- */

export function WeaponsPerBlockTable({ levels = [1, 10, 20, 30, 41, 60, 90, 120] }: { levels?: number[] }) {
  return (
    <Tbl caption="Armes utilisées par bloc de 10 énergie selon le niveau">
      <thead><tr><th className="n">{tr("Niveau")}</th><th className="n">{tr("Armes / 10 énergie")}</th></tr></thead>
      <tbody>{levels.map((l) => <tr key={l}><td className="n">{l}</td><td className="n">{weaponsPer10(rs, l)}</td></tr>)}</tbody>
    </Tbl>
  );
}

export function DamagePerWeaponTable({ strengths = [0, 25, 50, 100, 200, 300] }: { strengths?: number[] }) {
  const tiers = rs.combat.tierMultiplier.value;
  return (
    <Tbl caption="Dégâts de base par arme (avant bonus et tirage) selon la Force et le tier">
      <thead><tr><th className="n">{tr("Force")}</th>{tiers.map((_, k) => <th key={k} className="n">T{k + 1}</th>)}</tr></thead>
      <tbody>
        {strengths.map((s) => {
          const d = damagePerWeaponU29(rs, s);
          return <tr key={s}><td className="n">{s}</td>{tiers.map((m, k) => <td key={k} className="n">{fmtNum(d * m, 1)}</td>)}</tr>;
        })}
      </tbody>
    </Tbl>
  );
}

const STRIKE_BASE: StrikeInput = { level: 30, strength: 100, energy: 300, tier: 1, unit: 'weapons', stock: null, militaryIndex: 0, electricity: 0, crown: 1, nationalism: false, forwardCommandLevel: 0, capitalLost: false };

export function StrikeDamage(props: Partial<StrikeInput> & { what?: 'expected' | 'weapons' | 'energy' }) {
  const { what = 'expected', ...p } = props;
  const r = strike(rs, { ...STRIKE_BASE, ...p });
  if (!r.ok) throw new Error('StrikeDamage : entrée invalide');
  const v = r.value.result;
  return <Num>{what === 'expected' ? fmtInt(v.expected) : what === 'weapons' ? fmtInt(v.weaponEquivalent) : fmtInt(v.energySpent)}</Num>;
}

/* ---------- Fiche 16 — Élections ---------- */

export function SeatRulesTable() {
  const p = rs.politics;
  return (
    <Tbl caption="Tailles de parlement et seuils électoraux possibles">
      <thead><tr><th>{tr("Paramètre")}</th><th>{tr("Valeurs")}</th></tr></thead>
      <tbody>
        <tr><td>{tr("Nombre de sièges")}</td><td>{p.seatSizes.value.join(', ')}</td></tr>
        <tr><td>{tr("Seuil électoral (part des voix valides de parti)")}</td><td>{p.thresholds.value.map((t) => fmtPct(t, 0)).join(', ')}</td></tr>
        <tr><td>{tr("Électeur")}</td><td>{tr("niveau ")}{p.voter.value.minLevel}{tr(" et ")}{p.voter.value.citizenDays}{tr(" jours de citoyenneté")}</td></tr>
        <tr><td>{tr("Durée d’un scrutin")}</td><td>{p.ballotHours.value} h</td></tr>
        <tr><td>{tr("Cycle législatif")}</td><td>{p.cycleDays.value}{tr(" jours")}</td></tr>
      </tbody>
    </Tbl>
  );
}

const EXAMPLE_PARTIES: SeatParty[] = [
  { name: 'Parti A', votes: 25, age: 1, members: null },
  { name: 'Parti B', votes: 16, age: 2, members: null },
  { name: 'Parti C', votes: 1, age: 3, members: null },
];

export function SeatExampleTable({ seats = 20, threshold = 0 }: { seats?: number; threshold?: number }) {
  const r = allocateSeats(seats, threshold, EXAMPLE_PARTIES);
  return (
    <Tbl caption={`Exemple fictif : ${r.totalVotes} voix, ${seats} sièges, seuil ${fmtPct(threshold, 0)} — quotient ${fmtNum(r.quota, 3)}`}>
      <thead><tr><th>{tr("Parti")}</th><th className="n">{tr("Voix")}</th><th className="n">{tr("Quota")}</th><th className="n">{tr("Sièges entiers")}</th><th className="n">{tr("Reste")}</th><th className="n">{tr("Total")}</th></tr></thead>
      <tbody>
        {r.rows.map((x) => (
          <tr key={x.name}><td>{x.name}</td><td className="n">{x.votes}</td><td className="n">{fmtNum(x.quota, 3)}</td><td className="n">{x.automatic}</td><td className="n">{fmtNum(x.remainder, 3)}{x.remainderSeat ? ' +1' : ''}</td><td className="n"><strong>{x.seats}</strong></td></tr>
        ))}
      </tbody>
    </Tbl>
  );
}

/* ---------- Fiche 18 — Parlement ---------- */

export function LawRulesTable() {
  const order: LawRule[] = ['simple', 'two-thirds-cast', 'two-thirds-eligible', 'one-party-simple'];
  return (
    <Tbl caption="Majorités requises selon le type de vote">
      <thead><tr><th>{tr("Type")}</th><th>{tr("Règle")}</th></tr></thead>
      <tbody>{order.map((k) => <tr key={k}><td><strong>{LAW_RULES[k].label}</strong></td><td>{LAW_RULES[k].detail}</td></tr>)}</tbody>
    </Tbl>
  );
}

/** Oui nécessaires pour les 2/3 de tous les éligibles (président + sièges). */
/** seats = sièges occupés (les sièges vacants ne votent pas). */
export function TwoThirdsEligible({ seats, president = true }: { seats: number; president?: boolean }) {
  return <Num>{Math.ceil(((seats + (president ? 1 : 0)) * 2) / 3)}</Num>;
}
