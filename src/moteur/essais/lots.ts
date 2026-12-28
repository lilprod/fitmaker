/**
 * Vérifications longues, découpées en lots : un fichier de test par lot, donc un cœur par lot.
 * Par défaut, un échantillon rapide. Tout, avec la liste des refus du vrai catalogue :
 * `VITE_EXHAUSTIF=1 npx vitest run src/moteur/essais --maxWorkers=100% --silent=false`
 */
import { expect, test } from 'vitest';
import type { EntreeGenerateur, Mouvement, Profil, SeanceRealisee, ZoneSensible } from '../../contrats';
import { CATALOGUE as REEL } from '../../contenu';
import { ajouterGene, genererSeance, remplacerExercice, verifierSeance } from '..';
import { creerAleatoire } from '../aleatoire';
import { CATALOGUE, COMBINAISONS_MATERIEL, COMBINAISONS_ZONES, entree } from './catalogue';
import { faite, jour, part } from './historique';

const LOTS = 4;
const exhaustif = Boolean(import.meta.env.VITE_EXHAUSTIF);
const NIVEAUX = [1, 2, 3] as const;
const OBJECTIFS = ['bouger_plus', 'renforcement', 'cardio', 'mobilite'] as const;
const DUREES = [10, 15, 20, 30] as const;
const AVIS = ['non_necessaire', 'conseille', 'obtenu'] as const;

function* profils(avis: readonly Profil['avisMedical'][]): Generator<Partial<Profil>> {
  for (const niveau of NIVEAUX)
    for (const objectif of OBJECTIFS)
      for (const minutesParSeance of DUREES)
        for (const materiel of COMBINAISONS_MATERIEL)
          for (const sansSaut of [false, true])
            for (const avisMedical of avis)
              for (const zonesSensibles of COMBINAISONS_ZONES)
                yield { niveau, objectif, minutesParSeance, materiel, sansSaut, avisMedical, zonesSensibles };
}

/** Fautes d'une séance neuve ; la durée doit être tenue. */
function fautesDe(e: EntreeGenerateur): string[] | 'refus' {
  const resultat = genererSeance(e);
  if (!resultat.ok) return 'refus';
  const { dureeEstimeeSecondes } = resultat.seance;
  const ecart = dureeEstimeeSecondes / (e.profil.minutesParSeance * 60) - 1;
  const fautes = verifierSeance(resultat.seance, e).map((v) => `${v.regle} ${v.message}`);
  return Math.abs(ecart) > 0.1 ? [...fautes, `durée ${ecart}`] : fautes;
}

/** Refus du vrai catalogue, regroupés : ce sont des manques de contenu, pas des fautes du moteur. */
function creerRefus() {
  const lignes = new Map<string, { nombre: number; manquants: Set<Mouvement> }>();
  return {
    noter(cle: string, manquants: readonly Mouvement[]) {
      const ligne = lignes.get(cle) ?? { nombre: 0, manquants: new Set() };
      ligne.nombre++;
      for (const m of manquants) ligne.manquants.add(m);
      lignes.set(cle, ligne);
    },
    afficher(titre: string) {
      if (!exhaustif) return;
      console.log(`${titre}\n${[...lignes].map(([cle, l]) => `REFUS ${l.nombre} × ${cle} : ${[...l.manquants].join()}`).join('\n')}`);
    },
  };
}

function profilsSynthetiques(lot: number) {
  test('tous les profils, 0 à 2 zones sensibles : aucune violation, durée à ±10 %', { timeout: 3_600_000 }, () => {
    // Échantillon : un profil sur 7 (premier avec toutes les dimensions, donc chaque paire de valeurs passe).
    const fautes: string[] = [];
    let numero = 0;
    let seances = 0;
    for (const profil of profils(AVIS)) {
      numero++;
      if (numero % LOTS !== lot || (!exhaustif && numero % 7 !== 0)) continue;
      for (let graine = 0; graine < (exhaustif ? 20 : 1); graine++) {
        const e = entree(profil, { graine: exhaustif ? graine : numero });
        const resultat = fautesDe(e);
        seances++;
        if (resultat === 'refus' || resultat.length > 0) fautes.push(`${resultat} ${JSON.stringify(profil)} graine ${e.graine}`);
      }
    }
    expect(fautes.slice(0, 5)).toEqual([]);
    expect(numero).toBe(267_264);
    expect(seances).toBe(exhaustif ? 1_336_320 : 9545);
  });
}

