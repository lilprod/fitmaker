import type { EcourterSeance, Exercice } from '../contrats';
import { creerAleatoire, trierPar } from './aleatoire';
import { dureeTotale, garantir, numeroterSeries } from './etapes';
import { MINIMUM, MOUVEMENTS_DOUX, composerPhaseDouce, mouvementsAbsents } from './generateur';
import { calculerLimites, estAutorise } from './regles';
import { decouper } from './remplacement';

const PHASE = 'retour_au_calme';

/** Garde du retour au calme prévu ce qui reste permis, puis complète jusqu'à la durée minimale. */
export const ecourterSeance: EcourterSeance = (seance, indexEtape, entree) => {
  if (!seance.etapes[indexEtape]) throw new RangeError(`Aucune étape ${indexEtape}`);
  const limites = calculerLimites(entree);
  const permis = entree.catalogue.filter((e) => e.phases.includes(PHASE) && estAutorise(e, limites));
  const idsPermis = new Set(permis.map((e) => e.id));

  const debut = seance.etapes.slice(0, indexEtape);
  const gardees = decouper(seance.etapes.slice(indexEtape)).flatMap((m) =>
    m.type === 'passage' && m.etapes[0]!.phase === PHASE && idsPermis.has(m.etapes[0]!.exerciceId) ? m.etapes : [],
  );
  const calme = dureeTotale([...debut.filter((e) => e.type === 'exercice' && e.phase === PHASE), ...gardees]);

  let ajoutees: ReturnType<typeof composerPhaseDouce> = [];
  // Sans aucune étape à `indexEtape`, le lecteur ignorerait la nouvelle séance : il en faut une.
  if (gardees.length === 0 || calme < MINIMUM[PHASE]) {
    if (permis.length === 0) {
      return {
        ok: false, raison: 'catalogue_insuffisant', mouvementsManquants: mouvementsAbsents(MOUVEMENTS_DOUX[PHASE], permis),
      };
    }
    const hasard = creerAleatoire(seance.graine + indexEtape + 1);
    const dejaLa = (e: Exercice) => gardees.some((g) => g.exerciceId === e.id);
    const candidats = trierPar(permis, (e) => (dejaLa(e) ? 1 : 0) + hasard());
    ajoutees = composerPhaseDouce(candidats, PHASE, Math.max(1, MINIMUM[PHASE] - calme));
  }

  const etapes = numeroterSeries([...debut, ...gardees, ...ajoutees], indexEtape);
  const ecourtee = { ...seance, etapes, dureeEstimeeSecondes: dureeTotale(etapes) };
  return { ok: true, seance: garantir(ecourtee, entree, indexEtape, true) };
};
