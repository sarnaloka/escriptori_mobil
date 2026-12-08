/* Notícies: titulars de canals RSS i Atom, desats per llegir sense connexió. */
const DEF_FEEDS = ['https://www.vilaweb.cat/feed/'];
const DEF_PROXY = 'https://api.allorigins.win/raw?url=';
export default {
  id: 'noticies', name: 'Notícies', version: 1, api: 1,
  desc: 'Titulars de canals RSS, desats per llegir sense connexió.',
  icon: { bg: '#c23a3a', pal: { a: '#2a0b0b', w: '#ffffff', g: '#9aa3ad', k: '#333333' }, px: [
    '................',
    '..aaaaaaaaaaaa..',
    '..awwwwwwwwwwa..',
    '..awkkkkkkkkwa..',
    '..awwwwwwwwwwa..',
    '..awgggwgggwwa..',
    '..awgggwwwwwwa..',
    '..awgggwgggwwa..',
    '..awwwwwwwwwwa..',
    '..awgggggggwwa..',
    '..awwwwwwwwwwa..',
    '..awgggggwwwwa..',
    '..awwwwwwwwwwa..',
    '..aaaaaaaaaaaa..',
    '................',
    '................'] },

  widget(h) {
    const f = h.store.get('feeds', DEF_FEEDS)[0], d = f && h.store.get('f:' + f);
    return d?.items?.length ? { title: d.items[0].title, sub: d.title } : null;
  },

  open(h) {
    const { el, fmt } = h;
    const feeds = () => h.store.get('feeds', DEF_FEEDS);
    const proxy = () => h.store.get('proxy', DEF_PROXY);
    const readSet = new Set(h.store.get('read', []));
    const markRead = l => { readSet.add(l); h.store.set('read', [...readSet].slice(-500)); };

    async function fetchFeed(url) {
      let txt;
      try { txt = await h.get(url, { type: 'text', timeout: 10000 }); }
      catch (e) { if (!proxy()) throw e; txt = await h.get(proxy() + encodeURIComponent(url), { type: 'text', timeout: 20000 }); }
      const x = new DOMParser().parseFromString(txt, 'text/xml');
      if (x.querySelector('parsererror')) throw new Error('El canal no és RSS vàlid');
      const q = (n, s) => n.getElementsByTagName(s)[0]?.textContent?.trim() || '';
      const atom = !!x.querySelector('feed > entry');
      const items = [...x.querySelectorAll(atom ? 'entry' : 'item')].slice(0, 40).map(n => ({
        title: clean(q(n, 'title')),
        link: atom ? (n.querySelector('link[rel="alternate"]') || n.querySelector('link'))?.getAttribute('href') || '' : q(n, 'link'),
        date: q(n, atom ? 'updated' : 'pubDate') || q(n, 'dc:date') || q(n, 'published'),
        text: text(q(n, 'content:encoded') || q(n, 'content') || q(n, 'description') || q(n, 'summary')).slice(0, 6000),
      }));
      const d = { title: clean(q(x.documentElement, 'title')) || url, items, fetched: Date.now() };
      h.store.set('f:' + url, d);
      return d;
    }
    const when = s => { const d = new Date(s); if (isNaN(d)) return ''; return fmt.ymd(d) === fmt.ymd(new Date()) ? fmt.time(d) : `${d.getDate()}/${d.getMonth() + 1} ${fmt.time(d)}`; };

    const article = (it, src) => ({
      title: src,
      render(b) {
        markRead(it.link);
        b.append(el('div', { class: 'pad' }, el('div', { class: 'big', style: 'font-size:1.25em;line-height:1.25' }, it.title), el('div', { class: 'small dim', style: 'margin:4px 0 8px' }, when(it.date))));
        it.text.split(/\n{2,}/).forEach(p => p.trim() && b.append(el('p', { style: 'margin:0 10px 10px;line-height:1.45;-webkit-user-select:text;user-select:text' }, p.trim())));
        if (it.link) b.append(h.item({ title: 'Obre l\'article sencer', sub: 'Al navegador (cal connexió)', onClick: () => open(it.link, '_blank') }));
      },
      onKey(e) {
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
        const s = document.getElementById('screen');
        if (e.key === 'ArrowDown' && s.scrollTop + s.clientHeight >= s.scrollHeight - 4) return false;
        s.scrollBy(0, e.key === 'ArrowDown' ? 90 : -90); return true;
      },
      keys: { left: it.link ? ['Navegador', () => open(it.link, '_blank')] : null, center: [''] },
    });

    function feedView(url) {
      let busy = false;
      const refresh = async quiet => {
        if (busy) return; busy = true; if (!quiet) h.toast('Actualitzant…', 1200);
        try { await fetchFeed(url); } catch (e) { h.toast('No s\'ha pogut baixar: ' + e.message, 3500); }
        busy = false; h.refresh();
      };
      return {
        title: h.store.get('f:' + url)?.title || 'Notícies',
        render(b) {
          const d = h.store.get('f:' + url);
          if (!d || (navigator.onLine && Date.now() - d.fetched > 20 * 60000)) if (navigator.onLine && !busy) setTimeout(() => refresh(!!d));
          if (!d) { b.append(el('div', { class: 'pad dim' }, navigator.onLine ? 'Baixant…' : 'Sense connexió. Prem Actualitza quan en tinguis.')); return; }
          b.append(el('div', { class: 'small dim', style: 'padding:4px 10px' }, 'Actualitzat ' + when(d.fetched)));
          d.items.forEach(it => {
            const r = h.item({ title: it.title, sub: when(it.date), onClick: () => h.go(article(it, d.title)) });
            if (readSet.has(it.link)) r.style.opacity = .6;
            r.querySelector('b').style.whiteSpace = 'normal';
            b.append(r);
          });
        },
        keys: { left: ['Actualitza', () => refresh()], center: ['Llegeix'] },
      };
    }

    const addFeed = async () => {
      const v = await h.ask('Canal RSS nou', 'https://', { type: 'url', inputmode: 'url' });
      if (!v || !/^https?:\/\/.+\..+/.test(v.trim())) { if (v) h.toast('L\'adreça ha de començar per http:// o https://'); return; }
      const f = feeds(); if (!f.includes(v.trim())) { f.push(v.trim()); h.store.set('feeds', f); }
      h.toast('Afegit. Obre\'l per baixar els titulars.');
    };
    return {
      title: 'Notícies',
      render(b) {
        feeds().forEach(u => { const d = h.store.get('f:' + u); b.append(h.item({ title: d?.title || u.replace(/^https?:\/\//, ''), sub: d ? d.items.length + ' titulars · ' + when(d.fetched) : 'Encara no baixat', onClick: () => h.go(feedView(u)) })); });
        b.append(h.item({ title: '+ Afegeix un canal', onClick: addFeed }));
      },
      keys: { left: ['Opcions', () => h.menu('Notícies', [
        { label: 'Afegeix un canal', fn: addFeed },
        feeds().length && { label: 'Treu un canal', fn: () => h.menu('Treu un canal', feeds().map(u => ({ label: h.store.get('f:' + u)?.title || u, sub: u, fn: () => { h.store.set('feeds', feeds().filter(x => x !== u)); h.store.del('f:' + u); } }))) },
        { label: 'Servidor intermediari', sub: proxy() || 'Cap', fn: async () => { const v = await h.ask('Servidor intermediari (CORS)', proxy(), { label: 'Molts canals no es poden llegir directament des d\'una web. Si falla la lectura directa, es fa a través d\'aquest servei. Deixa-ho buit per no fer-ne servir cap.' }); if (v != null) h.store.set('proxy', v.trim()); } },
      ])], center: ['Obre'] },
    };
  },
};
function clean(s) { const d = document.createElement('textarea'); d.innerHTML = s.replace(/<[^>]*>/g, ''); return d.value.trim(); }
function text(html) {
  const doc = new DOMParser().parseFromString('<div>' + html + '</div>', 'text/html');
  doc.querySelectorAll('script,style,img,figure,iframe').forEach(n => n.remove());
  doc.querySelectorAll('p,br,div,li,h1,h2,h3,h4,blockquote').forEach(n => n.after('\n\n'));
  return (doc.body.textContent || '').replace(/[ \t]+/g, ' ').replace(/\n\s*\n\s*/g, '\n\n').trim();
}
