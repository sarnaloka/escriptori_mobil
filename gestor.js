/* Gestor de l'Escriptori.
   Llista les versions publicades (releases i etiquetes del GitHub), baixa la triada des de raw.githubusercontent.com,
   en comprova la mida i el SHA-256 de cada fitxer i la desa a la memòria cau del mòbil. El service worker (sw.js)
   serveix l'Escriptori desat a «app/». Les dades de l'usuari (localStorage) es mantenen entre versions. */
const OWNER = 'sarnaloka', REPO = 'escriptori_mobil';
const RAW = `https://raw.githubusercontent.com/${OWNER}/${REPO}/`;
const API = `https://api.github.com/repos/${OWNER}/${REPO}`;
const KEEP = 3;                                   // versions que es guarden al mòbil per poder tornar enrere
const base = new URL('./', location.href).href;
const $main = document.getElementById('main');

const ls = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { localStorage.setItem(k, JSON.stringify(v)); },
};
ls.set('esc.src', { raw: RAW, api: API });       // el sistema hi llegeix d'on baixar els paquets

const state = { list: null, err: '', busy: '', pct: 0, armed: '' };
const q = new URLSearchParams(location.search);
if (q.has('falta')) state.err = 'No s\'ha trobat l\'Escriptori desat al mòbil (potser s\'ha esborrat la memòria del navegador). Torna\'l a instal·lar.';

/* ───────── utilitats ───────── */
const el = (tag, props, ...kids) => {
  const e = document.createElement(tag);
  for (const k in props || {}) { const v = props[k]; if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'class') e.className = v; else e.setAttribute(k, v === true ? '' : v); }
  for (const c of kids.flat()) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(c));
  return e;
};
const vnum = t => (String(t).match(/\d+/g) || []).map(Number);
const vcmp = (a, b) => { const x = vnum(a), y = vnum(b); for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d; } return 0; };
const fdate = s => s ? new Date(s).toLocaleDateString('ca-ES', { day: 'numeric', month: 'numeric', year: 'numeric' }) : '';
async function get(url, type = 'json', timeout = 20000) {
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), timeout);
  try {
    const r = await fetch(url, { signal: ac.signal, cache: 'no-store' });
    if (r.status === 403 && url.startsWith(API)) throw new Error('el GitHub limita les consultes; torna-ho a provar d\'aquí a una estona');
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return type === 'json' ? r.json() : r.arrayBuffer();
  } catch (e) { throw new Error(e.name === 'AbortError' ? 'temps esgotat' : e.message === 'Failed to fetch' ? 'sense connexió' : e.message); }
  finally { clearTimeout(t); }
}
async function sha256(buf) { return [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].map(b => b.toString(16).padStart(2, '0')).join(''); }
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', woff2: 'font/woff2', png: 'image/png', svg: 'image/svg+xml', txt: 'text/plain' };

/* ───────── versions ───────── */
async function fetchList() {
  const [rel, tags] = await Promise.all([get(API + '/releases?per_page=30'), get(API + '/tags?per_page=50').catch(() => [])]);
  const out = rel.filter(r => !r.draft).map(r => ({ tag: r.tag_name, title: r.name || r.tag_name, notes: (r.body || '').trim(), date: r.published_at, pre: r.prerelease }));
  for (const t of tags) if (/^v?\d/.test(t.name) && !out.some(r => r.tag === t.name)) out.push({ tag: t.name, title: t.name, notes: '', date: null, pre: false });
  return out.sort((a, b) => vcmp(b.tag, a.tag));
}
const local = () => ls.get('esc.vers', []);       // [{tag, build, name, at}]
const active = () => ls.get('esc.sys', null);

async function setActive(v) {
  const meta = await caches.open('esc-meta');
  await meta.put(base + '__active', new Response(JSON.stringify({ tag: v.tag }), { headers: { 'content-type': 'application/json' } }));
  ls.set('esc.sys', v);
}

