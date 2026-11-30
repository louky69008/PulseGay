import assert from "node:assert/strict";
import { test } from "node:test";
import { assertUploadType, sniffMediaType } from "../lib/upload-media.ts";

function jpegStub() {
  return new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
}
function pngStub() {
  return new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
}
function webpStub() {
  const bytes = new Uint8Array(12);
  bytes.set([0x52, 0x49, 0x46, 0x46], 0); // RIFF
  bytes.set([0x57, 0x45, 0x42, 0x50], 8); // WEBP
  return bytes;
}
function svgAsImage() {
  const text = "<svg xmlns='http://www.w3.org/2000/svg'></svg>";
  return new TextEncoder().encode(text);
}

test("sniff accepte jpeg/png/webp et refuse SVG", () => {
  assert.equal(sniffMediaType(jpegStub()), "image/jpeg");
  assert.equal(sniffMediaType(pngStub()), "image/png");
  assert.equal(sniffMediaType(webpStub()), "image/webp");
  assert.equal(sniffMediaType(svgAsImage()), null);
});

test("assertUploadType ignore le type client et refuse le hors allowlist", () => {
  const ok = assertUploadType(jpegStub(), ["image/jpeg", "image/png", "image/webp"]);
  assert.equal(ok.ok, true);
  if (ok.ok) assert.equal(ok.contentType, "image/jpeg");
  const bad = assertUploadType(jpegStub(), ["image/webp"]);
  assert.equal(bad.ok, false);
  const svg = assertUploadType(svgAsImage(), ["image/jpeg", "image/png", "image/webp"]);
  assert.equal(svg.ok, false);
});
