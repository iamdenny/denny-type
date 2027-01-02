import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

test("explore puts featured starting points first, with search hint and empty state", () => {
  const build = fs.readFileSync("scripts/build.mjs", "utf8");
  assert.match(build, /\[\.\.\.featured, \.\.\.presets\[kind\]\.filter/);
  assert.doesNotMatch(build, /slice\(-100\)/);
  assert.match(build, /catalog-empty/);
  assert.match(build, /placeholder="\$\{searchHint\}"/);
  const site = fs.readFileSync("src/site.js", "utf8");
  assert.match(site, /catalog-empty/);
  assert.match(site, /URLSearchParams\(location\.search\)\.get\("q"\)/);
});
