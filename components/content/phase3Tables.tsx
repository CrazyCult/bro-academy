import { fmtGold, fmtInt, fmtNum, fmtPct } from '@/lib/formatting';
import { getRenderLocale } from '@/lib/i18n';
import { BUILDING_ORDER, companyLevelExp } from '@/lib/formulas/industry';
import { devastation } from '@/lib/formulas/military';
import { courierTier, travelMinutesU29 } from '@/lib/formulas/logistics';
import { COMPONENT_ORDER } from '@/lib/formulas/recipes';
import { CATEGORY_LABELS, LAWS, MAJORITY_LABELS, OFFICES, REGIMES, type Lang, type LawCategory } from '@/lib/politics/laws';
import { activeRuleset as rs } from '@/lib/rules/registry';
import { MATERIAL_ORDER } from '@/lib/rules/u29-2026-12-06';
import type { BuildingId, ComponentId } from '@/lib/rules/u29-2026-12-28';

/*
 * Shortcodes MDX de la phase 3 (fiches 06, 11–15, 17, 19–34). Bilingues : lang="en" dans les fiches anglaises.
 * Chiffres recalculés depuis le référentiel actif ou le registre des lois : rien n'est recopié.
 */

type L = { lang?: Lang };
/** Langue explicite (prop lang) ou, à défaut, celle de la page en cours de rendu. */
const L_ = (lang: Lang | undefined): Lang => lang ?? (getRenderLocale() === 'en' ? 'en' : 'fr');
const t = (lang: Lang | undefined, fr: string, en: string) => (L_(lang) === 'en' ? en : fr);

const MAT: Record<string, [string, string]> = {
  grain: ['Céréales', 'Grain'], cotton: ['Coton', 'Cotton'], wood: ['Bois', 'Timber'], iron: ['Fer', 'Iron'], coal: ['Charbon', 'Coal'], copper: ['Cuivre', 'Copper'], oil: ['Pétrole', 'Oil'],
  construction: ['Matériaux de construction', 'Construction materials'], fuel: ['Carburant', 'Fuel'], electronics: ['Électronique', 'Electronics'],
};
const mat = (lang: Lang | undefined, k: string) => (L_(lang) === 'en' ? MAT[k]?.[1] : MAT[k]?.[0]) ?? k;
const BLD: Record<BuildingId, [string, string]> = {
  hospital: ['Hôpital', 'Hospital'], school: ['École', 'School'], militaryBase: ['Base militaire', 'Military Base'], missileSystem: ['Système de missiles', 'Missile System'], industrialZone: ['Zone industrielle (OSB)', 'Industrial Zone (OSB)'], powerPlant: ['Centrale électrique', 'Power Plant'],
};
const IDX: Record<string, [string, string]> = { health: ['Santé', 'Health'], education: ['Éducation', 'Education'], industry: ['Industrie', 'Industry'], military: ['Militaire', 'Military'], electricity: ['Électricité', 'Electricity'] };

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

/* ---------- 06 : recettes ---------- */

export function ComponentRecipeTable({ lang }: L) {
  const c = rs.recipes.components.value;
  return (
    <Tbl caption={t(lang, 'Light Industry : deux matières pour un composant (sans tier)', 'Light Industry: two raws make one component (no tier)')}>
      <thead><tr><th>{t(lang, 'Composant', 'Component')}</th><th>{t(lang, 'Matières par unité', 'Raws per unit')}</th></tr></thead>
      <tbody>{COMPONENT_ORDER.map((k) => <tr key={k}><td>{mat(lang, k)}</td><td>{Object.entries(c[k]).map(([m, q]) => `${q} ${mat(lang, m).toLowerCase()}`).join(' + ')}</td></tr>)}</tbody>
    </Tbl>
  );
}

