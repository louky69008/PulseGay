#!/bin/bash
set -euo pipefail

export PATH="/opt/homebrew/bin:/opt/homebrew/sbin:/usr/local/bin:$PATH"
root="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
base="http://127.0.0.1:5216"
preview="$base/connexion?return_to=%2Fespace%3Fonglet%3Ddecouvrir"
pid=''
stop() {
  [[ -z "$pid" ]] || kill "$pid" 2>/dev/null || true
}
trap stop EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
ready() {
  /usr/bin/curl --silent --fail --max-time 1 "$base/api/page-context" |
    node -e 'try { const data=JSON.parse(require("node:fs").readFileSync(0,"utf8")); process.exit(data.databaseMode==="local-development" && "memberAccess" in data?0:1); } catch { process.exit(1); }'
}
open_preview() {
  printf 'PulseGay est prêt : %s\n' "$preview"
  if [[ "${PULSEGAY_NO_OPEN:-}" != 1 ]]; then
    /usr/bin/open -a Safari "$preview" || printf 'Copie l’adresse ci-dessus dans Safari.\n'
  fi
}
opened=0
if ready; then
  open_preview
  opened=1
  printf 'Laisse cette fenêtre ouverte pour garder le serveur local disponible.\n'
  while ready; do sleep 3; done
fi
printf 'Démarrage de PulseGay sur ce Mac… Laisse cette fenêtre ouverte.\n'
PULSEGAY_WEB_PORT=5216 PULSEGAY_API_PORT=5217 /bin/bash "$root/scripts/start-local.sh" &
pid=$!
for i in {1..45}; do
  if ready; then
    if [[ "$opened" == 0 ]]; then open_preview; fi
    wait "$pid"
    exit $?
  fi
  if ! kill -0 "$pid" 2>/dev/null; then
    wait "$pid"
    exit $?
  fi
  sleep 1
done
printf 'Le site n’a pas démarré. Regarde le message d’erreur dans cette fenêtre.\n' >&2
exit 1
