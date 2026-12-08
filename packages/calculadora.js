/* Calculadora: les quatre operacions, percentatge i decimals (com la del pb_launcher). */
export default {
  id: 'calculadora', name: 'Calculadora', version: 1, api: 1,
  desc: 'Les quatre operacions, percentatge i decimals.',
  icon: { bg: '#e0892b', pal: { a: '#3a2410', w: '#fffaf0', g: '#9ad17a', d: '#2b3a22', o: '#f0a040' }, px: [
    '................',
    '..aaaaaaaaaaaa..',
    '..awwwwwwwwwwa..',
    '..agggggggggga..',
    '..aggdgdgddgga..',
    '..agggggggggga..',
    '..awwwwwwwwwwa..',
    '..awaawaawooa...',
    '..awaawaawooa...',
    '..awwwwwwwwwwa..',
    '..awaawaawooa...',
    '..awaawaawooa...',
    '..awwwwwwwwwwa..',
    '..aaaaaaaaaaaa..',
    '................',
    '................'] },

  open(h) {
    const { el } = h;
    let disp = '0', acc = 0, op = null, fresh = true, err = false;
    const num = () => parseFloat(disp.replace(',', '.'));
    const out = x => {
      if (!isFinite(x) || Math.abs(x) >= 1e15) { err = true; return 'Error'; }
      let s = String(+x.toPrecision(10));
      if (s.includes('e')) s = x.toExponential(6);
      return s.replace('.', ',');
    };
    const apply = () => {
      const b = num();
      if (op === '+') acc += b; else if (op === '−') acc -= b; else if (op === '×') acc *= b;
      else if (op === '÷') { if (b === 0) { err = true; return; } acc /= b; }
      else acc = b;
    };
    function press(k) {
      if (err && k !== 'C') { disp = '0'; acc = 0; op = null; fresh = true; err = false; }
      if (/^[0-9]$/.test(k)) {
        if (fresh) { disp = k; fresh = false; }
        else if (disp.replace(/[-,]/g, '').length < 14) disp = disp === '0' ? k : disp === '-0' ? '-' + k : disp + k;
      } else if (k === ',') { if (fresh) { disp = '0,'; fresh = false; } else if (!disp.includes(',')) disp += ','; }
      else if (k === 'C') { disp = '0'; acc = 0; op = null; fresh = true; err = false; }
      else if (k === 'DEL') { if (!fresh) { disp = disp.slice(0, -1); if (disp === '' || disp === '-') disp = '0'; } }
      else if (k === '±') { disp = disp.startsWith('-') ? disp.slice(1) : disp === '0' ? disp : '-' + disp; }
      else if (k === '%') { disp = out(num() / 100); fresh = true; }
      else if ('+−×÷'.includes(k)) { if (!fresh || op === null) apply(); disp = err ? 'Error' : out(acc); op = k; fresh = true; }
      else if (k === '=') { if (op) { apply(); disp = err ? 'Error' : out(acc); op = null; fresh = true; } }
      paint();
    }
    let dEl, oEl;
    const paint = () => { if (dEl) { dEl.textContent = disp; oEl.textContent = op || ''; } };
    const KEYS = ['C', 'DEL', '%', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', '±', '0', ',', '='];
    const MAP = { '+': '+', '-': '−', '*': '×', x: '×', '/': '÷', '=': '=', '#': '=', ',': ',', '.': ',', '%': '%', Delete: 'C', c: 'C', C: 'C' };
    return {
      title: 'Calculadora',
      render(b) {
        oEl = el('div', { class: 'dim', style: 'font-weight:700;min-width:1em' });
        dEl = el('div', { style: 'flex:1;text-align:right;font-size:2.1em;font-weight:700;overflow:hidden;white-space:nowrap;font-variant-numeric:tabular-nums' });
        b.append(el('div', { class: 'row', style: 'padding:14px 12px 10px;border-bottom:1px solid var(--line)' }, oEl, dEl));
        b.append(el('div', { class: 'keys', style: 'grid-template-columns:repeat(4,1fr)' },
          KEYS.map(k => el('div', { class: 'key f' + ('÷×−+=%'.includes(k) ? ' op' : ''), tabindex: -1, onclick: () => press(k) }, k))));
        paint();
      },
      onKey(e) {
        if (e.target.matches('input')) return;
        if (/^[0-9]$/.test(e.key)) { press(e.key); return true; }
        if (MAP[e.key]) { press(MAP[e.key]); return true; }
        if (e.key === 'Backspace' && !(fresh && disp === '0')) { press('DEL'); return true; }
      },
      keys: { left: ['Esborra', () => press('C')], center: ['Prem'] },
    };
  },
};
