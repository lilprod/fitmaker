/** DONNÉES FACTICES : de la plus ancienne à la plus récente. */
import type { ResultatEtape, SeanceRealisee } from '../contrats';
import { SEANCE_FACTICE } from './seance';

const toutesFaites: readonly ResultatEtape[] = SEANCE_FACTICE.etapes.map((_, indexEtape) => ({
  indexEtape,
  resultat: 'faite',
}));

function realisee(numero: number, dateLocale: string, changements: Partial<SeanceRealisee> = {}): SeanceRealisee {
  return {
    id: `factice-realisee-${numero}`,
    seance: { ...SEANCE_FACTICE, id: `factice-seance-${numero}`, dateLocale },
    dateLocale,
    statut: 'terminee',
    actifSecondes: 360,
    resultats: toutesFaites,
    ressenti: 'bien',
    genes: [],
    ...changements,
  };
}

export const HISTORIQUE_FACTICE: readonly SeanceRealisee[] = [
  realisee(1, '2026-12-14'),
  realisee(2, '2026-12-17', { ressenti: 'trop_facile' }),
  realisee(3, '2026-12-19', {
    statut: 'abandonnee',
    actifSecondes: 120,
    resultats: toutesFaites.slice(0, 4),
    ressenti: null,
    genes: [{ zone: 'genou', exerciceId: 'factice-squat-chaise' }],
  }),
  realisee(4, '2026-12-22'),
  realisee(5, '2026-12-26', { ressenti: null }),
];