export function HeavyRecipeTable({ kind, lang }: L & { kind: 'ships' | 'drones' }) {
  const rows = rs.recipes[kind].value;
  const order: ComponentId[] = kind === 'drones' ? ['electronics', 'construction', 'fuel'] : ['construction', 'fuel', 'electronics'];
  return (
    <Tbl caption={kind === 'ships' ? t(lang, 'Shipyard : composants par navire', 'Shipyard: components per ship') : t(lang, 'Drone Factory : composants par drone (électronique en double)', 'Drone Factory: components per drone (electronics doubled)')}>
      <thead><tr><th>Tier</th>{order.map((k) => <th key={k} className="n">{mat(lang, k)}</th>)}<th className="n">{t(lang, 'Matière totale', 'Total raw')}</th></tr></thead>
      <tbody>
        {rows.map((r, k) => {
          const raw = order.reduce((a, c) => a + r[c] * 10, 0);
          return <tr key={k}><td>T{k + 1}</td>{order.map((c) => <td key={c} className="n">{r[c]}</td>)}<td className="n">{raw}</td></tr>;
        })}
      </tbody>
    </Tbl>
  );
}

export function FactoryRawTable({ lang }: L) {
  const p = rs.production;
  return (
    <Tbl caption={t(lang, 'Factory : matière par unité (une seule matière par produit)', 'Factory: raw per unit (one raw per product)')}>
      <thead><tr><th>Tier</th><th className="n">{t(lang, 'Nourriture (céréales)', 'Food (grain)')}</th><th className="n">{t(lang, 'Armes (fer)', 'Weapons (iron)')}</th><th className="n">{t(lang, 'Billets (pétrole)', 'Tickets (oil)')}</th><th className="n">{t(lang, 'Rendement', 'Yield')}</th></tr></thead>
      <tbody>{p.rawPerUnit.value.map((v, k) => <tr key={k}><td>T{k + 1}</td><td className="n">{v}</td><td className="n">{v}</td><td className="n">{p.ticketOilPerUnit.value[k]}</td><td className="n">×{fmtNum(p.tierYield.value[k] ?? 1, 2)}</td></tr>)}</tbody>
    </Tbl>
  );
}

export function FoundingTable({ lang }: L) {
  const f = rs.companies.founding.value;
  const rows: [string, string, number, string, string][] = [
    ['Resource Plant', 'Resource Plant', f.raw, t(lang, 'les 7 matières', 'the 7 raws'), t(lang, 'partout dans ton pays', 'anywhere in your country')],
    ['Factory', 'Factory', f.factory, t(lang, 'nourriture, armes, billets T1–T5', 'food, weapons, tickets T1–T5'), t(lang, 'partout dans ton pays', 'anywhere in your country')],
    ['Light Industry', 'Light Industry', f.light, t(lang, 'les 3 composants', 'the 3 components'), t(lang, 'partout dans ton pays', 'anywhere in your country')],
    ['Shipyard', 'Shipyard', f.heavy, t(lang, 'navires T1–T5', 'ships T1–T5'), t(lang, 'régions côtières seulement', 'coastal regions only')],
    ['Drone Factory', 'Drone Factory', f.heavy, t(lang, 'drones T1–T5', 'drones T1–T5'), t(lang, 'partout dans ton pays', 'anywhere in your country')],
  ];
  return (
    <Tbl caption={t(lang, `Fonder une entreprise (niveau ${f.minLevel}, présent dans la région)`, `Founding a company (level ${f.minLevel}, standing in the region)`)}>
      <thead><tr><th>{t(lang, 'Classe', 'Class')}</th><th>{t(lang, 'Produit', 'Makes')}</th><th className="n">Gold</th><th>{t(lang, 'Où', 'Where')}</th></tr></thead>
      <tbody>{rows.map((r) => <tr key={r[0]}><td>{L_(lang) === 'en' ? r[1] : r[0]}</td><td>{r[3]}</td><td className="n">{r[2]}</td><td>{r[4]}</td></tr>)}</tbody>
    </Tbl>
  );
}

export function CompanyExpTable({ lang }: L) {
  const levels = [2, 3, 5, 10, 20, 50];
  return (
    <Tbl caption={t(lang, 'EXP requise pour atteindre un niveau (1 EXP par unité produite)', 'EXP needed to reach a level (1 EXP per unit produced)')}>
      <thead><tr><th className="n">{t(lang, 'Niveau', 'Level')}</th><th className="n">Resource Plant</th><th className="n">{t(lang, 'Factory T1 / Light', 'Factory T1 / Light')}</th><th className="n">Factory T5</th></tr></thead>
      <tbody>{levels.map((n) => <tr key={n}><td className="n">{n}</td><td className="n">{fmtInt(companyLevelExp(rs, 'raw', 1, n))}</td><td className="n">{fmtInt(companyLevelExp(rs, 'factory', 1, n))}</td><td className="n">{fmtInt(companyLevelExp(rs, 'factory', 5, n))}</td></tr>)}</tbody>
    </Tbl>
  );
}

