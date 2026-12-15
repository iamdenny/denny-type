import test from "node:test";
import assert from "node:assert/strict";
import { presets, passageFor } from "../src/content.js";

const stages = presets.type.filter((p) => p.slug.startsWith("kids-hangul-"));

test("kids Hangul stages run consonants, vowels, syllables, then words", () => {
  assert.deepEqual(
    stages.map((p) => p.slug),
    [
      "kids-hangul-consonants",
      "kids-hangul-vowels",
      "kids-hangul-syllables",
      "kids-hangul-words",
    ],
  );
  for (const [index, stage] of stages.entries()) {
    assert.ok(stage.title[1].startsWith("어린이 한글 타자 연습"));
    assert.ok(stage.title[1].includes(`${index + 1}단계`));
    for (const field of [stage.title, stage.desc, stage.guide])
      assert.equal(field.length, 4);
    // The practice text itself is Korean in every language version.
    for (const lang of ["en", "ko", "ja", "es"]) {
      const passage = passageFor(lang, stage);
      assert.ok(passage.length >= 120);
      assert.ok(passage.startsWith(stage.vocabulary[1][0]));
    }
  }
});

test("stage items match what each step promises", () => {
  const [consonants, vowels, syllables, words] = stages.map(
    (p) => p.vocabulary[1],
  );
  assert.equal(consonants.length, 14);
  assert.ok(consonants.every((c) => /^[ㄱ-ㅎ]$/.test(c)));
  assert.ok(vowels.every((c) => /^[ㅏ-ㅣ]$/.test(c)));
  assert.ok(vowels.includes("ㅏ") && vowels.includes("ㅣ"));
  // Stage 3 syllables must have no final consonant (받침).
  assert.ok(
    syllables.every((s) => (s.codePointAt(0) - 0xac00) % 28 === 0),
  );
  assert.ok(syllables.includes("가") && syllables.includes("히"));
  assert.ok(words.every((w) => Array.from(w).length >= 2));
  assert.ok(words.includes("사과") && words.includes("학교"));
});
