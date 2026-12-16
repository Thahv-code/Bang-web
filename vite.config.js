import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { fileURLToPath } from 'node:url';

/**
 * BANG! Online build pipeline:
 *  - `app.html` is the live React/Vite entry (used by `npm run dev`).
 *  - `npm run build` bundles everything (React, engine, Firebase SDK, CSS, SVG)
 *    into ONE self-contained `dist/app.html`.
 *  - `scripts/publish-build.mjs` copies that file to the project root
 *    `index.html` (and `dist/index.html`), keeping GitHub Pages / double-click
 *    deployment and `npm run preview` working.
 */
export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    viteSingleFile({
      removeViteModuleLoader: true,
      useRecommendedBuildConfig: true,
    }),
  ],
  server: {
    open: '/app.html',
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: fileURLToPath(new URL('./app.html', import.meta.url)),
    },
  },
});
