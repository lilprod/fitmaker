/** P7. Tout s'applique au toucher ; chaque fenêtre a son entrée d'historique, fermée par « retour ». */
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router';
import type { Materiel, Profil, SeanceRealisee, ZoneSensible } from '../contrats';
import { TAILLE_MAX_IMPORT } from '../donnees';
import { oublierApparence } from '../app/apparence';
import {
  Bouton, Chargement, Choix, ChoixTheme, Dialogue, DialogueEffacer, Ecran, ImportFichier, Interrupteur,
  LigneReglage, ListeReglages, Message, NOMS_NIVEAUX, Section, type EtatImport,
} from '../ui';
import { messageErreur, useApplication } from './application';
import { Barre } from './Barre';
import { EcranErreur } from './EcranErreur';
import { useAujourdhui, useLecture } from './lecture';
import { repartirDeZero, useRetour } from './navigation';
import { DUREES, MATERIELS, NIVEAUX, OBJECTIFS, OPTIONS_ZONES, RYTHMES } from './questions';
import { oublierJour, retenir } from './seanceDuJour';
import { MATERIEL, ZONES } from './textes';

export function Reglages() {
  const { depot } = useApplication();
  const lire = useCallback(
    async () => ({ profil: await depot.lireProfil(), historique: await depot.lireHistorique() }),
    [depot],
  );
  const { lecture, recharger } = useLecture(lire);
  const onglets = <Barre actif="reglages" />;

  if (lecture.etat === 'erreur') {
    return <EcranErreur titre="Réglages" message={lecture.message} onReessayer={recharger} onglets={onglets} />;
  }
  if (lecture.etat === 'chargement') {
    return (
      <Ecran onglets={onglets}>
        <Section>
          <h1>Réglages</h1>
          <Chargement libelle="Tes réglages arrivent" />
        </Section>
      </Ecran>
    );
  }
  const { profil, historique } = lecture.donnees;
  if (!profil) return <Navigate to="/bienvenue/1" replace />;
  return <Contenu profil={profil} historique={historique} recharger={recharger} />;
}

const enListe = (mots: readonly string[], sinon: string) => {
  const texte = mots.join(', ');
  return texte ? texte[0]!.toLocaleUpperCase('fr') + texte.slice(1) : sinon;
};

interface Proprietes {
  profil: Profil;
  historique: readonly SeanceRealisee[];
  recharger: () => void;
}

