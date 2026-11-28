import { execFileSync } from "node:child_process";

const message = process.argv.slice(2).join(" ").trim() || "Mise à jour automatique de PulseGay";

function git(args) {
  return execFileSync("git", args, { encoding: "utf8" }).trim();
}

const status = git(["status", "--porcelain"]);
if (!status) {
  console.log("Rien à enregistrer.");
  process.exit(0);
}

git(["add", "-A"]);
git(["commit", "-m", message]);
console.log(git(["status", "-sb"]));
git(["log", "-1", "--oneline"]);
