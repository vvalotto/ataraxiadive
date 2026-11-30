#!/usr/bin/env bash
# Agrega las páginas de arquitectura al sitio ya construido del manual.
# Uso: ensamblar_sitio.sh <directorio-del-sitio>
# Se conserva la estructura relativa de docs/ para que los enlaces entre páginas funcionen sin cambios.
set -euo pipefail

SITIO="${1:?uso: ensamblar_sitio.sh <directorio-del-sitio>}"
RAIZ="$(cd "$(dirname "$0")/../.." && pwd)"
DESTINO="$SITIO/arquitectura"

mkdir -p "$DESTINO/design"
cp "$RAIZ/docs/design/portada-arquitectura.html" "$DESTINO/index.html"
cp -R "$RAIZ/docs/design/bc" "$DESTINO/design/bc"
cp "$RAIZ/docs/design/mapa-bc-dependencias.html" "$DESTINO/design/"
cp "$RAIZ/docs/grafo_dependencias_3d.html" "$DESTINO/"

echo "Arquitectura ensamblada en $DESTINO"
