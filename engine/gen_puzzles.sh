#!/usr/bin/env bash
# Regenerates src/assets/puzzles.json from annihilator self-play.
#
#   ANNIHILATOR_DIR=/path/to/annihilator engine/gen_puzzles.sh [mate2] [mate3] [max_games]
set -euo pipefail

SITE_DIR="$(cd "$(dirname "$0")/.." && pwd)"
ANNI_DIR="${ANNIHILATOR_DIR:-$SITE_DIR/../annihilator}"
BIN="${TMPDIR:-/tmp}/annihilator_puzzle_gen"

SOURCES=()
while IFS= read -r f; do SOURCES+=("$f"); done < <(
  find "$ANNI_DIR/src/chess" "$ANNI_DIR/src/search" "$ANNI_DIR/src/eval" -name '*.cpp' | sort
)

c++ "$SITE_DIR/engine/puzzle_gen.cpp" "${SOURCES[@]}" \
  -I"$ANNI_DIR/src" -std=c++23 -O3 -DNDEBUG -o "$BIN"

# The engine prints search timing to stderr; keep only the generator's progress lines.
"$BIN" "$@" 2> >(grep '^game' >&2) > "$SITE_DIR/src/assets/puzzles.json"
echo "wrote $(grep -c '"fen"' "$SITE_DIR/src/assets/puzzles.json") puzzles to src/assets/puzzles.json"
