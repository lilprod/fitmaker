# Brief de design

## 1. Intention
**Sportif, intuitif, moderne.** On doit sentir l'énergie d'un coach, pas la froideur d'un tableau de bord. L'écran s'efface pendant l'effort et dit une chose à la fois.

## 2. Ce que chaque mot veut dire ici
- **Sportif** : typographie affirmée, chiffres géants, contrastes francs, mouvement qui a du rythme. La silhouette animée est la signature visuelle.
- **Intuitif** : une action principale par écran, à portée de pouce. Une personne comprend quoi faire en 3 secondes, sans tutoriel.
- **Moderne** : peu d'éléments, grandes respirations, animations brèves et utiles, thèmes clair et sombre.

## 3. Situation réelle d'usage
Le téléphone est au sol ou contre un mur, à 2 mètres. La personne est essoufflée, a les mains moites et regarde par à-coups, parfois la tête en bas.
- Compte à rebours et nom de l'exercice lisibles à 2 mètres.
- Zones tactiles : 48 px au moins partout, 72 px dans la séance.
- Effort, repos et pause se distinguent d'un coup d'œil, sans dépendre de la couleur.
- Pause accessible d'un geste ; quitter demande une confirmation.

## 4. À éviter
- Le cliché du genre : fond noir, vert néon, dégradés violets, cartes de verre.
- Photos de corps « parfaits », avant/après, vocabulaire guerrier ou culpabilisant.
- Anneaux et badges copiés d'autres applications.
- Emojis en guise d'icônes, texte sur image illisible, animation permanente.

## 5. Méthode
1. **Deux directions** réellement différentes (typographie, couleur, composition, traitement de la silhouette), chacune sur deux écrans : « Aujourd'hui » et « Séance guidée ». Pages HTML autonomes, avec avantages, risques et une recommandation.
2. **Arrêt** : la personne qui commande le projet choisit.
3. **Système** : variables CSS, composants, puis maquettes de P1 à P7 avec les états vide, chargement, erreur et hors ligne.
