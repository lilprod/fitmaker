import { useCallback, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import type { Materiel, Profil, ZoneSensible } from '../contrats';
import {
  Bouton, Choix, EcranQuestion, Message, PICTO_BOUGER, PICTO_CARDIO, PICTO_MOBILITE, PICTO_RENFORCEMENT, Vignette,
} from '../ui';
import { messageErreur, useApplication } from './application';
import { useLecture } from './lecture';
import { rangHistorique, useRetour } from './navigation';
import { ZONES } from './textes';

const OBJECTIFS = [
  { valeur: 'bouger_plus', titre: 'Bouger plus', detail: 'Me remettre en route', dessin: <Vignette animation={PICTO_BOUGER} /> },
  { valeur: 'renforcement', titre: 'Me renforcer', detail: 'Jambes, dos, bras', dessin: <Vignette animation={PICTO_RENFORCEMENT} /> },
  { valeur: 'cardio', titre: 'Gagner du souffle', detail: 'Séances plus rythmées', dessin: <Vignette animation={PICTO_CARDIO} /> },
  { valeur: 'mobilite', titre: 'Gagner en souplesse', detail: 'Mouvements amples et lents', dessin: <Vignette animation={PICTO_MOBILITE} /> },
] as const;

const NIVEAUX = [
  { valeur: 1, titre: 'Je débute ou je reprends', detail: 'Peu ou pas de sport ces derniers mois' },
  { valeur: 2, titre: 'Je bouge régulièrement', detail: 'Au moins une fois par semaine' },
  { valeur: 3, titre: 'Je suis à l’aise', detail: 'Plusieurs séances par semaine depuis longtemps' },
] as const;

const MATERIELS: readonly { valeur: Materiel; titre: string }[] = [
  { valeur: 'tapis', titre: 'Un tapis' },
  { valeur: 'chaise', titre: 'Une chaise stable' },
  { valeur: 'mur', titre: 'Un mur dégagé' },
  { valeur: 'elastique', titre: 'Un élastique' },
  { valeur: 'halteres', titre: 'Des haltères' },
];

const OPTIONS_ZONES = (Object.entries(ZONES) as [ZoneSensible, string][]).map(([valeur, titre]) => ({ valeur, titre }));

/** SANTE_SECURITE.md, section 1. Les réponses ne sont ni demandées une à une ni conservées. */
const PHRASES = [
  'Un professionnel de santé m’a déconseillé l’effort, ou signalé un problème cardiaque.',
  'J’ai des douleurs à la poitrine, des vertiges ou des pertes de connaissance.',
  'Je suis enceinte, ou j’ai accouché ou été opéré(e) récemment.',
  'J’ai une maladie ou une blessure qu’un effort pourrait aggraver.',
];

const TOTAL = 8;

type Reponses = Partial<Pick<Profil, 'objectif' | 'niveau' | 'minutesParSeance' | 'seancesParSemaine' | 'sansSaut'>> & {
  materiel: readonly Materiel[];
  zonesSensibles: readonly ZoneSensible[];
};

/** P1. Chaque question a son adresse : le bouton retour du téléphone revient à la précédente. */
export function Bienvenue() {
  const { depot } = useApplication();
  const naviguer = useNavigate();
  const retour = useRetour();
  const { etape = '1' } = useParams();
  const avis = etape === 'avis';
  const rang = avis ? TOTAL : Number(etape);
  const [r, setR] = useState<Reponses>({ materiel: [], zonesSensibles: [] });
  const [fini, setFini] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const lire = useCallback(() => depot.lireProfil(), [depot]);
  const { lecture } = useLecture(lire);
  const dejaInscrit = fini || (lecture.etat === 'pret' && lecture.donnees !== null);

  // Profil déjà là : le questionnaire n'a plus lieu d'être.
  if (dejaInscrit && rang === 1) return <Navigate to="/" replace />;

  // Adresse inconnue, ou réponses perdues (rechargement) : on reprend au début.
  const reponses = [r.objectif, r.niveau, r.minutesParSeance, r.seancesParSemaine, true, true, r.sansSaut];
  const complet = reponses.slice(0, rang - 1).every((v) => v !== undefined);
  if (!Number.isInteger(rang) || rang < 1 || rang > TOTAL || !complet) {
    return <Navigate to="/bienvenue/1" replace />;
  }

  const aller = (cible: number | 'avis') => void naviguer(`/bienvenue/${cible}`);
  const repondre = (reponse: Partial<Reponses>) => {
    setR({ ...r, ...reponse });
    aller(rang + 1);
  };

  const terminer = async (avisMedical: Profil['avisMedical']) => {
    setEnvoi(true);
    try {
      await depot.enregistrerProfil({ ...(r as Required<Reponses>), niveau: r.niveau!, avisMedical });
      setFini(true);
      // Revient au début du questionnaire, qui cède sa place à « Aujourd'hui » : le bouton retour
      // ne repasse pas par les questions.
      const profondeur = rangHistorique();
      if (profondeur > 0) void naviguer(-profondeur);
      else void naviguer('/', { replace: true });
    } catch (e) {
      setErreur(messageErreur(e));
    } finally {
      setEnvoi(false);
    }
  };

  const messages = (
    <>
      {lecture.etat === 'erreur' && <Message ton="attention" annoncer>{lecture.message}</Message>}
      {erreur && (
        <Message ton="attention" titre="Tes réponses ne sont pas enregistrées" annoncer>
          {erreur}
        </Message>
      )}
    </>
  );
  // Un seul `EcranQuestion`, sans `key` : le focus et le double appui en dépendent (GUIDE.md).
  const commun = {
    rang,
    total: TOTAL,
    ...(rang > 1 && { onRetour: () => retour(avis ? '/bienvenue/8' : `/bienvenue/${rang - 1}`) }),
  };

  let question: string;
  let aide: string | undefined;
  let pied: React.ReactNode;
  let contenu: React.ReactNode;
  switch (rang) {
    case 1:
      question = 'Qu’est-ce qui te ferait du bien ?';
      contenu = (
        <Choix
          legende="Objectif"
          options={OBJECTIFS}
          valeur={r.objectif ?? null}
          onChoisir={(objectif) => repondre({ objectif })}
        />
      );
      break;
    case 2:
      question = 'Où en es-tu ?';
      contenu = (
        <Choix legende="Niveau" options={NIVEAUX} valeur={r.niveau ?? null} onChoisir={(niveau) => repondre({ niveau })} />
      );
      break;
    case 3:
      question = 'Combien de temps par séance ?';
      aide = 'Dix minutes suffisent pour commencer.';
      contenu = (
        <Choix
          legende="Durée d’une séance"
          disposition="chiffres"
          options={([10, 15, 20, 30] as const).map((n) => ({ valeur: n, titre: String(n), detail: 'minutes' }))}
          valeur={r.minutesParSeance ?? null}
          onChoisir={(minutesParSeance) => repondre({ minutesParSeance })}
        />
      );
      break;
    case 4:
      question = 'Combien de fois par semaine ?';
      aide = 'Les jours de repos comptent aussi.';
      contenu = (
        <Choix
          legende="Séances par semaine"
          disposition="chiffres"
          options={([2, 3, 4, 5] as const).map((n) => ({ valeur: n, titre: String(n), detail: 'séances' }))}
          valeur={r.seancesParSemaine ?? null}
          onChoisir={(seancesParSemaine) => repondre({ seancesParSemaine })}
        />
      );
      break;
    case 5:
      question = 'Qu’as-tu sous la main ?';
      aide = 'Plusieurs réponses possibles.';
      pied = <Bouton onClick={() => aller(6)}>{r.materiel.length ? 'Continuer' : 'Rien de tout ça'}</Bouton>;
      contenu = (
        <Choix
          multiple
          legende="Matériel"
          options={MATERIELS}
          valeurs={r.materiel}
          onChanger={(materiel) => setR({ ...r, materiel })}
        />
      );
      break;
    case 6:
      question = 'Une zone à ménager ?';
      aide = 'Les exercices qui la sollicitent seront écartés.';
      pied = <Bouton onClick={() => aller(7)}>{r.zonesSensibles.length ? 'Continuer' : 'Aucune'}</Bouton>;
      contenu = (
        <Choix
          multiple
          disposition="grille"
          legende="Zones sensibles"
          options={OPTIONS_ZONES}
          valeurs={r.zonesSensibles}
          onChanger={(zonesSensibles) => setR({ ...r, zonesSensibles })}
        />
      );
      break;
    case 7:
      question = 'Les sauts, ça te va ?';
      contenu = (
        <Choix
          legende="Sauts"
          options={[
            { valeur: 'non', titre: 'Sans saut', detail: 'Plus doux, et plus calme pour les voisins' },
            { valeur: 'oui', titre: 'Avec des sauts' },
          ]}
          valeur={r.sansSaut === undefined ? null : r.sansSaut ? 'non' : 'oui'}
          onChoisir={(sauts) => repondre({ sansSaut: sauts === 'non' })}
        />
      );
      break;
    default:
      if (avis) {
        question = 'Parles-en d’abord à un professionnel de santé';
        aide = 'En attendant, tes séances resteront douces et sans saut.';
        pied = (
          <Bouton occupe={envoi} onClick={() => void terminer('conseille')}>
            Voir ma séance douce
          </Bouton>
        );
        contenu = (
          <>
            {messages}
            <Message>
              FitMaker propose de l’activité physique générale. Ce n’est pas un avis médical. Au moindre malaise,
              arrête-toi.
            </Message>
            <Bouton variante="lien" occupe={envoi} onClick={() => void terminer('obtenu')}>
              J’ai déjà l’accord d’un professionnel
            </Bouton>
          </>
        );
      } else {
        question = 'Ta santé avant tout';
        aide = 'Est-ce que l’une de ces phrases te concerne ? Seule la conclusion est gardée, sur cet appareil.';
        pied = (
          <>
            <Bouton occupe={envoi} onClick={() => void terminer('non_necessaire')}>
              Non, aucune
            </Bouton>
            <Bouton variante="secondaire" onClick={() => aller('avis')}>
              Oui, au moins une
            </Bouton>
          </>
        );
        contenu = (
          <>
            {messages}
            {PHRASES.map((phrase) => (
              <p key={phrase}>
                <strong>{phrase}</strong>
              </p>
            ))}
            <p>FitMaker s’adresse aux adultes.</p>
          </>
        );
      }
  }

  return (
    <EcranQuestion {...commun} question={question} aide={aide} pied={pied}>
      {contenu}
    </EcranQuestion>
  );
}