function profilsReels(lot: number) {
  test('vrai catalogue, tous les profils : conforme ou refusée, jamais fautive', { timeout: 3_600_000 }, () => {
    const refus = creerRefus();
    const fautes: string[] = [];
    let numero = 0;
    let seances = 0;
    // Un avis conseillé revient exactement au niveau 1 sans saut, déjà parcouru ici.
    for (const profil of profils(['non_necessaire'])) {
      numero++;
      if (numero % LOTS !== lot || (!exhaustif && numero % 7 !== 0)) continue;
      for (let graine = 0; graine < (exhaustif ? 20 : 1); graine++) {
        const e = entree(profil, { catalogue: REEL, graine: exhaustif ? graine : numero });
        const resultat = fautesDe(e);
        if (resultat === 'refus') {
          const detail = genererSeance(e);
          const { niveau, objectif, minutesParSeance, zonesSensibles } = e.profil;
          refus.noter(`${zonesSensibles.join('+') || 'aucune zone'}, niveau ${niveau}, ${objectif}, ${minutesParSeance} min`,
            detail.ok ? [] : detail.mouvementsManquants);
        } else {
          seances++;
          if (resultat.length > 0) fautes.push(`${resultat} ${JSON.stringify(profil)} graine ${graine}`);
        }
      }
    }
    expect(fautes.slice(0, 5)).toEqual([]);
    expect(seances).toBeGreaterThan(0);
    refus.afficher(`Lot ${lot}, vrai catalogue (${REEL.length} exercices) : ${seances} séances`);
  });

  test('vrai catalogue, remplacement à chaque étape : jamais fautif', { timeout: 3_600_000 }, () => {
    const refus = creerRefus();
    let numero = 0;
    let remplacements = 0;
    for (const [niveau, materiel] of [[1, []], [2, []], [3, COMBINAISONS_MATERIEL.at(-1)!]] as const)
      for (const zonesSensibles of COMBINAISONS_ZONES)
        for (const objectif of OBJECTIFS)
          for (const minutesParSeance of DUREES)
            for (let graine = 0; graine < (exhaustif ? 20 : 1); graine++) {
              numero++;
              if (numero % LOTS !== lot || (!exhaustif && numero % 3 !== 0)) continue;
              const e = entree({ niveau, materiel, zonesSensibles, objectif, minutesParSeance }, { catalogue: REEL, graine });
              const resultat = genererSeance(e);
              if (!resultat.ok) continue; // déjà compté ci-dessus
              const { seance } = resultat;
              seance.etapes.forEach((etape, index) => {
                if (etape.type === 'repos') return;
                const zone: ZoneSensible | undefined = REEL.find((x) => x.id === etape.exerciceId)?.zonesSollicitees[0];
                for (const motif of [{ type: 'trop_dur' } as const, ...(zone ? [{ type: 'gene', zone } as const] : [])]) {
                  const suite = remplacerExercice(seance, index, motif, e);
                  if (!suite.ok) {
                    refus.noter(`${motif.type} sur ${etape.exerciceId} (${etape.phase}), ${zonesSensibles.join('+') || 'aucune zone'}`,
                      suite.mouvementsManquants);
                    continue;
                  }
                  remplacements++;
                  const juge = motif.type === 'gene' ? ajouterGene(e, seance, etape.exerciceId, motif.zone) : e;
                  expect(verifierSeance(suite.seance, juge, index)).toEqual([]);
                }
              });
            }
    expect(remplacements).toBeGreaterThan(0);
    refus.afficher(`Lot ${lot}, vrai catalogue : ${remplacements} remplacements`);
  });
}

