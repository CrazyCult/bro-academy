import type { MetadataRoute } from 'next';
import { PUBLISHED_SHEETS, sheetHref } from '@/lib/catalog';
import { PUBLISHED_TOOLS, toolHref } from '@/lib/tools/registry';

export const dynamic = 'force-static';
const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = ['/fr/', '/fr/fiches/', '/fr/calculateurs/', '/fr/debuter/', '/fr/mises-a-jour/', '/fr/sources/', '/fr/a-propos/',
    ...PUBLISHED_SHEETS.map((s) => sheetHref(s)), ...PUBLISHED_TOOLS.map((t) => toolHref(t.id))];
  return paths.map((p) => ({ url: SITE + p }));
}
