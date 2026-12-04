import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import fs from "node:fs";

const baseURL = process.env.TEST_BASE_URL ?? "http://localhost:80";
const browser = await chromium.launch({
  headless: true,
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
  chromiumSandbox: true,
});
const context = await browser.newContext({ baseURL });
const testOrigin = new URL(baseURL).origin;
await context.route("**/*", route => new URL(route.request().url()).origin === testOrigin ? route.continue() : route.abort());

const page = await context.newPage();
const errors = [];
page.on("pageerror", error => errors.push(error.message));
const id = crypto.randomUUID().slice(0, 8);
const email = `migration-${id}@example.test`;
const password = `Test-${crypto.randomUUID()}!`;
const pseudo = `Migration${id}`;
const bio = `Migration persistence check ${id}`;
fs.mkdirSync("generated-artifacts", { recursive: true });
try {
  const status = await context.request.get("/api/page-context");
  assert.equal((await status.json()).databaseMode, "local-development", "Only run this test against isolated local development data");
  await page.goto("/");
  await page.getByRole("link", { name: "S’inscrire", exact: true }).click();
  await page.getByLabel("Adresse e-mail", { exact: true }).fill(email);
  await page.getByLabel("Mot de passe (8 caractères minimum)", { exact: true }).fill(password);
  await page.getByLabel("Pseudo", { exact: true }).fill(pseudo);
  await page.getByLabel("Date de naissance", { exact: true }).fill("1995-05-05");
  await page.getByLabel("Ville", { exact: true }).fill("Lyon");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: /Créer mon compte|Créer un compte|S’inscrire/ }).click();
  await page.waitForURL(/\/espace/, { timeout: 20000 });
  await page.getByRole("navigation", { name: "Sections de l’espace membre" }).waitFor();
  await page.screenshot({ path: "generated-artifacts/member-desktop.png", fullPage: true });
  // Use the profile route to select the same tab used by the original app.
  await page.goto("/espace?onglet=profil");
  await page.getByRole("heading", { name: "Mon profil", exact: true }).waitFor();
  const bioField = page.locator("textarea").first();
  await bioField.fill(bio);
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await page.getByRole("status").waitFor();
  await page.reload();
  await page.getByRole("heading", { name: "Mon profil", exact: true }).waitFor();
  assert.equal(await page.locator("textarea").first().inputValue(), bio);
  await page.getByRole("button", { name: "Déconnexion", exact: true }).click();
  await page.waitForURL(/\/connexion|\/$/);
  await page.goto("/espace");
  await page.waitForURL(/\/connexion/);
  await page.getByLabel("Adresse e-mail", { exact: true }).fill(email);
  await page.getByLabel("Mot de passe", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Se connecter", exact: true }).click();
  await page.waitForURL(/\/espace/);
  await page.getByRole("navigation", { name: "Sections de l’espace membre" }).waitFor();
  assert.equal((await (await context.request.get("/api/page-context")).json()).user.displayName, pseudo);
  assert.equal((await context.request.get("/api/admin/advertisements")).status(), 403);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "generated-artifacts/member-mobile.png", fullPage: true });
  for (const route of ["/abonnement", "/partenaires", "/cgu", "/confidentialite", "/mentions-legales", "/mot-de-passe-oublie", "/reinitialiser", "/verifier-email"]) {
    await page.goto(route);
    await page.locator("main").waitFor();
    assert.ok((await page.locator("main").innerText()).length > 20, `Page ${route} should render`);
  }
  assert.deepEqual(errors, [], "No browser runtime errors");
  console.log("PASS: registration, member UI, profile persistence, logout, protected route, login, admin denial, mobile layout and public pages.");
} finally {
  await browser.close();
}
