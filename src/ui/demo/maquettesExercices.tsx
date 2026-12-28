import { useState } from 'react';
import type { Exercice, Materiel, Mouvement } from '../../contrats';
import { CATALOGUE } from '../../contenu';
import {
  Bouton, Ecran, EtatVide, FicheExercice, Filtres, GrilleExercices, Message, NOMS_NIVEAUX, PICTO_BOUGER, PICTO_MOBILITE, Section,
  TuileExercice, type GroupeFiltre,
} from '../index';
import { Barre } from './Barre';
import { dose, exercice } from './donnees';

const onglets = <Barre actif="exercices" />;
const rien = () => undefined;

const CORPS: readonly { valeur: string; titre: string; mouvements: readonly Mouvement[] }[] = [
  { valeur: 'jambes', titre: 'Jambes', mouvements: ['squat', 'fente', 'charniere_hanche'] },
  { valeur: 'haut', titre: 'Haut du corps', mouvements: ['pousser', 'tirer'] },
  { valeur: 'centre', titre: 'Ventre et dos', mouvements: ['gainage'] },
  { valeur: 'souffle', titre: 'Souffle', mouvements: ['cardio'] },
  { valeur: 'souplesse', titre: 'Souplesse', mouvements: ['mobilite', 'etirement'] },
];
const MATERIEL: Record<Materiel, string> = { tapis: 'Tapis', chaise: 'Chaise', mur: 'Mur', elastique: 'Élastique', halteres: 'Haltères' };
const materiel = (e: Exercice) => e.materiel.map((m) => MATERIEL[m]).join(', ');

type Choisis = Partial<Record<'corps' | 'niveau' | 'materiel' | 'impact', readonly string[]>>;
const garder = (e: Exercice, f: Choisis) =>
  (!f.corps?.length || CORPS.some((c) => f.corps!.includes(c.valeur) && c.mouvements.includes(e.mouvement))) &&
  (!f.niveau?.length || f.niveau.includes(String(e.niveau))) &&
  (!f.materiel?.length || (e.materiel.length === 0 ? f.materiel.includes('sans') : e.materiel.some((m) => f.materiel!.includes(m)))) &&
  (!f.impact?.length || e.impact === 'sans_saut');

/** P5. Les filtres s'ajoutent d'un groupe à l'autre ; dans un groupe, ils s'additionnent. */
export function Bibliotheque({ depart = {}, ouvert = false }: { depart?: Choisis; ouvert?: boolean }) {
  const [f, setF] = useState<Choisis>(depart);
  const trouves = CATALOGUE.filter((e) => garder(e, f));
  const groupes: GroupeFiltre[] = [
    { id: 'corps', titre: 'Je veux travailler', options: CORPS, valeurs: f.corps ?? [] },
    { id: 'niveau', titre: 'Niveau', options: ([1, 2, 3] as const).map((n) => ({ valeur: String(n), titre: NOMS_NIVEAUX[n] })), valeurs: f.niveau ?? [] },
    {
      id: 'materiel', titre: 'Avec', valeurs: f.materiel ?? [],
      options: [{ valeur: 'sans', titre: 'Sans matériel' }, ...Object.entries(MATERIEL).map(([valeur, titre]) => ({ valeur, titre }))],
    },
    { id: 'impact', titre: 'Bruit et chocs', options: [{ valeur: 'sans_saut', titre: 'Sans saut' }], valeurs: f.impact ?? [] },
  ];
  const vider = () => setF({});
  return (
    <Ecran colonnes="panneau" onglets={onglets}>
      <Section>
        <h1>Exercices</h1>
        <Filtres
          groupes={groupes}
          resultats={trouves.length}
          onChanger={(id, valeurs) => setF({ ...f, [id]: valeurs })}
          onToutRetirer={vider}
          ouvertAuDepart={ouvert}
        />
      </Section>
      <Section>
        {trouves.length === 0 && (
          <EtatVide
            animation={PICTO_MOBILITE}
            titre="Aucun exercice avec tous ces filtres"
            action={
              <Bouton variante="secondaire" onClick={vider}>
                Retirer les filtres
              </Bouton>
            }
          >
            Retires-en un pour élargir la recherche.
          </EtatVide>
        )}
        {CORPS.map((c) => {
          const siens = trouves.filter((e) => c.mouvements.includes(e.mouvement));
          return (
            siens.length > 0 && (
              <GrilleExercices key={c.valeur} titre={c.titre}>
                {siens.map((e) => (
                  <TuileExercice
                    key={e.id}
                    nom={e.nom}
                    detail={[NOMS_NIVEAUX[e.niveau], ...(e.materiel.length ? [materiel(e).toLowerCase()] : [])].join(', ')}
                    animation={e.animation}
                    onOuvrir={rien}
                  />
                ))}
              </GrilleExercices>
            )
          );
        })}
      </Section>
    </Ecran>
  );
}

const variante = (id: string | null) => (id ? { nom: exercice(id).nom, animation: exercice(id).animation, onOuvrir: rien } : null);

export function Fiche({ id = 'demi-squat', nom, avis = false }: { id?: string; nom?: string; avis?: boolean }) {
  const e = exercice(id);
  return (
    <FicheExercice
      nom={nom ?? e.nom}
      animation={e.animation}
      reperes={[
        { titre: 'À faire', valeur: dose(e) },
        { titre: 'Niveau', valeur: NOMS_NIVEAUX[e.niveau] },
        { titre: 'Matériel', valeur: materiel(e) || 'Aucun' },
      ]}
      consignes={e.consignes}
      respiration={e.respiration}
      erreurs={e.erreursFrequentes}
      plusFacile={variante(e.plusFacileId)}
      plusDifficile={variante(e.plusDifficileId)}
      avis={
        avis && (
          <Message titre="Pas dans tes séances">
            Il sollicite le genou, que tu as choisi de ménager. Tes séances prennent d’autres exercices.
          </Message>
        )
      }
      onRetour={rien}
      onglets={onglets}
    />
  );
}

export const FicheIntrouvable = () => (
  <Ecran onglets={onglets}>
    <Section>
      <EtatVide animation={PICTO_BOUGER} titre="Cet exercice n’est plus dans la liste" action={<Bouton>Voir tous les exercices</Bouton>}>
        Le lien est peut-être ancien.
      </EtatVide>
    </Section>
  </Ecran>
);
