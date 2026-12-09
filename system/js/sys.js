/* Escriptori mòbil — sistema base.
   Pantalla d'espera, escriptori, gestor de paquets, Configuració i actualitzacions.
   El gestor (../) desa aquest sistema al mòbil; només canvia quan s'hi instal·la una altra release.
   Els paquets van a part: són mòduls ES (packages/<id>.js) del catàleg de la branca main, es desen a la memòria cau i s'importen. */
export const BUILD = 3;
export const VERNAME = '1.2';
export const API = 1;

/* ───────── utilitats ───────── */
const $ = (s, r = document) => r.querySelector(s);
export function el(tag, props, ...kids) {
  const e = document.createElement(tag);
  if (props) for (const k in props) {
    const v = props[k];
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'style') e.style.cssText = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k in e && typeof v !== 'string') e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(9)) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(String(c)));
  return e;
}
const pad2 = n => String(n).padStart(2, '0');
const DIES = ['diumenge', 'dilluns', 'dimarts', 'dimecres', 'dijous', 'divendres', 'dissabte'];
const DIES3 = ['dg', 'dl', 'dt', 'dc', 'dj', 'dv', 'ds'];
const MESOS = ['gener', 'febrer', 'març', 'abril', 'maig', 'juny', 'juliol', 'agost', 'setembre', 'octubre', 'novembre', 'desembre'];
const de = m => (/^[aeiou]/.test(MESOS[m]) ? "d'" : 'de ') + MESOS[m];
export const fmt = {
  pad2, DIES, DIES3, MESOS, de,
  time: d => pad2(d.getHours()) + ':' + pad2(d.getMinutes()),
  date: d => `${DIES[d.getDay()]}, ${d.getDate()} ${de(d.getMonth())}`,
  dateLong: d => `${DIES[d.getDay()]}, ${d.getDate()} ${de(d.getMonth())} de ${d.getFullYear()}`,
  ymd: d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`,
  num: (x, dec = 2) => (Math.round(x * 10 ** dec) / 10 ** dec).toLocaleString('ca-ES', { maximumFractionDigits: dec }),
};
const ls = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { toast('No queda espai per desar'); } },
  del(k) { localStorage.removeItem(k); },
};

/* ───────── icones de píxel (16×16) ─────────
   { bg: color de la rajola, pal: { lletra: color }, px: [16 cadenes de 16 caràcters, '.' = transparent] } */
export function pix(def, size = 32) {
  const c = el('canvas', { class: 'pix', width: 16, height: 16 });
  c.style.width = c.style.height = size + 'px';
  const g = c.getContext('2d');
  const lcd = document.body.dataset.theme === 'lcd';
  def.px.forEach((row, y) => [...row].forEach((ch, x) => {
    const col = def.pal[ch];
    if (!col) return;
    if (lcd) { if (lum(col) > .62) return; g.fillStyle = '#43523d'; } else g.fillStyle = col;
    g.fillRect(x, y, 1, 1);
  }));
  return c;
}
function lum(hex) {
  const h = hex.replace('#', ''); const n = parseInt(h.length === 3 ? h.replace(/./g, '$&$&') : h, 16);
  return (0.299 * (n >> 16 & 255) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255;
}
const SYSICON = {
  paquets: { bg: '#c77b2a', pal: { a: '#5a3310', b: '#e9a85a', c: '#ffd9a0', d: '#8a5220', w: '#fff' }, px: [
    '................', '................', '......aaaa......', '....aaccccaa....', '..aacccccccccaa.', '.acccccccccccca..',
    '.adcccccccccbba.', '.addddccccbbbba.', '.adddddddbbbbba.', '.adddddddbbbbba.', '.adddwdddbbbbba.', '.addwwwddbbbbba.',
    '..aaddddbbbbaa..', '....aaddbbaa....', '......aaaa......', '................'] },
  config: { bg: '#5d6b7d', pal: { a: '#222a35', b: '#c9d3df', c: '#8a97a8', w: '#fff' }, px: [
    '................', '.......aa.......', '...aa.abba.aa...', '...abaabbaaba...', '....abbbbbba....', '..aabbcaacbbaa..',
    '.abbbca..acbbba.', '.abbba....abbba.', '.aabba....abbaa.', '..abbca..acbba..', '...abbcaacbba...', '..abbbbbbbbbba..',
    '..aba.abba.aba..', '...a...aa...a...', '................', '................'] },
};

/* ───────── estat i elements fixos ───────── */
const screen = $('#screen'), titleEl = $('#title'), toastEl = $('#toast');
const sk = { l: $('#sk-l'), c: $('#sk-c'), r: $('#sk-r') };
const stack = [];
const mods = new Map();          // id → mòdul carregat
let catalog = ls.get('esc.catalog', null);
let installed = ls.get('esc.inst', {});
let settings = Object.assign({ theme: 'bada', op: 'Escriptori', nums: true, pct: false, anim: true }, ls.get('esc.cfg', {}));
const saveSettings = () => ls.set('esc.cfg', settings);
const PKGCACHE = 'esc-pkgs';
// D'on surten el catàleg de paquets i la llista de releases (ho desa el gestor)
const SRC = ls.get('esc.src', { raw: 'https://raw.githubusercontent.com/sarnaloka/escriptori_mobil/', api: 'https://api.github.com/repos/sarnaloka/escriptori_mobil' });
const PKGURL = SRC.raw + 'main/packages/';
const SYS = ls.get('esc.sys', { tag: 'dev', build: BUILD, name: VERNAME });   // versió desada pel gestor

const POPUP = new Set(['bada', 'ginger', 'xperia']);   // temes amb menús flotants (a Java i LCD ocupen tota la pantalla, com als originals)
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const anim = () => settings.anim !== false && !reduced.matches;
function applyTheme() {
  if (!THEMES[settings.theme]) settings.theme = 'bada';
  document.body.dataset.theme = settings.theme;
  document.body.classList.toggle('anim', anim());
  if (typeof gbIcons === 'function') gbIcons();
  $('meta[name="theme-color"]').content = { bada: '#0b1830', java: '#1e4fa8', lcd: '#c7f0d8', ginger: '#000000', xperia: '#000000' }[settings.theme];
  $('#st-op').textContent = settings.op;
}

let toastT;
export function toast(msg, ms = 2400) {
  toastEl.textContent = msg; toastEl.hidden = false;
  toastEl.classList.remove('in'); void toastEl.offsetWidth; toastEl.classList.add('in');
  clearTimeout(toastT); toastT = setTimeout(() => (toastEl.hidden = true), ms);
}

/* ───────── barra d'estat ───────── */
/* El navegador no dona la cobertura real ni el nom de la xarxa: les barres mostren la qualitat estimada de la connexió
   (navigator.connection.effectiveType) i, si el mòbil diu que va per Wi-Fi, surt la icona del Wi-Fi. */
const conn = navigator.connection;
let battery = null;
const GEN = { 'slow-2g': ['2G', 1], '2g': ['2G', 2], '3g': ['3G', 3], '4g': ['4G', 4] };
function netState() {
  const on = navigator.onLine, type = conn?.type, eff = conn?.effectiveType;
  return { on, type, eff, wifi: on && type === 'wifi', lvl: !on ? 0 : (GEN[eff]?.[1] ?? 4), gen: on && type !== 'wifi' && type !== 'ethernet' ? (GEN[eff]?.[0] || '') : '' };
}
function tickStatus() {
  $('#st-time').textContent = fmt.time(new Date());
  const n = netState();
  $('#st-sig').dataset.l = n.lvl; $('#st-sig').hidden = n.wifi;
  $('#st-wifi').hidden = !n.wifi; $('#st-gen').textContent = n.gen;
  if (battery) {
    const p = Math.round(battery.level * 100), e = $('#st-bat');
    e.style.setProperty('--lvl', p + '%'); e.classList.toggle('chg', battery.charging);
    $('#st-pct').textContent = settings.pct ? p + '%' : '';
  }
  gbIcons(n);
}
/* Tema Gingerbread: les icones originals de l'Android 2.3 (AOSP, img/gb) */
const GB = 'img/gb/stat_sys_', GBDATA = { 'slow-2g': 'g', '2g': 'e', '3g': '3g', '4g': '4g' };
let gbFrame = 0, gbTimer = null;
const setSrc = (id, src) => { const e = $(id); if (!e.getAttribute('src')?.endsWith(src)) e.src = src; };
function gbIcons(n = netState()) {
  if (settings.theme !== 'ginger') { clearInterval(gbTimer); gbTimer = null; return; }
  const d = n.gen && GBDATA[n.eff];
  $('#gb-data').hidden = !d; if (d) setSrc('#gb-data', GB + 'data_connected_' + d + '.png');
  setSrc('#gb-sig', GB + (n.wifi ? 'wifi_signal_' + n.lvl : n.on ? 'signal_' + n.lvl : 'signal_null') + '.png');
  const p = battery ? battery.level * 100 : 100;
  if (battery?.charging) {
    if (!gbTimer) gbTimer = setInterval(() => { gbFrame = (gbFrame + 1) % 6; setSrc('#gb-bat', GB + 'battery_charge_anim' + gbFrame + '.png'); }, 700);
  } else {
    clearInterval(gbTimer); gbTimer = null;
    const lvl = [[5, 0], [15, 10], [30, 20], [50, 40], [70, 60], [90, 80]].find(([lim]) => p < lim)?.[1] ?? 100;
    setSrc('#gb-bat', GB + 'battery_' + lvl + '.png');
  }
}
setInterval(tickStatus, 10000); tickStatus();
addEventListener('online', tickStatus); addEventListener('offline', tickStatus);
conn?.addEventListener?.('change', tickStatus);
if (navigator.getBattery) navigator.getBattery().then(b => {
  battery = b; b.addEventListener('levelchange', tickStatus); b.addEventListener('chargingchange', tickStatus); tickStatus();
}).catch(() => {});
$('#status').addEventListener('click', () => { if (!top()?.isStatus) push(vStatus(), sysHost); });

/* Pantalla completa: l'app instal·lada ja s'obre així (manifest); al navegador, es demana en tocar la pantalla. */
const standalone = () => matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;
function goFull() { if (settings.full !== false && !standalone() && !document.fullscreenElement && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {}); }
addEventListener('pointerup', goFull); addEventListener('keyup', goFull);

function vStatus() {
  const row = (k, v) => el('div', { class: 'item' }, el('div', { class: 't' }, el('b', null, k)), el('div', { class: 'r' }, v));
  return {
    title: 'Estat del dispositiu', isStatus: true,
    render(b) {
      const n = netState();
      b.append(el('div', { class: 'hdr' }, 'Connexió'));
      b.append(row('Estat', n.on ? 'Connectat' : 'Sense connexió'));
      if (conn) {
        b.append(row('Tipus', { wifi: 'Wi-Fi', cellular: 'Dades mòbils', ethernet: 'Cable', bluetooth: 'Bluetooth', none: 'Cap', other: 'Una altra', unknown: 'No se sap' }[n.type] || 'No ho diu'));
        if (n.eff) b.append(row('Qualitat estimada', { 'slow-2g': 'Molt lenta', '2g': 'Lenta (com 2G)', '3g': 'Mitjana (com 3G)', '4g': 'Bona (4G o més)' }[n.eff] || n.eff));
        if (conn.downlink) b.append(row('Velocitat estimada', fmt.num(conn.downlink, 1) + ' Mb/s'));
        if (conn.rtt != null) b.append(row('Latència estimada', conn.rtt + ' ms'));
        if (conn.saveData) b.append(row('Estalvi de dades', 'Activat'));
      } else b.append(el('div', { class: 'pad small dim' }, 'Aquest navegador no diu de quin tipus és la connexió.'));
      b.append(el('div', { class: 'hdr' }, 'Bateria'));
      if (battery) {
        b.append(row('Nivell', Math.round(battery.level * 100) + '%'));
        b.append(row('Estat', battery.charging ? 'Carregant' : 'Amb bateria'));
        const t = battery.charging ? battery.chargingTime : battery.dischargingTime;
        if (isFinite(t) && t > 0) b.append(row(battery.charging ? 'Plena d\'aquí a' : 'Durada estimada', Math.floor(t / 3600) + ' h ' + fmt.pad2(Math.floor(t / 60) % 60) + ' min'));
      } else b.append(el('div', { class: 'pad small dim' }, 'Aquest navegador no dona la bateria.'));
      b.append(el('div', { class: 'hdr' }, 'Dispositiu'));
      b.append(row('Pantalla', `${window.screen.width}×${window.screen.height} (×${devicePixelRatio})`));
      if (navigator.deviceMemory) b.append(row('Memòria', '≈ ' + navigator.deviceMemory + ' GB'));
      if (navigator.hardwareConcurrency) b.append(row('Nuclis', navigator.hardwareConcurrency));
      b.append(row('Mode', standalone() ? 'App instal·lada' : document.fullscreenElement ? 'Navegador, pantalla completa' : 'Navegador'));
      b.append(el('div', { class: 'pad small dim' }, 'Una web no pot saber la cobertura real, el nom de la xarxa Wi-Fi ni l\'operador.'));
    },
    every: [3000, () => show(true)],
    keys: { center: [''] },
  };
}

/* ───────── pila de pantalles ─────────
   Una vista: { title, cls, render(body, h), keys: { left: [text, fn], center: [text, fn], right: [text, fn] },
                onKey(e) → true si la gasta, onBack() → true per no sortir, every: [ms, fn], onClose() } */
let guarded = false, timer = null;
function top() { return stack[stack.length - 1]; }
function focusables() { return [...screen.querySelectorAll('.f')].filter(e => !e.disabled && e.offsetParent !== null); }
function focusIndex() { return focusables().indexOf(document.activeElement); }

function show(keep, dir) {
  const v = top();
  const idx = keep ? focusIndex() : (v._fi ?? -1), sc = keep ? screen.scrollTop : (v._sc ?? 0);
  clearInterval(timer); timer = null;
  screen.textContent = '';
  const ov = v.overlay && v._under && POPUP.has(settings.theme);
  const body = el('div', { class: 'view ' + (v.cls || '') + (dir && anim() && !ov ? ' ' + dir : '') });
  screen.classList.toggle('has-ov', !!ov);
  if (ov) {   // finestra flotant sobre una còpia quieta de la pantalla d'abans
    screen.append(v._under, el('div', { class: 'ovbg' }), el('div', { class: 'ovwrap' + (dir && anim() ? ' fwd' : '') }, el('div', { class: 'sheet' }, v.title ? el('div', { class: 'sheet-t' }, v.title) : null, body)));
    titleEl.textContent = v._underTitle || '';
  } else {
    screen.append(body);
    titleEl.textContent = v.title || '';
  }
  v.render(body, v.h);
  setKeys(v.keys);
  const fs = focusables();
  let want = null;
  if (idx >= 0) want = fs[Math.min(idx, fs.length - 1)];
  else if (!v.nofocus) want = body.querySelector('[autofocus]') || fs[0];
  if (want && idx < 0 && want.matches('input,textarea') && !want.hasAttribute('autofocus') && matchMedia('(pointer: coarse)').matches) want = null;
  if (want) want.focus({ preventScroll: true }); else screen.focus({ preventScroll: true });
  screen.scrollTop = sc;
  if (document.activeElement && document.activeElement !== screen) document.activeElement.scrollIntoView({ block: 'nearest' });
  if (keep === 'boot' || (dir && anim())) body.querySelectorAll('.tile, .widget').forEach((t, i) => t.style.setProperty('--i', i));
  if (v.every) timer = setInterval(() => { if (top() === v) v.every[1](); }, v.every[0]);
}
function setKeys(k = {}) {
  const v = top();
  v._keys = Object.assign({ center: ['Selecciona'], right: stack.length > 1 ? ['Enrere'] : null }, k);
  for (const s of ['left', 'center', 'right']) sk[s[0]].textContent = v._keys[s]?.[0] || '';
}
function snapshot() {   // còpia quieta de la pantalla actual, per posar-la sota una finestra flotant
  const cur = top();
  if (cur?._under && screen.classList.contains('has-ov')) return [cur._under, cur._underTitle];
  const src = screen.querySelector(':scope > .view'); if (!src) return [null, ''];
  const c = src.cloneNode(true);
  const from = src.querySelectorAll('canvas'), to = c.querySelectorAll('canvas');
  to.forEach((cv, i) => { try { cv.getContext('2d').drawImage(from[i], 0, 0); } catch {} });
  c.querySelectorAll('.f, [tabindex], [autofocus]').forEach(e => { e.classList.remove('f'); e.removeAttribute('tabindex'); e.removeAttribute('autofocus'); });
  c.classList.remove('fwd', 'back'); c.classList.add('under');
  c.style.top = -screen.scrollTop + 'px';
  return [c, titleEl.textContent];
}
function push(view, h) {
  const cur = top();
  if (cur) { cur._fi = focusIndex(); cur._sc = screen.scrollTop; }
  if (view.overlay) [view._under, view._underTitle] = snapshot();
  view.h = h || cur?.h || sysHost;
  stack.push(view);
  if (stack.length > 1 && !guarded) { history.pushState({ g: 1 }, ''); guarded = true; }
  show(false, cur ? 'fwd' : null);
}
function pop() {
  if (stack.length <= 1) return;
  const v = stack.pop();
  clearInterval(timer);
  v.onClose?.();
  show(false, v.overlay && POPUP.has(settings.theme) ? null : 'back');
}
function back() {
  const v = top();
  if (v.onBack?.()) return;
  if (v.keys?.right?.[1] && v.keys.right[0] !== 'Enrere') return v.keys.right[1]();
  pop();
}
addEventListener('popstate', () => {
  guarded = false;
  if (stack.length > 1) back();
  if (stack.length > 1 && !guarded) { history.pushState({ g: 1 }, ''); guarded = true; }
});
function home() { while (stack.length > 1) { const v = stack.pop(); v.onClose?.(); } show(false, 'back'); }

function soft(which) {
  const k = top()._keys?.[which];
  if (!k) { if (which === 'right' && stack.length > 1) back(); return; }
  if (k[1]) return k[1]();
  if (which === 'center') document.activeElement?.classList.contains('f') && document.activeElement.click();
  else if (which === 'right') back();
}
sk.l.onclick = () => soft('left');
sk.c.onclick = () => soft('center');
sk.r.onclick = () => soft('right');

/* ───────── navegació espacial amb les fletxes ───────── */
function move(dir) {
  const fs = focusables(); if (!fs.length) { screen.scrollBy(0, dir === 'up' ? -60 : dir === 'down' ? 60 : 0); return; }
  const cur = document.activeElement;
  if (!fs.includes(cur)) { fs[0].focus(); fs[0].scrollIntoView({ block: 'nearest' }); return; }
  const r = cur.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  let best = null, bs = Infinity;
  for (const e of fs) {
    if (e === cur) continue;
    const q = e.getBoundingClientRect(), ex = q.left + q.width / 2, ey = q.top + q.height / 2;
    let main, side;
    if (dir === 'down') { if (q.top < r.bottom - 4) continue; main = q.top - r.bottom; side = Math.abs(ex - cx); }
    else if (dir === 'up') { if (q.bottom > r.top + 4) continue; main = r.top - q.bottom; side = Math.abs(ex - cx); }
    else if (dir === 'right') { if (q.left < r.right - 4 || q.bottom <= r.top || q.top >= r.bottom) continue; main = q.left - r.right; side = Math.abs(ey - cy); }
    else { if (q.right > r.left + 4 || q.bottom <= r.top || q.top >= r.bottom) continue; main = r.left - q.right; side = Math.abs(ey - cy); }
    const s = Math.max(main, 0) + side * 3;
    if (s < bs) { bs = s; best = e; }
  }
  if (!best && (dir === 'left' || dir === 'right')) best = fs[fs.indexOf(cur) + (dir === 'right' ? 1 : -1)];
  if (!best && (dir === 'up' || dir === 'down')) {
    const before = screen.scrollTop; screen.scrollBy(0, dir === 'up' ? -80 : 80);
    if (screen.scrollTop === before && fs.length > 2) best = dir === 'down' ? fs[0] : fs[fs.length - 1];
  }
  if (best) { best.focus({ preventScroll: true }); best.scrollIntoView({ block: 'nearest' }); }
}

const KEYMAP = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  Enter: 'ok', SoftLeft: 'sl', F1: 'sl', ContextMenu: 'sl', SoftRight: 'sr', F2: 'sr',
  Escape: 'back', GoBack: 'back', BrowserBack: 'back', Backspace: 'bs', '*': 'star', '#': 'hash',
};
addEventListener('keydown', e => {
  const v = top(); if (!v) return;
  const t = e.target, typing = t.matches?.('input, textarea, select');
  if (v.onKey && v.onKey(e)) { e.preventDefault(); return; }
  const k = KEYMAP[e.key];
  if (typing) {
    if (k === 'bs' && t.value === '') { e.preventDefault(); back(); }
    else if (k === 'back' || k === 'sl' || k === 'sr') { e.preventDefault(); soft(k === 'sl' ? 'left' : 'right'); }
    else if (k === 'ok' && t.tagName === 'INPUT') { e.preventDefault(); v.onSubmit ? v.onSubmit(t.value) : move('down'); }
    else if ((k === 'up' || k === 'down') && (t.tagName !== 'TEXTAREA' || atEdge(t, k))) { e.preventDefault(); move(k); }
    return;
  }
  if (!k) {
    if (/^[1-9]$/.test(e.key) && v.digits) { e.preventDefault(); v.digits(+e.key); }
    return;
  }
  e.preventDefault();
  if (k === 'up' || k === 'down' || k === 'left' || k === 'right') move(k);
  else if (k === 'ok') soft('center');
  else if (k === 'sl' || k === 'star') soft('left');
  else if (k === 'sr' || k === 'hash') soft('right');
  else if (k === 'back' || k === 'bs') back();
});
function atEdge(t, k) { return k === 'up' ? !t.value.slice(0, t.selectionStart).includes('\n') : !t.value.slice(t.selectionEnd).includes('\n'); }
screen.addEventListener('pointerdown', e => { const f = e.target.closest('.f'); if (f && !f.matches('input,textarea')) f.focus({ preventScroll: true }); });

/* ───────── components comuns ───────── */
function item({ title, sub, icon, right, onClick, cls, wrap }) {
  return el('div', { class: 'item f ' + (cls || ''), tabindex: -1, onclick: onClick },
    icon || null,
    el('div', { class: 't' }, el('b', null, title), sub != null && sub !== '' ? el('span', { class: wrap ? 'wrap' : null }, sub) : null),
    right != null ? el('div', { class: 'r' }, right) : null);
}
function menu(title, options) {
  return new Promise(res => {
    let chosen = null;
    push({
      title, overlay: true,
      render(b) { options.filter(Boolean).forEach(o => b.append(item({ title: o.label, sub: o.sub, onClick: () => { chosen = o; pop(); } }))); },
      keys: { center: ['Tria'], right: ['Cancel·la'] },
      onClose() { const under = stack[stack.length - 1]; res(chosen); setTimeout(() => { chosen?.fn?.(); if (top() === under) show(true); }); },
    });
  });
}
function ask(title, value = '', opt = {}) {
  return new Promise(res => {
    let out = null, inp;
    const ok = () => { out = inp.value; pop(); };
    push({
      title,
      render(b) {
        if (opt.label) b.append(el('div', { class: 'label' }, opt.label));
        inp = el(opt.multi ? 'textarea' : 'input', { class: 'field f', value, autofocus: true, type: opt.type || 'text', inputmode: opt.inputmode, placeholder: opt.placeholder || '', enterkeyhint: 'done' });
        b.append(inp);
        setTimeout(() => { inp.focus(); try { inp.setSelectionRange(inp.value.length, inp.value.length); } catch {} });
      },
      onSubmit: ok,
      keys: { left: ['D\'acord', ok], center: [opt.multi ? '' : 'D\'acord', ok], right: ['Cancel·la', () => pop()] },
      onClose() { const under = stack[stack.length - 1]; res(out); setTimeout(() => top() === under && show(true)); },
    });
  });
}
function confirm(text, yes = 'Sí', no = 'No') {
  return new Promise(res => {
    let out = false;
    push({
      title: 'Confirmació', overlay: true,
      render(b) {
        b.append(el('div', { class: 'pad' }, text));
        b.append(item({ title: yes, onClick: () => { out = true; pop(); } }), item({ title: no, onClick: () => pop() }));
      },
      keys: { center: ['Tria'], right: ['Cancel·la'] },
      onClose() { const under = stack[stack.length - 1]; res(out); setTimeout(() => top() === under && show(true)); },
    });
  });
}
function info(title, text) { push({ title, render(b) { b.append(el('div', { class: 'pad', style: 'white-space:pre-wrap' }, text)); }, keys: { center: ['D\'acord', () => pop()] } }); }

async function get(url, { type = 'json', timeout = 15000, ...o } = {}) {
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), timeout);
  try {
    const r = await fetch(url, { signal: ac.signal, ...o });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return type === 'json' ? r.json() : type === 'buf' ? r.arrayBuffer() : r.text();
  } catch (e) { throw new Error(e.name === 'AbortError' ? 'Temps esgotat' : e.message); }
  finally { clearTimeout(t); }
}

/* Interfície que reben els paquets (h) */
function makeHost(id) {
  const pre = 'app.' + id + '.';
  const h = {
    id, api: API, el, fmt, pix, toast, item, menu, ask, confirm, info, get,
    go: view => push(view, h), back, pop, home, refresh: () => show(true), setKeys,
    open: oid => openApp(oid),
    theme: () => settings.theme,
    store: { get: (k, d) => ls.get(pre + k, d), set: (k, v) => ls.set(pre + k, v), del: k => ls.del(pre + k) },
    peek: (other, k, d) => ls.get('app.' + other + '.' + k, d),
    data: async file => { const c = await caches.open(PKGCACHE); const r = await c.match(new URL('packages/' + file, location.href)); if (!r) throw new Error('Falten les dades: ' + file); return r.arrayBuffer(); },
    online: () => navigator.onLine,
  };
  return h;
}
const sysHost = makeHost('sys');

/* ───────── paquets ───────── */
async function loadModule(id) {
  if (mods.has(id)) return mods.get(id);
  const inf = installed[id]; if (!inf) return null;
  const c = await caches.open(PKGCACHE);
  const r = await c.match(new URL('packages/' + inf.file, location.href));
  if (!r) { delete installed[id]; ls.set('esc.inst', installed); return null; }
  const url = URL.createObjectURL(new Blob([await r.text()], { type: 'text/javascript' }));
  try { const m = (await import(url)).default; m.h = makeHost(id); mods.set(id, m); return m; }
  catch (e) { console.error('paquet', id, e); toast('No s\'ha pogut carregar ' + inf.name); return null; }
  finally { URL.revokeObjectURL(url); }
}
async function loadAll() { for (const id of Object.keys(installed)) await loadModule(id); }

async function sha256(buf) {
  if (!crypto.subtle) return null;
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].map(b => b.toString(16).padStart(2, '0')).join('');
}
async function fetchCatalog() {
  catalog = await get(PKGURL + 'index.json?t=' + Date.now(), { cache: 'no-store' });
  ls.set('esc.catalog', catalog);
  return catalog;
}
async function install(p, quiet) {
  const c = await caches.open(PKGCACHE);
  for (const f of [{ file: p.file, size: p.size, sha256: p.sha256 }, ...(p.data || [])]) {
    const buf = await get(PKGURL + f.file + '?v=' + p.version + '-' + (f.sha256 || '').slice(0, 8), { type: 'buf', cache: 'no-store', timeout: 120000 });
    if (buf.byteLength !== f.size) throw new Error(`${f.file}: mida incorrecta`);
    const hs = await sha256(buf);
    if (hs && hs !== f.sha256) throw new Error(`${f.file}: la suma de control no coincideix`);
    await c.put(new URL('packages/' + f.file, location.href), new Response(buf, { headers: { 'content-type': f.file.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' } }));
  }
  installed[p.id] = { v: p.version, file: p.file, name: p.name, data: (p.data || []).map(d => d.file) };
  ls.set('esc.inst', installed);
  mods.delete(p.id);
  await loadModule(p.id);
  if (!quiet) toast(p.name + ' ' + (p.version > 1 ? 'v' + p.version + ' ' : '') + 'instal·lat');
}
async function uninstall(id) {
  const inf = installed[id]; if (!inf) return;
  const c = await caches.open(PKGCACHE);
  for (const f of [inf.file, ...(inf.data || [])]) await c.delete(new URL('packages/' + f, location.href));
  delete installed[id]; ls.set('esc.inst', installed); mods.delete(id);
}
function pending() { return (catalog?.packages || []).filter(p => !installed[p.id] || installed[p.id].v < p.version); }

async function openApp(id) {
  if (id === 'paquets') return push(vPackages(), sysHost);
  if (id === 'config') return push(vSettings(), sysHost);
  const m = await loadModule(id);
  if (!m) return toast('Aquesta app no està instal·lada');
  if (m.api > API) return toast(m.name + ' necessita un sistema més nou');
  const v = m.open(m.h);
  if (v) push(v, m.h);
}

/* ───────── pantalla d'espera ───────── */
function vStandby() {
  return {
    cls: 'standby-v', nofocus: true,
    render(b) {
      const d = new Date();
      const box = el('div', { class: 'standby' },
        el('div', { class: 'clock' }, fmt.pad2(d.getHours()), el('span', { class: 'colon' }, ':'), fmt.pad2(d.getMinutes())),
        el('div', { class: 'date' }, fmt.date(d)));
      const wid = el('div', { class: 'wid' });
      box.append(wid);
      if (!Object.keys(installed).length) wid.append(widget({ title: 'Benvinguda!', sub: 'Toca aquí per instal·lar apps', icon: SYSICON.paquets, onClick: () => openApp('paquets') }));
      for (const [id, m] of mods) {
        if (!m.widget || wid.children.length >= 4) continue;
        try { const w = m.widget(m.h); if (w) wid.append(widget({ ...w, icon: w.icon || m.icon, onClick: () => openApp(id) })); } catch (e) { console.error(e); }
      }
      const up = pending().filter(p => installed[p.id]).length;
      if (up) wid.append(widget({ title: 'Actualitzacions', sub: up + (up === 1 ? ' paquet té' : ' paquets tenen') + ' versió nova', icon: SYSICON.paquets, onClick: () => openApp('paquets') }));
      b.append(box);
    },
    keys: { left: ['Menú', () => push(vDesktop(), sysHost)], center: ['Menú', () => { const a = document.activeElement; if (a?.classList.contains('f')) a.click(); else push(vDesktop(), sysHost); }], right: ['Tema', cycleTheme] },
    every: [15000, () => show(true)],
    digits: n => push(vDesktop(n), sysHost),
  };
}
function widget({ title, sub, icon, onClick }) {
  const lab = on => top()?.cls === 'standby-v' && setKeys({ ...top().keys, center: on ? ['Obre'] : top().keys.center });
  return el('div', { class: 'widget f', tabindex: -1, onclick: onClick, onfocus: () => lab(true), onblur: () => lab(false) }, icon ? pix(icon, 28) : null, el('div', { class: 't' }, el('b', null, title), el('span', null, sub || '')));
}
function cycleTheme() {
  const t = Object.keys(THEMES);
  settings.theme = t[(t.indexOf(settings.theme) + 1) % t.length]; saveSettings(); applyTheme(); show(true);
  toast('Tema: ' + THEMES[settings.theme]);
}
var THEMES = { bada: 'Bada (TouchWiz)', ginger: 'Gingerbread (Android 2.3)', xperia: 'Xperia 2011', java: 'Java (S40)', lcd: 'Pantalla LCD' };

/* ───────── escriptori ───────── */
function apps() {
  const order = (catalog?.packages || []).map(p => p.id);
  const ids = Object.keys(installed).sort((a, b) => (order.indexOf(a) + 1 || 999) - (order.indexOf(b) + 1 || 999));
  return [...ids.map(id => ({ id, name: mods.get(id)?.name || installed[id].name, icon: mods.get(id)?.icon })),
    { id: 'paquets', name: 'Paquets', icon: SYSICON.paquets }, { id: 'config', name: 'Configuració', icon: SYSICON.config }];
}
function vDesktop(openN) {
  const list = apps();
  if (openN) setTimeout(() => list[openN - 1] && openApp(list[openN - 1].id));
  const showName = () => { const a = document.activeElement; if (settings.theme === 'java' || settings.theme === 'lcd') titleEl.textContent = a?.dataset.name || 'Menú'; };
  return {
    title: 'Menú',
    render(b) {
      const g = el('div', { class: 'grid' });
      list.forEach((a, i) => {
        const ic = el('div', { class: 'ic', style: a.icon?.bg ? '--tc:' + a.icon.bg : '' }, a.icon ? pix(a.icon, { bada: 34, ginger: 40 }[settings.theme] || 44) : null, settings.nums && i < 9 ? el('span', { class: 'num' }, i + 1) : null);
        g.append(el('div', { class: 'tile f', tabindex: -1, 'data-name': a.name, onclick: () => openApp(a.id), onfocus: showName }, ic, el('div', { class: 'lab' }, a.name)));
      });
      b.append(g);
      setTimeout(showName);
    },
    keys: { left: ['Opcions', () => menu('Opcions', [
      { label: 'Canvia el tema', sub: THEMES[settings.theme], fn: cycleTheme },
      { label: 'Paquets', fn: () => openApp('paquets') },
      { label: 'Configuració', fn: () => openApp('config') }])], center: ['Obre'] },
    digits: n => list[n - 1] && openApp(list[n - 1].id),
  };
}

/* ───────── Paquets ───────── */
function vPackages() {
  let busy = '';
  const run = async (msg, fn) => {
    if (busy) return; busy = msg; show(true);
    try { await fn(); } catch (e) { toast('Error: ' + e.message, 4000); }
    busy = ''; if (top()?.isPkg) show(true);
  };
  const updCat = () => run('Actualitzant el catàleg…', async () => { await fetchCatalog(); toast('Catàleg actualitzat'); });
  const all = () => run('Instal·lant…', async () => {
    if (!catalog) await fetchCatalog();
    const ps = pending(); let n = 0;
    for (const p of ps) { busy = `Instal·lant ${p.name} (${++n}/${ps.length})…`; show(true); await install(p, true); }
    toast(ps.length ? `Fet: ${ps.length} paquet${ps.length > 1 ? 's' : ''}` : 'Ja ho tens tot al dia');
  });
  return {
    title: 'Paquets', isPkg: true,
    render(b) {
      if (busy) b.append(el('div', { class: 'pad' }, el('b', null, busy)));
      b.append(item({ title: 'Actualitza el catàleg', sub: navigator.onLine ? 'Cal connexió' : 'Sense connexió', onClick: updCat }));
      const pend = pending().length;
      b.append(item({ title: 'Instal·la i actualitza-ho tot', sub: catalog ? (pend ? pend + ' pendents' : 'Tot al dia') : 'Primer s\'ha de baixar el catàleg', onClick: all }));
      b.append(el('div', { class: 'hdr' }, 'Catàleg'));
      if (!catalog) { b.append(el('div', { class: 'pad dim' }, 'Encara no s\'ha baixat el catàleg.')); return; }
      for (const p of catalog.packages) {
        const inf = installed[p.id];
        const st = !inf ? el('span', { class: 'dim' }, 'Nou') : inf.v < p.version ? el('span', { class: 'badge' }, 'v' + p.version) : el('span', { class: 'dim' }, '✓');
        const m = mods.get(p.id);
        b.append(item({ title: p.name, sub: p.desc, right: st, icon: m?.icon ? pix(m.icon, 24) : null,
          onClick: () => menu(p.name, [
            inf && { label: 'Obre', fn: () => openApp(p.id) },
            (!inf || inf.v < p.version) && { label: inf ? `Actualitza a la versió ${p.version}` : 'Instal·la', sub: kb(p), fn: () => run('Instal·lant ' + p.name + '…', () => install(p)) },
            inf && { label: 'Desinstal·la', sub: 'Les dades de l\'app es conserven', fn: () => run('Desinstal·lant…', async () => { await uninstall(p.id); toast(p.name + ' desinstal·lat'); }) },
            { label: 'Informació', fn: () => info(p.name, `${p.desc}\n\nVersió al catàleg: ${p.version}\nInstal·lada: ${inf ? inf.v : 'no'}\nMida: ${kb(p)}`) },
          ]) }));
      }
    },
    keys: { left: ['Opcions', () => menu('Paquets', [{ label: 'Actualitza el catàleg', fn: updCat }, { label: 'Instal·la i actualitza-ho tot', fn: all }])], center: ['Tria'] },
  };
}
const kb = p => { const s = p.size + (p.data || []).reduce((a, d) => a + d.size, 0); return s > 1e6 ? fmt.num(s / 1048576, 1) + ' MB' : Math.ceil(s / 1024) + ' kB'; };

/* ───────── Configuració ───────── */
function vSettings() {
  return {
    title: 'Configuració',
    render(b) {
      b.append(el('div', { class: 'hdr' }, 'Pantalla'));
      b.append(item({ title: 'Tema', sub: THEMES[settings.theme], onClick: () => menu('Tema', Object.entries(THEMES).map(([k, n]) => ({ label: (settings.theme === k ? '● ' : '○ ') + n, fn: () => { settings.theme = k; saveSettings(); applyTheme(); show(true); } }))) }));
      b.append(item({ title: 'Nom a la barra d\'estat', sub: settings.op, onClick: async () => { const v = await ask('Nom a la barra d\'estat', settings.op); if (v != null) { settings.op = v.trim() || 'Escriptori'; saveSettings(); applyTheme(); show(true); } } }));
      b.append(item({ title: 'Animacions', sub: reduced.matches ? 'El sistema demana reduir el moviment' : 'Transicions, finestres i icones', right: settings.anim !== false ? 'Sí' : 'No', onClick: () => { settings.anim = settings.anim === false; saveSettings(); applyTheme(); show(true); } }));
      b.append(item({ title: 'Percentatge de bateria', sub: 'A la barra d\'estat', right: settings.pct ? 'Sí' : 'No', onClick: () => { settings.pct = !settings.pct; saveSettings(); tickStatus(); show(true); } }));
      if (!standalone()) b.append(item({ title: 'Pantalla completa al navegador', sub: 'L\'app instal·lada sempre s\'obre a pantalla completa', right: settings.full !== false ? 'Sí' : 'No', onClick: () => { settings.full = settings.full === false; saveSettings(); if (settings.full) goFull(); else if (document.fullscreenElement) document.exitFullscreen(); show(true); } }));
      b.append(item({ title: 'Números a les icones', sub: 'Obre una app prement 1–9 al menú', right: settings.nums ? 'Sí' : 'No', onClick: () => { settings.nums = !settings.nums; saveSettings(); show(true); } }));
      b.append(el('div', { class: 'hdr' }, 'Sistema'));
      b.append(item({ title: 'Versió del sistema', sub: `${VERNAME} (${SYS.tag}, compilació ${BUILD})`, onClick: () => push(vSystem(), sysHost) }));
      b.append(item({ title: 'Obre el gestor', sub: 'Instal·la una altra versió o torna a una d\'anterior', onClick: openGestor }));
      b.append(item({ title: 'Estat del dispositiu', sub: 'Connexió, bateria i pantalla (també tocant la barra de dalt)', onClick: () => push(vStatus(), sysHost) }));
      b.append(item({ title: 'Sobre el dispositiu', onClick: about }));
      b.append(item({ title: 'Com es fa servir', onClick: help }));
      b.append(item({ title: 'Esborra totes les dades', sub: 'Apps, notes, configuració… (el sistema es queda)', onClick: async () => {
        if (!await confirm('Vols esborrar totes les apps i totes les dades? No es pot desfer.', 'Sí, esborra-ho', 'No')) return;
        const keep = ['esc.sys', 'esc.vers', 'esc.src'].map(k => [k, localStorage.getItem(k)]);
        localStorage.clear(); keep.forEach(([k, v]) => v != null && localStorage.setItem(k, v));
        await caches.delete(PKGCACHE); location.reload();
      } }));
    },
    keys: { center: ['Tria'] },
  };
}
async function about() {
  let st = '';
  try { const e = await navigator.storage.estimate(); st = `\nEspai usat: ${fmt.num(e.usage / 1048576, 1)} MB`; } catch {}
  info('Sobre el dispositiu', `Escriptori ${VERNAME} (compilació ${BUILD}, API ${API})\nPantalla: ${innerWidth}×${innerHeight} (×${devicePixelRatio})\nTàctil: ${matchMedia('(pointer: coarse)').matches ? 'sí' : 'no'}\nApps instal·lades: ${Object.keys(installed).length}\nConnexió: ${navigator.onLine ? 'sí' : 'no'}${st}\n\n${navigator.userAgent}`);
}
function help() {
  info('Com es fa servir', 'Amb el dit: toca les icones, les files i els rètols de baix.\n\nAmb el teclat:\n• Fletxes: mou la selecció\n• OK / Retorn: botó del mig\n• * o tecla esquerra: rètol de l\'esquerra (Opcions, Menú…)\n• # o tecla dreta: rètol de la dreta (Enrere)\n• Enrere / Esborra: torna enrere\n• 1–9 al menú: obre l\'app d\'aquella posició\n\nA la pantalla d\'espera, la tecla dreta canvia el tema.');
}

/* ───────── versió del sistema ─────────
   El sistema no s'actualitza sol: aquí només es consulta si hi ha releases noves i s'obre el gestor per instal·lar-les. */
const vnum = t => (String(t).match(/\d+/g) || []).map(Number);
const vcmp = (a, b) => { const x = vnum(a), y = vnum(b); for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d; } return 0; };
function openGestor() { location.href = '../?gestor=1'; }
function vSystem() {
  let state = '', newer = null;
  const check = async () => {
    state = 'Consultant les releases…'; newer = null; show(true);
    try {
      const rel = (await get(SRC.api + '/releases?per_page=20', { cache: 'no-store' })).filter(r => !r.draft && !r.prerelease);
      const best = rel.sort((a, b) => vcmp(b.tag_name, a.tag_name))[0];
      if (best && vcmp(best.tag_name, SYS.tag) > 0) { newer = best; state = ''; } else state = 'Ja tens la versió més nova.';
    } catch (e) { state = 'No s\'ha pogut comprovar: ' + e.message; }
    if (top()?.isSys) show(true);
  };
  return {
    title: 'Sistema', isSys: true,
    render(b) {
      b.append(el('div', { class: 'pad' }, el('div', null, 'Versió desada al mòbil: ', el('b', null, `${VERNAME} (${SYS.tag})`)),
        el('div', { class: 'small dim' }, `Compilació ${BUILD}${SYS.at ? ' · instal·lada el ' + new Date(SYS.at).toLocaleDateString('ca-ES') : ''}. No canvia fins que n'instal·lis una altra des del gestor.`),
        state ? el('div', { class: 'dim', style: 'margin-top:6px' }, state) : null));
      b.append(item({ title: 'Comprova si hi ha una versió nova', sub: 'Consulta les releases del GitHub', onClick: check }));
      if (newer) {
        b.append(el('div', { class: 'hdr' }, 'Versió nova: ' + (newer.name || newer.tag_name)));
        if (newer.body) b.append(el('div', { class: 'pad small', style: 'white-space:pre-wrap' }, newer.body.slice(0, 800)));
      }
      b.append(item({ title: newer ? 'Obre el gestor per instal·lar-la' : 'Obre el gestor', sub: 'Les teves apps i dades es mantenen', onClick: openGestor }));
    },
    keys: { center: ['Tria'] },
  };
}

/* ───────── arrencada ───────── */
applyTheme();
reduced.addEventListener?.('change', applyTheme);
push(vStandby(), sysHost);
loadAll().then(() => { if (stack.length === 1) show(true); });
if (navigator.onLine) fetchCatalog().then(() => stack.length === 1 && show(true)).catch(() => {});
window.esc = { openApp, install, uninstall, fetchCatalog, settings, push, pop, back, stack };  // per a les proves
