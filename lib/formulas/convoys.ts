import type { ConvoyStructureId, MaterialId, SkillId } from '@/lib/rules/types';
import { MATERIAL_ORDER, STRUCTURE_LABELS, type Ruleset } from '@/lib/rules/u29-2026-12-06';
import { Check, fail, ok, UI_LIMITS } from './result';
import { reductionFactor, simulateSteps, type Reductions } from './training';

export function convoyFee(rs: Ruleset, level: number): number {
  return rs.convoys.feeCoef.value * level * level;
}

export function materialMultiplier(level: number): number {
  return level * level;
}

export function convoyBonus(rs: Ruleset, type: ConvoyStructureId, level: number): number {
  return rs.convoys.structures.value[type].bonusPerLevel * level;
}

export function convoyMaterials(rs: Ruleset, type: ConvoyStructureId, level: number): Record<MaterialId, number> {
  const base = rs.convoys.structures.value[type].materials;
  const m = materialMultiplier(level);
  return Object.fromEntries(MATERIAL_ORDER.map((k) => [k, base[k] * m])) as Record<MaterialId, number>;
}

export function convoySlots(rs: Ruleset, playerLevel: number, premium: boolean): number {
  return rs.convoys.slotLevels.value.filter((l) => playerLevel >= l).length + (premium ? rs.convoys.premiumExtraSlots.value : 0);
}

export type PriceUnit = 'unit' | 'hundred';

export function pricePerUnit(price: number | null, unit: PriceUnit): number | null {
  if (price === null) return null;
  return unit === 'hundred' ? price / 100 : price;
}

export type ConvoyInput = {
  items: { type: ConvoyStructureId; level: number }[];
  playerLevel: number;
  premium: boolean;
  occupied: number;
  stock: Partial<Record<MaterialId, number | null>>;
  prices: Partial<Record<MaterialId, number | null>>;
  priceUnit: PriceUnit;
  priceKind: string;
  extraFees: number | null;
  /** Dates ISO (AAAA-MM-JJ) facultatives. */
  openDate: string | null;
  completionDate: string | null;
};

export type ConvoyMaterialRow = {
  material: MaterialId;
  required: number;
  stock: number;
  missing: number;
  unitPrice: number | null;
  value: number | null;
  missingCost: number | null;
};

export type ConvoyResult = {
  items: { type: ConvoyStructureId; level: number; fee: number; bonus: number; materials: Record<MaterialId, number> }[];
  materials: ConvoyMaterialRow[];
  fees: number;
  extraFees: number;
  materialsValue: number | null;
  missingCost: number | null;
  fullCost: number | null;
  cashCost: number | null;
  slots: { total: number; occupied: number; needed: number; free: number; feasible: boolean };
  dates: { buildDeadline: string | null; bonusEnd: string | null };
  costPerBonusPoint: { type: ConvoyStructureId; value: number | null }[];
  missingPrices: MaterialId[];
};

