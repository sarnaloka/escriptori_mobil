/* Buscamines: el clàssic, en un taulell de 9×9 amb 10 mines. */
const N = 9, MINES = 10;
export default {
  id: 'buscamines', name: 'Buscamines', version: 1, api: 1,
  desc: 'El clàssic, en un taulell de 9 per 9. OK obre, # posa bandera.',
  icon: { bg: '#8a8f99', pal: { a: '#111111', w: '#ffffff', r: '#e23b2e', g: '#555555' }, px: [
    '................',
    '.......a........',
    '...a...a...a....',
    '....a.aaa.a.....',
    '.....aaaaa......',
    '....aawwaaa.....',
    '.aaaaawaaaaaaa..',
    '....aaaaaaa.....',
    '.....aaaaa......',
    '....a.aaa.a.....',
    '...a...a...a....',
    '.......a...rr...',
    '...........rrr..',
    '...........g....',
    '..........ggg...',
    '................'] },

  open(h) {
    const { el } = h;
    let g, cur = 40, flagMode = false, cells = [], timer = null, best = h.store.get('best', null);
    const reset = () => { g = { mine: Array(N * N).fill(false), open: Array(N * N).fill(false), flag: Array(N * N).fill(false), started: false, over: false, won: false, t0: 0, t1: 0 }; };
    reset();
    const nb = i => { const r = Math.floor(i / N), c = i % N, out = []; for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const rr = r + dr, cc = c + dc; if ((dr || dc) && rr >= 0 && cc >= 0 && rr < N && cc < N) out.push(rr * N + cc); } return out; };
    const count = i => nb(i).filter(j => g.mine[j]).length;
    function place(safe) {
      const ban = new Set([safe, ...nb(safe)]); let n = 0;
      while (n < MINES) { const i = Math.floor(Math.random() * N * N); if (!g.mine[i] && !ban.has(i)) { g.mine[i] = true; n++; } }
      g.started = true; g.t0 = Date.now();
    }
    function open(i) {
      if (g.over || g.flag[i]) return;
      if (!g.started) place(i);
      if (g.open[i]) {   // obrir una casella ja oberta obre les veïnes si les banderes quadren
        if (count(i) && nb(i).filter(j => g.flag[j]).length === count(i)) nb(i).forEach(j => !g.open[j] && !g.flag[j] && reveal(j));
      } else reveal(i);
      if (!g.over && g.open.filter(Boolean).length === N * N - MINES) {
        g.over = g.won = true; g.t1 = Date.now();
        const s = Math.round((g.t1 - g.t0) / 1000);
        if (!best || s < best) { best = s; h.store.set('best', s); h.toast('Rècord nou: ' + s + ' s! 🏆', 3500); } else h.toast('Has guanyat en ' + s + ' s', 3000);
        g.mine.forEach((m, j) => m && (g.flag[j] = true));
      }
      paint();
    }
    function reveal(i) {
      if (g.open[i] || g.flag[i]) return;
      g.open[i] = true;
      if (g.mine[i]) { g.over = true; g.boom = i; g.t1 = Date.now(); h.toast('Boom! 💥 Prem OK per tornar-hi.', 3000); return; }
      if (!count(i)) nb(i).forEach(reveal);
    }
    const flag = i => { if (!g.over && !g.open[i]) { g.flag[i] = !g.flag[i]; paint(); } };
    const COL = ['', '#1e5fd0', '#1d8a3a', '#d23a2e', '#3a2a9a', '#8a1d1d', '#1d8a8a', '#111', '#777'];
    let info;
    function paint() {
      const left = MINES - g.flag.filter(Boolean).length;
      const secs = g.started ? Math.round(((g.t1 || Date.now()) - g.t0) / 1000) : 0;
      if (info) info.textContent = `💣 ${left}   ⏱ ${secs} s${best ? '   🏆 ' + best + ' s' : ''}${flagMode ? '   · mode bandera' : ''}`;
      cells.forEach((c, i) => {
        let t = '', st = '';
        if (g.open[i]) { if (g.mine[i]) { t = '✱'; st = i === g.boom ? 'background:var(--danger);color:#fff' : ''; } else { const n = count(i); t = n || ''; st = `background:var(--card);color:${h.theme() === 'lcd' ? 'var(--fg)' : COL[n]}`; } }
        else if (g.flag[i]) t = '⚑';
        else if (g.over && g.mine[i]) t = '✱';
        c.textContent = t;
        c.className = 'cell' + (i === cur ? ' cur' : '');
        c.style.cssText = (g.open[i] ? '' : 'background:color-mix(in srgb, var(--fg) 16%, transparent);') + st;
      });
    }
    const setK = () => h.setKeys({ left: [flagMode ? 'Mode: ⚑' : 'Mode: obre', () => { flagMode = !flagMode; setK(); paint(); }], center: [g.over ? 'Nova' : 'Obre', act] });
    const act = () => { if (g.over) { reset(); paint(); setK(); } else { flagMode ? flag(cur) : open(cur); setK(); } };
    return {
      title: 'Buscamines',
      render(b) {
        info = el('div', { class: 'pad center small' });
        const board = el('div', { class: 'board', style: `grid-template-columns:repeat(${N},1fr)` });
        cells = Array.from({ length: N * N }, (_, i) => {
          let lp, long = false;
          const c = el('div', { class: 'cell',
            onpointerdown: () => { long = false; lp = setTimeout(() => { long = true; cur = i; flag(i); navigator.vibrate?.(30); }, 450); },
            onpointerup: () => clearTimeout(lp), onpointerleave: () => clearTimeout(lp),
            oncontextmenu: e => e.preventDefault(),
            onclick: () => { if (long) return; cur = i; if (g.over) return paint(); flagMode ? flag(i) : open(i); setK(); } });
          board.append(c); return c;
        });
        b.append(info, board, el('div', { class: 'pad small dim center' }, 'Toca per obrir, mantén premut per posar bandera. Amb tecles: OK obre i # posa bandera.'));
        paint(); setTimeout(setK);
      },
      every: [1000, () => g.started && !g.over && paint()],
      onKey(e) {
        const mv = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -N, ArrowDown: N }[e.key];
        if (mv) { const r = Math.floor(cur / N), c = cur % N; if ((mv === -1 && c === 0) || (mv === 1 && c === N - 1)) cur = cur - mv * (N - 1); else cur = (cur + mv + N * N) % (N * N); paint(); return true; }
        if (e.key === '#' || e.key === 'f' || e.key === '0') { flag(cur); return true; }
        if (e.key === '5') { act(); return true; }
      },
      keys: { left: ['Mode: obre'], center: ['Obre'] },
    };
  },
};
