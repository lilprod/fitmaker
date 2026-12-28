import { useState, type ReactNode } from 'react';
import {
  ActionsSecondaires, Bouton, Chargement, Choix, Dialogue, Ecran, LigneExercice, ListeExercices, Message, Onglets,
  PICTO_BOUGER, PICTO_FIN, PICTO_REPOS, Section, Semaine, Terrain, type Onglet,
} from '../index';
import { dose, exercice } from './donnees';

const ONGLETS: readonly Onglet[] = [
  { id: 'jour', libelle: 'Aujourd’hui', icone: 'aujourdhui', href: '#jour' },
  { id: 'exercices', libelle: 'Exercices', icone: 'exercices', href: '#exercices' },
  { id: 'suivi', libelle: 'Suivi', icone: 'suivi', href: '#suivi' },
  { id: 'reglages', libelle: 'Réglages', icone: 'reglages', href: '#reglages' },
];
const onglets = <Onglets onglets={ONGLETS} actif="jour" />;

function Ligne({ id, series }: { id: string; series?: number }) {
  const e = exercice(id);
  return <LigneExercice nom={e.nom} dose={dose(e, series)} animation={e.animation} />;
}

const programme = (
  <Section titre="Au programme">
    <ListeExercices titre="Échauffement">
      <Ligne id="marche-sur-place" />
      <Ligne id="montees-de-bras" />
    </ListeExercices>
    <ListeExercices titre="Séance">
      <Ligne id="demi-squat" series={3} />
      <Ligne id="pompes-sur-les-genoux" series={2} />
      <Ligne id="petite-fente-arriere" series={2} />
      <Ligne id="pont-fessier" series={3} />
      <Ligne id="planche-sur-les-genoux" series={2} />
    </ListeExercices>
    <ListeExercices titre="Retour au calme">
      <Ligne id="etirement-arriere-de-cuisse" />
      <Ligne id="respiration-calme" />
    </ListeExercices>
  </Section>
);

/** P2. `avis` : message au-dessus du programme, quand il y a quelque chose à dire. */
export function Jour({ choixOuvert = false, avis }: { choixOuvert?: boolean; avis?: ReactNode }) {
  const [ouvert, setOuvert] = useState(choixOuvert);
  const [minutes, setMinutes] = useState(15);
  return (
    <>
      <Ecran colonnes onglets={onglets}>
        <Terrain
          titre="Aujourd’hui"
          sousTitre="1 séance sur 3 cette semaine"
          animation={exercice('demi-squat').animation}
          libelleAnimation="Démonstration : demi-squat"
          valeur={minutes}
          unite="minutes"
          details={['Renforcement', 'Avec un tapis']}
        >
          <Bouton icone="lecture">Commencer</Bouton>
          <ActionsSecondaires>
            <Bouton variante="lien" onClick={() => setOuvert(true)}>
              Changer la durée
            </Bouton>
            <Bouton variante="lien">Une autre séance</Bouton>
          </ActionsSecondaires>
        </Terrain>
        <div>
          {avis && <Section>{avis}</Section>}
          {programme}
        </div>
      </Ecran>
      <Dialogue ouvert={ouvert} titre="Combien de temps ?" onFermer={() => setOuvert(false)}>
        <Choix
          legende="Durée de la séance"
          disposition="chiffres"
          options={[10, 15, 20, 30].map((n) => ({ valeur: n, titre: String(n), detail: 'minutes' }))}
          valeur={minutes}
          onChoisir={(n) => {
            setMinutes(n);
            setOuvert(false);
          }}
        />
      </Dialogue>
    </>
  );
}

export const JourHorsLigne = () => (
  <Jour avis={<Message ton="horsLigne">Tu es hors ligne. Ta séance fonctionne quand même.</Message>} />
);

export const JourChargement = () => (
  <Ecran colonnes onglets={onglets}>
    <Terrain titre="Aujourd’hui">
      <Chargement libelle="Ta séance se prépare" />
    </Terrain>
  </Ecran>
);

