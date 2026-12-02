"use strict";

const LETTER_EXAMPLES = ["ねこ", "はな", "ぱん", "ありがとう", "ひみつ"];

function blankLetter() {
  return { stage: "intro", secret: "", stamp: "", draft: [], written: [], feedback: "" };
}

let letter = blankLetter();
let huntArea = "village";
let huntSpot = "";
let huntFeedback = "";
let huntHint = false;

function readingCells(unit, variant, highlight = false) {
  const cells = unit.cells || [unit.points];
  return `<span class="reading-cells">${cells.map((points, i) =>
    braille(points, variant, highlight && i === 0 ? points[0] : 0)).join("")}</span>`;
}

function readingDots(unit) {
  return (unit.cells || [unit.points]).map(dotsText).join("、つぎの マスは ");
}

function normalizeKana(value) {
  return value.trim().normalize("NFKC").replace(/[ァ-ヶ]/g, c => String.fromCodePoint(c.codePointAt(0) - 0x60));
}

function districtTabs(action, selected = district) {
  if (!finished(CHAPTER_ONE)) return "";
  const tabs = [["village", "ゆうびんきょく通り"], ["station", "えきまえ通り"]];
  if (action === "district" && finished(MARKET_MISSIONS)) tabs.push(["harbor", "みなと通り"]);
  return `<div class="district-tabs" role="group" aria-label="地図の エリア">${tabs.map(([id, name]) => button(name, action, id, "paper", `aria-pressed="${id === selected}"`)).join("")}</div>`;
}

function numberUnit(number) {
  return { cells: [NUMBER_SIGN, ...[...number].map(digit => NUMBER_POINTS[digit])] };
}

function numberCards(numbers = Object.keys(NUMBER_POINTS)) {
  return `<div class="kana-grid room-cards">${numbers.map(number =>
    `<div class="kana-card">${readingCells(numberUnit(number), "mini")}<strong>${number}</strong></div>`
  ).join("")}</div>`;
}

function roomMarkup(m, run) {
  return `<section class="panel"><h2>どの とびらに とどける？</h2>
    <p>ふうとうの ばんごうを よもう。</p>
    <div class="number-envelope">${readingCells(numberUnit(m.room), "large")}</div>
    <div class="room-doors">${(m.doors || Object.keys(NUMBER_POINTS)).map(number =>
      button(`<span class="door door-${number === "12" ? "3" : number}" aria-hidden="true"></span>${number}ごうしつ`, "room-pick", number, "paper")).join("")}</div>
    ${run.roomFeedback ? `<p class="notice">${run.roomFeedback}</p>` : ""}
    <details class="ref-help"><summary>ばんごうの ヒント</summary><p>はじめの マスは 数符。その あとの マスと、したの かたちを くらべよう。</p>${numberCards(m.doors)}</details>
  </section>`;
}

function activityMenu() {
  const unlocked = save.done.includes("first");
  const daily = save.daily?.date === dayKey() ? save.daily : null;
  return `<section class="panel activity-panel"><h2>ゆうびんきょくで あそぶ</h2>
    <div class="activity-grid">
      ${button(`<span aria-hidden="true">📬</span><strong>きょうの 配達</strong><small>${daily?.done ? "きょうは おとどけずみ" : daily ? "とちゅうから つづける" : "きょうの てがみを 1通 とどける"}</small>`, "daily", "", "paper activity", unlocked ? "" : "disabled")}
      ${button('<span aria-hidden="true">✉</span><strong>点字の 手紙メーカー</strong><small>ふたりで ことばを おくりあう</small>', "maker", "", "paper activity")}
      ${button('<span aria-hidden="true">🔎</span><strong>まちの 点字さがし</strong><small>あんないや ポストを しらべる</small>', "hunt", "", "paper activity")}
    </div>${unlocked ? "" : "<p>はじめての はいたつを おえると、「きょうの 配達」が ひらくよ。</p>"}</section>`;
}

function activityShell(title, body) {
  return `<div class="mission-shell"><div class="mission-top">${button("ゆうびんきょく", "hub", "", "quiet")}</div>
    <div class="mission-head"><h1>${title}</h1></div>${body}</div>`;
}

function dayKey() {
  const today = new Date();
  return [today.getFullYear(), today.getMonth() + 1, today.getDate()].join("-");
}

