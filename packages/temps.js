/* El temps: previsió d'Open-Meteo per a les teves ciutats (cal connexió per actualitzar). */
const P = { y: '#ffc928', o: '#f08a1c', w: '#ffffff', g: '#b9c3cf', d: '#7d8896', b: '#3a8ee6', c: '#bfe6ff', k: '#ffe14a' };
const ICONS = {
  sol: ['................', '.......y........', '...y...y...y....', '....y.....y.....', '......yyy.......', '.....yyyyy......', '.yy.yyyoyyy.yy..', '.....yyyyy......', '......yyy.......', '....y.....y.....', '...y...y...y....', '.......y........', '................', '................', '................', '................'],
  mig: ['................', '...y..y.........', '....yyyy........', '.y.yyyyyy.......', '...yyyyyy.......', '..yyyywwww......', '....ywwwwww.....', '...wwwwwwwwww...', '..wwwwwwwwwwww..', '..wwwwwwwwwwww..', '...gggggggggg...', '................', '................', '................', '................', '................'],
  nuvol: ['................', '................', '......wwww......', '....wwwwwwww....', '...wwwwwwwwww...', '.wwwwwwwwwwwwww.', 'wwwwwwwwwwwwwwww', 'wwwwwwwwwwwwwwww', '.gggggggggggggg.', '................', '................', '................', '................', '................', '................', '................'],
  pluja: ['................', '......gggg......', '....gggggggg....', '...gggggggggg...', '.gggggggggggggg.', 'gggggggggggggggg', '.dddddddddddddd.', '................', '..b...b...b...b.', '.b...b...b...b..', '................', '...b...b...b....', '..b...b...b.....', '................', '................', '................'],
  neu: ['................', '......gggg......', '....gggggggg....', '...gggggggggg...', '.gggggggggggggg.', 'gggggggggggggggg', '.dddddddddddddd.', '................', '..c...c...c...c.', '.ccc.ccc.ccc.ccc', '..c...c...c...c.', '................', '....c...c...c...', '...ccc.ccc.ccc..', '....c...c...c...', '................'],
  tempesta: ['................', '......dddd......', '....dddddddd....', '...dddddddddd...', '.dddddddddddddd.', 'dddddddddddddddd', '.dddddkkddddddd.', '......kk........', '.....kk.........', '....kkkkk.......', '......kk........', '.....kk.........', '....k...........', '................', '................', '................'],
  boira: ['................', '................', '................', '..gggggggggggg..', '................', '.gggggggggggggg.', '................', '..gggggggggggg..', '................', '.gggggggggggggg.', '................', '..gggggggggggg..', '................', '................', '................', '................'],
};
const ic = name => ({ pal: P, px: ICONS[name] });
function wx(code) {
  const t = {
    0: ['Serè', 'sol'], 1: ['Gairebé serè', 'sol'], 2: ['Mig ennuvolat', 'mig'], 3: ['Ennuvolat', 'nuvol'], 45: ['Boira', 'boira'], 48: ['Boira gebradora', 'boira'],
    51: ['Plugim feble', 'pluja'], 53: ['Plugim', 'pluja'], 55: ['Plugim dens', 'pluja'], 56: ['Plugim gelat', 'pluja'], 57: ['Plugim gelat', 'pluja'],
    61: ['Pluja feble', 'pluja'], 63: ['Pluja', 'pluja'], 65: ['Pluja forta', 'pluja'], 66: ['Pluja gelada', 'pluja'], 67: ['Pluja gelada', 'pluja'],
    71: ['Neu feble', 'neu'], 73: ['Neu', 'neu'], 75: ['Neu forta', 'neu'], 77: ['Neu granulada', 'neu'],
    80: ['Ruixats febles', 'pluja'], 81: ['Ruixats', 'pluja'], 82: ['Ruixats forts', 'pluja'], 85: ['Ruixats de neu', 'neu'], 86: ['Ruixats de neu', 'neu'],
    95: ['Tempesta', 'tempesta'], 96: ['Tempesta amb calamarsa', 'tempesta'], 99: ['Tempesta amb calamarsa', 'tempesta'],
  }[code];
  return t || ['—', 'nuvol'];
}
const DEF = [{ name: 'Barcelona', lat: 41.39, lon: 2.17, admin: 'Catalunya' }];
const T = x => Math.round(x) + '°';

