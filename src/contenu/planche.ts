/** Planche de contrôle : tous les exercices, toutes leurs poses, et la boucle animée. */
import type { Exercice } from '../contrats';
import { svgAnime, svgPose } from './rendu';

const STYLE = `
body{margin:0;padding:16px;font:14px/1.4 system-ui,sans-serif;background:#eef1f6;color:#101a38}
h1{margin:0 0 4px}
article{background:#fff;border-radius:10px;padding:12px 16px;margin:12px 0;display:grid;grid-template-columns:300px 1fr;gap:16px}
h2{margin:0;font-size:18px}
p,ul{margin:4px 0}ul{padding-left:18px}
.meta{color:#4b5775;font-size:12px}
.images{display:flex;gap:8px;align-items:end;flex-wrap:wrap}
figure{margin:0;text-align:center;font-size:12px;color:#4b5775}
svg{width:172px;height:150px;background:#f7f8fb;border-radius:6px;display:block}
.boucle svg{background:#fff6cc}
path{fill:none;stroke-linecap:round;stroke-linejoin:round}
.devant{stroke:#101a38}.derriere{stroke:#7f93d6}.fond{stroke:#f7f8fb}
.boucle .fond{stroke:#fff6cc}
.tete{fill:#101a38}
.sol{stroke:#c0392b;stroke-width:1}
`;

function fiche(exercice: Exercice): string {
  const { id, nom, animation, cible } = exercice;
  const dose =
    cible.type === 'duree' ? `${cible.secondes} s` : `${cible.nombre} répétitions`;
  const poses = animation.images
    .map(
      (im, i) =>
        `<figure>${svgPose(im.pose, animation.vue, `${nom}, image ${i + 1}`)}<figcaption>${i + 1} — ${im.dureeMs} ms</figcaption></figure>`,
    )
    .join('');
  return `<article id="${id}"><div><h2>${nom}</h2>
<p class="meta">${id} · ${exercice.mouvement} · ${exercice.phases.join(', ')} · niveau ${exercice.niveau} · ${dose}${exercice.unilateral ? ' par côté' : ''} · vue ${animation.vue}</p>
<p class="meta">Zones : ${exercice.zonesSollicitees.join(', ') || 'aucune'}</p>
<ul>${exercice.consignes.map((c) => `<li>${c}</li>`).join('')}</ul></div>
<div class="images">${poses}<figure class="boucle">${svgAnime(animation, nom)}<figcaption>en boucle</figcaption></figure></div></article>`;
}

export function construirePlanche(catalogue: readonly Exercice[]): string {
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Planche des silhouettes</title>
<style>${STYLE}</style>
</head>
<body>
<h1>Planche des silhouettes</h1>
<p>${catalogue.length} exercices. De profil, le côté droit est en foncé, le côté gauche en clair. Non relu par un professionnel.</p>
${catalogue.map(fiche).join('\n')}
</body>
</html>
`;
}
