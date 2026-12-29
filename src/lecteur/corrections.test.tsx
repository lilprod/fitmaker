/** Bouton retour, données remplacées ailleurs, double appui après « J'ai mal », consignes à l'écran. */
import { act, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { Depot, Etape, Phase, ProprietesLecteurSeance, Seance, SeanceRealisee } from '../contrats';
import { creerDepotMemoire } from '../donnees';
import { PROFIL_FACTICE } from '../exemples';
import { CATALOGUE_ESSAI } from './essais';
import { LecteurSeance } from './LecteurSeance';

const CONSIGNES = ['Première.', 'Deuxième.', 'Troisième.', 'Quatrième.'];
const CATALOGUE = CATALOGUE_ESSAI.map((e) => ({ ...e, consignes: CONSIGNES }));
const fiche = (id: string) => CATALOGUE.find((e) => e.id === id)!;
const effort = (id: string, secondes?: number, phase: Phase = secondes ? 'echauffement' : 'principal'): Etape => ({
  type: 'exercice', phase, exerciceId: id, serie: 1, series: 1, cote: null,
  cible: secondes ? { type: 'duree', secondes } : fiche(id).cible,
});
const CALME = effort('respiration-calme', 60, 'retour_au_calme');
const seanceDe = (...etapes: Etape[]): Seance => ({
  id: 'seance-corrections', dateLocale: '2026-12-28', graine: 3, objectif: 'bouger_plus', etapes,
  dureeEstimeeSecondes: 300,
});
const SEANCE = seanceDe(
  effort('montees-de-bras', 120), effort('demi-squat'), effort('tirage-des-coudes'), CALME,
);

let depot: Depot;
let onFin: ReturnType<typeof vi.fn<(seance: SeanceRealisee) => void>>;
const onReporter = vi.fn();

const ecouler = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
async function ouvrir(options: Partial<ProprietesLecteurSeance> = {}) {
  const rendu = render(
    <StrictMode>
      <LecteurSeance
        seance={SEANCE}
        reprise={null}
        entree={{
          profil: PROFIL_FACTICE, catalogue: CATALOGUE, historique: [], dateLocale: '2026-12-28', graine: 3,
        }}
        depot={depot}
        preferences={{ theme: 'gymnase', apparence: 'systeme', sons: false, voix: false, vibrations: false }}
        onPreferences={() => {}}
        onFin={onFin}
        onReporter={onReporter}
        {...options}
      />
    </StrictMode>,
  );
  await ecouler(5);
  return rendu;
}
const bouton = (nom: string | RegExp) => screen.getByRole('button', { name: nom });
async function appuyer(nom: string | RegExp, options: { detail?: number } = {}) {
  await ecouler(700);
  await act(async () => void fireEvent.click(bouton(nom), options));
  await ecouler(5);
}
const titre = () => screen.getByRole('heading', { level: 1 }).textContent;
const fenetre = () => screen.queryByRole('dialog');
const marque = () => JSON.stringify(window.history.state);
async function retour() {
  await act(async () => window.history.back());
  await ecouler(5);
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-28T10:00:00'));
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
  Object.defineProperty(navigator, 'wakeLock', {
    configurable: true, value: { request: async () => ({ released: false, release: async () => {} }) },
  });
  // Une entrée à elle, avec le rang que tient le routeur.
  window.history.pushState({ idx: 0 }, '');
  window.history.pushState({ idx: 1 }, '');
  depot = creerDepotMemoire();
  onFin = vi.fn<(seance: SeanceRealisee) => void>();
  onReporter.mockClear();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, 'wakeLock');
});

describe('bouton retour', () => {
  test.each(['J’ai mal', 'Quitter la séance', 'Sons, voix et vibrations'])(
    '« %s » ouvert : la fenêtre se ferme et la séance reste en pause',
    async (nom) => {
      await ouvrir();
      await appuyer(nom);
      expect(window.history.state).toMatchObject({ idx: 1 }); // le rang du routeur est gardé
      const avec = marque();
      expect(avec).not.toBe('{"idx":1}');
      await retour();
      expect(fenetre()).toBeNull();
      expect(titre()).toBe('Pause');
      expect(marque()).toBe('{"idx":1}');
      expect(bouton('J’ai mal')).toBeTruthy();
    },
  );

  test('le routeur, inscrit après le lecteur, ne voit ni l’ouverture ni la fermeture', async () => {
    const routeur = vi.fn();
    window.addEventListener('popstate', routeur);
    await ouvrir();
    await appuyer('J’ai mal');
    await appuyer('Fermer');
    await appuyer('Quitter la séance');
    await retour();
    expect(routeur).not.toHaveBeenCalled();
    await retour(); // sans fenêtre : une vraie navigation, qui lui revient
    expect(routeur).toHaveBeenCalledTimes(1);
    window.removeEventListener('popstate', routeur);
  });

  test('zone déjà choisie : rien n’est noté', async () => {
    await ouvrir();
    await appuyer('J’ai mal');
    await appuyer('Genou');
    await retour();
    expect((await depot.lireSeanceEnCours())!.genes ?? []).toEqual([]);
    expect(await depot.lireHistorique()).toEqual([]);
  });

  test('« annuler » sans Échap (retour d’Android) sur « Quitter » : pas de reprise', async () => {
    await ouvrir();
    await appuyer('Quitter la séance');
    await act(async () => void fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true })));
    await ecouler(5);
    expect(fenetre()).toBeNull();
    expect(titre()).toBe('Pause');
    expect(marque()).toBe('{"idx":1}');
  });

  test('Échap sur « Quitter » : la séance reprend, et l’entrée ajoutée est retirée', async () => {
    await ouvrir();
    await appuyer('Quitter la séance');
    const dialogue = screen.getByRole('dialog');
    await act(async () => {
      fireEvent.keyDown(dialogue, { key: 'Escape' });
      fireEvent(dialogue, new Event('cancel', { cancelable: true }));
    });
    await ecouler(5);
    expect(titre()).toBe('Montées de bras');
    expect(marque()).toBe('{"idx":1}');
  });

  test('« Quitter » : `onFin` n’arrive qu’une fois l’entrée ajoutée retirée', async () => {
    onFin.mockImplementation(() => expect(marque()).toBe('{"idx":1}'));
    await ouvrir();
    await appuyer('Quitter la séance');
    await appuyer('Quitter');
    await ecouler(50);
    expect(onFin).toHaveBeenCalledTimes(1);
  });

  test('rechargement fenêtre ouverte : l’entrée restée est retirée', async () => {
    window.history.pushState({ idx: 1, fenetreDeSeance: true }, '');
    await ouvrir();
    await ecouler(50);
    expect(marque()).toBe('{"idx":1}');
    expect(titre()).toBe('Montées de bras');
  });
});

