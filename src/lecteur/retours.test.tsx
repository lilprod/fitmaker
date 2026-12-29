/** Voix, vibrations et clavier. */
import { act, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode, useState } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { Etape, Phase, Preferences, ProprietesLecteurSeance, Seance } from '../contrats';
import { creerDepotMemoire } from '../donnees';
import { PROFIL_FACTICE } from '../exemples';
import { CATALOGUE_ESSAI } from './essais';
import { LecteurSeance } from './LecteurSeance';
import { debloquerSon } from './sons';

// Le temps simulé avance par petits pas : sur une machine chargée, le délai par défaut ne suffit pas.
vi.setConfig({ testTimeout: 60_000 });

const fiche = (id: string) => CATALOGUE_ESSAI.find((e) => e.id === id)!;
const effort = (
  id: string, phase: Phase, secondes: number | null, cote: 'gauche' | 'droite' | null = null,
): Etape => ({
  type: 'exercice', phase, exerciceId: id, serie: 1, series: 1, cote,
  cible: secondes === null ? fiche(id).cible : { type: 'duree', secondes },
});
const SEANCE: Seance = {
  id: 'seance-retours', dateLocale: '2026-12-28', graine: 1, objectif: 'bouger_plus', dureeEstimeeSecondes: 200,
  etapes: [
    { type: 'repos', phase: 'echauffement', secondes: 10 },
    effort('marche-sur-place', 'echauffement', 30),
    { type: 'repos', phase: 'principal', secondes: 20 },
    effort('petite-fente-arriere', 'principal', null, 'gauche'),
    effort('petite-fente-arriere', 'principal', null, 'droite'),
    effort('respiration-calme', 'retour_au_calme', 60),
  ],
};

/* ───── Appareil simulé ───── */

const voixDe = (lang: string, localService: boolean, name = lang) => ({ lang, localService, name, default: false });

/** Ce qui a été dit, et les coupures (`null`). */
let journal: ({ texte: string; voix: string; volume: number } | null)[];
let voixInstallees: ReturnType<typeof voixDe>[];
const synthese = {
  getVoices: () => voixInstallees,
  speak: (p: { text: string; voice: { name: string }; volume: number }) =>
    void journal.push({ texte: p.text, voix: p.voice.name, volume: p.volume }),
  cancel: () => void journal.push(null),
  resume() {},
  addEventListener() {},
  removeEventListener() {},
};
class Parole {
  voice: unknown = null;
  lang = '';
  volume = 1;
  constructor(readonly text: string) {}
}
const dit = () => journal.flatMap((p) => (p && p.volume > 0 ? [p.texte] : []));
const oublier = () => void (journal.length = 0);

const vibrer = vi.fn<(motif: number[]) => boolean>(() => true);

/* ───── Lecteur ───── */

const preferencesRecues: Preferences[] = [];

function Hote({ depart }: { depart: Partial<Preferences> }) {
  const [preferences, setPreferences] = useState<Preferences>({
    theme: 'gymnase', apparence: 'systeme', sons: true, voix: true, vibrations: true, ...depart,
  });
  const [depot] = useState(creerDepotMemoire);
  const proprietes: ProprietesLecteurSeance = {
    seance: SEANCE,
    reprise: null,
    entree: { profil: PROFIL_FACTICE, catalogue: CATALOGUE_ESSAI, historique: [], dateLocale: '2026-12-28', graine: 1 },
    depot,
    preferences,
    onPreferences: (p) => {
      preferencesRecues.push(p);
      setPreferences(p);
    },
    onFin: () => {},
  };
  return <LecteurSeance {...proprietes} />;
}

