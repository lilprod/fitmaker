# FitMaker

Application web installable pour faire du sport à la maison, avec des séances guidées et adaptées à chacun.

**État : socle en place.** Le projet se lance, se teste et se construit ; les fonctionnalités restent à développer.

## Démarrer

Il faut Node.js 22 (22.22.2 au minimum).

```bash
npm ci
npx playwright install chromium   # une fois, pour les tests de parcours
npm run dev
```

| Commande | Effet |
|---|---|
| `npm run dev` | Application locale |
| `npm run verif` | Types, lint et tests unitaires |
| `npm run build` | Version de production dans `dist/` |
| `npm run e2e` | Construit l'application puis lance les parcours Playwright |

Tests unitaires : `*.test.ts` s'exécute sans DOM, `*.test.tsx` avec jsdom. `src/exemples/` contient des données factices, réservées au développement.

## Documents

| Pour | Lire |
|---|---|
| Lancer le développement | [docs/PROMPT_MAITRE.md](docs/PROMPT_MAITRE.md) |
| Comprendre le produit | [docs/PRODUIT.md](docs/PRODUIT.md) |
| Voir les mini-projets, modèles et phases | [docs/ORCHESTRATION.md](docs/ORCHESTRATION.md) |
| Connaître les règles de sécurité | [docs/SANTE_SECURITE.md](docs/SANTE_SECURITE.md) |
| Consulter le contrat de chaque agent | [.claude/agents/](.claude/agents/) |

FitMaker ne remplace pas l'avis d'un professionnel de santé.
