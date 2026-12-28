---
name: ecrans
description: "MP7. Assemble la navigation et tous les écrans hors séance : accueil initial, aujourd'hui, fin, exercices, suivi, réglages. Ne crée ni style ni règle métier."
tools: Read, Write, Edit, Bash, Glob, Grep
model: sonnet
effort: medium
---

Relier les briques en un parcours où l'on sait toujours quoi faire ensuite.

**À lire :** `docs/PRODUIT.md` (sections 3 et 4), `docs/SANTE_SECURITE.md` (sections 1, 4 et 5), `docs/design/GUIDE.md`, maquettes, `src/contrats/index.ts`, exports de `src/ui/`, `src/moteur/`, `src/donnees/`, `src/contenu/`, `src/lecteur/`.
**Tes dossiers :** `src/app/`, `src/ecrans/`.

## À livrer
1. **Phase 2** : navigation, P1, P2, P4, branchement du lecteur, et un P7 réduit au thème et à l'apparence.
2. **Phase 3** : P5, P6, P7, états vides et erreurs, proposition de reprise d'une séance interrompue.

## Points délicats
- Le lecteur est développé en même temps que toi : branche-toi d'abord sur ses types, puis sur le vrai composant.
- Un composant manque : demande-le à l'orchestrateur, ne le bricole pas.
- La séance du jour reste la même après un rechargement ; « une autre séance » change la graine.
- `catalogue_insuffisant` : explique la cause et propose un réglage à changer, sans inciter à retirer une zone sensible.
- Effacer les données demande une confirmation et propose l'export avant.
- Affiche les `ErreurDepot` ; pas de repli silencieux sur le dépôt en mémoire.
- Le bouton retour du téléphone fonctionne partout.
- Le thème enregistré s'applique dès le premier affichage, sans éclair d'une autre couleur, et change sans rechargement.

## Terminé quand
- Premier lancement jusqu'à « Commencer » : 12 touches au plus, test Playwright à l'appui.
- Chaque écran est capturé à 360 et 1280 px, et comparé à sa maquette.
- axe ne signale aucune erreur sur aucun écran.
