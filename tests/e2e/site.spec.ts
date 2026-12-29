import { expect, test, type Page } from '@playwright/test';

import catalog from '../../content/catalog.json' with { type: 'json' };

/** Toutes les fiches publiées et les 29 outils. */
const SHEETS = catalog.sheets.filter((x) => x.status === 'published').map((x) => x.slug);
const TOOLS = [
  'entrainement', 'plan-competences', 'xp-niveau', 'stockage', 'convoi', 'amortissement-convoi', 'budget-or', 'financer-objectif', 'gold-rush', 'banque-mondiale',
  'entreprise', 'production', 'commerce', 'energie', 'degats', 'armes', 'sieges', 'calendrier-electoral', 'majorite',
  'recette', 'rentabilite', 'combat-collectif', 'naval', 'budget-militaire', 'mercenaire', 'salaire', 'ideologies', 'infrastructures', 'entrepot', 'voyage',
];

/** Attendre l'hydratation : l'outil actif écrit son scénario dans l'URL une fois monté. */
async function hydrated(page: Page) {
  await page.waitForFunction(() => location.search.includes('s='));
}

async function noGlobalOverflow(page: Page) {
  const [sw, cw] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  expect(sw).toBeLessThanOrEqual(cw);
}

test('1. Accueil, fiches publiées et outils accessibles sans erreur', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/fr/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Comprends les mécaniques');
  await noGlobalOverflow(page);
  expect(SHEETS).toHaveLength(34);
  for (const s of SHEETS) {
    await page.goto(`/fr/fiches/${s}/`);
    await expect(page.locator('article[data-sheet] h1')).toBeVisible();
    if (await page.locator('[data-tool]').count()) await expect(page.locator('[data-tool]').first()).toBeVisible();
    await noGlobalOverflow(page);
  }
  for (const t of TOOLS) {
    await page.goto(`/fr/calculateurs/${t}/`);
    await expect(page.locator(`[data-tool="${t}"]`)).toBeVisible();
    await expect(page.getByText('Calcul impossible')).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});

test('2. Recherche « 03 », « or », « gold »', async ({ page, isMobile }) => {
  await page.goto('/fr/');
  for (const q of ['03', 'or', 'gold']) {
    if (isMobile) await page.getByRole('button', { name: /Rechercher \(Ctrl K\)/ }).click();
    else await page.keyboard.press('Control+k');
    const box = page.getByRole('combobox', { name: 'Rechercher' });
    await box.fill(q);
    await expect(page.getByRole('option').first()).toContainText('Comment gagner de l’or');
    await page.keyboard.press('Escape');
    await expect(box).toHaveCount(0);
  }
});

test('3. Force 58 → 100 puis lien partagé rechargé', async ({ page }) => {
  await page.goto('/fr/calculateurs/entrainement/');
  await hydrated(page);
  const tool = page.locator('[data-tool="entrainement"]');
  await tool.getByLabel('Valeur actuelle').fill('58');
  await tool.getByLabel('Cible', { exact: true }).fill('100');
  await expect(tool.getByTestId('training-cost')).toContainText('3 339');
  await expect(tool.getByTestId('training-steps')).toContainText('42');
  const before = page.url();
  await tool.getByLabel('Cible', { exact: true }).fill('120');
  await expect(tool.getByTestId('training-cost')).not.toContainText('3 339');
  await page.waitForFunction((u) => location.href !== u, before);
  const url = page.url();
  await page.goto(url);
  await expect(page.locator('[data-tool="entrainement"]').getByLabel('Cible', { exact: true })).toHaveValue('120');
});

test('4. Fiche → page dédiée sans perte des paramètres', async ({ page }) => {
  await page.goto('/fr/fiches/progression/');
  await hydrated(page);
  const tool = page.locator('[data-tool="entrainement"]');
  const before = page.url();
  await tool.getByLabel('Éducation actuelle').fill('75');
  await page.waitForFunction((u) => location.href !== u, before);
  await tool.getByRole('link', { name: 'Page dédiée' }).click();
  await expect(page).toHaveURL(/calculateurs\/entrainement/);
  await expect(page.locator('[data-tool="entrainement"]').getByLabel('Éducation actuelle')).toHaveValue('75');
});

