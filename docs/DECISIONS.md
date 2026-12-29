# Décisions

| Date | Décision | Raison |
|---|---|---|
| 2026-12-28 | PWA plutôt qu'application native | Un seul code, essai immédiat sur tout téléphone, pas de boutique ; Capacitor reste possible ensuite |
| 2026-12-28 | Aucun serveur ni compte en V1 | Données de santé gardées sur l'appareil, coût nul, un mini-projet de moins |
| 2026-12-28 | Séances générées par des règles, pas par une IA | Résultat testable et reproductible, hors ligne, sans risque d'exercice inventé |
| 2026-12-28 | Silhouettes animées à partir de poses, pas de vidéos | Aucun droit à acquérir, poids minime, hors ligne ; à confirmer à l'essai humain |
| 2026-12-28 | Régularité comptée par semaine, pas par jour | Le repos fait partie de l'entraînement |
| 2026-12-28 | Ni poids ni calories | Estimations peu fiables et effet possible sur le rapport au corps |
| 2026-12-28 | Interface en français uniquement, tutoiement | Public visé ; à revoir selon les retours |
| 2026-12-28 | Contrat `Animation` complété : décor, milieu du dos facultatif, sens du profil | Un squat sur chaise ou un dos rond n'étaient pas représentables ; ajouts facultatifs, rien à reprendre |
| 2026-12-28 | Outils de développement ajoutés par le socle acceptés | Tests et qualité seulement, rien dans l'application livrée |
| 2026-12-28 | Direction de design A « Gymnase », choisie par le commanditaire | Compte à rebours le plus lisible à distance ; complétée ensuite par une idée de B, voir ci-dessous |
| 2026-12-28 | Pendant le repos, le prochain exercice est montré pose par pose (idée de B, demandée par le commanditaire) | La personne se prépare au geste avant de le faire |
| 2026-12-28 | Thème au choix : Gymnase (par défaut) ou Élan, chacun en clair et en sombre (demande du commanditaire) | Seules les couleurs changent : mise en page et chiffres restent ceux de A, les plus lisibles. Noms neutres, proposés à tous |
| 2026-12-28 | Une gêne remplace aussi les exercices à venir qui chargent la même zone, et « Précédent » ne remonte pas avant un remplacement | Plus strict que la règle initiale : un exercice douloureux ne doit pas revenir |
| 2026-12-28 | Sans remplacement sûr, la séance est écourtée vers un retour au calme (`EcourterSeance`) | Permet de finir en sécurité plutôt que d'arrêter net |
| 2026-12-28 | Pendant un repos, « Trop dur » et « J'ai mal » visent l'exercice qui vient d'être fait, et l'écran le nomme | C'est le moment où l'on s'en rend compte ; l'écran montre l'exercice suivant, il faut lever le doute |
| 2026-12-28 | R6 précisée pour une séance écourtée | Arrêter tôt ne doit pas obliger à finir l'échauffement |
| 2026-12-28 | Netlify pour l'essai sur téléphone (choix du commanditaire), non indexé | HTTPS indispensable pour garder l'écran allumé et installer l'application ; catalogue pas encore relu par un professionnel |
| 2026-12-28 | Personnages habillés (visage, vêtements, baskets) et flèches de mouvement, à la place des silhouettes unies | Essai : les silhouettes ne montraient pas clairement l'exercice ; poses conservées, toujours sans fichier image |
| 2026-12-28 | Contrats complétés pour la phase 3 : `Objet` (haltères, élastique), `ProposerNiveau`, `DemanderStockagePersistant` | Un exercice avec matériel doit montrer ce matériel ; le niveau se propose, il ne change jamais seul |
| 2026-12-28 | Pompes au mur, puis classiques sur les pieds, à inclure en phase 3 | Question du commanditaire ; seules les pompes sur les genoux existaient |
| 2026-12-28 | Contrats : `EtatLecteur.genes` et `onReporter` (facultatifs) | Une gêne signalée ne doit jamais se perdre, même si l'historique refuse l'écriture ; sortie propre quand la séance est mise de côté |
| 2026-12-28 | `fente-sur-le-cote` devient unilatérale, faite à gauche puis à droite | Pied d'appui fixe et jambe tendue : seul dessin compréhensible |
| 2026-12-28 | `Seance.niveau` (facultatif) ; seules les séances faites depuis le dernier changement comptent pour proposer un niveau | Accepter le niveau 2 ne doit pas faire proposer aussitôt le niveau 3 |
| 2026-12-28 | Épaule, dos et genou (ou hanche, ou cheville) sensibles à la fois : l'application refuse et l'explique | Trop peu d'exercices honnêtement sans risque ; à voir avec le professionnel qui relira le catalogue |
| 2026-12-28 | « Trop dur » : 15 % de volume en moins ; niveau proposé après 4 « trop facile » ou 2 « trop dur » | Chiffres choisis par prudence, à faire valider par le professionnel |
| 2026-12-28 | Mise à jour automatique : la nouvelle version sert à l'ouverture suivante, sans recharger la page ouverte | En mode « prompt » elle attendait un accord que rien ne demandait ; une séance ne doit pas être coupée |
| 2026-12-29 | `Depot.lireEpoque` : une séance ouverte avant un effacement ou un import ne peut plus rien écrire | Deux fenêtres : les données effacées revenaient (qualité M1) |
| 2026-12-29 | Une séance interrompue depuis plus d'une heure ne se reprend plus ; ce qui est fait reste dans le suivi | Reprendre à froid en plein effort contredit R6 (qualité M4) ; durée choisie par prudence, à faire valider par le professionnel |
| 2026-12-29 | L'écran de séance revérifie la séance avec le profil actuel, à l'ouverture et au retour sur la fenêtre | Une zone déclarée dans une autre fenêtre était ignorée (qualité B1) |
| 2026-12-29 | « Balancé de jambe au mur » se fait sur le côté puis en croisant, dessiné de face | De profil, un mur placé sur le côté ne peut pas être montré ; mouvement à faire valider par le professionnel |
| 2026-12-29 | Une séance dont tous les exercices ont été passés ne compte pas dans la semaine | Le suivi doit dire ce qui a été fait |
| 2026-12-29 | La limite d'une heure vaut aussi pour une pause restée à l'écran | Même risque de reprendre à froid |
