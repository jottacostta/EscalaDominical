#!/usr/bin/env bash
set -euo pipefail
export HOMOLOG_TMP="$(mktemp -d)"
export SUPABASE_EXPERIMENTAL_STACK=1
export SUPABASE_TELEMETRY_DISABLED=1
umask 077
base="$PWD"
npm install --prefix "$HOMOLOG_TMP" --no-audit --no-fund --no-package-lock supabase@3.4.0 pg@8.16.3 deno@2.9.6
cli="$HOMOLOG_TMP/node_modules/.bin/supabase"
mkdir "$HOMOLOG_TMP/escala" "$HOMOLOG_TMP/validade"
trap 'if [[ -n ${edge_pid:-} ]]; then kill "$edge_pid" 2>/dev/null || true; fi; for app in escala validade; do (cd "$HOMOLOG_TMP/$app" && "$cli" stop --no-backup >/dev/null 2>&1) || true; done; rm -rf "$HOMOLOG_TMP"' EXIT
opts=(--runtime native --preparation on-demand -x realtime,storage,studio,mail,analytics,pooler)
(
 cd "$HOMOLOG_TMP/escala"
 "$cli" init
 sed -i 's/"enable_anonymous_sign_ins": false/"enable_anonymous_sign_ins": true/' supabase/config.jsonc
 mkdir supabase/migrations
 cp "$base"/supabase/migrations/*.sql supabase/migrations/
 "$cli" start --runtime native --preparation on-demand -x realtime,storage,studio,mail,analytics,pooler,functions >"$HOMOLOG_TMP/escala-start" 2>&1 || { tail -n 30 "$HOMOLOG_TMP/escala-start"; exit 1; }
 "$cli" status --env >"$HOMOLOG_TMP/escala-env"
)
(
 cd "$HOMOLOG_TMP/validade"
 "$cli" init
 mkdir -p supabase/migrations supabase/functions/codigos-setores
 sed -i '/"edge_runtime": {/i\  "functions": {"codigos-setores": {"enabled": true, "verify_jwt": true}},' supabase/config.jsonc
 sed -n '/^create table if not exists public.perfis (/,/^alter table public.perfis enable row level security;$/p' "$base/.validade-fixture/supabase/schema.sql" >supabase/migrations/20261206000000_perfil_teste.sql
 grep -q 'create table if not exists public.perfis' supabase/migrations/20261206000000_perfil_teste.sql
 echo 'grant all on public.perfis to service_role;' >>supabase/migrations/20261206000000_perfil_teste.sql
 cp "$base/.validade-fixture/supabase/functions/codigos-setores/index.ts" supabase/functions/codigos-setores/original.ts
 cat >supabase/functions/codigos-setores/index.ts <<'TS'
 // A função real é preservada. Somente a conexão para o destino de teste é redirecionada.
 const realFetch = globalThis.fetch;
 globalThis.fetch = (input, init) =>
   input === "https://escala-fixture.supabase.co/rest/v1/rpc/ponte_codigos_validade"
     ? realFetch(Deno.env.get("FIXTURE_ESCALA_URL") + "/rest/v1/rpc/ponte_codigos_validade", init)
     : realFetch(input, init);
 await import("./original.ts");
TS
 node --input-type=module <<'JS'
 import fs from 'node:fs';
 import {randomBytes} from 'node:crypto';
 const home=process.env.HOMOLOG_TMP;
 const text=fs.readFileSync(home+'/escala-env','utf8');
 const c=Object.fromEntries(text.split("\n").map(l=>l.match(/^([A-Z_]+)=["']?(.*?)["']?$/)).filter(Boolean).map(([,k,v])=>[k,v]));
 const url=c.API_URL??c.SUPABASE_URL;
 const key=c.PUBLISHABLE_KEY;
 if(!/^http:\/\/(127\.0\.0\.1|localhost):[0-9]+$/.test(url) || !key?.startsWith('sb_publishable_')) throw new Error('Stack local sem URL ou chave pública esperada: '+Object.keys(c).join(','));
 const h=randomBytes(32).toString('hex');
 fs.writeFileSync(home+'/local-hmac',h);
 fs.writeFileSync('supabase/functions/.env', 'FIXTURE_ESCALA_URL='+url+'\nSETORES_SUPABASE_URL=https://escala-fixture.supabase.co\nSETORES_SUPABASE_PUBLISHABLE_KEY='+key+'\nSETORES_PONTE_HMAC='+h+'\n');
JS
 "$cli" start --runtime native --preparation on-demand -x realtime,storage,studio,mail,analytics,pooler,functions >"$HOMOLOG_TMP/validade-start" 2>&1 || { tail -n 30 "$HOMOLOG_TMP/validade-start"; exit 1; }
 "$cli" status --env >"$HOMOLOG_TMP/validade-env"
 node --input-type=module <<'JS'
 import fs from 'node:fs';
 const t=fs.readFileSync(process.env.HOMOLOG_TMP+'/validade-env','utf8');
 const vals=Object.fromEntries(t.split("\n").map(l=>l.match(/^([A-Z_]+)=["']?(.*?)["']?$/)).filter(Boolean).map(([,k,v])=>[k,v]));
 const url=vals.API_URL??vals.SUPABASE_URL, key=vals.SERVICE_ROLE_KEY??vals.SECRET_KEY;
 if(!/^http:\/\/(127\.0\.0\.1|localhost):[0-9]+$/.test(url) || !key) throw new Error('Ambiente Validade local inválido.');
 fs.appendFileSync('supabase/functions/.env','SUPABASE_URL='+url+'\nSUPABASE_SERVICE_ROLE_KEY='+key+'\n');
JS
 "$HOMOLOG_TMP/node_modules/.bin/deno" run --node-modules-dir=auto --allow-env --allow-net --env-file=supabase/functions/.env supabase/functions/codigos-setores/index.ts >"$HOMOLOG_TMP/functions.log" 2>&1
) &
edge_pid=$!
for attempt in $(seq 1 60); do
 if [[ -s "$HOMOLOG_TMP/validade-env" ]]; then break; fi
 if ! kill -0 "$edge_pid" 2>/dev/null; then wait "$edge_pid"; exit 1; fi
 sleep 1
done
for attempt in $(seq 1 60); do
 url="http://127.0.0.1:8000/functions/v1/codigos-setores"
 if ! kill -0 "$edge_pid" 2>/dev/null; then break; fi
 if [[ -n "$url" ]]; then
   estado="$(curl -s -m 2 -X OPTIONS -o /dev/null -w '%{http_code}' "$url" || true)"
   if [[ "$estado" == '204' ]]; then
     export HOMOLOG_FUNCTION_URL="$url"
     break
   fi
 fi
 sleep 1
done
if [[ -z "${HOMOLOG_FUNCTION_URL:-}" ]]; then
 echo "A Edge Function local não respondeu ao OPTIONS: ${estado:-sem resposta}."
 tail -n 25 "$HOMOLOG_TMP/functions.log" | sed -E 's/(sb_(secret|publishable)_)[a-zA-Z0-9_-]+/\1[local]/g'
 exit 1
fi
cp "$base/testes/homologar-codigos.mjs" "$HOMOLOG_TMP/"
node "$HOMOLOG_TMP/homologar-codigos.mjs" || { tail -30 "$HOMOLOG_TMP/functions.log" | sed -E "s/(sb_(secret|publishable)_)[a-zA-Z0-9_-]+/\1[local]/g"; exit 1; }
