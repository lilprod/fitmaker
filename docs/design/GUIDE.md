# Guide de l'interface

Direction « Gymnase » : la silhouette tient debout sur une ligne de sol, au-dessus d'un nombre géant. Pour tout voir : `npm run dev`, puis `/src/ui/demo.html`. Une maquette seule : `?ecran=p3-repos&theme=elan&apparence=sombre&zoom=200` (identifiants dans `src/ui/demo/maquettes.tsx`). Captures : `docs/design/maquettes/`.

## Règles
- Tout s'importe de `src/ui` (`index.ts`), qui charge aussi `variables.css`, les polices et la remise à zéro.
- Aucune couleur, taille ou durée hors de `variables.css` : un test le vérifie.
- Une seule action `principal` par écran, dans `pied` ou dans `Terrain`.
- Couleurs : uniquement les rôles `--fond --texte --texte-doux --separation --bord --voile --fort --sur-fort --focus`. Une surface se déclare avec `data-ambiance="page | carte | terrain | effort | repos | pause"`, et tout ce qui est dessus suit.
- `--bord` pour ce qui se touche (contraste 3), `--separation` pour un simple filet décoratif.
- Espace insécable avant « ? », « ! » et « : ».

## Thèmes
- `appliquerTheme({ theme, apparence })` au démarrage, puis à chaque changement. Elle pose sur la racine `data-theme="gymnase | elan"` et `data-apparence="clair | sombre"`. Avec `systeme`, le second attribut est absent et l'appareil décide.
- `<ChoixTheme valeur onChoisir />` dans les réglages : appliquer dès le toucher. L'apparence se règle à côté, avec un `Choix` en `ligne` (maquette `theme`).
- Un thème ne change que des teintes ; aucun composant ne connaît son nom. En ajouter un : un bloc `[data-theme='…']` dans `variables.css`, une ligne dans `ChoixTheme`, le type `Theme` du contrat et le nom du thème dans `variables.test.ts`.
- On décrit un thème par ses couleurs, jamais par les personnes à qui il plairait.

## Composants
| Composant | Usage |
|---|---|
| `Ecran` | Cadre de tout écran hors séance. `pied` : action fixe en bas. `onglets` : écrans de premier niveau. `colonnes` : deux colonnes dès 900 px. |
| `Section` | Bloc avec marges et titre. |
| `Onglets` | Navigation basse ; `onNaviguer(onglet, e)` : `e.preventDefault()` puis routeur. |
| `Terrain` | Scène colorée de P2 et P4 : titre, animation, `valeur`, `unite`, `details`, puis les actions. `ActionsSecondaires` aligne les liens. |
| `Bouton` | `principal`, `secondaire`, `lien` ; `icone` ; `occupe` pendant un enregistrement (garde le focus, ne répond plus). |
| `BoutonIcone` | Icône seule, `libelle` obligatoire. |
| `Choix` | Une réponse : l'appui répond, sans bouton « Continuer ». `multiple` : cases à cocher et bouton dans `pied`. `disposition` : `liste`, `grille`, `ligne` (2 ou 3 mots), `chiffres`. |
| `EcranQuestion` | Une question de P1 ; la silhouette avance avec `rang`. À chaque question, le focus va au titre et un double appui ne répond qu'une fois : garder **le même** `EcranQuestion` d'une question à l'autre, sans `key`. |
| `Message` | `info`, `attention`, `succes`, `horsLigne` ; `titre` et `actions` facultatifs. |
| `Chargement` | Contenu en préparation. |
| `Dialogue` | Fenêtre modale : focus retenu puis rendu. `onFermer` (croix, Échap) mène toujours à l'issue la moins lourde. |
| `ListeExercices`, `LigneExercice` | Programme et catalogue. Avec `onOuvrir`, la ligne devient un bouton. |
| `Sol`, `Segments`, `Semaine` | Ligne qui se vide ou se remplit ; étapes ; séances de la semaine, sans reproche si l'objectif n'est pas atteint. |
| `Icone`, `PICTO_…` | Icônes ; petites animations (repos, fin, objectifs). |

