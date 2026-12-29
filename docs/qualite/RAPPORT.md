# Rapport qualité, phase 4

## Verdict (seconde passe, 29 décembre 2026)

**Il ne reste ni bloquant ni majeur.** Sur les 20 défauts de la première passe, 18 sont corrigés et 2 le sont en partie (M4, m8), avec un reste mineur et étroit. Trois défauts mineurs sont nouveaux à ce rapport (n1 à n3) : ils existaient avant les corrections et la première passe les avait manqués.

À ouvrir : 5 mineurs (restes de M4 et de m8, n1, n2, n3).

## Seconde passe

Version éprouvée : `a4699f3`, version de production construite et servie en local, Chromium seul, horloge simulée. Le site en ligne n'a pas été utilisé.

### État des défauts

| N° | État | Ce qui a été constaté |
|---|---|---|
| B1 | corrigé | Zone ou avis déclaré ailleurs : retour à « Aujourd'hui » avec un message, puis séance sans rien d'interdit ; aucun exercice interdit affiché à aucun moment |
| M1 | corrigé | Après « Tout effacer » ou un import dans l'autre onglet, rien n'est réécrit |
| M2 | corrigé | Le bouton retour ferme la fenêtre, la séance reste ; aussi après six fermetures variées, et après rechargement fenêtre ouverte |
| M3 | corrigé | Phrases avant les boutons, ordre de lecture et focus justes, 100 % et 200 % |
| M4 | **partiel** | Application fermée, écran masqué, « On reprend ? » laissé ouvert : corrigé. Pause laissée à l'écran : voir ci-dessous |
| m1 à m7 | corrigés | Titre « Séance terminée » accepté pour m3, état et ressenti vérifiés en base |
| m8 | **partiel** | Script principal coupé : message et « Réessayer » qui ouvre l'application. Tous les scripts coupés : voir ci-dessous |
| m9 à m12 | corrigés | |
| m13 | corrigé | Dessin de face, main au mur, jambe sur le côté puis croisée, accordé aux consignes (`m13-balance-de-jambe-au-mur-corrige.png`) |
| m14, m15 | corrigés | Singulier et pluriel vérifiés |

### Restes et nouveaux défauts (tous mineurs)

#### M4 (reste) : une pause laissée à l'écran n'a aucune limite d'âge

- **Propriétaire** : lecteur-seance, ecrans (`Seance.tsx`, `controler`).
- **Étapes** : en partie principale, « Pause » ; laisser l'écran affiché 90 minutes (tablette ou ordinateur, ou téléphone qui ne se verrouille pas) ; « Reprendre ».
- **Attendu** : décision du 29 décembre, une séance interrompue depuis plus d'une heure ne se reprend plus (R6).
- **Obtenu** : la séance reprend à l'étape laissée, en plein effort. L'âge n'est regardé qu'à l'ouverture et après un écran masqué ; la prise de focus ne le regarde pas (lu dans le code).
- **Capture** : `M4-pause-90-minutes.png`. **Test** : `qualite-revalidation`, « M4 · pause laissée ».
- Classé mineur parce qu'il faut un écran resté allumé plus d'une heure ; à relever si l'orchestrateur juge ce cas courant.

#### m8 (reste) : écran vide si aucun script n'arrive

- **Propriétaire** : socle-livraison (`index.html`, `public/theme.js`).
- **Étapes** : première visite, la page arrive, puis le réseau coupe avant tous les scripts, `theme.js` compris.
- **Attendu** : le message et « Réessayer ».
- **Obtenu** : écran vide, le message étant affiché par `theme.js`.
- **Capture** : `m8-reseau-coupe-tous-les-scripts.png`. **Test** : `qualite-pannes`, « tous les scripts » (variante plus sévère ajoutée).

#### n1 : un double appui sur « Continuer la séance » compte l'exercice comme fait

- **Propriétaire** : lecteur-seance.
- **Étapes** : sur un exercice en répétitions, la croix, puis deux appuis rapprochés (150 ms) sur « Continuer la séance ».
- **Attendu** : la séance reprend, rien d'autre.
- **Obtenu** : le second appui touche « C'est fait » : l'exercice est noté fait, on passe au suivant (sur un exercice chronométré, il touche « Pause » et la séance reste arrêtée).
- **Capture** : `N-double-appui-continuer.png`. **Test** : `qualite-seconde`.

