/**
 * Audit de traduction : visite chaque page /en/ du site exporté, relève les textes et attributs
 * visibles qui ressemblent à du français, les normalise (nombres → {0}…) et écrit
 * .tmp/i18n-missing.json (clé → nombre d'occurrences, pages). Usage : node scripts/i18n-audit.mjs [port]
 */
import { chromium } from '@playwright/test';
import { mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const PORT = process.argv[2] ?? '4173';
const BASE = `http://localhost:${PORT}`;
const pages = [];
const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (f === 'index.html') pages.push('/' + p.replace(/^out\//, '').replace(/index\.html$/, '')); } };
walk('out/en');

const FR = /[éèêàçùœâîôûëïÉÈÀÇ]|(?:^|[\s(])(?:[ldnsjc]|qu)’|\b(le|la|les|des|du|une|et|pour|avec|sans|dans|sur|par|est|sont|jours?|niveau|énergie|sièges?|armes?|coût|prix|selon|entre|ou|aux?|fiches?|simuler|outils?|calculateurs?|scénarios?|joueurs?|matières?|parti|partis|voix|oui|tous|toutes|moins|mon|ma|mes|ton|ta|tes|cette|ces|qui|quand|pas|au|en|ne|un|il|elle|si|depuis|avant|après|jusqu|chaque|aucun|aucune|de|que|voir|tout|loi|lois|votants|seuil|favori|calculer|victoires?|ordinaire|fictifs?|hypothèse|décompte|j|h|min|sem|mois|ans?|cible|actuel|actuelle|prochain|prochaine|gagner|dépenser|joueur|région|régions|pays|ville|nombre|valeur|valeurs|taux|taxe|taxes|vente|achat|marché|ligne|lignes|ajouter|retirer|copier|imprimer|partager|enregistrer|charger|réinitialiser|exemple|résultat|résultats|entrée|entrées|sortie)\b/i;
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const found = new Map();
for (const p of pages) {
  await page.goto(BASE + p);
  await page.waitForTimeout(700);
  // États interactifs : comparaison A/B, détails dépliés.
  const cmp = page.getByRole('button', { name: /^(Compare|Comparer)$/ }).first();
  if (await cmp.count()) await cmp.click().catch(() => {});
  await page.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)));
  await page.evaluate(() => document.querySelectorAll('button[aria-expanded="false"]').forEach((b) => { if (!b.closest('header')) b.click(); }));
  await page.waitForTimeout(300);
  const texts = await page.evaluate(() => {
    const out = [];
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) {
      const el = n.parentElement;
      if (!el || el.closest('script,style,[data-no-i18n],textarea,pre.formula-src')) continue;
      const parts = el.closest('pre') ? n.textContent.split('\n') : [n.textContent];
      for (const part of parts) { const t = part.replace(/\s+/g, ' ').trim(); if (t) out.push(t); }
    }
    for (const el of document.querySelectorAll('[aria-label],[title],[placeholder]')) for (const a of ['aria-label', 'title', 'placeholder']) { const v = el.getAttribute(a); if (v) out.push(v.trim()); }
    return out;
  });
  for (const t of texts) {
    if (!FR.test(t)) continue;
    const nums = [];
    const key = t.replace(/[-−+]?\d(?:[\d  ]*\d)?(?:,\d+)?/g, (m) => { nums.push(m); return `{${nums.length - 1}}`; });
    const e = found.get(key) ?? { n: 0, pages: new Set() };
    e.n++; e.pages.add(p); found.set(key, e);
  }
}
await browser.close();
mkdirSync('.tmp', { recursive: true });
const out = Object.fromEntries([...found.entries()].sort((a, b) => b[1].n - a[1].n).map(([k, v]) => [k, { n: v.n, pages: [...v.pages].slice(0, 3) }]));
writeFileSync('.tmp/i18n-missing.json', JSON.stringify(out, null, 1));
console.log(`${pages.length} pages, ${found.size} chaînes à traduire`);
