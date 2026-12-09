import { chromium } from '@playwright/test';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const errors = [];
for (const [w, h, tag] of [[1280, 2200, 'd'], [390, 2600, 'm']]) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  p.on('pageerror', (e) => errors.push(`${tag} ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(`${tag} ${m.text()}`); });
  for (const [u, f] of [['/fr/calculateurs/combat-collectif/', 'team'], ['/fr/calculateurs/recette/', 'recipe'], ['/fr/fiches/regimes/', 'regimes'], ['/fr/calculateurs/infrastructures/', 'infra']]) {
    await p.goto('http://localhost:4173' + u); await p.waitForTimeout(1500);
    await p.screenshot({ path: `/tmp/p3-${f}-${tag}.png` });
  }
}
console.log(errors.join('\n') || 'no errors');
await b.close();
