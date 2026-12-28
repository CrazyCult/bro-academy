# BRO Academy — Game Laboratory

> **Le savoir fait notre force.** Guide communautaire non officiel et laboratoire de calculateurs pour Parlamentum.

Collection complète : **34 fiches** et **30 calculateurs**, en **français et en anglais** (`/fr/…`, `/en/…`). Chaque calculateur offre comparaison A/B, profil local, favoris, scénarios enregistrés, lien partagé, transferts vers d’autres outils et export PNG. Référentiel actif : **`u29-2026-12-28`** (U29 + correctifs jusqu’au 28 décembre 2026).

## Démarrer

```bash
npm install
npm run dev            # http://localhost:3000/fr/
```

Contrôles avant déploiement :

```bash
npm run lint
npm run typecheck
npm test               # tests unitaires (formules, référentiel, recherche FR/EN, i18n)
npm run build          # export statique dans out/
npm run test:e2e       # 18 scénarios Playwright × 2 (desktop + mobile) sur out/, dont la version anglaise
```

Pour les E2E : `npx playwright install chromium`, ou `CHROME_PATH=/chemin/vers/chrome npm run test:e2e`.

## Déployer sur Vercel

1. Pousser le dépôt sur GitHub, l’importer dans Vercel (preset Next.js détecté).
2. Variables facultatives (voir `.env.example`) :
   - `NEXT_PUBLIC_SITE_URL` : URL publique (sitemap, liens copiés).
   - `NEXT_PUBLIC_REPORT_URL` : lien « Signaler une erreur » (canal Discord ou issues GitHub). Sans elle, aucun bouton n’est affiché.
3. Aucune base de données, aucune API, aucun secret. `vercel.json` redirige `/` vers `/fr/`.

Le site est un export statique (`output: 'export'`) : il peut aussi être servi par n’importe quel hébergeur de fichiers.

## Architecture

```
app/[locale]/…              routes /fr et /en (mêmes slugs, hreflang, sitemap des deux langues)
components/layout           AppShell, TopBar, NavContent, SearchDialog, thème
components/calculators      CalculatorShell + shared/ (champs, résultats, graphiques) + 1 dossier par outil
components/content          gabarit de fiche, shortcodes MDX alimentés par le référentiel
content/catalog.json        34 fiches publiées, validé par Zod au build
content/fr/*.mdx            corps éditoriaux des fiches (français)
content/en/*.mdx            corps éditoriaux des fiches (anglais), mêmes shortcodes
lib/rules                   référentiels datés (Rule<T> : valeur, unité, sources, statut, note)
lib/formulas                fonctions pures, testées, sans React ni réseau
lib/tools/registry.ts       registre typé des calculateurs (ToolMeta)
lib/scenario.ts             codec URL versionné des scénarios (?s=…, &de=<outil> pour un transfert)
lib/local                   profil, favoris et scénarios en localStorage (préfixe bro-academy:, validés par Zod)
lib/export/card.ts          rendu canvas des cartes PNG 1200 × 1600 (fiches et résultats)
messages/ui-en.ts           dictionnaire d’interface (clé = texte français) utilisé par tr()
messages/fr.ts, en.ts       messages du shell de calculateur, t()
lib/i18n.ts, lib/tr.ts      langues, langue de rendu, tr() / pick()
scripts/i18n-audit.mjs      audit : relève tout texte d’allure française sur les pages /en/ exportées
tests/unit, tests/e2e
```

Principes tenus :

- **Une seule source de chiffres.** Les fiches (tableaux, repères clés, exemples) et les outils appellent les mêmes fonctions de `lib/formulas` avec le ruleset actif. Aucun chiffre de jeu n’est recopié dans un composant ou un MDX ; les composants MDX autorisés sont listés dans `mdx-components.tsx`.
- **Contrat `CalcResult`** : résultat, hypothèses, avertissements, sources, statut `exact-model | estimate | unavailable`. Les entrées invalides donnent des erreurs lisibles, jamais NaN.
- **Prix manquant = coût inconnu (« — »)**, jamais zéro.
- **Aucun bouton factice** : chaque bouton agit (copier, partager, imprimer, comparer, envoyer un montant vers un autre outil). Les fiches non publiées n’ont ni lien ni entrée de recherche.
- **Rien ne joue à la place du joueur** ; aucun jeton ni identifiant demandé. Le stockage local (thème, profil, favoris, scénarios) n’est écrit que sur clic explicite et s’efface depuis `/fr/profil/`.

## Phase 2 (9 décembre 2026)

