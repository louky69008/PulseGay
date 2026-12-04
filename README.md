# PulseGay

Application React/Vite et API Express. Le code importé, les profils et filtres de découverte, les migrations et les tests sont conservés. Le projet se lance sans compte ni outils Replit.

## Ouvrir sur le Mac

Sur ce Mac, double-cliquer sur **Ouvrir PulseGay.command** et laisser sa fenêtre Terminal ouverte. Il démarre le serveur et ouvre l’aperçu dans Safari.

Pour préparer une nouvelle copie du projet, depuis ce dossier, avec Node.js 24 ou plus récent et npm :

```sh
npm exec --yes --package=pnpm@11.25.0 -- pnpm install --frozen-lockfile --ignore-scripts
bash scripts/start-local.sh
```

Ouvrir **http://127.0.0.1:5216**. Laisser le terminal ouvert ; arrêter avec Ctrl+C. Le serveur et l’API écoutent uniquement en local. Ils utilisent une base SQLite de développement dans `artifacts/api-server/.data/`. Ni les profils du site public ni ses clés ne sont nécessaires. Le compte concepteur de test peut être configuré avec une adresse fictive en `.test` dans `artifacts/api-server/.data/local-owner-email`, puis créé sur la copie locale. Le navigateur peut garder sa session entre deux redémarrages grâce à une clé enregistrée dans ce même dossier local ignoré par Git.

## Vérifications

```sh
node --test artifacts/api-server/tests/*.test.mjs
CHROMIUM_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  TEST_BASE_URL=http://127.0.0.1:5216 node scripts/migration-smoke.mjs
```

L’API utilise la base Cloudflare D1 d’origine uniquement si elle est configurée séparément pour une mise en production. Ce démarrage local n’utilise pas cette configuration et ne publie rien.
