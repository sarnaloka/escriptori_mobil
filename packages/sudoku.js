/* Sudoku: partides amb solució única que es desen soles. Tecles 1–9 per escriure, 0 o Esborra per buidar. */
export default {
  id: 'sudoku', name: 'Sudoku', version: 1, api: 1,
  desc: 'Partides amb solució única que es desen soles. Es juga amb les tecles numèriques.',
  icon: { bg: '#3d7fb8', pal: { a: '#0e2a44', w: '#ffffff', b: '#2a6fd0', r: '#d9463b' }, px: [
    '................',
    '.aaaaaaaaaaaaaa.',
    '.awwwawwwwawwwa.',
    '.awbwawwwwawrwa.',
    '.awwwawwbwawwwa.',
    '.aaaaaaaaaaaaaa.',
    '.awwwawwwwawwwa.',
    '.awwwawrwwawwwa.',
    '.awwbawwwwawwba.',
    '.aaaaaaaaaaaaaa.',
    '.awwwawwwwawwwa.',
    '.awrwawwwbawwwa.',
    '.awwwawwwwawwwa.',
    '.aaaaaaaaaaaaaa.',
    '................',
    '................'] },

  widget(h) { const g = h.store.get('game'); return g && !g.won ? { title: 'Sudoku', sub: 'Partida a mitges · ' + g.cells.filter((c, i) => c && !g.given[i]).length + ' caselles fetes' } : null; },

  open(h) {
    const { el } = h;
    let g = h.store.get('game');
    let cur = g?.cur ?? 40;
    const save = () => { g.cur = cur; h.store.set('game', g); };
    const newGame = level => {
      h.toast('Preparant el taulell…', 1200);
      setTimeout(() => {
        const { puzzle, sol } = make([30, 40, 50][level]);
        g = { cells: puzzle.slice(), given: puzzle.map(Boolean), sol, level, t: Date.now(), won: false };
        cur = g.cells.indexOf(0); save(); h.refresh();
      }, 30);
    };
    const set = v => {
      if (!g || g.won || g.given[cur]) return;
      g.cells[cur] = v;
      if (g.cells.every((c, i) => c === g.sol[i])) { g.won = true; const m = Math.round((Date.now() - g.t) / 60000); h.toast('Resolt! 🎉 ' + (m ? 'En ' + m + ' min' : ''), 4000); }
      save(); paint();
    };
    let cellsEl = [];
    function paint() {
      const v = g.cells[cur], r0 = Math.floor(cur / 9), c0 = cur % 9;
      cellsEl.forEach((c, i) => {
        const r = Math.floor(i / 9), k = i % 9, x = g.cells[i];
        const same = (r === r0 || k === c0 || (Math.floor(r / 3) === Math.floor(r0 / 3) && Math.floor(k / 3) === Math.floor(c0 / 3)));
        const bad = x && !g.given[i] && conflict(g.cells, i);
        c.className = 'cell' + (g.given[i] ? ' given' : x ? ' user' : '') + (bad ? ' bad' : '') + (i === cur ? ' cur' : same || (v && x === v) ? ' hl' : '');
        c.textContent = x || '';
      });
    }
    const levels = () => h.menu('Partida nova', ['Fàcil', 'Mitjana', 'Difícil'].map((n, i) => ({ label: n, fn: () => newGame(i) })));
    return {
      title: 'Sudoku',
      render(b) {
        if (!g) { b.append(el('div', { class: 'pad' }, 'Tria la dificultat per començar.')); ['Fàcil', 'Mitjana', 'Difícil'].forEach((n, i) => b.append(h.item({ title: n, onClick: () => newGame(i) }))); return; }
        const board = el('div', { class: 'board', style: 'grid-template-columns:repeat(9,1fr)' });
        cellsEl = g.cells.map((_, i) => {
          const r = Math.floor(i / 9), k = i % 9;
          const c = el('div', { class: 'cell', style: `${k % 3 === 2 && k < 8 ? 'border-right:2px solid var(--fg);' : ''}${r % 3 === 2 && r < 8 ? 'border-bottom:2px solid var(--fg);' : ''}`, onclick: () => { cur = i; save(); paint(); } });
          board.append(c); return c;
        });
        b.append(board);
        const pad = el('div', { class: 'keys', style: 'grid-template-columns:repeat(5,1fr);padding:0 8px' });
        [1, 2, 3, 4, 5, 6, 7, 8, 9, '⌫'].forEach(n => pad.append(el('div', { class: 'key', style: 'min-height:34px', onclick: () => set(n === '⌫' ? 0 : n) }, n)));
        b.append(pad);
        if (g.won) b.append(el('div', { class: 'pad center' }, el('b', null, 'Resolt! Prem Opcions per jugar-ne una altra.')));
        paint();
      },
      onKey(e) {
        if (!g) return;
        const mv = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -9, ArrowDown: 9, 4: -1, 6: 1, 2: -9, 8: 9 }[e.key];
        if (/^[1-9]$/.test(e.key) && !e.altKey) { set(+e.key); return true; }
        if (e.key === '0' || e.key === 'Delete' || (e.key === 'Backspace' && g.cells[cur] && !g.given[cur])) { set(0); return true; }
        if (mv && e.key.startsWith('Arrow')) { cur = (cur + mv + 81) % 81; save(); paint(); return true; }
      },
      keys: { left: ['Opcions', () => h.menu('Sudoku', [
        { label: 'Partida nova', fn: levels },
        g && !g.won && { label: 'Mostra una pista', sub: 'Omple la casella seleccionada', fn: () => { if (!g.given[cur]) { g.cells[cur] = g.sol[cur]; set(g.sol[cur]); } } },
        g && { label: 'Comprova', fn: () => { const n = g.cells.filter((c, i) => c && c !== g.sol[i]).length; h.toast(n ? n + (n === 1 ? ' casella no és' : ' caselles no són') + ' correcta' + (n === 1 ? '' : 's') : 'De moment tot és correcte'); } },
        { label: 'Com es juga', fn: () => h.info('Sudoku', 'Omple cada fila, columna i quadre de 3×3 amb els números de l\'1 al 9.\n\nFletxes: mou la casella.\nTecles 1–9: escriu el número.\n0 o Esborra: buida la casella.\nAmb el dit: toca una casella i després un número de sota.') }])],
        center: [''] },
    };
  },
};