- **Profil joueur local** (`/fr/profil/`) : niveau, compétences, Premium, réserve d’or ; bouton « Utiliser mon profil » dans chaque calculateur concerné.
- **Transferts entre calculateurs** : panneau « Utiliser ce résultat dans un autre outil » (lien `?s=…&de=…`, origine affichée).
- **Favoris et scénarios enregistrés** (30 par outil), rechargés en un clic.
- **Export PNG** des fiches et des résultats (aperçu, téléchargement, copie dans le presse-papiers).
- **Fiches 04, 05, 07, 08, 09, 10, 16, 18** et neuf calculateurs : amélioration d’entreprise, production, marge commerciale, énergie, dégâts, armes, sièges, calendrier électoral, majorités.
- Référentiel `u29-2026-12-09` (Formula Reference, Parties & Elections, Parliament & Laws, Minor updates relus le 9 décembre) ; l’ancien identifiant est déclaré remplacé, les liens partagés restent valides.
- Préparation de l’anglais : `messages/fr.ts` / `messages/en.ts`, `t()` utilisé par le shell de calculateur. Reste : contenus `content/en/*.mdx`, titres du catalogue, activation de `en` dans `lib/i18n.ts`.

## Phase 3 (10 décembre 2026)

- **23 nouvelles fiches** : politique (13, 17, 19–22, 31), économie (06, 23, 26, 30, 32), militaire (11, 12, 14, 15, 25, 33), guides (24, 27–29, 34). Les pouvoirs, lois, majorités, délais et interactions entre régimes viennent d’un registre bilingue unique (`lib/politics/laws.ts`), affiché par les fiches 11, 17, 18, 19 et 21.
- **9 nouveaux calculateurs** : chaîne de fabrication, rentabilité industrielle, guerre collective (et rébellion), guerre navale, budget militaire, idéologies, infrastructures, entrepôt, voyages. 28 au total.
- **Écosystème de transferts** : recette → rentabilité / financement / armes ; production → rentabilité ; énergie → production ; rentabilité → budget or / financement ; dégâts et armes → budget militaire ; sièges → majorités ; infrastructures, entrepôt et budget militaire → financement ; entraînement → financement.
- **Version anglaise** activée : interface, calculateurs, résultats, avertissements, sources, métadonnées SEO, recherche et 34 fiches. Ajouter une langue : l’ajouter à `LOCALES` / `LOCALE_META` (`lib/i18n.ts`), fournir un dictionnaire `messages/ui-<lang>.ts` branché dans `lib/tr.ts`, des messages `messages/<lang>.ts` et des corps `content/<lang>/*.mdx` enregistrés dans `content/index.ts`. Les moteurs et les référentiels sont communs.
- Référentiel `u29-2026-12-10` : toutes les pages du Book relues ; notes de lecture datées dans `docs/book/`.

## Ajouter une fiche

1. Vérifier les règles dans le Book ; les ajouter au ruleset (`lib/rules/…`) avec leur statut et leurs sources.
2. Écrire les fonctions pures dans `lib/formulas`, puis leurs tests dans `tests/unit` (cas limites compris).
3. Créer l’outil : `components/calculators/<outil>/<Outil>Tool.tsx` qui exporte un `ToolDef` (schéma Zod, valeurs d’exemple, `compute`, `Inputs`, `Results`, `compare`, `copy`, `summary`, `labels`) et rend `<CalculatorShell>` ; l’enregistrer dans `ToolRenderer.tsx` et dans `lib/tools/registry.ts`.
4. Écrire `content/fr/NN-slug.mdx` et `content/en/NN-slug.mdx` avec les shortcodes, les enregistrer dans `content/index.ts` ; ajouter au dictionnaire anglais les titres et repères nouveaux (vérifier avec `node scripts/i18n-audit.mjs` sur l’export servi par `node scripts/serve.mjs`).
5. Dans `content/catalog.json`, compléter l’entrée 04 (slug, sous-titre, outils, sources…) et passer `status` à `published`. Ajouter ses repères clés dans `lib/sheets/facts.ts`.
6. Ajouter une entrée au journal (`content/changelog.ts`), puis `lint`, `typecheck`, `test`, `build`, `test:e2e`.

## Nouveau patch du jeu

Créer `lib/rules/u30-AAAA-MM-JJ.ts` (copie du précédent), l’enregistrer dans `lib/rules/registry.ts`, basculer `ACTIVE_RULESET_ID`, mettre à jour les tests puis les fiches (`ruleset` dans `catalog.json`). Une fiche dont le ruleset diffère de l’actif affiche automatiquement un avertissement de version.

