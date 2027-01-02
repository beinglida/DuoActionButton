#!/bin/sh
# build.sh - tests the scripts, then makes the folder "repo": the source that jinsb reads
set -e
cd "$(dirname "$0")"
if command -v node >/dev/null; then node test/actionbutton.js; node test/nethud.js; node test/2nd.js; node test/cliplog.js; node test/camcontrol.js; node test/translate.js; else echo "node is not installed: tests skipped"; fi
python3 tools/make_source.py . -o repo
