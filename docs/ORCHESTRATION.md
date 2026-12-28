# Guide de l'orchestrateur

## 1. Mini-projets et modèles

| MP | Agent | Modèle | Effort | Pourquoi ce modèle |
|---|---|---|---|---|
| 1 | `socle-livraison` | sonnet | medium | Outillage courant ; une erreur se voit tout de suite |
| 2 | `designer-ui-ux` | opus | high | Jugement visuel et ergonomique ; aucun test ne détecte un design médiocre |
| 3 | `moteur-seance` | opus | high | Algorithme sous contraintes ; une erreur peut blesser et passer inaperçue |
| 4 | `contenu-exercices` | sonnet | high | Bien spécifié, mais beaucoup de cas et de cohérence à tenir |
| 5 | `donnees-suivi` | sonnet | medium | Courant ; les cas limites de dates sont couverts par des tests |
| 6 | `lecteur-seance` | sonnet | high | Logique déjà dans le moteur ; reste l'audio, la veille et les écarts entre navigateurs |
| 7 | `ecrans` | sonnet | medium | Assemblage de composants et de fonctions existants |
| 8 | `qualite` | sonnet | high | Doit chercher ce que les autres n'ont pas prévu |
| 9 | `verificateur` | haiku | défaut | Lance des commandes et résume leurs journaux |

L'orchestrateur est la session principale, de préférence sur opus.

**Escalade :** après deux échecs sur un même problème, relancer ce seul problème un cran au-dessus, avec l'erreur exacte et ce qui a été tenté.

## 2. Phases

| Phase | Agents | Pour passer à la suite |
|---|---|---|
| 0 Socle | `socle-livraison` (étape 1) ‖ `designer-ui-ux` (étape 1) | `npm run verif`, `build` et `e2e` passent ; deux directions livrées |
| **Choix humain** | — | Une direction est choisie et notée dans `DECISIONS.md` |
| 1 Briques | `designer-ui-ux` (2) ‖ `moteur-seance` (1, 2) ‖ `contenu-exercices` (1) ‖ `donnees-suivi` (1) | Critères des étapes atteints ; moteur vérifié sur le vrai catalogue |
| 2 Tranche complète | `moteur-seance` (`EcourterSeance`) ‖ `lecteur-seance` (1) ‖ `ecrans` (1), puis `lecteur-seance` (test e2e dans l'application) | P1 → P2 → P3 → P4 fonctionne de bout en bout, dans les deux thèmes |
| **Essai humain** | — | Voir section 4 ; les défauts sont corrigés |
| 3 Élargissement | `contenu-exercices` (2) ‖ `moteur-seance` (3) ‖ `donnees-suivi` (2) ‖ `designer-ui-ux` (3) ‖ `lecteur-seance` (2), puis `ecrans` (2) | P1 à P7 complets |
| 4 Qualité | `qualite`, corrections par les propriétaires, nouvelle passe | Aucun défaut bloquant ou majeur ouvert |
| 5 Livraison | `socle-livraison` (2) | Exigences de `PRODUIT.md` section 4 mesurées |

`‖` : en parallèle. Après chaque phase : `verificateur`, lecture des rapports, contrôle des fichiers critiques, puis mise à jour de `DECISIONS.md`.

## 3. Risques
- **Principal : une séance inadaptée ou illisible**, donc une blessure ou un abandon. Affronté dès les phases 1 et 2 : règles R1 à R8 testées sur tous les profils, puis essai réel.
- Démonstrations incompréhensibles : planche des silhouettes contrôlée à l'œil par l'orchestrateur en phase 1, avant de produire tout le catalogue.
- Chronomètre faux quand le téléphone se verrouille : temps calculé par horodatage et pause automatique.
- Données effacées par le navigateur : stockage persistant demandé, export simple.

## 4. Essai humain (fin de phase 2)
Sur un vrai téléphone (iPhone et Android si possible), servi en HTTPS : une séance complète de 10 minutes, téléphone au sol à 2 mètres, avec un verrouillage d'écran et un appel ou une notification. Question clé : « As-tu dû t'approcher ou deviner ? »
Mettre en ligne demande l'accord de l'utilisateur sur l'hébergeur.

## 5. Lancer et corriger
- Lancement : « Phase <n>. Fais l'étape <x> de ta fiche. Particularité : <s'il y en a une>. » Ne pas recopier la fiche.
- Correction, regroupée par propriétaire : « Problème : <attendu / obtenu>. Pour le reproduire : <commande>. Déjà tenté : <…>. Corrige la cause et ajoute un test. »
- Reprendre l'agent pour corriger son travail ; en lancer un neuf pour un autre sujet.
- Une correction de quelques lignes se fait directement.
- Un changement de contrat : le modifier soi-même, vérifier les types, prévenir les agents touchés, noter la décision.

## 6. Propriété des dossiers

| Dossier | Propriétaire |
|---|---|
| Configuration à la racine, `index.html`, `README.md`, `.github/`, `public/`, `src/exemples/` | `socle-livraison` |
| `docs/design/`, `src/ui/` | `designer-ui-ux` |
| `src/moteur/` | `moteur-seance` |
| `src/contenu/` | `contenu-exercices` |
| `src/donnees/` | `donnees-suivi` |
| `src/lecteur/` | `lecteur-seance` |
| `src/app/`, `src/ecrans/` | `ecrans` (`src/app/` est amorcé par `socle-livraison` en phase 0) |
| `e2e/`, `docs/qualite/` | `qualite`, sauf `e2e/seance.spec.ts` (`lecteur-seance`) et `e2e/accueil.spec.ts` (`ecrans`) en phase 2 |
| `src/contrats/`, `CLAUDE.md`, `.claude/`, `scripts/`, autres fichiers de `docs/` | orchestrateur |
