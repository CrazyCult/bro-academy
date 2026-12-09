import type { MetadataRoute } from 'next';
import { PUBLISHED_SHEETS, sheetHref } from '@/lib/catalog';
import { LOCALES } from '@/lib/i18n';
import { PUBLISHED_TOOLS, toolHref } from '@/lib/tools/registry';

export const dynamic = 'force-static';
const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

/** Chaque page existe dans chaque langue ; les alternates hreflang relient les versions. */
export default function sitemap(): MetadataRoute.Sitemap {
  const rests = ['', 'fiches/', 'calculateurs/', 'debuter/', 'mises-a-jour/', 'sources/', 'a-propos/',
    ...PUBLISHED_SHEETS.map((s) => sheetHref(s, 'x').slice(3)), ...PUBLISHED_TOOLS.map((t) => toolHref(t.id, 'x').slice(3))];
  return rests.flatMap((r) =>
    LOCALES.map((l) => ({ url: `${SITE}/${l}/${r}`, alternates: { languages: Object.fromEntries(LOCALES.map((x) => [x, `${SITE}/${x}/${r}`])) } })),
  );
}
