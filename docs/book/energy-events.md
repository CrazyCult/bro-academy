# Notes Book — Energy & Work (màj 2026-12-05) et Live Events (màj 2026-12-05), lus le 2026-12-10 via Chrome

## Énergie
- +1/min ; Emax = min(300, 100 + 5(niveau − 1)) ; plafond au niveau 41. L'entraînement ne consomme pas d'énergie.
- Régénération (bonus additifs) : indice Santé jusqu'à +50 % (plus dans une ville du Top 3) ; Conservatisme +25 % ; Field Hospital du convoi jusqu'à +20 %. Heure dorée 17:00–18:00 UTC : ×2 sur le tout.
- Nourriture : T1–T5 = 10/20/30/40/50 ; 10 unités / jour UTC (tous tiers ; 20 Premium) ; jamais au-delà du maximum (le surplus est perdu) ; impossible de manger à plein.
- Boissons : 0,10 gold (10 / gold), achetées à la Banque mondiale, sans stockage ; une utilisation dépense exactement le déficit (ou tout le stock) ; cooldown 10 min ; refusée à plein.

## Travail
- u = max(1, 2·Mskill·m_company·(1 + b_region/100)·m_industry·m_crowd·y_raw) ; Mskill = 1 + 99b/(99+b), b = 0,02 Éco + 0,015 Édu + 0,005 (niveau − 1).
- Plancher RAW : jamais < 75 % de ce que ferait un joueur sans stats sans le 0,9 (ne décide jamais avec y_raw 0,9).
- m_industry = 1 + 0,25 (ind/10)(élec/10)·crown + idéologie + convoi (Socialisme +0,15 ; Mobile Workshop ≤ +0,10). Crown 1,30/1,20/1,10.
- m_crowd : réserve ≥ moitié → aucune pénalité ; en dessous, baisse, jamais sous la moitié. Pionnier +10 % à ≤ 10 actifs, disparu à 20.
- Capitale perdue < 30 jours : ×0,9.
- unités = ⌊énergie × u / 10⌋ ; taux jamais arrondi ; énergie facturée seulement pour les unités produites. Exemple : 6,6 × 1,1 = 7,26 → 100 énergie = 72 unités.
- Salaire : par bloc de 10 énergie, proportionnel à l'énergie dépensée (après le seuil, à l'énergie qui compte) ; devise du pays de l'entreprise ; taxe sur le revenu retenue ; région indépendante : devise du continent, sans taxe. Part de production ≥ 10 %. Travailler dans sa propre entreprise : pas de salaire.
- XP travail : 4 par 10 énergie, doublée pendant l'Heure dorée.
- Fatigue : F 10 000 (12 500 Premium), K 5 000 (6 250) ; Eeff = F + K ln(1 + (E − F)/K) ; le point suivant compte K/(K + E − F) (moitié à 15 000, quart à 25 000). Unités et salaire suivent l'énergie qui compte ; XP et coût en énergie inchangés. Remise à zéro 00:00 UTC. (Cette page confirme la courbe logarithmique : conflit avec les paliers du 9 novembre résolu.)
- Refus de poste : en vol, sans emploi, sans citoyenneté/permis, hors région, énergie insuffisante pour une unité, sans matière, part de production sans place, portefeuille de l'employeur insuffisant.

## Événements en direct
- Lancés à la main par le staff ; un à la fois ; fenêtre 1 h à 7 jours ; distincts de l'Heure dorée (pas de multiplicateur).
- Compteurs : mineurs — Harvest Night (unités faites en Factory/Light/Heavy, pas Resource Plant), Break Bread (nourriture mangée), War Time (dégâts au front) ; majeurs — Military Drill (armes brûlées au terrain d'exercice, par contenu en matière), Aid Drive (pain livré et détruit, par contenu en matière), Building Race (matières données à son État), World Summit (joueurs atterrissant dans la ville hôte, une fois chacun).
- Contenu en matière : 10/20/35/60/100 pour T1–T5.
- Military Drill : frappe sans guerre, blocs de 10 énergie, même règle d'armes et même XP ; aucun dégât ; compte pour le Gold Rush et la mission d'énergie.
- Récompenses : jusqu'à 100 000 gold et 30 jours de Premium par contributeur, bonus Top 3. Objectif atteint : tous les contributeurs ; ≥ moitié : consolation de la moitié du gold (sans Premium ni bonus), sauf si désactivée ; < moitié : rien.
- Événement majeur : seuls ceux qui ont apporté ≥ 1/1000 de l'objectif (arrondi sup.) sont récompensés ; mineur : toute contribution ; World Summit : un atterrissage. Médailles pour le Top 3 des événements majeurs réussis.
- Payé à la clôture ; atteindre l'objectif tôt ne termine pas l'événement. Fin anticipée par le staff : réglée selon les mêmes règles ; annulation : rien.
