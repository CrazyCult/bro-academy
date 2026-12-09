# Notes Book — Government Offices (màj 2026-12-05) et Parliament & Laws (màj 2026-12-05)

Lu le 2026-12-10 via WebFetch. Source : book.parlamentum.org/docs/en/government-offices et /parliament-laws.

## Cabinet
- 4 ministères max : Economy, Foreign, Interior, Defense. Nommés/révoqués par le président (onglet Government ou profil). Citoyen de l'État. Un portefeuille à la fois. Le président ne peut se nommer.
- Ministre qui prend une autre citoyenneté : perd le poste immédiatement. Démission possible ; poste vide jusqu'à nomination.
- Vacance : inactif 15 jours, ban permanent, compte effacé. Un ban temporaire ne coûte pas le poste.

## Président
- Nomme/révoque cabinet et gouverneurs de régions autonomes.
- Adopte directement : taux de taxe, frais de notaire, déplacement de capitale, frontières, politique d'immigration, tous les actes diplomatiques, interdictions d'export, déclarations de guerre.
- Bureaux partagés : intérieur, affaires étrangères, offres diplomatiques.
- Exclusif : soumettre une offre d'achat de région au parlement, retirer une offre de vente.
- Ne peut pas adopter directement : ordres FX du gouvernement, nouveaux bâtiments (ministre de l'Économie ; le président doit passer par un vote).
- Adresse à la nation ; désigne la Gazette officielle (partagé avec l'Intérieur).

## Ministres
- Économie : 4 taux de taxe + frais de notaire ; ordres FX (pose/retire) ; nouveaux bâtiments en direct ; interdictions d'export.
- Affaires étrangères : alliances (propose, accepte, renouvelle, met fin) ; embargos ; accords commerciaux ; répond aux offres ou les envoie au parlement ; ouvre/ferme frontières en direct.
- Intérieur : demandes de citoyenneté et permis de travail ; révoque les permis actifs ; politique d'immigration en direct ; nomme/révoque gouverneurs ; adresse à la nation ; Gazette.
- Défense : guerres actives et déclarations en vote ; déclarations de guerre en direct.
- Le Oui d'un officiel sur une loi de son ressort règle immédiatement le scrutin.

## Adresse à la nation
- Président et ministre de l'Intérieur : 5–200 caractères, notification. Tour partagé : une adresse toutes les 6 h ; cooldown individuel 6 h. Chef de parti : aux membres, 5–200 caractères. Les inactifs ne reçoivent rien.

## Permis de travail
- Président et Intérieur révoquent ; le titulaire garde ses emplois mais ne peut plus travailler. Politique automatique : approbation à l'arrivée. Sans président ni Intérieur : approbation immédiate (pour la citoyenneté : seulement jusqu'au premier président élu).

## Gouverneurs (régions autonomes)
- Décrète taxe sur le revenu et de production de la région, construit, déplace son trésor, s'adresse à la région une fois par jour.
- Nomination : loi « Appoint a governor » (majorité simple) ; ou directement par Intérieur/président (premier ministre en monarchie, chef de parti en parti unique, Leader en dictature). Nouvelle nomination remplace.
- Gouverneur nommé par loi : protégé 7 jours.
- Éligibilité : citoyen, actif, non banni, ni chef d'État, ni ministre, ni général. Une région par gouverneur. Pas de condition de résidence.
- Fin : autre citoyenneté, ban permanent, inactivité/suppression, région quitte l'État ou fin de l'autonomie.
- Sans gouverneur : taux conservés, taxes collectées, aucune dépense.

## Salaires (créés par le jeu, pas pris au trésor)
- Par région possédée : base × (0,5 + City Score / 10) ; City Score figé à 00:00 UTC ; sans score = 5.
- Bases (gold/région/jour) : Monarque 20 ; Leader 15 ; Président / Premier ministre / chef du parti unique 10 ; ministre de la Défense à la tête d'un conseil militaire 10 ; ministre 5 ; général 5. Gouverneur : 5 + City Score de sa région.
- Exemple : président, 3 régions scores 8, 7, 4 → 13 + 12 + 9 = 34 ; ministre 17.
- Rôles multiples : seulement le plus élevé. Payé à la première ouverture de la page du pays chaque jour UTC ; jours manqués perdus.

## Régimes
- Présidentiel (démocratie, défaut).
- Dictature : plus de cabinet (ministres perdent leur poste) ; « Leader's controls » ; chaque loi signée par le Leader est un décret immédiat. Leader 15.
- Monarchie constitutionnelle : cabinet conservé ; le vainqueur de la présidentielle devient Premier ministre (pouvoirs du président). Monarque à vie, sans ministère. Édit royal 1/jour UTC (5–500 car.). Récompense royale 1/semaine UTC (depuis lundi), ≤ 5 % du trésor en or, gold entiers, à un citoyen (soi-même possible). Veto sur toute loi en vote ; loi vetoée bloquée 7 jours. Héritier : niveau 10 et 14 jours de citoyenneté, changeable tous les 7 jours. Abdication immédiate au profit de l'héritier (refusée sans héritier éligible). Toutes les lois durent 24 h complètes ; aucune adoption directe. Le Monarque vote avec PM et élus.
- Parti unique : cabinet conservé ; chef du parti au pouvoir = chef d'État (pouvoirs du président), sans ministère. Pas d'élections ; tous les 14 jours, élection du chef de parti (24 h) par les membres. Seuls les membres du parti au pouvoir votent. Lois 12 h. Les lois à 2/3 passent à la majorité simple des exprimés, sauf lois de régime. Les offices adoptent toujours directement.
- Régime militaire : cabinet conservé ; un conseil militaire gouverne guerre, taxes, budget et ordres FX pendant 14 jours. Le ministre de la Défense le dirige et nomme jusqu'à deux généraux (n'importe quels citoyens). Le président ne peut révoquer le ministre de la Défense pendant ce temps. Décrets du conseil : 2 Oui sur 3. Autres lois : parlement.

