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
content/catalog.json        34 fiches (3 publiées, 31 en feuille de route), validé par Zod au build
content/fr/*.mdx            corps éditoriaux des fiches
lib/rules                   référentiels datés (Rule<T> : valeur, unité, sources, statut, note)
lib/formulas                fonctions pures, testées, sans React ni réseau
lib/tools/registry.ts       registre typé des calculateurs (ToolMeta)
lib/scenario.ts             codec URL versionné des scénarios (?s=…)
tests/unit, tests/e2e
```

Principes tenus :

- **Une seule source de chiffres.** Les fiches (tableaux, repères clés, exemples) et les outils appellent les mêmes fonctions de `lib/formulas` avec le ruleset actif. Aucun chiffre de jeu n’est recopié dans un composant ou un MDX ; les composants MDX autorisés sont listés dans `mdx-components.tsx`.
- **Contrat `CalcResult`** : résultat, hypothèses, avertissements, sources, statut `exact-model | estimate | unavailable`. Les entrées invalides donnent des erreurs lisibles, jamais NaN.
- **Prix manquant = coût inconnu (« — »)**, jamais zéro.
- **Aucun bouton factice** : chaque bouton agit (copier, partager, imprimer, comparer, envoyer un montant vers un autre outil). Les fiches non publiées n’ont ni lien ni entrée de recherche.
- **Rien ne joue à la place du joueur** ; aucun jeton ni identifiant demandé ; seule la préférence de thème est stockée localement.

## Ajouter la fiche suivante (ex. 04 Entreprises)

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
- **Blocs d’énergie de 10** (U29) vs arrondi supérieur (Formula Reference) : blocs entiers retenus ; Gold Rush et armes en dépendent.
- **Parrainage** : conditions contradictoires, aucune éligibilité simulée (saisie manuelle).
- **Bonus Éducation régional** « jusqu’à 25 % hors effet crown » : saisi par l’utilisateur.
- **Régénération 1 énergie/min et énergie de la nourriture** : source Energy & Work « à vérifier en détail » (utilisées par l’amortissement hôpital et Gold Rush nourriture).
- **Amortissement atelier/commandement** : estimations (arrondis de production, limites d’inputs ignorés).
- **Règles P2** (dégâts, production, entreprises, entrepôts, voyages) : implémentées et testées, statut `provisional`, non publiées.
- **Logo BRO** : aucun logo approuvé fourni, le wordmark seul est affiché (Partie B §2.4).
- **Police** : Inter Variable auto-hébergée via `@fontsource-variable/inter` (licence OFL).
- **Export PNG Discord** : P2, non commencé ; le MVP propose « Résumé Discord » (texte) et l’impression.
- **Profil joueur local** : P2, non commencé.

## Choix techniques

Next.js 16 (App Router, export statique) · React 19 · TypeScript strict · Tailwind CSS 4 (tokens sémantiques dans `app/globals.css`) · MDX (`@next/mdx`, `remark-gfm`) · Zod 4 · Vitest · Playwright · lucide-react. Graphiques en HTML/SVG maison (aucune bibliothèque de graphiques).
