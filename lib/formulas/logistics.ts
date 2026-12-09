import type { StorageFamilyId } from '@/lib/rules/types';
import type { Ruleset } from '@/lib/rules/u29-2026-12-10';
import { Check, fail, floorCents, ok } from './result';

/* ---------- Fiche 30 : entrepôt ---------- */

export const WAREHOUSE_FAMILY_LABELS: Record<StorageFamilyId, string> = {
  raw: 'Matière première',
  component: 'Composant',
  food: 'Nourriture',
  weapon: 'Armes',
  ticket: 'Billets',
  ship: 'Navires',
  drone: 'Drones',
};

export type WarehouseItem = { label: string; family: StorageFamilyId; tier: number; quantity: number; price: number | null; shelfRoom: number | null };

export type WarehouseInput = { level: number; items: WarehouseItem[]; weeks: number };

export type WarehouseRow = { label: string; capacity: number; quantity: number; fits: boolean; surplus: number; minLevel: number | null; expiryBack: number | null; expiryBought: number | null; expiryGold: number | null };

export type WarehouseResult = {
  rent: number;
  rentPerDay: number;
  periodCost: number;
  rows: WarehouseRow[];
  minLevelAll: number | null;
  minLevelRent: number | null;
  expiryGold: number | null;
  rentTable: { level: number; rent: number }[];
};

export function warehouseCapacityU29(rs: Ruleset, level: number, family: StorageFamilyId, tier: number): number {
  const caps = rs.warehouse.capacityLevel1.value[family];
  return (caps[Math.min(Math.max(tier, 1), caps.length) - 1] ?? 0) * level;
}

export function warehousePlan(rs: Ruleset, i: WarehouseInput) {
  const c = new Check();
  const maxL = rs.warehouse.maxLevel.value;
  c.int('level', 'Niveau d’entrepôt', i.level, 1, maxL);
  c.int('weeks', 'Semaines de location', i.weeks, 1, 52);
  i.items.forEach((it, k) => {
    c.int(`items.${k}.quantity`, `Ligne ${k + 1} : quantité`, it.quantity, 0);
    c.int(`items.${k}.tier`, `Ligne ${k + 1} : tier`, it.tier, 1, 5);
    c.optNum(`items.${k}.price`, `Ligne ${k + 1} : prix moyen`, it.price, 0);
    c.optInt(`items.${k}.shelfRoom`, `Ligne ${k + 1} : place sur l’étagère`, it.shelfRoom, 0);
  });
  if (c.failed) return fail<WarehouseResult>(c.errors);

  const rentOf = (n: number) => rs.warehouse.rentCoef.value * n * n;
  const rent = rentOf(i.level);
  const ratio = rs.warehouse.endBuyback.value;
  let expiryKnown = true;
  let expiryGold = 0;
  const rows: WarehouseRow[] = i.items.map((it) => {
    const per = warehouseCapacityU29(rs, 1, it.family, it.tier);
    const capacity = per * i.level;
    const minLevel = per > 0 ? Math.ceil(it.quantity / per) : null;
    const surplus = Math.max(0, it.quantity - capacity);
    const held = Math.min(it.quantity, capacity);
    const back = it.shelfRoom === null ? null : Math.min(held, it.shelfRoom);
    const bought = back === null ? null : held - back;
    const gold = bought === null || it.price === null ? (bought === 0 ? 0 : null) : floorCents(bought * it.price * ratio);
    if (gold === null) expiryKnown = false;
    else expiryGold += gold;
    return { label: it.label || WAREHOUSE_FAMILY_LABELS[it.family], capacity, quantity: it.quantity, fits: surplus === 0, surplus, minLevel: minLevel === null || minLevel <= maxL ? Math.max(1, minLevel ?? 1) : null, expiryBack: back, expiryBought: bought, expiryGold: gold };
  });
  const levels = rows.map((r) => r.minLevel);
  const minLevelAll = rows.length === 0 ? 1 : levels.some((l) => l === null) ? null : Math.max(1, ...(levels as number[]));
  const warnings: string[] = [];
  if (rows.some((r) => !r.fits)) warnings.push('Au moins une ligne dépasse la place de ce niveau : le dépôt du surplus serait refusé.');
  if (minLevelAll === null) warnings.push(`Une ligne ne tient pas même au niveau ${maxL}.`);
  return ok(
    rs,
    {
      rent,
      rentPerDay: rent / rs.warehouse.days.value,
      periodCost: rent * i.weeks,
      rows,
      minLevelAll,
      minLevelRent: minLevelAll === null ? null : rentOf(minLevelAll),
      expiryGold: expiryKnown ? expiryGold : null,
      rentTable: Array.from({ length: maxL }, (_, k) => ({ level: k + 1, rent: rentOf(k + 1) })),
    },
    {
      sourceIds: ['warehouse', 'minor-updates'],
      assumptions: [
        'Loyer 15 × n² gold pour 7 jours, détruit ; renouveler au même niveau ajoute 7 jours. Monter de niveau repart sur 7 jours sans remboursement.',
        'Chaque objet et chaque tier a sa propre place : capacité du niveau 1 × n.',
        'À l’expiration : retour sur les étagères dans la limite de la place libre, le reste racheté par la Banque mondiale à 50 % du prix moyen global des 7 derniers jours (30 sinon), au centime inférieur ; sans aucun échange en 30 jours, perdu.',
        'Le prix moyen saisi remplace le prix de référence du jeu (pondéré par le volume, hors prix extrêmes).',
      ],
      warnings,
    },
  );
}

