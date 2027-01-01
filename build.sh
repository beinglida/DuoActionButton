#!/bin/sh
# build.sh - tests the script, then makes the folder "repo": the source that jinsb reads
set -e
cd "$(dirname "$0")"
if command -v node >/dev/null; then node test/test.js; else echo "node is not installed: tests skipped"; fi
python3 tools/make_source.py . -o repo
