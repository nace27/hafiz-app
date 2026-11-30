#!/usr/bin/env bash
# Veröffentlichen: testen, bauen und dist/ als Zweig gh-pages nach GitHub schieben.
# Aufruf: bash scripts/deploy.sh
set -euo pipefail
cd "$(dirname "$0")/.."
npm test
npm run build
touch dist/.nojekyll
TMP=$(mktemp -d)
cp -R dist/. "$TMP"
cd "$TMP"
git init -q -b gh-pages
git add -A
git commit -q -m "Veröffentlichung $(date +%Y-%m-%d\ %H:%M)"
git push -q -f "$(cd - >/dev/null && git remote get-url origin)" gh-pages
cd - >/dev/null
rm -rf "$TMP"
echo "Veröffentlicht: https://nace27.github.io/hafiz-app/"