## Élections
- Cycle 14 j ; scrutins 24 h. Présidentielle 24 h après la clôture des législatives ; un candidat par parti ayant des sièges (choix du parti, sinon chef) ; liste figée à l'ouverture ; aucun candidat → présidence vacante.
- Vote : 3 jours complets de citoyenneté (+ niveau 5 d'après Parties & Elections).
- Seuls des citoyens siègent.

## Parti
- Fonder : niveau 10, 50 gold. Tag [ABBR] masquable. Salon privé. Chef : candidatures, rangs, candidature présidentielle.

## Lois — règles générales
- Proposent : tout élu ou le président, une loi en vote à la fois chacun. Lois d'acceptation (alliance, accord commercial, achat de région, accueillir un État) ouvertes seulement depuis une offre reçue.
- Durée 24 h (12 h parti unique).
- Simple : Oui > Non, égalité = rejet (défaut). 2/3 exprimés : Oui ≥ 2/3 (Oui+Non). 2/3 éligibles : Oui de 2/3 de tous les éligibles arrondi au supérieur ; abstention = Non.
- Règlement anticipé : lois ordinaires. Lois de délibération (guerre, indépendance, vente/achat de région, autonomie, unions, élections anticipées) : durée complète sauf si tout le monde a voté ou qu'un officiel signe.

### Économie
| Loi | Direct | Majorité | Effet |
|---|---|---|---|
| Nouveau bâtiment | Ministre Économie seul | Simple | 1–25 bâtiments d'un type dans une région ; gold + les 7 matières premières, requis à l'adoption |
| Taux de taxe | Économie ou président | Simple | Revenu, import, production, export, 0–50 % ; revenu et production : régions non autonomes |
| Frais de notaire | Économie ou président | Simple | 5, 10, 15 ou 20 gold (5 pour un nouvel État) |
| Ordre FX du gouvernement | Économie seul | Simple | Un achat et une vente par devise ; remplace l'ordre en place |
| Retirer ordre FX | Économie seul | Simple | |
| Interdire un export | Économie ou président | Simple | Matières, nourriture, armes, billets, composants, navires, drones ; annonces globales retirées |
| Lever l'interdiction | Économie ou président | Simple | |

### Affaires étrangères
| Ouvrir/fermer frontières | Étrangères ou président | Simple | Nouveaux États ouverts. Fermées : brûle 2 céréales + 1 pétrole par région possédée par minute ; réouverture automatique quand le stock est vide |
| Proposer une alliance | Étrangères ou président | Simple | Pacte de non-agression 90 jours ; acceptation sous 3 jours |
| Mettre fin à une alliance | idem | Simple | immédiat |
| Embargo | idem | Simple | Masque les annonces globales et bloque les contrats entre les deux ; met fin à l'accord commercial |
| Lever l'embargo | idem | Simple | seul l'État qui l'a imposé |
| Proposer un accord commercial | idem | Simple | 30 jours sans taxe à l'import dans les deux sens ; bloqué par embargo ou accord/offre en cours ; ne se renouvelle pas |
| Mettre fin à l'accord | idem | Simple | chaque côté |

### Intérieur
| Déplacer la capitale | Président seul | Simple | Dans l'État, jamais en région autonome ; 1 fois / 30 jours ; bloqué si capitale contestée et 30 jours après sa chute |
| Redimensionner le parlement | Chambre seule | Simple | 20/40/60 ; redistribution immédiate sur les votes de la dernière élection |
| Politique d'immigration | Intérieur ou président | Simple | Manuelle (défaut) ou automatique ; passage en auto approuve la file sauf détenteurs de deux permis |
| Adopter une idéologie | Chambre seule | Simple | Nationalisme, Socialisme, Libéralisme, Conservatisme ; bonus dans toutes les régions ; changeable 30 jours après |

### Territoire
| Déclarer une région indépendante | Aucun | 2/3 exprimés | Nouvel État souverain ; 1 / 7 jours ; ni capitale, ni dernière région, ni région contestée, ni pendant la fenêtre de perte de capitale |
| Vendre / céder une région | Aucun | 2/3 exprimés | Contre gold ou rien ; l'acheteur vote « Accept a region purchase » à 2/3 exprimés ; offre expire en 7 jours ; une offre par région |
| Accorder l'autonomie | Aucun | 2/3 exprimés | Trésor + gouverneur ; jamais la capitale ; nombre illimité ; trésor vide, taux de l'État |
| Révoquer l'autonomie | Aucun | 2/3 exprimés | Trésor rendu, gouverneur part ; refusé si une guerre vise la région |
| Nommer un gouverneur | Chambre (ou président/Intérieur depuis la page pays) | Simple | protégé 7 jours |
| Part de la région autonome | Chambre | Simple | 0–50 % des taxes vers l'État ; démarre à 0 % |
| Rejoindre un autre État | Aucun | 2/3 exprimés | Offre d'union 7 jours ; l'autre vote « Take in a state » à 2/3 exprimés. Refusé : en guerre, dans les 30 jours après perte de capitale en guerre, sous embargo, autre offre d'union en cours, 14 jours après que l'autre État en a accueilli un |
| Accueillir un État | Président receveur depuis l'offre | 2/3 exprimés | Régions, citoyens, trésor, partis transférés ; l'État qui rejoint disparaît ; ses citoyens attendent 3 jours pour voter |

### Défense
| Déclarer la guerre | Défense ou président | Délibération (durée complète), majorité simple | Région d'appui + cible ; raison ≤ 280 car. ; cible ni alliée active ni région protégée ; une guerre par région ; met fin à l'accord commercial |
| Guerre d'organisation | Défense ou président | non précisé | Seulement si l'organisation de sécurité a mis un voisin sur liste rouge ; depuis la capitale, guerre terrestre de 24 h ; échec = capitale rasée ; une à la fois |

### Général
- Renommer l'État (2–40 car.), couleur, drapeau : chambre, simple.

### Autres
| Transférer un budget | Économie (vers ses régions autonomes seulement) | Simple ; vers un autre État toujours la chambre | gold, devise, matières, nourriture, armes, billets |
| Élection législative anticipée | Non direct | Délibération, simple | Scrutin immédiat ; refusée si un scrutin est ouvert et 7 jours après le dernier ; le cycle de 14 jours repart de là |
| Présidentielle anticipée | Non direct | non précisé | Parlement en place requis ; refusée si présidentielle programmée ou ouverte |
| Seuil électoral | Non direct | 2/3 exprimés, 24 h complètes | 0/3/5 % ; à partir du prochain scrutin ; démocratie et monarchie ; démarre à 0 % |
| Motion de défiance | Non direct | 2/3 exprimés, 24 h complètes | Révoque président (ou PM en monarchie) et ouvre une présidentielle anticipée ; refusée sans président, avec présidentielle ouverte, ou autre motion en vote ; démocratie et monarchie |

### Lois de régime
| Devenir une dictature | Le président a gagné 3 présidentielles d'affilée, chacune ≥ 7 jours après la précédente | 2/3 éligibles | Président → Leader ; fin du parlement, des ministères et des élections |
| Proclamer la monarchie | 5 présidentielles gagnées d'affilée | 2/3 éligibles | Suivie d'un scrutin de couronnement de 24 h |
| Proclamer la République | Sous monarchie | 2/3 éligibles (Monarque inclus) | Fin de la monarchie ; pas de veto possible |
| Parti unique | Démocratie, au moins un parti avec un siège | 2/3 éligibles | Tous les sièges au plus grand parti ; son chef devient chef d'État ; fin des élections |
| Fin du parti unique | Sous parti unique | Oui de 2/3 des élus | Retour à la démocratie ; élection au premier minuit UTC ≥ 72 h après |
| Régime militaire | Démocratie en guerre, avec un ministre de la Défense | 2/3 éligibles | Conseil (Défense + 2 généraux) exactement 14 jours, puis démocratie |
| Restaurer la démocratie | Dictature | Décret du Leader | Élection législative ensuite |

## Lacunes déclarées par le Book
- Rébellions, soulèvements, coups d'État, destitution autre que la défiance : non couverts par Government Offices. Déclencheurs de transition non couverts (sauf ci-dessus). Pas de loi de paix distincte.
