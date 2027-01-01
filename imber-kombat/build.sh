#!/bin/sh
# Arma game.js. Requiere: npm i three@0.188.0 esbuild en alguna carpeta (NM apunta a su node_modules).
cd "$(dirname "$0")"
# the version of each model goes in its address, so that a phone never keeps an old one
{ echo '// written by build.sh'; echo 'export const FILES = {'; for f in fighters/*.glb; do n=$(basename "$f" .glb); echo "  $n: '$(md5sum "$f" | cut -c1-8)',"; done; echo '};'; } > src/files.js
NODE_PATH="$NM" "$NM/.bin/esbuild" src/main.js --bundle --minify --format=iife --target=es2022,safari16 --outfile=game.js
for f in game.js style.css tourney.css; do sed -i -E "s#\"$f(\?[0-9a-f]+)?\"#\"$f?$(md5sum $f | cut -c1-8)\"#" index.html; done
