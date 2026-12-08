/* Conversor: longitud, pes, volum, temperatura, velocitat i divises (tipus del BCE via Frankfurter). */
const L = (n, f) => ({ n, to: x => x * f, from: x => x / f });
const CATS = [
  { n: 'Longitud', u: [L('km', 1000), L('m', 1), L('cm', .01), L('mm', .001), L('milles', 1609.344), L('milles nàutiques', 1852), L('iardes', .9144), L('peus', .3048), L('polzades', .0254)] },
  { n: 'Pes', u: [L('kg', 1), L('g', .001), L('mg', 1e-6), L('tones', 1000), L('lliures', .45359237), L('unces', .028349523125)] },
  { n: 'Volum', u: [L('l', 1), L('ml', .001), L('m³', 1000), L('galons EUA', 3.785411784), L('unces líq.', .0295735295625), L('tasses', .2365882365)] },
  { n: 'Temperatura', u: [{ n: '°C', to: x => x, from: x => x }, { n: '°F', to: x => (x - 32) * 5 / 9, from: x => x * 9 / 5 + 32 }, { n: 'K', to: x => x - 273.15, from: x => x + 273.15 }] },
  { n: 'Velocitat', u: [L('km/h', 1 / 3.6), L('m/s', 1), L('mph', .44704), L('nusos', 1852 / 3600)] },
  { n: 'Superfície', u: [L('m²', 1), L('km²', 1e6), L('hectàrees', 1e4), L('peus²', .09290304), L('acres', 4046.8564224)] },
  { n: 'Divises', fx: true },
];
const FX_NAMES = { EUR: 'Euro', USD: 'Dòlar EUA', GBP: 'Lliura', CHF: 'Franc suís', JPY: 'Ien', CNY: 'Iuan', CAD: 'Dòlar canadenc', AUD: 'Dòlar australià', MXN: 'Peso mexicà', BRL: 'Real', SEK: 'Corona sueca', NOK: 'Corona noruega', DKK: 'Corona danesa', PLN: 'Zloty', CZK: 'Corona txeca', HUF: 'Fòrint', RON: 'Leu', TRY: 'Lira turca', INR: 'Rupia índia', KRW: 'Won', MAD: 'Dírham' };

export default {
  id: 'conversor', name: 'Conversor', version: 1, api: 1,
  desc: 'Longitud, pes, volum, temperatura, velocitat, superfície i divises.',
  icon: { bg: '#7a4fd0', pal: { a: '#24124a', w: '#ffffff', y: '#ffd34a' }, px: [
    '................',
    '................',
    '..........a.....',
    '..........aa....',
    '..waaaaaaaaaa...',
    '..waaaaaaaaaaa..',
    '..waaaaaaaaaa...',
    '..........aa....',
    '.....y....a.....',
    '....yy..........',
    '...yyyyyyyyyyw..',
    '..yyyyyyyyyyyw..',
    '...yyyyyyyyyyw..',
    '....yy..........',
    '.....y..........',
    '................'] },

  open(h) {
    const { el, fmt } = h;
    return {
      title: 'Conversor',
      render(b) { CATS.forEach((c, i) => b.append(h.item({ title: c.n, sub: c.fx ? fxSub(h) : c.u.slice(0, 4).map(u => u.n).join(', ') + '…', onClick: () => h.go(c.fx ? fxView(h) : conv(h, c, i)) }))); },
      keys: { center: ['Obre'] },
    };
  },
};

function fxSub(h) { const r = h.store.get('fx'); return r ? 'Tipus del ' + r.date.split('-').reverse().join('/') : 'Cal connexió la primera vegada'; }

/* Una categoria: escrius un valor a la unitat triada i es veuen totes les altres. */
function conv(h, cat, ci, fx) {
  const { el, fmt } = h;
  const st = h.store.get('c' + ci, { u: 0, v: '1' });
  let inp, rows = [];
  const units = cat.u;
  const parse = s => parseFloat(String(s).replace(/\s/g, '').replace(',', '.'));
  const update = () => {
    const x = parse(inp.value), base = units[st.u].to(x);
    rows.forEach((r, i) => { r.textContent = isFinite(x) ? fmt.num(units[i].from(base), Math.abs(units[i].from(base)) < 1 ? 6 : 3) : '—'; });
    st.v = inp.value; h.store.set('c' + ci, st);
  };
  return {
    title: cat.n,
    render(b) {
      b.append(el('div', { class: 'label' }, 'Valor en ' + units[st.u].n + (fx ? ' — ' + (FX_NAMES[units[st.u].n] || '') : '')));
      inp = el('input', { class: 'field f', inputmode: 'decimal', value: st.v, oninput: update });
      b.append(inp);
      if (fx) b.append(el('div', { class: 'pad small dim' }, fx));
      b.append(el('div', { class: 'hdr' }, 'Equival a (toca una unitat per escriure-hi)'));
      rows = units.map((u, i) => {
        const val = el('span');
        b.append(h.item({ title: u.n, sub: fx ? FX_NAMES[u.n] || '' : null, right: val, cls: i === st.u ? 'cur' : '', onClick: () => {
          const x = parse(inp.value); const v = isFinite(x) ? units[i].from(units[st.u].to(x)) : 1;
          st.u = i; st.v = isFinite(v) ? String(+v.toPrecision(8)).replace('.', ',') : '1'; h.store.set('c' + ci, st); h.refresh();
        } }));
        return val;
      });
      update();
    },
    keys: { center: ['Tria'] },
  };
}

function fxView(h) {
  const r = h.store.get('fx');
  const load = async () => {
    h.toast('Baixant els tipus de canvi…');
    try {
      let j;
      try { j = await h.get('https://api.frankfurter.dev/v1/latest?base=EUR'); }
      catch { j = await h.get('https://api.frankfurter.app/latest?from=EUR'); }
      h.store.set('fx', { date: j.date, rates: Object.assign({ EUR: 1 }, j.rates) });
      h.toast('Tipus del ' + j.date.split('-').reverse().join('/'));
      h.back(); h.go(fxView(h));
    } catch (e) { h.toast('No s\'han pogut baixar: ' + e.message, 3500); }
  };
  if (!r) {
    return { title: 'Divises', render(b) {
      b.append(h.el('div', { class: 'pad' }, 'Encara no tens els tipus de canvi. Connecta\'t i baixa\'ls: després funcionarà sense connexió.'));
      b.append(h.item({ title: 'Baixa els tipus de canvi', onClick: load }));
    }, keys: { center: ['Tria'] } };
  }
  const order = Object.keys(FX_NAMES).filter(c => r.rates[c]).concat(Object.keys(r.rates).filter(c => !FX_NAMES[c]).sort());
  const cat = { n: 'Divises', u: order.map(c => ({ n: c, to: x => x / r.rates[c], from: x => x * r.rates[c] })) };
  const v = conv(h, cat, 'fx', `Tipus del BCE del ${r.date.split('-').reverse().join('/')} (Frankfurter).`);
  v.keys = { left: ['Actualitza', load], center: ['Tria'] };
  return v;
}
