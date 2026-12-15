import { test } from "node:test";
import assert from "node:assert/strict";
import {
  randomInt,
  shuffle,
  groups,
  roundRobin,
  elimination,
  advance,
  standings,
  scoreTyping,
  hangulKeystrokes,
  wpmBucket,
  accuracyBucket,
  typingLevel,
  recordTrend,
  encodeState,
  decodeState,
  safeState,
  csv,
  entries,
} from "../src/core.js";
test("random selection rejects modulo-biased tail", () => {
  let calls = 0;
  const source = {
    getRandomValues(a) {
      a[0] = calls++ === 0 ? 4294967295 : 7;
    },
  };
  assert.equal(randomInt(10, source), 7);
  assert.equal(calls, 2);
});
test("shuffle preserves entries and groups stay balanced", () => {
  const a = ["a", "b", "c", "d", "e"];
  assert.deepEqual(shuffle(a, () => 0).sort(), a);
  const g = groups(a, 2);
  assert.deepEqual(
    g.map((x) => x.length),
    [3, 2],
  );
  assert.throws(() => groups(a, 0));
});
test("round robin pairs occur exactly once with no double booking", () => {
  for (let n = 2; n <= 20; n++) {
    const rounds = roundRobin(Array.from({ length: n }, (_, i) => "" + i)),
      pairs = new Set();
    for (const round of rounds) {
      const players = new Set();
      for (const m of round) {
        assert(!players.has(m.a));
        assert(!players.has(m.b));
        players.add(m.a);
        players.add(m.b);
        const pair = [m.a, m.b].sort((a, b) => a - b).join("-");
        assert(!pairs.has(pair));
        pairs.add(pair);
      }
    }
    assert.equal(pairs.size, (n * (n - 1)) / 2);
  }
});
test("elimination byes and all rounds produce one winner", () => {
  for (let n = 2; n <= 64; n++) {
    const names = Array.from({ length: n }, (_, i) => "" + i);
    let [r] = elimination(names),
      matches = 0;
    while (true) {
      for (const m of r) {
        assert(!(m.a === null && m.b === null));
        if (m.winner === null) {
          m.winner = m.a;
          matches++;
        }
      }
      if (r.length === 1) break;
      r = advance(r);
    }
    assert.equal(matches, n - 1);
  }
});
test("league standings include draws and goal difference", () => {
  const r = standings(
    ["A", "B", "C"],
    [
      [
        { a: 0, b: 1, sa: 2, sb: 0 },
        { a: 1, b: 2, sa: 1, sb: 1 },
      ],
    ],
  );
  assert.deepEqual(
    r.map((x) => [x.name, x.pts]),
    [
      ["A", 3],
      ["C", 1],
      ["B", 1],
    ],
  );
});
test("typing measures Unicode normalized characters and final-position accuracy", () => {
  assert.deepEqual(scoreTyping("hello", "hello", 60), {
    correct: 5,
    total: 5,
    keystrokes: 5,
    wpm: 1,
    cpm: 5,
    kpm: 5,
    accuracy: 100,
  });
  assert.equal(scoreTyping("가", "가", 60).correct, 1);
  assert.equal(scoreTyping("hello", "hxllo", 60).accuracy, 80);
  assert.equal(scoreTyping("a", "a", 0).wpm, 0);
});
test("hangul keystrokes decompose syllables into jamo key presses", () => {
  assert.equal(hangulKeystrokes("가"), 2); // ㄱ+ㅏ
  assert.equal(hangulKeystrokes("한"), 3); // ㅎ+ㅏ+ㄴ
  assert.equal(hangulKeystrokes("값"), 4); // ㄱ+ㅏ+ㅂ+ㅅ 겹받침
  assert.equal(hangulKeystrokes("과"), 3); // ㄱ+ㅗ+ㅏ 겹모음
  assert.equal(hangulKeystrokes("까"), 2); // 쌍자음 1타
  assert.equal(hangulKeystrokes("있"), 3); // ㅇ+ㅣ+ㅆ 쌍받침 1타
  assert.equal(hangulKeystrokes("읽"), 4); // ㅇ+ㅣ+ㄹ+ㄱ 겹받침
  assert.equal(hangulKeystrokes("안녕 하세요"), 3 + 3 + 1 + 2 + 2 + 2);
  assert.equal(hangulKeystrokes("hello"), 5);
  assert.equal(hangulKeystrokes(""), 0);
  assert.equal(scoreTyping("한글", "한글", 60).kpm, 6); // 한3+글3
  assert.equal(scoreTyping("한글", "한글", 30).kpm, 12);
});
test("analytics buckets stay coarse", () => {
  assert.equal(wpmBucket(0), "0-19");
  assert.equal(wpmBucket(39), "20-39");
  assert.equal(wpmBucket(80), "80+");
  assert.equal(accuracyBucket(79), "0-79");
  assert.equal(accuracyBucket(95), "95-99");
  assert.equal(accuracyBucket(100), "100");
});
test("typing level bands use 타/분 for Korean and WPM otherwise", () => {
  assert.equal(typingLevel({ kpm: 0, wpm: 99 }, "ko").key, "beginner");
  assert.equal(typingLevel({ kpm: 149 }, "ko").key, "beginner");
  assert.equal(typingLevel({ kpm: 150 }, "ko").key, "average");
  assert.equal(typingLevel({ kpm: 299 }, "ko").toNext, 1);
  assert.equal(typingLevel({ kpm: 300 }, "ko").key, "fast");
  assert.equal(typingLevel({ kpm: 449 }, "ko").max, 449);
  const expert = typingLevel({ kpm: 450 }, "ko");
  assert.equal(expert.key, "expert");
  assert.equal(expert.max, null);
  assert.equal(expert.toNext, null);
  assert.equal(typingLevel({ wpm: 29, kpm: 999 }, "en").key, "beginner");
  assert.equal(typingLevel({ wpm: 30 }, "ja").key, "average");
  assert.equal(typingLevel({ wpm: 50 }, "es").key, "fast");
  assert.equal(typingLevel({ wpm: 70 }, "en").key, "expert");
  assert.equal(typingLevel({}, "ko").value, 0);
});
test("record trend compares only same language, duration and full runs", () => {
  const rec = (wpm, kpm, extra = {}) => ({
    date: "2026-12-16",
    lang: "ko",
    duration: 60,
    completed: true,
    wpm,
    kpm,
    accuracy: 95,
    ...extra,
  });
  const records = [
    rec(20, 100),
    rec(22, 110),
    rec(24, 120),
    rec(26, 130),
    rec(28, 140),
    rec(30, 200),
    rec(32, 210),
    rec(99, 999, { completed: false }),
    rec(99, 999, { duration: 30 }),
    rec(99, 999, { lang: "en" }),
  ];
  const trend = recordTrend(records, "ko", 60);
  assert.equal(trend.metric, "kpm");
  assert.equal(trend.count, 7);
  assert.equal(trend.best, 210);
  assert.equal(trend.latest, 210);
  assert.deepEqual(trend.values, [100, 110, 120, 130, 140, 200, 210]);
  assert.equal(trend.recentAverage, 160);
  assert.equal(trend.previousAverage, 105);
  assert.equal(trend.delta, 55);
  // Older Korean records without kpm fall back to WPM instead of mixing units.
  const legacy = recordTrend(
    [{ lang: "ko", duration: 60, completed: true, wpm: 25 }],
    "ko",
    60,
  );
  assert.equal(legacy.metric, "wpm");
  assert.equal(legacy.best, 25);
  assert.equal(recordTrend([], "en", 60).count, 0);
  assert.equal(recordTrend(null, "en", 60).best, null);
});
test("snapshot roundtrip and malicious states rejected", () => {
  const s = { v: 1, kind: "spin", names: ["한글", "日本語", "español"] };
  assert.deepEqual(safeState("spin", decodeState(encodeState(s))), s);
  assert.throws(() => safeState("spin", { ...s, names: [{}] }));
  assert.throws(() =>
    safeState("type", { v: 1, kind: "type", text: "x", seconds: 5 }),
  );
  assert.throws(() => decodeState("x".repeat(24001)));
});
test("completed knockout snapshot restores only valid advancing results", () => {
  const s = {
    v: 1,
    kind: "bracket",
    names: ["A", "B", "C"],
    mode: "knockout",
    scores: [
      [
        [null, null],
        [2, 1],
      ],
      [[1, 3]],
    ],
  };
  const restored = safeState("bracket", s);
  assert.equal(restored.rounds.length, 2);
  assert.equal(restored.rounds[1][0].winner, 1);
  assert.throws(() =>
    safeState("bracket", {
      ...s,
      scores: [
        [
          [null, null],
          [1, 1],
        ],
      ],
    }),
  );
});
test("CSV neutralizes spreadsheet formulas and quotes", () => {
  assert(csv([['=HYPERLINK("x")']]).includes("'=HYPERLINK"));
  assert.throws(() => entries("only one"));
  assert.throws(() => entries("a\n" + "b".repeat(61)));
});