function openDaily() {
  if (!save.done.includes("first")) return;
  const date = dayKey();
  if (save.daily?.date !== date) {
    const eligible = MISSIONS.filter(m => save.done.includes(m.id) && !m.room);
    const ranked = [...new Map(eligible.map(m => [m.place, m])).values()];
    const today = new Date();
    const offset = Math.floor(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) / 86400000) % ranked.length;
    const ordered = [...ranked.slice(offset), ...ranked.slice(0, offset)];
    const score = m => [...m.address, ...(m.cargo || [])].reduce((total, cell) => total + (save.errors[cell.kana] || 0), 0);
    const pick = ordered.sort((a, b) => score(b) - score(a))[0];
    save.daily = { date, missionId: pick.id, stage: "read", quiz: blankQuiz(pick.address), done: false, feedback: "" };
    persist();
  }
  show("daily");
}

function dailyMission() {
  return MISSIONS.find(m => m.id === save.daily?.missionId);
}

function dailyPage() {
  const daily = save.daily;
  const m = dailyMission();
  let body;
  if (daily.done) {
    body = `<section class="panel"><h2>きょうの 配達は おしまい</h2><p>「${PLACES[m.place].name}」へ とどけたよ。また あした、てがみを とどけよう。</p>
      <p>これまでに 配達できた 日は <strong>${save.dailyDays.length}日</strong>。</p></section>`;
  } else if (daily.stage === "read" || daily.stage === "cargo") {
    body = quizMarkup(dailyCells(), daily.quiz, daily.stage === "cargo" ? "にもつの なまえを よもう" : "きょうの あてさきを よもう");
  } else if (daily.stage === "choose") {
    body = `<section class="panel"><h2>どの にもつを はこぶ？</h2><p>てがみに「${m.cargo.map(unit => unit.kana).join("")}」と かいてあったよ。</p>
      <div class="controls">${m.choices.map(item => button(item, "daily-cargo", item, "paper")).join("")}</div>
      ${daily.feedback ? `<p class="notice">${daily.feedback}</p>` : ""}</section>`;
  } else {
    body = `<section class="map-panel choice-map"><h2>「${PLACES[m.place].name}」へ とどけよう</h2>
      ${mapMarkup("daily", districtOf(PLACES[m.place]))}
      <div class="place-list" role="group" aria-label="地図の ばしょ">${Object.entries(PLACES)
        .filter(([, place]) => placeOpen(place) && districtOf(place) === districtOf(PLACES[m.place]))
        .map(([id, place]) => button(place.name, "daily-pick", id, "paper")).join("")}</div>
      ${daily.feedback ? `<p class="notice">${daily.feedback}</p>` : ""}</section>`;
  }
  return activityShell("きょうの 配達", body);
}

function dailyCells() {
  return save.daily.stage === "cargo" ? dailyMission().cargo : dailyMission().address;
}

function advanceDaily() {
  const daily = save.daily;
  const m = dailyMission();
  if (daily.stage === "read" && m.cargo) {
    daily.stage = "cargo";
    daily.quiz = blankQuiz(m.cargo);
  } else {
    daily.stage = daily.stage === "cargo" ? "choose" : "map";
  }
  persist();
  render(".panel h2, .choice-map h2");
}

function chooseDailyCargo(value) {
  const daily = save.daily;
  if (dailyMission().cargo.map(unit => unit.kana).join("") === value) {
    daily.stage = "map";
    daily.feedback = "";
    persist();
    render(".choice-map h2");
    return;
  }
  daily.feedback = "てがみの ことばと くらべてみよう。";
  persist();
  render(`[data-action="daily-cargo"][data-value="${value}"]`, true);
  say(daily.feedback);
}

function chooseDailyPlace(id, control) {
  if (id !== dailyMission().place) {
    save.daily.feedback = "あてさきと 地図の なまえを くらべてみよう。";
    persist();
    render(`${control.closest(".place-list") ? ".place-list" : ".map"} [data-value="${id}"]`, true);
    say(save.daily.feedback);
    return;
  }
  save.daily.done = true;
  if (!save.dailyDays.includes(save.daily.date)) save.dailyDays.push(save.daily.date);
  persist();
  show("daily");
  say("きょうの 配達が おわったよ。");
}

function prepareLetter(value) {
  const secret = normalizeKana(value);
  if (!secret || [...secret].length > 6 || [...secret].some(kana => !KANA_POINTS[kana] && !EXTRA_KANA[kana])) {
    letter.feedback = "ひらがなで 1〜6もじ いれてね。基本の かなと、小さい っ・ぱ・ば・ぶ・び・ぎ・どが つかえるよ。";
    render("#letter-secret", true);
    say(letter.feedback);
    return;
  }
  letter = { stage: "write", secret, stamp: "", draft: [], written: [], feedback: "" };
  render(".panel h2");
}

function letterTargets() {
  return word(letter.secret).flatMap(unit =>
    unit.cells.map((points, index) => ({ kana: unit.kana, points, index, count: unit.cells.length })));
}