test('5. Champs étiquetés, focus clavier visible, saisie invalide signalée', async ({ page }) => {
  await page.goto('/fr/calculateurs/entrainement/');
  await hydrated(page);
  const unlabeled = await page.evaluate(() =>
    [...document.querySelectorAll('input, select, textarea')].filter((el) => {
      const e = el as HTMLInputElement;
      return !(e.labels?.length || e.getAttribute('aria-label') || e.getAttribute('aria-labelledby'));
    }).length,
  );
  expect(unlabeled).toBe(0);
  await page.keyboard.press('Tab');
  const outline = await page.evaluate(() => getComputedStyle(document.activeElement as Element).outlineStyle);
  expect(outline).not.toBe('none');
  const tool = page.locator('[data-tool="entrainement"]');
  await tool.getByLabel('Cible', { exact: true }).fill('10,5');
  await expect(tool.getByText('Nombre entier attendu.')).toBeVisible();
  await expect(tool.getByText('Résultat non actualisé')).toBeVisible();
});

test('6. Impression : navigation masquée, contenu conservé', async ({ page }) => {
  await page.goto('/fr/fiches/or/');
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('header[data-app-header]')).toBeHidden();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.locator('#sources')).toBeVisible();
});

test('6b. « Comment ça fonctionne » est un menu déroulant fermé par défaut', async ({ page }) => {
  await page.goto('/fr/fiches/or/');
  const fold = page.locator('#comprendre details.fold');
  await expect(fold).not.toHaveAttribute('open', '');
  await expect(page.locator('#comprendre .prose-lab')).toBeHidden();
  await page.locator('#comprendre summary').click();
  await expect(page.locator('#comprendre .prose-lab')).toBeVisible();
  await page.locator('#comprendre summary').click();
  await expect(page.locator('#comprendre .prose-lab')).toBeHidden();
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('#comprendre .prose-lab')).toBeVisible();
  await page.emulateMedia({ media: 'screen' });
  await page.goto('/fr/fiches/or/#comprendre');
  await expect(page.locator('#comprendre .prose-lab')).toBeVisible();
});

test('7. Une adresse de fiche inconnue répond 404 ; la collection est complète', async ({ page }) => {
  const res = await page.goto('/fr/fiches/fiche-inexistante/');
  expect(res?.status()).toBe(404);
  await page.goto('/fr/fiches/');
  await expect(page.locator('#feuille-de-route')).toContainText('collection est complète');
});

test('8. Comparaison A/B : écart calculé par le moteur', async ({ page }) => {
  await page.goto('/fr/calculateurs/entrainement/');
  await hydrated(page);
  const tool = page.locator('[data-tool="entrainement"]');
  await tool.getByRole('button', { name: 'Comparer' }).click();
  await tool.getByLabel('Éducation actuelle').fill('25');
  const cmp = tool.getByTestId('comparison');
  await expect(cmp).toContainText('Identiques hors : Éducation');
  await expect(cmp.getByRole('row', { name: /Durée théorique/ })).toContainText('plus long');
  await expect(cmp.getByRole('row', { name: /Coût d’entraînement/ })).toContainText('identique');
});

test('9. Convoi niveau 5 = 75 gold ; semaine complète = 500 gold', async ({ page }) => {
  await page.goto('/fr/calculateurs/convoi/');
  await expect(page.getByTestId('convoy-fees')).toContainText('75');
  await page.goto('/fr/calculateurs/budget-or/');
  await expect(page.getByTestId('budget-recurring')).toContainText('500');
});

test('10. Envoi explicite Entraînement → Financer un objectif', async ({ page }) => {
  await page.goto('/fr/calculateurs/entrainement/');
  await hydrated(page);
  await page.getByRole('link', { name: 'Financer cet entraînement' }).click();
  await expect(page).toHaveURL(/financer-objectif/);
  await expect(page.locator('[data-tool="financer-objectif"]').getByLabel('Montant visé')).toHaveValue('3339');
});

test('11. 320 px et thème clair sans débordement', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.addInitScript(() => localStorage.setItem('bro-academy:theme', 'light'));
  for (const p of ['/fr/', '/fr/fiches/convois/', '/fr/calculateurs/convoi/', '/fr/fiches/']) {
    await page.goto(p);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await noGlobalOverflow(page);
  }
});