## Séance (P3)
`CadreSeance` ne contient aucune logique : il affiche ce qu'on lui donne et rapporte les gestes.
- `etat` : `effort`, `repos`, `pause`. En pause pendant un repos : `etat="pause"` et `pendantRepos`.
- `mesure` : `{type:'temps', secondes, part}` (`part` = ce qui reste, de 1 à 0) ou `{type:'repetitions', nombre}` avec `onValider`.
- **Repos** : `exercice` est l'exercice **à venir**, même si c'est une nouvelle série du même. Il s'affiche pose par pose, avec `cote` s'il se fait d'un côté.
- `message` prend la place de la consigne (« On passe à plus facile. ») ; le lecteur gère sa durée. `annonce` : une phrase par étape pour les lecteurs d'écran, jamais chaque seconde.
- **Téléphone couché** (hauteur ≤ 500 px) : rien à faire, `CadreSeance` se recompose seul. Personnage sur toute la hauteur, nom et compte lisibles à 2 mètres, quitter et son dans la marge gauche, consigne et suite à côté du compte. Mêmes propriétés, même ordre de lecture. Ne rien ajouter en haut de l'écran : la hauteur est comptée.
- `DialogueGene` et `DialogueQuitter` se passent en enfants. Mettre en pause **avant** d'ouvrir l'une ou l'autre. Dans `DialogueGene`, « Arrêter la séance » reste toujours possible, et le message d'urgence ne se retire pas.

## Silhouette
- `<Silhouette animation libelle miroir enPause />` remplit son parent, pieds sur le bord bas : placer un `Sol` juste dessous. `libelle=""` si le nom est déjà écrit à côté.
- `<PosesCles animation nom intitule cote />` : poses côte à côte, immobiles, dans l'ordre (1 posture tenue, 2 à 4 pour un mouvement). Une pose où le mouvement repasse n'est pas répétée. `<Vignette>` : une pose, pour les listes.
- Le personnage (`personnage.ts`) habille la pose : visage, cheveux, tee-shirt, short, baskets. Ses couleurs sont dans `variables.css`, par thème (Gymnase : cheveux courts ; Élan : chignon). Le liseré clair le détache de tout fond. Le côté éloigné est plus sombre.
- Poses côte à côte : une ou deux flèches rouges, calculées, montrent le mouvement depuis la pose précédente.
- Mouvement réduit : `Silhouette` montre d'elle-même les poses côte à côte.
- **Côté** : une animation unilatérale montre le côté droit. Pour la gauche, `miroir` ; `CadreSeance` et `PosesCles` le font à partir de `cote`.

Pour écrire des poses (repère de 100 × 100, sol à y = 92) :
- Profil tourné vers la droite, côté droit (`D`) devant. `piedG` et `piedD` sont les **chevilles** : y ≈ 89 pour un pied à plat, le dessin ajoute le pied.
- Garder les mêmes longueurs de membres d'une image à l'autre. Une main ou un pied posé garde exactement ses coordonnées.
- `dos` seulement s'il s'arrondit ou se creuse. `decor` obligatoire avec une chaise ou un mur.
- `objet` obligatoire avec des haltères ou un élastique : il se déduit des mains et des pieds, rien d'autre à écrire. Un haltère se met en travers de l'avant-bras et se couche près du sol. Un élastique reste droit et passe devant le corps : garder les mains écartées d'au moins 15 pour qu'il se voie. Modèles : `OBJETS` dans `src/ui/demo/animations.ts`.
- Contrôler dans la démonstration, partie « Catalogue » : mouvement et poses clés de chaque exercice.

## Tailles et accessibilité
- `[data-adapte]` ajuste les tailles à l'écran. Les seuils sont dans `variables.css` : téléphone court, 600 px, 900 px, paysage, grand texte (200 %).
- Zones tactiles : `--cible` (48 px) partout, `--cible-seance` (72 px) dans la séance.
- Effort, repos et pause se distinguent sans couleur : personnage en couleurs et en mouvement ; mot « Repos » et poses immobiles ; mot « Pause » et personnage au trait.
