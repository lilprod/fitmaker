/**
 * Mise à jour automatique du service worker. Un petit serveur sert la version construite (A), puis,
 * sur ordre, une version B qui n'en diffère que par le nom et une marque de son script principal.
 */
import { createServer, type Server } from 'node:http';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
import type { AddressInfo } from 'node:net';
import { expect, test, type Page } from '@playwright/test';
import type { SeanceRealisee } from '../src/contrats';
import {
  PROFIL, bouton, commencer, deposer, figer, installerHorloge, ligneProfil, lire, titre, toucher,
} from './aide';

const TYPES: Record<string, string> = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json',
};

function lireDossier(racine: string, sous = ''): Map<string, Buffer> {
  const fichiers = new Map<string, Buffer>();
  for (const nom of readdirSync(join(racine, sous))) {
    const chemin = join(sous, nom);
    if (statSync(join(racine, chemin)).isDirectory()) {
      for (const [k, v] of lireDossier(racine, chemin)) fichiers.set(k, v);
    } else fichiers.set(`/${chemin}`, readFileSync(join(racine, chemin)));
  }
  return fichiers;
}

function versionSuivante(a: Map<string, Buffer>): Map<string, Buffer> {
  const script = [...a.keys()].find((k) => /^\/assets\/index-.*\.js$/.test(k))!;
  const b = new Map(a);
  const nouveau = '/assets/index-versionB.js';
  b.delete(script);
  b.set(nouveau, Buffer.from(`${a.get(script)!.toString()}\n;window.versionB=true;`));
  const texte = (k: string) => a.get(k)!.toString();
  b.set('/index.html', Buffer.from(texte('/index.html').replace(script, nouveau)));
  b.set('/sw.js', Buffer.from(
    texte('/sw.js')
      .replace(script.slice(1), nouveau.slice(1))
      .replace(/(url:"index\.html",revision:")[^"]+/, '$1versionB'),
  ));
  return b;
}

async function servir() {
  const a = lireDossier('dist');
  let fichiers = a;
  const serveur: Server = createServer((requete, reponse) => {
    const chemin = new URL(requete.url!, 'http://x').pathname;
    const cle = fichiers.has(chemin) ? chemin : extname(chemin) ? null : '/index.html';
    if (cle === null) return void reponse.writeHead(404).end();
    reponse.writeHead(200, { 'content-type': TYPES[extname(cle)] ?? 'application/octet-stream', 'cache-control': 'no-cache' });
    reponse.end(fichiers.get(cle));
  });
  await new Promise<void>((ok) => serveur.listen(0, 'localhost', ok));
  return {
    base: `http://localhost:${(serveur.address() as AddressInfo).port}`,
    publier: () => void (fichiers = versionSuivante(a)),
    arreter: () => new Promise<void>((ok) => { serveur.closeAllConnections(); serveur.close(() => ok()); }),
  };
}

const estB = (page: Page) => page.evaluate(() => (window as unknown as { versionB?: boolean }).versionB === true);

/** Cherche la mise à jour et attend que le nouveau service worker ait pris la main. */
const mettreAJour = (page: Page) =>
  page.evaluate(async () => {
    const enregistrement = await navigator.serviceWorker.getRegistration();
    const repris = new Promise((ok) => navigator.serviceWorker.addEventListener('controllerchange', ok, { once: true }));
    await enregistrement!.update();
    await repris;
  });

let serveur: Awaited<ReturnType<typeof servir>>;
test.beforeEach(async ({ page }) => {
  serveur = await servir();
  await installerHorloge(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
});
test.afterEach(() => serveur.arreter());

/** Inscrit la personne, attend le service worker, puis recharge pour qu’il contrôle la page. */
async function premiereVisite(page: Page) {
  await page.goto(serveur.base);
  await expect(page.getByText('Question 1 sur 8')).toBeVisible();
  await deposer(page, [ligneProfil(PROFIL)]);
  await page.goto(serveur.base);
  await expect(bouton(page, 'Commencer')).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await expect(bouton(page, 'Commencer')).toBeVisible();
}

test('une version publiée pendant la séance ne recharge ni ne coupe rien, et sert à l’ouverture suivante', async ({ page }) => {
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  await premiereVisite(page);
  await figer(page);
  await commencer(page);
  await toucher(page, 'Passer');
  const nom = await page.getByRole('heading', { level: 1 }).innerText();
  await page.evaluate(() => ((window as unknown as { temoin: boolean }).temoin = true));

  serveur.publier();
  await mettreAJour(page);
  await page.clock.runFor(3000);
  expect(await page.evaluate(() => (window as unknown as { temoin?: boolean }).temoin), 'page rechargée').toBe(true);
  await titre(page, nom);
  await toucher(page, 'Quitter la séance');
  await bouton(page, 'Quitter').click();
  await titre(page, 'C’est noté');
  expect(erreurs).toEqual([]);

  await page.reload();
  await titre(page, 'C’est noté');
  expect(await estB(page)).toBe(true);
  expect(await lire<SeanceRealisee>(page, 'seances')).toHaveLength(1);
});

test('hors ligne juste après la mise à jour : la nouvelle version s’ouvre entière et la séance démarre', async ({ page, context }) => {
  await premiereVisite(page);

  serveur.publier();
  await mettreAJour(page);
  await serveur.arreter();
  await context.setOffline(true);
  await page.reload();
  await expect(bouton(page, 'Commencer')).toBeVisible();
  expect(await estB(page)).toBe(true);
  await commencer(page);
  await context.setOffline(false);
  serveur = await servir();
});