function conflict(c, i) {
  const r = Math.floor(i / 9), k = i % 9, v = c[i];
  for (let j = 0; j < 9; j++) {
    if (j !== k && c[r * 9 + j] === v) return true;
    if (j !== r && c[j * 9 + k] === v) return true;
    const rr = Math.floor(r / 3) * 3 + Math.floor(j / 3), kk = Math.floor(k / 3) * 3 + j % 3;
    if ((rr !== r || kk !== k) && c[rr * 9 + kk] === v) return true;
  }
  return false;
}
function ok(c, i, v) {
  const r = Math.floor(i / 9), k = i % 9, br = r - r % 3, bk = k - k % 3;
  for (let j = 0; j < 9; j++) if (c[r * 9 + j] === v || c[j * 9 + k] === v || c[(br + Math.floor(j / 3)) * 9 + bk + j % 3] === v) return false;
  return true;
}
function solve(c, limit, rnd) {   // retorna el nombre de solucions (fins a limit); omple c amb la primera si rnd
  let best = -1, bn = 10;
  for (let i = 0; i < 81; i++) if (!c[i]) { let n = 0; for (let v = 1; v <= 9; v++) if (ok(c, i, v)) n++; if (n < bn) { bn = n; best = i; if (n < 2) break; } }
  if (best < 0) return 1;
  let count = 0;
  const vs = [1, 2, 3, 4, 5, 6, 7, 8, 9]; if (rnd) vs.sort(() => Math.random() - .5);
  for (const v of vs) {
    if (!ok(c, best, v)) continue;
    c[best] = v;
    count += solve(c, limit - count, rnd);
    if (rnd && count) return count;
    c[best] = 0;
    if (count >= limit) break;
  }
  return count;
}
function make(holes) {
  const sol = Array(81).fill(0); solve(sol, 1, true);
  const p = sol.slice(), order = [...Array(81).keys()].sort(() => Math.random() - .5);
  let removed = 0;
  for (const i of order) {
    if (removed >= holes) break;
    const keep = p[i]; p[i] = 0;
    if (solve(p.slice(), 2, false) !== 1) p[i] = keep; else removed++;
  }
  return { puzzle: p, sol };
}
