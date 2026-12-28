/* Chargé avant l'affichage : pose le thème mémorisé pour éviter un éclair d'une autre couleur.
   Fichier séparé car la politique de sécurité interdit les scripts dans la page.
   Clé et valeurs : voir src/app/apparence.ts. */
(function () {
  try {
    var lu = JSON.parse(localStorage.getItem('fitmaker.apparence') || 'null');
    if (!lu) return;
    var racine = document.documentElement;
    if (lu.theme === 'elan' || lu.theme === 'gymnase') racine.dataset.theme = lu.theme;
    if (lu.apparence === 'clair' || lu.apparence === 'sombre') racine.dataset.apparence = lu.apparence;
  } catch {
    /* Stockage bloqué : thème par défaut. */
  }
})();
