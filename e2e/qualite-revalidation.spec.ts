/**
 * La séance revérifiée au retour sur la fenêtre (B1) et la limite d'une heure (M4), écran de séance
 * ouvert : ni faux rejet ni perte de gêne, mais un vrai rejet quand il le faut.
 */
import { expect, test, type Page } from '@playwright/test';
import { CATALOGUE } from '../src/contenu';
import type { EtatLecteur, Exercice, SeanceRealisee, ZoneSensible } from '../src/contrats';
import {
  PROFIL, bouton, commencer, deposer, figer, installerHorloge, ligneProfil, lire, onglet, ouvrir, passerTout, preuve,
  titre, toucher,
} from './aide';

test.beforeEach(async ({ page }) => {
  await installerHorloge(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

const ECARTEE = 'Ta séance a changé : l’ancienne ne correspond plus à tes réglages.';
const ANCIENNE = 'Ta séance interrompue date d’un moment : mieux vaut repartir avec un échauffement.';
const GARDEE = 'Ce que tu as fait reste dans ton suivi.';

const parNom = new Map(CATALOGUE.map((e) => [e.nom, e]));
const h1 = async (page: Page) => (await page.getByRole('heading', { level: 1 }).innerText()).trim();
const enSeance = (page: Page) => bouton(page, 'Quitter la séance');

/** Laisse aux lectures lancées par l'écran le temps d'aboutir : les nôtres passent après elles. */
async function apresLectures(page: Page) {
  for (let i = 0; i < 6; i++) await lire(page, 'enCours');
}

async function visibilite(page: Page, etat: 'hidden' | 'visible') {
  await page.evaluate((v) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v });
    document.dispatchEvent(new Event('visibilitychange'));
  }, etat);
}

/** La personne change de fenêtre puis revient. */
async function revenirSurLaFenetre(page: Page) {
  await visibilite(page, 'hidden');
  await visibilite(page, 'visible');
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await apresLectures(page);
}

async function demarrer(page: Page, profil = PROFIL) {
  await ouvrir(page, '/', [], profil);
  await figer(page);
  await commencer(page);
  await toucher(page, 'Passer');
  await page.clock.runFor(8000);
}

async function signaler(page: Page, zone: string) {
  await toucher(page, 'J’ai mal');
  await page.getByRole('dialog').getByRole('button', { name: zone, exact: true }).click();
  await bouton(page, 'Faire un autre exercice').click();
}

/** Passe jusqu'à un effort de la partie principale. */
async function jusquAuPrincipal(page: Page) {
  for (let i = 0; i < 12; i++) {
    const [etat] = await lire<EtatLecteur>(page, 'enCours');
    const etape = etat!.seance.etapes[etat!.indexEtape]!;
    if (etape.type === 'exercice' && etape.phase === 'principal') return;
    await toucher(page, 'Passer');
    await apresLectures(page);
  }
  throw new Error('partie principale jamais atteinte');
}

const genes = async (page: Page) => (await lire<SeanceRealisee>(page, 'seances'))[0]?.genes.map((g) => g.zone) ?? [];

/* ───── Pas de faux rejet ───── */

test('après une gêne et un remplacement : la séance reste, la gêne aussi', async ({ page }) => {
  await demarrer(page);
  await signaler(page, 'Genou');
  await expect(page.getByRole('heading', { level: 1, name: 'Pause' })).toBeVisible();
  await expect.poll(() => genes(page)).toEqual(['genou']);
  await revenirSurLaFenetre(page);
  await expect(enSeance(page)).toBeVisible();
  await toucher(page, 'Reprendre');
  await revenirSurLaFenetre(page);
  await expect(enSeance(page)).toBeVisible();
  await passerTout(page);
  await titre(page, 'Séance terminée');
  expect(await genes(page)).toEqual(['genou']);
});

