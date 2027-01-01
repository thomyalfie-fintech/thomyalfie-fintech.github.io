# Tournament service
- `league.js` rules (pure), `push.js` notifications, `service.js` requests and storage, `worker.js` Cloudflare entry.
- Live at https://imber-league.higgsfield.app/api/state (Higgsfield website `imber-league`). That site holds a copy of these four files and of `../src/keys.js` in `app/src/league/`. After a change here, copy them there and deploy.
- Tests: `NM=<node_modules with http_ece> node --test server/test/*.test.js`. Play it locally at any date: `NM=<node_modules with peer> node server/test/dev.mjs`.
- To move to an own Cloudflare account: `npx wrangler deploy` here, then change `BASE` in `../src/league.js`. The state starts empty.
