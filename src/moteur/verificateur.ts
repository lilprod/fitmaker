/**
 * Contrôle indépendant des règles R1 à R8 et de la progression (docs/SANTE_SECURITE.md, sections 2 et 3).
 * N'importe que des types : aucun filtre ni calcul du générateur, pour qu'une même erreur
 * ne passe pas deux fois.
 */
import type {
  DateLocale, EntreeGenerateur, Etape, Exercice, Phase, Seance, SeanceRealisee, ZoneSensible,
} from '../contrats';

export interface Violation {
  regle: 'R1' | 'R2' | 'R3' | 'R4' | 'R5' | 'R6' | 'R7' | 'R8' | 'progression' | 'structure';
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

// ── Progression : le volume est la part de la séance passée à l'effort, repos exclus. ──

/** Sous 15 %, le volume n'a plus à baisser ; les arrondis de calcul sont tolérés. */
const VOLUME_PLANCHER = 0.15;
const ARRONDI = 1e-9;

function volume(etapes: readonly Etape[]): number {
  let effort = 0;
  let total = 0;
  for (const etape of etapes) {
    total += secondes(etape);
    if (etape.type === 'exercice' && etape.phase === 'principal') effort += secondes(etape);
  }
  return effort / total;
}

/** Volume d'une séance passée. NaN si elle ne permet pas de comparer : gêne, ou effort presque nul. */
function volumePasse(passee: SeanceRealisee): number {
  const v = volume(passee.seance.etapes);
  return passee.genes.length > 0 || v < 0.1 ? NaN : v;
}

/** Vrai si plus de 14 jours séparent `date` de la dernière séance terminée parmi les `n` premières. */
function apresAbsence(passees: readonly SeanceRealisee[], n: number, date: DateLocale): boolean {
  let i = n - 1;
  while (i >= 0 && passees[i]!.statut !== 'terminee') i--;
  return i >= 0 && !(numeroDeJour(date) - numeroDeJour(passees[i]!.dateLocale) <= 14);
}

/** Volume établi par ces séances. NaN si aucune ne permet de comparer. */
function volumeEtabli(passees: readonly SeanceRealisee[]): number {
  return passees.reduce((herite, passee, i) => {
    const terminee = passee.statut === 'terminee';
    const absence = apresAbsence(passees, i, passee.dateLocale);
    // Essai abandonné après une absence : son volume était déjà réduit de 30 %, il ne l'est pas deux fois.
    const v = volumePasse(passee) / (absence && !terminee ? 0.7 : 1);
    const permis = absence && terminee ? 0.7 * herite : herite;
    if (passee.ressenti === 'trop_dur') return 0.9 * (Number.isNaN(permis) ? v : permis);
    if (Number.isNaN(v)) return permis;
    if (Number.isNaN(herite) || (absence && terminee)) return v;
    return terminee ? Math.max(herite, v) : herite;
  }, NaN);
}

/** « Trop facile » deux fois de suite, sans rien qui invite à la prudence. */
function hausseMeritee(seance: Seance, passees: readonly SeanceRealisee[], { profil, catalogue, dateLocale }: EntreeGenerateur) {
  let suite = 0;
  for (let i = passees.length - 1; i >= 0; i--) {
    const p = passees[i]!;
    if (p.ressenti !== 'trop_facile' || p.statut !== 'terminee') break;
    suite++;
    if (apresAbsence(passees, i, p.dateLocale)) break;
  }
  if (suite === 0 || suite % 2 === 1 || apresAbsence(passees, passees.length, dateLocale) || profil.avisMedical === 'conseille') return false;
  const aujourdhui = numeroDeJour(dateLocale);
  if (passees.some((p) => p.genes.length > 0 && proches(numeroDeJour(p.dateLocale), aujourdhui))) return false;

  const niveauDe = (etapes: readonly Etape[]) => {
    let niveau = 0;
    for (const e of etapes) {
      if (e.type === 'repos' || e.phase !== 'principal') continue;
      niveau = Math.max(niveau, catalogue.find((x) => x.id === e.exerciceId)?.niveau ?? 0);
    }
    return niveau;
  };
  const deux = passees.slice(-2);
  const vraimentFaites = deux.every((p) => {
    const reste = p.seance.etapes.map((e, i) =>
      p.resultats.some((x) => x.indexEtape === i && x.resultat === 'faite') ? e : ({ ...e, phase: 'echauffement' } as Etape));
    return volume(reste) >= 0.85 * volumePasse(p);
  });
  const dureeDe = (etapes: readonly Etape[]) => etapes.reduce((t, e) => t + secondes(e), 0);
  // Un seul levier : ni exercices plus durs, ni séance nettement plus longue en même temps.
  return vraimentFaites
    && niveauDe(seance.etapes) <= Math.max(...deux.map((p) => niveauDe(p.seance.etapes)))
    && dureeDe(seance.etapes) <= 1.25 * dureeDe(deux[1]!.seance.etapes);
}

/** Message de faute, ou null si le volume convient. */
function controlerProgression(seance: Seance, entree: EntreeGenerateur): string | null {
  // Une gêne notée en cours de route met déjà cette séance dans l'historique.
  const passees = entree.historique.filter((p) => p.seance.id !== seance.id);
  const actuel = volume(seance.etapes);
  const trop = (borne: number) => actuel > Math.max(VOLUME_PLANCHER, borne) + ARRONDI;
  const etabli = volumeEtabli(passees);
  const pourcent = (x: number) => `${(100 * x).toFixed(1)} %`;

  if (apresAbsence(passees, passees.length, entree.dateLocale)) {
    const faite = volumePasse(passees.findLast((p) => p.statut === 'terminee')!);
    return trop(0.7 * etabli) || trop(0.7 * faite) ? `volume ${pourcent(actuel)} après une absence, au-dessus de 70 % de ${pourcent(etabli)}` : null;
  }
  const derniere = passees.at(-1);
  if (derniere?.ressenti === 'trop_dur' && trop(0.9 * volumePasse(derniere))) {
    return `volume ${pourcent(actuel)} après une séance trop dure à ${pourcent(volumePasse(derniere))}`;
  }
  if (!trop(etabli)) return null;
  const merite = hausseMeritee(seance, passees, entree);
  if (merite && !trop(1.1 * volumePasse(derniere!))) return null;
  return `volume ${pourcent(actuel)}, ${merite ? 'plus de 10 % au-dessus de' : 'hausse non permise depuis'} ${pourcent(etabli)}`;
}

/**
 * Liste toutes les fautes ; vide si la séance est conforme.
 * `depuisEtape` : pour une séance modifiée en cours de route, les étapes déjà vécues ne sont
 * plus jugées une à une, mais comptent toujours pour l'échauffement et l'alternance.
 * `ecourtee` : l'échauffement et la partie principale ont pu être interrompus ; en échange, il ne
 * doit plus rester que du retour au calme à partir de `depuisEtape`. Sa progression n'est pas jugée.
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

  if (!ecourtee) {
    const faute = controlerProgression(seance, entree);
    if (faute) signaler('progression', null, faute);
  }

  const total = etapes.reduce((somme, etape) => somme + secondes(etape), 0);
  if (Math.abs(total - seance.dureeEstimeeSecondes) > 0.5) {
    signaler('structure', null, `durée annoncée ${seance.dureeEstimeeSecondes} s, réelle ${total} s`);
  }
  return violations;
}
