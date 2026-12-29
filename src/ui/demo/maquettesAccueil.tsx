import { useState } from 'react';
import type { Materiel, Objectif, ZoneSensible } from '../../contrats';
import {
  Bouton, Choix, EcranQuestion, Message, PICTO_BOUGER, PICTO_CARDIO, PICTO_MOBILITE, PICTO_RENFORCEMENT, Vignette,
} from '../index';

const OBJECTIFS = [
  { valeur: 'bouger_plus', titre: 'Bouger plus', detail: 'Me remettre en route', dessin: <Vignette animation={PICTO_BOUGER} /> },
  { valeur: 'renforcement', titre: 'Me renforcer', detail: 'Jambes, dos, bras', dessin: <Vignette animation={PICTO_RENFORCEMENT} /> },
  { valeur: 'cardio', titre: 'Gagner du souffle', detail: 'Séances plus rythmées', dessin: <Vignette animation={PICTO_CARDIO} /> },
  { valeur: 'mobilite', titre: 'Gagner en souplesse', detail: 'Mouvements amples et lents', dessin: <Vignette animation={PICTO_MOBILITE} /> },
] as const satisfies readonly { valeur: Objectif; titre: string; detail: string; dessin: unknown }[];

const MATERIEL: readonly { valeur: Materiel; titre: string }[] = [
  { valeur: 'tapis', titre: 'Un tapis' },
  { valeur: 'chaise', titre: 'Une chaise stable' },
  { valeur: 'mur', titre: 'Un mur dégagé' },
  { valeur: 'elastique', titre: 'Un élastique' },
  { valeur: 'halteres', titre: 'Des haltères' },
];
const ZONES: readonly { valeur: ZoneSensible; titre: string }[] = [
  { valeur: 'nuque', titre: 'Nuque' },
  { valeur: 'epaule', titre: 'Épaule' },
  { valeur: 'poignet', titre: 'Poignet' },
  { valeur: 'dos', titre: 'Dos' },
  { valeur: 'hanche', titre: 'Hanche' },
  { valeur: 'genou', titre: 'Genou' },
  { valeur: 'cheville', titre: 'Cheville' },
];
const TOTAL = 8;

