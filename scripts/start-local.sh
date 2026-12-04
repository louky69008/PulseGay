#!/bin/bash
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
node_bin="$(command -v node)"
web_port="${PULSEGAY_WEB_PORT:-5216}"
api_port="${PULSEGAY_API_PORT:-5217}"
for port in "$web_port" "$api_port"; do
  if ! [[ "$port" =~ ^[0-9]{1,5}$ ]] || (( 10#$port < 1024 || 10#$port > 65535 )); then
    echo "Port invalide : $port" >&2; exit 1
  fi
  if lsof -nP -iTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1; then
    echo "Le port $port est déjà utilisé." >&2; exit 1
  fi
done
if [[ "$web_port" == "$api_port" ]]; then echo "Choisis deux ports distincts." >&2; exit 1; fi
if [[ ! -x "$root/artifacts/pulsegay/node_modules/.bin/vite" || ! -d "$root/artifacts/api-server/node_modules" ]]; then
  echo 'Installe les dépendances indiquées dans README.md avant de démarrer.' >&2; exit 1
fi

url="http://127.0.0.1:$web_port"
local_data="$root/artifacts/api-server/.data"
session_secret="$("$node_bin" - "$local_data" <<'NODE'
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const dir = process.argv[2];
fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
const file = path.join(dir, "local-session-key");
try { fs.writeFileSync(file, crypto.randomBytes(32).toString("hex"), { flag: "wx", mode: 0o600 }); }
catch (error) { if (error.code !== "EEXIST") throw error; }
const mode = fs.lstatSync(file);
if (!mode.isFile() || (mode.mode & 0o077)) throw Error("Clé locale mal protégée.");
const key = fs.readFileSync(file, "utf8").trim();
if (!/^[0-9a-f]{64}$/.test(key)) throw Error("Clé locale invalide.");
process.stdout.write(key);
NODE
)"
owner_email="${PULSEGAY_LOCAL_OWNER_EMAIL:-}"
if [[ -z "$owner_email" && -f "$local_data/local-owner-email" ]]; then
  owner_email="$(<"$local_data/local-owner-email")"
fi
if [[ -n "$owner_email" && ! "$owner_email" =~ ^[A-Za-z0-9._+%-]+@[A-Za-z0-9.-]+\.test$ ]]; then
  echo 'Le compte d’aperçu local doit utiliser une adresse fictive en .test.' >&2; exit 1
fi
api_pid=''
web_pid=''
stop() {
  [[ -z "$api_pid" ]] || kill "$api_pid" 2>/dev/null || true
  [[ -z "$web_pid" ]] || kill "$web_pid" 2>/dev/null || true
}
trap stop EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
api="$root/artifacts/api-server"
web="$root/artifacts/pulsegay"

(cd "$api"; "$node_bin" build.mjs)
(cd "$web"; PORT="$web_port" BASE_PATH=/ ./node_modules/.bin/vite build --config vite.config.ts)
(cd "$api"; exec env -i PATH="$PATH" HOME="$HOME" NODE_ENV=development HOST=127.0.0.1 PORT="$api_port" \
  PULSEGAY_PUBLIC_URL="$url" PULSEGAY_OWNER_EMAIL="$owner_email" \
  PULSEGAY_SESSION_SECRET="$session_secret" "$node_bin" --enable-source-maps ./dist/index.mjs) &
api_pid=$!
(cd "$web"; exec env -i PATH="$PATH" HOME="$HOME" PORT="$web_port" BASE_PATH=/ \
  PULSEGAY_LOCAL_API="http://127.0.0.1:$api_port" ./node_modules/.bin/vite preview --config vite.config.ts --host 127.0.0.1) &
web_pid=$!

for attempt in {1..20}; do
  kill -0 "$api_pid" "$web_pid" 2>/dev/null || { echo "Le démarrage a échoué." >&2; exit 1; }
  if curl --silent --fail --max-time 1 "$url/api/page-context" | "$node_bin" -e 'const d=JSON.parse(require("node:fs").readFileSync(0,"utf8")||"{}"); process.exit(d.databaseMode==="local-development"?0:1)'; then
    echo "PulseGay est ouvert en local : $url"
    wait "$web_pid"
    exit $?
  fi
  sleep 1
done
echo "Le démarrage local n’a pas pu être vérifié." >&2; exit 1
