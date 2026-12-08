/* Agenda: calendari amb esdeveniments per dia. */
export default {
  id: 'agenda', name: 'Agenda', version: 1, api: 1,
  desc: 'Calendari amb esdeveniments per dia.',
  icon: { bg: '#d9463b', pal: { a: '#3b0f0b', r: '#e8503f', w: '#ffffff', k: '#333333', g: '#c9c9c9' }, px: [
    '................',
    '....a....a......',
    '..aaaaaaaaaaaa..',
    '..arrrrrrrrrra..',
    '..arrrrrrrrrra..',
    '..awwwwwwwwwwa..',
    '..awgwgwgwgwwa..',
    '..awwwwwwwwwwa..',
    '..awgwgwkkkwwa..',
    '..awwwwwkkkwwa..',
    '..awgwgwkkkwwa..',
    '..awwwwwwwwwwa..',
    '..awgwgwgwwwwa..',
    '..aaaaaaaaaaaa..',
    '................',
    '................'] },

  widget(h) {
    const { fmt } = h;
    const ev = h.store.get('ev', []), now = new Date(), today = fmt.ymd(now), hm = fmt.time(now);
    const tom = new Date(now); tom.setDate(tom.getDate() + 1);
    const next = ev.filter(e => e.d > today || (e.d === today && (!e.t || e.t >= hm))).sort(cmp)[0];
    if (!next || next.d > fmt.ymd(tom)) return null;
    return { title: next.text, sub: (next.d === today ? 'Avui' : 'Demà') + (next.t ? ' a les ' + next.t : ', tot el dia') };
  },

  open(h) {
    const { el, fmt } = h;
    let sel = new Date(); sel.setHours(12, 0, 0, 0);
    const load = () => h.store.get('ev', []);
    const save = e => h.store.set('ev', e.sort(cmp));
    const addEv = async day => {
      const text = await h.ask('Esdeveniment nou', '', { label: fmt.dateLong(day), placeholder: 'Què hi ha?' });
      if (!text || !text.trim()) return;
      let t = await h.ask('Hora (opcional)', '', { label: 'Per exemple 9:30. Deixa-ho buit si és tot el dia.', inputmode: 'numeric', placeholder: 'hh:mm' });
      t = normTime(t);
      const e = load(); e.push({ id: Date.now().toString(36), d: fmt.ymd(day), t, text: text.trim() }); save(e);
      h.toast('Desat');
    };
    const dayView = day => ({
      title: fmt.date(day).replace(/^./, c => c.toUpperCase()),
      render(b) {
        const list = load().filter(e => e.d === fmt.ymd(day));
        b.append(h.item({ title: '+ Afegeix un esdeveniment', onClick: () => addEv(day) }));
        if (!list.length) b.append(el('div', { class: 'pad dim' }, 'Res per a aquest dia.'));
        list.forEach(e => b.append(h.item({ title: e.text, sub: e.t || 'Tot el dia', onClick: () => h.menu(e.text, [
          { label: 'Canvia el text', fn: async () => { const v = await h.ask('Text', e.text); if (v && v.trim()) { const a = load(); a.find(x => x.id === e.id).text = v.trim(); save(a); } } },
          { label: 'Canvia l\'hora', sub: e.t || 'Tot el dia', fn: async () => { const v = await h.ask('Hora', e.t, { placeholder: 'hh:mm (buit = tot el dia)', inputmode: 'numeric' }); if (v != null) { const a = load(); a.find(x => x.id === e.id).t = normTime(v); save(a); } } },
          { label: 'Esborra', fn: async () => { if (await h.confirm('Vols esborrar «' + e.text + '»?')) save(load().filter(x => x.id !== e.id)); } },
        ]) })));
      },
      keys: { left: ['Nou', () => addEv(day)], center: ['Tria'] },
    });
    return {
      title: 'Agenda',
      render(b) {
        const ev = load(), has = new Set(ev.map(e => e.d)), today = fmt.ymd(new Date());
        b.append(el('div', { class: 'hdr center' }, fmt.MESOS[sel.getMonth()] + ' ' + sel.getFullYear()));
        const cal = el('div', { class: 'cal' }, ...['dl', 'dt', 'dc', 'dj', 'dv', 'ds', 'dg'].map(w => el('div', { class: 'wd' }, w)));
        const m1 = new Date(sel.getFullYear(), sel.getMonth(), 1, 12), start = new Date(m1); start.setDate(1 - (m1.getDay() + 6) % 7);
        for (let i = 0; i < 42; i++) {
          const x = new Date(start); x.setDate(start.getDate() + i);
          if (i >= 35 && x.getMonth() !== sel.getMonth()) break;
          const k = fmt.ymd(x);
          cal.append(el('div', { class: 'd' + (x.getMonth() !== sel.getMonth() ? ' out' : '') + (k === today ? ' today' : '') + (has.has(k) ? ' has' : '') + (k === fmt.ymd(sel) ? ' on' : '') }, x.getDate()));
        }
        b.append(cal);
        const list = ev.filter(e => e.d === fmt.ymd(sel));
        b.append(el('div', { class: 'hdr' }, fmt.date(sel)));
        if (!list.length) b.append(el('div', { class: 'pad dim small' }, 'Res. Prem OK per afegir-hi alguna cosa.'));
        list.forEach(e => b.append(el('div', { class: 'item' }, el('div', { class: 't' }, el('b', null, e.text), el('span', null, e.t || 'Tot el dia')))));
        cal.querySelectorAll('.d:not(.wd)').forEach((d, i) => d.addEventListener('click', () => {
          const x = new Date(start); x.setDate(start.getDate() + i);
          if (fmt.ymd(x) === fmt.ymd(sel)) h.go(dayView(new Date(x))); else { sel = x; h.refresh(); }
        }));
      },
      onKey(e) {
        const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
        if (step && !e.target.matches('input,textarea')) { sel.setDate(sel.getDate() + step); h.refresh(); return true; }
      },
      keys: { left: ['Opcions', () => h.menu('Agenda', [
        { label: 'Esdeveniment nou', fn: () => addEv(new Date(sel)) },
        { label: 'Avui', fn: () => { sel = new Date(); sel.setHours(12); } },
        { label: 'Mes següent', fn: () => sel.setMonth(sel.getMonth() + 1) },
        { label: 'Mes anterior', fn: () => sel.setMonth(sel.getMonth() - 1) },
        { label: 'Propers esdeveniments', fn: () => h.go(upcoming(h, dayView)) }])],
        center: ['Obre', () => h.go(dayView(new Date(sel)))] },
    };
  },
};
function cmp(a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : (a.t || '') < (b.t || '') ? -1 : 1; }
function normTime(t) {
  const m = String(t || '').trim().match(/^(\d{1,2})(?:[:.h ]?(\d{2}))?$/);
  if (!m || +m[1] > 23 || +(m[2] || 0) > 59) return '';
  return m[1].padStart(2, '0') + ':' + (m[2] || '00');
}
function upcoming(h, dayView) {
  const { fmt } = h;
  return {
    title: 'Propers esdeveniments',
    render(b) {
      const today = fmt.ymd(new Date());
      const list = h.store.get('ev', []).filter(e => e.d >= today).sort(cmp).slice(0, 50);
      if (!list.length) b.append(h.el('div', { class: 'pad dim' }, 'No hi ha res a la vista.'));
      list.forEach(e => { const [y, m, d] = e.d.split('-').map(Number); const day = new Date(y, m - 1, d, 12);
        b.append(h.item({ title: e.text, sub: fmt.date(day) + (e.t ? ', ' + e.t : ''), onClick: () => h.go(dayView(day)) })); });
    },
    keys: { center: ['Obre'] },
  };
}
