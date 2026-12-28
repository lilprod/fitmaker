/** Ce que fournit (ou non) l'appareil : son, verrou d'écran, stockage. Et de vraies séances du moteur. */
import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { EntreeGenerateur, Preferences, Seance, SeanceRealisee } from '../contrats';
import { creerDepotMemoire } from '../donnees';
import { PROFIL_FACTICE } from '../exemples';
import { genererSeance } from '../moteur';
import { CATALOGUE_ESSAI as CATALOGUE } from './essais';
import { LecteurSeance } from './LecteurSeance';

const entree: EntreeGenerateur = {
  profil: PROFIL_FACTICE, catalogue: CATALOGUE, historique: [], dateLocale: '2026-12-28', graine: 7,
};
const generee = (graine = 7): Seance => {
  const resultat = genererSeance({ ...entree, graine });
  if (!resultat.ok) throw new Error('séance impossible');
  return resultat.seance;
};

/** Notes jouées : fréquence en Hz. */
const notes: number[] = [];
class FauxAudio {
  state = 'suspended';
  currentTime = 0;
  destination = {};
  async resume() {
    this.state = 'running';
  }
  createBuffer() {
    return {};
  }
  createBufferSource() {
    return { connect() {}, start() {} };
  }
  createGain() {
    return { gain: { setValueAtTime() {}, linearRampToValueAtTime() {} }, connect() {} };
  }
  createOscillator() {
    const note = {
      type: '', frequency: { value: 0 }, connect() {}, stop() {},
      start: () => void notes.push(note.frequency.value),
    };
    return note;
  }
}

const verrous: { released: boolean; release: () => Promise<void> }[] = [];
const demander = vi.fn(async () => {
  const verrou = {
    released: false,
    async release() {
      verrou.released = true;
    },
  };
  verrous.push(verrou);
  return verrou;
});

let fins: SeanceRealisee[];
let preferencesRecues: Preferences[];

function Hote({ seance, depart }: { seance: Seance; depart: Partial<Preferences> }) {
  const [preferences, setPreferences] = useState<Preferences>({
    theme: 'gymnase', apparence: 'systeme', sons: true, voix: true, vibrations: true, ...depart,
  });
  const [depot] = useState(creerDepotMemoire);
  return (
    <LecteurSeance
      seance={seance}
      reprise={null}
      entree={entree}
      depot={depot}
      preferences={preferences}
      onPreferences={(p) => {
        preferencesRecues.push(p);
        setPreferences(p);
      }}
      onFin={(s) => fins.push(s)}
    />
  );
}

const ecouler = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
const bouton = (nom: string) => screen.getByRole('button', { name: nom });
async function appuyer(nom: string) {
  await act(async () => void fireEvent.click(bouton(nom)));
  await ecouler(0);
}
/** Une case de la fenêtre des réglages : son nom est suivi d'une explication. */
const case_ = (nom: string) => ({
  click: () => act(async () => void fireEvent.click(screen.getByRole('checkbox', { name: new RegExp(`^${nom}`) }))),
});
async function ouvrir(seance = generee(), depart: Partial<Preferences> = {}) {
  const rendu = render(<Hote seance={seance} depart={depart} />);
  await ecouler(0);
  return rendu;
}
function visibilite(valeur: DocumentVisibilityState) {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => valeur });
  document.dispatchEvent(new Event('visibilitychange'));
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-28T10:00:00'));
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
  notes.length = 0;
  verrous.length = 0;
  demander.mockClear();
  fins = [];
  preferencesRecues = [];
  visibilite('visible');
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, 'wakeLock');
});

/** Fait toute la séance comme une personne : elle ne touche que « C'est fait ». */
async function jusquAuBout() {
  for (let i = 0; i < 2000 && fins.length === 0; i++) {
    await ecouler(1000);
    const valider = screen.queryByRole('button', { name: 'C’est fait' });
    if (valider) await appuyer('C’est fait');
  }
}

/** Dix minutes de séance à dérouler : sur une machine chargée, plus que le délai par défaut. */
const SEANCE_ENTIERE = { timeout: 60_000 };

