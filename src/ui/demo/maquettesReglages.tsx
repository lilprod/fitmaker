import { useEffect, useRef, useState } from 'react';
import type { Materiel, Theme } from '../../contrats';
import {
  appliquerTheme, Bouton, BoutonIcone, Choix, ChoixTheme, Dialogue, DialogueEffacer, Ecran, ImportFichier, Interrupteur, LigneReglage,
  ListeReglages, Message, Section, type EtatImport,
} from '../index';
import { Barre } from './Barre';

const onglets = <Barre actif="reglages" />;
const rien = () => undefined;

interface Etats {
  fenetre?: 'materiel' | 'effacer';
  erreur?: boolean;
  effacementRate?: boolean;
  importDepart?: EtatImport;
  /** Arrive directement sur « Tes données ». */
  donnees?: boolean;
}

/** P7. Tout s'applique au toucher : aucun bouton « Enregistrer » à chercher. */
export function Reglages({ fenetre: fenetreDepart, erreur, effacementRate, importDepart = { type: 'pret' }, donnees }: Etats) {
  const d = document.documentElement.dataset;
  const [theme, setTheme] = useState<Theme>(d.theme === 'elan' ? 'elan' : 'gymnase');
  const [apparence, setApparence] = useState<'systeme' | 'clair' | 'sombre'>(
    d.apparence === 'clair' || d.apparence === 'sombre' ? d.apparence : 'systeme',
  );
  const [seance, setSeance] = useState({ sons: true, voix: true, vibrations: false });
  const [fenetre, setFenetre] = useState(fenetreDepart ?? null);
  const [materiel, setMateriel] = useState<readonly Materiel[]>(['tapis', 'halteres']);
  const [etatImport, setImport] = useState(importDepart);
  const bas = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (donnees) bas.current?.scrollIntoView();
  }, [donnees]);
  return (
    <>
      <Ecran colonnes="ensemble" onglets={onglets}>
        <Section>
          <h1>Réglages</h1>
          {erreur && (
            <Message ton="attention" titre="Réglage pas enregistré" actions={<Bouton variante="secondaire">Réessayer</Bouton>}>
              Le stockage de ton appareil est plein. Libère de l’espace, puis réessaie.
            </Message>
          )}
        </Section>
        <div>
          <Section titre="Tes séances">
            <ListeReglages>
              <LigneReglage titre="Objectif" valeur="Me renforcer" onModifier={rien} />
              <LigneReglage titre="Niveau" valeur="Débutant" onModifier={rien} />
              <LigneReglage titre="Durée" valeur="15 minutes" onModifier={rien} />
              <LigneReglage titre="Rythme" valeur="3 séances par semaine" onModifier={rien} />
              <LigneReglage titre="Matériel" valeur="Un tapis, des haltères" onModifier={() => setFenetre('materiel')} />
              <LigneReglage titre="Zones à ménager" valeur="Genou" onModifier={rien} />
              <Interrupteur titre="Sans saut" detail="Plus doux, et plus calme pour les voisins" actif onChanger={rien} />
            </ListeReglages>
          </Section>
          <Section titre="Pendant la séance">
            <ListeReglages>
              <Interrupteur titre="Sons" detail="Début, fin et compte à rebours" actif={seance.sons} onChanger={(sons) => setSeance({ ...seance, sons })} />
              <Interrupteur titre="Voix" detail="Annonce chaque exercice" actif={seance.voix} onChanger={(voix) => setSeance({ ...seance, voix })} />
              <Interrupteur titre="Vibrations" detail="Ton appareil ne le permet pas" actif={false} indisponible onChanger={rien} />
            </ListeReglages>
          </Section>
        </div>
        <div>
          <Section titre="Thème">
            <ChoixTheme
              valeur={theme}
              onChoisir={(t) => {
                setTheme(t);
                appliquerTheme({ theme: t, apparence });
              }}
            />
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
              valeur={apparence}
              onChoisir={(a) => {
                setApparence(a);
                appliquerTheme({ theme, apparence: a });
              }}
            />
          </Section>
          <div ref={bas}>
            <Section titre="Tes données">
              <p>Tout reste sur cet appareil. Une copie te permet de changer de téléphone sans rien perdre.</p>
              <Bouton variante="secondaire" icone="exporter">
                Enregistrer une copie
              </Bouton>
              <ImportFichier
                etat={etatImport}
                seancesActuelles={24}
                onFichier={(f) => setImport({ type: 'confirmer', fichier: f.name })}
                onConfirmer={() => setImport({ type: 'importe', seances: 26 })}
                onAnnuler={() => setImport({ type: 'pret' })}
              />
              <Bouton variante="lien" icone="effacer" onClick={() => setFenetre('effacer')}>
                Tout effacer
              </Bouton>
            </Section>
          </div>
          <Section titre="Santé">
            <ListeReglages>
              <LigneReglage titre="Informations de santé" valeur="Ce que FitMaker fait, et ne fait pas" onModifier={rien} />
              <LigneReglage titre="Questions de sécurité" valeur="Y répondre de nouveau" onModifier={rien} />
            </ListeReglages>
          </Section>
        </div>
      </Ecran>
      <Dialogue ouvert={fenetre === 'materiel'} titre="Ton matériel" onFermer={() => setFenetre(null)}>
        <Choix
          multiple
          legende="Matériel"
          options={[
            { valeur: 'tapis', titre: 'Un tapis' },
            { valeur: 'chaise', titre: 'Une chaise stable' },
            { valeur: 'mur', titre: 'Un mur dégagé' },
            { valeur: 'elastique', titre: 'Un élastique' },
            { valeur: 'halteres', titre: 'Des haltères' },
          ]}
          valeurs={materiel}
          onChanger={setMateriel}
        />
        <Bouton onClick={() => setFenetre(null)}>Garder ce choix</Bouton>
      </Dialogue>
      <DialogueEffacer
        ouvert={fenetre === 'effacer'}
        seances={24}
        erreur={effacementRate ? 'Une erreur de stockage est survenue : l’opération n’a pas abouti.' : null}
        onAnnuler={() => setFenetre(null)}
        onExporter={rien}
        onEffacer={() => setFenetre(null)}
      />
    </>
  );
}

export const Sante = () => (
  <Ecran onglets={onglets}>
    <BoutonIcone icone="retour" libelle="Retour aux réglages" />
    <Section>
      <h1>Santé</h1>
      <Message ton="attention" titre="Arrête-toi et appelle les secours">
        Douleur à la poitrine, malaise ou essoufflement anormal&nbsp;: le 112 en Europe, sinon ton numéro local.
      </Message>
      <p>
        FitMaker propose de l’activité physique générale, pour les adultes. Ce n’est ni un dispositif médical, ni un avis de santé.
      </p>
      <p>
        Si un exercice fait mal, touche « J’ai mal »&nbsp;: la séance se met en pause et t’en propose un autre. Si la douleur revient, parles-en à
        un professionnel de santé.
      </p>
    </Section>
    <Section titre="Un repère">
      <p>
        Pour les adultes, l’OMS recommande 150 à 300 minutes d’activité modérée par semaine, et du renforcement au moins deux jours. La marche
        et le vélo comptent aussi. Chaque minute est bonne à prendre.
      </p>
    </Section>
    <Section titre="Tes réponses">
      <p>Aux questions de sécurité, seule la conclusion est gardée, sur cet appareil.</p>
      <Bouton variante="secondaire">Répondre de nouveau</Bouton>
    </Section>
  </Ecran>
);
