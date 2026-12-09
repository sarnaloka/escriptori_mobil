// Prepara la publicació:
//  · sistema: posa la compilació de system/version.json a system/js/sys.js i genera system/manifest.json
//    (la llista de fitxers amb mida i SHA-256 que el gestor baixa de cada release);
//  · paquets: comprova les icones i regenera packages/index.json (el catàleg de la branca main).
// Ús: node tools/build.mjs
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ORDER = ['rellotge', 'calculadora', 'notes', 'tasques', 'agenda', 'conversor', 'temps', 'noticies', 'busamb', 'sudoku', 'buscamines', 'serp'];

const ver = JSON.parse(readFileSync(join(root, 'system/version.json'), 'utf8'));
const stamp = (f, re, val) => { const p = join(root, f), s = readFileSync(p, 'utf8'), n = s.replace(re, val); if (!re.test(s)) throw new Error(f + ': no hi trobo ' + re); writeFileSync(p, n); };
stamp('system/js/sys.js', /export const BUILD = \d+;/, `export const BUILD = ${ver.build};`);
stamp('system/js/sys.js', /export const VERNAME = '[^']*';/, `export const VERNAME = '${ver.name}';`);

const sha = buf => createHash('sha256').update(buf).digest('hex');

// Manifest del sistema: tots els fitxers de system/ menys els de control
const walk = d => readdirSync(join(root, d)).flatMap(n => statSync(join(root, d, n)).isDirectory() ? walk(d + '/' + n) : [d + '/' + n]);
const sysFiles = walk('system').map(f => f.slice('system/'.length)).filter(f => !['manifest.json', 'version.json'].includes(f)).sort((a, b) => (a === 'index.html' ? -1 : b === 'index.html' ? 1 : a.localeCompare(b)));
const files = sysFiles.map(f => { const b = readFileSync(join(root, 'system', f)); return { path: f, size: b.length, sha256: sha(b) }; });
writeFileSync(join(root, 'system/manifest.json'), JSON.stringify({ build: ver.build, name: ver.name, notes: ver.notes, files }, null, 1) + '\n');
const errors = [];
const packages = [];
for (const id of ORDER) {
  const file = id + '.js', path = join(root, 'packages', file);
  const m = (await import(pathToFileURL(path).href + '?' + Date.now())).default;
  if (m.id !== id) errors.push(`${file}: l'id és «${m.id}»`);
  for (const k of ['name', 'version', 'desc', 'icon', 'open']) if (!m[k]) errors.push(`${file}: falta ${k}`);
  const ic = m.icon;
  if (ic) {
    if (ic.px.length !== 16) errors.push(`${file}: la icona té ${ic.px.length} files`);
    ic.px.forEach((r, i) => { if (r.length !== 16) errors.push(`${file}: la fila ${i} de la icona fa ${r.length}`); for (const c of r) if (c !== '.' && !ic.pal[c]) errors.push(`${file}: color «${c}» sense definir`); });
  }
  const buf = readFileSync(path);
  const data = (m.data || []).map(d => { const b = readFileSync(join(root, 'packages', d)); return { file: d, size: b.length, sha256: sha(b) }; });
  packages.push({ id, name: m.name, version: m.version, api: m.api || 1, desc: m.desc, file, size: buf.length, sha256: sha(buf), data: data.length ? data : undefined });
}
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
writeFileSync(join(root, 'packages/index.json'), JSON.stringify({ packages }, null, 1) + '\n');
console.log(`Sistema ${ver.name} (compilació ${ver.build}) · ${files.length} fitxers, ${(files.reduce((a, f) => a + f.size, 0) / 1024).toFixed(0)} kB`);
console.log(`${packages.length} paquets:`);
for (const p of packages) console.log(`  ${p.id.padEnd(12)} v${p.version}  ${p.size} B${p.data ? ' + ' + p.data.map(d => d.size).join('+') + ' B de dades' : ''}`);
