import { useState } from 'react';
import type { Exercice } from '../../contrats';
import { CadreSeance, DialogueGene, DialogueQuitter, PICTO_REPOS, type Mesure } from '../index';
import { exercice } from './donnees';

interface Scene {
  etat?: 'effort' | 'repos' | 'pause';
  pendantRepos?: boolean;
  id?: string;
  /** Remplace le nom, pour éprouver les cas longs. */
  nom?: string;
  animation?: Exercice['animation'];
  cote?: 'gauche' | 'droite';
  serie?: string;
  mesure?: Mesure;
  message?: string;
  fenetre?: 'mal' | 'quitter';
}

/** P3, interactif : pause, « J'ai mal », « Trop dur » et quitter répondent. Le temps ne s'écoule pas. */
export function Seance({
  etat: depart = 'effort', pendantRepos = false, id = 'demi-squat', nom, animation, cote, serie = 'Série 2 sur 3',
  mesure = depart === 'repos' || pendantRepos ? { type: 'temps', secondes: 14, part: 0.7 } : { type: 'temps', secondes: 24, part: 0.6 },
  message: messageDepart, fenetre: fenetreDepart,
}: Scene) {
  const [etat, setEtat] = useState(depart);
  const [fenetre, setFenetre] = useState(fenetreDepart ?? null);
  const [message, setMessage] = useState(messageDepart ?? null);
  const [son, setSon] = useState(true);
  const e = exercice(id);
  const base = depart === 'repos' || pendantRepos ? 'repos' : 'effort';
  const ouvrir = (f: 'mal' | 'quitter') => {
    setEtat('pause');
    setFenetre(f);
  };
  const fermer = () => setFenetre(null);
  return (
    <CadreSeance
      etat={etat}
      pendantRepos={base === 'repos'}
      exercice={{ nom: nom ?? e.nom, animation: animation ?? e.animation }}
      cote={cote ?? null}
      consigne={e.consignes[0] ?? ''}
      mesure={mesure}
      serie={serie}
      progression={{ faits: 2, total: 9 }}
      ensuite={{ nom: 'Repos, 20 s', animation: PICTO_REPOS }}
      sonActif={son}
      message={message}
      onPause={() => setEtat('pause')}
      onReprendre={() => setEtat(base)}
      onValider={() => setEtat('repos')}
      onGene={() => ouvrir('mal')}
      onTropDur={() => setMessage('On passe à plus facile.')}
      onPasser={() => undefined}
      onQuitter={() => ouvrir('quitter')}
      onSon={() => setSon(!son)}
    >
      <DialogueGene ouvert={fenetre === 'mal'} onFermer={fermer} onAutreExercice={fermer} onArreter={fermer} />
      <DialogueQuitter
        ouvert={fenetre === 'quitter'}
        onContinuer={() => {
          fermer();
          setEtat(base);
        }}
        onQuitter={fermer}
      />
    </CadreSeance>
  );
}
