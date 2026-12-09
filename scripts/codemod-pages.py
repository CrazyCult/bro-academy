import re, sys, json
for f in sys.argv[1:]:
    s = open(f).read()
    m = re.search(r"export const metadata: Metadata = \{ title: '([^']*)'(?:, description: '([^']*)')?(, robots: \{ index: false \})?, alternates: \{ canonical: '/fr/([^']*)' \} \};", s)
    assert m, f
    title, desc, robots, rest = m.group(1), m.group(2), m.group(3), m.group(4)
    args = f"locale, {json.dumps(rest)}, {json.dumps(title, ensure_ascii=False)}" + (f", {json.dumps(desc, ensure_ascii=False)}" if desc else (", undefined" if robots else "")) + (", { robots: { index: false } }" if robots else "")
    gen = ("export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {\n"
           "  const locale = (await params).locale as Locale;\n"
           f"  return pageMeta({args});\n}}")
    s = s.replace(m.group(0), gen)
    s = re.sub(r"export default function (\w+)\(\) \{",
               r"export default async function \1({ params }: { params: Promise<{ locale: string }> }) {\n  const locale = (await params).locale as Locale;\n  setRenderLocale(locale);", s)
    # liens
    s = re.sub(r'href="/fr/([^"]*)"', r'href={`/${getRenderLocale()}/\1`}', s)
    s = re.sub(r"'/fr/([^']*)'", r"`/${getRenderLocale()}/\1`", s)
    s = s.replace("`/fr/", "`/${getRenderLocale()}/")
    s = re.sub(r"\bsheetHref\(([^(),]+)\)", r"sheetHref(\1, getRenderLocale())", s)
    s = re.sub(r"\btoolHref\(('[^']+'|[\w.]+)\)", r"toolHref(\1, getRenderLocale())", s)
    imp = "import { getRenderLocale, setRenderLocale, type Locale } from '@/lib/i18n';\nimport { pageMeta } from '@/lib/seo';\n"
    k = s.index('import ')
    s = s[:k] + imp + s[k:]
    open(f, 'w').write(s)
    print('ok', f)
