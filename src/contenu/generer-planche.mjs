// Régénère src/contenu/planche.html : node src/contenu/generer-planche.mjs
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const ici = (chemin) => fileURLToPath(new globalThis.URL(chemin, import.meta.url));
const serveur = await createServer({
  root: ici('../..'),
  configFile: false,
  logLevel: 'error',
  appType: 'custom',
  // Noms de classes lisibles, les mêmes que dans la feuille recopiée.
  css: { modules: { generateScopedName: '[local]' } },
  server: { middlewareMode: true, hmr: false, ws: false },
});
try {
  const { CATALOGUE } = await serveur.ssrLoadModule('/src/contenu/index.ts');
  const { construirePlanche } = await serveur.ssrLoadModule('/src/contenu/planche.ts');
  const dessin = await readFile(ici('../ui/silhouette/Silhouette.module.css'), 'utf8');
  await writeFile(ici('planche.html'), construirePlanche(CATALOGUE, dessin));
} finally {
  await serveur.close();
}