/** P1 : une réponse unique passe à la question suivante ; seules les réponses multiples ont un bouton. */
export function Accueil({ depart = 1, avis: avisDepart = false }: { depart?: number; avis?: boolean }) {
  const [rang, setRang] = useState(depart);
  const [avis, setAvis] = useState(avisDepart);
  const [r, setR] = useState({
    objectif: null as Objectif | null, niveau: null as number | null, minutes: null as number | null,
    rythme: null as number | null, sauts: null as string | null,
    materiel: ['tapis'] as readonly Materiel[], zones: [] as readonly ZoneSensible[],
  });
  const suivant = () => setRang((n) => Math.min(TOTAL, n + 1));
  const commun = { rang, total: TOTAL, ...(rang > 1 && { onRetour: () => (avis ? setAvis(false) : setRang(rang - 1)) }) };

  switch (rang) {
    case 1:
      return (
        <EcranQuestion {...commun} question="Qu’est-ce qui te ferait du bien ?">
          <Choix legende="Objectif" options={OBJECTIFS} valeur={r.objectif} onChoisir={(objectif) => { setR({ ...r, objectif }); suivant(); }} />
        </EcranQuestion>
      );
    case 2:
      return (
        <EcranQuestion {...commun} question="Où en es-tu ?">
          <Choix
            legende="Niveau"
            options={[
              { valeur: 1, titre: 'Je débute ou je reprends', detail: 'Peu ou pas de sport ces derniers mois' },
              { valeur: 2, titre: 'Je bouge régulièrement', detail: 'Au moins une fois par semaine' },
              { valeur: 3, titre: 'Je suis à l’aise', detail: 'Plusieurs séances par semaine depuis longtemps' },
            ]}
            valeur={r.niveau}
            onChoisir={(niveau) => { setR({ ...r, niveau }); suivant(); }}
          />
        </EcranQuestion>
      );
    case 3:
      return (
        <EcranQuestion {...commun} question="Combien de temps par séance ?" aide="Dix minutes suffisent pour commencer.">
          <Choix
            legende="Durée d’une séance"
            disposition="chiffres"
            options={[10, 15, 20, 30].map((n) => ({ valeur: n, titre: String(n), detail: 'minutes' }))}
            valeur={r.minutes}
            onChoisir={(minutes) => { setR({ ...r, minutes }); suivant(); }}
          />
        </EcranQuestion>
      );
    case 4:
      return (
        <EcranQuestion {...commun} question="Combien de fois par semaine ?" aide="Les jours de repos comptent aussi. Tu pourras changer.">
          <Choix
            legende="Séances par semaine"
            disposition="chiffres"
            options={[2, 3, 4, 5].map((n) => ({ valeur: n, titre: String(n), detail: 'séances' }))}
            valeur={r.rythme}
            onChoisir={(rythme) => { setR({ ...r, rythme }); suivant(); }}
          />
        </EcranQuestion>
      );
    case 5:
      return (
        <EcranQuestion
          {...commun}
          question="Qu’as-tu sous la main ?"
          aide="Plusieurs réponses possibles."
          pied={<Bouton onClick={suivant}>{r.materiel.length ? 'Continuer' : 'Rien de tout ça'}</Bouton>}
        >
          <Choix multiple legende="Matériel" options={MATERIEL} valeurs={r.materiel} onChanger={(materiel) => setR({ ...r, materiel })} />
        </EcranQuestion>
      );
    case 6:
      return (
        <EcranQuestion
          {...commun}
          question="Une zone à ménager ?"
          aide="Les exercices qui la sollicitent seront écartés."
          pied={<Bouton onClick={suivant}>{r.zones.length ? 'Continuer' : 'Aucune'}</Bouton>}
        >
          <Choix multiple disposition="grille" legende="Zones sensibles" options={ZONES} valeurs={r.zones} onChanger={(zones) => setR({ ...r, zones })} />
        </EcranQuestion>
      );
    case 7:
      return (
        <EcranQuestion {...commun} question="Les sauts, ça te va ?">
          <Choix
            legende="Sauts"
            options={[
              { valeur: 'non', titre: 'Sans saut', detail: 'Plus doux, et plus calme pour les voisins' },
              { valeur: 'oui', titre: 'Avec des sauts' },
            ]}
            valeur={r.sauts}
            onChoisir={(sauts) => { setR({ ...r, sauts }); suivant(); }}
          />
        </EcranQuestion>
      );
    default:
      return avis ? (
        <EcranQuestion
          {...commun}
          question="Parles-en d’abord à un professionnel de santé"
          aide="En attendant, tes séances resteront douces et sans saut."
          pied={<Bouton>Voir ma séance douce</Bouton>}
        >
          <Message>
            FitMaker propose de l’activité physique générale. Ce n’est pas un avis médical. Au moindre malaise, arrête-toi.
          </Message>
          <Bouton variante="lien">J’ai déjà l’accord d’un professionnel</Bouton>
        </EcranQuestion>
      ) : (
        <EcranQuestion
          {...commun}
          aLire
          question="Ta santé avant tout"
          aide="Est-ce que l’une de ces phrases te concerne ? Seule la conclusion est gardée, sur cet appareil."
          pied={
            <>
              <Bouton>Non, aucune</Bouton>
              <Bouton variante="secondaire" onClick={() => setAvis(true)}>
                Oui, au moins une
              </Bouton>
            </>
          }
        >
          <Phrases />
          <p>FitMaker s’adresse aux adultes.</p>
        </EcranQuestion>
      );
  }
}

function Phrases() {
  return (
    <>
      {[
        'Un professionnel de santé m’a déconseillé l’effort, ou signalé un problème cardiaque.',
        'J’ai des douleurs à la poitrine, des vertiges ou des pertes de connaissance.',
        'Je suis enceinte, ou j’ai accouché ou été opéré(e) récemment.',
        'J’ai une maladie ou une blessure qu’un effort pourrait aggraver.',
      ].map((t) => (
        <p key={t}>
          <strong>{t}</strong>
        </p>
      ))}
    </>
  );
}
