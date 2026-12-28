import type { ComponentType } from 'react';
import { CERCLES } from './animations';
import { Accueil } from './maquettesAccueil';
import { Fin, Jour, JourChargement, JourFait, JourHorsLigne, JourImpossible, JourNiveau, JourReprise } from './maquettesJour';
import { Bibliotheque, Fiche, FicheIntrouvable } from './maquettesExercices';
import { Reglages, Sante } from './maquettesReglages';
import { Seance } from './maquettesSeance';
import { PageSuivi, SuiviChargement, SuiviErreur, SuiviVide } from './maquettesSuivi';

export interface Maquette {
  id: string;
  titre: string;
  Ecran: ComponentType;
  /** Montrée aussi couchée dans la galerie : téléphone au sol, à 2 mètres. */
  couchee?: boolean;
}
const m = (id: string, titre: string, ecran: () => React.JSX.Element, couchee = false): Maquette => ({ id, titre, Ecran: ecran, couchee });

export const MAQUETTES: readonly Maquette[] = [
  m('p1-objectif', 'P1 Objectif', () => <Accueil />),
  m('p1-niveau', 'P1 Niveau', () => <Accueil depart={2} />),
  m('p1-duree', 'P1 Durée', () => <Accueil depart={3} />),
  m('p1-rythme', 'P1 Rythme', () => <Accueil depart={4} />),
  m('p1-materiel', 'P1 Matériel', () => <Accueil depart={5} />),
  m('p1-zones', 'P1 Zones sensibles', () => <Accueil depart={6} />),
  m('p1-sauts', 'P1 Sauts', () => <Accueil depart={7} />),
  m('p1-securite', 'P1 Sécurité', () => <Accueil depart={8} />),
  m('p1-avis', 'P1 Avis conseillé', () => <Accueil depart={8} avis />),
  m('p2', 'P2 Aujourd’hui', () => <Jour />),
  m('p2-duree', 'P2 Changer la durée', () => <Jour choixOuvert />),
  m('p2-hors-ligne', 'P2 Hors ligne', () => <JourHorsLigne />),
  m('p2-chargement', 'P2 Chargement', () => <JourChargement />),
  m('p2-reprise', 'P2 Séance interrompue', () => <JourReprise />),
  m('p2-impossible', 'P2 Séance impossible', () => <JourImpossible />),
  m('p2-fait', 'P2 Séance déjà faite', () => <JourFait />),
  m('p3-effort', 'P3 Effort au temps', () => <Seance />, true),
  m('p3-repetitions', 'P3 Effort aux répétitions', () => (
    <Seance id="petite-fente-arriere" cote="gauche" serie="Série 1 sur 2" mesure={{ type: 'repetitions', nombre: 8 }} />
  ), true),
  m('p3-repos', 'P3 Repos, même exercice', () => <Seance etat="repos" serie="Bientôt la série 3 sur 3" />),
  m('p3-repos-cote', 'P3 Repos, exercice par côté', () => (
    <Seance etat="repos" id="petite-fente-arriere" cote="gauche" serie="Bientôt la série 1 sur 2" />
  ), true),
  m('p3-repos-4', 'P3 Repos, 4 poses', () => (
    <Seance etat="repos" nom="Cercles de bras" animation={CERCLES} serie="Bientôt la série 1 sur 1" />
  )),
  m('p3-repos-tenue', 'P3 Repos, posture tenue', () => (
    <Seance etat="repos" id="planche-sur-les-genoux" serie="Bientôt la série 1 sur 2" />
  )),
  m('p3-pause', 'P3 Pause', () => <Seance etat="pause" />, true),
  m('p3-pause-repos', 'P3 Pause pendant un repos', () => <Seance etat="pause" pendantRepos />),
  m('p3-trop-dur', 'P3 Trop dur', () => <Seance message="On passe à plus facile." />),
  m('p3-mal', 'P3 J’ai mal', () => <Seance etat="pause" fenetre="mal" />),
  m('p3-quitter', 'P3 Quitter', () => <Seance etat="pause" fenetre="quitter" />),
  m('p3-nom-long', 'P3 Nom très long', () => <Seance nom="Relevé de bassin sur une jambe, l’autre tendue" />),
  m('p4', 'P4 Fin', () => <Fin />),
  m('p4-ressenti', 'P4 Ressenti donné', () => <Fin ressenti="bien" />),
  m('p4-arretee', 'P4 Séance arrêtée', () => <Fin arretee />),
  m('p4-erreur', 'P4 Enregistrement impossible', () => <Fin erreur />),
  m('p2-niveau', 'P2 Proposer un niveau de plus', () => <JourNiveau />),
  m('p2-niveau-doux', 'P2 Proposer plus doux', () => <JourNiveau descendre />),
  m('p5', 'P5 Exercices', () => <Bibliotheque />),
  m('p5-filtres', 'P5 Filtres ouverts', () => <Bibliotheque ouvert depart={{ corps: ['jambes'], materiel: ['sans'] }} />),
  m('p5-filtree', 'P5 Liste filtrée', () => <Bibliotheque depart={{ corps: ['jambes'], materiel: ['sans'] }} />),
  m('p5-aucun', 'P5 Aucun résultat', () => <Bibliotheque depart={{ corps: ['souplesse'], niveau: ['3'] }} />),
  m('p5-fiche', 'P5 Fiche', () => <Fiche />),
  m('p5-fiche-avis', 'P5 Fiche, zone à ménager', () => <Fiche avis />),
  m('p5-fiche-longue', 'P5 Fiche, nom long', () => (
    <Fiche id="planche-sur-les-genoux" nom="Relevé de bassin sur une jambe, l’autre tendue" />
  )),
  m('p5-introuvable', 'P5 Fiche introuvable', () => <FicheIntrouvable />),
  m('p6', 'P6 Suivi', () => <PageSuivi />),
  m('p6-debut-semaine', 'P6 Semaine pas commencée', () => <PageSuivi seances={0} />),
  m('p6-objectif', 'P6 Objectif dépassé', () => <PageSuivi seances={4} />),
  m('p6-vide', 'P6 Première visite', () => <SuiviVide />),
  m('p6-chargement', 'P6 Chargement', () => <SuiviChargement />),
  m('p6-erreur', 'P6 Lecture impossible', () => <SuiviErreur />),
  m('p7', 'P7 Réglages', () => <Reglages />),
  m('p7-modifier', 'P7 Changer un réglage', () => <Reglages fenetre="materiel" />),
  m('p7-non-enregistre', 'P7 Réglage pas enregistré', () => <Reglages erreur />),
  m('p7-import', 'P7 Import, confirmation', () => <Reglages importDepart={{ type: 'confirmer', fichier: 'fitmaker-2026-12-20.json' }} />),
  m('p7-importe', 'P7 Import réussi', () => <Reglages donnees importDepart={{ type: 'importe', seances: 26 }} />),
  m('p7-import-refuse', 'P7 Import refusé', () => (
    <Reglages donnees importDepart={{ type: 'erreur', raison: 'Ce fichier n’est pas une sauvegarde FitMaker. Rien n’a été modifié.' }} />
  )),
  m('p7-effacer', 'P7 Tout effacer', () => <Reglages fenetre="effacer" />),
  m('p7-effacer-erreur', 'P7 Effacement impossible', () => <Reglages fenetre="effacer" effacementRate />),
  m('p7-sante', 'P7 Informations de santé', () => <Sante />),
];
