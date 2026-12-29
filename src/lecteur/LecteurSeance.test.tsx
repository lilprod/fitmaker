import { act, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode, useState } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type {
  Depot, EntreeGenerateur, Etape, Exercice, Phase, Preferences, ProprietesLecteurSeance, Seance, SeanceRealisee,
} from '../contrats';
import { creerDepotMemoire } from '../donnees';
import { PROFIL_FACTICE } from '../exemples';
import { CATALOGUE_ESSAI as CATALOGUE } from './essais';
import { LecteurSeance } from './LecteurSeance';

/* ───── Décor ───── */

const fiche = (id: string): Exercice => CATALOGUE.find((e) => e.id === id)!;
const effort = (id: string, phase: Phase = 'principal', cote: 'gauche' | 'droite' | null = null): Etape => ({
  type: 'exercice', phase, exerciceId: id, serie: 1, series: 1, cote, cible: fiche(id).cible,
});
const duree = (id: string, secondes: number, phase: Phase): Etape => ({
  ...(effort(id, phase) as Extract<Etape, { type: 'exercice' }>), cible: { type: 'duree', secondes },
});
const repos = (secondes = 20): Etape => ({ type: 'repos', phase: 'principal', secondes });

const dureeDe = (e: Etape) =>
  e.type === 'repos' ? e.secondes
    : e.cible.type === 'duree' ? e.cible.secondes : e.cible.nombre * e.cible.secondesParRepetition;
/** La durée doit être juste : le moteur cherche à la garder quand il remplace un exercice. */
const seanceDe = (...etapes: Etape[]): Seance => ({
  id: 'seance-essai', dateLocale: '2026-12-28', graine: 3, objectif: 'bouger_plus', etapes,
  dureeEstimeeSecondes: etapes.reduce((total, e) => total + dureeDe(e), 0),
});
/** Une séance valide pour le moteur : au moins 2 min d'échauffement, qu'on passe aussitôt. */
const avecEchauffement = (...etapes: Etape[]) =>
  seanceDe(duree('montees-de-bras', 120, 'echauffement'), ...etapes);
const ECHAUFFEMENT = fiche('montees-de-bras');
const COMPLETE = seanceDe(
  duree('marche-sur-place', 30, 'echauffement'),
  repos(),
  effort('demi-squat'),
  repos(),
  effort('pompes-sur-les-genoux'),
  repos(),
  duree('respiration-calme', 60, 'retour_au_calme'),
);

const entreeDe = (catalogue: readonly Exercice[] = CATALOGUE): EntreeGenerateur => ({
  profil: PROFIL_FACTICE, catalogue, historique: [], dateLocale: '2026-12-28', graine: 3,
});
const PREFERENCES: Preferences = {
  theme: 'gymnase', apparence: 'systeme', sons: true, voix: true, vibrations: true,
};

let depot: Depot;
let onFin: ReturnType<typeof vi.fn<(seance: SeanceRealisee) => void>>;
const preferencesRecues: Preferences[] = [];

function Hote(props: Omit<ProprietesLecteurSeance, 'preferences' | 'onPreferences'>) {
  const [preferences, setPreferences] = useState(PREFERENCES);
  return (
    <LecteurSeance
      {...props}
      preferences={preferences}
      onPreferences={(p) => {
        preferencesRecues.push(p);
        setPreferences(p);
      }}
    />
  );
}

async function ouvrir(options: Partial<ProprietesLecteurSeance> = {}) {
  const rendu = render(
    <StrictMode>
      <Hote
        seance={COMPLETE}
        reprise={null}
        entree={entreeDe()}
        depot={depot}
        onFin={onFin}
        {...options}
      />
    </StrictMode>,
  );
  await ecouler(0);
  return rendu;
}

