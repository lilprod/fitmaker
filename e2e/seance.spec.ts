/**
 * P3 sur l'application réelle, à horloge simulée. Avec CAPTURES=<dossier>, chaque écran vérifié
 * est aussi photographié.
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { CATALOGUE } from '../src/contenu';
import type { EtatLecteur, SeanceRealisee, ZoneSensible } from '../src/contrats';
import { proposer } from '../src/ecrans/seanceDuJour';
import { PROFIL_FACTICE } from '../src/exemples/profil';

const DATE = '2026-12-28';
const ZONES: Record<ZoneSensible, string> = {
  nuque: 'Nuque', epaule: 'Épaule', poignet: 'Poignet', dos: 'Dos', hanche: 'Hanche', genou: 'Genou',
  cheville: 'Cheville',
};

/** La séance que « Aujourd'hui » propose à la personne inscrite ci-dessous. */
function seanceAttendue() {
  const { resultat } = proposer({ ...PROFIL_FACTICE, materiel: [] }, [], { date: DATE, variante: 0, minutes: null });
  if (!resultat.ok) throw new Error('séance attendue');
  return resultat.seance;
}
const fiche = (id: string) => CATALOGUE.find((e) => e.id === id)!;
const exercices = seanceAttendue().etapes.flatMap((e) => (e.type === 'exercice' ? [fiche(e.exerciceId)] : []));
const premier = exercices[0]!;
/** Durée de l'étape « Prépare-toi », 0 si la séance commence directement par un exercice. */
const [depart] = seanceAttendue().etapes;
const preparation = depart?.type === 'repos' ? depart.secondes : 0;
/** Rang du premier exercice parmi les étapes. */
const rangPremier = seanceAttendue().etapes.findIndex((e) => e.type === 'exercice');

const bouton = (page: Page, nom: string | RegExp) =>
  page.getByRole('button', { name: nom, exact: typeof nom === 'string' });
const titre = (page: Page, nom: string | RegExp) =>
  expect(page.getByRole('heading', { level: 1, name: nom })).toBeVisible();
const compte = async (page: Page) => Number(await page.getByRole('timer').locator('span').first().textContent());
const message = (page: Page, texte: string | RegExp) => expect(page.getByRole('status')).toContainText(texte);

// Une séance entière, c'est dix minutes d'horloge à dérouler.
test.describe.configure({ timeout: 120_000 });

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: new Date(`${DATE}T08:50:00`) });
});

/** Les huit réponses les plus courtes, puis l'horloge ne bouge plus que sur ordre. */
async function inscrire(page: Page, avant?: () => Promise<void>) {
  await page.goto('/');
  const parcours = [/Bouger plus/, /Je débute/, /^10/, /^3/, 'Rien de tout ça', 'Aucune', /Sans saut/, 'Non, aucune'];
  for (const [i, nom] of parcours.entries()) {
    await expect(page.getByText(`Question ${i + 1} sur 8`)).toBeVisible();
    await bouton(page, nom).click();
  }
  await expect(bouton(page, 'Commencer')).toBeVisible();
  await avant?.();
  await page.clock.pauseAt(new Date(`${DATE}T09:00:00`));
}

/** De « Commencer » au premier exercice ; `pendant` voit l'écran « Prépare-toi ». */
async function commencer(page: Page, pendant?: () => Promise<void>) {
  await bouton(page, 'Commencer').click();
  await expect(bouton(page, 'Quitter la séance')).toBeVisible();
  await titre(page, preparation ? 'Prépare-toi' : premier.nom);
  await pendant?.();
  // Le temps qui reste à la préparation, s'il y en a une.
  if (preparation) await page.clock.runFor(preparation * 1000);
  await titre(page, premier.nom);
}

/** Geste qui fait avancer : on laisse passer le délai anti double appui. */
async function toucher(page: Page, nom: string) {
  await page.clock.runFor(700);
  await bouton(page, nom).click();
}

/**
 * Fait les étapes jusqu'au premier exercice chronométré et le rend : selon le catalogue, la séance
 * peut commencer par des répétitions, qui n'ont pas de compte à rebours.
 */