function makerPage() {
  const { stage, secret, written, feedback, draft } = letter;
  const notice = feedback ? `<p class="notice">${feedback}</p>` : "";
  let body;
  if (stage === "intro") {
    body = `<section class="panel"><h2>おくる ことばを きめよう</h2>
      <p>「ねこ」や「ありがとう」のような 1〜6もじの ことば。おくる人だけが 入力してね。</p>
      <form id="letter-form"><label for="letter-secret">おくる ことば</label>
        <div class="form-line"><input id="letter-secret" name="secret" maxlength="12" autocomplete="off" spellcheck="false">
        <button class="btn primary" type="submit">点字を うつ</button></div></form>
      <div class="controls" role="group" aria-label="ことばの れい">${LETTER_EXAMPLES.map(example =>
        button(example, "letter-example", example, "paper")).join("")}</div>${notice}</section>`;
  } else if (stage === "write") {
    const targets = letterTargets();
    const target = targets[written.length];
    body = `<section class="panel"><h2>6つの 点で 手紙を つくろう</h2>
      <p>おくる ことばは「${escapeText(secret)}」。${written.length} / ${targets.length} マス</p>
      <div class="reply-strip">${written.map(points => `<div>${braille(points, "mini")}</div>`).join("")}</div>
      ${target ? `<p id="letter-target">いま うつ もじは「<strong>${target.kana}</strong>」${target.count > 1 ? `の ${target.index + 1}マスめ` : ""}</p>
        <div class="entry-grid" role="group" aria-labelledby="letter-target">${rows.map(point =>
          button(point, "letter-point", point, draft.includes(point) ? "point raised" : "point",
            `aria-label="${point}の点" aria-pressed="${draft.includes(point)}"`)).join("")}</div>
        <details class="ref-help"><summary>この もじの かたち</summary>${braille(target.points, "mini")} ${dotsText(target.points)}</details>`
      : "<p>手紙を とじて、よむ人に 端末を わたそう。</p>"}
      ${notice}
      ${target ? "" : letterStampPicker()}
      <div class="controls">${target ? button("1マス けってい", "letter-commit", "", "primary") : button("手紙を とじる", "letter-pass", "", "primary")}
      ${button("1マス もどす", "letter-back", "", "paper", written.length ? "" : "disabled")}</div></section>`;
  } else if (stage === "pass") {
    body = `<section class="panel"><h2>よむ人に かわってね</h2>${letterStamp()}<p>ことばを かくしたよ。端末を うけとったら 手紙を ひらこう。</p>
      <div class="controls">${button("手紙を ひらく", "letter-open", "", "primary")}</div></section>`;
  } else if (stage === "read") {
    body = `<section class="panel"><h2>手紙の 点字を よもう</h2>${letterStamp()}
      <div class="word-cells">${written.map(points => braille(points, "large")).join("")}</div>
      <form id="letter-answer-form"><label for="letter-reading">よんだ ことば</label>
        <div class="form-line"><input id="letter-reading" name="reading" autocomplete="off" spellcheck="false">
        <button class="btn primary" type="submit">こたえあわせ</button></div></form>${notice}
      ${button("こたえを みる", "letter-reveal", "", "quiet")}</section>`;
  } else {
    body = `<section class="panel"><h2>${stage === "solved" ? "手紙が よめたね！" : "手紙の こたえ"}</h2><p>ことばは「<strong>${escapeText(secret)}</strong>」でした。</p>
      ${lessonCards(secret)}<div class="controls">${button("つぎの 手紙を つくる", "letter-reset", "", "primary")}</div></section>`;
  }
  return activityShell("点字の 手紙メーカー", body);
}

function checkLetter(value) {
  if (normalizeKana(value) === letter.secret) {
    letter.stage = "solved";
    render(".panel h2");
    say("手紙が よめたね！");
    return;
  }
  letter.feedback = "てんの ある ばしょと もじの じゅんばんを、もういちど たしかめよう。";
  render("#letter-reading", true);
  say(letter.feedback);
}

function commitLetter() {
  const { points } = letterTargets()[letter.written.length];
  if (dotsText(letter.draft) !== dotsText(points)) {
    letter.feedback = "この もじの 点を もういちど たしかめよう。";
    render('[data-action="letter-commit"]', true);
    say(letter.feedback);
    return;
  }
  letter.written.push(letter.draft);
  letter.draft = [];
  letter.feedback = "";
  render('[data-action="letter-point"], [data-action="letter-pass"]', true);
}