const ecouler = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
const secondes = (s: number) => ecouler(s * 1000);
const bouton = (nom: string | RegExp) => screen.getByRole('button', { name: nom });
const absent = (nom: string | RegExp) => expect(screen.queryByRole('button', { name: nom })).toBeNull();
/** Quelques millisecondes : le retrait d'une entrée d'historique n'est pas immédiat, même simulé. */
async function appuyer(nom: string | RegExp) {
  await act(async () => void fireEvent.click(bouton(nom)));
  await ecouler(5);
}
/** Laisse passer le délai anti double appui. */
async function toucher(nom: string | RegExp) {
  await ecouler(700);
  await appuyer(nom);
}
const titre = () => screen.getByRole('heading', { level: 1 }).textContent;
const nombre = () => Number(screen.getByRole('timer').firstChild!.textContent);
const statut = () => screen.getByRole('status').textContent;
const enregistre = async () => (await depot.lireSeanceEnCours())!;
const exercicesAVenir = async () => {
  const etat = await enregistre();
  return etat.seance.etapes.slice(etat.indexEtape).flatMap((e) => (e.type === 'exercice' ? [e.exerciceId] : []));
};
/** Ouvre une séance d'essai à son premier exercice. */
async function ouvrirApresEchauffement(seance: Seance, catalogue?: readonly Exercice[]) {
  const entree = entreeDe(catalogue ? [ECHAUFFEMENT, ...catalogue] : CATALOGUE);
  const rendu = await ouvrir({ seance, entree });
  await toucher('Passer');
  return { ...rendu, entree };
}
async function avoirMal(zone: string) {
  await appuyer('J’ai mal');
  await appuyer(zone);
  await appuyer('Faire un autre exercice');
}
function visibilite(valeur: DocumentVisibilityState) {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => valeur });
  document.dispatchEvent(new Event('visibilitychange'));
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-28T10:00:00'));
  window.history.replaceState(null, ''); // l'historique du navigateur passe d'un test à l'autre
  // Mouvement réduit : des dessins fixes, sans boucle d'animation à dérouler.
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
  depot = creerDepotMemoire();
  onFin = vi.fn<(seance: SeanceRealisee) => void>();
  preferencesRecues.length = 0;
});
afterEach(() => {
  visibilite('visible');
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/* ───── Parcours ───── */

describe('séance entière', () => {
  test('effort, repos, répétitions, fin : enregistrée puis signalée une seule fois', async () => {
    await ouvrir();
    expect(titre()).toBe('Marche sur place');
    expect(nombre()).toBe(30);
    await secondes(10);
    expect(nombre()).toBe(20);
    await secondes(21);

    expect(titre()).toBe('Repos');
    expect(statut()).toContain('Ensuite');
    expect(statut()).toContain('Demi-squat');
    await secondes(20);

    expect(titre()).toBe('Demi-squat');
    await secondes(90); // les répétitions attendent la personne
    expect(titre()).toBe('Demi-squat');
    await appuyer('C’est fait');
    expect(titre()).toBe('Repos');
    await secondes(21);
    await toucher('C’est fait');
    await secondes(21);
    expect(titre()).toBe('Respiration calme');
    await secondes(61);

    expect(onFin).toHaveBeenCalledTimes(1);
    const [fin] = onFin.mock.calls[0]!;
    expect(fin).toMatchObject({ id: 'seance-essai', statut: 'terminee', ressenti: null, genes: [] });
    expect(fin.resultats).toHaveLength(7);
    expect(fin.actifSecondes).toBeGreaterThanOrEqual(180);
    expect(await depot.lireHistorique()).toEqual([fin]);
    expect(await depot.lireSeanceEnCours()).toBeNull();
  });

  test('pause : rien ne défile ; reprendre repart du même endroit ; passer avance', async () => {
    await ouvrir();
    await secondes(5);
    await appuyer('Pause');
    await secondes(300);
    expect(titre()).toBe('Pause');
    expect(nombre()).toBe(25);
    await appuyer('Reprendre');
    await secondes(5);
    expect(nombre()).toBe(20);
    await toucher('Passer');
    expect(titre()).toBe('Repos');
    await appuyer('Passer'); // double appui : ignoré
    expect(titre()).toBe('Repos');
  });

  test('quitter : « Continuer » reprend, « Quitter » enregistre une séance abandonnée', async () => {
    await ouvrir();
    await secondes(4);
    await appuyer('Quitter la séance');
    await appuyer('Continuer la séance');
    await secondes(2);
    expect(nombre()).toBe(24);
    await appuyer('Quitter la séance');
    await appuyer('Quitter');
    expect(onFin).toHaveBeenCalledTimes(1);
    expect(onFin.mock.calls[0]![0]).toMatchObject({ statut: 'abandonnee', actifSecondes: 6 });
    expect(await depot.lireSeanceEnCours()).toBeNull();
  });

  test('application suspendue : pause automatique, le temps manquant n’est pas compté', async () => {
    await ouvrir();
    await secondes(5);
    await act(async () => visibilite('hidden'));
    vi.setSystemTime(Date.now() + 120_000);
    await act(async () => visibilite('visible'));
    await ecouler(0);
    expect(titre()).toBe('Pause');
    expect(nombre()).toBe(25);
    expect(statut()).toContain('pendant ton absence');
    await appuyer('Reprendre');
    await secondes(1);
    expect(nombre()).toBe(24);
  });
});

/* ───── Préparation ───── */

describe('préparation', () => {
  const PREPAREE = seanceDe(repos(10), duree('marche-sur-place', 30, 'echauffement'), repos(), effort('demi-squat'));

  // Un appareil sans souci : aucun avertissement ne vient prendre la place de la consigne.
  beforeEach(() =>
    void Object.defineProperty(navigator, 'wakeLock', {
      configurable: true, value: { request: async () => ({ released: false, release: async () => {} }) },
    }),
  );
  afterEach(() => void Reflect.deleteProperty(navigator, 'wakeLock'));

  test('« Prépare-toi » : le premier exercice pose par pose, sans « J’ai mal » ni « Trop dur »', async () => {
    await ouvrir({ seance: PREPAREE });
    expect(titre()).toBe('Prépare-toi');
    expect(screen.getByText('Pose ton téléphone bien en vue.')).toBeTruthy();
    expect(screen.getByRole('figure').textContent).toContain('Marche sur place');
    absent('J’ai mal');
    absent('Trop dur');
    expect(bouton('Quitter la séance')).toBeTruthy();
    expect(screen.getByText('Exercice 1 sur 2')).toBeTruthy();

    await appuyer('Pause');
    await secondes(60);
    expect(nombre()).toBe(10);
    absent('J’ai mal');
    await appuyer('Reprendre');
    await secondes(10);
    expect(titre()).toBe('Marche sur place');
    expect(screen.getByText('Exercice 1 sur 2')).toBeTruthy();
    expect(bouton('J’ai mal')).toBeTruthy();
    expect(bouton('Trop dur')).toBeTruthy();
  });

  test('passer mène au premier exercice', async () => {
    await ouvrir({ seance: PREPAREE });
    await toucher('Passer');
    expect(titre()).toBe('Marche sur place');
  });

  test('reprise : « Prépare-toi » à l’étape 0 seulement, « Repos » ensuite', async () => {
    const premier = await ouvrir({ seance: PREPAREE });
    await secondes(4);
    const aLaPreparation = await enregistre();
    premier.unmount();
    const second = await ouvrir({ seance: PREPAREE, reprise: aLaPreparation });
    await appuyer('Reprendre');
    expect(titre()).toBe('Prépare-toi');
    await secondes(40);
    expect(titre()).toBe('Repos');
    const plusLoin = await enregistre();
    second.unmount();
    await ouvrir({ seance: PREPAREE, reprise: plusLoin });
    await appuyer('Reprendre');
    expect(titre()).toBe('Repos');
    expect(bouton('J’ai mal')).toBeTruthy();
  });

  test('une ancienne séance, sans préparation, commence par son exercice', async () => {
    await ouvrir();
    expect(titre()).toBe('Marche sur place');
    expect(bouton('J’ai mal')).toBeTruthy();
  });
});

/* ───── Trop dur ───── */

describe('« Trop dur »', () => {
  test('pendant l’effort : version plus facile, sans pause', async () => {
    await ouvrirApresEchauffement(avecEchauffement(effort('pompes-sur-les-genoux'), repos(), duree('respiration-calme', 60, 'retour_au_calme')));
    await toucher('Trop dur');
    expect(titre()).toBe('Poussée vers le ciel');
    expect(statut()).toBe('On passe à plus facile.');
  });

  test('pendant un repos : vise l’exercice qui vient d’être fait et le nomme', async () => {
    const serie = avecEchauffement(
      effort('pompes-sur-les-genoux'), repos(), effort('pompes-sur-les-genoux'), duree('respiration-calme', 60, 'retour_au_calme'),
    );
    await ouvrirApresEchauffement(serie);
    await toucher('C’est fait');
    await toucher('Trop dur');
    expect(statut()).toBe('«\u00a0Pompes sur les genoux\u00a0»\u00a0: on passe à plus facile.');
    expect(await exercicesAVenir()).toEqual(['poussee-vers-le-ciel', 'respiration-calme']);
  });

  test('refusé : on le dit, la séance continue et on peut passer', async () => {
    await ouvrirApresEchauffement(
      avecEchauffement(effort('demi-squat'), duree('respiration-calme', 60, 'retour_au_calme')),
      [fiche('demi-squat'), fiche('respiration-calme')],
    );
    await toucher('Trop dur');
    expect(statut()).toContain('Pas de version plus facile pour «\u00a0Demi-squat\u00a0»');
    expect(titre()).toBe('Demi-squat');
    await toucher('Passer');
    expect(titre()).toBe('Respiration calme');
  });
});

/* ───── J'ai mal ───── */

describe('« J’ai mal »', () => {
  const MENU = avecEchauffement(
    effort('demi-squat'), repos(), effort('demi-squat'), repos(), effort('tirage-des-coudes'), repos(),
    duree('respiration-calme', 60, 'retour_au_calme'),
  );

  test('pause immédiate et consigne d’urgence ; fermer laisse en pause', async () => {
    await ouvrir();
    await appuyer('J’ai mal');
    expect(screen.getByRole('dialog').textContent).toContain('appelle les secours');
    await secondes(30);
    await appuyer('Fermer');
    expect(titre()).toBe('Pause');
    expect(nombre()).toBe(30);
  });

  test('historique en panne puis rechargement : la gêne reste écartée', async () => {
    const vrai = depot;
    depot = { ...vrai, enregistrerSeance: () => Promise.reject(new Error('panne')) };
    const { unmount, entree } = await ouvrirApresEchauffement(MENU);
    await avoirMal('Genou');
    const attendue = [{ zone: 'genou', exerciceId: 'demi-squat' }];
    const reprise = await enregistre();
    expect(reprise.genes).toEqual(attendue);
    expect(await vrai.lireHistorique()).toEqual([]);
    unmount();

    depot = vrai;
    await ouvrir({ seance: reprise.seance, reprise, entree });
    await appuyer('Reprendre');
    await avoirMal('Épaule');
    for (const id of await exercicesAVenir()) expect(fiche(id).zonesSollicitees).not.toContain('genou');
    expect((await vrai.lireHistorique())[0]!.genes.map((g) => g.zone)).toEqual(['genou', 'epaule']);
  });

  test('deux gênes de suite : le premier exercice gênant ne revient pas', async () => {
    await ouvrirApresEchauffement(MENU);
    await avoirMal('Genou');
    expect(statut()).toContain('On écarte «\u00a0Demi-squat\u00a0»');
    expect(titre()).toBe('Pause');
    const apres1 = await exercicesAVenir();
    expect(apres1).not.toContain('demi-squat');
    // Retenu tout de suite dans l'historique, au cas où l'application se fermerait.
    expect((await depot.lireHistorique())[0]!.genes).toEqual([{ zone: 'genou', exerciceId: 'demi-squat' }]);

    await appuyer('Reprendre');
    await avoirMal('Épaule');
    const apres2 = await exercicesAVenir();
    expect(apres2).not.toContain('demi-squat');
    expect(apres2).not.toContain(apres1[0]);
    for (const id of apres2) {
      expect(fiche(id).zonesSollicitees).not.toContain('genou');
      expect(fiche(id).zonesSollicitees).not.toContain('epaule');
    }

    await appuyer('Quitter la séance');
    await appuyer('Quitter');
    expect(onFin.mock.calls[0]![0].genes.map((g) => g.zone)).toEqual(['genou', 'epaule']);
  });

  test('pendant un repos : vise et nomme l’exercice qui vient d’être fait', async () => {
    await ouvrirApresEchauffement(MENU);
    await toucher('C’est fait');
    await avoirMal('Genou');
    expect(statut()).toContain('«\u00a0Demi-squat\u00a0»');
    expect(await exercicesAVenir()).not.toContain('demi-squat');
  });

  const SANS_REMPLACANT = avecEchauffement(
    effort('demi-squat'), repos(), effort('demi-squat'), duree('respiration-calme', 60, 'retour_au_calme'),
  );

  test('remplacement refusé : retour au calme ou arrêt, jamais l’exercice douloureux', async () => {
    await ouvrirApresEchauffement(SANS_REMPLACANT, [fiche('demi-squat'), fiche('respiration-calme')]);
    await avoirMal('Genou');
    expect(screen.getByRole('dialog').textContent).toContain('retour au calme');
    await appuyer('Fermer');
    await appuyer('Reprendre'); // ne reprend pas : repropose
    expect(titre()).toBe('Pause');
    await appuyer('Fermer');
    await appuyer('Passer');
    await appuyer('Passer au retour au calme');
    expect(await exercicesAVenir()).toEqual(['respiration-calme']);
    await appuyer('Reprendre');
    expect(titre()).toBe('Respiration calme');
  });

  test('retour au calme refusé aussi : il ne reste que l’arrêt', async () => {
    await ouvrirApresEchauffement(SANS_REMPLACANT, [fiche('demi-squat')]);
    await avoirMal('Genou');
    absent('Passer au retour au calme');
    await appuyer('Arrêter la séance');
    expect(onFin.mock.calls[0]![0]).toMatchObject({
      statut: 'abandonnee', genes: [{ zone: 'genou', exerciceId: 'demi-squat' }],
    });
  });

  test('arrêter depuis la fenêtre, avec ou sans endroit', async () => {
    await ouvrir();
    await appuyer('J’ai mal');
    await appuyer('Arrêter la séance');
    expect(onFin.mock.calls[0]![0]).toMatchObject({ statut: 'abandonnee', genes: [] });
  });
});

/* ───── Sauvegarde et reprise ───── */

describe('sauvegarde et reprise', () => {
  test('une fermeture brutale perd moins de 5 s', async () => {
    await ouvrir();
    for (const s of [3, 4.9, 7.3, 12.1]) {
      await ecouler(s * 1000 - (Date.now() - new Date('2026-12-28T10:00:00').getTime()));
      expect(s * 1000 - (await enregistre()).ecouleEtapeMs).toBeLessThan(5000);
    }
  });

  test('après rechargement : en pause, au même endroit, gênes comprises', async () => {
    const seance = avecEchauffement(
      effort('demi-squat'), repos(), effort('tirage-des-coudes'), duree('respiration-calme', 60, 'retour_au_calme'),
    );
    const premier = await ouvrirApresEchauffement(seance);
    await avoirMal('Cheville');
    await appuyer('Reprendre');
    await toucher('Passer');
    await secondes(4);
    const sauvegardee = await enregistre();
    expect(sauvegardee.statut).toBe('en_cours');
    premier.unmount();
    vi.setSystemTime(Date.now() + 3000);

    await ouvrir({ seance, reprise: sauvegardee });
    expect(titre()).toBe('Pause');
    expect(statut()).toContain('On reprend');
    await secondes(30);
    await appuyer('Quitter la séance');
    await appuyer('Quitter');
    expect(onFin.mock.calls[0]![0].genes).toEqual([{ zone: 'cheville', exerciceId: 'demi-squat' }]);
    expect(await depot.lireHistorique()).toHaveLength(1);
  });

  test('après rechargement sans remplacement sûr : reprendre repropose le choix', async () => {
    const seance = avecEchauffement(effort('demi-squat'), duree('respiration-calme', 60, 'retour_au_calme'));
    const premier = await ouvrirApresEchauffement(seance, [fiche('demi-squat'), fiche('respiration-calme')]);
    const { entree } = premier;
    await avoirMal('Genou');
    premier.unmount();
    await ouvrir({ seance, entree, reprise: await enregistre() });
    await appuyer('Reprendre');
    expect(titre()).toBe('Pause');
    expect(bouton('Passer au retour au calme')).toBeTruthy();
  });

  test('stockage en panne : l’effort continue, un seul avertissement, la fin se rattrape', async () => {
    const vrai = depot;
    let panne = true;
    const refuser = () => Promise.reject(new Error('panne'));
    depot = {
      ...vrai,
      enregistrerSeanceEnCours: (e) => (panne ? refuser() : vrai.enregistrerSeanceEnCours(e)),
      enregistrerSeance: (s) => (panne ? refuser() : vrai.enregistrerSeance(s)),
    };
    await ouvrir();
    expect(statut()).toContain('Impossible de garder');
    await secondes(7);
    expect(screen.getByText(/Sauvegarde impossible/, { selector: 'p:not(.hors-ecran)' })).toBeTruthy();
    expect(nombre()).toBe(23);
    await appuyer('Quitter la séance');
    await appuyer('Quitter');
    expect(onFin).not.toHaveBeenCalled();
    expect(titre()).toBe('Fin de séance');
    panne = false;
    await appuyer('Réessayer');
    expect(onFin).toHaveBeenCalledTimes(1);
    expect(await vrai.lireHistorique()).toHaveLength(1);
  });

  test('enregistrement final raté puis réussi au deuxième essai : une seule entrée', async () => {
    const vrai = depot;
    let essais = 0;
    depot = {
      ...vrai,
      enregistrerSeance: (s) => (++essais === 1 ? Promise.reject(new Error('panne')) : vrai.enregistrerSeance(s)),
    };
    await ouvrir();
    await secondes(4);
    await appuyer('Quitter la séance');
    await appuyer('Quitter');
    expect(screen.getByRole('alert').textContent).toContain('n’est pas enregistrée');
    expect(onFin).not.toHaveBeenCalled();
    expect((await vrai.lireSeanceEnCours())!.statut).toBe('abandonnee');
    await appuyer('Réessayer');
    expect(onFin).toHaveBeenCalledTimes(1);
    expect(await vrai.lireHistorique()).toEqual([onFin.mock.calls[0]![0]]);
    expect(await vrai.lireSeanceEnCours()).toBeNull();
  });

  test('« Réessayer plus tard » : pas de `onFin`, la séance finie reste, la suivante la sauve', async () => {
    const vrai = depot;
    depot = { ...vrai, enregistrerSeance: () => Promise.reject(new Error('panne')) };
    await ouvrir();
    await secondes(4);
    await appuyer('Quitter la séance');
    await appuyer('Quitter');
    await appuyer('Réessayer plus tard');
    expect(onFin).not.toHaveBeenCalled();
    expect(screen.getByRole('status').textContent).toContain('Séance mise de côté');
    expect(screen.getByRole('link', { name: 'Retour à l’accueil' }).getAttribute('href')).toBe('/');
    expect((await vrai.lireSeanceEnCours())!.seance.id).toBe('seance-essai');
    expect(await vrai.lireHistorique()).toEqual([]);
    // Ce que fait le dépôt quand une autre séance prend la place.
    await vrai.enregistrerSeanceEnCours(null);
    expect(await vrai.lireHistorique()).toMatchObject([{ id: 'seance-essai', statut: 'abandonnee' }]);
  });

  test('« Réessayer plus tard » avec une sortie fournie : retour à l’accueil sans recharger', async () => {
    depot = { ...depot, enregistrerSeance: () => Promise.reject(new Error('panne')) };
    const onReporter = vi.fn();
    await ouvrir({ onReporter });
    await appuyer('Quitter la séance');
    await appuyer('Quitter');
    await appuyer('Réessayer plus tard');
    await appuyer('Retour à l’accueil');
    expect(onReporter).toHaveBeenCalledTimes(1);
    expect(onFin).not.toHaveBeenCalled();
  });

  test('rien ne peut être écrit : on ne promet pas de garder la séance', async () => {
    depot = {
      ...depot,
      enregistrerSeance: () => Promise.reject(new Error('panne')),
      enregistrerSeanceEnCours: () => Promise.reject(new Error('panne')),
    };
    await ouvrir();
    await appuyer('Quitter la séance');
    await appuyer('Quitter');
    expect(screen.getByRole('alert').textContent).toContain('sera perdue');
    absent('Réessayer plus tard');
    await appuyer('Quitter sans enregistrer');
    expect(screen.getByRole('status').textContent).toContain('Rien n’a pu être écrit');
    expect(onFin).not.toHaveBeenCalled();
  });

  test('stockage muet : la fin n’attend pas indéfiniment', async () => {
    depot = { ...depot, enregistrerSeanceEnCours: () => new Promise<void>(() => {}) };
    await ouvrir();
    await appuyer('Quitter la séance');
    await appuyer('Quitter');
    await secondes(30);
    expect(onFin).toHaveBeenCalledTimes(1);
  });
});
