#!/bin/sh
set -eu
SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
# Use the single build manifest so obsolete assets cannot survive a hand copy.
command -v node >/dev/null 2>&1 || { echo 'Install Node.js to rebuild the bundled game.' >&2; exit 1; }
exec node "$SCRIPT_DIR/../build.mjs"
