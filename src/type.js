import { missedWords, practicePassage } from "./practice-words.js";
import { followTypingCaret } from "./typing-scroll.js";
import {
  scoreTyping,
  escape,
  csv,
  wpmBucket,
  accuracyBucket,
  typingLevel,
  recordTrend,
} from "./core.js";
import { passageFor } from "./content.js";
import {
  config,
  t,
  $,
  status,
  track,
  readShared,
  wireStorage,
  download,
} from "./common.js";
let text = passageFor(config.lang, config.preset),
  duration = config.preset.seconds || 60,
  started = 0,
  timer = null,
  done = false,
  composing = false,
  committed = "",
  records = [];
let originalText = text, reviewWords = [], lastResult = null;
const key = "denny-type-records-v1";
try {
  const r = JSON.parse(localStorage.getItem(key) || "[]");
  if (Array.isArray(r))
    records = r
      .filter(
        (x) =>
          x &&
          typeof x.date === "string" &&
          Number.isFinite(x.wpm) &&
          Number.isFinite(x.accuracy) &&
          [30, 60, 120].includes(x.duration),
      )
      .slice(-100);
} catch {}
const levelName = (key) =>
  t("level" + key[0].toUpperCase() + key.slice(1));
const unitLabel = (metric) => (metric === "kpm" ? t("kpm") : t("wpm"));
function levelText(level) {
  const unit = unitLabel(level.metric),
    range =
      level.max === null
        ? `${level.min}${unit}+`
        : `${level.min}–${level.max}${unit}`;
  return (
    `${t("level")}: ${levelName(level.key)} ${t("levelRange")} (${range})` +
    (level.toNext ? ` · ${level.toNext}${unit} ${t("toNextLevel")}` : "")
  );
}
function recordView() {
  const trend = recordTrend(records, config.lang, duration),
    unit = unitLabel(trend.metric);
  $("best").textContent =
    trend.best === null ? "—" : `${trend.best} ${unit}`;
  if ($("best-level"))
    $("best-level").textContent =
      trend.best === null
        ? ""
        : `${t("level")}: ${levelName(typingLevel({ kpm: trend.best, wpm: trend.best }, trend.metric === "kpm" ? "ko" : "en").key)}`;
  if ($("trend-bars")) {
    const peak = Math.max(...trend.values, 1);
    $("trend-bars").innerHTML = trend.values
      .map(
        (v, i) =>
          `<span class="trend-bar${i === trend.values.length - 1 ? " latest" : ""}" style="height:${Math.max(8, Math.round((v / peak) * 100))}%" title="${v} ${escape(unit)}"><i>${v}</i></span>`,
      )
      .join("");
    $("trend-summary").textContent =
      trend.count === 0
        ? t("trendEmpty")
        : `${t("recentAverage")}: ${trend.recentAverage} ${unit}` +
          (trend.delta === null
            ? ""
            : ` · ${t("vsPrevious")} ${trend.delta > 0 ? "+" : ""}${trend.delta} ${unit}`);
  }
  const dates = new Set(records.map((x) => x.date));
  let streak = 0,
    d = new Date();
  const dateKey = (d) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  if (!dates.has(dateKey(d))) d.setDate(d.getDate() - 1);
  while (dates.has(dateKey(d))) {
    streak++;
    d.setDate(d.getDate() - 1);
  }
  $("streak").textContent = streak + " " + t("days");
  $("history").innerHTML =
    records
      .slice(-8)
      .reverse()
      .map(
        (r) =>
          `<li><span>${escape(r.date)} · ${escape(r.lang || "en")} · ${r.seconds ?? r.duration}s${r.completed ? "" : " · " + t("practice")}</span><b>${r.lang === "ko" && Number.isFinite(r.kpm) ? `${r.kpm} ${t("kpm")} · ` : ""}${r.wpm} WPM · ${r.accuracy}%</b></li>`,
      )
      .join("") || `<li>${t("empty")}</li>`;
}
function render() {
  const typed = Array.from($("typing").value.normalize("NFC")),
    target = Array.from(text.normalize("NFC"));
  const position = Array.from($("typing").value.slice(0, $("typing").selectionStart).normalize("NFC")).length;
  $("passage").innerHTML = target
    .map(
      (c, i) =>
        `<span class="${i < typed.length ? (typed[i] === c ? "correct" : "incorrect") : ""} ${i === Math.min(position, target.length - 1) ? "caret" : ""}">${escape(c)}</span>`,
    )
    .join("");
  followTypingCaret($("passage"), $("passage").querySelector(".caret"));
  const progress = Math.min(100, Math.floor(typed.length / Math.max(1, target.length) * 1000) / 10);
  $("passage-progress").value = progress;
  $("progress-text").textContent = progress + "%";
}
function reset() {
  clearInterval(timer);
  timer = null;
  started = 0;
  done = false;
  composing = false;
  committed = "";
  $("typing").value = "";
  $("typing").disabled = false;
  $("duration").disabled = false;
  $("apply").disabled = false;
  $("finish").disabled = true;
  $("result").hidden = true;
  if ($("result-level")) $("result-level").textContent = "";
  if ($("new-best")) $("new-best").hidden = true;
  $("retry-words").disabled = true;
  $("time").textContent = duration + "s";
  $("wpm").textContent = "0";
  if ($("kpm")) $("kpm").textContent = "0";
  $("accuracy").textContent = "100%";
  render();
  recordView();
}
function elapsed() {
  return started ? Math.min(duration, (performance.now() - started) / 1000) : 0;
}
function metrics() {
  const seconds = elapsed(),
    r = scoreTyping(text, committed, seconds);
  $("time").textContent = Math.max(0, Math.ceil(duration - seconds)) + "s";
  $("wpm").textContent = r.wpm;
  if ($("kpm")) $("kpm").textContent = r.kpm;
  $("accuracy").textContent = r.accuracy + "%";
  return r;
}
function finish() {
  if (done || !started) return;
  done = true;
  clearInterval(timer);
  const r = metrics(),
    seconds = elapsed();
  $("typing").value = committed;
  $("typing").disabled = true;
  $("duration").disabled = false;
  $("apply").disabled = false;
  $("finish").disabled = true;
  $("result").hidden = false;
  render();
  reviewWords = missedWords(text, committed);
  $("retry-words").disabled = reviewWords.length === 0;
  lastResult = { ...r, seconds: Math.round(seconds) };
  $("result-stats").textContent =
    config.lang === "ko"
      ? `${r.kpm} ${t("kpm")} · ${r.wpm} WPM · ${r.accuracy}%`
      : `${r.wpm} WPM · ${r.cpm} ${t("cpm")} · ${r.accuracy}%`;
  if ($("result-level"))
    $("result-level").textContent = levelText(typingLevel(r, config.lang));
  const input = Array.from($("typing").value.normalize("NFC")),
    target = Array.from(text.normalize("NFC")),
    miss = new Map();
  input.forEach((c, i) => {
    if (target[i] && c !== target[i] && !/\s/.test(target[i]))
      miss.set(target[i], (miss.get(target[i]) || 0) + 1);
  });
  $("weak").textContent =
    [...miss]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([c, n]) => c + " ×" + n)
      .join(" · ") || t("noWeak");
  if (seconds >= Math.min(duration, 10) && r.total >= 10) {
    const d = new Date(),
      date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`,
      completed = seconds >= duration,
      previous = recordTrend(records, config.lang, duration),
      metric = config.lang === "ko" ? "kpm" : "wpm";
    records.push({
      date,
      lang: config.lang,
      duration,
      seconds: Math.round(seconds),
      completed,
      wpm: r.wpm,
      kpm: r.kpm,
      accuracy: r.accuracy,
    });
    records = records.slice(-100);
    try {
      localStorage.setItem(key, JSON.stringify(records));
    } catch {
      status(t("storageError"));
    }
    recordView();
    // Celebrate only comparable full runs, and only when the stored best
    // uses the same unit (older Korean records may only have WPM).
    if ($("new-best") && completed) {
      if (previous.count === 0) {
        $("new-best").textContent = t("firstRecord");
        $("new-best").hidden = false;
      } else if (previous.metric === metric && r[metric] > previous.best) {
        $("new-best").textContent = t("newBest");
        $("new-best").hidden = false;
      }
    }
  }
  status(t("complete"));
  track("finish_practice", {
    duration_sec: Math.round(seconds),
    wpm_bucket: wpmBucket(r.wpm),
    accuracy_bucket: accuracyBucket(r.accuracy),
  });
}
function input() {
  if (done || composing) return;
  committed = $("typing").value;
  if (!started && $("typing").value) {
    started = performance.now();
    $("duration").disabled = true;
    $("apply").disabled = true;
    $("finish").disabled = false;
    timer = setInterval(() => {
      metrics();
      if (elapsed() >= duration) finish();
    }, 150);
    track("start_practice");
  }
  render();
  metrics();
  if (Array.from($("typing").value).length >= Array.from(text).length) finish();
}
$("typing").addEventListener("compositionstart", () => (composing = true));
$("typing").addEventListener("compositionend", () => {
  composing = false;
  input();
});
$("typing").addEventListener("input", input);
$("typing").addEventListener("select", () => { if (!composing && !done) render(); });
$("typing").addEventListener("keyup", (event) => {
  if (!composing && !done && ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) render();
});
new ResizeObserver(() => {
  if (!composing) followTypingCaret($("passage"), $("passage").querySelector(".caret"));
}).observe($("passage"));
for (const event of ["paste", "drop"])
  $("typing").addEventListener(event, (e) => e.preventDefault());
$("typing").addEventListener("beforeinput", (e) => {
  if (["insertFromPaste", "insertFromDrop"].includes(e.inputType))
    e.preventDefault();
});

// Result card: a PNG summary (scores only, never the typed text) that can be
// downloaded or shared, so a finished practice can invite the next person.
function resultCardBlob() {
  const r = lastResult;
  if (!r) return Promise.resolve(null);
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#111827";
  ctx.fillRect(0, 0, 1200, 630);
  ctx.fillStyle = "#f59e0b";
  ctx.fillRect(0, 0, 1200, 14);
  ctx.textAlign = "center";
  ctx.fillStyle = "#f9fafb";
  ctx.font = "600 44px system-ui, sans-serif";
  ctx.fillText("Denny Type", 600, 110);
  const headline =
    config.lang === "ko" ? `${r.kpm} ${t("kpm")}` : `${r.wpm} WPM`;
  ctx.font = "800 150px system-ui, sans-serif";
  ctx.fillText(headline, 600, 310);
  ctx.font = "500 48px system-ui, sans-serif";
  ctx.fillStyle = "#d1d5db";
  const detail =
    config.lang === "ko"
      ? `${r.wpm} WPM · ${t("accuracy")} ${r.accuracy}% · ${r.seconds}s`
      : `${r.cpm} ${t("cpm")} · ${t("accuracy")} ${r.accuracy}% · ${r.seconds}s`;
  ctx.fillText(detail, 600, 410);
  ctx.font = "600 44px system-ui, sans-serif";
  ctx.fillStyle = "#fbbf24";
  ctx.fillText(
    `${t("level")}: ${levelName(typingLevel(r, config.lang).key)}`,
    600,
    478,
  );
  ctx.font = "500 40px system-ui, sans-serif";
  ctx.fillStyle = "#f59e0b";
  ctx.fillText("type.iamdenny.com", 600, 540);
  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}
$("result-card")?.addEventListener("click", async () => {
  const blob = await resultCardBlob();
  if (!blob) return;
  const file = new File([blob], "denny-type-result.png", {
    type: "image/png",
  });
  const pageUrl = location.origin + location.pathname;
  const r = lastResult;
  const headline = r
    ? config.lang === "ko"
      ? `${r.kpm} ${t("kpm")}`
      : `${r.wpm} WPM`
    : "Denny Type";
  const shareTitle =
    document.querySelector("h1")?.textContent?.trim() || "Denny Type";
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({
        files: [file],
        title: shareTitle,
        text: `${shareTitle} — ${headline}\n${pageUrl}`,
        url: pageUrl,
      });
      track("share_result_card");
      return;
    } catch {
      // user cancelled or share failed: fall through to download
    }
  }
  const url = URL.createObjectURL(blob),
    a = document.createElement("a");
  a.href = url;
  a.download = "denny-type-result.png";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  status(t("cardSaved"));
  track("share_result_card");
});
$("finish").onclick = finish;
$("reset").onclick = () => {
  reset();
  $("typing").focus();
};
$("duration").value = duration;
$("duration").onchange = () => {
  duration = Number($("duration").value);
  reset();
};
$("custom-text").value = text.slice(0, 8000);
$("apply").onclick = () => {
  const value = $("custom-text").value.trim();
  if (value.length < 10 || value.length > 8000) {
    status("10–8000 " + t("passage"));
    return;
  }
  text = value;
  originalText = text;
  $("original-passage").hidden = true;
  reset();
  $("typing").focus();
};
function restore(s) {
  text = s.text;
  originalText = text;
  $("original-passage").hidden = true;
  duration = s.seconds;
  $("duration").value = duration;
  $("custom-text").value = text;
  reset();
}
$("retry-words").onclick = () => {
  const practice = practicePassage(reviewWords);
  if (!practice) return;
  text = practice;
  $("original-passage").hidden = false;
  $("custom-text").value = text;
  reset();
  $("typing").focus();
  status(t("retryHint"));
  track("practice_missed_words");
};
$("original-passage").onclick = () => {
  text = originalText;
  $("custom-text").value = text;
  $("original-passage").hidden = true;
  reset();
  $("typing").focus();
};
function setTextSize(size) {
  $("passage").dataset.size = size;
  $("text-size").value = size;
}
try {
  const size = localStorage.getItem("denny-type-text-size");
  if (["standard", "large", "extra"].includes(size)) setTextSize(size);
} catch {}
$("text-size").onchange = () => {
  const size = $("text-size").value;
  setTextSize(size);
  try { localStorage.setItem("denny-type-text-size", size); } catch {}
};
const shared = readShared();
if (shared) restore(shared);
wireStorage(() => ({ v: 1, kind: "type", text, seconds: duration }), restore);
$("download").onclick = () =>
  download(
    "denny-type-records.csv",
    csv([
      ["Date", "Language", "Duration", "WPM", "Keystrokes/min", "Accuracy"],
      ...records.map((r) => [
        r.date,
        r.lang,
        r.duration,
        r.wpm,
        Number.isFinite(r.kpm) ? r.kpm : "",
        r.accuracy,
      ]),
    ]),
  );
reset();
