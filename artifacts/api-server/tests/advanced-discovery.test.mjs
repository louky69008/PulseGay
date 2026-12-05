import assert from "node:assert/strict";
import { test } from "node:test";
import { discoverySearchProfile } from "../src/product/lib/discovery-search-profile.ts";
import { advancedAgeRange, emptyAdvancedDiscovery, matchesAdvancedDiscovery } from "../../pulsegay/src/lib/advanced-discovery.ts";

test("recherche : seules les données explicitement partagées sont indexées", () => {
  const values = {
    details: JSON.stringify({ gender: "homme", travel: [{ city: "Privée" }] }),
    tagline: "Accroche masquée",
    interests: '["Randonnée"]',
    seeking: "Sorties",
    mobility: "travels",
    oral_role: "giving",
    public_fields: '["interests","oralRole"]',
    latitude: 48_856_600,
    longitude: 2_352_200,
  };
  assert.deepEqual(discoverySearchProfile(values, false), { gender: "homme", keywords: ["Randonnée"] });
  assert.deepEqual(discoverySearchProfile(values, true), { gender: "homme", oralRole: "giving", keywords: ["Randonnée"] });
  assert.deepEqual(discoverySearchProfile({ ...values, details: '{"gender":"prive"}', public_fields: "[]" }, true), {});
});

test("recherche : combine pseudo, ville, mots-clés et préférences affichées", () => {
  const member = {
    pseudo: "Élias", city: "Saint-Étienne", bio: "J’aime voyager",
    searchProfile: { gender: "homme", mobility: "travels", oralRole: "giving", keywords: ["Randonnée"] },
  };
  const filter = (patch, oral = false) => matchesAdvancedDiscovery(member, { ...emptyAdvancedDiscovery, ...patch }, oral);
  assert.equal(filter({ pseudo: "elias", city: "etienne", keyword: "voyager randonnee", gender: "homme", mobility: "travels" }), true);
  assert.equal(filter({ keyword: "travels" }), false);
  assert.equal(filter({ city: "Lyon" }), false);
  assert.equal(filter({ mobility: "receives" }), false);
  assert.equal(filter({ oralRole: "receiving" }, true), false);
  assert.equal(filter({ oralRole: "receiving" }), true);
});

test("recherche : plage d'âge vide ou cohérente, rejet des valeurs invalides", () => {
  assert.deepEqual(advancedAgeRange("", ""), { min: 18, max: 120 });
  assert.deepEqual(advancedAgeRange("25", "45"), { min: 25, max: 45 });
  assert.equal(advancedAgeRange("46", "45"), null);
  assert.equal(advancedAgeRange("18.5", ""), null);
  assert.equal(advancedAgeRange("17", "121"), null);
});

test("recherche : plusieurs choix au sein d’une catégorie et aucune déduction de données privées", () => {
  const criteria = { ...emptyAdvancedDiscovery, gender: "homme,homme-trans", mobility: "receives", oralRole: "giving,both" };
  const publicMember = { pseudo: "Milo", city: "Lyon", bio: null, searchProfile: { gender: "homme-trans", mobility: "both", oralRole: "both" } };
  assert.equal(matchesAdvancedDiscovery(publicMember, criteria, true), true);
  assert.equal(matchesAdvancedDiscovery({ ...publicMember, searchProfile: { ...publicMember.searchProfile, oralRole: "receiving" } }, criteria, true), false);
  assert.equal(matchesAdvancedDiscovery({ ...publicMember, searchProfile: { gender: "homme-trans" } }, criteria, false), false);
});
