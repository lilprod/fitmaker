/** P5 : la fiche d'un exercice. */
import { useCallback } from 'react';
import { useNavigate, useParams } from 'react-router';
import type { Cible, Exercice, Profil, SeanceRealisee } from '../contrats';
import { CATALOGUE } from '../contenu';
import { zonesExcluesParGenes } from '../moteur';
import { Bouton, Ecran, EtatVide, FicheExercice, Message, NOMS_NIVEAUX, PICTO_BOUGER, Section } from '../ui';
import { useApplication } from './application';
import { Barre } from './Barre';
import { useAujourdhui, useLecture } from './lecture';
import { useOnglet, useRetour } from './navigation';
import { nomsMateriel, ZONES } from './textes';

const dose = (c: Cible, parCote: boolean) =>
  `${c.type === 'duree' ? `${c.secondes} s` : `${c.nombre} fois`}${parCote ? ' par côté' : ''}`;

/** Pourquoi les séances ne le proposent pas, si c'est le cas. Mêmes règles que le générateur. */
function ecarte(e: Exercice, profil: Profil, historique: readonly SeanceRealisee[], aujourdhui: string) {
  // R8 : un exercice signalé douloureux est écarté 14 jours.
  const signale = historique.some(
    (s) =>
      !(Date.parse(aujourdhui) - Date.parse(s.dateLocale) > 14 * 86_400_000) && s.genes.some((g) => g.exerciceId === e.id),
  );
  if (signale) {
    return 'Tu as signalé une gêne avec cet exercice : tes séances l’écartent pendant 14 jours. Si la gêne dure, parles-en à un professionnel de santé.';
  }
  const zones = new Set([...profil.zonesSensibles, ...zonesExcluesParGenes(historique, aujourdhui)]);
  const zone = e.zonesSollicitees.find((z) => zones.has(z));
  if (zone) {
    return `Il sollicite une zone que tes séances ménagent : ${ZONES[zone].toLocaleLowerCase('fr')}. Elles prennent d’autres exercices.`;
  }
  const doux = profil.avisMedical === 'conseille';
  if (e.impact === 'saut' && (doux || profil.sansSaut)) return 'Il comporte un saut, et tes séances n’en ont pas.';
  if (e.niveau > (doux ? 1 : profil.niveau)) return 'Il est d’un niveau au-dessus de tes séances actuelles.';
  if (e.materiel.some((m) => !profil.materiel.includes(m))) return 'Il demande du matériel que tu n’as pas indiqué.';
  return null;
}

export function Fiche() {
  const { id } = useParams();
  const { depot } = useApplication();
  const naviguer = useNavigate();
  const retour = useRetour();
  const allerOnglet = useOnglet();
  const aujourdhui = useAujourdhui();
  const lire = useCallback(
    async () => ({ profil: await depot.lireProfil(), historique: await depot.lireHistorique() }),
    [depot],
  );
  const { lecture, recharger } = useLecture(lire);
  const onglets = <Barre actif="exercices" />;
  const exercice = CATALOGUE.find((e) => e.id === id);

  if (!exercice) {
    return (
      <Ecran onglets={onglets}>
        <Section>
          <h1 className="hors-ecran">Exercices</h1>
          <EtatVide
            animation={PICTO_BOUGER}
            titre="Cet exercice n’est plus dans la liste"
            action={<Bouton onClick={() => allerOnglet('/exercices')}>Voir tous les exercices</Bouton>}
          >
            Le lien est peut-être ancien.
          </EtatVide>
        </Section>
      </Ecran>
    );
  }

  const variante = (autre: string | null) => {
    const v = CATALOGUE.find((e) => e.id === autre);
    return v ? { nom: v.nom, animation: v.animation, onOuvrir: () => void naviguer(`/exercices/${v.id}`) } : null;
  };
  const raison =
    lecture.etat === 'pret' && lecture.donnees.profil
      ? ecarte(exercice, lecture.donnees.profil, lecture.donnees.historique, aujourdhui)
      : null;

  return (
    <FicheExercice
      // Une variante repart du haut, démonstration en mouvement.
      key={exercice.id}
      nom={exercice.nom}
      animation={exercice.animation}
      reperes={[
        { titre: 'À faire', valeur: dose(exercice.cible, exercice.unilateral) },
        { titre: 'Niveau', valeur: NOMS_NIVEAUX[exercice.niveau] },
        { titre: 'Matériel', valeur: nomsMateriel(exercice.materiel) || 'Aucun' },
      ]}
      consignes={exercice.consignes}
      respiration={exercice.respiration}
      erreurs={exercice.erreursFrequentes}
      plusFacile={variante(exercice.plusFacileId)}
      plusDifficile={variante(exercice.plusDifficileId)}
      avis={
        lecture.etat === 'erreur' ? (
          <Message
            ton="attention"
            annoncer
            actions={<Bouton variante="secondaire" onClick={recharger}>Réessayer</Bouton>}
          >
            {lecture.message}
          </Message>
        ) : (
          raison && <Message titre="Pas dans tes séances">{raison}</Message>
        )
      }
      onRetour={() => retour('/exercices')}
      onglets={onglets}
    />
  );
}