async function allerAuChrono(page: Page) {
  const { etapes } = seanceAttendue();
  for (const etape of etapes.slice(rangPremier)) {
    if (etape.type === 'repos') {
      await page.clock.runFor(etape.secondes * 1000);
      continue;
    }
    const exercice = fiche(etape.exerciceId);
    await titre(page, exercice.nom);
    if (etape.cible.type === 'duree') return exercice;
    await toucher(page, 'C’est fait');
  }
  throw new Error('séance sans exercice chronométré');
}

/** Fait le reste de la séance comme une personne ; `relever` voit chaque écran traversé. */
async function finir(page: Page, relever?: () => Promise<void>) {
  // Dessins fixes : sans cela, l'horloge simulée redessine 60 images par seconde pendant dix minutes.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const fait = bouton(page, 'C’est fait');
  for (let i = 0; i < 300; i++) {
    if (page.url().includes('/fin/')) return;
    await relever?.();
    await page.clock.runFor(5000);
    if (await fait.isVisible()) await fait.click();
  }
  throw new Error('séance jamais terminée');
}

/** Noms des exercices montrés : en cours, à venir, ou préparés pendant le repos. */
const montres = (page: Page) => page.locator('main h1, main b').allTextContents();

async function lire<T>(page: Page, magasin: 'seances' | 'enCours'): Promise<T[]> {
  return page.evaluate(
    (nom) =>
      new Promise<unknown[]>((resoudre, rejeter) => {
        const ouverture = indexedDB.open('fitmaker');
        ouverture.onsuccess = () => {
          const demande = ouverture.result.transaction(nom).objectStore(nom).getAll();
          demande.onsuccess = () => {
            ouverture.result.close();
            resoudre((demande.result as { valeur: unknown }[]).map((l) => l.valeur));
          };
          demande.onerror = () => rejeter(demande.error);
        };
      }),
    magasin,
  ) as Promise<T[]>;
}

/** La seule séance de l'historique, une fois le bilan affiché ; plus rien à reprendre. */
async function bilan(page: Page, statut: SeanceRealisee['statut'] = 'terminee'): Promise<SeanceRealisee> {
  await titre(page, statut === 'terminee' ? 'Séance terminée' : 'C’est noté');
  const historique = await lire<SeanceRealisee>(page, 'seances');
  expect(historique).toHaveLength(1);
  expect(historique[0]!.statut).toBe(statut);
  expect(await lire(page, 'enCours')).toEqual([]);
  return historique[0]!;
}

async function signaler(page: Page, zone: ZoneSensible) {
  await bouton(page, 'J’ai mal').click();
  await page.getByRole('dialog').getByRole('button', { name: ZONES[zone], exact: true }).click();
  await bouton(page, 'Faire un autre exercice').click();
}

/**
 * Des gênes de suite pendant un effort, jusqu'à ce qu'aucun exercice ne convienne. Chacune écarte
 * aussi l'exercice en cours : le catalogue finit par s'épuiser, quelle que soit sa taille.
 */
async function epuiserLesRemplacements(page: Page) {
  const issue = page.getByRole('dialog', { name: 'Pas d’autre exercice sûr' });
  const zones = Object.keys(ZONES) as ZoneSensible[];
  for (let i = 0; i < CATALOGUE.length + zones.length; i++) {
    const zone = zones[i % zones.length]!;
    await signaler(page, zone);
    // Fenêtre fermée ou remplacée : le lecteur a répondu.
    await expect(page.getByRole('dialog', { name: /Où as-tu mal/ })).toBeHidden();
    if (await issue.isVisible()) return issue;
  }
  throw new Error('un remplacement a toujours été trouvé');
}

test('une séance entière, de « Commencer » au bilan, avec pause', async ({ page }) => {
  await inscrire(page);
  await commencer(page);
  const seance = seanceAttendue();
  await allerAuChrono(page);

  await page.clock.runFor(5000);
  await bouton(page, 'Pause').click();
  await titre(page, 'Pause');
  const fige = await compte(page);
  await page.clock.runFor(60_000);
  expect(await compte(page)).toBe(fige);
  await bouton(page, 'Reprendre').click();
  await page.clock.runFor(3000);
  expect(await compte(page)).toBe(fige - 3);

  const vus = new Set<string>();
  await finir(page, async () => void (await montres(page)).forEach((nom) => vus.add(nom)));
  expect(vus).toContain('Repos');
  const faite = await bilan(page);
  expect(faite.id).toBe(seance.id);
  expect(faite.resultats).toHaveLength(seance.etapes.length);
  expect(faite.resultats.every((r) => r.resultat === 'faite')).toBe(true);
});