#### n2 : un double appui sur « Revenir à la séance » déclenche « Trop dur »

- **Propriétaire** : lecteur-seance.
- **Étapes** : « Sons, voix et vibrations », puis deux appuis rapprochés sur « Revenir à la séance ».
- **Attendu** : la séance reprend, rien d'autre.
- **Obtenu** : l'exercice est remplacé (« On passe à plus facile »).
- **Capture** : `N-double-appui-revenir.png`. **Test** : `qualite-seconde`.

#### n3 : un double appui sur « Fermer » dans les Réglages ouvre un autre réglage

- **Propriétaire** : designer-ui-ux, ecrans (le filtre de `Ecran` ne couvre que le passage d'un écran à l'autre).
- **Étapes** : Réglages, ouvrir une ligne, deux appuis rapprochés (120 à 250 ms) sur la croix.
- **Attendu** : la fenêtre se ferme.
- **Obtenu** : la ligne située sous la croix s'ouvre : six lignes sur six (« Niveau » ouvre « Rythme », « Zones » ouvre « Niveau »). Rien n'est modifié sans choix.
- **Capture** : `N-double-appui-fermer.png`. **Test** : `qualite-seconde`.
- La protection de `useRetour` tient, processeur ralenti six fois compris : on ne quitte plus Réglages. La première passe notait ce double appui conforme : son épreuve regardait trop tôt. Elle est restée telle quelle et échoue par moments sous charge (`qualite-retour`, 2 fois sur 20), pour cette raison.

### Ce qui a été demandé en plus

| Point | Résultat |
|---|---|
| Retour du téléphone : fenêtres fermées par bouton ou Échap, à répétition, puis « Quitter », bilan, retour ; rechargement ; « Filtrer » puis onglet | Conforme |
| Revérification au retour sur la fenêtre : pas de faux rejet après gêne, remplacement, « Trop dur », séance écourtée ou zone sans rapport ; rejet réel au retour et à la seule prise de focus | Conforme. En plus, 1 500 séances et 3 787 modifications rejouées hors écran : aucun faux rejet |
| Limite d'une heure : 59 min reprend, 61 min non, horloge reculée d'un mois non ; écran masqué 61 min | Conforme : message juste, le fait reste dans le suivi, nouvelle séance le jour même. Reste de M4 |
| Geste ignoré : « Passer » six fois, appuis rapides voulus, clic sans pointeur, voile après une douleur | Conforme : aucun appui voulu n'est perdu |
| Questionnaire : ordre de lecture, focus, clavier, 200 % | Conforme |
| Consignes : toutes montrées et dites, y compris les quatre d'un exercice à une série ; message temporaire | Conforme (séances débutant 10 min et souplesse 15 min, voix factice) |

### Parcours et exigences après corrections

| Parcours | Trois publics | Défauts restants hors parcours normal |
|---|---|---|
| P1 Accueil | conforme | m8 (reste) |
| P2 Aujourd'hui | conforme | aucun |
| P3 Séance guidée | conforme | M4 (reste), n1, n2 |
| P4 Fin | conforme | aucun |
| P5 Exercices | conforme | aucun |
| P6 Suivi | conforme | aucun |
| P7 Réglages | conforme | n3 |

| Exigence (PRODUIT, section 4) | Résultat |
|---|---|
| Hors ligne après la première visite | Conforme (avant la fin de la première visite : m8) |
| Téléphone, tablette, ordinateur, portrait et paysage | Conforme |
| WCAG 2.2 AA, contrôle automatique | Conforme |
| Clavier | Conforme |
| Lecteur d'écran | Conforme pour ce qui est automatisable ; usage réel non vérifiable ici |
| `prefers-reduced-motion` | Conforme |
| Information jamais portée par la couleur ou le son seuls | Conforme |
| Texte à 200 % | Conforme ; à 360 × 740, une longue consigne passe d'abord sous les boutons et se lit en faisant défiler |
| Lighthouse mobile, performance ≥ 90 et accessibilité ≥ 95 | Conforme : 92 et 100, trois passages (FCP 2,6 s, LCP 2,7 s, TBT 70 à 90 ms, CLS 0, 302 Kio). Marge faible |
| Vie privée | Conforme : aucune requête vers un autre domaine |

