import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { configureToolEnvironment } from "./tool-environment.mjs";

export const projectRoot = fileURLToPath(new URL("../", import.meta.url));
configureToolEnvironment(projectRoot);

process.chdir(projectRoot);
for (const directory of [
  path.dirname(process.env.WRANGLER_LOG_PATH),
  process.env.WRANGLER_REGISTRY_PATH,
  process.env.MINIFLARE_REGISTRY_PATH,
]) {
  mkdirSync(directory, { recursive: true });
}

// Wrangler lit .dev.vars à côté du --config (dist/server/), pas à la racine.
const rootVars = path.join(projectRoot, ".dev.vars");
const serverVars = path.join(projectRoot, "dist/server/.dev.vars");
if (existsSync(rootVars)) {
  let text = readFileSync(rootVars, "utf8");
  // Accès concepteur local toujours actif pour Loïc.
  if (!/^PULSEGAY_DESIGNER_PREVIEW=/m.test(text)) {
    text += "\nPULSEGAY_DESIGNER_PREVIEW=true\n";
    writeFileSync(rootVars, text);
  } else if (!/^PULSEGAY_DESIGNER_PREVIEW=true\s*$/m.test(text)) {
    text = text.replace(
      /^PULSEGAY_DESIGNER_PREVIEW=.*$/m,
      "PULSEGAY_DESIGNER_PREVIEW=true",
    );
    writeFileSync(rootVars, text);
  }
  if (existsSync(path.dirname(serverVars))) {
    copyFileSync(rootVars, serverVars);
  }
}