/**
 * Le premier exercice de la séance du jour qui charge une zone reprise plus loin par un autre : sans
 * remplacement, elle reviendrait, et le test ne prouverait rien sinon.
 */
function cibleDeGene() {
  for (const [rang, exercice] of exercices.entries()) {
    const zone = exercice.zonesSollicitees.find((z) =>
      exercices.slice(rang + 1).some((e) => e.id !== exercice.id && e.zonesSollicitees.includes(z)),
    );
    if (zone) return { exercice, zone };
  }
  throw new Error('séance sans zone reprise plus loin');
}

/** Passe jusqu'à l'effort voulu. */
async function allerA(page: Page, nom: string) {
  const ici = page.getByRole('heading', { level: 1, name: nom, exact: true });
  for (let i = 0; i < 40 && !(await ici.isVisible()); i++) await toucher(page, 'Passer');
  await titre(page, nom);
}

const sansLaZone = (faite: SeanceRealisee) => {
  const [gene] = faite.genes;
  const depuis = faite.seance.etapes.findLastIndex((e) => e.type === 'exercice' && e.exerciceId === gene!.exerciceId);
  for (const etape of faite.seance.etapes.slice(depuis + 1)) {
    if (etape.type !== 'exercice') continue;
    expect(etape.exerciceId).not.toBe(gene!.exerciceId);
    expect(fiche(etape.exerciceId).zonesSollicitees).not.toContain(gene!.zone);
  }
};

test('« J’ai mal » : l’exercice remplacé ne revient pas', async ({ page }) => {
  const { exercice, zone } = cibleDeGene();
  await inscrire(page);
  await commencer(page);
  await allerA(page, exercice.nom);

  await signaler(page, zone);
  await titre(page, 'Pause');
  await message(page, `On écarte «\u00a0${exercice.nom}\u00a0»`);
  await bouton(page, 'Reprendre').click();
  await expect(page.getByRole('heading', { level: 1 })).not.toHaveText(exercice.nom);

  const vus = new Set<string>();
  await finir(page, async () => void (await montres(page)).forEach((nom) => vus.add(nom)));
  expect(vus).not.toContain(exercice.nom);
  const faite = await bilan(page);
  expect(faite.genes).toEqual([{ zone, exerciceId: exercice.id }]);
  sansLaZone(faite);
});

test('le tout d’un trait : pause, remplacement, suspension, rechargement, puis le bilan', async ({ page }) => {
  const { exercice, zone } = cibleDeGene();
  await inscrire(page);
  await commencer(page);
  await page.clock.runFor(4000);

  await bouton(page, 'Pause').click();
  await page.clock.runFor(30_000);
  await bouton(page, 'Reprendre').click();

  await allerA(page, exercice.nom);
  await signaler(page, zone);
  await message(page, 'On écarte');
  await bouton(page, 'Reprendre').click();
  const remplacant = await page.getByRole('heading', { level: 1 }).textContent();
  expect(remplacant).not.toBe(exercice.nom);

  await page.clock.fastForward('02:00');
  await titre(page, 'Pause');
  await message(page, 'pendant ton absence');
  await bouton(page, 'Reprendre').click();
  await page.clock.runFor(3000);

  await page.reload();
  await titre(page, 'Pause');
  await message(page, 'On reprend là où tu en étais');
  await bouton(page, 'Reprendre').click();
  await titre(page, remplacant!);

  await finir(page);
  const faite = await bilan(page);
  expect(faite.id).toBe(seanceAttendue().id);
  expect(faite.genes).toEqual([{ zone, exerciceId: exercice.id }]);
  // Ni les trente secondes de pause ni les deux minutes d'absence ne comptent comme effort.
  expect(faite.actifSecondes).toBeLessThan(faite.seance.dureeEstimeeSecondes);
  sansLaZone(faite);
});

