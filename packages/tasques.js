/* Tasques: llista de tasques amb caselles. */
export default {
  id: 'tasques', name: 'Tasques', version: 1, api: 1,
  desc: 'Llista de tasques amb caselles.',
  icon: { bg: '#3aa365', pal: { a: '#0f3320', w: '#ffffff', g: '#2c8a4f', k: '#16602f' }, px: [
    '................',
    '................',
    '..aaaa..........',
    '..awwa.kkkkkkk..',
    '..aaaa..........',
    '........g.......',
    '..aaaa.g........',
    '..awgagkkkkkk...',
    '..aagaa.........',
    '...g............',
    '..aaaa..........',
    '..awwa.kkkkkkkk.',
    '..aaaa..........',
    '................',
    '................',
    '................'] },

  widget(h) {
    const n = h.store.get('tasks', []).filter(t => !t.done).length;
    return n ? { title: 'Tasques', sub: n === 1 ? '1 tasca pendent' : n + ' tasques pendents' } : null;
  },

  open(h) {
    const { el } = h;
    const load = () => h.store.get('tasks', []);
    const save = t => h.store.set('tasks', t);
    const add = async () => {
      const text = await h.ask('Tasca nova', '', { placeholder: 'Què has de fer?' });
      if (text && text.trim()) { const t = load(); t.unshift({ id: Date.now().toString(36), text: text.trim(), done: false }); save(t); }
    };
    const opts = t => h.menu(t.text, [
      { label: t.done ? 'Marca com a pendent' : 'Marca com a feta', fn: () => { const a = load(); const x = a.find(y => y.id === t.id); x.done = !x.done; save(a); h.refresh(); } },
      { label: 'Edita', fn: async () => { const v = await h.ask('Edita la tasca', t.text); if (v && v.trim()) { const a = load(); a.find(y => y.id === t.id).text = v.trim(); save(a); } } },
      { label: 'Esborra', fn: () => { save(load().filter(y => y.id !== t.id)); h.refresh(); } },
    ]);
    let focused = null;
    return {
      title: 'Tasques',
      render(b) {
        const tasks = load();
        const pend = tasks.filter(t => !t.done), done = tasks.filter(t => t.done);
        b.append(h.item({ title: '+ Afegeix una tasca', onClick: add }));
        if (!tasks.length) b.append(el('div', { class: 'pad dim' }, 'No tens cap tasca. Quina tranquil·litat!'));
        const row = t => {
          const it = h.item({ title: t.text, cls: t.done ? 'done' : '', icon: el('span', { class: 'chk' }, t.done ? '✓' : ''),
            onClick: () => { const a = load(); a.find(y => y.id === t.id).done = !t.done; save(a); h.refresh(); } });
          if (t.done) it.querySelector('b').style.cssText = 'text-decoration:line-through;opacity:.6';
          it.addEventListener('focus', () => (focused = t));
          return it;
        };
        pend.forEach(t => b.append(row(t)));
        if (done.length) { b.append(el('div', { class: 'hdr' }, 'Fetes (' + done.length + ')')); done.forEach(t => b.append(row(t))); }
      },
      keys: { left: ['Opcions', () => {
        const t = focused && load().find(y => y.id === focused.id) && document.activeElement?.classList.contains('item') ? focused : null;
        h.menu('Tasques', [
          { label: 'Afegeix una tasca', fn: add },
          t && { label: 'Opcions de «' + t.text.slice(0, 24) + '»', fn: () => opts(t) },
          { label: 'Esborra les fetes', fn: () => { save(load().filter(y => !y.done)); h.refresh(); } }]);
      }], center: ['Marca'] },
    };
  },
};