## Points non vérifiés (décisions ouvertes)

Visibles aussi sur la page `/fr/sources/` (générée depuis les statuts du référentiel) :

- **Affluence sous la moitié de la réserve** : le Book dit « baisse linéaire jusqu’à −50 % » ; lecture retenue facteur = 0,5 + remplissage, statut `provisional`. La valeur affichée en jeu reste saisissable.
- **EXP d’entreprise** : formule 200 / 275 × (n − 1)^1,5 (× rendement du tier pour Factory et Heavy Industry) déduite du tableau du Book, qu’elle reproduit exactement ; statut `provisional`.
- **Arrondi des durées d’entraînement après réductions** : `round` retenu, à confronter à un affichage en jeu.
- **Capacité régionale** : la formule retenue (40 + 10 × industrie × électricité/10) suit l’exemple chiffré du Book (140) ; son raccourci « ÷ 10 » le contredit, la note le signale.
- **Non documentés, donc non simulés** : effet d’une victoire lors d’un soulèvement de capitale ; bâtiments rasés après une attaque terrestre ratée ; élections pendant les 14 jours de régime militaire ; entretien des bâtiments ; ravitaillement, camps et médailles de guerre ; coup d’État.
- **Levés en phase 3** : blocs d’énergie (un bloc partiel compte entier, War & the Front), fatigue (courbe confirmée par Energy & Work), pionnier linéaire, parrainage (Acte I du tutoriel), recettes de la Light Industry.
- **Logo BRO** : aucun logo approuvé fourni, le wordmark seul est affiché.
- **Police** : Inter Variable auto-hébergée via `@fontsource-variable/inter` (licence OFL).
- **Document de design** `BRO_Academy_Game_Laboratory_Design.md` : toujours non fourni ; la partie B du document complet sert de référence.

## Choix techniques

Next.js 16 (App Router, export statique) · React 19 · TypeScript strict · Tailwind CSS 4 (tokens sémantiques dans `app/globals.css`) · MDX (`@next/mdx`, `remark-gfm`) · Zod 4 · Vitest · Playwright · lucide-react. Graphiques en HTML/SVG maison (aucune bibliothèque de graphiques).

## Simulateur de contrats mercenaires (17 décembre 2026)

Outil `mercenaire` (fiche 15) : capacité de frappe sur une durée, devis pour un objectif de dégâts, analyse d’une offre, optimisation. Moteur pur dans `lib/formulas/mercenary.ts` : frappes via `strike()` (combat-u29), régénération via `regenPerMinute()` / `regenRateAt()` (extraites du planificateur d’énergie), énergie maximale via `energyMax()` ; aucune formule recopiée. Tests : `tests/unit/mercenary.test.ts` (cas économiques de référence, contraintes de simulation, optimisation) et E2E 21–22.

Hypothèses affichées dans l’outil : connexion à intervalle fixe (la régénération au-delà du maximum entre deux connexions est perdue), aucun délai entre deux repas (non mentionné par le Book), compteur de nourriture remis à zéro toutes les 24 h sans heure de départ, frais proportionnels de paiement saisis manuellement (un contrat n’a aucune taxe). L’optimisation compare des stratégies (équipement principal × consommables) : pas d’optimum global garanti.

**Mode groupe (phase 2, non livré).** Le moteur expose `simulate()` pour un combattant ; un groupe se construira en appelant `simulate()` par joueur (profil, bonus, énergie, stocks, disponibilité propres), en additionnant les dégâts sur une fenêtre commune, puis en répartissant le paiement net (prorata dégâts, coûts ou montants manuels, somme = paiement net). Reste à faire : un éditeur de lignes de joueurs (sur le modèle de `SideEditor` du combat collectif), la fenêtre commune et la répartition.

## Correctifs du jeu des 19 au 28 décembre 2026

Référentiel `u29-2026-12-28`, qui étend `u29-2026-12-10` ; notes de lecture dans `docs/book/minor-updates-2026-12.md`. Les liens partagés avec un ancien référentiel restent valides.

- `combat.heavyWeaponEquivalent` (4,4, dégâts) est distinct de `combat.heavyRawEquivalent` (4, matière contenue).
- L’XP de frappe dépend de l’unité et du tier (`strikeXpPer10`), l’XP de travail du niveau (`workXpPer10`).
- Missions hebdomadaires : `weeklyMissionsGold`. Le Book écrit « +150 » pour les trois missions ; il est lu comme un bonus ajouté à leurs récompenses, à confronter au jeu.
