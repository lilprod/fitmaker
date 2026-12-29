/**
 * Seconde passe : ce que les corrections ont ajouté. Bouton retour, double appui retenu,
 * questionnaire, consignes qui défilent, balancé de jambe.
 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { CATALOGUE } from '../src/contenu';
import type { EtatLecteur, Profil } from '../src/contrats';
import {
  PROFIL, bouton, commencer, figer, installerHorloge, lire, onglet, ouvrir, preuve, titre, toucher,
} from './aide';

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

const fenetre = (page: Page) => page.getByRole('dialog');
const enSeance = (page: Page) => bouton(page, 'Quitter la séance');
const longueurHistorique = (page: Page) => page.evaluate(() => history.length);

async function demarrer(page: Page, profil: Profil = PROFIL) {
  await installerHorloge(page);
  await ouvrir(page, '/', [], profil);
  await figer(page);
  await commencer(page);
  await toucher(page, 'Passer');
}

/* ───── Bouton retour ───── */

const ALLERS_RETOURS = [
  ['J’ai mal', (page: Page) => fenetre(page).getByRole('button', { name: 'Fermer' }).click()],
  ['J’ai mal', (page: Page) => page.keyboard.press('Escape')],
  ['Quitter la séance', (page: Page) => bouton(page, 'Continuer la séance').click()],
  ['Quitter la séance', (page: Page) => page.keyboard.press('Escape')],
  ['Sons, voix et vibrations', (page: Page) => bouton(page, 'Revenir à la séance').click()],
  ['Sons, voix et vibrations', (page: Page) => page.keyboard.press('Escape')],
] as const;

test('retour : fenêtres fermées au bouton et à Échap trois fois de suite, puis « Quitter », bilan et retour', async ({ page }) => {
  await demarrer(page);
  const avant = await longueurHistorique(page);
  for (let tour = 0; tour < 3; tour++) {
    for (const [ouvrirNom, fermer] of ALLERS_RETOURS) {
      await toucher(page, ouvrirNom);
      await expect(fenetre(page)).toBeVisible();
      await fermer(page);
      await expect(fenetre(page)).toBeHidden();
      await expect(enSeance(page)).toBeVisible();
    }
  }
  expect(await longueurHistorique(page), 'les fenêtres ne s’empilent pas').toBeLessThanOrEqual(avant + 1);
  await toucher(page, 'J’ai mal');
  await page.goBack();
  await expect(fenetre(page)).toBeHidden();
  await expect(enSeance(page)).toBeVisible();
  await toucher(page, 'Quitter la séance');
  await bouton(page, 'Quitter').click();
  await titre(page, 'C’est noté');
  await page.goBack();
  await titre(page, 'Aujourd’hui');
  await expect(enSeance(page)).toBeHidden();
  await page.goForward();
  await titre(page, /C’est noté|Aujourd’hui/);
});

test('retour : après ces allers-retours, un seul appui sans fenêtre quitte la séance', async ({ page }) => {
  await demarrer(page);
  for (const [ouvrirNom, fermer] of ALLERS_RETOURS) {
    await toucher(page, ouvrirNom);
    await fermer(page);
    await expect(fenetre(page)).toBeHidden();
  }
  await page.goBack();
  await titre(page, 'On reprend ?');
});

test('retour : une fenêtre rouverte aussitôt après une autre se ferme toujours par le retour', async ({ page }) => {
  await demarrer(page);
  await toucher(page, 'Sons, voix et vibrations');
  await page.clock.runFor(700);
  // Sans laisser au navigateur le temps de rendre son entrée d'historique.
  await page.evaluate(async () => {
    const appuyer = (nom: string) =>
      [...document.querySelectorAll<HTMLElement>('button')]
        .find((b) => (b.getAttribute('aria-label') ?? b.textContent?.trim()) === nom)!.click();
    appuyer('Revenir à la séance');
    await Promise.resolve();
    appuyer('J’ai mal');
  });
  await expect(fenetre(page)).toContainText('Où as-tu mal');
  await page.goBack();
  await expect(fenetre(page)).toBeHidden();
  await expect(enSeance(page)).toBeVisible();
});

test('retour : rechargement avec une fenêtre ouverte, la séance reste et un seul retour la quitte', async ({ page }) => {
  await demarrer(page);
  await toucher(page, 'J’ai mal');
  await expect(fenetre(page)).toBeVisible();
  await page.reload();
  await expect(enSeance(page)).toBeVisible();
  await expect(fenetre(page)).toBeHidden();
  await toucher(page, 'Reprendre');
  await toucher(page, 'Quitter la séance');
  await page.goBack();
  await expect(fenetre(page)).toBeHidden();
  await expect(enSeance(page)).toBeVisible();
  await page.goBack();
  await titre(page, /On reprend \?|Aujourd’hui/);
});