function huntPage() {
  let body = `<section class="map-panel"><h2>地図で 点字を さがそう</h2>
    <p>しるしの ある ばしょを しらべてね。はっけん ${save.found.length} / ${Object.keys(FIND_SPOTS).length}</p>
    ${save.found.length === Object.keys(FIND_SPOTS).length ? '<p class="notice">まちの 点字を ぜんぶ みつけたね！</p>' : ""}
    ${save.found.length ? `<details class="ref-help"><summary>みつけた 点字の きろく</summary>
      <ul>${save.found.map(id => `<li>${PLACES[id].name} · ${FIND_SPOTS[id].word}</li>`).join("")}</ul></details>` : ""}
    ${districtTabs("hunt-district", huntArea)}${mapMarkup("hunt", huntArea)}
    <div class="place-list" role="group" aria-label="さがす ばしょ">${Object.keys(FIND_SPOTS)
      .filter(id => placeOpen(PLACES[id]) && districtOf(PLACES[id]) === huntArea)
      .map(id => button(PLACES[id].name + (save.found.includes(id) ? " ✓" : ""), "spot", id, "paper")).join("")}</div>
    ${finished(CHAPTER_ONE) ? "" : "<p>第1章を クリアすると、えきまえ通りも さがせるよ。</p>"}</section>`;
  if (huntSpot) {
    const spot = FIND_SPOTS[huntSpot];
    const found = save.found.includes(huntSpot);
    body = `<section class="panel"><h2>${PLACES[huntSpot].name}の 点字</h2><p>${spot.note}</p>
      <div class="word-cells">${word(spot.word).map(unit => readingCells(unit, "large")).join("")}</div>
      ${found ? `<p class="notice">「${spot.word}」を はっけん！</p>` : `<div class="controls">${spot.options.map(option =>
        button(option, "spot-answer", option, "paper")).join("")}</div>`}
      ${!found && huntHint ? `<p class="notice">さいしょの もじは、${readingDots(word(spot.word)[0])}。点字図鑑で くらべてみよう。</p>` : ""}
      ${huntFeedback ? `<p class="notice">${huntFeedback}</p>` : ""}
      <div class="controls">${button("地図へ もどる", "hunt-map", "", "primary")}
      ${found ? "" : button("さいしょの 点を たしかめる", "hunt-hint", "", "paper")}</div></section>`;
  }
  return activityShell("まちの 点字さがし", body);
}

const activityActions = {
  district: value => { district = value; placeNote = ""; render('[data-action="district"][aria-pressed="true"]', true); },
  "room-pick": value => {
    if (value === mission().room) {
      advanceDelivery("room");
    } else {
      runState().roomFeedback = "ちがう とびらだったよ。数符の あとの マスを たしかめよう。";
      persist();
      render(`[data-action="room-pick"][data-value="${value}"]`, true);
      say(runState().roomFeedback);
    }
  },
  "memo-pick": chooseMemo,
  "memo-hint": readMemoHint,
  "quantity-change": changeQuantity,
  "quantity-check": checkQuantity,
  daily: openDaily,
  "daily-next": advanceDaily,
  "daily-cargo": chooseDailyCargo,
  "daily-pick": chooseDailyPlace,
  maker: () => show("maker"),
  "letter-example": prepareLetter,
  "letter-point": (value, control) => togglePoint(control, Number(value), letter.draft),
  "letter-commit": commitLetter,
  "letter-back": () => { letter.draft = letter.written.pop(); letter.feedback = ""; render('[data-action="letter-point"]', true); },
  "letter-pass": () => { letter.stage = "pass"; render(".panel h2"); },
  "letter-open": () => { letter.stage = "read"; render(".panel h2"); },
  "letter-reveal": () => { letter.stage = "revealed"; render(".panel h2"); },
  "letter-reset": () => { letter = blankLetter(); render("#letter-secret"); },
  hunt: () => { huntSpot = ""; huntFeedback = ""; show("hunt"); },
  "hunt-district": value => { huntArea = value; render('[data-action="hunt-district"][aria-pressed="true"]', true); },
  "hunt-map": () => { huntSpot = ""; huntFeedback = ""; render(".map-panel h2"); },
  spot: id => { huntSpot = id; huntFeedback = ""; huntHint = false; render(".panel h2"); },
  "hunt-hint": () => {
    huntHint = true;
    render('[data-action="hunt-hint"]', true);
    const hint = readingDots(word(FIND_SPOTS[huntSpot].word)[0]);
    say(hint);
    speak(hint);
  },
  "spot-answer": value => {
    if (value === FIND_SPOTS[huntSpot].word) {
      save.found.push(huntSpot);
      huntFeedback = "";
      persist();
      render('[data-action="hunt-map"]', true);
      say(save.found.length === Object.keys(FIND_SPOTS).length ? "ぜんぶの 点字を はっけん！" : "点字を はっけん！");
    } else {
      huntFeedback = "てんの ばしょを もう いちど みてみよう。";
      render(`[data-action="spot-answer"][data-value="${value}"]`, true);
      say(huntFeedback);
    }
  }
};