test('après « Trop dur » plusieurs fois : la séance reste', async ({ page }) => {
  await demarrer(page, { ...PROFIL, niveau: 3, sansSaut: false, objectif: 'cardio' });
  for (let i = 0; i < 4; i++) {
    await toucher(page, 'Passer');
    await toucher(page, 'Trop dur');
    await revenirSurLaFenetre(page);
    await expect(enSeance(page)).toBeVisible();
  }
});

test('après une séance écourtée vers le retour au calme : elle reste, les gênes aussi', async ({ page }) => {
  await demarrer(page, { ...PROFIL, zonesSensibles: ['epaule', 'dos'] });
  const calme = bouton(page, 'Passer au retour au calme');
  const signalees: string[] = [];
  for (const zone of ['Genou', 'Hanche', 'Cheville', 'Poignet']) {
    await signaler(page, zone);
    signalees.push(zone);
    await expect(calme.or(page.getByRole('heading', { level: 1, name: 'Pause' })).first()).toBeVisible();
    if (await calme.isVisible()) break;
    await toucher(page, 'Reprendre');
    await toucher(page, 'Passer');
  }
  await expect(calme, `aucune impasse après ${signalees.join(', ')}`).toBeVisible();
  await page.clock.runFor(700);
  await calme.click();
  await expect.poll(async () => (await genes(page)).length).toBe(signalees.length);
  await revenirSurLaFenetre(page);
  await expect(enSeance(page)).toBeVisible();
  await expect(page.getByText(ECARTEE)).toBeHidden();
  await toucher(page, 'Reprendre');
  await passerTout(page);
  await titre(page, /Séance terminée|C’est noté/);
  expect((await genes(page)).length).toBe(signalees.length);
});

test('une zone déclarée ailleurs que la suite ne charge pas : la séance reste', async ({ page }) => {
  await demarrer(page);
  const zones = ['nuque', 'poignet', 'epaule', 'cheville', 'dos', 'genou', 'hanche'] as const;
  let libre: ZoneSensible | undefined;
  for (let i = 0; i < 20 && !libre; i++) {
    await toucher(page, 'Passer');
    await apresLectures(page);
    const [etat] = await lire<EtatLecteur>(page, 'enCours');
    const restantes = new Set(etat!.seance.etapes.slice(etat!.indexEtape).flatMap((e) =>
      e.type === 'exercice' ? CATALOGUE.find((c) => c.id === e.exerciceId)!.zonesSollicitees : []));
    libre = zones.find((z) => !restantes.has(z));
  }
  expect(libre, 'il reste toujours une zone que la fin de séance ne charge pas').toBeTruthy();
  await deposer(page, [ligneProfil({ ...PROFIL, zonesSensibles: [libre!] })]);
  await revenirSurLaFenetre(page);
  await expect(enSeance(page)).toBeVisible();
});

/* ───── Vrai rejet ───── */

for (const [nom, retour] of [
  ['retour sur la fenêtre', revenirSurLaFenetre],
  ['prise de focus seule (fenêtres côte à côte)', async (page: Page) => {
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await apresLectures(page);
  }],
] as const) {
  test(`zone déclarée dans un autre onglet pendant la séance, ${nom} : la séance s’arrête`, async ({ page, context }) => {
    await demarrer(page);
    const [etat] = await lire<EtatLecteur>(page, 'enCours');
    const exercices = etat!.seance.etapes.slice(etat!.indexEtape).flatMap((e) =>
      e.type === 'exercice' ? [CATALOGUE.find((c) => c.id === e.exerciceId)!] : []);
    const zone: ZoneSensible = exercices.at(-4)!.zonesSollicitees[0] ?? 'hanche';
    const autre = await context.newPage();
    await autre.goto('/');
    await deposer(autre, [ligneProfil({ ...PROFIL, zonesSensibles: [zone] })]);
    await autre.close();

    await retour(page);
    await expect(page.getByText(ECARTEE)).toBeVisible();
    await expect(page.getByText(GARDEE)).toBeVisible();
    await expect(enSeance(page)).toBeHidden();
    // Le lecteur fermé n'écrit plus rien.
    await page.clock.runFor(5000);
    await apresLectures(page);
    expect(await lire(page, 'enCours')).toEqual([]);
    const [gardee] = await lire<SeanceRealisee>(page, 'seances');
    expect(gardee!.actifSecondes).toBeGreaterThan(0);
    const programme = await page.locator('main li').allInnerTexts();
    expect(programme.map((l) => parNom.get(l.split('\n')[0]!.trim())!).filter((e: Exercice) =>
      e.zonesSollicitees.includes(zone))).toEqual([]);
  });
}

