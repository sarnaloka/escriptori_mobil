/* Rellotge: hora, data, calendari del mes i cronòmetre. */
export default {
  id: 'rellotge', name: 'Rellotge', version: 1, api: 1,
  desc: 'Hora, data, calendari del mes i cronòmetre.',
  icon: { bg: '#2f6fd6', pal: { a: '#10213f', w: '#ffffff', r: '#e23b2e', g: '#c9d3df' }, px: [
    '................',
    '.....aaaaaa.....',
    '...aawwwwwwaa...',
    '..awwwwawwwwwa..',
    '..awwwwawwwwwa..',
    '.awwwwwawwwwwwa.',
    '.awgwwwawwwwgwa.',
    '.awwwwwaaaaawwa.',
    '.awwwwwwrwwwwwa.',
    '.awwwwwwwrwwwwa.',
    '..awwwwwwwrwwa..',
    '..awwwwgwwwwwa..',
    '...aawwwwwwaa...',
    '.....aaaaaa.....',
    '................',
    '................'] },

  open(h) {
    const { el, fmt } = h;
    let month = new Date(); month.setDate(1);
    const main = {
      title: 'Rellotge',
      render(b) {
        const d = new Date();
        b.append(el('div', { class: 'center', style: 'padding:14px 0 4px' },
          el('div', { style: 'font-size:3.2em;font-weight:700;line-height:1' }, fmt.time(d), el('span', { class: 'dim', style: 'font-size:.4em' }, ':' + fmt.pad2(d.getSeconds()))),
          el('div', { class: 'dim cap' }, fmt.dateLong(d))));
        b.append(el('div', { class: 'hdr center' }, fmt.MESOS[month.getMonth()] + ' ' + month.getFullYear()));
        const cal = el('div', { class: 'cal' }, ...['dl', 'dt', 'dc', 'dj', 'dv', 'ds', 'dg'].map(w => el('div', { class: 'wd' }, w)));
        const first = (month.getDay() + 6) % 7, start = new Date(month); start.setDate(1 - first);
        for (let i = 0; i < 42; i++) {
          const x = new Date(start); x.setDate(start.getDate() + i);
          if (i >= 35 && x.getMonth() !== month.getMonth()) break;
          const today = fmt.ymd(x) === fmt.ymd(d);
          cal.append(el('div', { class: 'd' + (x.getMonth() !== month.getMonth() ? ' out' : '') + (today ? ' today' : '') }, x.getDate()));
        }
        b.append(cal);
      },
      every: [1000, () => h.refresh()],
      onKey(e) {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { month.setMonth(month.getMonth() + (e.key === 'ArrowLeft' ? -1 : 1)); h.refresh(); return true; }
      },
      keys: { left: ['Opcions', () => h.menu('Opcions', [
        { label: 'Cronòmetre', fn: () => h.go(stopwatch(h)) },
        { label: 'Mes anterior', fn: () => { month.setMonth(month.getMonth() - 1); h.refresh(); } },
        { label: 'Mes següent', fn: () => { month.setMonth(month.getMonth() + 1); h.refresh(); } },
        { label: 'Aquest mes', fn: () => { month = new Date(); month.setDate(1); h.refresh(); } }])],
        center: ['Cronòmetre', () => h.go(stopwatch(h))] },
    };
    return main;
  },
};

function stopwatch(h) {
  const { el, fmt } = h;
  const s = h.store.get('sw', { run: false, t0: 0, acc: 0, laps: [] });
  const now = () => s.acc + (s.run ? Date.now() - s.t0 : 0);
  const show = ms => `${fmt.pad2(Math.floor(ms / 60000))}:${fmt.pad2(Math.floor(ms / 1000) % 60)},${Math.floor(ms / 100) % 10}`;
  const save = () => h.store.set('sw', s);
  const toggle = () => { if (s.run) { s.acc += Date.now() - s.t0; s.run = false; } else { s.t0 = Date.now(); s.run = true; } save(); h.refresh(); setK(); };
  const lap = () => { if (s.run) { s.laps.unshift(now()); save(); h.refresh(); } else { s.acc = 0; s.laps = []; save(); h.refresh(); } setK(); };
  const setK = () => h.setKeys({ left: [s.run ? 'Volta' : 'Reinicia', lap], center: [s.run ? 'Atura' : 'Engega', toggle] });
  let big;
  return {
    title: 'Cronòmetre',
    render(b) {
      big = el('div', { class: 'center', style: 'font-size:3em;font-weight:700;padding:20px 0;font-variant-numeric:tabular-nums' }, show(now()));
      b.append(big);
      s.laps.forEach((l, i) => b.append(el('div', { class: 'item' }, el('div', { class: 't' }, el('b', null, 'Volta ' + (s.laps.length - i))), el('div', { class: 'r' }, show(l)))));
      setTimeout(setK);
    },
    every: [100, () => { if (big && s.run) big.textContent = show(now()); }],
    keys: { left: [s.run ? 'Volta' : 'Reinicia', lap], center: [s.run ? 'Atura' : 'Engega', toggle] },
  };
}
