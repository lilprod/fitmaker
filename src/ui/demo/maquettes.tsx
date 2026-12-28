import type { ComponentType } from 'react';
import { CERCLES } from './animations';
import { Accueil } from './maquettesAccueil';
import { Fin, Jour, JourChargement, JourFait, JourHorsLigne, JourImpossible, JourReprise } from './maquettesJour';
import { ReglageTheme } from './maquetteTheme';
import { Seance } from './maquettesSeance';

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
  m('theme', 'Réglage du thème', () => <ReglageTheme />),
];