// En premier : le contexte audio, une fois créé, reste pour toute la suite du fichier.
describe('sans son ni verrou d’écran', SEANCE_ENTIERE, () => {
  test('la séance se fait entièrement, et la personne est prévenue', async () => {
    const seance = generee();
    await ouvrir(seance);
    await ecouler(600);
    const annonce = () => screen.getByRole('status').textContent;
    expect(annonce()).toContain('Impossible de garder l’écran allumé');
    await ecouler(6500);
    expect(annonce()).toContain('Pas de son');
    await jusquAuBout();
    expect(fins).toHaveLength(1);
    expect(fins[0]!.statut).toBe('terminee');
    expect(fins[0]!.resultats).toHaveLength(seance.etapes.length);
  });
});

describe('séances du générateur', SEANCE_ENTIERE, () => {
  test.each([1, 2, 3])('graine %i : de bout en bout', async (graine) => {
    const seance = generee(graine);
    await ouvrir(seance);
    await jusquAuBout();
    expect(fins[0]).toMatchObject({ id: seance.id, statut: 'terminee' });
  });
});

describe('son', () => {
  beforeEach(() => void vi.stubGlobal('AudioContext', FauxAudio));

  test('départ, compte à rebours puis changement d’étape', async () => {
    await ouvrir();
    // Le contexte naît au montage : le premier bip peut le précéder, pas les suivants.
    // Passe la préparation, s'il y en a une : la suite porte sur le premier exercice.
    const [depart] = generee().etapes;
    if (depart!.type === 'repos') await ecouler(depart!.secondes * 1000);
    await appuyer('Pause');
    await appuyer('Reprendre');
    notes.length = 0;
    // Première étape de 60 s : mi-temps, 3, 2, 1, puis le signal de l'étape suivante.
    await ecouler(60_500);
    expect(notes).toEqual([990, 990, 880, 880, 880, 1320]);
  });

  test('coupés depuis la fenêtre : aucune note, la séance ne s’arrête pas', async () => {
    await ouvrir();
    await appuyer('Sons, voix et vibrations');
    await case_('Sons').click();
    await case_('Voix').click();
    expect(preferencesRecues.at(-1)).toMatchObject({ sons: false, voix: false, vibrations: true });
    expect(bouton('Sons, voix et vibrations').getAttribute('aria-haspopup')).toBe('dialog');
    expect(screen.getByRole('checkbox', { name: /^Sons/ })).toHaveProperty('ariaChecked', 'false');
    notes.length = 0;
    const avant = screen.getByRole('timer').textContent;
    await ecouler(1000);
    expect(screen.getByRole('timer').textContent).not.toBe(avant);
    await appuyer('Revenir à la séance');
    expect(screen.queryByRole('dialog')).toBeNull();
    await ecouler(60_500);
    expect(notes).toEqual([]);
  });

  test('chaque réglage se change seul', async () => {
    await ouvrir(generee(), { voix: false });
    await appuyer('Sons, voix et vibrations');
    await case_('Vibrations').click();
    expect(preferencesRecues.at(-1)).toMatchObject({ sons: true, voix: false, vibrations: false });
    await case_('Voix').click();
    expect(preferencesRecues.at(-1)).toMatchObject({ sons: true, voix: true, vibrations: false });
  });
});

describe('verrou d’écran', () => {
  beforeEach(() => void Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: demander } }));

  test('demandé au départ, redemandé au retour, rendu à la fin', async () => {
    await ouvrir();
    expect(demander).toHaveBeenCalledWith('screen');
    expect(demander).toHaveBeenCalledTimes(1);
    // Le système reprend le verrou quand l'application passe en arrière-plan.
    await act(async () => visibilite('hidden'));
    verrous[0]!.released = true;
    await act(async () => visibilite('visible'));
    await ecouler(0);
    expect(demander).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('status').textContent).not.toContain('écran allumé');
    await appuyer('Quitter la séance');
    await appuyer('Quitter');
    expect(verrous[1]!.released).toBe(true);
  });

  test('refusé : la personne est prévenue et la séance continue', async () => {
    demander.mockRejectedValueOnce(new Error('refus'));
    await ouvrir();
    expect(screen.getByRole('status').textContent).toContain('Impossible de garder l’écran allumé');
    await ecouler(5000);
    expect(screen.getByRole('timer')).toBeTruthy();
  });
});