test('aucun remplacement possible : retour au calme, sans jamais reprendre l’exercice douloureux', async ({ page }) => {
  await inscrire(page);
  await commencer(page);
  const issue = await epuiserLesRemplacements(page);

  await issue.getByRole('button', { name: 'Fermer' }).click();
  await bouton(page, 'Reprendre').click();
  await expect(issue).toBeVisible();
  await bouton(page, 'Passer au retour au calme').click();
  await message(page, 'retour au calme');
  await bouton(page, 'Reprendre').click();
  await finir(page);

  const faite = await bilan(page);
  const zones = faite.genes.map((g) => g.zone);
  expect(zones.length).toBeGreaterThan(1);
  const apres = faite.seance.etapes.flatMap((e) => (e.type === 'exercice' ? [e] : []));
  expect(apres.at(-1)!.phase).toBe('retour_au_calme');
  for (const etape of apres) {
    for (const gene of faite.genes) {
      expect(fiche(etape.exerciceId).zonesSollicitees).not.toContain(gene.zone);
      expect(etape.exerciceId).not.toBe(gene.exerciceId);
    }
  }
});

test('suspension de plus de 10 s : la séance se met en pause sans compter l’absence', async ({ page }) => {
  await inscrire(page);
  await commencer(page);
  await allerAuChrono(page);
  await page.clock.runFor(5000);
  const avant = await compte(page);

  await page.clock.fastForward('01:00');
  await titre(page, 'Pause');
  await message(page, 'pendant ton absence');
  expect(await compte(page)).toBeGreaterThanOrEqual(avant - 1);
  expect(await compte(page)).toBeLessThanOrEqual(avant);

  const fige = await compte(page);
  await bouton(page, 'Reprendre').click();
  await page.clock.runFor(2000);
  expect(await compte(page)).toBe(fige - 2);
});

test('après un rechargement ou un retour par l’accueil, la séance reprend où elle en était', async ({ page }) => {
  await inscrire(page);
  await commencer(page);
  await toucher(page, 'Passer');
  await expect(page.getByRole('heading', { level: 1 })).not.toHaveText(premier.nom);
  const nom = await page.getByRole('heading', { level: 1 }).textContent();
  await page.clock.runFor(7000);
  const [avant] = await lire<EtatLecteur>(page, 'enCours');

  await page.reload();
  await titre(page, 'Pause');
  await message(page, 'On reprend là où tu en étais');
  const [apres] = await lire<EtatLecteur>(page, 'enCours');
  expect(apres!.indexEtape).toBe(avant!.indexEtape);
  expect(avant!.ecouleEtapeMs - apres!.ecouleEtapeMs).toBeLessThan(5000);
  await bouton(page, 'Reprendre').click();
  await titre(page, nom!);

  await page.goto('/');
  await titre(page, 'On reprend ?');
  await toucher(page, 'Reprendre la séance');
  await titre(page, 'Pause');
  await bouton(page, 'Reprendre').click();
  await titre(page, nom!);
  await finir(page);
  const faite = await bilan(page);
  expect(faite.resultats[rangPremier]!.resultat).toBe('passee');
});

test('sans son, sans voix ni verrou d’écran, la séance se fait jusqu’au bout', async ({ page }) => {
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  await page.addInitScript(() => {
    const fenetre = window as unknown as Record<string, unknown>;
    delete fenetre.AudioContext;
    delete fenetre.webkitAudioContext;
    delete fenetre.speechSynthesis;
    delete (Navigator.prototype as unknown as Record<string, unknown>).wakeLock;
    delete (Navigator.prototype as unknown as Record<string, unknown>).vibrate;
  });
  await inscrire(page);
  await commencer(page, () => message(page, 'Impossible de garder l’écran allumé'));
  expect(await page.evaluate(() => [window.speechSynthesis, 'vibrate' in navigator])).toEqual([undefined, false]);
  await finir(page);
  await bilan(page);
  expect(erreurs).toEqual([]);
});

/* ───── Voix, vibrations, clavier ───── */

interface Parole {
  texte: string;
  voix: string;
  volume: number;
  geste: boolean;
}
type Retours = { paroles: Parole[]; vibrations: number[][]; coupures: number };