async function filtrerJambes(page: Page) {
  await ouvrir(page);
  await onglet(page, 'Exercices');
  await titre(page, 'Exercices');
  await bouton(page, 'Filtrer').click();
  await fenetre(page).getByRole('checkbox', { name: 'Jambes' }).click();
  await expect(fenetre(page).getByRole('checkbox', { name: 'Jambes' })).toBeChecked();
}
const compteur = (page: Page) => page.locator('main').getByRole('status');

test('Exercices : « Filtrer » ouvert, appui sur l’emplacement d’un onglet, puis changement d’onglet', async ({ page }) => {
  await filtrerJambes(page);
  const boite = (await page.locator('a', { hasText: 'Suivi' }).boundingBox())!;
  await page.mouse.click(boite.x + boite.width / 2, boite.y + boite.height / 2);
  if (await fenetre(page).isVisible()) await fenetre(page).getByRole('button', { name: 'Fermer' }).click();
  await expect(fenetre(page)).toBeHidden();
  await onglet(page, 'Suivi');
  await titre(page, 'Suivi');
  await page.goBack();
  await titre(page, /Exercices|Aujourd’hui/);
  await expect(fenetre(page)).toBeHidden();
});

test('Exercices : le filtre reste après fermeture par le retour, et survit à un rechargement fenêtre ouverte', async ({ page }) => {
  await filtrerJambes(page);
  const filtre = await compteur(page).innerText();
  await page.goBack();
  await expect(fenetre(page)).toBeHidden();
  await expect(compteur(page)).toHaveText(filtre);
  await bouton(page, /^Filtrer/).click();
  await expect(fenetre(page)).toBeVisible();
  await page.reload();
  await expect(fenetre(page)).toBeVisible();
  await fenetre(page).getByRole('button', { name: 'Fermer' }).click();
  await expect(fenetre(page)).toBeHidden();
  await expect(compteur(page)).toHaveText(filtre);
  await page.goBack();
  await titre(page, 'Aujourd’hui');
  await expect(fenetre(page)).toBeHidden();
});

/* ───── Double appui : retenir le second geste, jamais un appui voulu ───── */

test('« Passer » six fois de suite à 0,65 s : aucun appui n’est perdu', async ({ page }) => {
  await demarrer(page);
  const rang = async () => (await lire<EtatLecteur>(page, 'enCours'))[0]!.indexEtape;
  await expect.poll(rang).toBe(1);
  for (let i = 0; i < 6; i++) {
    await page.clock.runFor(650);
    await bouton(page, 'Passer').tap();
  }
  await expect.poll(rang).toBe(7);
});

test('clic sans pointeur (lecteur d’écran, clavier) juste après un changement d’écran : jamais retenu', async ({ page }) => {
  await ouvrir(page);
  const activer = (l: Locator) => l.evaluate((e) => (e as HTMLElement).click());
  await page.getByRole('link', { name: 'Exercices' }).tap();
  await activer(bouton(page, 'Filtrer'));
  await expect(fenetre(page)).toBeVisible();
  await activer(fenetre(page).getByRole('button', { name: 'Fermer' }));
  await activer(page.getByRole('link', { name: 'Suivi' }));
  await activer(page.getByRole('link', { name: 'Réglages' }));
  await activer(bouton(page, /^Niveau/));
  await expect(fenetre(page)).toBeVisible();
});

test('appuis rapides et voulus à des endroits différents : tous pris', async ({ page }) => {
  await ouvrir(page);
  for (const nom of ['Exercices', 'Suivi', 'Réglages', 'Aujourd’hui', 'Exercices']) {
    await page.getByRole('link', { name: nom }).tap();
    await titre(page, nom);
  }
  await page.getByRole('button', { name: /^Demi-squat/ }).tap();
  await titre(page, 'Demi-squat');
  await page.getByRole('button', { name: /retour/i }).tap();
  await titre(page, 'Exercices');
});

test('après « Faire un autre exercice » : le voile ne retient qu’un instant, et jamais un lecteur d’écran', async ({ page }) => {
  await demarrer(page);
  for (const parLecteur of [true, false]) {
    await toucher(page, 'J’ai mal');
    await fenetre(page).getByRole('button', { name: parLecteur ? 'Genou' : 'Dos', exact: true }).click();
    await bouton(page, 'Faire un autre exercice').click();
    await expect(page.getByRole('heading', { level: 1, name: 'Pause' })).toBeVisible();
    await page.clock.runFor(700);
    if (parLecteur) await bouton(page, 'Reprendre').evaluate((e) => (e as HTMLElement).click());
    // Un doigt, lui, attend la fin du voile (moins d'une seconde).
    else await bouton(page, 'Reprendre').click({ timeout: 2000 });
    await expect(bouton(page, 'Pause')).toBeVisible();
  }
});

