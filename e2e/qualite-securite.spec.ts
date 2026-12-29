/**
 * Règles R1 à R8 contrôlées sur l'écran : ce que la personne voit réellement, après un changement
 * de réglage, un import, un rechargement ou des douleurs répétées.
 */
import { expect, test, type Page } from '@playwright/test';
import { CATALOGUE } from '../src/contenu';
import type { EtatLecteur, Exercice, Profil, SeanceRealisee, ZoneSensible } from '../src/contrats';
import { creerLecteur } from '../src/moteur';
import {
  DATE, PROFIL, RECENT, bouton, commencer, deposer, faite, figer, installerHorloge, ligneProfil, ligneSeance, lire, onglet,
  ouvrir, passerTout, preuve, seancePrevue, titre, toucher,
} from './aide';

test.beforeEach(async ({ page }) => {
  await installerHorloge(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

const parNom = new Map(CATALOGUE.map((e) => [e.nom, e]));
const fiches = (noms: Iterable<string>): Exercice[] =>
  [...noms].flatMap((n) => (parNom.has(n) ? [parNom.get(n)!] : []));

/** Les noms du programme affiché sur « Aujourd'hui ». */
async function auProgramme(page: Page): Promise<Exercice[]> {
  await expect(page.getByRole('heading', { name: 'Au programme' })).toBeVisible();
  const lignes = await page.locator('main li').allInnerTexts();
  return fiches(lignes.map((l) => l.split('\n')[0]!.trim()));
}

const chargeant = (liste: readonly Exercice[], zone: ZoneSensible) =>
  liste.filter((e) => e.zonesSollicitees.includes(zone)).map((e) => e.nom);

/** La zone la plus sollicitée par la séance du jour : celle qui rend le contrôle parlant. */
const ZONE: ZoneSensible = (() => {
  const exercices = seancePrevue().etapes.flatMap((e) =>
    e.type === 'exercice' && e.phase === 'principal' ? [CATALOGUE.find((c) => c.id === e.exerciceId)!] : []);
  const zones: ZoneSensible[] = ['genou', 'dos', 'epaule', 'hanche', 'poignet', 'cheville', 'nuque'];
  return zones.sort((a, b) => chargeant(exercices, b).length - chargeant(exercices, a).length)[0]!;
})();
const LIBELLE: Record<ZoneSensible, string> = {
  nuque: 'Nuque', epaule: 'Épaule', poignet: 'Poignet', dos: 'Dos', hanche: 'Hanche', genou: 'Genou',
  cheville: 'Cheville',
};

async function declarerZone(page: Page, zone: ZoneSensible) {
  await page.goto('/reglages');
  await bouton(page, /^Zones à ménager/).click();
  await page.getByRole('dialog').getByRole('checkbox', { name: LIBELLE[zone] }).click();
  await bouton(page, 'Garder ce choix').click();
  await expect(bouton(page, /^Zones à ménager/)).toContainText(LIBELLE[zone], { ignoreCase: true });
}

const ECARTEE = 'Ta séance a changé : l’ancienne ne correspond plus à tes réglages.';
const GARDEE = 'Ce que tu as fait reste dans ton suivi.';

/**
 * Retient chaque nom d'exercice montré, même un instant, à partir du chargement de la page.
 * `enSeance` : seulement tant que l'écran de séance est là.
 */
async function surveiller(page: Page, enSeance = false) {
  await page.addInitScript((seulementEnSeance) => {
    const vus = new Set<string>();
    const fenetre = window as unknown as { vus: Set<string>; seanceMontree: boolean };
    fenetre.vus = vus;
    new MutationObserver(() => {
      const seance = document.querySelector('[aria-label="Quitter la séance"]') !== null;
      if (seance) fenetre.seanceMontree = true;
      if (seulementEnSeance && !seance) return;
      for (const e of document.querySelectorAll<HTMLElement>('main h1, main b, main li, main figcaption, main [role="img"]')) {
        for (const ligne of (e.getAttribute('aria-label') ?? e.innerText ?? '').split('\n')) vus.add(ligne.trim());
      }
    }).observe(document, { childList: true, subtree: true, characterData: true });
  }, enSeance);
}
const montres = async (page: Page) =>
  fiches(await page.evaluate(() => [...(window as unknown as { vus: Set<string> }).vus]));
const seanceMontree = (page: Page) =>
  page.evaluate(() => (window as unknown as { seanceMontree?: boolean }).seanceMontree === true);

/** De retour sur « Aujourd'hui » : la nouvelle séance, jouée jusqu'au bout. */
async function nouvelleSeance(page: Page) {
  const programme = await auProgramme(page);
  expect(programme.length).toBeGreaterThan(0);
  await figer(page, `${DATE}T09:30:00`);
  await commencer(page);
  return { programme, jouee: fiches(await passerTout(page)) };
}

test('B1 · zone déclarée dans un second onglet : « Commencer » de l’onglet resté ouvert la respecte', async ({ page, context }) => {
  await surveiller(page, true);
  await ouvrir(page);
  expect(chargeant(await auProgramme(page), ZONE).length).toBeGreaterThan(0);

  const reglages = await context.newPage();
  await declarerZone(reglages, ZONE);

  await page.bringToFront();
  await figer(page);
  await bouton(page, 'Commencer').click();
  await expect(page.getByText(ECARTEE)).toBeVisible();
  await expect(page.locator('main')).not.toContainText(GARDEE);
  await preuve(page, 'B1-seance-apres-zone-declaree');
  expect(await seanceMontree(page), 'l’écran de séance ne doit pas s’ouvrir').toBe(false);
  const { programme, jouee } = await nouvelleSeance(page);
  expect(chargeant(programme, ZONE)).toEqual([]);
  expect(chargeant(jouee, ZONE)).toEqual([]);
  expect(chargeant(await montres(page), ZONE), 'exercice interdit montré en séance').toEqual([]);
});

/** Démarre la séance, va jusqu'à un effort qui charge la zone, et rend son nom. */
async function jusquALaZone(page: Page, zone: ZoneSensible) {
  await figer(page);
  await commencer(page);
  for (let i = 0; i < 40; i++) {
    const nom = (await page.getByRole('heading', { level: 1 }).innerText()).trim();
    if (parNom.get(nom)?.zonesSollicitees.includes(zone)) return nom;
    await toucher(page, 'Passer');
  }
  throw new Error('zone jamais chargée');
}

test('B1 · zone déclarée ailleurs pendant la séance, puis rechargement : la reprise la respecte', async ({ page, context }) => {
  await surveiller(page);
  await ouvrir(page);
  await jusquALaZone(page, ZONE);
  // Témoin : la surveillance voit bien l'exercice tant qu'il est permis.
  expect(chargeant(await montres(page), ZONE).length).toBeGreaterThan(0);

  const reglages = await context.newPage();
  await declarerZone(reglages, ZONE);
  await reglages.close();

  await page.reload();
  await expect(page.getByText(ECARTEE)).toBeVisible();
  await expect(page.getByText(GARDEE)).toBeVisible();
  await preuve(page, 'B1-reprise-apres-rechargement');
  await expect(bouton(page, 'Reprendre la séance')).toBeHidden();
  expect(await lire(page, 'seances')).toHaveLength(1);
  const { programme, jouee } = await nouvelleSeance(page);
  expect(chargeant(programme, ZONE)).toEqual([]);
  expect(chargeant(jouee, ZONE)).toEqual([]);
  expect(chargeant(await montres(page), ZONE), 'exercice interdit montré après le rechargement').toEqual([]);
});

test('B1 · avis médical devenu « conseillé » ailleurs, puis rechargement en séance : R5 s’applique', async ({ page, context }) => {
  const profil: Profil = { ...PROFIL, niveau: 2, sansSaut: false, objectif: 'cardio' };
  const exclu = (e: Exercice) => e.niveau > 1 || e.impact === 'saut';
  await surveiller(page);
  await ouvrir(page, '/', [], profil);
  await figer(page);
  await commencer(page);
  await toucher(page, 'Passer');
  await page.clock.runFor(2000);

  const reglages = await context.newPage();
  await reglages.goto('/reglages/securite?avis=');
  await bouton(reglages, 'Garder des séances douces').click();
  await titre(reglages, 'Réglages');
  await reglages.close();

  await page.reload();
  await expect(page.getByText(ECARTEE)).toBeVisible();
  await expect(bouton(page, 'Reprendre la séance')).toBeHidden();
  const { programme, jouee } = await nouvelleSeance(page);
  expect(programme.filter(exclu).map((e) => e.nom)).toEqual([]);
  expect(jouee.filter(exclu).map((e) => e.nom)).toEqual([]);
  expect((await montres(page)).filter(exclu).map((e) => e.nom), 'exercice interdit montré').toEqual([]);
});

for (const [nom, changement, interdit] of [
  ['zone ajoutée', { zonesSensibles: [ZONE] }, (e: Exercice) => e.zonesSollicitees.includes(ZONE)],
  ['avis conseillé', { avisMedical: 'conseille' }, (e: Exercice) => e.niveau > 1 || e.impact === 'saut'],
  ['niveau abaissé', { niveau: 1 }, (e: Exercice) => e.niveau > 1],
] as const) {
  test(`séance interrompue puis ${nom} : elle n’est pas proposée telle quelle`, async ({ page }) => {
    const profil: Profil = { ...PROFIL, niveau: 2 };
    const etat: EtatLecteur = {
      ...creerLecteur(seancePrevue(profil)), statut: 'pause', dernierTicMs: RECENT, actifMs: 20_000,
    };
    await ouvrir(page, '/', [['enCours', { cle: 'courant', valeur: etat }]], profil);
    await titre(page, 'On reprend ?');
    await deposer(page, [ligneProfil({ ...profil, ...changement } as Profil)]);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Au programme' })).toBeVisible();
    expect((await auProgramme(page)).filter(interdit).map((e) => e.nom)).toEqual([]);
  });
}

/* ───── Gênes ───── */

async function signalerEtArreter(page: Page, zone: ZoneSensible) {
  await bouton(page, 'J’ai mal').click();
  await page.getByRole('dialog').getByRole('button', { name: LIBELLE[zone], exact: true }).click();
  await bouton(page, 'Arrêter la séance').click();
  await titre(page, 'C’est noté');
  await bouton(page, 'Terminer').click();
  await titre(page, 'Aujourd’hui');
}

test('R8 à l’écran : une gêne écarte l’exercice, deux écartent la zone et proposent de la déclarer', async ({ page }) => {
  await ouvrir(page);
  const premier = await jusquALaZone(page, ZONE);
  await signalerEtArreter(page, ZONE);
  expect((await auProgramme(page)).map((e) => e.nom)).not.toContain(premier);
  await page.reload();
  expect((await auProgramme(page)).map((e) => e.nom)).not.toContain(premier);

  // Seconde gêne au même endroit, sur la séance suivante.
  await page.clock.resume();
  await expect(page.getByRole('heading', { name: 'Au programme' })).toBeVisible();
  if (!chargeant(await auProgramme(page), ZONE).length) await bouton(page, 'Une autre séance').click();
  const second = chargeant(await auProgramme(page), ZONE)[0];
  test.skip(!second, 'aucune séance suivante ne charge encore la zone');
  await figer(page, `${DATE}T09:30:00`);
  await commencer(page);
  for (let i = 0; i < 40; i++) {
    const nom = (await page.getByRole('heading', { level: 1 }).innerText()).trim();
    if (parNom.get(nom)?.zonesSollicitees.includes(ZONE)) break;
    await toucher(page, 'Passer');
  }
  await signalerEtArreter(page, ZONE);
  await expect(page.getByText(`${LIBELLE[ZONE]} : une zone à ménager`)).toBeVisible();
  expect(chargeant(await auProgramme(page), ZONE)).toEqual([]);
});

test('m · la fiche d’un exercice signalé douloureux dit qu’il n’est pas dans les séances', async ({ page }) => {
  const exercice = CATALOGUE.find((e) => e.id === 'demi-squat')!;
  const passee = faite('g1', DATE, { statut: 'abandonnee', genes: [{ zone: 'genou', exerciceId: exercice.id }] });
  await ouvrir(page, `/exercices/${exercice.id}`, [ligneSeance(passee, 1)]);
  await titre(page, exercice.nom);
  await preuve(page, 'm-fiche-exercice-signale');
  await expect(page.getByText('Pas dans tes séances')).toBeVisible();
});

test('import d’une sauvegarde avec deux gênes : la zone est écartée du programme', async ({ page }) => {
  await ouvrir(page, '/reglages');
  const passees = ['2026-12-20', '2026-12-22'].map((d) =>
    faite(`g-${d}`, d, { genes: [{ zone: ZONE, exerciceId: 'inconnu' }] }));
  await page.getByLabel('Fichier de sauvegarde').setInputFiles({
    name: 'copie.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({
      application: 'fitmaker', version: 1, profil: PROFIL,
      preferences: { theme: 'gymnase', apparence: 'systeme', sons: true, voix: true, vibrations: true },
      historique: passees, seanceEnCours: null,
    })),
  });
  await bouton(page, 'Importer et remplacer').click();
  await expect(page.getByText('Sauvegarde importée')).toBeVisible();
  await onglet(page, 'Aujourd’hui');
  expect(chargeant(await auProgramme(page), ZONE)).toEqual([]);
  expect(await lire(page, 'seances')).toHaveLength(2);
});