export function addDaysIso(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export function convoy(rs: Ruleset, i: ConvoyInput) {
  const c = new Check();
  if (i.items.length === 0) c.add('Choisis au moins une structure.', 'items');
  const seen = new Set<ConvoyStructureId>();
  for (const it of i.items) {
    if (seen.has(it.type)) c.add(`Une seule structure de chaque type à la fois : ${STRUCTURE_LABELS[it.type].short} en double.`, 'items');
    seen.add(it.type);
    c.int(`level.${it.type}`, `Niveau ${STRUCTURE_LABELS[it.type].short}`, it.level, 1, rs.convoys.maxLevel.value);
  }
  c.int('playerLevel', 'Niveau joueur', i.playerLevel, 1, UI_LIMITS.levelMax);
  c.int('occupied', 'Emplacements déjà occupés', i.occupied, 0, 10);
  c.optNum('extraFees', 'Frais éventuels', i.extraFees, 0);
  for (const m of MATERIAL_ORDER) {
    c.optInt(`stock.${m}`, `Stock ${m}`, i.stock[m], 0);
    c.optNum(`price.${m}`, `Prix ${m}`, i.prices[m], 0);
  }
  if (i.openDate && !ISO.test(i.openDate)) c.add('Date d’ouverture invalide.', 'openDate');
  if (i.completionDate && !ISO.test(i.completionDate)) c.add('Date d’achèvement invalide.', 'completionDate');
  if (c.failed) return fail<ConvoyResult>(c.errors);

  const items = i.items.map((it) => ({
    type: it.type,
    level: it.level,
    fee: convoyFee(rs, it.level),
    bonus: convoyBonus(rs, it.type, it.level),
    materials: convoyMaterials(rs, it.type, it.level),
  }));

  const materials: ConvoyMaterialRow[] = MATERIAL_ORDER.map((m) => {
    const required = items.reduce((a, it) => a + it.materials[m], 0);
    const stock = i.stock[m] ?? 0;
    const missing = Math.max(0, required - stock);
    const unitPrice = pricePerUnit(i.prices[m] ?? null, i.priceUnit);
    return {
      material: m,
      required,
      stock,
      missing,
      unitPrice,
      value: unitPrice === null ? (required === 0 ? 0 : null) : required * unitPrice,
      missingCost: unitPrice === null ? (missing === 0 ? 0 : null) : missing * unitPrice,
    };
  });

  const fees = items.reduce((a, it) => a + it.fee, 0);
  const extra = i.extraFees ?? 0;
  const anyNull = (xs: (number | null)[]) => xs.some((x) => x === null);
  const materialsValue = anyNull(materials.map((r) => r.value)) ? null : materials.reduce((a, r) => a + (r.value ?? 0), 0);
  const missingCost = anyNull(materials.map((r) => r.missingCost)) ? null : materials.reduce((a, r) => a + (r.missingCost ?? 0), 0);

  const total = convoySlots(rs, i.playerLevel, i.premium);
  const needed = items.length;
  const free = total - i.occupied - needed;

  const costPerBonusPoint = items.map((it) => {
    const mv = MATERIAL_ORDER.map((m) => {
      const p = pricePerUnit(i.prices[m] ?? null, i.priceUnit);
      return p === null ? null : it.materials[m] * p;
    });
    const v = anyNull(mv) ? null : (mv as number[]).reduce((a, b) => a + b, 0) + it.fee;
    return { type: it.type, value: v === null ? null : v / (it.bonus * 100) };
  });

  const warnings: string[] = [];
  if (free < 0) warnings.push('Emplacements insuffisants pour ce panier avec le profil indiqué : scénario non réalisable en l’état.');
  if (materialsValue === null) warnings.push('Prix manquants : valeur des matériaux et coût complet inconnus (jamais remplacés par zéro).');

  return ok(
    rs,
    {
      items,
      materials,
      fees,
      extraFees: extra,
      materialsValue,
      missingCost,
      fullCost: materialsValue === null ? null : fees + extra + materialsValue,
      cashCost: missingCost === null ? null : fees + extra + missingCost,
      slots: { total, occupied: i.occupied, needed, free, feasible: free >= 0 },
      dates: {
        buildDeadline: i.openDate ? addDaysIso(i.openDate, rs.convoys.buildDays.value) : null,
        bonusEnd: i.completionDate ? addDaysIso(i.completionDate, rs.convoys.bonusDays.value) : null,
      },
      costPerBonusPoint,
      missingPrices: materials.filter((r) => r.unitPrice === null && r.required > 0).map((r) => r.material),
    },
    {
      sourceIds: ['convoys', 'update-29'],
      assumptions: [
        `Frais : ${rs.convoys.feeCoef.value} × L² gold ; matériaux : base × L².`,
        'Coût complet = frais + valeur de tous les matériaux requis (y compris ceux déjà en stock, valorisés au prix saisi).',
        'Coût de trésorerie = frais + achat des seuls manquants.',
        `Chantier à terminer sous ${rs.convoys.buildDays.value} jours ; bonus actif ${rs.convoys.bonusDays.value} jours après achèvement. Dépenses non remboursées en cas d’abandon.`,
        `Prix saisis : ${i.priceKind}, ${i.priceUnit === 'hundred' ? 'gold par 100 unités' : 'gold par unité'}.`,
      ],
      warnings: [...warnings, rs.convoys.feeCoef.note ?? ''].filter(Boolean),
    },
  );
}

export type LevelRow = { level: number; fee: number; multiplier: number; bonus: number; units: number; value: number | null; perPoint: number | null };

export function convoyLevelTable(
  rs: Ruleset,
  type: ConvoyStructureId,
  prices: Partial<Record<MaterialId, number | null>>,
  unit: PriceUnit,
): LevelRow[] {
  const rows: LevelRow[] = [];
  for (let L = 1; L <= rs.convoys.maxLevel.value; L++) {
    const mats = convoyMaterials(rs, type, L);
    const units = MATERIAL_ORDER.reduce((a, m) => a + mats[m], 0);
    const parts = MATERIAL_ORDER.map((m) => {
      const p = pricePerUnit(prices[m] ?? null, unit);
      return p === null ? null : mats[m] * p;
    });
    const value = parts.some((x) => x === null) ? null : (parts as number[]).reduce((a, b) => a + b, 0) + convoyFee(rs, L);
    const bonus = convoyBonus(rs, type, L);
    rows.push({ level: L, fee: convoyFee(rs, L), multiplier: materialMultiplier(L), bonus, units, value, perPoint: value === null ? null : value / (bonus * 100) });
  }
  return rows;
}

/* ---------- Amortissement (Partie A §8) ---------- */

export type RoiInput = {
  type: ConvoyStructureId;
  level: number;
  /** Valeur des matériaux en gold, facultative (outil Convois). */
  materialsValue: number | null;
  hospital: { capShare: number; energyValue: number | null };
  academy: { skill: SkillId; from: number; to: number; education: number; reductions: Reductions };
  workshop: { units: number | null; industryFactor: number; netPrice: number | null };
  command: { damage: number | null; otherBonus: number };
};

export type RoiResult = {
  type: ConvoyStructureId;
  bonus: number;
  fee: number;
  materialsValue: number | null;
  cost: number | null;
  gain: { label: string; value: number | null; unit: string }[];
  goldGain: number | null;
  net: number | null;
  detail: { label: string; without: number | null; with: number | null; unit: string }[];
};

export function convoyRoi(rs: Ruleset, i: RoiInput) {
  const c = new Check();
  c.int('level', 'Niveau du convoi', i.level, 1, rs.convoys.maxLevel.value);
  c.optNum('materialsValue', 'Valeur des matériaux', i.materialsValue, 0);
  const days = rs.convoys.bonusDays.value;
  if (i.type === 'hospital') {
    c.num('capShare', 'Temps passé au plafond', i.hospital.capShare, 0, 100);
    c.optNum('energyValue', 'Valeur d’une énergie', i.hospital.energyValue, 0);
  } else if (i.type === 'academy') {
    c.int('from', 'Valeur actuelle', i.academy.from, 0, UI_LIMITS.skillMax);
    c.int('to', 'Cible', i.academy.to, 0, UI_LIMITS.skillMax);
    c.int('education', 'Éducation', i.academy.education, 0, UI_LIMITS.skillMax);
    if (!c.failed && i.academy.to < i.academy.from) c.add('La cible est inférieure à la valeur actuelle.', 'to');
  } else if (i.type === 'workshop') {
    c.optNum('units', 'Unités produites sans convoi', i.workshop.units, 0);
    c.num('industryFactor', 'Facteur industriel actuel', i.workshop.industryFactor, 1);
    c.optNum('netPrice', 'Prix net par unité', i.workshop.netPrice, 0);
  } else {
    c.optNum('damage', 'Dégâts sans convoi', i.command.damage, 0);
    c.num('otherBonus', 'Autres bonus de dégâts', i.command.otherBonus, 0, 1000);
  }
  if (c.failed) return fail<RoiResult>(c.errors);

  const bonus = convoyBonus(rs, i.type, i.level);
  const fee = convoyFee(rs, i.level);
  const cost = i.materialsValue === null ? null : fee + i.materialsValue;
  const gain: RoiResult['gain'] = [];
  const detail: RoiResult['detail'] = [];
  let goldGain: number | null = null;
  const assumptions: string[] = [`Bonus actif ${days} jours, sans autre modificateur temporel.`];
  let status: 'exact-model' | 'estimate' = 'estimate';

  if (i.type === 'hospital') {
    const minutes = days * 24 * 60;
    const base = minutes * rs.energy.regenPerMinute.value;
    const extra = base * bonus * (1 - i.hospital.capShare / 100);
    gain.push({ label: 'Énergie additionnelle', value: extra, unit: 'énergie' });
    detail.push({ label: 'Régénération passive sur la période', without: base * (1 - i.hospital.capShare / 100), with: base * (1 + bonus) * (1 - i.hospital.capShare / 100), unit: 'énergie' });
    if (i.hospital.energyValue !== null) goldGain = extra * i.hospital.energyValue;
    gain.push({ label: 'Valeur estimée', value: goldGain, unit: 'gold' });
    assumptions.push(
      `Régénération de base ${rs.energy.regenPerMinute.value} énergie/minute, continue pendant ${days} jours.`,
      `Énergie perdue au plafond : ${i.hospital.capShare} % du temps (barre pleine, aucun gain).`,
      'Valeur d’une énergie : saisie (ex. prix d’une boisson achetée). Valeur d’opportunité, pas une recette.',
    );
  } else if (i.type === 'academy') {
    const a = i.academy;
    const window = days * 86400;
    const red = rs.training.reductions.academyPerLevel.value * i.level;
    const fWithout = reductionFactor(rs, a.reductions);
    const fWith = reductionFactor(rs, { ...a.reductions, academyLevel: a.reductions.academyLevel + i.level });
    const edu = a.skill === 'education' ? a.from : a.education;
    const without = simulateSteps(rs, a.skill, a.from, a.to, edu, () => fWithout);
    const withA = simulateSteps(rs, a.skill, a.from, a.to, edu, (_k, start) => (start < window ? fWith : fWithout));
    const tw = without.at(-1)?.cumSeconds ?? 0;
    const ta = withA.at(-1)?.cumSeconds ?? 0;
    const pointsIn = (st: typeof without) => st.filter((s) => s.cumSeconds <= window).length;
    gain.push({ label: 'Temps gagné sur le plan', value: tw - ta, unit: 's' });
    gain.push({ label: `Points de plus pendant les ${days} jours`, value: pointsIn(withA) - pointsIn(without), unit: 'points' });
    detail.push({ label: 'Durée du plan', without: tw, with: ta, unit: 's' });
    detail.push({ label: `Points terminés en ${days} jours`, without: pointsIn(without), with: pointsIn(withA), unit: 'points' });
    assumptions.push(
      `Réduction de l’académie (${(red * 100).toFixed(0)} %) appliquée aux seules étapes commencées pendant les ${days} jours actifs.`,
      'Même planning, relance immédiate, démarrage au début du bonus. Aucune conversion du temps en gold.',
    );
    status = 'exact-model';
  } else if (i.type === 'workshop') {
    const w = i.workshop;
    const extra = w.units === null ? null : (w.units * bonus) / w.industryFactor;
    gain.push({ label: 'Unités supplémentaires', value: extra, unit: 'unités' });
    goldGain = extra === null || w.netPrice === null ? null : extra * w.netPrice;
    gain.push({ label: 'Valeur au prix net saisi', value: goldGain, unit: 'gold' });
    detail.push({ label: 'Production sur la période', without: w.units, with: w.units === null ? null : w.units * (w.industryFactor + bonus) / w.industryFactor, unit: 'unités' });
    assumptions.push(
      `Le bonus s’ajoute au facteur industriel (${w.industryFactor.toString().replace('.', ',')} saisi) : production × (F + ${bonus.toFixed(2).replace('.', ',')}) / F.`,
      'Arrondis de production, limites d’inputs et de stockage ignorés : estimation.',
    );
  } else {
    const m = i.command;
    const other = m.otherBonus / 100;
    const extra = m.damage === null ? null : (m.damage * bonus) / (1 + other);
    gain.push({ label: 'Dégâts supplémentaires', value: extra, unit: 'dégâts' });
    detail.push({ label: 'Dégâts sur la période', without: m.damage, with: m.damage === null ? null : (m.damage * (1 + other + bonus)) / (1 + other), unit: 'dégâts' });
    assumptions.push(
      'Même niveau, même budget d’énergie et d’armes : seuls les bonus additifs changent.',
      'Les dégâts ne sont pas convertis en gold.',
    );
  }

  return ok(
    rs,
    {
      type: i.type,
      bonus,
      fee,
      materialsValue: i.materialsValue,
      cost,
      gain,
      goldGain,
      net: goldGain === null || cost === null ? null : goldGain - cost,
      detail,
    },
    {
      sourceIds: ['convoys', 'update-29', ...(i.type === 'hospital' ? (['energy'] as const) : []), ...(i.type === 'academy' ? (['leveling', 'formula-reference'] as const) : [])],
      status,
      assumptions,
      warnings: ['Scénario théorique : l’activité réelle, le temps au plafond et les prix changent le résultat. Un niveau inférieur peut être plus adapté.'],
    },
  );
}