async function deuxAppuis(page: Page, cible: Locator, ecartMs: number) {
  const b = (await cible.boundingBox())!;
  const x = b.x + b.width / 2;
  const y = b.y + b.height / 2;
  await page.touchscreen.tap(x, y);
  await page.waitForTimeout(ecartMs);
  await page.touchscreen.tap(x, y);
}

test('double appui sur « Fermer » et sur les flèches de retour, processeur ralenti six fois', async ({ page }) => {
  test.setTimeout(90_000);
  await ouvrir(page);
  await page.getByRole('link', { name: 'Exercices' }).click();
  await titre(page, 'Exercices');
  await page.getByRole('link', { name: 'Réglages' }).click();
  await titre(page, 'Réglages');
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 });
  for (const ecart of [0, 60, 150, 300]) {
    await bouton(page, /^Niveau/).click();
    await expect(fenetre(page)).toBeVisible();
    await deuxAppuis(page, fenetre(page).getByRole('button', { name: 'Fermer' }), ecart);
    await page.waitForTimeout(700);
    await titre(page, 'Réglages');
    await expect(page, 'un seul retour : on reste sur Réglages').toHaveURL(/\/reglages(\?.*)?$/);
    // Une fenêtre rouverte par le second appui est le sujet de l’épreuve suivante.
    if (await fenetre(page).isVisible()) await fenetre(page).getByRole('button', { name: 'Fermer' }).click();
    await expect(fenetre(page)).toBeHidden();
    await bouton(page, /^Informations de santé/).click();
    await titre(page, 'Santé');
    await deuxAppuis(page, bouton(page, 'Retour aux réglages'), ecart);
    await titre(page, 'Réglages');
    await expect(page).toHaveURL(/\/reglages$/);
  }
});

/** Attend que la fenêtre ait fini de monter : un doigt vise un bouton immobile. */
async function posee(page: Page) {
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {}))));
  await page.waitForTimeout(400);
}

for (const [ouvrirNom, fermer] of [
  ['Quitter la séance', 'Continuer la séance'], ['Sons, voix et vibrations', 'Revenir à la séance'],
] as const) {
  test(`m · double appui sur « ${fermer} » : la séance reprend, rien d’autre`, async ({ page }) => {
    await demarrer(page);
    await page.clock.runFor(3000);
    await toucher(page, ouvrirNom);
    await posee(page);
    const etat = async () => (await lire<EtatLecteur>(page, 'enCours'))[0]!;
    const avant = await etat();
    await deuxAppuis(page, fenetre(page).getByRole('button', { name: fermer }), 150);
    await page.waitForTimeout(400);
    await preuve(page, `N-double-appui-${fermer.startsWith('Continuer') ? 'continuer' : 'revenir'}`);
    const apres = await etat();
    const exercice = (e: EtatLecteur) => JSON.stringify(e.seance.etapes[e.indexEtape]);
    expect({ rang: apres.indexEtape, statut: apres.statut, resultats: apres.resultats.length, etape: exercice(apres) })
      .toEqual({ rang: avant.indexEtape, statut: 'en_cours', resultats: avant.resultats.length, etape: exercice(avant) });
  });
}

test('m · double appui sur « Fermer » d’une fenêtre des Réglages : aucune autre fenêtre ne s’ouvre', async ({ page }) => {
  await ouvrir(page);
  await onglet(page, 'Réglages');
  const ouvertes: string[] = [];
  for (const ligne of [/^Objectif/, /^Niveau/, /^Durée/, /^Rythme/, /^Matériel/, /^Zones/]) {
    await bouton(page, ligne).click();
    await posee(page);
    await deuxAppuis(page, fenetre(page).getByRole('button', { name: 'Fermer' }), 150);
    await page.waitForTimeout(700);
    if (await fenetre(page).isVisible()) {
      ouvertes.push(`${ligne.source.slice(1)} -> ${await fenetre(page).getByRole('heading').innerText()}`);
      await preuve(page, 'N-double-appui-fermer');
      await fenetre(page).getByRole('button', { name: 'Fermer' }).click();
      await expect(fenetre(page)).toBeHidden();
    }
  }
  expect(ouvertes).toEqual([]);
});

