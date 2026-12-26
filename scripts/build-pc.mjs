/** Makes pc/Sanderling-PC.html: the whole app in one file you open by double-clicking. */
import { execSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const out = '.pc-build';
rmSync(out, { recursive: true, force: true });
execSync(`npx expo export --platform web --output-dir ${out}`, { stdio: 'inherit' });

const files = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(join(dir, f.name)) : join(dir, f.name)));
const all = files(out).map((f) => f.replaceAll('\\', '/'));

let app = readFileSync(all.find((f) => f.endsWith('.js')), 'utf8');
for (const file of all.filter((f) => f.endsWith('.ttf'))) {
  const address = file.slice(out.length);
  app = app.replaceAll(address, `data:font/ttf;base64,${readFileSync(file, 'base64')}`);
}
if (/["']\/assets\/[^"']+\.ttf/.test(app)) throw new Error('A font was not put into the file.');

const library = (path) => readFileSync(join('node_modules', path), 'utf8');
const script = (code) => `<script>${code.replaceAll('</script', '<\\/script')}</script>\n`;
const html =
  '<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n' +
  '<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>Sanderling</title>\n' +
  `<link rel="icon" href="data:image/svg+xml;base64,${readFileSync('assets/logo.svg', 'base64')}">\n` +
  `<style>${library('maplibre-gl/dist/maplibre-gl.css')}\nhtml,body{margin:0;height:100%}</style>\n</head>\n` +
  '<body>\n<div id="root"></div>\n' +
  script(library('sql.js/dist/sql-asm.js')) +
  script(library('maplibre-gl/dist/maplibre-gl.js')) +
  script(app) +
  '</body>\n</html>\n';

mkdirSync('pc', { recursive: true });
writeFileSync('pc/Sanderling-PC.html', html);
rmSync(out, { recursive: true, force: true });
console.log(`pc/Sanderling-PC.html is ready (${(html.length / 1e6).toFixed(1)} MB). Double-click it to open the app.`);
