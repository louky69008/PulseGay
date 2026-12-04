import assert from "node:assert/strict";
import { test } from "node:test";
import { ANNOUNCEMENTS, announcementKey, readDismissedAnnouncements, selectAnnouncement, announcementActionPath } from "../src/product/lib/announcements.ts";

const installation = ANNOUNCEMENTS[0];
const promotion = { id: "offre-test", version: 1, kind: "promotion", eyebrow: "OFFRE TEST", title: "Une offre", description: "Annonce de test uniquement." };

test("une annonce fermée ne revient pas, une nouvelle version reste indépendante", () => {
  assert.equal(selectAnnouncement([installation], []), installation);
  const dismissed = [announcementKey(installation)];
  assert.equal(selectAnnouncement([installation], dismissed), null);
  const updated = { ...installation, version: 2 };
  assert.equal(selectAnnouncement([updated], dismissed), updated);
  assert.equal(selectAnnouncement([installation, promotion], dismissed), promotion);
});

test("une webapp déjà installée ne reçoit plus l’aide mais peut recevoir les annonces", () => {
  assert.equal(selectAnnouncement([installation], [], { installed: true }), null);
  assert.equal(selectAnnouncement([installation, promotion], [], { installed: true }), promotion);
});

test("début et fin de campagne respectés sans annonce périmée", () => {
  const campaign = { ...promotion, startsAt: "2026-12-01T00:00:00Z", endsAt: "2026-12-03T00:00:00Z" };
  assert.equal(selectAnnouncement([campaign], [], { now: Date.parse("2026-11-30T00:00:00Z") }), null);
  assert.equal(selectAnnouncement([campaign], [], { now: Date.parse(campaign.startsAt) }), campaign);
  assert.equal(selectAnnouncement([campaign], [], { now: Date.parse(campaign.endsAt) }), null);
  assert.equal(selectAnnouncement([{ ...campaign, startsAt: "invalide" }], []), null);
});

test("stockage défectueux ou refusé : pas de dépendance à un serveur ni cookie", () => {
  for (const raw of [null, "invalide", "{}", "null"]) assert.deepEqual(readDismissedAnnouncements(raw), []);
  assert.deepEqual(readDismissedAnnouncements('[1,"annonce@1",null,true]'), ["annonce@1"]);
  assert.equal(readDismissedAnnouncements(JSON.stringify(Array.from({ length: 150 }, (_, i) => `annonce-${i}`))).length, 100);
});

test("actions d’annonce limitées au site, sans javascript ou redirection externe", () => {
  assert.equal(announcementActionPath("/abonnement#offre"), "/abonnement#offre");
  assert.equal(announcementActionPath("/espace?onglet=profils"), "/espace?onglet=profils");
  for (const path of ["javascript:alert(1)", "https://exemple.test", "//exemple.test", "/\\exemple.test", "\n/connexion", "/ x"]) {
    assert.equal(announcementActionPath(path), null);
  }
});
