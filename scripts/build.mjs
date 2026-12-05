// Builds the web app into dist/: copies www/, bundles the Firebase/Capacitor layer, and adds the export libraries.
import { build } from 'esbuild';
import { cpSync, rmSync, mkdirSync, existsSync } from 'node:fs';

rmSync('dist', { recursive: true, force: true });
cpSync('www', 'dist', { recursive: true });
await build({ entryPoints: ['src/platform.js'], bundle: true, minify: true, format: 'iife', target: ['es2020', 'chrome90'], outfile: 'dist/js/platform.js', logLevel: 'warning' });
mkdirSync('dist/vendor', { recursive: true });
for (const [from, to] of [
  ['node_modules/jszip/dist/jszip.min.js', 'jszip.min.js'],
  ['node_modules/jspdf/dist/jspdf.umd.min.js', 'jspdf.umd.min.js'],
  ['node_modules/html2canvas/dist/html2canvas.min.js', 'html2canvas.min.js']
]) { if (!existsSync(from)) throw new Error('Missing ' + from); cpSync(from, 'dist/vendor/' + to); }
console.log('Built dist/');