/** Par petits pas : React n'applique ses effets (dont la voix) qu'à la sortie de chaque `act`. */
async function ecouler(ms: number) {
  for (let reste = ms; ; reste -= 100) {
    await act(async () => void (await vi.advanceTimersByTimeAsync(Math.min(100, Math.max(0, reste)))));
    if (reste <= 100) return;
  }
}
const bouton = (nom: string | RegExp) => screen.getByRole('button', { name: nom });
async function appuyer(nom: string | RegExp) {
  await act(async () => void fireEvent.click(bouton(nom)));
  await ecouler(0);
}
async function ouvrir(depart: Partial<Preferences> = {}) {
  const rendu = render(
    <StrictMode>
      <Hote depart={depart} />
    </StrictMode>,
  );
  await ecouler(0);
  return rendu;
}
const titre = () => screen.getByRole('heading', { level: 1 }).textContent;
const nombre = () => Number(screen.getByRole('timer').firstChild!.textContent);
async function touche(key: string, cible: Element = document.body, options = {}) {
  await ecouler(700); // le délai anti double appui
  let libre = true;
  await act(async () => void (libre = fireEvent.keyDown(cible, { key, ...options })));
  await ecouler(0);
  return libre;
}
function visibilite(valeur: DocumentVisibilityState) {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => valeur });
  document.dispatchEvent(new Event('visibilitychange'));
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-28T10:00:00'));
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal('speechSynthesis', synthese);
  vi.stubGlobal('SpeechSynthesisUtterance', Parole);
  Object.defineProperty(navigator, 'vibrate', { configurable: true, value: vibrer });
  Object.defineProperty(navigator, 'wakeLock', {
    configurable: true, value: { request: async () => ({ released: false, release: async () => {} }) },
  });
  journal = [];
  voixInstallees = [voixDe('en-US', true), voixDe('fr-FR', false, 'distante'), voixDe('fr_FR', true, 'locale')];
  vibrer.mockClear();
  preferencesRecues.length = 0;
  visibilite('visible');
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, 'vibrate');
  Reflect.deleteProperty(navigator, 'wakeLock');
});

describe('voix', () => {
  // En premier : le déblocage n'a lieu qu'une fois.
  test('débloquée par une parole muette, avec la voix locale', () => {
    debloquerSon();
    debloquerSon();
    expect(journal).toEqual([{ texte: ' ', voix: 'locale', volume: 0 }]);
  });

  test('dit ce qui vient, puis le nom et les consignes ; uniquement avec la voix de l’appareil', async () => {
    await ouvrir();
    await ecouler(700);
    expect(dit()).toEqual(['Prépare-toi.', 'Ensuite\u00a0: Marche sur place.']);
    expect(journal.every((p) => !p || p.voix === 'locale')).toBe(true);
    oublier();
    await ecouler(10_000);
    expect(dit()).toEqual(['Marche sur place.', 'Premier repère de marche-sur-place.']);
    // Coupée avant de parler à nouveau : jamais deux annonces l'une sur l'autre.
    expect(journal.findIndex((p) => p === null)).toBeLessThan(journal.findIndex((p) => p !== null));
  });

  test('chaque consigne est dite quand elle arrive à l’écran, à la suite, une seule fois', async () => {
    await ouvrir();
    await ecouler(12_000);
    expect(screen.getByText('Premier repère de marche-sur-place.')).toBeTruthy();
    oublier();
    await ecouler(14_000);
    expect(screen.getByText('Garde le dos droit.')).toBeTruthy();
    expect(journal).toEqual([{ texte: 'Garde le dos droit.', voix: 'locale', volume: 1 }]); // sans coupure
    await appuyer('Pause');
    oublier();
    await appuyer('Reprendre');
    await ecouler(700);
    expect(dit()).toEqual(['Marche sur place.']);
  });

  test('le côté est dit', async () => {
    await ouvrir();
    await ecouler(11_000);
    await appuyer('Passer');
    await ecouler(700);
    await appuyer('Passer');
    oublier();
    await ecouler(700);
    expect(dit().slice(0, 2)).toEqual(['Petite fente arrière.', 'Côté gauche.']);
  });

  test('se tait pour le compte à rebours', async () => {
    await ouvrir();
    await ecouler(10_000 + 26_000);
    oublier();
    await ecouler(1100); // 3 s avant la fin
    expect(journal.at(-1)).toBeNull();
    expect(dit()).toEqual([]);
  });

  test('coupée en pause ; au retour, seulement le nom', async () => {
    await ouvrir();
    await ecouler(12_000);
    oublier();
    await appuyer('Pause');
    expect(journal).toContain(null);
    await ecouler(5000);
    expect(dit()).toEqual([]);
    await appuyer('Reprendre');
    await ecouler(700);
    expect(dit()).toEqual(['Marche sur place.']);
  });

  test('pas de reprise de parole à quelques secondes de la fin', async () => {
    await ouvrir();
    await ecouler(10_000 + 27_000);
    await appuyer('Pause');
    oublier();
    await appuyer('Reprendre');
    await ecouler(700);
    expect(dit()).toEqual([]);
  });

  test('coupée en arrière-plan et en quittant', async () => {
    const rendu = await ouvrir();
    await ecouler(12_000);
    oublier();
    await act(async () => visibilite('hidden'));
    expect(journal).toEqual([null]);
    // La séance tourne encore en arrière-plan : rien n'y est dit.
    await ecouler(31_000);
    expect(titre()).toBe('Repos');
    expect(dit()).toEqual([]);
    await act(async () => visibilite('visible'));
    oublier();
    rendu.unmount();
    expect(journal).toContain(null);
  });

  test('désactivée dans les préférences, puis remise depuis la fenêtre', async () => {
    await ouvrir({ voix: false });
    await ecouler(2000);
    expect(dit()).toEqual([]);
    await appuyer('Sons, voix et vibrations');
    await act(async () => void fireEvent.click(screen.getByRole('checkbox', { name: /^Voix/ })));
    await ecouler(700);
    expect(dit()).toContain('Ensuite\u00a0: Marche sur place.');
  });

  test('aucune voix française sur l’appareil : rien n’est dit, et la fenêtre l’explique', async () => {
    voixInstallees = [voixDe('en-US', true), voixDe('fr-FR', false)];
    await ouvrir();
    await ecouler(15_000);
    expect(journal.every((p) => p === null)).toBe(true);
    expect(titre()).toBe('Marche sur place');
    await appuyer('Sons, voix et vibrations');
    expect(screen.getByRole('dialog').textContent).toContain('Aucune voix française sur cet appareil');
  });

  test('synthèse absente : la séance continue', async () => {
    vi.stubGlobal('speechSynthesis', undefined);
    await ouvrir();
    await ecouler(15_000);
    expect(titre()).toBe('Marche sur place');
  });
});

