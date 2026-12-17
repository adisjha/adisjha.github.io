#!/usr/bin/env bash
# Compiles the annihilator chess engine to WebAssembly for the site's
# playable board. Requires Emscripten (em++).
#
#   ANNIHILATOR_DIR=/path/to/annihilator engine/build.sh
#
# Defaults to a sibling checkout: ../annihilator
set -euo pipefail

SITE_DIR="$(cd "$(dirname "$0")/.." && pwd)"
ANNI_DIR="${ANNIHILATOR_DIR:-$SITE_DIR/../annihilator}"
OUT_DIR="$SITE_DIR/public/engine"

if [ ! -d "$ANNI_DIR/src" ]; then
  echo "annihilator sources not found at $ANNI_DIR (set ANNIHILATOR_DIR)" >&2
  exit 1
fi

mkdir -p "$OUT_DIR"

# Every engine source except the stdin entry points, which the bridge replaces.
SOURCES=()
while IFS= read -r f; do SOURCES+=("$f"); done < <(
  find "$ANNI_DIR/src/chess" "$ANNI_DIR/src/uci" "$ANNI_DIR/src/search" \
       "$ANNI_DIR/src/eval" -name '*.cpp' ! -name 'uci.cpp' | sort
)

em++ "$SITE_DIR/engine/annihilator_wasm.cpp" "${SOURCES[@]}" \
  -I"$ANNI_DIR/src" \
  -std=c++23 -O3 -DNDEBUG -fno-rtti -flto \
  --embed-file "$ANNI_DIR/data/book.txt@data/book.txt" \
  -sMODULARIZE=1 -sEXPORT_NAME=createAnnihilator \
  -sENVIRONMENT=worker \
  -sALLOW_MEMORY_GROWTH=1 \
  -sEXPORTED_FUNCTIONS=_anni_init,_anni_command,_anni_status,_anni_defences_lose \
  -sEXPORTED_RUNTIME_METHODS=ccall \
  -o "$OUT_DIR/annihilator.js"

echo "built $(du -h "$OUT_DIR/annihilator.wasm" | cut -f1) wasm -> $OUT_DIR"
