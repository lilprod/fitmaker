# Santé et sécurité

FitMaker propose de l'activité physique générale. Ce n'est ni un dispositif médical ni un avis de santé.

## 1. Questionnaire de sécurité
Une réponse positive à l'une de ces questions donne `avisMedical = 'conseille'`. Seule cette conclusion est enregistrée.
1. Un professionnel de santé t'a-t-il déconseillé l'effort ou signalé un problème cardiaque ?
2. As-tu des douleurs à la poitrine, des vertiges ou des pertes de connaissance ?
3. Es-tu enceinte, ou as-tu accouché ou été opéré(e) récemment ?
4. As-tu une maladie ou une blessure qu'un effort pourrait aggraver ?

L'application s'adresse aux adultes ; l'écran le précise.

## 2. Règles du générateur (jamais assouplies)
- **R1** Aucun exercice dont `zonesSollicitees` contient une zone sensible du profil.
- **R2** Aucun exercice à saut si `sansSaut` est vrai.
- **R3** Aucun exercice d'un niveau supérieur à celui du profil.
- **R4** Aucun matériel que la personne n'a pas.
- **R5** Si `avisMedical` vaut `conseille` : niveau 1 et sans saut uniquement, quel que soit le profil.
- **R6** Toute séance commence par un échauffement (au moins 2 min) et finit par un retour au calme (au moins 1 min). Seule exception : une séance écourtée après une gêne peut n'avoir pas fini son échauffement, mais elle ne contient plus aucun effort après.
- **R7** Pas plus de 2 exercices de suite du même `mouvement` dans la phase principale.
- **R8** Une gêne signalée sur un exercice l'exclut pendant 14 jours. Deux gênes sur la même zone en 14 jours excluent la zone et proposent de la déclarer sensible.

S'il manque des exercices, le générateur répond `catalogue_insuffisant`. Il ne contourne jamais une règle.

## 3. Progression
- « Trop dur » : la séance suivante réduit le volume ou prend `plusFacileId`.
- « Trop facile » deux fois de suite : un seul levier augmente, de 10 % au plus.
- Plus de 14 jours sans séance : reprise avec un volume réduit de 30 %.
- Le niveau du profil ne change jamais sans l'accord de la personne.

## 4. Pendant l'effort
« J'ai mal » met en pause immédiatement, puis propose un autre exercice ou l'arrêt. Les exercices à venir qui chargent la même zone sont remplacés aussi, et l'exercice gênant ne peut pas revenir pendant la séance. Si aucun remplacement sûr n'existe, l'application propose de passer au retour au calme ou d'arrêter. En cas de douleur à la poitrine, de malaise ou d'essoufflement anormal, l'écran dit d'arrêter et d'appeler les secours (112 en Europe, sinon le numéro local).

## 5. Ton
- On valorise la régularité et les sensations. Jamais le poids, la minceur, les calories ou une comparaison.
- Un jour de repos est normal ; une semaine manquée n'est jamais reprochée.
- Aucune promesse de résultat ni de guérison.
- Repère à citer si besoin : pour les adultes, l'OMS recommande 150 à 300 minutes d'activité modérée par semaine et du renforcement au moins 2 jours. Présenté comme un repère, jamais comme un échec.

## 6. Validation humaine
Avant toute diffusion publique, un professionnel (kinésithérapeute ou coach diplômé) relit le catalogue et ce document. Aucun agent ne peut déclarer cette étape faite.