/* ---------- 23 : infrastructures ---------- */

export function BuildingsTable({ lang }: L) {
  const b = rs.infrastructure.buildings.value;
  return (
    <Tbl caption={t(lang, 'Bâtiments publics : coût par bâtiment (trésor + stock de l’État)', 'Public buildings: cost per building (treasury + state stockpile)')}>
      <thead><tr><th>{t(lang, 'Bâtiment', 'Building')}</th><th className="n">Gold</th>{MATERIAL_ORDER.map((m) => <th key={m} className="n">{mat(lang, m)}</th>)}<th className="n">{t(lang, 'Électricité', 'Electricity')}</th><th>{t(lang, 'Indice', 'Index')}</th></tr></thead>
      <tbody>
        {BUILDING_ORDER.map((id) => (
          <tr key={id}>
            <td>{L_(lang) === 'en' ? BLD[id][1] : BLD[id][0]}</td>
            <td className="n">{b[id].gold}</td>
            {b[id].raws.map((q, k) => <td key={k} className="n">{q}</td>)}
            <td className="n">{b[id].electricity > 0 ? `+${b[id].electricity}` : b[id].electricity}</td>
            <td>{L_(lang) === 'en' ? IDX[b[id].index]?.[1] : IDX[b[id].index]?.[0]}</td>
          </tr>
        ))}
      </tbody>
    </Tbl>
  );
}

export function CrownBonusTable({ lang }: L) {
  const m = rs.infrastructure.indexBonusMax.value;
  const crowns = [1, ...rs.production.crown.value];
  const rows: [keyof typeof m, string, string, string][] = [
    ['health', t(lang, 'Régénération (Santé)', 'Energy regeneration (Health)'), '+', ''],
    ['education', t(lang, 'Temps d’entraînement (Éducation)', 'Training time (Education)'), '−', ''],
    ['industry', t(lang, 'Production (Industrie)', 'Work output (Industry)'), '+', ''],
    ['military', t(lang, 'Dégâts (Militaire)', 'Battle damage (Military)'), '+', ''],
  ];
  return (
    <Tbl caption={t(lang, 'Bonus à l’indice 10 avec électricité pleine, selon la couronne', 'Bonus at index 10 with full electricity, by crown')}>
      <thead><tr><th>{t(lang, 'Effet', 'Effect')}</th>{crowns.map((c, k) => <th key={k} className="n">{k === 0 ? t(lang, 'Sans couronne', 'No crown') : `#${k} ×${fmtNum(c, 2)}`}</th>)}</tr></thead>
      <tbody>{rows.map(([k, label, sign]) => <tr key={k}><td>{label}</td>{crowns.map((c, j) => <td key={j} className="n">{sign}{fmtPct(m[k] * c, 1)}</td>)}</tr>)}</tbody>
    </Tbl>
  );
}