/** Une voix française installée et une distante ; tout ce qui est demandé à l'appareil est noté. */
async function simulerRetours(page: Page) {
  await page.addInitScript(() => {
    const retours: Retours = { paroles: [], vibrations: [], coupures: 0 };
    (window as unknown as { retours: Retours }).retours = retours;
    const voix = [
      { name: 'distante', lang: 'fr-FR', localService: false },
      { name: 'locale', lang: 'fr-FR', localService: true },
    ];
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      value: class {
        voice: { name: string } | null = null;
        volume = 1;
        constructor(readonly text: string) {}
      },
    });
    Object.defineProperty(window, 'speechSynthesis', {
      value: {
        getVoices: () => voix,
        speak: (p: { text: string; voice: { name: string }; volume: number }) =>
          retours.paroles.push({
            texte: p.text, voix: p.voice.name, volume: p.volume, geste: navigator.userActivation.isActive,
          }),
        cancel: () => void retours.coupures++,
        resume() {},
        addEventListener() {},
        removeEventListener() {},
      },
    });
    Object.defineProperty(Navigator.prototype, 'vibrate', {
      configurable: true,
      value: (motif: number[]) => (retours.vibrations.push(motif), true),
    });
  });
}
const retours = (page: Page) => page.evaluate(() => (window as unknown as { retours: Retours }).retours);
const dit = async (page: Page) => (await retours(page)).paroles.filter((p) => p.volume > 0).map((p) => p.texte);
const oublier = (page: Page) =>
  page.evaluate(() => {
    const r = (window as unknown as { retours: Retours }).retours;
    r.paroles = [];
    r.vibrations = [];
    r.coupures = 0;
  });

test('voix et vibrations : débloquées par « Commencer », muettes au compte à rebours, réglables', async ({ page }) => {
  await simulerRetours(page);
  await inscrire(page);
  await commencer(page);
  // Une parole muette pendant le geste, pour iOS.
  expect((await retours(page)).paroles[0]).toMatchObject({ volume: 0, geste: true, voix: 'locale' });
  const chrono = await allerAuChrono(page);
  await oublier(page);
  await page.clock.runFor(1000);
  expect(await dit(page)).toEqual(expect.arrayContaining([`${chrono.nom}.`, chrono.consignes[0]]));
  expect((await retours(page)).paroles.every((p) => p.voix === 'locale')).toBe(true);

  await bouton(page, 'Pause').click();
  await oublier(page);
  await page.clock.runFor(5000);
  expect(await dit(page)).toEqual([]);
  await bouton(page, 'Reprendre').click();
  await page.clock.runFor(1000);
  expect((await dit(page))[0]).toBe(`${chrono.nom}.`);
  expect(await dit(page)).not.toContain(chrono.consignes[0]);

  // Les consignes suivantes sont dites à mesure qu'elles arrivent à l'écran.
  await oublier(page);
  const reste = await compte(page);
  await page.clock.runFor((reste - 4) * 1000);
  expect(await dit(page)).toEqual(chrono.consignes.slice(1));
  // Jusqu'à 3 s de la fin de l'exercice : la voix est coupée, rien de nouveau n'est dit.
  await oublier(page);
  await page.clock.runFor(2000);
  expect((await retours(page)).coupures).toBeGreaterThan(0);
  expect(await dit(page)).toEqual([]);
  expect((await retours(page)).vibrations).toContainEqual([60]);

  await bouton(page, 'Sons, voix et vibrations').click();
  const fenetre = page.getByRole('dialog', { name: 'Sons, voix et vibrations' });
  await fenetre.getByRole('checkbox', { name: /^Voix/ }).click();
  await fenetre.getByRole('checkbox', { name: /^Vibrations/ }).click();
  await bouton(page, 'Revenir à la séance').click();
  await expect(fenetre).toBeHidden();
  await oublier(page);
  await page.clock.runFor(20_000);
  expect(await dit(page)).toEqual([]);
  expect((await retours(page)).vibrations).toEqual([]);

  // Le réglage est enregistré : il tient après un rechargement.
  await page.reload();
  await titre(page, 'Pause');
  await bouton(page, 'Sons, voix et vibrations').click();
  await expect(fenetre.getByRole('checkbox', { name: /^Sons/ })).toBeChecked();
  await expect(fenetre.getByRole('checkbox', { name: /^Voix/ })).not.toBeChecked();
  await expect(fenetre.getByRole('checkbox', { name: /^Vibrations/ })).not.toBeChecked();
});