async function install(tag) {
  state.busy = 'Baixant la llista de fitxers…'; state.pct = 0; state.err = ''; render();
  try {
    const man = await get(RAW + tag + '/system/manifest.json');
    if (!man.files?.length) throw new Error('la versió no té fitxers');
    const total = man.files.reduce((a, f) => a + f.size, 0); let done = 0;
    const name = 'esc-sys-' + tag;
    await caches.delete(name);
    const c = await caches.open(name);
    for (const [i, f] of man.files.entries()) {
      state.busy = `Baixant ${i + 1} de ${man.files.length}: ${f.path}`; render();
      const buf = await get(RAW + tag + '/system/' + f.path, 'buf', 60000);
      if (buf.byteLength !== f.size) throw new Error(`${f.path}: mida incorrecta`);
      if (await sha256(buf) !== f.sha256) throw new Error(`${f.path}: la suma de control no coincideix`);
      await c.put(base + 'app/' + f.path, new Response(buf, { headers: { 'content-type': TYPES[f.path.split('.').pop()] || 'application/octet-stream' } }));
      done += f.size; state.pct = done / total;
    }
    const v = { tag, build: man.build, name: man.name, notes: man.notes, at: Date.now() };
    await c.put(base + 'app/manifest.json', new Response(JSON.stringify(man), { headers: { 'content-type': 'application/json' } }));
    await setActive(v);
    // guarda la llista de versions locals i esborra les més velles
    const vs = [v, ...local().filter(x => x.tag !== tag)];
    for (const old of vs.slice(KEEP)) await caches.delete('esc-sys-' + old.tag);
    ls.set('esc.vers', vs.slice(0, KEEP));
    state.busy = ''; state.done = `Instal·lada la ${man.name} (${tag}).`; state.focus = 'Obre l\'Escriptori';
  } catch (e) {
    await caches.delete('esc-sys-' + tag).catch(() => {});
    state.busy = ''; state.err = 'No s\'ha pogut instal·lar ' + tag + ': ' + e.message + '. Continues tenint la versió d\'abans.';
  }
  render();
}
async function useLocal(v) {
  const c = await caches.open('esc-sys-' + v.tag);
  if (!(await c.match(base + 'app/index.html'))) { state.err = 'Aquesta versió ja no és al mòbil.'; ls.set('esc.vers', local().filter(x => x.tag !== v.tag)); return render(); }
  await setActive(v); state.done = 'Ara fas servir la ' + v.name + ' (' + v.tag + ').'; state.focus = 'Obre l\'Escriptori'; render();
}
async function check() {
  state.busy = 'Consultant les versions publicades…'; state.err = ''; state.done = ''; render();
  try {
    state.list = await fetchList(); state.checked = Date.now();
    if (!state.list.length) state.err = 'Encara no hi ha cap versió publicada.';
    const a = active(), newest = state.list.find(r => !r.pre);
    if (newest && (!a || vcmp(newest.tag, a.tag) > 0)) state.focus = '(' + newest.tag + ')';
  }
  catch (e) { state.err = 'No s\'han pogut consultar les versions: ' + e.message + '.'; }
  state.busy = ''; render();
}
const openApp = () => location.href = base + 'app/';