describe('vibrations', () => {
  test('au changement d’étape et pendant le compte à rebours', async () => {
    await ouvrir();
    await ecouler(10_100);
    expect(vibrer).toHaveBeenLastCalledWith([300]);
    vibrer.mockClear();
    await ecouler(30_000);
    expect(vibrer.mock.calls.map(([motif]) => motif.join())).toEqual(['60,80,60', '60', '60', '60', '100,100,100']);
  });

  test('désactivées : aucune', async () => {
    await ouvrir({ vibrations: false });
    await ecouler(45_000);
    expect(vibrer).not.toHaveBeenCalled();
  });

  test('impossibles sur l’appareil : la fenêtre le dit et la séance continue', async () => {
    Reflect.deleteProperty(navigator, 'vibrate');
    await ouvrir();
    await ecouler(11_000);
    expect(titre()).toBe('Marche sur place');
    await appuyer('Sons, voix et vibrations');
    expect(screen.getByRole('dialog').textContent).toContain('Impossibles sur cet appareil');
  });
});

describe('clavier', () => {
  test('Espace : pause et reprise ; flèche droite : passer ; Entrée : « C’est fait »', async () => {
    await ouvrir();
    await ecouler(12_000);
    expect(await touche(' ')).toBe(false); // l'écran ne défile pas
    expect(titre()).toBe('Pause');
    const fige = nombre();
    await ecouler(5000);
    expect(nombre()).toBe(fige);
    await touche(' ');
    expect(titre()).toBe('Marche sur place');
    await touche('ArrowRight');
    expect(titre()).toBe('Repos');
    await touche('ArrowRight');
    expect(titre()).toBe('Petite fente arrière');
    await touche('Enter');
    await touche('Enter');
    expect(titre()).toBe('Respiration calme');
  });

  test('Échap ouvre « Quitter » ; une fenêtre ouverte garde son clavier', async () => {
    await ouvrir();
    await ecouler(12_000);
    expect(await touche('Escape')).toBe(false);
    expect(screen.getByRole('dialog').textContent).toContain('Quitter la séance');
    await touche('ArrowRight');
    await touche(' ');
    await appuyer('Continuer la séance');
    expect(titre()).toBe('Marche sur place');
  });

  test('sur un bouton, Espace et Entrée gardent leur effet ; touches modifiées ou répétées ignorées', async () => {
    await ouvrir();
    await ecouler(12_000);
    expect(await touche(' ', bouton('J’ai mal'))).toBe(true);
    expect(await touche('Enter', bouton('Pause'))).toBe(true);
    await touche('ArrowRight', document.body, { altKey: true });
    await touche('ArrowRight', document.body, { repeat: true });
    await touche('p');
    expect(titre()).toBe('Marche sur place');
  });
});
