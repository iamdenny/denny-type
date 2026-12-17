import test from "node:test";
import assert from "node:assert/strict";
import { presets, passageFor } from "../src/content.js";
import { discovery } from "../scripts/discovery.mjs";

const preset = presets.type.find((p) => p.slug === "christmas-typing");

test("christmas typing preset exists in four languages", () => {
  assert.ok(preset);
  assert.ok(preset.title[0].includes("Christmas typing"));
  assert.ok(preset.title[1].includes("크리스마스 타자"));
  assert.equal(preset.seconds, 60);
  for (const field of [preset.title, preset.desc, preset.guide, preset.text]) {
    assert.equal(field.length, 4);
    assert.ok(field.every((s) => typeof s === "string" && s.trim().length > 60 || field === preset.title || field === preset.desc));
  }
  for (const lang of ["en", "ko", "ja", "es"]) {
    assert.ok(passageFor(lang, preset).length > 200);
  }
});

test("home discovery links the christmas typing preset", () => {
  const html = discovery("type", "ko", presets.type, (p) => `/ko/tools/${p.slug}/`);
  assert.ok(html.includes('href="/ko/tools/christmas-typing/"'));
});
