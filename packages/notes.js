/* Notes: notes curtes desades al mòbil. */
export default {
  id: 'notes', name: 'Notes', version: 1, api: 1,
  desc: 'Notes curtes desades al mòbil.',
  icon: { bg: '#e8c53a', pal: { a: '#4a3b08', w: '#fffbe0', l: '#9fb4d8', r: '#e23b2e' }, px: [
    '................',
    '...aaaaaaaaaa...',
    '...awwwwwwwwa...',
    '...arwwwwwwwa...',
    '...arlllllllaa..',
    '...arwwwwwwwwa..',
    '...arlllllllla..',
    '...arwwwwwwwwa..',
    '...arlllllwwwa..',
    '...arwwwwwwwwa..',
    '...arllllllwwa..',
    '...arwwwwwwwwa..',
    '...aaaaaaaaaaa..',
    '................',
    '................',
    '................'] },

  widget(h) {
    const n = h.store.get('notes', []);
    return n.length ? { title: 'Notes', sub: n[0].text.split('\n')[0].slice(0, 60) || '(nota buida)' } : null;
  },

  open(h) {
    const { el, fmt } = h;
    const load = () => h.store.get('notes', []);
    const save = n => h.store.set('notes', n);
    const when = t => { const d = new Date(t), now = new Date(); return fmt.ymd(d) === fmt.ymd(now) ? fmt.time(d) : `${d.getDate()}/${d.getMonth() + 1}/${String(d.getFullYear()).slice(2)}`; };

    function editor(id) {
      let ta, gone = false;
      const keep = () => {
        if (gone || !ta) return;
        const notes = load(), text = ta.value.replace(/\s+$/, '');
        const i = notes.findIndex(n => n.id === id);
        if (!text) { if (i >= 0) notes.splice(i, 1); }
        else if (i >= 0) { if (notes[i].text !== text) { notes[i].text = text; notes[i].t = Date.now(); notes.unshift(notes.splice(i, 1)[0]); } }
        else notes.unshift({ id, text, t: Date.now() });
        save(notes);
      };
      return {
        title: id && load().find(n => n.id === id) ? 'Edita la nota' : 'Nota nova',
        render(b) {
          const n = load().find(x => x.id === id);
          ta = el('textarea', { class: 'field f', autofocus: true, placeholder: 'Escriu aquí…', style: 'min-height:calc(100% - 16px);height:60vh' });
          ta.value = n ? n.text : '';
          b.append(ta);
          setTimeout(() => { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); });
        },
        onClose: keep,
        keys: { left: ['Opcions', () => h.menu('Nota', [
          { label: 'Desa i torna', fn: () => h.back() },
          { label: 'Esborra la nota', fn: async () => { if (await h.confirm('Vols esborrar aquesta nota?')) { gone = true; save(load().filter(n => n.id !== id)); h.back(); } } }])],
          center: ['Desa', () => h.back()] },
      };
    }

    return {
      title: 'Notes',
      render(b) {
        const notes = load();
        b.append(h.item({ title: '+ Nota nova', onClick: () => h.go(editor(Date.now().toString(36))) }));
        if (!notes.length) b.append(el('div', { class: 'pad dim' }, 'Encara no tens cap nota.'));
        for (const n of notes) {
          const [first, ...rest] = n.text.split('\n');
          b.append(h.item({ title: first || '(sense títol)', sub: rest.join(' ').trim() || ' ', right: when(n.t), onClick: () => h.go(editor(n.id)) }));
        }
      },
      keys: { left: ['Opcions', () => h.menu('Notes', [
        { label: 'Nota nova', fn: () => h.go(editor(Date.now().toString(36))) },
        { label: 'Esborra totes les notes', fn: async () => { if (await h.confirm('Vols esborrar totes les notes?')) { save([]); h.refresh(); } } }])],
        center: ['Obre'] },
    };
  },
};