function Contenu({ profil, historique, recharger }: Proprietes) {
  const { depot, preferences, changerPreferences, erreurPreferences } = useApplication();
  const naviguer = useNavigate();
  const retour = useRetour();
  const [parametres, setParametres] = useSearchParams();
  const [erreur, setErreur] = useState<string | null>(null);
  const fenetre = parametres.get('regler');
  const doux = profil.avisMedical === 'conseille';

  const ouvrir = (nom: string) => setParametres({ regler: nom });
  const fermer = () => retour('/reglages');

  const enregistrer = async (changement: Partial<Profil>) => {
    try {
      // Fusionné avec le profil actuel : une autre fenêtre a pu le changer, ou tout effacer.
      const actuel = await depot.lireProfil();
      if (!actuel) return recharger();
      await depot.enregistrerProfil({ ...actuel, ...changement });
      // Une durée choisie pour la journée céderait sinon devant la nouvelle.
      if (changement.minutesParSeance) retenir({ minutes: null });
      setErreur(null);
      recharger();
    } catch (e) {
      setErreur(messageErreur(e));
    }
  };
  const choisir = (changement: Partial<Profil>) => {
    fermer();
    void enregistrer(changement);
  };

  return (
    <>
      <Ecran colonnes="ensemble" onglets={<Barre actif="reglages" />}>
        <Section>
          <h1>Réglages</h1>
          {erreur && (
            <Message ton="attention" titre="Réglage pas enregistré" annoncer>
              {erreur}
            </Message>
          )}
          {erreurPreferences && (
            <Message
              ton="attention"
              titre="Réglage pas enregistré"
              annoncer
              actions={
                <Bouton variante="secondaire" onClick={() => changerPreferences(preferences)}>
                  Réessayer
                </Bouton>
              }
            >
              {erreurPreferences}
            </Message>
          )}
        </Section>
        <div>
          <Section titre="Tes séances">
            {doux && (
              <Message>
                Un avis professionnel est conseillé : en attendant, tes séances restent de niveau Débutant, sans saut.
              </Message>
            )}
            <ListeReglages>
              <LigneReglage
                titre="Objectif"
                valeur={OBJECTIFS.find((o) => o.valeur === profil.objectif)!.titre}
                onModifier={() => ouvrir('objectif')}
              />
              <LigneReglage titre="Niveau" valeur={NOMS_NIVEAUX[profil.niveau]} onModifier={() => ouvrir('niveau')} />
              <LigneReglage titre="Durée" valeur={`${profil.minutesParSeance} minutes`} onModifier={() => ouvrir('duree')} />
              <LigneReglage
                titre="Rythme"
                valeur={`${profil.seancesParSemaine} séances par semaine`}
                onModifier={() => ouvrir('rythme')}
              />
              <LigneReglage
                titre="Matériel"
                valeur={enListe(profil.materiel.map((m) => MATERIEL[m]), 'Aucun')}
                onModifier={() => ouvrir('materiel')}
              />
              <LigneReglage
                titre="Zones à ménager"
                valeur={enListe(profil.zonesSensibles.map((z) => ZONES[z].toLocaleLowerCase('fr')), 'Aucune')}
                onModifier={() => ouvrir('zones')}
              />
              <Interrupteur
                titre="Sans saut"
                detail={doux ? 'Imposé tant qu’un avis est conseillé' : 'Plus doux, et plus calme pour les voisins'}
                actif={doux || profil.sansSaut}
                indisponible={doux}
                onChanger={(sansSaut) => void enregistrer({ sansSaut })}
              />
            </ListeReglages>
          </Section>
          <PendantLaSeance />
        </div>
        <div>
          <Section titre="Thème">
            <ChoixTheme valeur={preferences.theme} onChoisir={(theme) => changerPreferences({ ...preferences, theme })} />
          </Section>
          <Section titre="Apparence">
            <Choix
              legende="Apparence"
              disposition="ligne"
              options={[
                { valeur: 'systeme', titre: 'Appareil' },
                { valeur: 'clair', titre: 'Claire' },
                { valeur: 'sombre', titre: 'Sombre' },
              ]}
              valeur={preferences.apparence}
              onChoisir={(apparence) => changerPreferences({ ...preferences, apparence })}
            />
          </Section>
          <Donnees seances={historique.length} recharger={recharger} />
          <Section titre="Santé">
            <ListeReglages>
              <LigneReglage
                titre="Informations de santé"
                valeur="Ce que FitMaker fait, et ne fait pas"
                onModifier={() => void naviguer('/reglages/sante')}
              />
              <LigneReglage
                titre="Questions de sécurité"
                valeur="Y répondre de nouveau"
                onModifier={() => void naviguer('/reglages/securite')}
              />
            </ListeReglages>
          </Section>
        </div>
      </Ecran>

      <Dialogue ouvert={fenetre === 'objectif'} titre="Ton objectif" onFermer={fermer}>
        <Choix legende="Objectif" options={OBJECTIFS} valeur={profil.objectif} onChoisir={(objectif) => choisir({ objectif })} />
      </Dialogue>
      <Dialogue ouvert={fenetre === 'niveau'} titre="Ton niveau" onFermer={fermer}>
        <Choix
          legende="Niveau"
          options={NIVEAUX.map((n) => ({ ...n, titre: NOMS_NIVEAUX[n.valeur] }))}
          valeur={profil.niveau}
          onChoisir={(niveau) => choisir({ niveau })}
        />
      </Dialogue>
      <Dialogue ouvert={fenetre === 'duree'} titre="Combien de temps ?" onFermer={fermer}>
        <Choix
          legende="Durée d’une séance"
          disposition="chiffres"
          options={DUREES}
          valeur={profil.minutesParSeance}
          onChoisir={(minutesParSeance) => choisir({ minutesParSeance })}
        />
      </Dialogue>
      <Dialogue ouvert={fenetre === 'rythme'} titre="Combien de fois par semaine ?" onFermer={fermer}>
        <Choix
          legende="Séances par semaine"
          disposition="chiffres"
          options={RYTHMES}
          valeur={profil.seancesParSemaine}
          onChoisir={(seancesParSemaine) => choisir({ seancesParSemaine })}
        />
      </Dialogue>
      <Dialogue ouvert={fenetre === 'materiel'} titre="Ton matériel" onFermer={fermer}>
        <Plusieurs<Materiel>
          legende="Matériel"
          options={MATERIELS}
          depart={profil.materiel}
          onGarder={(materiel) => choisir({ materiel })}
        />
      </Dialogue>
      <Dialogue ouvert={fenetre === 'zones'} titre="Zones à ménager" onFermer={fermer}>
        <p>Les exercices qui sollicitent une zone cochée sont écartés.</p>
        <Plusieurs<ZoneSensible>
          legende="Zones sensibles"
          options={OPTIONS_ZONES}
          depart={profil.zonesSensibles}
          disposition="grille"
          onGarder={(zonesSensibles) => choisir({ zonesSensibles })}
        />
      </Dialogue>
    </>
  );
}

