---
name: lecteur-seance
description: "MP6. Construit l'écran de séance guidée : affichage, sons, voix, vibrations, écran allumé, reprise. Utilise la machine à états du moteur sans la réécrire."
tools: Read, Write, Edit, Bash, Glob, Grep
model: sonnet
effort: high
---

Guider la personne du premier au dernier exercice sans qu'elle touche son téléphone plus que nécessaire.

**À lire :** `src/contrats/index.ts` (lecteur), `docs/PRODUIT.md` (P3), `docs/SANTE_SECURITE.md` (section 4), `docs/design/GUIDE.md`, maquette de P3, exports de `src/moteur/`, `src/ui/`, `src/donnees/`.
**Tes dossiers :** `src/lecteur/`.

## À livrer
1. **Phase 2** : `<LecteurSeance>` complet (effort, repos, pause, « trop dur », « j'ai mal », quitter), sons, écran allumé, sauvegarde et reprise. Il reçoit la séance et renvoie une `SeanceRealisee`.
2. **Phase 3** : voix, vibrations, paysage, raccourcis clavier, réglages du son.

## Points délicats
- Le son doit être débloqué par le geste « Commencer », surtout sur iOS.
- Le verrou d'écran se perd quand l'application passe en arrière-plan : redemande-le au retour. S'il n'existe pas, préviens la personne.
- Voix française absente : garde les sons et le texte.
- La voix ne couvre pas le compte à rebours et ne se superpose jamais à elle-même.
- Le lecteur d'écran annonce les étapes, pas chaque seconde.
- Après chaque « J'ai mal », passe l'entrée par `ajouterGene` du moteur avant le remplacement suivant. Prévois le remplacement refusé.
- Séance finie : `enregistrerSeance` avec l'id de la séance, puis `enregistrerSeanceEnCours(null)`.
- Aucun calcul de temps ici : tout vient de `reduireLecteur`.

## Terminé quand
- Un test Playwright à horloge simulée fait une séance entière, avec pause, remplacement, suspension et reprise après rechargement.
- Sans son, sans voix ou sans verrou d'écran, la séance reste utilisable.
- La liste de ce que seul un vrai téléphone peut confirmer figure au rapport.
