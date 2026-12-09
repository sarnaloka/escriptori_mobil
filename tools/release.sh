#!/bin/sh
# Publica una versió nova del sistema com a etiqueta (i release, si hi ha el gh amb permisos).
# Abans: puja "build" i "name" a system/version.json i escriu-hi les novetats a "notes".
# Ús: sh tools/release.sh
set -e
cd "$(dirname "$0")/.."
node tools/build.mjs >/dev/null
name=$(node -p "JSON.parse(require('fs').readFileSync('system/version.json','utf8')).name")
notes=$(node -p "JSON.parse(require('fs').readFileSync('system/version.json','utf8')).notes")
tag="v$name"
if git rev-parse -q --verify "refs/tags/$tag" >/dev/null; then echo "L'etiqueta $tag ja existeix: puja \"name\" a system/version.json."; exit 1; fi
if ! git diff --quiet || ! git diff --cached --quiet; then
  git add -A && git commit -q -m "Sistema $name" && echo "Commit fet: Sistema $name"
fi
git push -q origin HEAD:main
if git tag -a "$tag" -m "Escriptori $name" -m "$notes" && git push -q origin "$tag" 2>/dev/null; then
  echo "Etiqueta $tag publicada. El gestor ja la veu."
  if command -v gh >/dev/null && gh release create "$tag" --title "Escriptori $name" --notes "$notes" >/dev/null 2>&1; then
    echo "Release creada: https://github.com/sarnaloka/escriptori_mobil/releases/tag/$tag"
  else
    echo "Per afegir-hi títol i notes: https://github.com/sarnaloka/escriptori_mobil/releases/new?tag=$tag"
  fi
else
  git tag -d "$tag" >/dev/null 2>&1 || true
  echo "No s'ha pogut pujar l'etiqueta. Crea la release des del web (crearà l'etiqueta sobre main):"
  echo "  https://github.com/sarnaloka/escriptori_mobil/releases/new?tag=$tag&target=main&title=Escriptori%20$name"
  echo "  Notes: $notes"
fi
