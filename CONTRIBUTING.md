# Contribuer à BRO Academy

- Branches courtes, une pull request par fiche ou par correction de règle.
- Toute valeur de jeu passe par le référentiel (`lib/rules`) avec sources, date de contrôle et statut. Jamais de chiffre recopié dans un composant ou un MDX.
- Toute formule est une fonction pure de `lib/formulas`, testée (cas de référence + cas limites) avant d’être branchée à l’interface.
- Signaler une divergence entre sources plutôt que corriger un chiffre en silence ; mettre la règle en `provisional` ou `conflict`.
- Un conseil communautaire s’écrit dans `<Advice>` : il n’est pas une règle du jeu.
- Pas de données personnelles, de jetons ou d’identifiants Parlamentum, ni dans le code, ni dans les URLs.
- Avant de proposer : `npm run lint && npm run typecheck && npm test && npm run build && npm run test:e2e`.
