# Notes Book — Infrastructure & Region Capacity (màj 2026-12-05), lu le 2026-12-10

## Bâtiments (trésor + stock de matières de l'État ; loi échoue si l'un manque ; 1–25 d'un type par loi ; ministre de l'Économie en direct)
| Bâtiment | Gold | Matière signature | Électricité | Indice |
|---|---|---|---|---|
| Hospital | 15 | Coton | consomme 3 | Santé |
| School | 15 | Bois | consomme 2 | Éducation |
| Military Base | 18 | Fer | consomme 4 | Militaire |
| Missile System | 30 | Cuivre | consomme 6 | Militaire |
| Industrial Zone (OSB) | 22 | Charbon | consomme 5 | Industrie |
| Power Plant | 22 | Charbon | produit 10 | Électricité |

Facture complète par bâtiment (Céréales / Coton / Bois / Fer / Charbon / Cuivre / Pétrole ; total) :
- Hospital 24/90/30/9/9/18/12 = 192
- School 24/36/90/9/9/12/12 = 192
- Military Base 30/24/24/78/18/24/24 = 222
- Missile System 12/6/12/36/24/84/54 = 228
- OSB 18/18/30/36/42/30/36 = 210
- Power Plant 12/6/18/30/90/36/30 = 222
Base militaire et système de missiles comptent chacun pour un bâtiment de l'indice militaire.

## Indices 0–10
- Santé, Éducation, Industrie, Militaire : rangs compétitifs. Régions triées par nombre de bâtiments, 10 tranches égales (taille = 1/10 des régions jouables, arrondi sup.). Top 10 % = 10, etc. Aucun bâtiment = 0.
- À l'indice 10, électricité pleine : Santé +50 % régénération ; Éducation −25 % temps d'entraînement ; Industrie +25 % production ; Militaire +20 % dégâts. Linéaire avec l'indice, puis avec l'électricité.
- Idéologie (toutes les régions de l'État, à plat) : Conservatisme +25 % régénération ; Libéralisme −15 % temps d'entraînement ; Socialisme +15 % production ; Nationalisme +10 % dégâts.

## Électricité
- Offre ÷ demande, plafonnée à 100 %, stockée en indice 0–10 ; multiplie linéairement les autres bonus. Centrale = 10. Sans centrale = 0. Centrales sans consommateurs = 100 %. Une centrale ≈ 2–3 bâtiments développés.

## City Score et couronnes
- City Score (0–10) = moyenne des cinq indices, arrondie inf. Sans bâtiment = 0.
- Classement quotidien 00:00 UTC ; égalités : somme des indices non arrondie, total de bâtiments, résidents actifs. Figé jusqu'au minuit suivant.
- Couronnes : #1 ×1,30 ; #2 ×1,20 ; #3 ×1,10, sur les bonus d'indice seulement. Tableau (indices et électricité pleins) : régénération +65/+60/+55 % ; entraînement −32,5/−30/−27,5 % ; production +32,5/+30/+27,5 % ; dégâts +26/+24/+22 %.
- Idéologie, convoi et Premium s'ajoutent, non multipliés.

## Capacité régionale
- Réserve d'énergie de la région, vidée par le travail, rechargée linéairement sur 24 h.
- Base : 40 travailleurs × 1 500 énergie. Chaque point d'Industrie ajoute 10 travailleurs × électricité/10 : capacité = 40 + industrie × électricité ÷ 10 (140 à 10/10).
- À ≥ 50 % de réserve : aucune pénalité. En dessous : production en baisse linéaire jusqu'à un plancher de −50 %. (Interprétation : facteur = 0,5 + remplissage, entre 0 et 50 % — forme linéaire indiquée, bornes 50 % → 1 et 0 % → 0,5 ; à confirmer.)
- Hausse de capacité : la réserve garde son ratio.

## Pionnier
- ≤ 10 joueurs actifs (action dans les 24 h) : +10 % ; décroît linéairement jusqu'à 0 à 20 actifs.

## Régions autonomes
- Autonomie : 2/3 des exprimés ; jamais la capitale. Gouverneur : taxe sur le revenu et de production 0–50 % (départ = taux de l'État). Part du centre 0–50 % (départ 0 %). Taxes de vente, import/export et notaire restent à l'État. Construit les six types (1–25) depuis le trésor régional aux mêmes prix. Transferts ; une annonce par jour UTC (5–500 car.). Pendant une guerre : pas de sortie de fonds, autonomie non révocable.

## Lacunes
- Entretien non couvert. Destruction : voir War (dévastation).