test('au clavier : Espace, flèche droite et Échap', async ({ page }) => {
  await inscrire(page);
  await commencer(page);
  const appuyer = async (touche: string) => {
    await page.clock.runFor(700);
    await page.keyboard.press(touche);
  };
  await appuyer('Space');
  await titre(page, 'Pause');
  await appuyer('Space');
  await titre(page, premier.nom);

  // La fenêtre ouverte par Échap reste ouverte, et un second Échap revient à la séance.
  await appuyer('Escape');
  const quitter = page.getByRole('dialog', { name: /Quitter la séance/ });
  await expect(quitter).toBeVisible();
  await page.clock.runFor(1000);
  await expect(quitter).toBeVisible();
  await appuyer('ArrowRight');
  await appuyer('Escape');
  await expect(quitter).toBeHidden();
  await titre(page, premier.nom);

  await page.locator('body').click({ position: { x: 5, y: 300 } });
  await appuyer('ArrowRight');
  await expect(page.getByRole('heading', { level: 1 })).not.toHaveText(premier.nom);
});

/* ───── Enregistrement final raté ───── */

/** L'historique refuse toute écriture tant que la panne est déclarée, comme un stockage plein. */
async function simulerPanne(page: Page) {
  await page.addInitScript(() => {
    const vrai = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args: Parameters<typeof vrai>) {
      if (this.name === 'seances' && sessionStorage.getItem('panne')) {
        throw new DOMException('plein', 'QuotaExceededError');
      }
      return vrai.apply(this, args);
    };
  });
}
const panne = (page: Page, active: boolean) =>
  page.evaluate((oui) => (oui ? sessionStorage.setItem('panne', '1') : sessionStorage.removeItem('panne')), active);

async function quitterEnPanne(page: Page) {
  await inscrire(page);
  await commencer(page);
  await page.clock.runFor(5000);
  await panne(page, true);
  await bouton(page, 'Quitter la séance').click();
  await bouton(page, 'Quitter').click();
  await expect(page.getByRole('alert')).toContainText('Ta séance n’est pas enregistrée');
}

test('enregistrement final raté : la séance reste, et le nouvel essai l’écrit une fois', async ({ page }) => {
  await simulerPanne(page);
  await quitterEnPanne(page);
  expect(await lire<EtatLecteur>(page, 'enCours')).toMatchObject([{ statut: 'abandonnee' }]);
  await bouton(page, 'Réessayer').click();
  await expect(page.getByRole('alert')).toContainText('Ta séance n’est pas enregistrée');
  await page.clock.resume(); // axe a besoin de ses minuteries
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([]);
  await panne(page, false);
  await bouton(page, 'Réessayer').click();
  const faite = await bilan(page, 'abandonnee');
  expect(faite.id).toBe(seanceAttendue().id);
});

test('« Réessayer plus tard » : retour à l’accueil, puis la séance suivante la sauve', async ({ page }) => {
  await simulerPanne(page);
  await quitterEnPanne(page);
  await bouton(page, 'Réessayer plus tard').click();
  await expect(page.getByRole('status')).toContainText('Séance mise de côté');
  expect(await lire(page, 'seances')).toEqual([]);
  await panne(page, false);
  await bouton(page, 'Retour à l’accueil').click();
  // Aujourd'hui range la séance dès son ouverture, une seule fois.
  await expect(bouton(page, 'Commencer')).toBeVisible();
  const rangee = [{ id: seanceAttendue().id, statut: 'abandonnee', actifSecondes: expect.any(Number) }];
  expect(await lire(page, 'seances')).toMatchObject(rangee);
  expect(await lire(page, 'enCours')).toEqual([]);

  await bouton(page, 'Commencer').click();
  await expect(bouton(page, 'Quitter la séance')).toBeVisible();
  await page.clock.runFor(3000);
  expect(await lire(page, 'seances')).toMatchObject(rangee);
  expect((await lire<EtatLecteur>(page, 'enCours'))[0]!.seance.id).not.toBe(seanceAttendue().id);
});

/* ───── Paysage ───── */

