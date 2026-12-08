/* Bus AMB: parades, sortides i línies del bus metropolità (horari teòric, sense connexió).
   Fa servir les mateixes dades que el paquet del pb_launcher (amb.dat, generat per tools/gen.js a partir del GTFS de l'AMB). */
let db = null;

function load(buf) {
  const h = new Int32Array(buf, 0, 12);
  if (h[0] !== 0x31424d41) throw new Error('Fitxer de dades no vàlid');
  const D = { nR: h[1], nS: h[2], nSvc: h[3], nEx: h[4], nT: h[5], nRows: h[6], nHeads: h[7], made: h[10] };
  const nSr = h[8], strBytes = h[9];
  let p = 48;
  const take = (T, n) => { const a = new T(buf, p, n); p += (n * T.BYTES_PER_ELEMENT + 3) & ~3; return a; };
  D.svcDays = take(Uint8Array, D.nSvc); D.svcStart = take(Int32Array, D.nSvc); D.svcEnd = take(Int32Array, D.nSvc); D.ex = take(Int32Array, D.nEx * 3);
  D.tRoute = take(Uint16Array, D.nT); D.tSvc = take(Uint16Array, D.nT); D.tDir = take(Uint8Array, D.nT); D.tHead = take(Uint16Array, D.nT);
  D.tStart = take(Int32Array, D.nT); D.tLen = take(Uint16Array, D.nT); D.tT0 = take(Int32Array, D.nT);
  D.sStop = take(Uint16Array, D.nRows); D.sDelta = take(Uint16Array, D.nRows);
  D.srStart = take(Int32Array, D.nS + 1); D.srList = take(Uint16Array, nSr); D.routeOrder = take(Uint16Array, D.nR);
  const strs = new TextDecoder().decode(new Uint8Array(buf, p, strBytes)).split('\0');
  let k = 0;
  D.rShort = []; D.rLong = []; D.rColor = []; D.sCode = []; D.sName = []; D.sQ = []; D.heads = [];
  for (let i = 0; i < D.nR; i++) { D.rShort.push(strs[k++]); D.rLong.push(strs[k++]); D.rColor.push(strs[k++]); }
  for (let i = 0; i < D.nS; i++) { D.sCode.push(strs[k++]); D.sName.push(strs[k++]); D.sQ.push(strs[k++]); }
  for (let i = 0; i < D.nHeads; i++) D.heads.push(strs[k++]);
  D.sTime = new Int32Array(D.nRows); D.rowTrip = new Int32Array(D.nRows);
  for (let t = 0; t < D.nT; t++) {
    const a = D.tStart[t]; if (a < 0) continue;
    let acc = D.tT0[t];
    for (let i = a; i < a + D.tLen[t]; i++) { if (i > a) acc += D.sDelta[i]; D.sTime[i] = acc; D.rowTrip[i] = t; }
  }
  D.stopStart = new Int32Array(D.nS + 1); D.stopRows = new Int32Array(D.nRows);
  for (let i = 0; i < D.nRows; i++) D.stopStart[D.sStop[i] + 1]++;
  const fill = new Int32Array(D.nS);
  for (let i = 0; i < D.nS; i++) { D.stopStart[i + 1] += D.stopStart[i]; fill[i] = D.stopStart[i]; }
  for (let i = 0; i < D.nRows; i++) D.stopRows[fill[D.sStop[i]]++] = i;
  return D;
}
const fold = s => String(s).toLowerCase().replace(/[àáâä]/g, 'a').replace(/[èéêë]/g, 'e').replace(/[ìíîï]/g, 'i').replace(/[òóôö]/g, 'o').replace(/[ùúûü]/g, 'u').replace(/ç/g, 'c').replace(/ñ/g, 'n').replace(/[·.]/g, '');
const label = r => db.rShort[r] || db.rLong[r] || '?';
const dest = t => db.heads[db.tHead[t]] || db.sName[db.sStop[db.tStart[t] + db.tLen[t] - 1]];
const svcCache = new Map();
function active(day) {
  const di = day.getFullYear() * 10000 + (day.getMonth() + 1) * 100 + day.getDate();
  if (svcCache.has(di)) return svcCache.get(di);
  const bit = 1 << ((day.getDay() + 6) % 7), a = new Uint8Array(db.nSvc);
  for (let i = 0; i < db.nSvc; i++) a[i] = (db.svcDays[i] & bit) && di >= db.svcStart[i] && di <= db.svcEnd[i] ? 1 : 0;
  for (let i = 0; i < db.nEx; i++) if (db.ex[i * 3 + 1] === di) a[db.ex[i * 3]] = db.ex[i * 3 + 2] === 1 ? 1 : 0;
  if (svcCache.size > 12) svcCache.clear();
  svcCache.set(di, a); return a;
}
function departures(stop, now, from, to) {
  const out = [], a = db.stopStart[stop], b = db.stopStart[stop + 1];
  for (let off = -1; off <= 1; off++) {
    const day = new Date(now * 1000); day.setHours(0, 0, 0, 0); day.setDate(day.getDate() + off);
    const base = day.getTime() / 1000;
    if (base > to || base + 30 * 3600 < from) continue;
    const act = active(day);
    for (let k = a; k < b; k++) {
      const row = db.stopRows[k], t = db.rowTrip[row];
      if (!act[db.tSvc[t]] || row === db.tStart[t] + db.tLen[t] - 1) continue;
      const when = base + db.sTime[row];
      if (when >= from && when <= to) out.push({ when, trip: t, row, route: db.tRoute[t] });
    }
  }
  return out.sort((x, y) => x.when - y.when || x.row - y.row);
}
const routesAt = s => Array.from(db.srList.subarray(db.srStart[s], db.srStart[s + 1]));
function patterns(r) {
  const ps = [];
  for (let t = 0; t < db.nT; t++) {
    if (db.tRoute[t] !== r || db.tStart[t] < 0) continue;
    const d = dest(t); let p = ps.find(x => x.dir === db.tDir[t] && x.dest === d);
    if (!p) ps.push(p = { trip: t, n: 0, dest: d, dir: db.tDir[t] });
    else if (db.tLen[t] > db.tLen[p.trip]) p.trip = t;
    p.n++;
  }
  return ps.sort((a, b) => b.n - a.n);
}