/** Le choix n'est gardé qu'au bouton : fermer la fenêtre ne change rien. */
function Plusieurs<V extends string>({
  legende, options, depart, disposition = 'liste', onGarder,
}: {
  legende: string;
  options: readonly { valeur: V; titre: string }[];
  depart: readonly V[];
  disposition?: 'liste' | 'grille';
  onGarder: (valeurs: readonly V[]) => void;
}) {
  const [valeurs, setValeurs] = useState(depart);
  return (
    <>
      <Choix multiple legende={legende} disposition={disposition} options={options} valeurs={valeurs} onChanger={setValeurs} />
      <Bouton onClick={() => onGarder(valeurs)}>Garder ce choix</Bouton>
    </>
  );
}

function PendantLaSeance() {
  const { preferences, changerPreferences } = useApplication();
  const interrupteur = (cle: 'sons' | 'voix' | 'vibrations', titre: string, detail: string, possible: boolean): ReactNode => (
    <Interrupteur
      titre={titre}
      detail={possible ? detail : 'Ton appareil ne le permet pas'}
      actif={possible && preferences[cle]}
      indisponible={!possible}
      onChanger={(actif) => changerPreferences({ ...preferences, [cle]: actif })}
    />
  );
  return (
    <Section titre="Pendant la séance">
      <ListeReglages>
        {interrupteur('sons', 'Sons', 'Début, fin et compte à rebours', true)}
        {interrupteur('voix', 'Voix', 'Annonce chaque exercice', 'speechSynthesis' in window)}
        {interrupteur('vibrations', 'Vibrations', 'Aux changements d’exercice', 'vibrate' in navigator)}
      </ListeReglages>
    </Section>
  );
}

/** Ce que le navigateur a promis, sans rien lui redemander. */
function useStockageGarde() {
  const [garde, setGarde] = useState<boolean | null>(null);
  useEffect(() => {
    let abandonne = false;
    Promise.resolve(navigator.storage?.persisted?.() ?? false)
      .catch(() => false)
      .then((oui) => !abandonne && setGarde(oui));
    return () => {
      abandonne = true;
    };
  }, []);
  return garde;
}

