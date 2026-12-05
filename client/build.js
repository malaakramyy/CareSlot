// Bundle the React code into one file for the browser
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
const path = (p) => fileURLToPath(new URL(p, import.meta.url));
await build({
  entryPoints: [path('./src/main.jsx')], outfile: path('./public/app.js'),
  bundle: true, minify: true, jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"' },
});
