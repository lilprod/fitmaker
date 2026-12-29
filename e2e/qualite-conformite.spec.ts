/**
 * La revérification de la séance ne doit jamais rejeter à tort : ni une séance que l'application
 * vient de proposer, ni une séance qu'elle a elle-même modifiée (gêne, « Trop dur », retour au
 * calme). Balayage sans navigateur, avec les fonctions que l'écran de séance appelle.
 */
import { expect, test } from '@playwright/test';
import { CATALOGUE } from '../src/contenu';
import type { Materiel, Profil, SeanceRealisee, ZoneSensible } from '../src/contrats';
import { conforme, proposer, sansSesGenes } from '../src/ecrans/seanceDuJour';
import { ajouterGene, ecourterSeance, exerciceConcerne, remplacerExercice } from '../src/moteur';
import { DATE, PROFIL, faite } from './aide';

/** Tirage reproductible : les mêmes cas à chaque passage. */
function tirage(graine: number) {
  let e = graine;
  const suivant = () => (e = (e * 48271) % 2147483647) / 2147483647;
  return <T>(liste: readonly T[]) => liste[Math.floor(suivant() * liste.length)]!;
}

const ZONES: readonly ZoneSensible[] = ['nuque', 'epaule', 'poignet', 'dos', 'hanche', 'genou', 'cheville'];
const MATERIEL: readonly Materiel[] = ['tapis', 'chaise', 'mur', 'halteres', 'elastique'];

const HISTORIQUES: Record<string, () => SeanceRealisee[]> = {
  vide: () => [],
  reguliere: () => [faite('a', '2026-12-22'), faite('b', '2026-12-24')],
  trop_dur: () => [faite('a', '2026-12-24', { ressenti: 'trop_dur' })],
  trop_facile: () => [
    faite('a', '2026-12-22', { ressenti: 'trop_facile' }), faite('b', '2026-12-24', { ressenti: 'trop_facile' }),
  ],
  absence: () => [faite('a', '2026-11-20')],
  gene: () => [faite('a', '2026-12-24', { statut: 'abandonnee', genes: [{ zone: 'genou', exerciceId: 'demi-squat' }] })],
  faite_le_jour: () => [faite('a', DATE)],
};

test('aucun faux rejet : séances proposées, puis modifiées par la personne', () => {
  test.setTimeout(120_000);
  const faux: string[] = [];
  let proposees = 0;
  let modifiees = 0;
  for (let cas = 1; cas <= 1500; cas++) {
    const choisir = tirage(cas);
    const profil: Profil = {
      ...PROFIL,
      niveau: choisir([1, 2, 3] as const),
      objectif: choisir(['bouger_plus', 'renforcement', 'cardio', 'mobilite'] as const),
      minutesParSeance: choisir([10, 15, 20, 30] as const),
      sansSaut: choisir([true, false]),
      avisMedical: choisir(['non_necessaire', 'non_necessaire', 'obtenu', 'conseille'] as const),
      zonesSensibles: choisir([[], [], ['genou'], ['dos'], ['hanche', 'genou'], ['epaule', 'poignet']] as const),
      materiel: choisir([[], MATERIEL, ['tapis'], ['chaise', 'mur']] as const),
    };
    const nom = choisir(Object.keys(HISTORIQUES));
    const historique = HISTORIQUES[nom]!();
    const minutes = choisir([null, null, 10, 30] as const);
    const { entree, resultat } = proposer(profil, historique, { date: DATE, variante: choisir([0, 1, 2]), minutes });
    if (!resultat.ok) continue;
    proposees++;
    let seance = resultat.seance;
    const qui = () => `cas ${cas} (${nom}, niveau ${profil.niveau}, ${entree.profil.minutesParSeance} min)`;
    const actuel = entree.profil;
    if (!conforme(seance, 0, actuel, historique)) faux.push(`${qui()} : refusée dès « Commencer »`);

    let courante = entree;
    let index = 0;
    const genes: { zone: ZoneSensible; exerciceId: string }[] = [];
    const gestes: string[] = [];
    for (let pas = 0; pas < 3; pas++) {
      index += choisir([1, 2, 3, 4]);
      if (index >= seance.etapes.length - 1) break;
      const geste = choisir(['trop_dur', 'trop_dur', 'gene', 'gene', 'calme'] as const);
      let suite;
      try {
        if (geste === 'calme') suite = ecourterSeance(seance, index, courante);
        else if (geste === 'trop_dur') suite = remplacerExercice(seance, index, { type: 'trop_dur' }, courante);
        else {
          const concerne = exerciceConcerne(seance, index);
          const zones = CATALOGUE.find((e) => e.id === concerne)!.zonesSollicitees;
          const zone = zones.length ? choisir(zones) : choisir(ZONES);
          genes.push({ zone, exerciceId: concerne });
          const avant = courante;
          courante = ajouterGene(avant, seance, concerne, zone);
          suite = remplacerExercice(seance, index, { type: 'gene', zone }, avant);
        }
      } catch {
        break; // le moteur refuse : le lecteur propose d'arrêter
      }
      if (!suite.ok) break;
      seance = suite.seance;
      gestes.push(`${geste}@${index}`);
      modifiees++;
      // Ce que l'écran de séance relit : sa propre entrée, notée dès la première gêne.
      const notee: SeanceRealisee = {
        id: seance.id, seance, dateLocale: seance.dateLocale, statut: 'abandonnee', actifSecondes: 60,
        resultats: [], ressenti: null, genes,
      };
      const relu = genes.length ? [...historique, notee] : historique;
      if (!conforme(seance, index, profil, sansSesGenes(relu, seance.id))) {
        faux.push(`${qui()} : refusée après ${gestes.join(', ')}`);
        break;
      }
    }
  }
  console.log(`${proposees} séances proposées, ${modifiees} modifications contrôlées, ${faux.length} refus à tort`);
  expect(proposees).toBeGreaterThan(800);
  expect(faux.slice(0, 10)).toEqual([]);
});