export const JourReprise = () => (
  <Ecran colonnes onglets={onglets}>
    <Terrain
      titre="Tu avais commencé"
      sousTitre="Ta séance t’attend là où tu l’as laissée."
      animation={exercice('pont-fessier').animation}
      valeur="8"
      unite="minutes restantes"
      details={['Prochain exercice : pont fessier']}
    >
      <Bouton icone="lecture">Reprendre la séance</Bouton>
      <Bouton variante="lien">Repartir sur une nouvelle séance</Bouton>
    </Terrain>
    {programme}
  </Ecran>
);

export const JourImpossible = () => (
  <Ecran colonnes onglets={onglets}>
    <Terrain titre="Aujourd’hui" sousTitre="1 séance sur 3 cette semaine" />
    <Section>
      <Message
        ton="attention"
        titre="Pas assez d’exercices pour cette séance"
        actions={
          <>
            <Bouton>Choisir une séance plus courte</Bouton>
            <Bouton variante="secondaire">Revoir mon matériel</Bouton>
          </>
        }
      >
        Avec tes réglages actuels, il manque des exercices pour les jambes. Tes zones à ménager restent respectées.
      </Message>
    </Section>
  </Ecran>
);

export const JourFait = () => (
  <Ecran colonnes onglets={onglets}>
    <Terrain
      titre="C’est fait pour aujourd’hui"
      sousTitre="Le repos fait partie de l’entraînement."
      animation={PICTO_REPOS}
      valeur="2"
      unite="séances sur 3"
      details={['cette semaine']}
    >
      <Bouton variante="secondaire">Faire une autre séance</Bouton>
    </Terrain>
    {programme}
  </Ecran>
);

const RESSENTIS = [
  { valeur: 'trop_facile', titre: 'Trop facile' },
  { valeur: 'bien', titre: 'Bien' },
  { valeur: 'trop_dur', titre: 'Trop dur' },
] as const;

/** P4. */
export function Fin({
  ressenti = null, arretee = false, erreur = false,
}: { ressenti?: (typeof RESSENTIS)[number]['valeur'] | null; arretee?: boolean; erreur?: boolean }) {
  const [choix, setChoix] = useState(ressenti);
  return (
    <Ecran colonnes pied={<Bouton variante={choix || erreur ? 'principal' : 'secondaire'}>Terminer</Bouton>}>
      <Terrain
        titre={arretee ? 'C’est noté' : 'Séance terminée'}
        sousTitre={arretee ? 'S’arrêter quand il faut, c’est bien s’écouter.' : 'Bien joué. 2 séances sur 3 cette semaine.'}
        animation={arretee ? PICTO_BOUGER : PICTO_FIN}
        valeur={arretee ? 6 : 14}
        unite="minutes actives"
        details={[arretee ? '4 exercices' : '9 exercices']}
      />
      <div>
        {erreur && (
          <Section>
            <Message ton="attention" titre="Séance pas encore enregistrée" actions={<Bouton variante="secondaire">Réessayer</Bouton>}>
              L’appareil manque peut-être de place. Laisse cet écran ouvert pour ne rien perdre.
            </Message>
          </Section>
        )}
        <Section titre="Comment c’était ?">
          <Choix legende="Comment c’était ?" disposition="ligne" options={RESSENTIS} valeur={choix} onChoisir={setChoix} />
          {choix && (
            <p role="status">
              {choix === 'bien'
                ? 'Parfait, on continue comme ça.'
                : choix === 'trop_dur'
                  ? 'Compris : la prochaine sera plus légère.'
                  : 'Compris : on montera doucement si ça se confirme.'}
            </p>
          )}
        </Section>
        <Section>
          <Semaine seances={arretee ? 1 : 2} objectif={3} />
        </Section>
      </div>
    </Ecran>
  );
}