DESIGN_BRIEF, section 3 : cibles de 72 px en séance et confirmation avant de quitter, désormais conformes. R1 à R8 à l'écran : conformes, sauf R6 dans le seul cas du reste de M4.

### À trancher

- Une séance entièrement passée dit « Aucun exercice fait cette fois » mais compte « 1 séance sur 3 cette semaine » (aucun document ne dit si elle doit compter).

### Épreuves : passages et adaptations

- `npx playwright test qualite` : 232 épreuves, 227 réussies, 5 échecs qui sont les 5 défauts ouverts. Les 46 antérieures, passées deux fois : 92 réussies sur 92. `npm run verif` : 1 033 tests.
- Un échec isolé, non reproduit ensuite (plus de 50 répétitions) : `seance.spec.ts`, « la séance reprend où elle en était », « séance jamais terminée ». Cause inconnue, trace non gardée ; ce n'est pas un défaut établi.
- Adaptées avec l'accord de l'orchestrateur : séances interrompues récentes, limite d'une heure (3 épreuves), B1 (message puis nouvelle séance, affichage surveillé en continu), titre de m3, message de m8, pluriel de m14.
- Nouvelles : `qualite-seconde`, `qualite-revalidation`, `qualite-conformite`.
- Toujours non vérifiable ici : téléphone réel, Safari, lecteur d'écran réel, en-têtes de Netlify, lisibilité à 2 mètres, validation par un professionnel. Non rejoué : le rechargement quelques millisecondes après un remplacement (« À confirmer » de la première passe).

---

## Première passe (version `c2c5e9d`), pour mémoire

Version éprouvée : `c2c5e9d`, version de production construite et servie en local. Chromium seul, horloge simulée. Le site en ligne n'a pas été utilisé. Date : 29 décembre 2026.

### Verdict

**1 bloquant, 4 majeurs, 15 mineurs.** Le parcours normal aboutit pour les trois publics. Les défauts apparaissent quand la personne fait autre chose que prévu : deux fenêtres ouvertes, bouton retour, longue absence, petit écran.

| N° | Gravité | Défaut | Propriétaire |
|---|---|---|---|
| B1 | bloquant | Une séance ignore le profil actuel (zones, avis médical) | ecrans |
| M1 | majeur | La séance d'un second onglet réécrit après « Tout effacer » ou un import | ecrans, lecteur-seance |
| M2 | majeur | Bouton retour avec une fenêtre ouverte en séance : la séance est quittée | lecteur-seance |
| M3 | majeur | Questionnaire de sécurité : phrases cachées sous les boutons | designer-ui-ux, ecrans |
| M4 | majeur | Reprise après 40 jours : en plein effort, sans échauffement | ecrans |
| m1 à m15 | mineur | voir plus bas | divers |

### Relancer

`npx playwright test qualite` (fichiers `e2e/qualite-*.spec.ts`, outils dans `e2e/aide.ts`). `npm run e2e` échoue tant que les défauts sont ouverts : c'est voulu, aucun test n'est désactivé. Dernier passage des nouveaux tests : 159 réussis, 32 échecs, tous rattachés à B1, M1 à M4 ou un mineur ; les 46 tests antérieurs passent. `PREUVES=<dossier>` garde des captures, `CAPTURES=<dossier>` photographie chaque écran de `qualite-affichage`. Les captures citées sont dans `docs/qualite/captures/`.

Chaque défaut ci-dessous a été reproduit au moins deux fois.

### Bloquant

#### B1. Une séance ignore le profil actuel