test('R5 à l’écran : avis conseillé, ni niveau 2 ni saut, quel que soit le profil', async ({ page }) => {
  await ouvrir(page, '/', [], { ...PROFIL, niveau: 3, sansSaut: false, objectif: 'cardio', avisMedical: 'conseille' });
  for (const minutes of [/^10/, /^30/]) {
    await bouton(page, 'Changer la durée').click();
    await page.getByRole('dialog').getByRole('button', { name: minutes }).click();
    await expect(page.getByRole('dialog')).toBeHidden();
    expect((await auProgramme(page)).filter((e) => e.niveau > 1 || e.impact === 'saut').map((e) => e.nom)).toEqual([]);
  }
});

test('zone ajoutée dans Réglages, même onglet : la proposition puis la séance interrompue en tiennent compte', async ({ page }) => {
  await ouvrir(page);
  await jusquALaZone(page, ZONE);
  await page.goBack();
  await titre(page, 'On reprend ?');
  await onglet(page, 'Réglages');
  await bouton(page, /^Zones à ménager/).click();
  await page.getByRole('dialog').getByRole('checkbox', { name: LIBELLE[ZONE] }).click();
  await bouton(page, 'Garder ce choix').click();
  await onglet(page, 'Aujourd’hui');
  await expect(page.getByText('ne correspond plus à tes réglages')).toBeVisible();
  expect(chargeant(await auProgramme(page), ZONE)).toEqual([]);
});

