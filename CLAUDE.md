# Escriptori mòbil — guia per a sessions de Claude

Projecte personal: la versió PWA del pb_launcher (Escriptori per a PocketBook) per a mòbils Android senzills,
amb temes a l'estil Bada, Java (S40) i LCD. La propietària parla català: respon-li en català i escriu en català
tot el text de la interfície.

## Regles

- **Sistema base canviat** (`js/sys.js`, `css/sys.css`, `index.html`, `sw.js`): puja `build` a `version.json`, escriu-hi
  les novetats a `notes` i executa `node tools/build.mjs`. Sense pujar la compilació, els mòbils no veuen el canvi.
- **Paquet canviat**: puja'n `version` al mateix fitxer `packages/<id>.js` i executa `node tools/build.mjs`.
- **Interfície `h` canviada de manera incompatible**: puja `API` a `sys.js` i l'`api` dels paquets que la necessitin.
- Cal fer servir tant el tàctil com les tecles. Tot el que es pot tocar porta la classe `f`, perquè les fletxes hi arribin.
  Cada pantalla ha de tenir una sortida amb Enrere.
- Res de colors fixos per a fons i text: fes servir les variables del tema (`--fg`, `--card`, `--sel`…). Prova els tres temes.
- Prova amb `test/e2e.py`: no ha de sortir cap error a la consola. Mira les captures. Les APIs externes s'hi simulen,
  així que digues sempre què no s'ha provat de debò (xarxa real, el mòbil de veritat, el teclat físic).
- Les icones són pròpies, de 16×16 píxels: no copiïs logotips ni icones d'altres sistemes.
- El repositori és públic: no hi posis dades personals.