export function IdeologyEffectsTable({ lang }: L) {
  const e = rs.ideologies.effects.value;
  const rows: [string, string, string][] = [
    [t(lang, 'Nationalisme', 'Nationalism'), `+${fmtPct(e.nationalism.damage ?? 0, 0)}`, t(lang, 'dégâts de frappe', 'battle damage')],
    [t(lang, 'Socialisme', 'Socialism'), `+${fmtPct(e.socialism.work ?? 0, 0)}`, t(lang, 'production (ajouté au facteur industriel)', 'work output (added to the industry factor)')],
    [t(lang, 'Libéralisme', 'Liberalism'), `−${fmtPct(-(e.liberalism.training ?? 0), 0)}`, t(lang, 'temps d’entraînement', 'training time')],
    [t(lang, 'Conservatisme', 'Conservatism'), `+${fmtPct(e.conservatism.regen ?? 0, 0)}`, t(lang, 'régénération d’énergie', 'energy regeneration')],
  ];
  return (
    <Tbl caption={t(lang, `Idéologies d’État : bonus à plat dans toutes les régions ; changement possible ${rs.ideologies.changeCooldownDays.value} jours après l’adoption`, `State ideologies: flat bonus in every region; can change ${rs.ideologies.changeCooldownDays.value} days after adoption`)}>
      <thead><tr><th>{t(lang, 'Idéologie', 'Ideology')}</th><th className="n">Bonus</th><th>{t(lang, 'Sur', 'On')}</th></tr></thead>
      <tbody>{rows.map((r) => <tr key={r[0]}><td>{r[0]}</td><td className="n">{r[1]}</td><td>{r[2]}</td></tr>)}</tbody>
    </Tbl>
  );
}

/* ---------- 17–22 : politique ---------- */

export function LawsTable({ category, lang }: L & { category: LawCategory | LawCategory[] }) {
  const cats = Array.isArray(category) ? category : [category];
  const l = L_(lang);
  const rows = LAWS.filter((x) => cats.includes(x.category));
  return (
    <Tbl caption={cats.map((c) => CATEGORY_LABELS[c][l]).join(' · ')}>
      <thead><tr><th>{t(lang, 'Loi', 'Law')}</th><th>{t(lang, 'Adoption directe', 'Direct enactment')}</th><th>{t(lang, 'Majorité', 'Majority')}</th><th>{t(lang, 'Effet et conditions', 'Effect and conditions')}</th></tr></thead>
      <tbody>
        {rows.map((x) => (
          <tr key={x.id}>
            <td><strong>{x.name[l]}</strong>{x.regimes ? <span className="meta block">{x.regimes[l]}</span> : null}</td>
            <td>{x.direct[l]}</td>
            <td>{MAJORITY_LABELS[x.majority][l]}{x.fullTime ? <span className="meta block">{t(lang, '24 h complètes', 'full 24 hours')}</span> : x.deliberation ? <span className="meta block">{t(lang, 'délibération', 'deliberation')}</span> : null}</td>
            <td>{x.effect[l]}{x.conditions ? <span className="meta block">{x.conditions[l]}</span> : null}</td>
          </tr>
        ))}
      </tbody>
    </Tbl>
  );
}

export function RegimesTable({ lang }: L) {
  const l = L_(lang);
  const fields: [keyof (typeof REGIMES)[number], string, string][] = [
    ['head', 'Chef de l’État', 'Head of state'], ['cabinet', 'Cabinet', 'Cabinet'], ['elections', 'Élections', 'Elections'], ['laws', 'Lois', 'Laws'], ['direct', 'Adoption directe', 'Direct enactment'], ['salary', 'Salaires (base)', 'Salaries (base)'], ['specials', 'Particularités', 'Specifics'], ['enter', 'Entrée', 'How it begins'], ['leave', 'Sortie', 'How it ends'],
  ];
  return (
    <div className="my-4 flex flex-col gap-3">
      {REGIMES.map((r) => (
        <Tbl key={r.id} caption={r.name[l]}>
          <tbody>{fields.map(([k, fr, en]) => <tr key={k}><th scope="row" className="w-1/4">{t(lang, fr, en)}</th><td>{(r[k] as Record<Lang, string>)[l]}</td></tr>)}</tbody>
        </Tbl>
      ))}
    </div>
  );
}

export function OfficesTable({ lang }: L) {
  const l = L_(lang);
  return (
    <Tbl caption={t(lang, 'Pouvoirs directs des offices (démocratie)', 'Direct powers of offices (democracy)')}>
      <thead><tr><th>{t(lang, 'Office', 'Office')}</th><th>{t(lang, 'Pouvoirs', 'Powers')}</th><th>{t(lang, 'Limites', 'Limits')}</th></tr></thead>
      <tbody>{OFFICES.map((o) => <tr key={o.id}><td><strong>{o.name[l]}</strong></td><td>{o.powers[l]}</td><td>{o.limits[l]}</td></tr>)}</tbody>
    </Tbl>
  );
}