/* ───────── pantalla ───────── */
function row({ title, sub, badge, on, onclick, main, disabled }) {
  return el('button', { class: 'row' + (main ? ' main' : ''), onclick, disabled },
    el('div', { class: 't' }, el('b', null, title), sub ? el('span', null, sub) : null), badge ? el('span', { class: 'badge' + (on ? ' on' : '') }, badge) : null);
}
function render() {
  const keepFocus = document.activeElement?.textContent;
  $main.textContent = '';
  const a = active(), vs = local();
  const card = el('div', { class: 'card' });
  if (a) card.append(el('div', { class: 'dim small' }, 'Versió desada al mòbil'), el('b', null, `Escriptori ${a.name}`), el('span', { class: 'dim' }, ` · ${a.tag} · compilació ${a.build}`));
  else card.append(el('b', null, 'Encara no tens l\'Escriptori'), el('div', { class: 'dim small' }, 'Instal·la una versió: es desarà al mòbil i funcionarà sense connexió.'));
  if (state.busy) card.append(el('div', { style: 'margin-top:8px' }, state.busy), el('div', { class: 'bar' }, el('i', { style: `width:${Math.round(state.pct * 100)}%` })));
  if (state.err) card.append(el('div', { class: 'err small', style: 'margin-top:8px' }, state.err));
  if (state.done) card.append(el('div', { class: 'ok small', style: 'margin-top:8px' }, state.done));
  $main.append(card);
  const busy = !!state.busy;
  if (a) $main.append(row({ title: 'Obre l\'Escriptori', main: true, onclick: openApp, disabled: busy }));

  $main.append(el('div', { class: 'hdr' }, 'Versions publicades'));
  if (!state.list) $main.append(row({ title: 'Comprova si hi ha versions noves', sub: 'Consulta les releases del GitHub (cal connexió)', onclick: check, disabled: busy, main: !a }));
  else {
    $main.append(row({ title: 'Torna a comprovar', sub: 'Consultat a les ' + new Date(state.checked).toLocaleTimeString('ca-ES', { hour: '2-digit', minute: '2-digit' }), onclick: check, disabled: busy }));
    const newest = state.list.find(r => !r.pre);
    state.list.slice(0, 8).forEach(r => {
      const mine = a && a.tag === r.tag, isNew = r === newest && (!a || vcmp(r.tag, a.tag) > 0);
      $main.append(row({
        title: r.title + (r.title !== r.tag ? ` (${r.tag})` : ''),
        sub: [fdate(r.date), r.pre ? 'versió de proves' : '', mine ? 'és la que tens' : a && vcmp(r.tag, a.tag) < 0 ? 'més antiga que la teva' : 'prem per instal·lar-la'].filter(Boolean).join(' · '),
        badge: mine ? 'instal·lada' : isNew ? 'nova' : null, on: mine, disabled: busy || mine,
        onclick: () => {
          if (a && vcmp(r.tag, a.tag) < 0 && state.armed !== r.tag) { state.armed = r.tag; state.err = `La ${r.tag} és més antiga que la teva. Prem-la un altre cop per instal·lar-la igualment.`; return render(); }
          state.armed = ''; install(r.tag);
        },
      }));
      if (r.notes && (isNew || mine)) $main.append(el('div', { class: 'notes' }, r.notes.slice(0, 600)));
    });
  }

  const others = vs.filter(v => !a || v.tag !== a.tag);
  if (others.length) {
    $main.append(el('div', { class: 'hdr' }, 'Altres versions desades al mòbil'));
    others.forEach(v => $main.append(row({ title: `Torna a la ${v.name} (${v.tag})`, sub: 'Funciona sense connexió · desada el ' + fdate(v.at), onclick: () => useLocal(v), disabled: busy })));
  }

  $main.append(el('div', { class: 'hdr' }, 'Dades'));
  $main.append(row({ title: 'Espai ocupat', sub: state.space || 'Prem per calcular-ho', onclick: async () => { try { const e = await navigator.storage.estimate(); state.space = `${(e.usage / 1048576).toFixed(1)} MB fets servir`; } catch { state.space = 'No es pot saber en aquest navegador'; } render(); } }));
  $main.append(row({ title: state.armed === 'wipe' ? 'Prem un altre cop per esborrar-ho tot' : 'Esborra-ho tot', sub: 'Versions, apps, notes, configuració… No es pot desfer.', disabled: busy,
    onclick: async () => {
      if (state.armed !== 'wipe') { state.armed = 'wipe'; return render(); }
      for (const k of await caches.keys()) if (k.startsWith('esc-sys-') || k === 'esc-pkgs' || k === 'esc-meta') await caches.delete(k);
      localStorage.clear(); ls.set('esc.src', { raw: RAW, api: API });
      Object.assign(state, { armed: '', list: null, done: 'S\'ha esborrat tot.', err: '' }); render();
    } }));

  if (state.busy) return;
  const btns = [...$main.querySelectorAll('button:not(:disabled)')];
  const want = state.focus && btns.find(b => b.textContent.includes(state.focus));
  state.focus = '';
  (want || btns.find(b => b.textContent === keepFocus) || btns[0])?.focus({ preventScroll: true });
}

/* Teclat: fletxes per moure's, OK per prémer, Enrere per tornar a l'Escriptori */
addEventListener('keydown', e => {
  const btns = [...$main.querySelectorAll('button:not(:disabled)')], i = btns.indexOf(document.activeElement);
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const n = btns[(i + (e.key === 'ArrowDown' ? 1 : -1) + btns.length) % btns.length]; n?.focus(); n?.scrollIntoView({ block: 'nearest' }); }
  else if ((e.key === 'Escape' || e.key === 'Backspace' || e.key === 'GoBack') && active()) { e.preventDefault(); openApp(); }
});

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(e => { state.err = 'Aquest navegador no pot desar l\'Escriptori: ' + e.message; render(); });
render();
if (!active() && navigator.onLine) check();
window.gestor = { install, check, state };   // per a les proves