function vies(lot: number) {
  test('des mois de séances au hasard : règles et progression tenues, séance courte seulement si le volume l’impose', { timeout: 3_600_000 }, () => {
    const hasard = creerAleatoire(100 + lot);
    const parmi = <T,>(liste: readonly T[]) => liste[Math.floor(hasard() * liste.length)]!;
    const refus = creerRefus();
    const bilan = { seances: 0, refus: 0, courtes: 0, courteMax: 0, hausses: 0, remplacements: 0, remplacementsRefuses: 0 };
    for (let personne = 0; personne < (exhaustif ? 1200 : 60); personne++) {
      const catalogue = personne % 2 ? REEL : CATALOGUE;
      let profil: Partial<Profil> = {
        niveau: parmi(NIVEAUX), objectif: parmi(OBJECTIFS), minutesParSeance: parmi(DUREES), avisMedical: parmi(AVIS),
        materiel: parmi(COMBINAISONS_MATERIEL), sansSaut: hasard() < 0.5, zonesSensibles: parmi(COMBINAISONS_ZONES),
      };
      const enForme = hasard();
      const historique: SeanceRealisee[] = [];
      let date = 0;
      for (let n = 0; n < 24; n++) {
        date += hasard() < 0.1 ? 15 + Math.floor(hasard() * 30) : Math.floor(hasard() * 5);
        if (hasard() < 0.05) profil = { ...profil, niveau: parmi(NIVEAUX) };
        const duJour = hasard() < 0.1 ? { ...profil, minutesParSeance: parmi(DUREES) } : profil;
        const e = entree(duJour, { catalogue, historique: [...historique], dateLocale: jour(date), graine: 100 * personne + n });
        const resultat = genererSeance(e);
        if (!resultat.ok) {
          bilan.refus++;
          const { niveau, zonesSensibles, objectif, minutesParSeance, avisMedical } = e.profil;
          refus.noter(`${catalogue === REEL ? 'vrai catalogue' : 'synthétique'}, ${zonesSensibles.join('+') || 'aucune zone'}, niveau ${
            avisMedical === 'conseille' ? 1 : niveau}, ${objectif}, ${minutesParSeance} min`, resultat.mouvementsManquants);
          // Seules les gênes peuvent en être la cause, jamais la progression.
          const sansVolume = historique.map((x) => ({ ...x, ressenti: null, seance: { ...x.seance, etapes: [] } }));
          expect(genererSeance({ ...e, historique: sansVolume }).ok).toBe(false);
          continue;
        }
        const { seance } = resultat;
        bilan.seances++;
        expect(verifierSeance(seance, e)).toEqual([]);

        const ecart = seance.dureeEstimeeSecondes / (e.profil.minutesParSeance * 60) - 1;
        expect(ecart).toBeLessThanOrEqual(0.1);
        const derniere = historique.at(-1);
        if (ecart < -0.1) {
          // Seulement près du volume plancher, quand ni les repos ni les phases douces ne suffisent.
          expect(part(seance)).toBeLessThan(0.21);
          bilan.courtes++;
          bilan.courteMax = Math.min(bilan.courteMax, ecart);
        }
        if (derniere?.ressenti === 'trop_facile' && derniere.genes.length === 0 && part(seance) > part(derniere.seance) * 1.02) bilan.hausses++;

        if (n % 6 === 5) {
          const index = seance.etapes.findIndex((x, i) => x.type === 'exercice' && i >= hasard() * (seance.etapes.length - 1));
          const etape = seance.etapes[Math.max(1, index)]!;
          const exerciceId = etape.type === 'exercice' ? etape.exerciceId : '';
          const zone = catalogue.find((x) => x.id === exerciceId)?.zonesSollicitees[0] ?? 'dos';
          for (const motif of [{ type: 'trop_dur' }, { type: 'gene', zone }] as const) {
            const suite = remplacerExercice(seance, Math.max(1, index), motif, e);
            if (!suite.ok) { bilan.remplacementsRefuses++; continue; }
            bilan.remplacements++;
            const juge = motif.type === 'gene' ? ajouterGene(e, seance, exerciceId, zone) : e;
            expect(verifierSeance(suite.seance, juge, Math.max(1, index))).toEqual([]);
          }
        }

        const arretee = hasard() < 0.12;
        const tirage = hasard();
        const nombreFaites = arretee ? Math.floor(hasard() * seance.etapes.length) : seance.etapes.length;
        historique.push(faite(seance, e.dateLocale, {
          statut: arretee ? 'abandonnee' : 'terminee',
          resultats: seance.etapes.slice(0, nombreFaites).map((_, indexEtape) => ({ indexEtape, resultat: 'faite' })),
          ressenti: tirage < 0.2 ? null : tirage < 0.2 + 0.7 * enForme ? 'trop_facile' : tirage < 0.85 ? 'bien' : 'trop_dur',
          genes: hasard() < 0.04 ? [{ zone: 'genou', exerciceId: 'squat' }] : [],
        }));
      }
    }
    expect(bilan.hausses).toBeGreaterThan(0);
    refus.afficher(`Lot ${lot}, historiques : ${JSON.stringify(bilan)}`);
  });
}

export function verifierLot(lot: number) {
  profilsSynthetiques(lot);
  profilsReels(lot);
  vies(lot);
}