export function SalaryTable({ lang }: L) {
  const b = rs.government.salaryBase.value;
  const scores = [0, 5, 8, 10];
  const rows: [string, string, number][] = [
    [t(lang, 'Monarque', 'Monarch'), '', b.monarch],
    [t(lang, 'Leader (dictature)', 'Leader (dictatorship)'), '', b.leader],
    [t(lang, 'Président, Premier ministre, chef du parti unique', 'President, Prime Minister, one-party leader'), '', b.president],
    [t(lang, 'Ministre de la Défense à la tête d’un conseil militaire', 'Defense minister heading a military council'), '', b.councilDefense],
    [t(lang, 'Ministre', 'Minister'), '', b.minister],
    [t(lang, 'Général', 'General'), '', b.general],
  ];
  return (
    <Tbl caption={t(lang, 'Salaire par région possédée et par jour = base × (0,5 + City Score / 10) ; créé par le jeu', 'Pay per owned region per day = base × (0.5 + City Score / 10); minted by the game')}>
      <thead><tr><th>{t(lang, 'Rôle', 'Role')}</th><th className="n">Base</th>{scores.map((s) => <th key={s} className="n">{t(lang, 'Score', 'Score')} {s}</th>)}</tr></thead>
      <tbody>{rows.map((r) => <tr key={r[0]}><td>{r[0]}</td><td className="n">{r[2]}</td>{scores.map((s) => <td key={s} className="n">{fmtNum(r[2] * (0.5 + s / 10), 1)}</td>)}</tr>)}</tbody>
    </Tbl>
  );
}

/* ---------- 11 : guerre ---------- */

export function DevastationTable({ lang }: L) {
  const ratios = [0, 0.25, 0.5, 0.75, 1];
  return (
    <Tbl caption={t(lang, 'Bâtiments rasés dans la région du perdant', 'Buildings razed in the loser’s region')}>
      <thead><tr><th className="n">{t(lang, 'Dégâts du perdant / du gagnant', 'Loser / winner damage')}</th><th className="n">{t(lang, 'Rasé', 'Razed')}</th></tr></thead>
      <tbody>{ratios.map((x) => <tr key={x}><td className="n">{fmtPct(x, 0)}</td><td className="n">{fmtPct(devastation(rs, x * 100, 100), 0)}</td></tr>)}</tbody>
    </Tbl>
  );
}

/* ---------- 30–32 : entrepôt, voyages, contrats ---------- */

export function WarehouseTable({ lang }: L) {
  const cap = rs.warehouse.capacityLevel1.value;
  const levels = [1, 2, 3, 5, 7, 10];
  return (
    <Tbl caption={t(lang, 'Entrepôt : loyer pour 7 jours et place par objet (× niveau)', 'Warehouse: 7-day rent and room per item (× level)')}>
      <thead><tr><th className="n">{t(lang, 'Niveau', 'Level')}</th><th className="n">{t(lang, 'Loyer', 'Rent')}</th><th className="n">{t(lang, 'Matière', 'Raw')}</th><th className="n">{t(lang, 'Composant', 'Component')}</th><th className="n">T1 {t(lang, 'armes…', 'weapons…')}</th><th className="n">T5</th><th className="n">{t(lang, 'Navires T1', 'Ships T1')}</th></tr></thead>
      <tbody>{levels.map((n) => <tr key={n}><td className="n">{n}</td><td className="n">{fmtInt(rs.warehouse.rentCoef.value * n * n)}</td><td className="n">{fmtInt((cap.raw[0] ?? 0) * n)}</td><td className="n">{fmtInt((cap.component[0] ?? 0) * n)}</td><td className="n">{fmtInt((cap.weapon[0] ?? 0) * n)}</td><td className="n">{fmtInt((cap.weapon[4] ?? 0) * n)}</td><td className="n">{fmtInt((cap.ship[0] ?? 0) * n)}</td></tr>)}</tbody>
    </Tbl>
  );
}

