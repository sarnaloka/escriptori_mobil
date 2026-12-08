// Prepara la publicació: posa la compilació de version.json a js/sys.js i sw.js,
// comprova les icones dels paquets i regenera packages/index.json (mides i SHA-256).
// Ús: node tools/build.mjs
import { readFileSync, writeFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ORDER = ['rellotge', 'calculadora', 'notes', 'tasques', 'agenda', 'conversor', 'temps', 'noticies', 'busamb', 'sudoku', 'buscamines', 'serp'];

const ver = JSON.parse(readFileSync(join(root, 'version.json'), 'utf8'));
const stamp = (f, re, val) => { const p = join(root, f), s = readFileSync(p, 'utf8'), n = s.replace(re, val); if (!re.test(s)) throw new Error(f + ': no hi trobo ' + re); writeFileSync(p, n); };
stamp('js/sys.js', /export const BUILD = \d+;/, `export const BUILD = ${ver.build};`);
stamp('js/sys.js', /export const VERNAME = '[^']*';/, `export const VERNAME = '${ver.name}';`);
stamp('sw.js', /const BUILD = \d+;/, `const BUILD = ${ver.build};`);

const sha = buf => createHash('sha256').update(buf).digest('hex');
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
writeFileSync(join(root, 'packages/index.json'), JSON.stringify({ build: ver.build, packages }, null, 1) + '\n');
console.log(`Sistema ${ver.name} (${ver.build}) · ${packages.length} paquets:`);
for (const p of packages) console.log(`  ${p.id.padEnd(12)} v${p.version}  ${p.size} B${p.data ? ' + ' + p.data.map(d => d.size).join('+') + ' B de dades' : ''}`);