test.describe('téléphone couché', () => {
  test.use({ viewport: { width: 780, height: 360 } });

  /** Tout ce qui se touche ou se lit à 2 mètres tient dans l'écran, sans défiler. */
  async function tientDansLecran(page: Page, nom: string) {
    const { violations } = await (async () => {
      await page.clock.resume();
      const resultat = await new AxeBuilder({ page }).analyze();
      await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 100);
      return resultat;
    })();
    expect.soft(violations.map((v) => `${v.id} : ${v.nodes.map((n) => n.target).join(', ')}`), nom).toEqual([]);
    const dehors = await page.evaluate(() => {
      const fenetre = document.querySelector('dialog[open]');
      return [...(fenetre ?? document).querySelectorAll('h1, [role="timer"], button, [role="checkbox"]')]
        .filter((e) => {
          const r = e.getBoundingClientRect();
          // Une fenêtre peut défiler vers le bas, jamais déborder sur les côtés.
          return r.left < -0.5 || r.right > innerWidth + 0.5 || (!fenetre && (r.top < -0.5 || r.bottom > innerHeight + 0.5));
        })
        .map((e) => e.getAttribute('aria-label') ?? e.textContent);
    });
    expect.soft(dehors, nom).toEqual([]);
    if (process.env.CAPTURES) await page.screenshot({ path: `${process.env.CAPTURES}/p3-couche-${nom}.png` });
  }

  test('effort, repos et réglages du son restent utilisables', async ({ page }) => {
    await inscrire(page);
    await commencer(page, () => message(page, /./));
    await tientDansLecran(page, 'effort');
    await bouton(page, 'Sons, voix et vibrations').click();
    await tientDansLecran(page, 'son');
    await bouton(page, 'Revenir à la séance').scrollIntoViewIfNeeded();
    await bouton(page, 'Revenir à la séance').click();
    for (let i = 0; i < 20 && !(await page.getByRole('heading', { level: 1, name: 'Repos' }).isVisible()); i++) {
      await toucher(page, 'Passer');
    }
    await titre(page, 'Repos');
    await tientDansLecran(page, 'repos');
    // Le plus long des messages courants, à la place de la consigne.
    await signaler(page, 'genou');
    await message(page, 'On écarte');
    await tientDansLecran(page, 'message');
  });
});

for (const theme of ['Gymnase', 'Élan']) {
  test(`accessibilité de la séance et de ses fenêtres, thème ${theme}`, async ({ page }) => {
    const controler = async (nom: string) => {
      await page.clock.resume(); // axe a besoin de ses minuteries
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect.soft(violations.map((v) => `${v.id} : ${v.nodes.map((n) => n.target).join(', ')}`), nom).toEqual([]);
      if (process.env.CAPTURES) await page.screenshot({ path: `${process.env.CAPTURES}/p3-${nom}-${theme}.png` });
      await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 100);
    };
    // Comme sur un téléphone récent : sans avertissement, c'est la consigne qu'on voit et qu'on contrôle.
    await page.addInitScript(() => {
      Object.defineProperty(Navigator.prototype, 'wakeLock', {
        configurable: true,
        get: () => ({ request: async () => ({ released: false, release: async () => {} }) }),
      });
    });
    await inscrire(page, async () => {
      await page.getByRole('link', { name: 'Réglages' }).click();
      await bouton(page, new RegExp(theme)).click();
      await page.getByRole('link', { name: 'Aujourd’hui' }).click();
      await expect(bouton(page, 'Commencer')).toBeVisible();
    });
    await commencer(page, async () => {
      if (!preparation) return;
      await expect(bouton(page, 'J’ai mal')).toBeHidden();
      await expect(bouton(page, 'Trop dur')).toBeHidden();
      await expect(page.getByText('Pose ton téléphone bien en vue.', { exact: true })).toBeVisible();
      await controler('preparation');
    });
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme === 'Élan' ? 'elan' : 'gymnase');
    await controler('effort');
    await bouton(page, 'Sons, voix et vibrations').click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await controler('son');
    await bouton(page, 'Revenir à la séance').click();

    await bouton(page, 'Pause').click();
    await titre(page, 'Pause');
    await controler('pause');
    await bouton(page, 'J’ai mal').click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await controler('gene');
    await bouton(page, 'Fermer').click();
    await bouton(page, 'Quitter la séance').click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await controler('quitter');
    await bouton(page, 'Continuer la séance').click();
    await bouton(page, 'Reprendre').click();

    for (let i = 0; i < 20 && !(await page.getByRole('heading', { level: 1, name: 'Repos' }).isVisible()); i++) {
      await toucher(page, 'Passer');
    }
    await titre(page, 'Repos');
    await controler('repos');

    // Pendant un repos, « J'ai mal » vise toujours le même exercice : on repart d'un effort.
    await toucher(page, 'Passer');
    await epuiserLesRemplacements(page);
    await controler('sans-remplacement');
    await bouton(page, 'Arrêter la séance').click();
    await bilan(page, 'abandonnee');
  });
}