test('12. Profil local chargé à l’ouverture et appliqué à un calculateur', async ({ page }) => {
  await page.goto('/fr/profil/');
  const form = page.locator('form').first();
  await form.getByLabel('Niveau').fill('41');
  await form.getByLabel('Force', { exact: true }).fill('150');
  await form.getByLabel('Éducation (facultatif)').fill('80');
  await form.getByLabel('Économie (facultatif)').fill('90');
  await page.getByRole('button', { name: 'Enregistrer mon profil' }).click();
  await expect(page.getByText(/Enregistré le/)).toBeVisible();
  await page.goto('/fr/calculateurs/degats/');
  await hydrated(page);
  const tool = page.locator('[data-tool="degats"]');
  // Chargé automatiquement à l'ouverture, sans clic
  await expect(tool.getByLabel('Niveau')).toHaveValue('41');
  await expect(tool.getByLabel('Force')).toHaveValue('150');
  await page.goto('/fr/calculateurs/mercenaire/');
  await hydrated(page);
  await expect(page.locator('[data-tool="mercenaire"]').getByLabel('Niveau', { exact: true })).toHaveValue('41');
  await page.goto('/fr/calculateurs/degats/');
  await hydrated(page);
  await tool.getByRole('button', { name: 'Utiliser mon profil' }).click();
  await expect(tool.getByLabel('Niveau')).toHaveValue('41');
  await expect(tool.getByLabel('Force')).toHaveValue('150');
});

test('12b. Profil : niveau seul suffit ; mémorisation depuis un calculateur', async ({ page }) => {
  await page.goto('/fr/profil/');
  const form = page.locator('form').first();
  const save = page.getByRole('button', { name: 'Enregistrer mon profil' });
  await expect(save).toBeDisabled();
  await expect(page.getByText('Saisis au moins ton niveau pour enregistrer.')).toBeVisible();
  await form.getByLabel('Niveau').fill('42');
  await form.getByLabel('Force', { exact: true }).fill('111');
  await expect(save).toBeEnabled();
  await save.click();
  await page.reload();
  await expect(form.getByLabel('Niveau')).toHaveValue('42');
  await expect(form.getByLabel('Éducation (facultatif)')).toHaveValue('');
  // Calculateur sans profil : bouton pour mémoriser niveau et Force saisis
  await page.evaluate(() => localStorage.removeItem('bro-academy:profile.v1'));
  await page.goto('/fr/calculateurs/mercenaire/');
  await hydrated(page);
  const tool = page.locator('[data-tool="mercenaire"]');
  const lvl = tool.getByLabel('Niveau', { exact: true });
  await lvl.fill('44');
  await lvl.blur();
  await tool.getByTestId('remember-profile').click();
  await expect(tool.getByRole('button', { name: 'Utiliser mon profil' })).toBeVisible();
  await page.goto('/fr/calculateurs/degats/');
  await hydrated(page);
  await expect(page.locator('[data-tool="degats"]').getByLabel('Niveau')).toHaveValue('44');
});

test('13. Scénario enregistré puis rechargé, favori ajouté', async ({ page }) => {
  await page.goto('/fr/calculateurs/sieges/');
  await hydrated(page);
  const tool = page.locator('[data-tool="sieges"]');
  await expect(tool.getByTestId('seats-lead')).toContainText('12 / 20');
  await tool.getByRole('button', { name: '40 sièges' }).click();
  await expect(tool.getByTestId('seats-lead')).toContainText('/ 40');
  await tool.getByRole('button', { name: 'Enregistrer', exact: true }).click();
  await tool.getByLabel('Nom du scénario').fill('Parlement à 40');
  await tool.locator('form').getByRole('button', { name: 'Enregistrer' }).click();
  await tool.getByRole('button', { name: /Réinitialiser/ }).click();
  await expect(tool.getByTestId('seats-lead')).toContainText('/ 20');
  await tool.getByRole('button', { name: /Mes scénarios/ }).click();
  await tool.getByText('Parlement à 40').click();
  await expect(tool.getByTestId('seats-lead')).toContainText('/ 40');
  await tool.getByRole('button', { name: /aux favoris/ }).click();
  await page.goto('/fr/profil/');
  await expect(page.getByText('Parlement à 40')).toBeVisible();
  await expect(page.getByRole('button', { name: /des favoris/ }).first()).toBeVisible();
});

test('14. Transfert Dégâts → Rentabilité des armes et drones (ancien format d’entrée complété)', async ({ page }) => {
  await page.goto('/fr/calculateurs/degats/');
  await hydrated(page);
  const tool = page.locator('[data-tool="degats"]');
  await expect(tool.getByTestId('damage-total')).not.toContainText('—');
  await tool.getByRole('link', { name: /Comparer le coût par dégât/ }).click();
  await page.waitForURL(/\/calculateurs\/armes\/.*de=degats/);
  await expect(page.locator('[data-tool="armes"]')).toBeVisible();
  await expect(page.getByText(/Reçu de/)).toBeVisible();
});