export function FlightTable({ lang, distances = [500, 1000, 2500, 5000, 10000] }: L & { distances?: number[] }) {
  return (
    <Tbl caption={t(lang, 'Durée de vol (minutes) selon la distance et le billet', 'Flight time (minutes) by distance and ticket')}>
      <thead><tr><th className="n">km</th>{[1, 2, 3, 4, 5].map((k) => <th key={k} className="n">T{k}</th>)}</tr></thead>
      <tbody>{distances.map((d) => <tr key={d}><td className="n">{fmtInt(d)}</td>{[1, 2, 3, 4, 5].map((k) => <td key={k} className="n">{travelMinutesU29(rs, d, k)}</td>)}</tr>)}</tbody>
    </Tbl>
  );
}

export function CourierTable({ lang }: L) {
  const b = rs.contracts.courierKm.value;
  const rows = [[0, b[0]], [b[0], b[1]], [b[1], b[2]], [b[2], b[3]], [b[3], null]] as [number, number | null][];
  return (
    <Tbl caption={t(lang, 'Billet de coursier brûlé par chaque côté à l’acceptation', 'Courier ticket burned by each side on acceptance')}>
      <thead><tr><th>{t(lang, 'Distance', 'Distance')}</th><th className="n">{t(lang, 'Billet', 'Ticket')}</th></tr></thead>
      <tbody>{rows.map(([a, z], k) => <tr key={k}><td>{z === null ? t(lang, `plus de ${fmtInt(a)} km`, `over ${fmtInt(a)} km`) : a === 0 ? t(lang, `jusqu’à ${fmtInt(z)} km`, `up to ${fmtInt(z)} km`) : `${fmtInt(a)}–${fmtInt(z)} km`}</td><td className="n">T{courierTier(rs, z ?? a + 1)}</td></tr>)}</tbody>
    </Tbl>
  );
}

/* ---------- 28 : événements ---------- */

export function LiveEventsTable({ lang }: L) {
  const rows: [string, string, string, string][] = [
    ['Harvest Night', t(lang, 'mineur', 'minor'), t(lang, 'unités faites en Factory, Light ou Heavy Industry (pas les Resource Plants)', 'units made in a Factory, Light or Heavy Industry (not Resource Plants)'), ''],
    ['Break Bread', t(lang, 'mineur', 'minor'), t(lang, 'nourriture mangée', 'food eaten'), ''],
    ['War Time', t(lang, 'mineur', 'minor'), t(lang, 'dégâts de chaque frappe au front', 'damage of every strike at a front'), ''],
    ['Military Drill', t(lang, 'majeur', 'major'), t(lang, 'dégâts au terrain d’exercice, comme au front mais sans bonus de frappe', 'damage on the drill ground, as at the front but without strike bonuses'), ''],
    ['Aid Drive', t(lang, 'majeur', 'major'), t(lang, 'pain livré et détruit, par contenu en matière', 'bread delivered and destroyed, by raw content'), ''],
    ['Development Drive', t(lang, 'majeur', 'major'), t(lang, 'matières données au trésor de n’importe quel pays, sans citoyenneté requise (ex-Building Race)', 'raws donated to any country’s treasury, no citizenship needed (formerly Building Race)'), ''],
    ['World Summit', t(lang, 'majeur', 'major'), t(lang, 'joueurs qui atterrissent dans la ville hôte, une fois chacun', 'players landing at the host city, once each'), ''],
  ];
  return (
    <Tbl caption={t(lang, `Événements en direct : un compteur pour tout le serveur ; contenu en matière du pain T1–T5 = ${rs.liveEvents.rawContent.value.join(' / ')}`, `Live events: one server-wide counter; raw content of bread T1–T5 = ${rs.liveEvents.rawContent.value.join(' / ')}`)}>
      <thead><tr><th>{t(lang, 'Événement', 'Event')}</th><th>{t(lang, 'Type', 'Kind')}</th><th>{t(lang, 'Ce qui compte', 'What counts')}</th></tr></thead>
      <tbody>{rows.map((r) => <tr key={r[0]}><td>{r[0]}</td><td>{r[1]}</td><td>{r[2]}</td></tr>)}</tbody>
    </Tbl>
  );
}

/** Valeur en gold d'un nombre, formatée (petits exemples inline). */
export function Gold({ v }: { v: number }) {
  return <Num>{fmtGold(v)}</Num>;
}
