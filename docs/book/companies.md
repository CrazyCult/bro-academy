# Notes Book — Companies & Production (màj 2026-12-06), lu le 2026-12-10 via Chrome

## Chaîne
- Resource Plant : 7 matières (céréales, coton, bois, fer, charbon, cuivre, pétrole).
- Factory : une matière → nourriture (céréales), armes (fer), billets (pétrole), T1–T5.
- Light Industry : deux matières → un composant (sans tier).
- Heavy Industry : Shipyard (navires) ou Drone Factory (drones), à partir des trois composants, T1–T5.
- Boissons énergétiques achetées en gold (pas produites).
- Bonus de gisement : seulement Resource Plant extrayant la matière du gisement de la région.

## Classes et fondation (niveau 15, présent dans la région, pas en vol, région ouverte du pays dont on est citoyen)
| Classe | Produit | Fondation | Où |
|---|---|---|---|
| Resource Plant | 7 matières | 100 gold | partout dans son pays |
| Factory | nourriture, armes, billets T1–T5 | 100 | partout |
| Light Industry | matériaux de construction, carburant, électronique | 250 | partout |
| Shipyard | navires T1–T5 | 500 | régions côtières seulement |
| Drone Factory | drones T1–T5 | 500 | partout |
Tier fixé à la fondation (Factory, Heavy). Heavy fondées avant U28 = Shipyards.

## Matière par unité (Factory)
| Tier | Nourriture (céréales) | Armes (fer) | Billets (pétrole) |
| T1 | 10 | 10 | 25 |
| T2 | 20 | 20 | 50 |
| T3 | 35 | 35 | 90 |
| T4 | 60 | 60 | 150 |
| T5 | 100 | 100 | 250 |
Stock vide en cours de poste : le poste s'arrête, l'énergie non dépensée reste au travailleur.

## Composants (Light Industry), stockage de départ 450 chacun
- Matériaux de construction = 5 fer + 5 bois
- Carburant = 5 charbon + 5 pétrole
- Électronique = 5 cuivre + 5 coton

## Navires (Shipyard) — chaque navire vaut 4 armes de son tier (dégâts et matières) ; stockage 90/54/30/18/9 par tier
| Tier | Construction | Carburant | Électronique |
| T1 | 2 | 1 | 1 |
| T2 | 4 | 2 | 2 |
| T3 | 6 | 4 | 4 |
| T4 | 12 | 6 | 6 |
| T5 | 20 | 10 | 10 |

## Drones (Drone Factory) — électronique en double ; stockage 90/54/30/18/9 ; annonce minimale 1
| Tier | Électronique | Construction | Carburant |
| T1 | 2 | 1 | 1 |
| T2 | 4 | 2 | 2 |
| T3 | 6 | 4 | 4 |
| T4 | 12 | 6 | 6 |
| T5 | 20 | 10 | 10 |
Plusieurs inputs : un stock par input ; le poste s'arrête à l'input le plus rare (50 fer + 15 bois → 3 matériaux de construction).

## Niveaux et EXP
- 1 EXP par unité produite (sortie totale avant taxe de production et parts).
- Niveau n : 15n gold + EXP requise ; pas de plafond. +1 %/niveau (Resource Plant), +2 % (autres) ; +1 emplacement de travailleur par niveau, max 50.
- Burn : round(18(n−1)^1,5) (18, 144, 486). Mine de fer et toutes Factory/Light/Heavy brûlent du fer ; autres Resource Plants leur produit. Resource Plant : burn pris d'abord dans le stock de l'entreprise puis l'inventaire du propriétaire ; autres : inventaire du propriétaire (doit tenir sur l'étagère de fer). Burn absent → refus avant tout paiement.
- EXP requise (tableau) :
| Niveau | Resource Plant | T1 Factory ou Light Industry |
| 2 | 200 | 275 |
| 5 | 1 600 | 2 200 |
| 10 | 5 400 | 7 425 |
| 50 | 68 600 | 94 325 |
  Les quatre lignes suivent exactement 200·(n−1)^1,5 et 275·(n−1)^1,5 (déduction, formule non écrite dans le Book).
- Factory ou Heavy de tier supérieur : EXP × rendement du tier (T5 = 40 % du T1).

## Embauche et paie
- Salaire en argent : base par 10 énergie (devise du pays de l'entreprise) + bonus optionnel selon l'Économie du travailleur (multiplicateur choisi 0–50). Payé à l'énergie dépensée. Taxe sur le revenu retenue (taux de la région autonome le cas échéant). Portefeuille insuffisant → le poste ne démarre pas. Région indépendante : devise du continent, sans taxe.
- Part de production : 10 % à 100 % de la sortie en nature, calculée sur la sortie totale, plafonnée à ce qui reste après la taxe de production ; va dans le stockage du travailleur (poste raccourci si plein).
- Conditions figées à l'embauche ; le bonus de compétence utilise l'Économie actuelle.
- Jusqu'à niveau travailleurs, max 50. Le propriétaire peut travailler (sans salaire, prend un emplacement).
- Adresse aux travailleurs : 5–200 car., une fois / 6 h.

## Production d'un poste (calcul exact : Energy & Work)
- Compétence (Économie, Éducation, niveau), classe, rendement du tier, niveau, y_raw 0,9 (Resource Plant), gisement, Industrie × électricité (plus dans le Top 3), Socialisme +15 %, Mobile Workshop ≤ +10 %, affluence (au-delà de la moitié de la capacité utilisée, baisse, jamais sous la moitié), pionnier ≤ +10 %, capitale tombée −10 % 30 jours, fatigue > 10 000 (12 500 Premium).
- Taxe de production (Resource Plant) : part en nature, 10 % par défaut.

## Plafonds de stock
- Produit Resource Plant : niveau × 2 000. Factory, Light, Heavy : niveau × 3 000. Matière d'une Factory : niveau × 18 000/22 500/27 000/31 500/36 000. Chaque ligne d'input Light/Heavy : niveau × 6 000.
- Stock plein : le poste produit ce qui tient et ne facture que cette énergie. Part de production entière : pas limitée.
- Transition : plafonds depuis le 5 décembre 2026 15:00 UTC ; jusqu'au 12 décembre 15:00 UTC, vendre/retirer/entreposer le surplus. Ensuite : vers l'entrepôt si place, sinon rachat par la Banque mondiale à 70 % du prix moyen du marché global du 28 nov. 15:00 au 5 déc. 15:00 UTC (hors prix > 3× ou < 1/3 de la médiane ; sinon 30 jours ; sinon perdu).

## Emplois
- Tableau : pays dont on est citoyen ou avec permis de travail (jusqu'à deux permis). Un emploi à la fois. Être dans la région, pas en vol, emplacement libre.

## Déplacer / fermer
- Déplacer vers sa région de citoyenneté : 100 gold forfaitaires, présent dans la région ; niveau, stock, EXP, travailleurs suivent ; Shipyard côtier seulement.
- Fermer : rembourse la moitié de la fondation + la moitié de chaque amélioration payée ; stocks rendus dans la limite du stockage, le reste perdu.
