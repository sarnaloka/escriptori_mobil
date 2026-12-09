# Escriptori mòbil

Una PWA que porta la idea del [pb_launcher](https://github.com/sarnaloka/pb_launcher) als mòbils Android senzills:
un sistema base petit i apps («paquets») que s'instal·len des d'un catàleg, amb l'aire dels mòbils Bada i Java d'abans.
No és oficial ni té relació amb Samsung, Nokia, Sony Ericsson ni l'AMB.

## Com és

- **Pantalla d'espera** amb rellotge i ginys de les apps (temps, tasques, agenda, notes…).
- **Menú** amb la graella d'apps. Les tecles 1–9 obren l'app d'aquella posició.
- **Cinc temes**, canviables des de Configuració o amb la tecla dreta a la pantalla d'espera:
  - **Bada**: el TouchWiz del Wave, amb icones brillants, pantalles que llisquen i menús que pugen des de baix.
  - **Gingerbread**: l'Android 2.3, amb fons negre, selecció taronja i diàlegs al centre. La barra d'estat porta les icones
    originals de l'AOSP (vegeu `system/img/gb/LLEGEIX.txt`).
  - **Xperia 2011**: negre amb reflexos blaus i selecció platejada (gràfics propis).
  - **Java**: un Series 40, amb lletra de píxels, el nom de l'app a dalt i transicions a batzegades.
  - **LCD**: una pantalla verda monocroma, com la de la Serp, amb l'efecte fantasma del cristall líquid.
  Les animacions es poden treure a Configuració.
- **Tàctil i teclat**: tot es pot fer amb el dit o amb les tecles.
  - Les fletxes mouen la selecció i OK prem el botó del mig.
  - `*` o la tecla esquerra fan l'acció de l'esquerra, i `#` o la tecla dreta, la de la dreta.
  - Enrere o Esborra tornen enrere.
- **Sense connexió**: el sistema i els paquets instal·lats es desen al mòbil. Només cal xarxa per al temps, les notícies,
  les divises i per instal·lar o actualitzar.

Paquets: Rellotge, Calculadora, Notes, Tasques, Agenda, Conversor, El temps, Notícies, Bus AMB, Sudoku, Buscamines i Serp.

## Com funciona: gestor, releases i paquets

- **Gestor** (la web de GitHub Pages, `index.html` + `gestor.js` + `sw.js`):
  - Llista les versions publicades (releases i etiquetes del GitHub) i baixa la que triïs.
  - Comprova la mida i el SHA-256 de cada fitxer i la desa al mòbil. En guarda les tres últimes per poder tornar enrere.
  - Un cop hi ha una versió desada, l'adreça obre directament l'Escriptori, sense connexió.
  - **Res no s'actualitza sol.**
- **Sistema** (`system/`): cada etiqueta `vX.Y` és una versió. El gestor en baixa els fitxers de `raw.githubusercontent.com`
  (les adjuntes de les releases no es poden baixar des d'una web per culpa del CORS). La llista de fitxers és a
  `system/manifest.json`.
- **Paquets** (`packages/`): van per lliure, com al pb_launcher. L'Escriptori llegeix el catàleg de la branca `main`
  (Paquets › *Actualitza el catàleg*), així que un paquet nou o actualitzat arriba només fent push a `main`.
  El GitHub pot trigar uns 5 minuts a servir el catàleg nou.
- Les teves dades (notes, tasques, configuració…) són al mòbil i es mantenen quan canvies de versió.

## Instal·lació al mòbil

1. Obre https://sarnaloka.github.io/escriptori_mobil/ amb el Chrome del mòbil.
2. Al menú del Chrome, tria **Afegeix a la pantalla d'inici** (o **Instal·la l'aplicació**).
3. Al gestor, prem la versió marcada «nova»: es baixa i es desa. Després, **Obre l'Escriptori**.
4. A l'Escriptori, ves a **Paquets** i prem **Instal·la i actualitza-ho tot**.

## Publicar una versió nova del sistema

1. Fes els canvis a `system/` i prova'ls (vegeu Proves).
2. A `system/version.json`, puja `build` i `name` (per exemple `1.1`) i escriu les novetats a `notes`.
3. Executa `sh tools/release.sh`. Fa el commit, crea l'etiqueta `v1.1` i la puja. Si el `gh` té permisos, també crea la release.
   Si no, et dona l'enllaç per crear-la des del web amb aquesta etiqueta. El gestor veu tant les releases com les etiquetes.
4. Al mòbil: Configuració › Versió del sistema › *Comprova si hi ha una versió nova*, o obre el gestor i instal·la-la.

## Com està organitzat

- `index.html`, `gestor.js`, `sw.js`, `manifest.webmanifest`, `icons/`: el gestor. Canvia molt poc. Si canvia `sw.js`,
  puja `GESTOR`.
- `system/`: l'Escriptori: `index.html`, `css/sys.css`, `js/sys.js` (pila de pantalles, tecles, temes, paquets,
  Configuració) i les lletres. `system/version.json`: compilació, nom i novetats.
- `packages/<id>.js`: un mòdul ES per paquet. `packages/index.json` és el catàleg i `packages/data/` conté les dades grans
  (els horaris del Bus AMB, el mateix `amb.dat` del pb_launcher).
- `tools/build.mjs`: posa la compilació a `sys.js` i genera `system/manifest.json` i `packages/index.json`.
- `tools/release.sh`: publica una versió del sistema.
- `test/e2e.py`: prova amb Playwright. Instal·la des del gestor i després tots els paquets, recorre totes les apps
  amb tecles i tocs, i prova una actualització i la tornada enrere.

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
3. Fes commit i push a `main`. Els paquets no necessiten release.

## Proves

```sh
python3 -m http.server 8765 &
python3 test/e2e.py      # captures a /tmp/shots; el GitHub se simula amb els fitxers locals
```

Les lletres Pixelify Sans, VT323 i Open Sans són de llicència SIL OFL (vegeu `system/fonts/`).
Les icones de la barra d'estat del tema Gingerbread són de l'Android Open Source Project (Apache 2.0, vegeu `system/img/gb/`).
