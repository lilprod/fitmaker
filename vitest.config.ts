import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// `*.test.ts` s'exécute sans DOM (code pur, données) ; `*.test.tsx` avec jsdom (composants).
export default defineConfig({
  plugins: [react()],
  test: {
    projects: [
      {
        extends: true,
        test: { name: 'logique', environment: 'node', include: ['src/**/*.test.ts'] },
      },
      {
        extends: true,
        test: {
          name: 'composants',
          environment: 'jsdom',
          include: ['src/**/*.test.tsx'],
          setupFiles: ['./vitest.setup.ts'],
        },
      },
    ],
  },
});
