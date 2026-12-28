/**
 * Bips de séance, synthétisés (WebAudio) : aucun fichier à charger. Tout échec est muet : la séance
 * reste utilisable sans son.
 */
import type { Etape, SignalLecteur } from '../contrats';
import { debloquerVoix } from './voix';

export type Son = 'effort' | 'repos' | 'compte' | 'mi_temps' | 'fin';

/** [fréquence en Hz, début en s, durée en s] */
const NOTES: Record<Son, readonly (readonly [number, number, number])[]> = {
  effort: [[1320, 0, 0.45]],
  repos: [[660, 0, 0.18], [440, 0.22, 0.3]],
  compte: [[880, 0, 0.12]],
  mi_temps: [[990, 0, 0.08], [990, 0.16, 0.08]],
  fin: [[660, 0, 0.18], [880, 0.2, 0.18], [1320, 0.4, 0.6]],
};

let contexte: AudioContext | null = null;

function creerContexte(): AudioContext | null {
  const fenetre = globalThis as typeof globalThis & { webkitAudioContext?: typeof AudioContext };
  const Constructeur = fenetre.AudioContext ?? fenetre.webkitAudioContext;
  return Constructeur ? new Constructeur() : null;
}

/**
 * À appeler dans le gestionnaire d'un geste (« Commencer », « Reprendre ») : iOS n'autorise le son et
 * la voix que là. Sans effet s'ils sont déjà débloqués.
 */
export function debloquerSon(): void {
  debloquerVoix();
  try {
    contexte ??= creerContexte();
    if (!contexte || contexte.state === 'running') return;
    void contexte.resume().catch(() => {});
    // Anciens iOS : il faut aussi jouer quelque chose pendant le geste.
    const silence = contexte.createBufferSource();
    silence.buffer = contexte.createBuffer(1, 1, 22050);
    silence.connect(contexte.destination);
    silence.start();
  } catch {
    // Pas de son : le texte suffit.
  }
}

export const sonDisponible = (): boolean => contexte?.state === 'running';

export function jouerSon(son: Son): void {
  // Un son programmé sur un contexte endormi sortirait plus tard, à contretemps.
  if (!contexte || contexte.state !== 'running') return;
  try {
    for (const [frequence, debut, duree] of NOTES[son]) {
      const depart = contexte.currentTime + debut;
      const note = contexte.createOscillator();
      const volume = contexte.createGain();
      note.type = 'triangle';
      note.frequency.value = frequence;
      volume.gain.setValueAtTime(0, depart);
      volume.gain.linearRampToValueAtTime(0.6, depart + 0.01);
      volume.gain.linearRampToValueAtTime(0, depart + duree);
      note.connect(volume);
      volume.connect(contexte.destination);
      note.start(depart);
      note.stop(depart + duree);
    }
  } catch {
    // Idem.
  }
}

/** Un seul son par lot : après un ralentissement, les signaux en retard ne s'empilent pas. */
export function sonDesSignaux(signaux: readonly SignalLecteur[], etapes: readonly Etape[]): Son | null {
  if (signaux.some((s) => s.type === 'fin_seance')) return 'fin';
  const debut = signaux.findLast((s) => s.type === 'debut_etape');
  if (debut) return etapes[debut.indexEtape]?.type === 'repos' ? 'repos' : 'effort';
  if (signaux.some((s) => s.type === 'compte_a_rebours')) return 'compte';
  return signaux.some((s) => s.type === 'mi_temps') ? 'mi_temps' : null;
}
