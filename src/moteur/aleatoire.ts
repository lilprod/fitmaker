/** Hasard reproductible (mulberry32) : même graine, même suite de nombres dans [0, 1[. */
export function creerAleatoire(graine: number): () => number {
  let etat = graine >>> 0;
  return () => {
    etat = (etat + 0x6d2b79f5) >>> 0;
    let t = etat;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Trie par score croissant, chaque score n'étant calculé qu'une fois. */
export function trierPar<T>(elements: readonly T[], score: (element: T) => number): T[] {
  return elements
    .map((element) => ({ element, score: score(element) }))
    .sort((a, b) => a.score - b.score)
    .map(({ element }) => element);
}
