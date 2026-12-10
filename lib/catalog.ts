import { z } from 'zod';
import raw from '@/content/catalog.json';
import { getRenderLocale } from '@/lib/i18n';
import { tr } from '@/lib/tr';

/**
 * Catalogue éditorial (Partie A §4). Validé au chargement : une erreur
 * de saisie dans catalog.json casse le build plutôt que de publier une fiche fausse.
 */
const SourceIdSchema = z.enum([
  'update-29', 'minor-updates', 'formula-reference', 'leveling', 'stats', 'daily', 'convoys',
  'companies', 'theory', 'energy', 'politics', 'offices', 'parliament', 'war', 'organizations', 'citizenship', 'infrastructure', 'travel', 'warehouse', 'contracts', 'press', 'live-events', 'getting-started']);

export const CategoryIdSchema = z.enum(['progression', 'economie', 'militaire', 'politique', 'diplomatie', 'guides']);
export type CategoryId = z.infer<typeof CategoryIdSchema>;

const PublishedSheet = z.object({
  id: z.string().regex(/^\d{2}$/),
  slug: z.string().regex(/^[a-z0-9-]+$/),
  title: z.string(),
  shortTitle: z.string(),
  category: CategoryIdSchema,
  summary: z.string(),
  subtitle: z.string(),
  status: z.enum(['published', 'outdated']),
  phase: z.string(),
  ruleset: z.string(),
  reviewedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  calculators: z.array(z.string()),
  related: z.array(z.string()),
  keywords: z.array(z.string()),
  sourceIds: z.array(SourceIdSchema),
});

const PlannedSheet = z.object({
  id: z.string().regex(/^\d{2}$/),
  title: z.string(),
  category: CategoryIdSchema,
  summary: z.string(),
  status: z.enum(['draft', 'review', 'archived']),
  phase: z.string(),
});

const Catalog = z.object({
  categories: z.array(z.object({ id: CategoryIdSchema, label: z.string() })),
  sheets: z.array(z.union([PublishedSheet, PlannedSheet])),
});

export type PublishedSheet = z.infer<typeof PublishedSheet>;
export type PlannedSheet = z.infer<typeof PlannedSheet>;

const catalog = Catalog.parse(raw);

export const CATEGORIES = catalog.categories;

export function categoryLabel(id: CategoryId): string {
  return tr(CATEGORIES.find((c) => c.id === id)?.label ?? id);
}

export function isPublished(s: PublishedSheet | PlannedSheet): s is PublishedSheet {
  return s.status === 'published' || s.status === 'outdated';
}

export const ALL_SHEETS = catalog.sheets;
export const PUBLISHED_SHEETS: PublishedSheet[] = catalog.sheets.filter(isPublished);
export const PLANNED_SHEETS: PlannedSheet[] = catalog.sheets.filter((s): s is PlannedSheet => !isPublished(s));

export function getSheetBySlug(slug: string): PublishedSheet | undefined {
  return PUBLISHED_SHEETS.find((s) => s.slug === slug);
}

export function getSheetById(id: string): PublishedSheet | undefined {
  return PUBLISHED_SHEETS.find((s) => s.id === id);
}

export function sheetHref(s: Pick<PublishedSheet, 'slug'>, locale: string = getRenderLocale()): string {
  return `/${locale}/fiches/${s.slug}/`;
}

/** Contrôles d'intégrité : identifiants uniques, liens connexes vers des fiches publiées. */
export function catalogIssues(): string[] {
  const issues: string[] = [];
  const ids = new Set<string>();
  for (const s of catalog.sheets) {
    if (ids.has(s.id)) issues.push(`Identifiant en double : ${s.id}`);
    ids.add(s.id);
  }
  for (const s of PUBLISHED_SHEETS) {
    for (const r of s.related) if (!getSheetById(r)) issues.push(`Fiche ${s.id} : fiche liée ${r} non publiée`);
  }
  return issues;
}
