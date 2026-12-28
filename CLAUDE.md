# FitMaker

Application web installable (PWA), en français, pour faire du sport à la maison avec des séances guidées. **Finalité : aider chacun à bouger régulièrement et sans se blesser.**

## Règles communes
- Ne modifie que les dossiers de ta fiche. Problème ailleurs : signale-le.
- `src/contrats/index.ts` est gelé : tout changement passe par l'orchestrateur.
- Ne lis que les documents cités dans ta fiche.
- Pile : React, TypeScript strict, Vite, CSS Modules et variables CSS, Dexie (IndexedDB), Zod, React Router, vite-plugin-pwa, Vitest, Playwright. Nouvelle dépendance : la demander.
- Aucun serveur, aucun compte, aucun traceur, aucune ressource chargée depuis un autre domaine.
- Code et interface en français ; identifiants sans accent. L'interface tutoie.
- `src/moteur/` et `src/donnees/suivi.ts` sont purs : ni horloge, ni hasard, ni DOM ; tout arrive en paramètre.
- Détail mineur ambigu : le plus simple, et signale-le. Contrat, sécurité ou périmètre : arrête-toi et demande.
- Ne désactive jamais un test, n'invente jamais un résultat.
- Après chaque étape : `scripts/sauvegarde.sh "<agent> : <ce qui est fait>" <tes dossiers>`. Aucune autre commande Git qui écrit.

## Commandes (disponibles après la phase 0)
- `npm run dev` : application locale
- `npm run verif` : types, lint et tests unitaires ; doit passer avant chaque rapport
- `npm run e2e` : parcours Playwright
- `npm run build` : version de production

## Rapport final (25 lignes maximum, sans recopier de code)
1. Livré  2. Preuves : commandes et résultats réels  3. Non fait ou non vérifié  4. Problèmes hors périmètre  5. Décisions prises
