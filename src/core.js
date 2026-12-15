export const escape = (v) =>
  String(v).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export function randomInt(n, source = crypto) {
  if (!Number.isInteger(n) || n < 1 || n > 4294967296) throw Error("range");
  const a = new Uint32Array(1),
    limit = Math.floor(4294967296 / n) * n;
  do {
    source.getRandomValues(a);
  } while (a[0] >= limit);
  return a[0] % n;
}
export function shuffle(items, rand = randomInt) {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export function entries(text, max = 100) {
  const a = text
    .split(/\r?\n/)
    .map((x) => x.trim())
    .filter(Boolean);
  if (a.length < 2 || a.length > max || a.some((x) => x.length > 60))
    throw Error("entries");
  return a;
}
export function groups(items, n) {
  if (!Number.isInteger(n) || n < 2 || n > items.length) throw Error("groups");
  const out = Array.from({ length: n }, () => []);
  items.forEach((v, i) => out[i % n].push(v));
  return out;
}
export function roundRobin(names) {
  const a = names.map((name, id) => ({ name, id }));
  if (a.length % 2) a.push(null);
  const rounds = [];
  for (let r = 0; r < a.length - 1; r++) {
    const matches = [];
    for (let i = 0; i < a.length / 2; i++) {
      const x = a[i],
        y = a[a.length - 1 - i];
      if (x && y) matches.push({ a: x.id, b: y.id, sa: null, sb: null });
    }
    rounds.push(matches);
    a.splice(1, 0, a.pop());
  }
  return rounds;
}
export function elimination(names) {
  let size = 2;
  while (size < names.length) size *= 2;
  let seeds = [1, 2];
  while (seeds.length < size) {
    const sum = seeds.length * 2 + 1;
    seeds = seeds.flatMap((x) => [x, sum - x]);
  }
  const matches = [];
  for (let i = 0; i < size; i += 2) {
    const a = seeds[i] <= names.length ? seeds[i] - 1 : null,
      b = seeds[i + 1] <= names.length ? seeds[i + 1] - 1 : null;
    matches.push({
      a,
      b,
      sa: null,
      sb: null,
      winner: a === null ? b : b === null ? a : null,
    });
  }
  return [matches];
}
export function advance(round) {
  if (round.some((m) => m.winner === null)) throw Error("incomplete");
  const winners = round.map((m) => m.winner),
    out = [];
  for (let i = 0; i < winners.length; i += 2)
    out.push({
      a: winners[i],
      b: winners[i + 1],
      sa: null,
      sb: null,
      winner: null,
    });
  return out;
}
export function standings(names, rounds) {
  const rows = names.map((name, id) => ({
    name,
    id,
    p: 0,
    w: 0,
    d: 0,
    l: 0,
    pf: 0,
    pa: 0,
    pts: 0,
  }));
  for (const m of rounds.flat()) {
    if (!Number.isInteger(m.sa) || !Number.isInteger(m.sb)) continue;
    const a = rows[m.a],
      b = rows[m.b];
    if (!a || !b) continue;
    a.p++;
    b.p++;
    a.pf += m.sa;
    a.pa += m.sb;
    b.pf += m.sb;
    b.pa += m.sa;
    if (m.sa > m.sb) {
      a.w++;
      a.pts += 3;
      b.l++;
    } else if (m.sa < m.sb) {
      b.w++;
      b.pts += 3;
      a.l++;
    } else {
      a.d++;
      b.d++;
      a.pts++;
      b.pts++;
    }
  }
  return rows.sort(
    (a, b) =>
      b.pts - a.pts ||
      b.pf - b.pa - (a.pf - a.pa) ||
      b.pf - a.pf ||
      a.id - b.id,
  );
}
// Korean keystrokes (타수): decompose each Hangul syllable into jamo and
// count physical key presses on a two-set (두벌식) keyboard. Double initial
// consonants (쌍자음, Shift) and double final consonants (쌍받침) count as
// one keystroke; compound vowels (겹모음) and compound finals (겹받침) count
// as two. Every other character, including spaces, counts as one.
const COMPOUND_VOWELS = new Set([9, 10, 11, 14, 15, 16, 19]); // ㅘㅙㅚㅝㅞㅟㅢ
const COMPOUND_FINALS = new Set([3, 5, 6, 9, 10, 11, 12, 13, 14, 15, 18]); // ㄳㄵㄶㄺㄻㄼㄽㄾㄿㅀㅄ
const COMPOUND_JAMO = new Set([..."ㄳㄵㄶㄺㄻㄼㄽㄾㄿㅀㅄㅘㅙㅚㅝㅞㅟㅢ"]);
export function hangulKeystrokes(text) {
  let count = 0;
  for (const ch of Array.from(String(text).normalize("NFC"))) {
    const code = ch.codePointAt(0);
    if (code >= 0xac00 && code <= 0xd7a3) {
      const offset = code - 0xac00;
      const vowel = Math.floor((offset % 588) / 28);
      const final = offset % 28;
      count += 1; // initial consonant (쌍자음 included, one keystroke)
      count += COMPOUND_VOWELS.has(vowel) ? 2 : 1;
      if (final > 0) count += COMPOUND_FINALS.has(final) ? 2 : 1;
    } else {
      count += COMPOUND_JAMO.has(ch) ? 2 : 1;
    }
  }
  return count;
}
export function scoreTyping(target, input, seconds) {
  const a = Array.from(target.normalize("NFC")),
    b = Array.from(input.normalize("NFC"));
  let correct = 0;
  for (let i = 0; i < b.length; i++) if (a[i] === b[i]) correct++;
  const keystrokes = hangulKeystrokes(input);
  return {
    correct,
    total: b.length,
    keystrokes,
    wpm: seconds > 0 ? Math.round(correct / 5 / (seconds / 60)) : 0,
    cpm: seconds > 0 ? Math.round(correct / (seconds / 60)) : 0,
    kpm: seconds > 0 ? Math.round(keystrokes / (seconds / 60)) : 0,
    accuracy: b.length ? Math.round((correct / b.length) * 100) : 100,
  };
}
// Coarse buckets for analytics: distributions without exact scores.
export function wpmBucket(wpm) {
  if (!Number.isFinite(wpm) || wpm < 20) return "0-19";
  if (wpm < 40) return "20-39";
  if (wpm < 60) return "40-59";
  if (wpm < 80) return "60-79";
  return "80+";
}
export function accuracyBucket(accuracy) {
  if (!Number.isFinite(accuracy) || accuracy < 80) return "0-79";
  if (accuracy < 90) return "80-89";
  if (accuracy < 95) return "90-94";
  if (accuracy < 100) return "95-99";
  return "100";
}
// Speed level bands shown next to a finished result. These are guidance
// ranges for self-comparison, not certified grades:
// - Korean 타/분 (keystrokes/min): under 150 is typical hunt-and-peck or
//   early practice, 150-299 covers most everyday typing, 300-449 is fast
//   touch typing, and 450+ is expert territory few typists sustain.
// - WPM (correct chars / 5 / min): under 30 is beginner pace, 30-49 spans
//   the commonly cited adult average around 40, 50-69 is fast, 70+ expert.
// Korean results are judged on 타/분; other languages on WPM, because the
// two units measure different scripts and are not directly convertible.
export const LEVEL_BANDS = {
  kpm: [
    { key: "beginner", min: 0 },
    { key: "average", min: 150 },
    { key: "fast", min: 300 },
    { key: "expert", min: 450 },
  ],
  wpm: [
    { key: "beginner", min: 0 },
    { key: "average", min: 30 },
    { key: "fast", min: 50 },
    { key: "expert", min: 70 },
  ],
};
export function typingLevel(score, lang) {
  const metric = lang === "ko" ? "kpm" : "wpm";
  const bands = LEVEL_BANDS[metric];
  const value = Number.isFinite(score?.[metric]) ? score[metric] : 0;
  let index = 0;
  bands.forEach((band, i) => {
    if (value >= band.min) index = i;
  });
  const next = bands[index + 1] || null;
  return {
    key: bands[index].key,
    metric,
    value,
    min: bands[index].min,
    max: next ? next.min - 1 : null,
    nextAt: next ? next.min : null,
    toNext: next ? next.min - value : null,
  };
}
// Summarize comparable local records (same language and duration, full
// timed runs only) for the revisit trend view. Korean records saved before
// kpm was stored fall back to WPM so old history still renders; the metric
// is reported so the UI can label units honestly instead of mixing them.
export function recordTrend(records, lang, duration) {
  const comparable = (Array.isArray(records) ? records : []).filter(
    (x) =>
      x &&
      x.lang === lang &&
      x.duration === duration &&
      x.completed === true &&
      Number.isFinite(x.wpm),
  );
  const metric =
    lang === "ko" && comparable.some((x) => Number.isFinite(x.kpm))
      ? "kpm"
      : "wpm";
  const values = comparable
    .map((x) => (metric === "kpm" ? x.kpm : x.wpm))
    .filter((v) => Number.isFinite(v));
  const average = (list) =>
    list.length
      ? Math.round(list.reduce((sum, v) => sum + v, 0) / list.length)
      : null;
  const recent = values.slice(-5);
  const previous = values.slice(-10, -5);
  const recentAverage = average(recent);
  const previousAverage = average(previous);
  return {
    metric,
    count: values.length,
    values: values.slice(-10),
    best: values.length ? Math.max(...values) : null,
    latest: values.length ? values[values.length - 1] : null,
    recentAverage,
    previousAverage,
    delta:
      recentAverage !== null && previousAverage !== null
        ? recentAverage - previousAverage
        : null,
  };
}
export function encodeState(value) {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  return btoa(Array.from(bytes, (x) => String.fromCharCode(x)).join(""))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}
export function decodeState(hash) {
  if (hash.length > 24000) throw Error("size");
  const s = hash.replace(/^#s=/, "").replaceAll("-", "+").replaceAll("_", "/");
  return JSON.parse(
    new TextDecoder().decode(Uint8Array.from(atob(s), (c) => c.charCodeAt(0))),
  );
}
export function safeState(kind, s) {
  if (!s || s.v !== 1 || s.kind !== kind) throw Error("state");
  if (kind === "type") {
    if (
      ![30, 60, 120].includes(s.seconds) ||
      typeof s.text !== "string" ||
      s.text.length < 10 ||
      s.text.length > 8000
    )
      throw Error("state");
    return { v: 1, kind, text: s.text, seconds: s.seconds };
  }
  if (
    !Array.isArray(s.names) ||
    s.names.length < 2 ||
    s.names.length > (kind === "bracket" ? 64 : 100) ||
    s.names.some((x) => typeof x !== "string" || !x.trim() || x.length > 60)
  )
    throw Error("state");
  const out = { v: 1, kind, names: s.names };
  if (kind === "bracket") {
    if (
      !["knockout", "league"].includes(s.mode) ||
      new Set(s.names).size !== s.names.length ||
      (s.mode === "league" && s.names.length > 20)
    )
      throw Error("state");
    out.mode = s.mode;
    out.rounds =
      s.mode === "league" ? roundRobin(s.names) : elimination(s.names);
    if (s.scores) {
      if (!Array.isArray(s.scores) || s.scores.length > 63)
        throw Error("state");
      for (let r = 0; r < s.scores.length; r++) {
        const matches = out.rounds[r];
        if (!matches) throw Error("state");
        if (
          !Array.isArray(s.scores[r]) ||
          s.scores[r].length !== matches.length
        )
          throw Error("state");
        for (let i = 0; i < matches.length; i++) {
          const [a, b] = s.scores[r][i] || [];
          if (a === null && b === null) continue;
          if (
            !Number.isInteger(a) ||
            !Number.isInteger(b) ||
            a < 0 ||
            b < 0 ||
            a > 999 ||
            b > 999
          )
            throw Error("state");
          const m = matches[i];
          if (m.a === null || m.b === null) throw Error("state");
          if (s.mode === "knockout" && a === b) throw Error("state");
          m.sa = a;
          m.sb = b;
          if (s.mode === "knockout") m.winner = a > b ? m.a : m.b;
        }
        if (s.mode === "knockout" && r < s.scores.length - 1)
          out.rounds.push(advance(matches));
      }
    }
  }
  return out;
}
export function csv(rows) {
  return (
    "\ufeff" +
    rows
      .map((row) =>
        row
          .map(
            (v) =>
              '"' +
              String(v)
                .replace(/^[=+@-]/, "'$&")
                .replaceAll('"', '""') +
              '"',
          )
          .join(","),
      )
      .join("\r\n")
  );
}