test('15. Majorités et calendrier électoral', async ({ page }) => {
  await page.goto('/fr/calculateurs/majorite/');
  await hydrated(page);
  await expect(page.getByTestId('majority-outcome')).toBeVisible();
  await page.goto('/fr/calculateurs/calendrier-electoral/');
  await hydrated(page);
  await expect(page.getByTestId('calendar-next')).toBeVisible();
});

test('16. Export PNG d’une fiche et d’un résultat', async ({ page }) => {
  await page.goto('/fr/fiches/elections/');
  await page.getByRole('button', { name: 'Image PNG' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Export PNG pour Discord' });
  await expect(dialog.locator('img').first()).toBeVisible({ timeout: 15000 });
  const src = await dialog.locator('img').first().getAttribute('src');
  expect(src).toMatch(/^(blob:|data:image\/png)/);
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  await expect(dialog).toHaveCount(0);
});

test('17. Version anglaise : pages, fiches, calculateurs, langue et recherche', async ({ page, isMobile }) => {
  test.setTimeout(60_000); // 29 outils + 34 fiches en anglais
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/en/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Understand the mechanics');
  await expect(page.locator('link[rel="alternate"][hreflang="fr"]')).toHaveCount(1);
  for (const s of SHEETS) {
    await page.goto(`/en/fiches/${s}/`);
    await expect(page.locator('#comprendre')).toBeVisible();
    await expect(page.locator('#comprendre')).not.toContainText('Comment ça fonctionne');
  }
  for (const t of TOOLS) {
    await page.goto(`/en/calculateurs/${t}/`);
    await expect(page.locator(`[data-tool="${t}"]`)).toBeVisible();
    await expect(page.getByText('Cannot calculate with these inputs')).toHaveCount(0);
  }
  // Changement de langue : même page dans l'autre langue.
  await page.goto('/en/calculateurs/degats/');
  await hydrated(page);
  await page.locator('a[hreflang="fr"][lang="fr"]').first().click();
  await expect(page).toHaveURL(/\/fr\/calculateurs\/degats\//);
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  // Recherche en anglais.
  await page.goto('/en/');
  if (isMobile) await page.getByRole('button', { name: /Search/ }).first().click();
  else await page.keyboard.press('Control+k');
  const box = page.getByRole('combobox');
  await box.fill('warehouse');
  await expect(page.getByRole('option').first()).toContainText('Storage and warehouses');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/en\/fiches\/entrepots\//);
  expect(errors).toEqual([]);
});

test('18. Chaînes de transfert : recette → rentabilité, sièges → majorité', async ({ page }) => {
  await page.goto('/fr/calculateurs/recette/');
  await hydrated(page);
  await page.getByRole('link', { name: /rentabilité de ce produit/ }).first().click();
  await expect(page).toHaveURL(/\/fr\/calculateurs\/rentabilite\/.*de=recette/);
  await expect(page.locator('[data-tool="rentabilite"]')).toBeVisible();
  await expect(page.getByText(/Valeurs transmises/)).toBeVisible();
  await page.goto('/fr/calculateurs/sieges/');
  await hydrated(page);
  await page.getByRole('link', { name: /Tester une loi avec ce parlement/ }).first().click();
  await expect(page).toHaveURL(/\/fr\/calculateurs\/majorite\/.*de=sieges/);
  await expect(page.getByTestId('majority-outcome')).toBeVisible();
});

test('19. Armes et drones : niveau 41, 300 énergie, arme T1 0,72, drone T1 2,40', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/fr/calculateurs/armes/');
  await hydrated(page);
  const tool = page.locator('[data-tool="armes"]');
  const set = async (label: string, value: string) => {
    const f = label.startsWith('Prix') ? tool.getByLabel(label) : tool.getByLabel(label, { exact: true });
    await f.fill(value);
    await f.blur();
  };
  await set('Niveau', '41');
  await set('Force', '100');
  await set('Énergie', '300');
  await set('Prix arme T1', '0,72');
  await set('Prix drone T1', '2,40');
  await expect(tool.getByTestId('arms-best')).toContainText('Drone T1');
  const plan = tool.getByTestId('arms-plan');
  await expect(plan).toContainText('42 drones T1');
  await expect(plan).toContainText('12 armes T1');
  await expect(tool.locator('[data-scenario="optimized"]')).toContainText('109,44');
  await expect(tool.locator('[data-scenario="weapons"]')).toContainText('129,6');
  await expect(tool.getByTestId('arms-breakeven')).toContainText('3,17');
  // Tri : coût pour 1 000 dégâts croissant → le drone T1 en tête
  await tool.getByTestId('arms-table').getByRole('button', { name: /Gold \/ 1 000 dégâts/ }).click();
  await expect(tool.locator('[data-testid="arms-table"] tbody tr').first()).toHaveAttribute('data-key', 'd1');
  // Objectif rapide : 1 M de dégâts
  await tool.getByRole('button', { name: 'Objectif de dégâts' }).click();
  await tool.getByRole('button', { name: '1 M', exact: true }).click();
  await expect(tool.getByTestId('arms-headline')).toContainText('Coût minimal');
  await expect(tool.getByText('Calcul impossible')).toHaveCount(0);
  await noGlobalOverflow(page);
  expect(errors).toEqual([]);
});

test('20. Armes et drones en anglais', async ({ page }) => {
  await page.goto('/en/calculateurs/armes/');
  await hydrated(page);
  await expect(page.locator('[data-tool="armes"]')).toBeVisible();
  await expect(page.getByText('Weapon and drone value').first()).toBeVisible();
  await expect(page.getByText('Market prices (gold per unit) and owned stock')).toBeVisible();
});

test('21. Mercenaire (mode avancé) : devis 1 M de dégâts, devis client sans données internes, analyse d’une offre', async ({ page, context }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await context.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
  await page.goto('/fr/calculateurs/mercenaire/');
  await hydrated(page);
  const tool = page.locator('[data-tool="mercenaire"]');
  const set = async (label: string, value: string, exact = true) => {
    const f = exact ? tool.getByLabel(label, { exact: true }) : tool.getByLabel(label);
    await f.fill(value);
    await f.blur();
  };
  await set('Niveau', '41');
  await tool.getByLabel('Mode avancé').check();
  await set('Prix arme T1', '0,72', false);
  await set('Prix drone T1', '2,40', false);
  // Capacité : 1 h, barre pleine, armes T1
  await expect(tool.getByTestId('merc-headline')).toContainText('Dégâts sur');
  await expect(tool.getByTestId('merc-key')).toContainText('Seuil de rentabilité complet');
  // Devis : 1 M de dégâts, achats de boissons autorisés
  await tool.getByRole('button', { name: 'Devis pour un objectif' }).click();
  await tool.getByRole('button', { name: '1 M', exact: true }).click();
  await tool.getByRole('button', { name: 'Achats autorisés' }).click();
  await expect(tool.getByTestId('merc-headline')).toContainText('Prix conseillé');
  const quote = tool.getByTestId('merc-quote');
  await expect(quote).toContainText('CONTRAT MERCENAIRE / MERCENARY CONTRACT');
  await expect(quote).toContainText('Prix demandé');
  const text = quote.locator('pre');
  await expect(text).not.toContainText('Seuil');
  await expect(text).not.toContainText('marge');
  await expect(text).not.toContainText('Coût');
  await expect(tool.getByTestId('merc-internal')).toContainText('Seuil de rentabilité complet');
  // Analyse d'une offre : 50 gold pour 1 M → déficitaire
  await tool.getByRole('button', { name: 'Analyser une offre' }).click();
  await set('Montant proposé par le client', '50');
  await expect(tool.getByTestId('merc-status')).toContainText('Déficitaire');
  await expect(tool.getByText('Calcul impossible')).toHaveCount(0);
  await noGlobalOverflow(page);
  expect(errors).toEqual([]);
});

test('22. Mercenaire en anglais', async ({ page }) => {
  await page.goto('/en/calculateurs/mercenaire/');
  await hydrated(page);
  await expect(page.getByText('Mercenary contract value').first()).toBeVisible();
  await expect(page.locator('[data-tool="mercenaire"]').getByText('Damage capacity')).toBeVisible();
});

test('23. Mercenaire, version simple : prix d’un équipement, boissons, devis et offre', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/fr/calculateurs/mercenaire/');
  await hydrated(page);
  const tool = page.locator('[data-tool="mercenaire"]');
  await expect(tool.getByLabel('Mode avancé')).not.toBeChecked();
  await expect(tool.getByTestId('merc-grid-w')).toHaveCount(0);
  const price = tool.getByLabel('Prix unitaire au marché');
  await price.fill('0,72');
  await price.blur();
  await expect(tool.getByTestId('merc-headline')).toContainText('Prix à demander');
  await expect(tool.getByTestId('merc-simple-used')).toContainText('Arme T1');
  await tool.getByRole('button', { name: 'Devis pour un objectif' }).click();
  await tool.getByRole('button', { name: '500 k', exact: true }).click();
  const dur = tool.getByTestId('merc-duration');
  await expect(dur).toContainText('temps minimum');
  await expect(dur.locator('li', { hasText: 'Sans boissons' })).toContainText('impossible en 24');
  await expect(dur.locator('li', { hasText: 'juste assez' })).toContainText('retenu');
  await expect(tool.getByLabel(/Acheter des boissons/)).toHaveCount(0);
  await expect(tool.getByTestId('merc-quote').locator('pre')).toContainText('Durée : 24 h');
  await tool.getByLabel('Délai le plus rapide').check();
  await expect(tool.getByTestId('merc-quote').locator('pre')).not.toContainText('Durée : 24 h');
  await expect(dur.locator('li', { hasText: 'Délai le plus rapide' })).toContainText('retenu');
  await expect(tool.getByTestId('merc-simple-used')).toContainText('boissons');
  await tool.getByRole('button', { name: '1 M', exact: true }).click();
  await expect(tool.getByTestId('merc-quote').locator('pre')).toContainText('Prix demandé');
  // Armes fabriquées : 10 fer à 0,05 = 0,50 gold l'arme T1
  await tool.getByLabel('Je fabrique mes armes dans mon usine').check();
  const iron = tool.getByLabel('Prix d’achat du fer brut');
  await iron.fill('0,05');
  await iron.blur();
  await expect(tool.getByTestId('merc-craft-cost')).toContainText('0,5 gold');
  await expect(tool.getByTestId('merc-craft')).toContainText('Tu économises');
  await expect(tool.getByTestId('merc-quote').locator('pre')).not.toContainText('fer');
  await tool.getByRole('button', { name: 'Analyser une offre' }).click();
  const offer = tool.getByLabel('Montant proposé par le client', { exact: true });
  await offer.fill('50');
  await offer.blur();
  await expect(tool.getByTestId('merc-status')).toContainText('Déficitaire');
  await noGlobalOverflow(page);
  expect(errors).toEqual([]);
});

test('24. Salaire rentable : usine T1 du cahier, salaire et part, transfert', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/fr/calculateurs/salaire/');
  await hydrated(page);
  const tool = page.locator('[data-tool="salaire"]');
  const set = async (name: string, v: string) => { const x = tool.locator(`input[name="${name}"]`).first(); await x.fill(v); await x.blur(); };
  await tool.getByLabel('Produit', { exact: true }).selectOption('weapon');
  await tool.getByRole('button', { name: 'Relevée en jeu' }).click();
  await set('observedUnits', '100');
  await set('energy', '100');
  await set('sellPrice', '0,7');
  await set('inputPrices.iron', '0,05');
  await tool.getByRole('button', { name: 'Contrat direct' }).click();
  await set('fx', '100');
  await set('incomeTax', '0');
  await expect(tool.getByTestId('wage-target')).toContainText('60 monnaie');
  await expect(tool.getByTestId('wage-max')).toContainText('200 monnaie');
  await set('sellPrice', '0,6');
  await expect(tool.getByTestId('wage-target')).toContainText('impossible');
  await tool.getByRole('button', { name: 'Part de production' }).click();
  await expect(tool.getByTestId('share-target')).toBeVisible();
  await tool.getByRole('button', { name: 'Comparer les deux' }).click();
  await expect(tool.getByTestId('wage-compare')).toBeVisible();
  await expect(tool.getByTestId('wage-discord').locator('pre')).toContainText('Salaire rentable');
  await noGlobalOverflow(page);
  expect(errors).toEqual([]);
});

test('25. Salaire rentable en anglais, lien depuis la fiche production', async ({ page }) => {
  await page.goto('/en/calculateurs/salaire/');
  await hydrated(page);
  await expect(page.getByText('Profitable wage').first()).toBeVisible();
  const tool = page.locator('[data-tool="salaire"]');
  await expect(tool.getByText('Advised wage / 10 energy')).toBeVisible();
  await expect(tool.getByText('Salaire conseillé')).toHaveCount(0);
  await page.goto('/fr/fiches/production/');
  await expect(page.locator('a[href*="/calculateurs/salaire/"]').first()).toBeVisible();
});
