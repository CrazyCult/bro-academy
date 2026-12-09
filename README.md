# BRO Academy — Game Laboratory

> **Le savoir fait notre force.** Guide communautaire non officiel et laboratoire de calculateurs pour Parlamentum.

Première version fonctionnelle : accueil, bibliothèque, catalogue des calculateurs, recherche locale, fiches **01 Progression**, **02 Convois**, **03 Or** et leurs **10 calculateurs** (comparaison A/B, copie, lien partagé, impression). Référentiel : **U29 + correctifs du 6 décembre 2026**.

## Démarrer

```bash
npm install
npm run dev            # http://localhost:3000/fr/
```

Contrôles avant déploiement :

```bash
npm run lint
npm run typecheck
npm test               # 61 tests unitaires (dont tous les cas de référence du §15)
npm run build          # export statique dans out/
npm run test:e2e       # 22 tests Playwright (desktop + mobile) sur out/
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
app/[locale]/…              routes /fr (EN prévu, non activé)
components/layout           AppShell, TopBar, NavContent, SearchDialog, thème
components/calculators      CalculatorShell + shared/ (champs, résultats, graphiques) + 1 dossier par outil
components/content          gabarit de fiche, shortcodes MDX alimentés par le référentiel
content/catalog.json        34 fiches (11 publiées, 23 en feuille de route), validé par Zod au build
content/fr/*.mdx            corps éditoriaux des fiches
lib/rules                   référentiels datés (Rule<T> : valeur, unité, sources, statut, note)
lib/formulas                fonctions pures, testées, sans React ni réseau
lib/tools/registry.ts       registre typé des calculateurs (ToolMeta)
lib/scenario.ts             codec URL versionné des scénarios (?s=…, &de=<outil> pour un transfert)
lib/local                   profil, favoris et scénarios en localStorage (préfixe bro-academy:, validés par Zod)
lib/export/card.ts          rendu canvas des cartes PNG 1200 × 1600 (fiches et résultats)
messages/                   chaînes d'interface fr/en + t() ; l'anglais n'est pas publié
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

## Ajouter une fiche (ex. 06 Chaînes de production)

1. Vérifier les règles dans le Book ; les ajouter au ruleset (`lib/rules/…`) avec leur statut. Les règles P2 déjà saisies sont dans `p2` (statut `provisional`).
2. Écrire les fonctions pures dans `lib/formulas`, puis leurs tests dans `tests/unit` (cas limites compris).
3. Créer l’outil : `components/calculators/<outil>/<Outil>Tool.tsx` qui exporte un `ToolDef` (schéma Zod, valeurs d’exemple, `compute`, `Inputs`, `Results`, `compare`, `copy`, `summary`, `labels`) et rend `<CalculatorShell>` ; l’enregistrer dans `ToolRenderer.tsx` et dans `lib/tools/registry.ts`.
4. Écrire `content/fr/04-entreprises.mdx` avec les shortcodes, l’enregistrer dans `content/index.ts`.
5. Dans `content/catalog.json`, compléter l’entrée 04 (slug, sous-titre, outils, sources…) et passer `status` à `published`. Ajouter ses repères clés dans `lib/sheets/facts.ts`.
6. Ajouter une entrée au journal (`content/changelog.ts`), puis `lint`, `typecheck`, `test`, `build`, `test:e2e`.

## Nouveau patch du jeu

Créer `lib/rules/u30-AAAA-MM-JJ.ts` (copie du précédent), l’enregistrer dans `lib/rules/registry.ts`, basculer `ACTIVE_RULESET_ID`, mettre à jour les tests puis les fiches (`ruleset` dans `catalog.json`). Une fiche dont le ruleset diffère de l’actif affiche automatiquement un avertissement de version.

## Points non vérifiés (décisions ouvertes)

Visibles aussi sur la page `/fr/sources/` (générée depuis les statuts du référentiel) :

- **Arrondi des durées d’entraînement après réductions** : `round` retenu, à confronter à un affichage en jeu.
- **Blocs d’énergie de 10** : arrondi supérieur (Formula Reference du 6 décembre) retenu depuis le 9 décembre, statut `provisional` ; l’annonce U29 parlait de blocs entiers. À confirmer sur une frappe non multiple de 10.
- **Fatigue** : courbe logarithmique (Formula Reference) contre paliers (correctif du 9 novembre), statut `conflict`.
- **Pionnier entre 10 et 20 actifs, affluence sous la moitié de la réserve** : forme non documentée, valeurs saisies par l’utilisateur.
- **EXP d’entreprise** requise par niveau : non chiffrée, non calculée.
- **Industrie légère** : matières exactes de chaque composant non listées ; fiche 06 maintenue en feuille de route.
- **Indice de santé** : formule de la page Theory non reprise ; part régionale saisie.
- **Parrainage** : conditions contradictoires, aucune éligibilité simulée (saisie manuelle).
- **Bonus Éducation régional** « jusqu’à 25 % hors effet crown » : saisi par l’utilisateur.
- **Régénération et nourriture** : confirmées par Formula Reference le 9 décembre.
- **Amortissement atelier/commandement** : estimations (arrondis de production, limites d’inputs ignorés).
- **Entrepôts et voyages** : implémentés et testés, non publiés (fiches 30 et suivantes).
- **Logo BRO** : aucun logo approuvé fourni, le wordmark seul est affiché (Partie B §2.4).
- **Police** : Inter Variable auto-hébergée via `@fontsource-variable/inter` (licence OFL).
- **Document de design** `BRO_Academy_Game_Laboratory_Design.md` : non fourni pour la phase 2 ; la partie B du document complet sert de référence.

## Choix techniques

Next.js 16 (App Router, export statique) · React 19 · TypeScript strict · Tailwind CSS 4 (tokens sémantiques dans `app/globals.css`) · MDX (`@next/mdx`, `remark-gfm`) · Zod 4 · Vitest · Playwright · lucide-react. Graphiques en HTML/SVG maison (aucune bibliothèque de graphiques).