function Donnees({ seances, recharger }: { seances: number; recharger: () => void }) {
  const { depot, rechargerPreferences } = useApplication();
  const retour = useRetour();
  const [parametres, setParametres] = useSearchParams();
  const aujourdhui = useAujourdhui();
  const garde = useStockageGarde();
  const [etat, setEtat] = useState<EtatImport>({ type: 'pret' });
  const [fichier, setFichier] = useState<File | null>(null);
  const [erreurExport, setErreurExport] = useState<string | null>(null);
  const [erreurEffacer, setErreurEffacer] = useState<string | null>(null);
  const [effacement, setEffacement] = useState(false);
  const fenetre = parametres.get('regler');
  const fermer = () => retour('/reglages');

  const exporter = async () => {
    try {
      const contenu = await depot.exporter();
      const adresse = URL.createObjectURL(new Blob([contenu], { type: 'application/json' }));
      const lien = document.createElement('a');
      lien.href = adresse;
      lien.download = `fitmaker-${aujourdhui}.json`;
      lien.click();
      // Laisse au navigateur le temps de lire le fichier.
      setTimeout(() => URL.revokeObjectURL(adresse), 30_000);
      setErreurExport(null);
    } catch (e) {
      setErreurExport(messageErreur(e));
    }
  };

  const recevoir = (choisi: File) => {
    if (choisi.size > TAILLE_MAX_IMPORT) {
      setEtat({ type: 'erreur', raison: 'Ce fichier est trop volumineux pour être une sauvegarde FitMaker. Rien n’a été modifié.' });
      return;
    }
    setFichier(choisi);
    setEtat({ type: 'confirmer', fichier: choisi.name });
    setParametres({ regler: 'importer' });
  };

  const importer = async () => {
    setEtat({ type: 'lecture' });
    fermer();
    let texte: string;
    try {
      texte = await fichier!.text();
    } catch {
      setEtat({ type: 'erreur', raison: 'Ce fichier n’a pas pu être lu. Rien n’a été modifié.' });
      return;
    }
    try {
      const resultat = await depot.importer(texte);
      if (!resultat.ok) return setEtat({ type: 'erreur', raison: resultat.raison });
      // La séance du jour et la proposition de niveau portaient sur les anciennes données.
      oublierJour();
      await rechargerPreferences();
      recharger();
      setEtat({ type: 'importe', seances: resultat.seances });
    } catch (e) {
      setEtat({ type: 'erreur', raison: messageErreur(e) });
    }
  };

  const effacer = async () => {
    setEffacement(true);
    try {
      await depot.toutEffacer();
    } catch (e) {
      setErreurEffacer(messageErreur(e));
      setEffacement(false);
      return;
    }
    oublierJour();
    oublierApparence();
    repartirDeZero();
  };

  return (
    <>
      <Section titre="Tes données">
        <p>Tout reste sur cet appareil. Une copie te permet de changer de téléphone sans rien perdre.</p>
        {garde !== null && (
          <p>
            {garde
              ? 'Ton navigateur a accepté de ne pas effacer ces données de lui-même.'
              : 'Ton navigateur peut effacer ces données de lui-même, par manque de place par exemple. Enregistre une copie de temps en temps.'}
          </p>
        )}
        <Bouton variante="secondaire" icone="exporter" onClick={() => void exporter()}>
          Enregistrer une copie
        </Bouton>
        {erreurExport && (
          <Message ton="attention" titre="Copie pas enregistrée" annoncer>
            {erreurExport}
          </Message>
        )}
        <ImportFichier
          // Fermée par « retour » : la demande de confirmation est abandonnée.
          etat={etat.type === 'confirmer' && fenetre !== 'importer' ? { type: 'pret' } : etat}
          seancesActuelles={seances}
          onFichier={recevoir}
          onConfirmer={() => void importer()}
          onAnnuler={() => {
            setEtat({ type: 'pret' });
            fermer();
          }}
        />
        <Bouton
          variante="lien"
          icone="effacer"
          onClick={() => {
            setErreurEffacer(null);
            setErreurExport(null);
            setParametres({ regler: 'effacer' });
          }}
        >
          Tout effacer
        </Bouton>
      </Section>
      <DialogueEffacer
        ouvert={fenetre === 'effacer'}
        seances={seances}
        occupe={effacement}
        erreur={erreurEffacer ?? erreurExport}
        {...(!erreurEffacer && { titreErreur: 'La copie n’a pas été enregistrée' })}
        onAnnuler={fermer}
        onExporter={() => void exporter()}
        onEffacer={() => void effacer()}
      />
    </>
  );
}
