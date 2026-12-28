/** Assemble des noms de classe en ignorant les valeurs vides. */
export const classes = (...noms: (string | false | null | undefined)[]) => noms.filter(Boolean).join(' ');
