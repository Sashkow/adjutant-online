import { defineConfig } from 'vite';

// The effect for converted speech: `npm run build:cli` writes dist-cli/kneighbour-fx.js beside say.js (scripts/kneighbour-voice.py runs it).
export default defineConfig({
  build: { ssr: 'src/node/kneighbour-fx.ts', outDir: 'dist-cli', target: 'node20', emptyOutDir: false },
});
