/** Planche de contrôle : tous les exercices, toutes leurs poses, dessinées comme dans l'application. */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Exercice } from '../contrats';
import { PosesCles } from '../ui/silhouette/Silhouette';

/** Couleurs du thème gymnase, recopiées : la planche s'ouvre seule, sans l'application. */
const COULEURS = `:root{--fond:#fff;--texte:#14213f;--voile:#dfe5f0;--contour:#1c1726;--lisere:#fff;--peau:#b9754a;--peau-loin:#8a5233;--cheveux:#241a1c;--haut:#fff;--haut-loin:#c3cbdd;--fleche:#d62b1a;--short:#3050c8;--short-loin:#1f3275;--chaussure:#ff5a3c;--chaussure-loin:#b83c27;--metal:#75809a;--metal-loin:#4c556b;--elastique:#19b394;--elastique-loin:#0f7a66;--chignon:none}`;

const MISE_EN_PAGE = `
body{margin:0;padding:16px;font:14px/1.4 system-ui,sans-serif;background:#eef1f6;color:#14213f}
h1{margin:0 0 4px}
article{background:#fff;border-radius:10px;padding:12px 16px;margin:12px 0;display:grid;grid-template-columns:minmax(200px,300px) 1fr;gap:16px}
h2{margin:0;font-size:18px}
p,ul{margin:4px 0}ul{padding-left:18px}
.meta{color:#4b5775;font-size:12px}
.dessins{height:220px}
.dessins svg{width:100%;height:100%}
@media (max-width:700px){article{grid-template-columns:1fr}}
`;

function fiche(exercice: Exercice): string {
  const { id, nom, animation, cible } = exercice;
  const dose = cible.type === 'duree' ? `${cible.secondes} s` : `${cible.nombre} répétitions`;
  const rendu = renderToStaticMarkup(createElement(PosesCles, { animation, nom }));
  // Seul le dessin est gardé : le titre est déjà sur la fiche.
  const dessin = /<svg[\s\S]*<\/svg>/.exec(rendu)?.[0] ?? '';
  return `<article id="${id}"><div><h2>${nom}</h2>
<p class="meta">${id} · ${exercice.mouvement} · ${exercice.phases.join(', ')} · niveau ${exercice.niveau} · ${dose}${exercice.unilateral ? ' par côté' : ''} · vue ${animation.vue}</p>
<p class="meta">Zones : ${exercice.zonesSollicitees.join(', ') || 'aucune'} · Matériel : ${exercice.materiel.join(', ') || 'aucun'} · ${exercice.impact === 'saut' ? 'avec saut' : 'sans saut'}</p>
<ul>${exercice.consignes.map((c) => `<li>${c}</li>`).join('')}</ul></div>
<div class="dessins">${dessin}</div></article>`;
}

/** `dessin` : la feuille de style du personnage (Silhouette.module.css). */
export function construirePlanche(catalogue: readonly Exercice[], dessin = ''): string {
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Planche des silhouettes</title>
<style>${COULEURS}${MISE_EN_PAGE}${dessin}</style>
</head>
<body>
<h1>Planche des silhouettes</h1>
<p>${catalogue.length} exercices, chaque pose dans l’ordre ; la flèche montre le mouvement. Non relu par un professionnel.</p>
${catalogue.map(fiche).join('\n')}
</body>
</html>
`;
}
