import { expect, test } from 'vitest';
import type { Mouvement, ZoneSensible } from '../contrats';
import { CATALOGUE } from '../contenu';
import { COMBINAISONS_ZONES, entree } from './essais/catalogue';
import { ajouterGene, genererSeance, remplacerExercice, verifierSeance } from '.';

/**
 * Catalogue réel : une séance est conforme ou refusée, jamais fautive. Les refus sont des manques
 * du catalogue, pas des erreurs du moteur ; `VITE_EXHAUSTIF=1 npx vitest run src/moteur/contenu.test.ts --silent=false` les
 * affiche (20 graines au lieu de 2).
 */
test('catalogue réel : aucune séance ni aucun remplacement fautif', { timeout: 600_000 }, () => {
  const exhaustif = Boolean(import.meta.env.VITE_EXHAUSTIF);
  const refus = new Map<string, { nombre: number; manquants: Set<Mouvement> }>();
  const noter = (cle: string, manquants: readonly Mouvement[]) => {
    const ligne = refus.get(cle) ?? { nombre: 0, manquants: new Set() };
    ligne.nombre++;
    for (const m of manquants) ligne.manquants.add(m);
    refus.set(cle, ligne);
  };
  let seances = 0;
  let remplacements = 0;
  for (const zonesSensibles of COMBINAISONS_ZONES)
    for (const objectif of ['bouger_plus', 'renforcement', 'cardio', 'mobilite'] as const)
      for (const minutesParSeance of [10, 15, 20, 30] as const)
        for (let graine = 0; graine < (exhaustif ? 20 : 2); graine++) {
          const e = entree({ niveau: 1, materiel: [], zonesSensibles, objectif, minutesParSeance }, { catalogue: CATALOGUE, graine });
          const resultat = genererSeance(e);
          const zones = zonesSensibles.join('+') || 'aucune zone';
          if (!resultat.ok) { noter(`séance, ${zones}`, resultat.mouvementsManquants); continue; }
          const { seance } = resultat;
          seances++;
          expect(verifierSeance(seance, e)).toEqual([]);
          expect(Math.abs(seance.dureeEstimeeSecondes / (minutesParSeance * 60) - 1)).toBeLessThanOrEqual(0.1);

          seance.etapes.forEach((etape, index) => {
            if (etape.type === 'repos') return;
            const zone: ZoneSensible | undefined = CATALOGUE.find((x) => x.id === etape.exerciceId)?.zonesSollicitees[0];
            for (const motif of [{ type: 'trop_dur' } as const, ...(zone ? [{ type: 'gene', zone } as const] : [])]) {
              const suite = remplacerExercice(seance, index, motif, e);
              if (!suite.ok) { noter(`${motif.type} sur ${etape.exerciceId} (${etape.phase}), ${zones}`, suite.mouvementsManquants); continue; }
              remplacements++;
              const juge = motif.type === 'gene' ? ajouterGene(e, seance, etape.exerciceId, motif.zone) : e;
              expect(verifierSeance(suite.seance, juge, index)).toEqual([]);
            }
          });
        }
  expect(seances).toBeGreaterThan(0);
  expect(remplacements).toBeGreaterThan(0);
  if (exhaustif) {
    console.log(`${seances} séances, ${remplacements} remplacements`);
    for (const [cle, { nombre, manquants }] of refus) console.log(`${nombre} × ${cle} : ${[...manquants].join()}`);
  }
});
