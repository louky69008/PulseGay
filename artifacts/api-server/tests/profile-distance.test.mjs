import assert from "node:assert/strict";
import { test } from "node:test";
import { approximateProfileDistanceKm as distance } from "../src/product/lib/profile-distance.ts";

const at = (latitudeMicrodeg, longitudeMicrodeg, mode = "approximate") => ({ mode, latitudeMicrodeg, longitudeMicrodeg });

test("returns a rounded symmetric distance from approximate microdegree locations", () => {
  const lyon = at(45_760_000, 4_840_000);
  const nearby = at(45_820_000, 4_840_000);
  assert.equal(distance(lyon, nearby), 7);
  assert.equal(distance(nearby, lyon), 7);
  assert.equal(distance(lyon, lyon), 1);
  assert.equal(distance(lyon, at(45_769_999, 4_840_000)), 1);
});

test("requires both profiles to opt in and ignores invalid or missing locations", () => {
  const valid = at(0, 0);
  for (const invalid of [
    null, undefined, at(0, 0, "off"), at(0, 0, "exact"), at(null, 0),
    at("0", 0), at(Infinity, 0), at(0, NaN), at(0.5, 0),
    at(90_000_001, 0), at(0, -180_000_001),
  ]) {
    assert.equal(distance(valid, invalid), undefined);
    assert.equal(distance(invalid, valid), undefined);
  }
});

test("handles antipodes and the international date line", () => {
  assert.equal(distance(at(0, 0), at(0, 180_000_000)), 20_015);
  assert.equal(distance(at(0, 179_980_000), at(0, -179_980_000)), 4);
});
