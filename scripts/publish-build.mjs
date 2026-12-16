import { copyFileSync, existsSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const built = fileURLToPath(new URL('../dist/app.html', import.meta.url));
const builtIndex = fileURLToPath(new URL('../dist/index.html', import.meta.url));
const published = fileURLToPath(new URL('../index.html', import.meta.url));

const source = existsSync(built) ? built : builtIndex;

if (!existsSync(source)) {
  console.error('dist/app.html not found. Run `vite build` first.');
  process.exit(1);
}

// Root index.html is the single-file build used for double-click / GitHub Pages.
copyFileSync(source, published);
// Mirror it as dist/index.html so `npm run preview` serves the built app at `/`.
if (source !== builtIndex) copyFileSync(source, builtIndex);

const kb = (statSync(published).size / 1024).toFixed(1);
console.log(`Built standalone single-file app -> index.html (${kb} KB)`);