test('douleurs successives, rechargement entre les deux : aucune des zones ne revient', async ({ page }) => {
  await ouvrir(page);
  await figer(page);
  await commencer(page);
  await toucher(page, 'Passer');
  const signalees: ZoneSensible[] = [];
  for (const zone of ['genou', 'dos'] as const) {
    await toucher(page, 'J’ai mal');
    await page.getByRole('dialog').getByRole('button', { name: LIBELLE[zone], exact: true }).click();
    await bouton(page, 'Faire un autre exercice').click();
    await expect(page.getByRole('heading', { level: 1, name: 'Pause' })).toBeVisible();
    signalees.push(zone);
    // La gêne est écrite en quelques millisecondes ; personne ne recharge plus vite.
    await expect.poll(async () => (await lire<SeanceRealisee>(page, 'seances'))[0]?.genes.length).toBe(signalees.length);
    await page.reload();
    await bouton(page, 'Reprendre').click();
    await toucher(page, 'Passer');
  }
  const vus = fiches(await passerTout(page));
  for (const zone of signalees) expect(chargeant(vus, zone)).toEqual([]);
});

for (const minutes of [10, 30]) {
  test(`R6 à l’écran, ${minutes} minutes : au moins 2 min d’échauffement et 1 min de retour au calme`, async ({ page }) => {
    test.setTimeout(90_000);
    await installerHorloge(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await ouvrir(page, '/', [], { ...PROFIL, minutesParSeance: minutes as Profil['minutesParSeance'] });
    const partie = async (nom: string) =>
      (await page.getByRole('heading', { level: 3, name: nom, exact: true }).locator('xpath=..').locator('li').allInnerTexts())
        .map((l) => l.split('\n')[0]!.trim());
    await titre(page, 'Aujourd’hui');
    const principal = await partie('Séance');
    const calme = await partie('Retour au calme');
    expect(principal.length * calme.length).toBeGreaterThan(0);
    await figer(page);
    await commencer(page);
    let secondes = 0;
    let debutPrincipal = 0;
    let debutCalme = 0;
    for (; secondes < 3000 && !page.url().includes('/fin/'); secondes += 4) {
      const nom = (await page.locator('main h1').innerText()).trim();
      if (!debutPrincipal && principal.includes(nom)) debutPrincipal = secondes;
      if (!debutCalme && calme.includes(nom)) debutCalme = secondes;
      // Exercice compté en répétitions : la personne met trois secondes par répétition.
      const fait = bouton(page, 'C’est fait');
      if (await fait.isVisible()) {
        const fois = Number(/(\d+)\s*fois/.exec(await page.locator('main').innerText())?.[1] ?? 10);
        await page.clock.runFor(fois * 3000);
        secondes += fois * 3;
        await fait.click();
      }
      await page.clock.runFor(4000);
    }
    await titre(page, 'Séance terminée');
    // Les dix premières secondes sont la préparation.
    expect(debutPrincipal - 10, 'échauffement, en secondes').toBeGreaterThanOrEqual(120);
    expect(secondes - debutCalme, 'retour au calme, en secondes').toBeGreaterThanOrEqual(60);
    console.log(`R6 ${minutes} min : échauffement ${debutPrincipal - 10} s, retour au calme ${secondes - debutCalme} s`);
  });
}