export default {
  id: 'busamb', name: 'Bus AMB', version: 1, api: 1,
  desc: 'Parades, sortides i línies del bus metropolità. Horari teòric que funciona sense connexió.',
  data: ['data/amb.dat'],
  icon: { bg: '#d4282d', pal: { a: '#2a0a0a', w: '#ffffff', c: '#9fd3ff', k: '#222222', y: '#ffd34a' }, px: [
    '................',
    '..aaaaaaaaaaaa..',
    '.awwwwwwwwwwwwa.',
    '.awaaaaaaaaaawa.',
    '.awaccccccccawa.',
    '.awaccccccccawa.',
    '.awaccccccccawa.',
    '.awaaaaaaaaaawa.',
    '.awwwwwwwwwwwwa.',
    '.awyywwwwwwyywa.',
    '.awwwwwwwwwwwwa.',
    '.aaaaaaaaaaaaaa.',
    '..akka....akka..',
    '..akka....akka..',
    '................',
    '................'] },

  widget(h) {
    const f = h.store.get('favs', []);
    if (!f.length || !db) return null;
    const now = Date.now() / 1000, d = departures(f[0], now, now - 30, now + 3 * 3600)[0];
    return { title: db.sName[f[0]], sub: d ? `${label(d.route)} cap a ${dest(d.trip)} · ${mins(d.when - now)}` : 'Cap sortida en les properes 3 hores' };
  },

  open(h) {
    const { el, fmt } = h;
    const favs = () => h.store.get('favs', []);
    const isFav = s => favs().includes(s);
    const toggleFav = s => { const f = favs(); const i = f.indexOf(s); if (i >= 0) f.splice(i, 1); else f.unshift(s); h.store.set('favs', f); h.toast(i >= 0 ? 'Treta de preferides' : 'Afegida a preferides'); };
    const chip = r => el('span', { style: `display:inline-block;min-width:2.2em;padding:1px 5px;margin-right:3px;text-align:center;font-weight:700;border-radius:4px;color:#fff;background:${h.theme() === 'lcd' ? 'var(--fg)' : '#' + (db.rColor[r] || '444')};${h.theme() === 'lcd' ? 'color:var(--bg)' : ''}` }, label(r));
    const stopItem = s => h.item({ title: db.sName[s], sub: (db.sCode[s] ? db.sCode[s] + ' · ' : '') + routesAt(s).map(label).join(' '), onClick: () => h.go(stopView(s)) });

    function stopView(s) {
      let filter = -1;
      return {
        title: db.sName[s],
        render(b) {
          const now = Date.now() / 1000;
          let d = departures(s, now, now - 60, now + 3 * 3600), later = false;
          if (!d.length) { d = departures(s, now, now, now + 26 * 3600); later = true; }
          if (filter >= 0) d = d.filter(x => x.route === filter);
          b.append(el('div', { class: 'small dim', style: 'padding:4px 10px' }, (db.sCode[s] ? 'Codi ' + db.sCode[s] + ' · ' : '') + 'consultat a les ' + fmt.time(new Date()) + (filter >= 0 ? ' · només la ' + label(filter) : '') + (isFav(s) ? ' · ★' : '')));
          if (later && d.length) b.append(el('div', { class: 'pad small' }, 'Cap sortida en les properes 3 hores. Properes:'));
          if (!d.length) b.append(el('div', { class: 'pad' }, 'Cap sortida prevista.'));
          d.slice(0, 60).forEach(x => {
            const w = new Date(x.when * 1000);
            b.append(el('div', { class: 'item f', tabindex: -1 },
              el('b', { style: 'min-width:3em;font-variant-numeric:tabular-nums' }, fmt.time(w)), chip(x.route),
              el('div', { class: 't' }, el('span', { style: 'color:inherit;font-size:1em' }, dest(x.trip))),
              el('div', { class: 'r' }, mins(x.when - now))));
          });
        },
        every: [30000, () => h.refresh()],
        keys: { left: ['Opcions', () => h.menu(db.sName[s], [
          { label: isFav(s) ? 'Treu de preferides' : 'Afegeix a preferides', fn: () => { toggleFav(s); } },
          routesAt(s).length > 1 && { label: 'Només una línia', sub: filter >= 0 ? 'Ara: ' + label(filter) : 'Ara: totes', fn: () => h.menu('Línia', [{ label: 'Totes', fn: () => (filter = -1) }, ...routesAt(s).map(r => ({ label: label(r), sub: db.rLong[r], fn: () => (filter = r) }))]) },
          { label: 'Actualitza', fn: () => {} }])],
          center: ['Preferida', () => { toggleFav(s); h.refresh(); }] },
      };
    }
    const search = async () => {
      const q = await h.ask('Cerca una parada', h.store.get('lastq', ''), { placeholder: 'Nom o codi' });
      if (!q || !q.trim()) return;
      h.store.set('lastq', q.trim());
      const words = fold(q.trim()).split(/\s+/).filter(Boolean);
      const res = [];
      for (let i = 0; i < db.nS; i++) if (db.srStart[i + 1] > db.srStart[i] && words.every(w => db.sQ[i].includes(w))) res.push(i);
      res.sort((x, y) => db.sQ[x].indexOf(words[0]) - db.sQ[y].indexOf(words[0]) || db.sQ[x].localeCompare(db.sQ[y]));
      h.go({ title: 'Cerca: ' + q.trim(), render(b) { b.append(el('div', { class: 'small dim', style: 'padding:4px 10px' }, res.length === 1 ? '1 parada' : res.length + ' parades')); if (!res.length) b.append(el('div', { class: 'pad' }, 'Cap parada trobada.')); res.slice(0, 80).forEach(s => b.append(stopItem(s))); }, keys: { center: ['Obre'] } });
    };
    const lines = () => h.go({
      title: 'Línies',
      render(b) {
        const g = el('div', { style: 'display:grid;grid-template-columns:repeat(4,1fr);gap:4px;padding:6px' });
        for (let i = 0; i < db.nR; i++) { const r = db.routeOrder[i]; g.append(el('div', { class: 'key f', tabindex: -1, onclick: () => lineView(r) }, label(r))); }
        b.append(g);
      },
      keys: { center: ['Obre'] },
    });
    const lineView = r => {
      const ps = patterns(r);
      h.go({ title: 'Línia ' + label(r), render(b) {
        b.append(el('div', { class: 'pad small dim' }, db.rLong[r]));
        ps.forEach(p => b.append(h.item({ title: 'Cap a ' + p.dest, sub: `${p.n} viatges · ${db.tLen[p.trip]} parades`, onClick: () => h.go({
          title: label(r) + ' cap a ' + p.dest,
          render(b2) { const a = db.tStart[p.trip]; for (let i = 0; i < db.tLen[p.trip]; i++) b2.append(stopItem(db.sStop[a + i])); },
          keys: { center: ['Obre'] } }) })));
      }, keys: { center: ['Tria'] } });
    };

    const home = {
      title: 'Bus AMB',
      render(b) {
        if (!db) {
          b.append(el('div', { class: 'pad' }, 'Carregant els horaris…'));
          h.data('data/amb.dat').then(buf => { db = load(buf); h.refresh(); }).catch(e => { b.textContent = ''; b.append(el('div', { class: 'pad' }, 'No s\'han pogut carregar els horaris: ' + e.message + '. Torna a instal·lar el paquet des de Paquets.')); });
          return;
        }
        b.append(el('div', { class: 'small dim', style: 'padding:4px 10px' }, 'Horari teòric · dades del ' + new Date(db.made * 1000).toLocaleDateString('ca-ES')));
        b.append(h.item({ title: 'Cerca una parada', sub: 'Pel nom o pel codi', onClick: search }));
        b.append(h.item({ title: 'Tria per línia', sub: db.nR + ' línies', onClick: lines }));
        b.append(el('div', { class: 'hdr' }, 'Preferides'));
        const f = favs();
        if (!f.length) b.append(el('div', { class: 'pad small dim' }, 'Obre una parada i prem ☆ per tenir-la aquí.'));
        f.forEach(s => {
          const now = Date.now() / 1000, d = departures(s, now, now - 30, now + 3 * 3600).slice(0, 3);
          b.append(h.item({ title: db.sName[s], sub: d.length ? d.map(x => `${label(x.route)} ${mins(x.when - now)}`).join(' · ') : 'Cap sortida en 3 h', onClick: () => h.go(stopView(s)) }));
        });
      },
      every: [60000, () => h.refresh()],
      keys: { left: ['Cerca', () => db && search()], center: ['Obre'] },
    };
    return home;
  },
};
function mins(s) { const m = Math.round(s / 60); return m < 1 ? 'ara' : m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0'); }