/* ───── Questionnaire de santé ───── */

async function question8(page: Page) {
  await page.goto('/');
  for (const nom of [/Bouger plus/, /Je débute/, /^10/, /^3/, 'Rien de tout ça', 'Aucune', /Sans saut/]) {
    await bouton(page, nom).click();
  }
  await expect(page.getByText('Question 8 sur 8')).toBeVisible();
}
async function depuisReglages(page: Page) {
  await ouvrir(page, '/reglages/sante');
  await bouton(page, 'Répondre de nouveau').click();
  await titre(page, 'Ta santé avant tout');
}

for (const [ou, aller] of [['premier lancement', question8], ['depuis les réglages', depuisReglages]] as const) {
  for (const police of [16, 32]) {
    test(`questionnaire, ${ou}, texte à ${police * 6.25} % : focus, ordre de lecture et haut d’écran`, async ({ page }) => {
      const session = await page.context().newCDPSession(page);
      await session.send('Page.enable');
      await session.send('Page.setFontSizes', { fontSizes: { standard: police } });
      await aller(page);
      const question = page.getByRole('heading', { level: 1, name: 'Ta santé avant tout' });
      await expect(question).toBeFocused();
      await expect(question).toBeInViewport({ ratio: 1 });
      await preuve(page, `M3-questionnaire-${ou === 'premier lancement' ? 'accueil' : 'reglages'}-${police}`);
      const ordre = await page.evaluate(() => {
        const elements = [...document.querySelectorAll('main h1, main h1 + div, main p, main button')];
        const rang = (debut: string) => elements.findIndex((e) => e.textContent!.trim().startsWith(debut));
        return ['Ta santé avant tout', 'Est-ce que', 'Un professionnel de santé m’a', 'J’ai des douleurs',
          'Je suis enceinte', 'J’ai une maladie', 'FitMaker s’adresse', 'Non, aucune', 'Oui, au moins une'].map(rang);
      });
      expect(ordre.every((r, i) => r >= 0 && (i === 0 || r > ordre[i - 1]!)), ordre.join()).toBe(true);
      await page.keyboard.press('Tab');
      await expect(bouton(page, 'Non, aucune')).toBeFocused();
      await expect(bouton(page, 'Non, aucune')).toBeInViewport();
    });
  }
}

/* ───── Consignes ───── */

const parNom = new Map(CATALOGUE.map((e) => [e.nom, e]));

interface Releve { nom: string; vues: Set<string>; dites: Set<string>; decalages: string[] }

/** Fait la séance au rythme demandé, seconde par seconde, et note les consignes montrées et dites. */
async function suivreLaSeance(page: Page): Promise<Releve[]> {
  const releves: Releve[] = [];
  let courant: Releve | null = null;
  let rangPrecedent = -1;
  let secondes = 0;
  let precedente = '';
  let paroles = 0;
  for (let i = 0; i < 1500 && !page.url().includes('/fin/'); i++) {
    const vu = await page.evaluate((deja) => ({
      titre: document.querySelector('main h1')?.textContent ?? '',
      consigne: document.querySelector('main h1 + p')?.textContent?.replace(/^Côté (gauche|droite)\. /, '') ?? '',
      repetitions: document.querySelector('[data-ambiance="effort"] [class*="fois"]') !== null,
      nouvelles: (window as unknown as { dites: string[] }).dites.slice(deja),
    }), paroles);
    paroles += vu.nouvelles.length;
    const exercice = parNom.get(vu.titre.trim());
    if (exercice) {
      const [etat] = await lire<EtatLecteur>(page, 'enCours');
      const rang = etat?.indexEtape ?? rangPrecedent;
      if (!courant || courant.nom !== exercice.nom || rang !== rangPrecedent) {
        courant = { nom: exercice.nom, vues: new Set(), dites: new Set(), decalages: [] };
        releves.push(courant);
        rangPrecedent = rang;
        secondes = 0;
        precedente = '';
      }
      if (exercice.consignes.includes(vu.consigne)) courant.vues.add(vu.consigne);
      for (const dite of vu.nouvelles.filter((d) => exercice.consignes.includes(d))) {
        courant.dites.add(dite);
        // La voix a jusqu'à une seconde pour suivre l'écran.
        if (dite !== vu.consigne && dite !== precedente) courant.decalages.push(`écran « ${vu.consigne} », voix « ${dite} »`);
      }
      precedente = vu.consigne;
      secondes++;
      if (vu.repetitions) {
        const etape = etat!.seance.etapes[etat!.indexEtape]!;
        const duree = etape.type === 'exercice' && etape.cible.type === 'repetitions'
          ? etape.cible.nombre * etape.cible.secondesParRepetition : 0;
        if (secondes >= duree) await bouton(page, 'C’est fait').click();
      }
    }
    await page.clock.runFor(1000);
  }
  return releves;
}

