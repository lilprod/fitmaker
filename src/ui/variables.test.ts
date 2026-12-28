import { beforeAll, describe, expect, it, vi } from 'vitest';

interface Fs {
  readFileSync(chemin: string, encodage: string): string;
  readdirSync(chemin: string, options: { recursive: true }): string[];
}
const fichiers = new Map<string, string>();
beforeAll(async () => {
  const fs = await vi.importActual<Fs>('node:fs');
  for (const nom of fs.readdirSync('src/ui', { recursive: true }))
    if (/\.(css|tsx)$/.test(nom)) fichiers.set(nom, fs.readFileSync(`src/ui/${nom}`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''));
});

it('aucune couleur, taille ou durée en dur hors de variables.css', () => {
  const EN_DUR = /#[0-9a-f]{3,8}\b(?!;)|\b(rgb|hsl|oklch)a?\(|(?<![\w.-])\d*\.?\d+(px|r?em|ms|s|cq[wh]|d?v[wh])\b/gi;
  const fautes: string[] = [];
  for (const [nom, texte] of fichiers) {
    if (nom === 'variables.css' || nom.endsWith('.test.tsx')) continue;
    // CSS : tout, sauf les seuils, où var() est impossible. TSX : les styles en ligne.
    const lignes = nom.endsWith('.css')
      ? texte.split('\n').filter((l) => !/@(container|media)/.test(l))
      : (texte.match(/style=\{\{[^}]*\}/g) ?? []);
    for (const l of lignes) for (const m of l.match(EN_DUR) ?? []) fautes.push(`${nom} : ${m}`);
  }
  expect(fichiers.size).toBeGreaterThan(10);
  expect(fautes).toEqual([]);
});

/** Valeurs d'un sélecteur, résolues pour un thème et une apparence. */
function couleurs(theme: string, sombre: boolean, ambiance: string) {
  const css = fichiers.get('variables.css')!;
  const v: Record<string, string> = {};
  for (const [, selecteurs, corps] of css.matchAll(/(?:^|\})\s*([^{}@]+)\{([^{}]*)\}/g)) {
    const s = selecteurs!.split(',').map((x) => x.trim());
    const actif = s.some((x) => x === `[data-theme='${theme}']` || x === `[data-ambiance='${ambiance}']`) || (s.includes(':root') && !s.includes('[data-adapte]'));
    if (actif) for (const [, k, val] of corps!.matchAll(/(--[\w-]+):\s*([^;]+);/g)) v[k!] = val!;
  }
  const resoudre = (x: string): string => {
    const duo = /^light-dark\((var\([^)]*\)|[^,]+),\s*(.+)\)$/.exec(x);
    if (duo) return resoudre(duo[sombre ? 2 : 1]!);
    const ref = /^var\((--[\w-]+)\)$/.exec(x);
    return ref ? resoudre(v[ref[1]!]!) : x;
  };
  return (role: string) => resoudre(`var(--${role})`);
}
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const contraste = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x! + 0.05) / (y! + 0.05);
};

describe.each(['gymnase', 'elan'])('contrastes du thème %s', (theme) => {
  describe.each([false, true])('sombre : %s', (sombre) => {
    it.each(['page', 'carte', 'terrain', 'effort', 'repos', 'pause'])('%s', (ambiance) => {
      const c = couleurs(theme, sombre, ambiance);
      const verifier = (devant: string, derriere: string, mini: number) => {
        expect(c(devant), devant).toMatch(/^#[0-9a-f]{6}$/);
        expect(contraste(c(devant), c(derriere)), `${devant} sur ${derriere}`).toBeGreaterThanOrEqual(mini);
      };
      verifier('texte', 'fond', 4.5);
      verifier('texte-doux', 'fond', 4.5);
      verifier('sur-fort', 'fort', 4.5);
      verifier('bord', 'fond', 3);
      verifier('focus', 'fond', 3);
      // Le personnage se détache par son contour foncé ou par son liseré clair, selon le fond.
      verifier('contour', 'lisere', 7);
      verifier('fleche', 'lisere', 4.5);
      // Ligne de sol : la part restante se détache de la part écoulée.
      verifier('texte', 'voile', 3);
      // Le bouton principal se voit par son fond, ou à défaut par son texte (AA mesuré ci-dessus).
      if (ambiance !== 'pause') verifier('fort', 'fond', 3);
    });
  });
});