export default {
  id: 'temps', name: 'El temps', version: 1, api: 1,
  desc: 'Temps actual, per hores i de 10 dies per a les teves ciutats (cal connexió per actualitzar).',
  icon: { bg: '#2d8fe0', pal: P, px: ICONS.mig },

  widget(h) {
    const c = h.store.get('cities', DEF)[0], d = h.store.get('w:' + c.name);
    if (!d) return { title: 'El temps', sub: c.name + ' · obre-la per baixar la previsió' };
    const [txt, icn] = wx(d.current.weather_code);
    return { title: `${c.name} ${T(d.current.temperature_2m)}`, sub: `${txt} · ${T(d.daily.temperature_2m_min[0])} / ${T(d.daily.temperature_2m_max[0])}`, icon: ic(icn) };
  },

  open(h) {
    const { el, fmt } = h;
    const cities = () => h.store.get('cities', DEF);
    const fetchCity = async c => {
      const u = `https://api.open-meteo.com/v1/forecast?latitude=${c.lat}&longitude=${c.lon}&timezone=auto&forecast_days=10` +
        '&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,wind_direction_10m,is_day' +
        '&hourly=temperature_2m,weather_code,precipitation_probability&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,sunrise,sunset,uv_index_max,wind_speed_10m_max';
      const d = await h.get(u); d.fetched = Date.now(); h.store.set('w:' + c.name, d); return d;
    };
    const addCity = async () => {
      const q = await h.ask('Afegeix una ciutat', '', { placeholder: 'Nom de la ciutat' });
      if (!q || !q.trim()) return;
      let r;
      try { r = await h.get('https://geocoding-api.open-meteo.com/v1/search?count=8&language=ca&name=' + encodeURIComponent(q.trim())); }
      catch (e) { return h.toast('No s\'ha pogut cercar: ' + e.message, 3500); }
      if (!r.results?.length) return h.toast('No s\'ha trobat «' + q + '»');
      h.menu('Tria la ciutat', r.results.map(x => ({ label: x.name, sub: [x.admin1, x.country].filter(Boolean).join(', '),
        fn: () => { const cs = cities(); if (!cs.some(c => c.name === x.name)) { cs.push({ name: x.name, lat: +x.latitude.toFixed(3), lon: +x.longitude.toFixed(3), admin: x.admin1 || x.country }); h.store.set('cities', cs); } h.toast(x.name + ' afegida'); } })));
    };

    function cityView(c) {
      let busy = false;
      const refresh = async quiet => {
        if (busy) return; busy = true; if (!quiet) h.toast('Actualitzant…', 1200);
        try { await fetchCity(c); } catch (e) { h.toast('No s\'ha pogut actualitzar: ' + e.message, 3500); }
        busy = false; h.refresh();
      };
      return {
        title: c.name,
        render(b) {
          const d = h.store.get('w:' + c.name);
          if (!d) {
            b.append(el('div', { class: 'pad' }, navigator.onLine ? 'Baixant la previsió…' : 'No tens la previsió d\'aquesta ciutat. Connecta\'t i prem Actualitza.'));
            if (navigator.onLine && !busy) setTimeout(() => refresh(true));
            return;
          }
          if (navigator.onLine && Date.now() - d.fetched > 30 * 60000 && !busy) setTimeout(() => refresh(true));
          const cur = d.current, [txt, icn] = wx(cur.weather_code);
          b.append(el('div', { class: 'row', style: 'padding:12px 12px 6px' }, h.pix(ic(icn), 56),
            el('div', { class: 'grow' }, el('div', { style: 'font-size:2.6em;font-weight:700;line-height:1' }, T(cur.temperature_2m)), el('div', null, txt)),
            el('div', { class: 'r small dim', style: 'text-align:right' }, `Sensació ${T(cur.apparent_temperature)}`, el('br'), `Humitat ${cur.relative_humidity_2m}%`, el('br'), `Vent ${Math.round(cur.wind_speed_10m)} km/h`)));
          b.append(el('div', { class: 'small dim', style: 'padding:0 12px' }, 'Actualitzat a les ' + fmt.time(new Date(d.fetched)) + (fmt.ymd(new Date(d.fetched)) !== fmt.ymd(new Date()) ? ' del ' + new Date(d.fetched).getDate() + '/' + (new Date(d.fetched).getMonth() + 1) : '')));
          b.append(el('div', { class: 'hdr' }, 'Properes hores'));
          const now = cur.time.slice(0, 13);
          let i0 = d.hourly.time.findIndex(t => t.slice(0, 13) >= now); if (i0 < 0) i0 = 0;
          const strip = el('div', { style: 'display:flex;overflow-x:auto;gap:2px;padding:0 6px 4px' });
          for (let i = i0; i < Math.min(i0 + 24, d.hourly.time.length); i++) {
            const p = d.hourly.precipitation_probability[i];
            strip.append(el('div', { class: 'center small', style: 'min-width:44px;padding:4px 0' }, d.hourly.time[i].slice(11, 13) + 'h', h.pix(ic(wx(d.hourly.weather_code[i])[1]), 24), el('b', null, T(d.hourly.temperature_2m[i])), el('div', { class: 'dim', style: 'font-size:.85em' }, p ? p + '%' : ' ')));
          }
          strip.querySelectorAll('canvas').forEach(x => (x.style.margin = '2px auto'));
          b.append(strip);
          b.append(el('div', { class: 'hdr' }, '10 dies'));
          d.daily.time.forEach((t, i) => {
            const [y, m, dd] = t.split('-').map(Number), day = new Date(y, m - 1, dd, 12);
            const [tx, ii] = wx(d.daily.weather_code[i]), p = d.daily.precipitation_probability_max[i];
            b.append(h.item({ icon: h.pix(ic(ii), 24), title: i === 0 ? 'Avui' : i === 1 ? 'Demà' : fmt.DIES[day.getDay()] + ' ' + dd, sub: tx + (p ? ' · ' + p + '%' : ''),
              right: el('span', null, el('span', { class: 'dim' }, T(d.daily.temperature_2m_min[i]) + ' '), el('b', null, T(d.daily.temperature_2m_max[i]))),
              onClick: () => h.info(fmt.date(day), `${tx}\nMínima ${T(d.daily.temperature_2m_min[i])}, màxima ${T(d.daily.temperature_2m_max[i])}\nProbabilitat de pluja: ${p ?? 0}%\nPrecipitació: ${d.daily.precipitation_sum[i]} mm\nVent màxim: ${Math.round(d.daily.wind_speed_10m_max[i])} km/h\nÍndex UV: ${d.daily.uv_index_max[i] ?? '—'}\nSortida del sol: ${d.daily.sunrise[i].slice(11)}\nPosta: ${d.daily.sunset[i].slice(11)}`) }));
          });
          b.append(el('div', { class: 'pad small dim' }, 'Dades: Open-Meteo.com'));
        },
        keys: { left: ['Actualitza', () => refresh()], center: ['Detalls'] },
      };
    }

    const cs = cities();
    const list = {
      title: 'El temps',
      render(b) {
        cities().forEach((c, i) => {
          const d = h.store.get('w:' + c.name);
          b.append(h.item({ title: c.name, sub: d ? wx(d.current.weather_code)[0] : c.admin || '', icon: d ? h.pix(ic(wx(d.current.weather_code)[1]), 28) : null,
            right: d ? el('b', { style: 'font-size:1.3em' }, T(d.current.temperature_2m)) : '', onClick: () => h.go(cityView(c)) }));
        });
        b.append(h.item({ title: '+ Afegeix una ciutat', onClick: addCity }));
      },
      keys: { left: ['Opcions', () => h.menu('El temps', [
        { label: 'Afegeix una ciutat', fn: addCity },
        cities().length > 1 && { label: 'Treu una ciutat', fn: () => h.menu('Treu una ciutat', cities().map(c => ({ label: c.name, fn: () => { h.store.set('cities', cities().filter(x => x.name !== c.name)); h.store.del('w:' + c.name); } }))) },
        cities().length > 1 && { label: 'Tria la ciutat principal', sub: 'La que surt a la pantalla d\'inici', fn: () => h.menu('Ciutat principal', cities().map(c => ({ label: c.name, fn: () => h.store.set('cities', [c, ...cities().filter(x => x.name !== c.name)]) }))) },
        { label: 'Actualitza-les totes', fn: async () => { for (const c of cities()) { try { await fetchCity(c); } catch (e) { h.toast(c.name + ': ' + e.message); } } h.refresh(); } }])],
        center: ['Obre'] },
    };
    return cs.length === 1 && !h.store.get('multi') ? (h.go(list), cityView(cs[0])) : list;
  },
};
