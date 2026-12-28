/**
 * Contrôle indépendant des règles R1 à R8 (docs/SANTE_SECURITE.md, section 2).
 * N'importe que des types : aucun filtre ni calcul du générateur, pour qu'une même erreur
 * ne passe pas deux fois.
 */
import type { DateLocale, EntreeGenerateur, Etape, Exercice, Phase, Seance, ZoneSensible } from '../contrats';

export interface Violation {
  regle: 'R1' | 'R2' | 'R3' | 'R4' | 'R5' | 'R6' | 'R7' | 'R8' | 'structure';
  /** Null si la faute concerne la séance entière. */
  indexEtape: number | null;
  message: string;
}

const RANG: Record<Phase, number> = { echauffement: 0, principal: 1, retour_au_calme: 2 };

/** Numéro de jour grégorien, sans passer par `Date`. NaN si la date est illisible. */
function numeroDeJour(date: DateLocale): number {
  const [a = NaN, m = NaN, j = NaN] = date.split('-').map(Number);
  const decalage = m <= 2 ? 1 : 0;
  const an = a - decalage;
  const mois = m + 12 * decalage - 3;
  return j + Math.floor((153 * mois + 2) / 5) + 365 * an
    + Math.floor(an / 4) - Math.floor(an / 100) + Math.floor(an / 400);
}

/** Vrai sauf si l'on est certain que plus de 14 jours séparent les deux jours. */
const proches = (ancien: number, recent: number) => !(recent - ancien > 14);

function secondes(etape: Etape): number {
  if (etape.type === 'repos') return etape.secondes;
  const { cible } = etape;
  return cible.type === 'repetitions' ? cible.secondesParRepetition * cible.nombre : cible.secondes;
}

/**
 * Liste toutes les fautes ; vide si la séance est conforme.
 * `depuisEtape` : pour une séance modifiée en cours de route, les étapes déjà vécues ne sont
 * plus jugées une à une, mais comptent toujours pour l'échauffement et l'alternance.
 * `ecourtee` : l'échauffement et la partie principale ont pu être interrompus ; en échange, il ne
 * doit plus rester que du retour au calme à partir de `depuisEtape`.
 */