- **Propriétaire** : ecrans (`src/ecrans/Seance.tsx`).
- **Condition** : il faut deux fenêtres sur les mêmes données (deux onglets, ou l'application installée et le navigateur). Avec une seule fenêtre, le changement de réglage est bien pris en compte.
- **Étapes (a)** : ouvrir « Aujourd'hui » dans l'onglet A. Dans B, Réglages, « Zones à ménager », cocher « Hanche », « Garder ce choix ». Revenir dans A sans recharger, « Commencer ».
- **Étapes (b)** : commencer une séance dans A. Déclarer la zone dans B. Recharger A, « Reprendre ».
- **Étapes (c)** : profil niveau 2 avec sauts, séance commencée dans A. Dans B, Réglages, « Informations de santé », « Répondre de nouveau », « Oui, au moins une », « Garder des séances douces ». Recharger A.
- **Attendu** : R1 et R5. Aucun exercice chargeant la hanche ; après l'avis, niveau 1 et sans saut.
- **Obtenu** : (a) et (b) les exercices de hanche restent, dont le Demi-squat ; (c) Grimpeur lent, Squat, Pantins et Planche de côté sur les genoux sont proposés.
- **Cause observée** : la séance et le profil sont figés au moment de « Commencer » et survivent au rechargement ; l'écran de séance ne les revérifie pas.
- **Captures** : `B1-seance-apres-zone-declaree.png` (a), `B1-reprise-apres-rechargement.png` (b).
- **Tests** : `qualite-securite`, les trois « B1 · ».

### Majeurs

#### M1. Deux onglets : la séance restée ouverte réécrit les données

- **Propriétaire** : ecrans et lecteur-seance ; donnees-suivi si la garde se met dans le dépôt.
- **Étapes** : séance en cours dans A. Dans B, « Tout effacer » (ou importer une sauvegarde). Revenir dans A et finir la séance.
- **Attendu** : rien ne réapparaît ; après l'import, seules les données importées.
- **Obtenu** : la séance est réécrite dans la base vidée, ou ajoutée à l'historique importé.
- **Capture** : `M1-apres-effacement-autre-onglet.png`.
- **Tests** : `qualite-onglets`, les deux « M1 · ».

#### M2. Bouton retour du téléphone en séance

- **Propriétaire** : lecteur-seance.
- **Étapes** : en séance, ouvrir « J'ai mal » (ou « Quitter la séance », ou « Sons, voix et vibrations »), puis le bouton retour.
- **Attendu** : la fenêtre se ferme, la séance reste là, en pause. Quitter demande une confirmation (DESIGN_BRIEF, section 3).
- **Obtenu** : la séance est quittée sans confirmation. Avec « J'ai mal » ouvert, la gêne n'est pas notée et « On reprend ? » repropose l'exercice douloureux.
- **Captures** : `M-seance-retour-gene.png`.
- **Tests** : `qualite-retour`, les trois « M · en séance ».

#### M3. Questionnaire de sécurité : des phrases cachées sous les boutons

- **Propriétaire** : designer-ui-ux (mise en page), ecrans.
- **Étapes** : arriver à la question 8 (ou Réglages, « Informations de santé », « Répondre de nouveau ») sans défiler.
- **Attendu** : les quatre phrases et « FitMaker s'adresse aux adultes » lisibles tant que « Non, aucune » est sous le pouce.
- **Obtenu** : le pied fixe les recouvre, sans rien qui invite à défiler.

| Écran | Lisibles sur 5, accueil | Lisibles sur 5, réglages |
|---|---|---|
| 360 × 740 | 3 (la 4e rognée d'environ 7 px, encore lisible ; la mention adultes cachée) | 5 |
| 360 × 640 | 3 | 3 |
| 320 × 568 | 1 | 1 |
| 740 × 360 | 0 | 0 |

- **Captures** : `M-questionnaire-accueil-360x640.png`, `M-questionnaire-accueil-740x360.png`.
- **Tests** : `qualite-questionnaire` (7 échecs sur 8).

#### M4. Reprise d'une séance interrompue depuis longtemps

- **Propriétaire** : ecrans (`seanceDuJour.ts`, `repriseSure`).
- **Étapes** : laisser une séance inachevée dans la partie principale, revenir 40 jours plus tard, « Reprendre la séance », « Reprendre ».
- **Attendu** : R6 et section 3 du document de santé : pas de reprise à froid ; après 14 jours, volume réduit de 30 %.
- **Obtenu** : « Demi-squat » de la partie principale, volume d'origine, sans échauffement. Aucune limite d'âge n'est appliquée.
- **Capture** : `M-reprise-apres-40-jours-en-seance.png`.
- **Test** : `qualite-temps`, « M · ».

### Mineurs

| N° | Propriétaire | Étapes | Attendu | Obtenu | Capture (`.png`) et test |
|---|---|---|---|---|---|
| m1 | designer-ui-ux, ecrans | Exercices, « Filtrer », bouton retour | La fenêtre se ferme | On quitte Exercices pour « Aujourd'hui » | `M-filtres-retour` ; `qualite-retour` |
| m2 | ecrans, designer-ui-ux | Réglages, « Tout effacer », « Enregistrer une copie d'abord » avec une erreur de stockage simulée ; ou copie ratée dans Réglages puis ouverture de « Tout effacer » | Un titre qui dit que la copie a échoué | « Rien n'a été effacé », y compris à l'ouverture, sans aucun effacement tenté | `M-copie-ratee-rien-n-a-ete-efface` ; `qualite-pannes` (2) |
| m3 | lecteur-seance, donnees-suivi | Même séance dans deux onglets ; la finir et noter « Bien » dans A, puis « Quitter » dans B | Elle reste terminée | Devient abandonnée, ressenti effacé | `m-seance-terminee-devenue-abandonnee` ; `qualite-onglets` |
| m4 | ecrans (`Fin.tsx`) | Commencer un dimanche à 23 h 58, finir lundi à 0 h 05 | Le bilan compte la semaine de la séance | « Bien joué. 0 séance sur 3 cette semaine. » | `m-bilan-apres-minuit-zero-seance` ; `qualite-temps` |
| m5 | ecrans (`Fiche.tsx`) | Signaler une gêne sur Demi-squat, ouvrir sa fiche | « Pas dans tes séances » (R8, 14 jours) | Aucune mention | `m-fiche-exercice-signale` ; `qualite-securite` |
| m6 | ecrans, designer-ui-ux | Double appui sur « Terminer » du bilan | « Aujourd'hui » | Le second appui touche la barre d'onglets : « Suivi » | `m-double-appui-terminer-suivi` ; `qualite-retour` |
| m7 | lecteur-seance | « J'ai mal », « Genou », double appui sur « Faire un autre exercice » | La séance reste en pause | Le second appui touche « Reprendre » : l'exercice démarre juste après une douleur | `m-double-appui-autre-exercice-sans-pause` ; `qualite-retour` |
| m8 | socle-livraison (`index.html`) | Premier lancement, réseau coupé avant le chargement du script | Un message et comment réessayer | Écran jaune vide | `m-premier-lancement-reseau-coupe` ; `qualite-pannes` |
| m9 | ecrans | Passer d'un onglet à l'autre, lire le titre de la page | Un titre par écran (WCAG 2.4.2) | Toujours « FitMaker » | sans image ; `qualite-clavier` |
| m10 | ecrans | Au clavier, ouvrir une fiche depuis Exercices | Le focus va dans la fiche | Focus perdu sur le corps de page | sans image ; `qualite-clavier` |
| m11 | designer-ui-ux | Téléphone couché 740 × 360, texte à 200 %, écran de repos quand l'écran ne peut pas rester allumé | Message entier (WCAG 1.4.4) | Coupé à droite : « Impossibl » | `m-texte200-paysage-repos` ; `qualite-affichage` |
| m12 | designer-ui-ux | En séance, ouvrir « J'ai mal » ou « Quitter » | Cibles de 72 px (DESIGN_BRIEF, section 3) | Boutons de 60 px de haut | `m-fenetre-gene-boutons-60px` ; `qualite-affichage` (2) |
| m13 | contenu-exercices | Fiche « Balancé de jambe au mur » | Mur sur le côté, jambe libre devant et derrière | Dessin face au mur, le pied touche le mur au balancé avant | capture remplacée, voir la seconde passe ; contrôle visuel |
| m14 | designer-ui-ux (`Reprise.tsx`) | Reprise avec un exercice fait, lecteur d'écran | « 1 exercice fait sur 12 » | « 1 exercices faits sur 12 » (texte caché) | sans image ; `qualite-clavier` |
| m15 | donnees-suivi (`erreurs.ts`, `fichier.ts`) | Stockage refusé | La même apostrophe que le reste (’) | Apostrophe droite (') | `m-apostrophes-droites-message` ; `qualite-pannes` |

### Résultats par parcours

Publics : reprise (10 min, sans matériel), régulier (20 min, tapis, chaise, haltères, sauts), contraint (15 min, genou et dos, sans saut). Test `qualite-publics`, P1 à P7 à la suite : les trois passent.

| Parcours | Reprise | Régulier | Contraint | Défauts hors parcours normal |
|---|---|---|---|---|
| P1 Accueil | conforme | conforme | conforme | M3 |
| P2 Aujourd'hui | conforme | conforme | conforme | B1 |
| P3 Séance guidée | conforme | conforme | conforme | B1, M1, M2, M4, m7, m11, m12, m13 |
| P4 Fin | conforme | conforme | conforme | m3, m4, m6 |
| P5 Exercices | conforme | conforme | conforme | m1, m5, m13 |
| P6 Suivi | conforme | conforme | conforme | aucun |
| P7 Réglages | conforme | conforme | conforme | m2, M1 |

### Exigences (PRODUIT, section 4)

| Exigence | Résultat |
|---|---|
| Hors ligne après la première visite | **Conforme** : tous les écrans, polices, séance, et juste après une mise à jour. Avant la fin de la première visite : m8 |
| Téléphone d'abord, tablette, ordinateur, portrait et paysage | **Défaut** : M3, m11. Rien d'autre à 320 × 568, 740 × 360, 768 × 1024, 1280 × 800 |
| WCAG 2.2 AA, contrôle automatique | **Conforme** : axe (règles A et AA), 20 écrans, deux thèmes, clair et sombre, aucune violation |
| Clavier | **Conforme** de la première question au bilan ; m10 |
| Lecteur d'écran | **Défaut** : m9, m10, m14. Usage réel : non vérifiable ici |
| `prefers-reduced-motion` | **Conforme** : aucun dessin ni animation ne bouge |
| Information jamais portée par la couleur ou le son seuls | **Conforme** (états titrés, repères visibles) ; voir « À trancher », point 1 |
| Texte à 200 % | **Défaut** : m11 |
| Lighthouse mobile, performance ≥ 90 et accessibilité ≥ 95 | **Conforme** : 92 à 93, et 100 (détail plus bas) |
| Vie privée | **Conforme** : aucune requête vers un autre domaine (service worker compris), aucune violation de la politique de `netlify.toml` rejouée en local |

### DESIGN_BRIEF, sections 3 et 4

| Point | Résultat |
|---|---|
| Lisible à 2 mètres | Non vérifiable ici |
| Cibles de 48 px partout | Conforme |
| Cibles de 72 px en séance | Défaut : m12 (les écrans de séance sont conformes, pas leurs fenêtres) |
| Effort, repos, pause distincts sans la couleur | Conforme (contrôle visuel) |
| Pause d'un geste | Conforme |
| Quitter demande une confirmation | Conforme avec la croix et Échap ; contourné par le bouton retour (M2) |
| À éviter : cliché du genre, corps « parfaits », vocabulaire guerrier, badges, emojis, animation permanente | Conforme |

### Règles R1 à R8, à l'écran

| Règle | Résultat |
|---|---|
| R1 zones sensibles | Conforme à la proposition, à l'import, avec une seule fenêtre ; **défaut B1** |
| R2 sans saut, R4 matériel, R7 mouvements | Conforme (trois publics) |
| R3 niveau | Conforme, y compris niveau abaissé avec séance interrompue |
| R5 avis conseillé | Conforme à la proposition (10 et 30 min) ; **défaut B1** en séance rechargée |
| R6 échauffement et retour au calme | Conforme : 134 s et 86 s (10 min), 316 s et 186 s (30 min). **Défaut M4** à la reprise |
| R8 gênes | Conforme : une gêne écarte l'exercice, deux écartent la zone et proposent de la déclarer, après rechargement et import. Fiche : m5 |

### Autres situations éprouvées, conformes

- Stockage entièrement refusé (message clair, « Réessayer », Exercices accessible), `localStorage` seul refusé, quota plein à la fin de l'accueil, effacement raté.
- Mise à jour du service worker publiée en pleine séance : rien n'est coupé ni rechargé ; la version suivante s'ouvre au rechargement, données gardées, hors ligne compris (4 tests). Depuis l'ancienne version `d915fdf`, essai manuel fait deux fois : reprise en pause, sans erreur.
- Horloge reculée d'une heure en séance ou d'un mois, application restée ouverte jusqu'au lendemain, fuseaux de Tahiti et Kiritimati, semaine du changement d'heure.
- Double appui sur « Commencer », « Fermer », « Quitter » ; retour puis suivant après le bilan ; retour avec les fenêtres de Réglages et la confirmation d'import.
- Second onglet qui lance une autre séance : gênes et minutes de la première gardées.
- Douleurs successives avec rechargement entre les deux : aucune des zones ne revient.

### Textes

Les 68 exercices et leurs dessins, puis les écrans : pas de faute d'orthographe relevée, tutoiement constant, aucune promesse de résultat, rien sur le poids, les calories ou la comparaison, aucune semaine manquée reprochée ; le repère de l'OMS est présenté comme un repère. Réserves : m13, m14, m15.

### Performance (version de production, serveur local)

Lighthouse 12.8.2, mobile simulé, lancé hors du dépôt. Première visite (question 1), trois passages :

| Performance | Accessibilité | Bonnes pratiques | FCP | LCP | TBT | CLS | Speed Index | Poids transféré |
|---|---|---|---|---|---|---|---|---|
| 93, 92, 92 | 100 | 100 | 2,5 à 2,7 s | 2,6 à 2,7 s | 40 à 90 ms | 0 | 2,5 à 2,7 s | 299 Kio |

Avec un profil et le service worker déjà en place (un passage, non comparable à une première visite) : Aujourd'hui, Suivi et Réglages 100, Exercices 99 ; accessibilité 100.

Construction : script de 641 Ko (195 Ko compressé), styles 46 Ko (9 Ko), deux polices de 40 Ko, 863 Kio mis en cache. La marge sur le seuil de 90 est faible et Vite signale le script au-delà de 500 Ko.

### À confirmer (pas des défauts à ce jour)

- Un rechargement quelques millisecondes après « Faire un autre exercice » peut perdre la gêne (5 fois sur 60 en automatique ; aucune fois sur 30 en attendant l'écriture). Hors d'atteinte d'une personne ; non essayé sur un téléphone lent ou fermé par le système.

### À trancher (orchestrateur)

1. En séance, l'écran montre une consigne à la fois, qui change à chaque série et à mi-temps. Avec une seule série, la troisième et la quatrième ne sont que dites par la voix (et écrites sur la fiche).
2. Une séance dont on a tout passé affiche « Séance terminée. Bien joué. » avec « 0 exercice ».
3. Texte à 200 %, le message de séance passe en partie sous les boutons fixes (il reste accessible en défilant). À 320 × 568, « Reprendre la séance » est sous la ligne de flottaison.

### Non vérifiable ici

- Téléphone réel, Android et iOS (Safari n'a pas été essayé) : sons, voix, vibrations, maintien de l'écran allumé, installation, encoches.
- Lecteur d'écran réel ; lisibilité à 2 mètres, essoufflé.
- Le critère « première séance en moins de 2 minutes » avec une vraie personne (9 appuis mesurés).
- En-têtes réellement servis par Netlify.
- Validation du catalogue et du document de santé par un professionnel (SANTE_SECURITE, section 6).

### Corrections apportées aux épreuves

Des erreurs des tests eux-mêmes ont été corrigées, sans toucher à ce qu'ils exigent : heures sans fuseau (un test de minuit passait à tort), attente du focus et de la séance avant de taper au clavier, attente de l'écriture de la gêne avant de recharger, attente de la fin des glissements avant de mesurer les fenêtres. Les nombres au-dessus des barres du Suivi, signalés comme débordant à 200 %, ne recouvrent rien : ils sont exclus de la mesure après contrôle visuel.

## Après la seconde passe (orchestrateur)

- Corrigés : M4 (pause restée à l'écran), m8 (aucun script reçu), n1, n2, n3. Une séance entièrement passée ne compte plus dans la semaine.
- Dernier passage complet (`cac6a00`) : 277 parcours réussis sur 278. L'échec (« texte200 : zones ») venait de l'épreuve, qui jugeait la fenêtre pendant son ouverture ; avec une attente, même exigence, 120 réussites sur 120. `npm run verif` : 1035 tests réussis.
- Site d'essai mis à jour le 29 décembre 2026. Rejoués en ligne : séance complète, hors ligne, B1 (a), M1 (effacement), M2 (« J'ai mal »).
- Toujours ouvert : un échec isolé de `seance.spec.ts` (« la séance reprend où elle en était »), jamais reproduit, cause inconnue.
- Lighthouse n'a pas été relancé après ces dernières corrections.