describe('données remplacées dans une autre fenêtre', () => {
  const arretee = async (lecture = depot) => {
    expect(titre()).toBe('Séance arrêtée');
    expect(screen.getByRole('status').textContent).toContain('effacées ou remplacées');
    expect(screen.queryByRole('button', { name: /Réessayer/ })).toBeNull();
    expect(screen.getAllByRole('button')).toHaveLength(1);
    await ecouler(30_000);
    expect(await lecture.lireSeanceEnCours()).toBeNull();
    expect(await lecture.lireHistorique()).toEqual([]);
    expect(onFin).not.toHaveBeenCalled();
  };

  test('effacées en séance : arrêt à la prochaine écriture, un seul bouton', async () => {
    await ouvrir({ epoque: await depot.lireEpoque() });
    await depot.toutEffacer();
    await ecouler(2500);
    await arretee();
    await appuyer('Retour à l’accueil');
    expect(onReporter).toHaveBeenCalledTimes(1);
  });

  test('effacées pendant une pause : constaté au retour dans la fenêtre', async () => {
    await ouvrir({ epoque: await depot.lireEpoque() });
    await appuyer('Pause');
    await depot.toutEffacer();
    await act(async () => void window.dispatchEvent(new Event('focus')));
    await ecouler(5);
    await arretee();
  });

  test('effacées, puis « J’ai mal » : la gêne n’est pas écrite, et la personne le sait', async () => {
    await ouvrir({ epoque: await depot.lireEpoque() });
    await appuyer('J’ai mal');
    await depot.toutEffacer();
    await appuyer('Genou');
    await appuyer('Faire un autre exercice');
    expect(screen.getByRole('status').textContent).toContain('n’est pas notée');
    await arretee();
  });

  test('effacées, puis « Quitter » : ni « Réessayer », ni bilan', async () => {
    await ouvrir({ epoque: await depot.lireEpoque() });
    await appuyer('Quitter la séance');
    await depot.toutEffacer();
    await appuyer('Quitter');
    await arretee();
  });
});

describe('double appui après « J’ai mal »', () => {
  test('un voile absorbe le second appui ; le clavier reprend aussitôt', async () => {
    await ouvrir();
    await appuyer('Passer');
    await appuyer('J’ai mal');
    await appuyer('Genou');
    expect(document.querySelector('[data-retenue]')).toBeNull();
    await appuyer('Faire un autre exercice');
    expect(document.querySelector('[data-retenue]')).toBeTruthy();
    expect(titre()).toBe('Pause');
    await act(async () => void fireEvent.keyDown(document.body, { key: ' ' }));
    expect(titre()).not.toBe('Pause');
  });
});

describe('consignes à l’écran, une seule série', () => {
  const vues = async (pasMs: number, fois: number) => {
    const lues: string[] = [];
    for (let i = 0; i < fois; i++) {
      const consigne = CONSIGNES.find((c) => screen.queryByText(c));
      if (consigne && lues.at(-1) !== consigne) lues.push(consigne);
      await ecouler(pasMs);
    }
    return lues;
  };

  test('chronométré : les quatre se partagent la durée', async () => {
    await ouvrir({ seance: seanceDe(effort('montees-de-bras', 20), CALME) });
    expect(await vues(500, 39)).toEqual(CONSIGNES);
  });

  test('répétitions : les quatre passent dans le temps estimé, puis recommencent', async () => {
    // 8 fois 4 s : une consigne toutes les 8 s.
    await ouvrir({ seance: seanceDe(effort('demi-squat'), CALME) });
    expect(await vues(1000, 36)).toEqual([...CONSIGNES, CONSIGNES[0]]);
  });
});
