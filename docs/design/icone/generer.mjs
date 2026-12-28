// Icône de FitMaker, dessinée avec le personnage de l'application. À relancer s'il change :
// node docs/design/icone/generer.mjs
import { writeFile } from 'node:fs/promises';
import { fileURLToPath, URL } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const ici = (chemin) => fileURLToPath(new URL(chemin, import.meta.url));
const serveur = await createServer({
  root: ici('../../..'), configFile: false, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false },
});

// Couleurs du thème Gymnase (src/ui/variables.css).
const JAUNE = '#ffc21a';
const JAUNE_OMBRE = '#f0ae00';
const ENCRE = '#14213f';
const COULEURS = {
  peau: '#b9754a', peauLoin: '#8a5233', haut: '#ffffff', hautLoin: '#c3cbdd', semelle: '#ffffff', bas: '#3050c8', basLoin: '#1f3275',
  chaussure: '#ff5a3c', chaussureLoin: '#b83c27', cheveux: '#241a1c', oeil: '#1c1726', trait: 'none',
};
const CONTOUR = '#1c1726';

const COTE = 512;
/** `taille` : hauteur du personnage. `rayon` : coins. */
function dessiner(pieces, { taille, sol, rayon }) {
  // Encombrement de la pose dans le repère 100 × 100, liseré compris.
  const [x0, x1, y0] = [19, 80, 30];
  const e = taille / (92 - y0);
  const dx = COTE / 2 - ((x0 + x1) / 2) * e;
  const corps = pieces.filter((p) => p.matiere !== 'chignon');
  const lisere = corps.filter((p) => !['trait', 'oeil'].includes(p.matiere)).map((p) => p.d).join('');
  const formes = corps
    .map((p) => {
      const trait = p.matiere === 'oeil' ? '' : ` stroke="${CONTOUR}" stroke-width="${p.matiere === 'trait' ? 0.9 : 1.8}"`;
      return `<path fill="${COULEURS[p.matiere]}"${trait} d="${p.d}"/>`;
    })
    .join('');
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${COTE} ${COTE}">` +
    `<clipPath id="c"><rect width="${COTE}" height="${COTE}" rx="${rayon}"/></clipPath><g clip-path="url(#c)">` +
    `<path fill="${JAUNE}" d="M0 0h${COTE}v${COTE}H0z"/>` +
    // La ligne de sol de la séance : la part restante en encre.
    `<path fill="${JAUNE_OMBRE}" d="M0 ${sol}h${COTE}v${COTE - sol}H0z"/><path fill="${ENCRE}" d="M0 ${sol}h${COTE * 0.68}v${COTE - sol}H0z"/>` +
    `<g transform="translate(${dx.toFixed(1)} ${(sol - 92 * e).toFixed(1)}) scale(${e.toFixed(3)})" stroke-linejoin="round" stroke-linecap="round" paint-order="stroke">` +
    `<path fill="#fff" stroke="#fff" stroke-width="4.6" d="${lisere}"/>${formes}</g></g></svg>\n`
  );
}

try {
  const { PICTO_RENFORCEMENT } = await serveur.ssrLoadModule('/src/ui/pictogrammes.ts');
  const { habiller } = await serveur.ssrLoadModule('/src/ui/silhouette/personnage.ts');
  const pieces = habiller(PICTO_RENFORCEMENT.images[1].pose, 'profil');
  const normale = dessiner(pieces, { taille: 384, sol: 440, rayon: 96 });
  const carree = dessiner(pieces, { taille: 384, sol: 440, rayon: 0 });
  // Masquable : tout ce qui compte tient dans le cercle central de 80 %.
  const masquable = dessiner(pieces, { taille: 320, sol: 402, rayon: 0 });
  await writeFile(ici('icone.svg'), normale);
  await writeFile(ici('icone-maskable.svg'), masquable);

  const navigateur = await chromium.launch();
  const page = await navigateur.newPage();
  for (const [nom, svg, cote] of [
    ['icone-192.png', normale, 192], ['icone-512.png', normale, 512],
    ['icone-maskable-192.png', masquable, 192], ['icone-maskable-512.png', masquable, 512],
    ['apple-touch-icon.png', carree, 180],
  ]) {
    await page.setViewportSize({ width: cote, height: cote });
    await page.setContent(`<style>body{margin:0}svg{display:block;width:100vw}</style>${svg}`);
    await page.screenshot({ path: ici(nom), omitBackground: true });
  }
  await navigateur.close();
} finally {
  await serveur.close();
}
