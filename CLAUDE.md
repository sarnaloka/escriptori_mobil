# Escriptori mòbil — guia per a sessions de Claude

Projecte personal: la versió PWA del pb_launcher (Escriptori per a PocketBook) per a mòbils Android senzills,
amb temes a l'estil Bada, Java (S40) i LCD. La propietària parla català: respon-li en català i escriu en català
tot el text de la interfície.

## Com es reparteix

- **Gestor** (arrel: `index.html`, `gestor.js`, `sw.js`): és la web de GitHub Pages. Baixa versions del sistema de les
  releases/etiquetes i les desa al mòbil. Ha de canviar molt poc. Si canvies `sw.js`, puja `GESTOR`.
- **Sistema** (`system/`): només arriba als mòbils quan es publica una etiqueta `vX.Y` i ella la instal·la des del gestor.
  Mai no s'actualitza sol: és el que ella vol.
- **Paquets** (`packages/`): van per lliure. El catàleg es llegeix de `main` a raw.githubusercontent.com.

## Regles

- **Sistema canviat** (`system/…`): puja `build` i `name` a `system/version.json` i escriu-hi les novetats a `notes`.
  Executa `node tools/build.mjs`. Per publicar, `sh tools/release.sh`, però només quan ella ho demani.
- **Paquet canviat**: puja'n `version` al mateix fitxer `packages/<id>.js` i executa `node tools/build.mjs`. Amb el push
  a `main` n'hi ha prou.
- **Interfície `h` canviada de manera incompatible**: puja `API` a `sys.js` i l'`api` dels paquets que la necessitin.
- Cal fer servir tant el tàctil com les tecles. Tot el que es pot tocar porta la classe `f`, perquè les fletxes hi arribin.
  Cada pantalla ha de tenir una sortida amb Enrere.
- Res de colors fixos per a fons i text: fes servir les variables del tema (`--fg`, `--card`, `--sel`…). Prova els tres temes.
- Prova amb `test/e2e.py`: no ha de sortir cap error a la consola. Mira les captures. Les APIs externes s'hi simulen,
  així que digues sempre què no s'ha provat de debò (xarxa real, el mòbil de veritat, el teclat físic).
- Les icones de les apps són pròpies, de 16×16 píxels: no copiïs logotips ni icones d'altres sistemes. L'única excepció són
  les icones de la barra d'estat del tema Gingerbread (`system/img/gb/`), que són de l'AOSP (Apache 2.0) i porten l'avís de
  llicència. No hi posis gràfics de fabricants (Sony, Samsung, Nokia…): el tema Xperia es fa amb gràfics propis.
- El repositori és públic: no hi posis dades personals.