/* ───── Une heure ───── */

async function absence(page: Page, minutes: number) {
  await visibilite(page, 'hidden');
  await page.clock.fastForward(minutes * 60_000);
  await visibilite(page, 'visible');
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await apresLectures(page);
}

test('écran masqué 59 minutes en pleine séance : elle reste', async ({ page }) => {
  await demarrer(page);
  const nom = await h1(page);
  await absence(page, 59);
  await expect(enSeance(page)).toBeVisible();
  await toucher(page, 'Reprendre');
  expect(await h1(page)).toBe(nom);
});

test('écran masqué 61 minutes en pleine séance : arrêt expliqué, fait gardé, nouvelle séance possible', async ({ page }) => {
  await demarrer(page);
  await absence(page, 61);
  await expect(page.getByText(ANCIENNE)).toBeVisible();
  await expect(page.getByText(GARDEE)).toBeVisible();
  await preuve(page, 'M4-ecran-masque-61-minutes');
  expect(await lire(page, 'enCours')).toEqual([]);
  const [gardee] = await lire<SeanceRealisee>(page, 'seances');
  expect(gardee!.statut).toBe('abandonnee');
  expect(gardee!.actifSecondes).toBeGreaterThan(0);
  expect(gardee!.resultats.length).toBeGreaterThan(0);
  await commencer(page);
  await titre(page, 'Prépare-toi');
  await toucher(page, 'Quitter la séance');
  await bouton(page, 'Quitter').click();
  await titre(page, 'C’est noté');
  expect(await lire(page, 'seances')).toHaveLength(2);
  await bouton(page, 'Terminer').click();
  await page.clock.runFor(700);
  await onglet(page, 'Suivi');
  await titre(page, 'Suivi');
});

test('M4 · pause laissée à l’écran 90 minutes : « Reprendre » ne repart pas à froid', async ({ page }) => {
  await demarrer(page);
  await jusquAuPrincipal(page);
  await toucher(page, 'Pause');
  const [avant] = await lire<EtatLecteur>(page, 'enCours');
  await page.clock.fastForward(90 * 60_000);
  await bouton(page, 'Reprendre').click();
  await page.clock.runFor(2000);
  await apresLectures(page);
  await preuve(page, 'M4-pause-90-minutes');
  const [apres] = await lire<EtatLecteur>(page, 'enCours');
  const repris = apres?.seance.id === avant!.seance.id && apres.statut === 'en_cours'
    && apres.indexEtape >= avant!.indexEtape;
  expect(repris, `reprise à l’étape ${apres?.indexEtape} après 90 minutes, sans échauffement`).toBe(false);
});

test('« On reprend ? » resté ouvert plus d’une heure : « Reprendre la séance » repart avec un échauffement', async ({ page }) => {
  await demarrer(page);
  await page.goBack();
  await titre(page, 'On reprend ?');
  await page.clock.fastForward(61 * 60_000);
  await bouton(page, 'Reprendre la séance').click();
  await expect(page.getByText(ANCIENNE)).toBeVisible();
  await expect(page.getByText(GARDEE)).toBeVisible();
  await expect(bouton(page, 'Commencer')).toBeVisible();
});