// 配達先に着いたら、依頼に書かれている手順だけを順に進める。
function advanceDelivery(current) {
  const m = mission();
  const stages = ["map", ...(m.room ? ["room"] : []), ...(m.memo ? ["memo"] : []),
    ...(m.quantity ? ["quantity"] : []), "visit"];
  setStage(stages[stages.indexOf(current) + 1]);
}

function memoMarkup(memo, run) {
  const groups = memo.text.split(" ");
  return `<section class="panel"><h2>点字の 配達メモを よもう</h2>
    <p>メモを よんで、どこに とどけるか えらぼう。</p>
    <div class="memo-paper" role="group" aria-label="配達メモ">${groups.map((part, i) =>
      `${i ? '<span class="memo-space" role="img" aria-label="空白1マス"></span>' : ""}
      <span class="memo-word" role="group" aria-label="${i + 1}つめの ことば">${word(part).map(unit => readingCells(unit, "large")).join("")}</span>`
    ).join("")}</div>
    <div class="controls">${memo.choices.map(choice => button(choice, "memo-pick", choice, "paper")).join("")}</div>
    ${run.memoFeedback ? `<p class="notice">${run.memoFeedback}</p>` : ""}
    <div class="controls">${button("メモの ヒント", "memo-hint", "", "quiet")}</div>
    ${run.memoHint === 1 ? '<p>空いている マスで ことばを くぎって、ひとつずつ よもう。</p>' : ""}
    ${run.memoHint >= 2 ? `<p>さいしょの ことばは「${groups[0]}」だよ。</p>${lessonCards(groups[0])}` : ""}
  </section>`;
}

function chooseMemo(value) {
  if (value === mission().memo.answer) {
    advanceDelivery("memo");
    return;
  }
  runState().memoFeedback = "ちがう ばしょだよ。メモを もう いちど よんでみよう。";
  persist();
  render(`[data-action="memo-pick"][data-value="${value}"]`, true);
  say(runState().memoFeedback);
}

function readMemoHint() {
  const run = runState();
  run.memoHint = Math.min((run.memoHint || 0) + 1, 2);
  persist();
  render('[data-action="memo-hint"]', true);
  const cue = run.memoHint === 1 ? "空いている マスで ことばを くぎるよ。" :
    `さいしょの ことばは「${mission().memo.text.split(" ")[0]}」。`;
  say(cue);
  speak(cue);
}

function quantityMarkup(m, run) {
  const count = run.packed || 0;
  const cargo = m.cargo.map(unit => unit.kana).join("");
  return `<section class="panel"><h2>点字の かずだけ はこに いれよう</h2>
    <p>にもつは「${cargo}」。かずを よんで、はこに いれよう。</p>
    <div class="number-envelope">${readingCells(numberUnit(m.quantity), "large")}</div>
    <div class="pack-box" role="group" aria-label="はこの なか">
      <p><strong>${count}</strong> こ</p>
      <div aria-hidden="true">${Array.from({ length: count }, () => "▪").join(" ")}</div>
    </div>
    <div class="controls">
      ${button("1こ いれる", "quantity-change", "1", "paper", count >= 8 ? "disabled" : "")}
      ${button("1こ もどす", "quantity-change", "-1", "paper", count <= 0 ? "disabled" : "")}
      ${button("これで とどける", "quantity-check", "", "primary")}
    </div>
    ${run.packFeedback ? `<p class="notice">${run.packFeedback}</p>` : ""}
    <details class="ref-help"><summary>かずの ヒント</summary>${numberCards()}</details>
  </section>`;
}

function changeQuantity(value) {
  const run = runState();
  run.packed = Math.max(0, Math.min(8, (run.packed || 0) + Number(value)));
  run.packFeedback = "";
  persist();
  render(`[data-action="quantity-change"][data-value="${value}"]:not(:disabled), [data-action="quantity-check"]`, true);
  say(`はこの なかは ${run.packed}こ。`);
}

function checkQuantity() {
  const run = runState();
  if (run.packed === Number(mission().quantity)) {
    advanceDelivery("quantity");
    return;
  }
  run.packFeedback = "かずが ちがうよ。数符の あとの マスを たしかめよう。";
  persist();
  render('[data-action="quantity-check"]', true);
  say(run.packFeedback);
}