/* ---------- Fiche 31 : voyages ---------- */

export type TravelInput = {
  distanceKm: number;
  tier: number;
  /** Heure de départ UTC « AAAA-MM-JJTHH:MM » ou null. */
  departUtc: string | null;
  ticketPrices: (number | null)[];
  bordersOpen: boolean;
  destinationIndependent: boolean;
  hasRight: boolean;
};

export type TravelRow = { tier: number; minutes: number; price: number | null };
export type TravelResult = {
  minutes: number;
  arrivalUtc: string | null;
  rows: TravelRow[];
  allowed: boolean;
  allowedReason: string;
  courierTier: number;
};

export function travelMinutesU29(rs: Ruleset, km: number, tier: number): number {
  const t = rs.travel.flight.value;
  return Math.round(t.baseMinutes + km * t.perKm * (t.tierFactor[tier - 1] ?? 1));
}

export function courierTier(rs: Ruleset, km: number): number {
  const b = rs.contracts.courierKm.value;
  const k = b.findIndex((lim) => km <= lim);
  return k === -1 ? b.length + 1 : k + 1;
}

export function travelPlan(rs: Ruleset, i: TravelInput) {
  const c = new Check();
  c.num('distanceKm', 'Distance', i.distanceKm, 0, 25000);
  c.int('tier', 'Tier du billet', i.tier, 1, 5);
  i.ticketPrices.forEach((p, k) => c.optNum(`ticketPrices.${k}`, `Prix du billet T${k + 1}`, p, 0));
  let depart: Date | null = null;
  if (i.departUtc) {
    depart = new Date(i.departUtc.endsWith('Z') ? i.departUtc : `${i.departUtc}:00Z`);
    if (Number.isNaN(depart.getTime())) c.add('Heure de départ invalide.', 'departUtc');
  }
  if (c.failed) return fail<TravelResult>(c.errors);

  const rows = [1, 2, 3, 4, 5].map((tier) => ({ tier, minutes: travelMinutesU29(rs, i.distanceKm, tier), price: i.ticketPrices[tier - 1] ?? null }));
  const minutes = rows[i.tier - 1]?.minutes ?? 0;
  const arrivalUtc = depart ? new Date(depart.getTime() + minutes * 60000).toISOString() : null;
  const allowed = i.destinationIndependent || i.bordersOpen || i.hasRight;
  const allowedReason = i.destinationIndependent
    ? 'Région indépendante : aucune frontière, tout le monde peut y voler.'
    : i.bordersOpen
      ? 'Frontières ouvertes : tout le monde peut entrer.'
      : i.hasRight
        ? 'Frontières fermées, mais citoyenneté ou permis de travail approuvé : entrée autorisée.'
        : 'Frontières fermées et ni citoyenneté ni permis : le vol est refusé au décollage. Demande un permis (possible depuis n’importe où) puis vole une fois approuvé.';
  return ok(
    rs,
    { minutes, arrivalUtc, rows, allowed, allowedReason, courierTier: courierTier(rs, i.distanceKm) },
    {
      sourceIds: ['travel', 'citizenship', 'contracts'],
      assumptions: [
        'Durée = round(10 + km × 0,0235 × facteur du tier) minutes ; facteurs 1 / 0,75 / 0,55 / 0,38 / 0,25.',
        'Distance réelle entre les deux régions, à lire dans le panneau du jeu.',
        'Le contrôle de frontière a lieu au décollage ; la région de destination doit être ouverte au jeu.',
        'En vol : ni travail, ni combat, ni prise d’emploi ; la régénération suit la région de départ.',
      ],
    },
  );
}
