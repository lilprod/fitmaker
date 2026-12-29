import { useRef, useState } from 'react';
import { Bouton } from './Bouton';
import { Choix } from './Choix';
import { Dialogue } from './Dialogue';
import { Message } from './Message';

const compter = (n: number) => `${n}\u00a0${n > 1 ? 'séances' : 'séance'}`;
const tesSeances = (n: number) => (n > 1 ? `tes ${n} séances` : 'ta séance');

/* ───── Import ───── */

export type EtatImport =
  | { type: 'pret' }
  /** Lecture ou écriture en cours. */
  | { type: 'lecture' }
  /** Des données existent déjà : demander avant de les remplacer. */
  | { type: 'confirmer'; fichier: string }
  | { type: 'importe'; seances: number }
  /** `raison` : celle du dépôt, affichée telle quelle. */
  | { type: 'erreur'; raison: string };

export interface ProprietesImportFichier {
  etat: EtatImport;
  /** Séances déjà sur l'appareil, citées dans la confirmation. */
  seancesActuelles: number;
  onFichier: (fichier: File) => void;
  onConfirmer: () => void;
  /** Croix, Échap ou « Garder mes données ». */
  onAnnuler: () => void;
}

/** Choisir une sauvegarde, confirmer le remplacement, puis dire ce qui s'est passé. */
export function ImportFichier({ etat, seancesActuelles, onFichier, onConfirmer, onAnnuler }: ProprietesImportFichier) {
  const champ = useRef<HTMLInputElement>(null);
  return (
    <>
      <Bouton variante="secondaire" icone="importer" occupe={etat.type === 'lecture'} onClick={() => champ.current?.click()}>
        {etat.type === 'lecture' ? 'Lecture du fichier' : etat.type === 'erreur' ? 'Choisir un autre fichier' : 'Importer une sauvegarde'}
      </Bouton>
      <input
        ref={champ}
        type="file"
        accept=".json,application/json"
        aria-label="Fichier de sauvegarde"
        hidden
        onChange={(e) => {
          const fichier = e.target.files?.[0];
          // Vidé tout de suite : reprendre le même fichier après une erreur doit marcher.
          e.target.value = '';
          if (fichier) onFichier(fichier);
        }}
      />
      {etat.type === 'importe' && (
        <Message ton="succes" titre="Sauvegarde importée" annoncer>
          {etat.seances > 0 ? `${compter(etat.seances)} et tes réglages sont de retour.` : 'Tes réglages sont de retour.'}
        </Message>
      )}
      {etat.type === 'erreur' && (
        <Message ton="attention" titre="Import impossible" annoncer>
          {etat.raison}
        </Message>
      )}
      <Dialogue ouvert={etat.type === 'confirmer'} titre="Remplacer tes données ?" onFermer={onAnnuler}>
        <p>
          {etat.type === 'confirmer' && <strong>{etat.fichier}</strong>} remplacera ton profil, tes réglages
          {seancesActuelles > 0 && ` et ${tesSeances(seancesActuelles)}`} sur cet appareil.
        </p>
        <Bouton onClick={onConfirmer}>Importer et remplacer</Bouton>
        <Bouton variante="secondaire" onClick={onAnnuler}>
          Garder mes données
        </Bouton>
      </Dialogue>
    </>
  );
}

/* ───── Tout effacer ───── */

export interface ProprietesDialogueEffacer {
  ouvert: boolean;
  /** Séances qui seront perdues. */
  seances: number;
  occupe?: boolean;
  /** Effacement raté : rien n'a changé, on peut réessayer. */
  erreur?: string | null;
  /** Titre de l'erreur, si ce n'est pas l'effacement qui a raté (« La copie n’a pas été enregistrée »). */
  titreErreur?: string;
  onAnnuler: () => void;
  /** Enregistrer une copie avant. La fenêtre reste ouverte. */
  onExporter: () => void;
  onEffacer: () => void;
}

type ContenuEffacer = Omit<ProprietesDialogueEffacer, 'ouvert'>;

function Contenu(proprietes: ContenuEffacer) {
  const { seances, occupe = false, erreur, titreErreur = 'Rien n’a été effacé', onAnnuler, onExporter, onEffacer } = proprietes;
  const [compris, setCompris] = useState<readonly 'oui'[]>([]);
  return (
    <>
      <p>
        Ton profil, tes réglages{seances > 0 && ` et ${tesSeances(seances)}`} seront supprimés de cet appareil. Il n’en existe aucune
        autre copie, sauf si tu en enregistres une.
      </p>
      <Bouton variante="lien" icone="exporter" onClick={onExporter}>
        Enregistrer une copie d’abord
      </Bouton>
      {erreur && (
        <Message ton="attention" titre={titreErreur} annoncer>
          {erreur}
        </Message>
      )}
      <Choix
        multiple
        legende="Confirmation"
        options={[{ valeur: 'oui', titre: 'Je comprends que c’est définitif' }]}
        valeurs={compris}
        onChanger={setCompris}
      />
      <Bouton onClick={onAnnuler}>Garder mes données</Bouton>
      <Bouton variante="secondaire" icone="effacer" disabled={compris.length === 0} occupe={occupe} onClick={onEffacer}>
        {occupe ? 'Effacement' : 'Tout effacer'}
      </Bouton>
    </>
  );
}

/** Effacement en deux gestes : cocher, puis toucher « Tout effacer ». La case se décoche à la fermeture. */
export function DialogueEffacer({ ouvert, ...suite }: ProprietesDialogueEffacer) {
  return (
    <Dialogue ouvert={ouvert} titre="Tout effacer ?" onFermer={suite.onAnnuler}>
      <Contenu {...suite} />
    </Dialogue>
  );
}
