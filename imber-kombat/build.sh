#!/bin/sh
# Arma game.js. Requiere: npm i three@0.188.0 esbuild en alguna carpeta (NM apunta a su node_modules).
cd "$(dirname "$0")" && NODE_PATH="$NM" "$NM/.bin/esbuild" src/main.js --bundle --minify --format=iife --target=es2022,safari16 --outfile=game.js
