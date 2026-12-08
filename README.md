# Escriptori mòbil

Una PWA que porta la idea del [pb_launcher](https://github.com/sarnaloka/pb_launcher) als mòbils Android senzills:
un sistema base petit i apps («paquets») que s'instal·len des d'un catàleg, amb l'aire dels mòbils Bada i Java d'abans.
No és oficial ni té relació amb Samsung, Nokia, Sony Ericsson ni l'AMB.

## Com és

- **Pantalla d'espera** amb rellotge i ginys de les apps (temps, tasques, agenda, notes…).
- **Menú** amb la graella d'apps. Les tecles 1–9 obren l'app d'aquella posició.
- **Tres temes**, canviables des de Configuració o amb la tecla dreta a la pantalla d'espera:
  - **Bada**: el TouchWiz del Wave, amb icones brillants i degradats.
  - **Java**: un Series 40, amb lletra de píxels i el nom de l'app a dalt.
  - **LCD**: una pantalla verda monocroma, com la de la Serp.
- **Tàctil i teclat**: tot es pot fer amb el dit o amb les tecles.
  - Les fletxes mouen la selecció i OK prem el botó del mig.
  - `*` o la tecla esquerra fan l'acció de l'esquerra, i `#` o la tecla dreta, la de la dreta.
  - Enrere o Esborra tornen enrere.
- **Sense connexió**: el sistema i els paquets instal·lats es desen al mòbil. Només cal xarxa per al temps, les notícies,
  les divises i per instal·lar o actualitzar.

Paquets: Rellotge, Calculadora, Notes, Tasques, Agenda, Conversor, El temps, Notícies, Bus AMB, Sudoku, Buscamines i Serp.

## Instal·lació al mòbil

1. Obre l'adreça de GitHub Pages amb el Chrome del mòbil.
2. Al menú del Chrome, tria **Afegeix a la pantalla d'inici** (o **Instal·la l'aplicació**).
3. Obre **Escriptori** i ves a **Paquets** (al menú, o tocant el giny de benvinguda).
4. Prem **Instal·la i actualitza-ho tot**, o tria els paquets un per un.

## Actualitzacions

- **Sistema**: a Configuració › Actualització del sistema, prem *Comprova si hi ha una versió nova*.
  Es llegeix `version.json`; el navegador baixa el sistema nou en segon pla i el reinicia quan ho acceptes.
- **Paquets**: a Paquets, *Actualitza el catàleg* i *Instal·la i actualitza-ho tot*.
  Cada fitxer es comprova amb la mida i el SHA-256 de `packages/index.json` abans de desar-lo.

## Com està organitzat

- `index.html`, `css/sys.css`, `js/sys.js`: sistema base (pila de pantalles, tecles, temes, paquets, Configuració).
- `sw.js`: service worker que desa el sistema per funcionar sense connexió.
- `packages/<id>.js`: un mòdul ES per paquet. `packages/index.json` és el catàleg i `packages/data/` conté les dades grans
  (els horaris del Bus AMB, els mateixos `amb.dat` del pb_launcher).
- `version.json`: compilació, nom i novetats del sistema.
- `tools/build.mjs`: posa la compilació a `sys.js` i `sw.js`, comprova les icones i regenera el catàleg.
- `test/e2e.py`: prova amb Playwright (instal·la tots els paquets i recorre totes les apps, amb tecles i tocs).

## Crear un paquet

Un paquet és un mòdul que exporta per defecte un objecte com aquest:

```js
export default {
  id: 'hola', name: 'Hola', version: 1, api: 1,
  desc: 'Una app d\'exemple.',
  icon: { bg: '#3a7', pal: { a: '#000', w: '#fff' }, px: [ /* 16 cadenes de 16 caràcters; '.' és transparent */ ] },
  widget(h) { return { title: 'Hola', sub: 'Un giny a la pantalla d\'espera' }; },   // opcional
  open(h) {
    return {
      title: 'Hola',
      render(body) { body.append(h.item({ title: 'Prem-me', onClick: () => h.toast('Hola!') })); },
      keys: { left: ['Opcions', () => h.menu('Opcions', [{ label: 'Res', fn: () => {} }])], center: ['Tria'] },
    };
  },
};
```

`h` és la interfície del sistema:
- **Pantalles**: `h.go(vista)`, `h.back()`, `h.refresh()` i `h.setKeys()`.
- **Components**: `h.el` crea elements, i hi ha `h.item`, `h.menu`, `h.ask`, `h.confirm`, `h.info` i `h.toast`.
- **Dades**: `h.store.get/set/del` desa les dades de l'app, `h.get(url)` fa baixades amb temps límit i `h.data(fitxer)`
  llegeix les dades del paquet.
- **Utilitats**: `h.pix(icona)` dibuixa una icona i `h.fmt` formata dates i números en català.

Per publicar-lo:
1. Afegeix-lo a `ORDER` a `tools/build.mjs`.
2. Executa `node tools/build.mjs`.
3. Fes commit i push.

## Proves

```sh
python3 -m http.server 8765 &
python3 test/e2e.py      # captures a /tmp/shots
```

Les lletres Pixelify Sans i VT323 són de llicència SIL OFL (vegeu `fonts/`).
