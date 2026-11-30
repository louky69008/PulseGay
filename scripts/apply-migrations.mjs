#!/usr/bin/env node
/**
 * Applique les migrations drizzle/ dans l’ordre (idempotent si déjà appliquées).
 *
 *   node scripts/apply-migrations.mjs
 *   node scripts/apply-migrations.mjs --remote
 *   node scripts/apply-migrations.mjs --dry-run
 */
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const drizzleDir = join(root, "drizzle");
const remote = process.argv.includes("--remote");
const dryRun = process.argv.includes("--dry-run");
const stateFile = join(root, ".wrangler", "pulsegay-migrations-applied.json");

const SKIP_ERROR =
  /already exists|duplicate column|duplicate column name|SQL_INPUT_ERROR.*already|UNIQUE constraint failed: _pulsegay/i;

function migrations() {
  return readdirSync(drizzleDir)
    .filter((f) => /^\d{4}_.+\.sql$/.test(f))
    .sort();
}

function loadApplied() {
  if (!existsSync(stateFile)) return [];
  try {
    return JSON.parse(readFileSync(stateFile, "utf8")).applied ?? [];
  } catch {
    return [];
  }
}

function saveApplied(list) {
  mkdirSync(dirname(stateFile), { recursive: true });
  writeFileSync(
    stateFile,
    JSON.stringify({ applied: list, updatedAt: new Date().toISOString() }, null, 2),
  );
}

function wranglerArgs(file, isRemote) {
  const config = join(root, "dist/server/wrangler.json");
  if (!existsSync(config)) {
    console.error("Manque dist/server/wrangler.json — lance d’abord npm run build.");
    process.exit(1);
  }
  const args = [
    "--import",
    "./scripts/sites-env.mjs",
    "./node_modules/wrangler/bin/wrangler.js",
    "d1",
    "execute",
    "DB",
    "--config",
    "dist/server/wrangler.json",
    "--file",
    `drizzle/${file}`,
  ];
  if (isRemote) args.push("--remote");
  else args.push("--local", "--persist-to", ".wrangler/state");
  return args;
}

function runFile(file) {
  const result = spawnSync(process.execPath, wranglerArgs(file, remote), {
    cwd: root,
    encoding: "utf8",
    env: process.env,
  });
  const out = `${result.stdout ?? ""}\n${result.stderr ?? ""}`;
  return { status: result.status ?? 1, out };
}

const files = migrations();
const applied = new Set(loadApplied());
const pending = files.filter((f) => !applied.has(f));

console.log(
  `Migrations : ${files.length} fichiers, ${pending.length} en attente (${remote ? "remote" : "local"}).`,
);

if (!pending.length) {
  console.log("Rien à appliquer.");
  process.exit(0);
}

if (dryRun) {
  for (const f of pending) {
    const hash = createHash("sha256")
      .update(readFileSync(join(drizzleDir, f)))
      .digest("hex")
      .slice(0, 12);
    console.log(`  · ${f} (${hash})`);
  }
  process.exit(0);
}

if (remote) {
  const wrangler = JSON.parse(readFileSync(join(root, "dist/server/wrangler.json"), "utf8"));
  const id = wrangler.d1_databases?.[0]?.database_id ?? "";
  if (!id || id.startsWith("00000000")) {
    console.error(
      "database_id D1 encore placeholder. Republie via ChatGPT Sites, ou mets le vrai database_id puis --remote.",
    );
    process.exit(2);
  }
}

const done = [...applied];
let skipped = 0;
for (const file of pending) {
  process.stdout.write(`→ ${file} `);
  const { status, out } = runFile(file);
  if (status === 0) {
    console.log("OK");
    done.push(file);
    saveApplied(done);
    continue;
  }
  if (SKIP_ERROR.test(out)) {
    console.log("déjà appliquée (skip)");
    skipped += 1;
    done.push(file);
    saveApplied(done);
    continue;
  }
  console.log("ÉCHEC");
  console.error(out.slice(-2000));
  saveApplied(done);
  process.exit(status);
}

console.log(`Terminé — ${pending.length - skipped} appliquée(s), ${skipped} déjà présentes.`);
