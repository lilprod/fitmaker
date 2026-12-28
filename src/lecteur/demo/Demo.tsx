/** Démonstration du lecteur seul, avec une vraie séance et un vrai stockage (base séparée). */
import { useEffect, useState } from 'react';
import { CATALOGUE } from '../../contenu';
import type { EntreeGenerateur, EtatLecteur, Preferences, SeanceRealisee } from '../../contrats';
import { creerDepotDexie, dateLocaleDe } from '../../donnees';
import { PROFIL_FACTICE } from '../../exemples';
import { genererSeance } from '../../moteur';
import { Bouton, Ecran, Section } from '../../ui';
import { debloquerSon, LecteurSeance } from '../index';

const depot = creerDepotDexie({ nom: 'fitmaker-demo-lecteur' });

export function Demo({ graine }: { graine: number }) {
  const [preferences, setPreferences] = useState<Preferences | null>(null);
  const [reprise, setReprise] = useState<EtatLecteur | null>(null);
  const [ouvert, setOuvert] = useState<{ reprise: EtatLecteur | null } | null>(null);
  const [fin, setFin] = useState<SeanceRealisee | null>(null);
  const [entree] = useState<EntreeGenerateur>(() => ({
    profil: PROFIL_FACTICE, catalogue: CATALOGUE, historique: [], dateLocale: dateLocaleDe(new Date()), graine,
  }));
  const [resultat] = useState(() => genererSeance(entree));

  useEffect(() => {
    void depot.lirePreferences().then(setPreferences);
    void depot.lireSeanceEnCours().then(setReprise);
  }, [fin]);

  if (!preferences || !resultat.ok) return null;
  if (ouvert) {
    return (
      <LecteurSeance
        seance={ouvert.reprise?.seance ?? resultat.seance}
        reprise={ouvert.reprise}
        entree={entree}
        depot={depot}
        preferences={preferences}
        onPreferences={(p) => {
          setPreferences(p);
          void depot.enregistrerPreferences(p);
        }}
        onFin={(s) => {
          setFin(s);
          setOuvert(null);
        }}
      />
    );
  }
  const commencer = (depuis: EtatLecteur | null) => {
    debloquerSon(); // dans le geste, comme le fera P2
    setFin(null);
    setOuvert({ reprise: depuis });
  };
  return (
    <Ecran>
      <Section titre="Lecteur de séance">
        {fin && (
          <p>
            Fin&nbsp;: {fin.statut}, {fin.actifSecondes} s actives, {fin.genes.length} gêne(s).
          </p>
        )}
        <Bouton onClick={() => commencer(null)}>Commencer</Bouton>
        {reprise && (
          <Bouton variante="secondaire" onClick={() => commencer(reprise)}>
            Reprendre la séance interrompue
          </Bouton>
        )}
      </Section>
    </Ecran>
  );
}