async function voixFactice(page: Page) {
  await page.addInitScript(() => {
    const dites: string[] = [];
    (window as unknown as { dites: string[] }).dites = dites;
    const voix = { lang: 'fr-FR', name: 'Essai', voiceURI: 'essai', localService: true, default: true };
    class Parole {
      lang = ''; voice = null; rate = 1; volume = 1; pitch = 1;
      constructor(public text: string) {}
      addEventListener() {}
    }
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: Parole });
    Object.defineProperty(window, 'speechSynthesis', {
      value: {
        getVoices: () => [voix], speak: (p: Parole) => dites.push(p.text), cancel: () => {}, resume: () => {},
        addEventListener: () => {}, removeEventListener: () => {}, speaking: false, pending: false, paused: false,
      },
    });
  });
}

for (const [nom, profil] of [
  ['débutant, 10 minutes', PROFIL],
  ['souplesse, 15 minutes', { ...PROFIL, objectif: 'mobilite', minutesParSeance: 15, materiel: ['tapis', 'mur', 'chaise'] }],
] as const) {
  test(`consignes, ${nom} : toutes montrées à chaque exercice, et la voix dit celle de l’écran`, async ({ page }) => {
    test.setTimeout(120_000);
    await voixFactice(page);
    await installerHorloge(page);
    await ouvrir(page, '/', [], profil as Profil);
    await figer(page);
    await commencer(page);
    const releves = await suivreLaSeance(page);
    expect(releves.length).toBeGreaterThan(5);
    const manquantes = releves.flatMap((r) =>
      parNom.get(r.nom)!.consignes.filter((c) => !r.vues.has(c)).map((c) => `${r.nom} : « ${c} »`));
    console.log(`${releves.length} efforts, ${releves.filter((r) => parNom.get(r.nom)!.consignes.length === 4).length} à quatre consignes`);
    expect(manquantes).toEqual([]);
    expect(releves.flatMap((r) => r.decalages.map((d) => `${r.nom} : ${d}`))).toEqual([]);
    expect(releves.flatMap((r) =>
      parNom.get(r.nom)!.consignes.filter((c) => !r.dites.has(c)).map((c) => `${r.nom} : jamais dite « ${c} »`))).toEqual([]);
  });
}

const PLUS_LONGUE = CATALOGUE.flatMap((e) => e.consignes).reduce((a, b) => (b.length > a.length ? b : a));

for (const [largeur, hauteur, police] of [[360, 740, 16], [320, 568, 16], [740, 360, 16], [360, 740, 32]] as const) {
  test(`consigne la plus longue lisible en entier, ${largeur} × ${hauteur}, texte à ${police * 6.25} %`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: hauteur });
    const session = await page.context().newCDPSession(page);
    await session.send('Page.enable');
    await session.send('Page.setFontSizes', { fontSizes: { standard: police } });
    await demarrer(page);
    await page.clock.runFor(7000);
    const consigne = page.locator('main h1 + p');
    await consigne.evaluate((p, texte) => { p.textContent = `Côté gauche. ${texte}`; }, PLUS_LONGUE);
    await consigne.evaluate((p) => p.scrollIntoView({ block: 'center' }));
    await preuve(page, `consigne-longue-${largeur}x${hauteur}-${police}`);
    const cache = await consigne.evaluate((p) => {
      const r = p.getBoundingClientRect();
      const coins = [[r.left + 6, r.top + 6], [r.right - 6, r.top + 6], [r.left + 6, r.bottom - 6], [r.right - 6, r.bottom - 6]];
      return coins.filter(([x, y]) => !p.contains(document.elementFromPoint(x!, y!))).length;
    });
    expect(cache, 'coins de la consigne cachés ou hors de l’écran').toBe(0);
  });
}

/* ───── Balancé de jambe au mur ───── */

test('balancé de jambe au mur : la fiche décrit le geste dessiné, mur sur le côté', async ({ page }) => {
  await ouvrir(page, '/exercices/balance-de-jambe-au-mur');
  await titre(page, 'Balancé de jambe au mur');
  await preuve(page, 'm-balance-de-jambe-au-mur');
  await expect(page.getByRole('heading', { name: 'Comment faire' })).toBeVisible();
  await expect(page.locator('main')).not.toContainText(/devant, puis derrière/);
});