export function verifierSeance(
  seance: Seance,
  entree: EntreeGenerateur,
  depuisEtape = 0,
  ecourtee = false,
): readonly Violation[] {
  const { profil, catalogue, historique, dateLocale } = entree;
  const { etapes } = seance;
  const violations: Violation[] = [];
  const signaler = (regle: Violation['regle'], indexEtape: number | null, message: string) => {
    violations.push({ regle, indexEtape, message });
  };

  const fiches = new Map<string, Exercice>();
  for (const fiche of catalogue) fiches.set(fiche.id, fiche);

  // Gênes encore actives : par exercice, puis zones touchées deux fois.
  const aujourdhui = numeroDeJour(dateLocale);
  const genes: { zone: ZoneSensible; exerciceId: string; jour: number }[] = [];
  for (const passee of historique) {
    const jour = numeroDeJour(passee.dateLocale);
    for (const gene of passee.genes) genes.push({ ...gene, jour });
  }
  const exercicesGenants = new Set<string>();
  const zonesGenantes = new Set<ZoneSensible>();
  genes.forEach((gene, i) => {
    if (!proches(gene.jour, aujourdhui)) return;
    exercicesGenants.add(gene.exerciceId);
    genes.forEach((autre, k) => {
      if (k !== i && autre.zone === gene.zone && proches(autre.jour, gene.jour)) zonesGenantes.add(gene.zone);
    });
  });

  const temps: Record<Phase, number> = { echauffement: 0, principal: 0, retour_au_calme: 0 };
  let rang = 0;
  let suite = { mouvement: '', longueur: 0, passage: '' };

  etapes.forEach((etape, i) => {
    const aJuger = i >= depuisEtape;
    if (RANG[etape.phase] < rang) signaler('R6', i, `la phase ${etape.phase} revient trop tard`);
    rang = Math.max(rang, RANG[etape.phase]);
    if (ecourtee && aJuger && etape.phase !== 'retour_au_calme') signaler('R6', i, 'effort dans une séance écourtée');
    if (!(secondes(etape) > 0)) signaler('structure', i, 'durée nulle ou invalide');
    if (etape.type === 'repos') return;

    temps[etape.phase] += secondes(etape);
    const fiche = fiches.get(etape.exerciceId);
    if (!fiche) {
      if (aJuger) signaler('structure', i, `exercice inconnu : ${etape.exerciceId}`);
      return;
    }

    if (etape.phase === 'principal') {
      // Gauche puis droite forment un seul exercice ; une nouvelle série en est un autre.
      const passage = `${etape.exerciceId}#${etape.serie}`;
      const secondCote = etape.cote === 'droite' && passage === suite.passage;
      if (fiche.mouvement !== suite.mouvement) {
        suite = { mouvement: fiche.mouvement, longueur: 1, passage };
      } else if (!secondCote) {
        suite = { mouvement: fiche.mouvement, longueur: suite.longueur + 1, passage };
        if (suite.longueur > 2 && aJuger) signaler('R7', i, `${suite.longueur} exercices « ${fiche.mouvement} » de suite`);
      }
    }
    if (!aJuger) return;

    for (const zone of fiche.zonesSollicitees) {
      if (profil.zonesSensibles.includes(zone)) signaler('R1', i, `${fiche.id} sollicite ${zone}`);
      if (zonesGenantes.has(zone)) signaler('R8', i, `${fiche.id} sollicite ${zone}, gênée deux fois`);
    }
    if (exercicesGenants.has(fiche.id)) signaler('R8', i, `${fiche.id} a causé une gêne récente`);
    if (profil.sansSaut && fiche.impact !== 'sans_saut') signaler('R2', i, `${fiche.id} contient un saut`);
    if (fiche.niveau > profil.niveau) signaler('R3', i, `${fiche.id} est de niveau ${fiche.niveau}`);
    for (const objet of fiche.materiel) {
      if (!profil.materiel.includes(objet)) signaler('R4', i, `${fiche.id} demande : ${objet}`);
    }
    if (profil.avisMedical === 'conseille' && (fiche.niveau !== 1 || fiche.impact !== 'sans_saut')) {
      signaler('R5', i, `${fiche.id} est exclu tant qu'un avis médical est conseillé`);
    }

    if (!fiche.phases.includes(etape.phase)) signaler('structure', i, `${fiche.id} n'est pas prévu en ${etape.phase}`);
    if (fiche.unilateral !== (etape.cote !== null)) signaler('structure', i, `${fiche.id} : côté incohérent`);
    if (etape.cible.type !== fiche.cible.type) signaler('structure', i, `${fiche.id} : cible d'un autre type`);
    if (!(etape.serie >= 1 && etape.serie <= etape.series)) signaler('structure', i, 'numéro de série invalide');
    const voisine = etape.cote === 'gauche' ? etapes[i + 1] : etapes[i - 1];
    const coteAttendu = etape.cote === 'gauche' ? 'droite' : 'gauche';
    if (
      etape.cote !== null &&
      !(voisine?.type === 'exercice' && voisine.exerciceId === etape.exerciceId && voisine.cote === coteAttendu)
    ) {
      signaler('structure', i, `${fiche.id} : un seul côté est travaillé`);
    }
  });

  // Un repos de préparation peut précéder l'échauffement ; il n'en fait pas partie.
  const premiere = etapes[0]?.type === 'repos' && etapes[0].phase === 'echauffement' ? etapes[1] : etapes[0];
  const derniere = etapes.at(-1);
  if (!ecourtee && (premiere?.type !== 'exercice' || premiere.phase !== 'echauffement')) {
    signaler('R6', null, 'la séance ne commence pas par un échauffement');
  }
  if (derniere?.type !== 'exercice' || derniere.phase !== 'retour_au_calme') {
    signaler('R6', null, 'la séance ne finit pas par un retour au calme');
  }
  if (!ecourtee && temps.echauffement < 120) signaler('R6', null, `échauffement de ${temps.echauffement} s`);
  if (temps.retour_au_calme < 60) signaler('R6', null, `retour au calme de ${temps.retour_au_calme} s`);
  if (!ecourtee && temps.principal === 0) signaler('structure', null, 'aucun exercice principal');

  const total = etapes.reduce((somme, etape) => somme + secondes(etape), 0);
  if (Math.abs(total - seance.dureeEstimeeSecondes) > 0.5) {
    signaler('structure', null, `durée annoncée ${seance.dureeEstimeeSecondes} s, réelle ${total} s`);
  }
  return violations;
}
