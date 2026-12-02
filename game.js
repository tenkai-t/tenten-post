"use strict";

const main = document.querySelector("#main");
const announcement = document.querySelector("#announcement");
const rows = [1, 4, 2, 5, 3, 6];
const settingsDefaults = { mode: "choice", large: false, contrast: false, voice: false };

const initialIndex = playerIndex();
let playerId = initialIndex.players.some(player => player.id === initialIndex.selected) ?
  initialIndex.selected : initialIndex.players[0].id;
let save = load();
let screen = "title";
let previousScreen = "title";
let review = null;
let district = "village";
let placeNote = "";
let hubNote = "";
let storageAvailable = true;

function load() {
  const raw = playerSave(playerId);
  const fresh = { version: 1, started: false, done: [], errors: {}, run: null, daily: null, dailyDays: [], found: [], workshop: { sort: 0, proof: 0, practice: 0 } };
  const data = { ...fresh, ...(raw?.version === 1 ? raw : {}) };
  data.settings = { ...settingsDefaults, ...data.settings };
  if (data.daily?.done && !data.dailyDays.includes(data.daily.date)) {
    data.dailyDays = [...data.dailyDays, data.daily.date];
  }
  return data;
}

function persist() {
  if (replayRun && screen === "mission") return;
  storageAvailable = writeStorage(playerSaveKey(playerId), save);
}

function escapeText(text) {
  return String(text).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function button(label, action, value = "", style = "", extra = "") {
  return `<button type="button" class="btn ${style}" data-action="${action}" data-value="${escapeText(value)}" ${extra}>${label}</button>`;
}

function say(text) {
  announcement.textContent = "";
  requestAnimationFrame(() => { announcement.textContent = text; });
}

function speak(text) {
  if (!save.settings.voice || !("speechSynthesis" in window)) return;
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "ja-JP";
  utterance.rate = 0.85;
  speechSynthesis.speak(utterance);
}

function dotsText(points) {
  return points.length ? `${points.join("・")}の点` : "点なし";
}

function braille(points, variant = "", highlight = 0) {
  return `<span class="cell ${variant}" role="img" aria-label="${dotsText(points)}">${rows.map(point =>
    `<span aria-hidden="true" class="dot ${points.includes(point) ? "raised" : ""} ${highlight === point ? "highlight" : ""}"></span>`
  ).join("")}</span>`;
}

function lessonCards(chars) {
  return `<div class="kana-grid">${word(chars).map(unit =>
    `<div class="kana-card">${readingCells(unit, "mini")}<strong>${unit.kana}</strong></div>`
  ).join("")}</div>`;
}

function finished(group) {
  return group.every(m => save.done.includes(m.id));
}

function progress(m = null) {
  const chapter = m ? m.chapter || (MARKET_MISSIONS.includes(m) ? 2 : 1) : CAMPAIGN_CHAPTERS.length;
  const group = CAMPAIGN_CHAPTERS[chapter - 1];
  const count = group.filter(item => save.done.includes(item.id)).length;
  return `<div class="progress"><div><strong>第${chapter}章</strong><span>${count} / ${group.length} 通</span></div><progress value="${count}" max="${group.length}" aria-label="第${chapter}章の配達"></progress></div>`;
}

function districtOf(place) {
  return place.district || "village";
}

function placeOpen(place) {
  return (!place.north || save.done.includes("lane")) &&
    (place.district !== "station" || finished(CHAPTER_ONE)) &&
    (place.district !== "harbor" || finished(MARKET_MISSIONS));
}

function mapMarkup(mode = "view", area = "village") {
  const flowering = save.done.includes("seeds");
  const decorations = [
    ["tree", 6, 39], ["tree small", 10, 57], ["tree", 31, 22], ["tree small", 34, 30],
    ["tree", 57, 20], ["tree", 64, 13], ["tree", 83, 16], ["tree small", 96, 39],
    ["tree", 88, 45], ["tree", 93, 70], ["tree small", 89, 79], ["tree", 36, 87],
    ["tree small", 7, 85], ["tree small", 56, 88], ["tree", 67, 86],
    ["clump", 8, 21], ["clump", 33, 57], ["clump", 59, 48], ["clump", 85, 58]
  ];
  const pins = Object.entries(PLACES).filter(([, place]) => districtOf(place) === area).map(([id, place]) => {
    const locked = !placeOpen(place) && mode !== "hero";
    const art = `<span aria-hidden="true" class="map-art ${place.art}"><i></i><b></b></span>`;
    const detail = id === "flowers" && flowering ? "✿ ✿ ✿" :
      id === "bakery" && save.done.includes("market-flour") ? "🥖 🍞" :
      id === "market" && save.done.includes("market-bread") ? "あさいち" : "";
    const festivalLights = area === "harbor" && save.done.includes("festival-lanterns");
    const mark = detail || (festivalLights && (id === "dock" || id === "hall") ? "🏮 🏮" : "");
    const flower = mark ? `<span class="flowering" aria-hidden="true">${mark}</span>` : "";
    const spot = FIND_SPOTS[id];
    const caption = `<span class="pin-label">${locked ? "とおれない" : mode === "hunt" && spot ? (save.found.includes(id) ? "✓ " : "• ") + place.name : place.name}</span>`;
    const style = `--x:${place.x}%;--y:${place.y}%`;
    if (mode === "hero" || locked) return `<span class="pin ${locked ? "locked" : ""}" style="${style}">${art}${flower}${caption}</span>`;
    if (mode === "hunt" && !spot) return `<span class="pin" style="${style}">${art}${caption}</span>`;
    return `<button class="pin" style="${style}" data-action="${mode === "hunt" ? "spot" : mode === "daily" ? "daily-pick" : "map-place"}" data-value="${id}" aria-label="${place.name}${mode === "hunt" && save.found.includes(id) ? "、はっけんずみ" : ""}">${art}${flower}${caption}</button>`;
  }).join("");
  return `<div class="map ${area === "village" ? "" : area + "-map"} ${mode === "hero" ? "hero-map" : ""}" ${mode === "hero" ? 'aria-hidden="true"' : ""}>
    <div class="map-river" aria-hidden="true"></div><div class="road road-one"></div><div class="road road-two"></div><div class="road road-three"></div>
    <div aria-hidden="true" class="bridge"></div>
    ${decorations.map(([type, x, y]) => `<span aria-hidden="true" class="decoration ${type}" style="--x:${x}%;--y:${y}%"></span>`).join("")}
    ${pins}
    <span class="map-compass" aria-hidden="true">✦</span>
  </div>`;
}

function playerBadge() {
  const player = currentPlayer();
  return `<span aria-hidden="true">${player.icon}</span> <span>${escapeText(player.name)}</span>`;
}

function titlePage() {
  return `<div class="title-layout">
    <section class="title-copy">
      <span class="title-kicker"><span aria-hidden="true">✦</span> 点字であそぶ、まちのゲーム</span>
      <h1>てんてん<br><span>郵便局</span></h1>
      <p>てんを よんで、てがみを とどけよう。<br>まちの ひとたちが、きみを まっているよ。</p>
      <div class="title-player">${button(playerBadge() + '<span class="player-switch">きりかえ</span>', "players", "", "paper")}</div>
      <div class="title-actions">
        ${save.started ? button("つづきから", "continue", "", "primary") : button("はじめる", "start", "", "primary") + button("つづきから", "continue", "", "quiet", "disabled")}
        ${button("点字図鑑", "book", "", "paper")}
      </div>
    </section>
    <div class="title-art">
      ${mapMarkup("hero")}
      <div class="title-envelope" aria-hidden="true"><span>✉</span><span class="post-stamp">✿</span><i></i><i></i></div>
    </div>
  </div>`;
}

function memoryGrid() {
  if (!save.done.length) return '<p>はいたつを すると、ここに おもいでが ふえるよ。</p>';
  return `<ul class="memories">${MISSIONS.filter(m => save.done.includes(m.id)).map(m =>
    `<li><span aria-hidden="true">${m.icon}</span><span>${m.memory}</span></li>`
  ).join("")}</ul>`;
}

function dueKana() {
  return Object.entries(save.errors).sort((a, b) => b[1] - a[1]).map(([kana]) => kana);
}

function hubPage() {
  const pending = MISSIONS.find(m => !save.done.includes(m.id));
  const completed = !pending;
  return `<div class="hub">
    <div class="page-head"><div><p class="eyebrow">まちの ゆうびんきょく</p><h1>${completed ? "第4章 クリア！" : MARKET_MISSIONS.includes(pending) ? "あさいちの はいたつ" : CHAPTER_TITLES[(pending.chapter || 1) - 1]}</h1></div>${progress(pending)}</div>
    ${storageAvailable ? "" : '<p class="notice">この ブラウザでは つづきが ほぞんできません。</p>'}
    <div class="town-layout">
      <section class="panel job-panel">
        <h2>${completed ? "すべて とどけたよ" : "ゆうびんうけ"}</h2>
        ${hubNote ? `<p class="notice">${hubNote}</p>` : ""}
        ${pending ? `<div class="job"><span class="job-icon" aria-hidden="true">✉</span><div><strong>${pending.title}</strong><p>${save.run ? "とちゅうの はいたつ" : pending.id === "first" ? "あんないつき" : "あたらしい いらい"}</p></div></div>
        ${button(save.run ? "はいたつに もどる" : "ふうとうを ひらく", "mission", pending.id, "primary wide")}`
        : "<p>まちの 手紙を ぜんぶ とどけて、みなとの おまつりが はじまったよ。</p>"}
        <h3>れんしゅう</h3>
        ${button(dueKana().length ? `ふくしゅう（${dueKana().length}文字）` : "点字の れんしゅう", "review", "", "paper wide")}
        <details class="history"><summary>はいたつの きろく</summary><ol>${MISSIONS.map(m =>
          `<li>${save.done.includes(m.id) ? "おとどけずみ" : m === pending ? "つぎの いらい" : "これから"} · ${m.title}</li>`).join("")}</ol></details>
      </section>
      <section class="map-panel"><h2>まちの 地図</h2>${districtTabs("district")}${mapMarkup("view", district)}${placeNote ? `<p class="notice">${placeNote}</p>` : ""}</section>
    </div>
    ${activityMenu()}
    ${workshopMenu()}
    <section class="panel album"><h2>おもいで アルバム</h2>${memoryGrid()}</section>
  </div>`;
}

function runState() {
  return replayRun || save.run;
}

function mission() {
  return MISSIONS.find(m => m.id === runState()?.id);
}

function activeCells() {
  return runState().stage === "cargo" ? mission().cargo : mission().address;
}

function activeQuiz() {
  return screen === "review" ? review : screen === "daily" ? save.daily.quiz : runState().quiz;
}

function blankQuiz(cells) {
  return { index: 0, solved: [], hints: cells.map(() => 0), values: cells.map(() => ""), feedback: "" };
}

function newMissionRun(m) {
  return { id: m.id, stage: "lesson", quiz: blankQuiz(m.address), reply: [], draft: [], replyHint: 0, replyFeedback: "" };
}

function startMission(id) {
  replayRun = null;
  if (!save.run) {
    save.run = newMissionRun(MISSIONS.find(m => m.id === id));
    persist();
  }
  hubNote = "";
  show("mission");
}

function startReplay(id) {
  if (!save.done.includes(id)) return;
  replayFinished = false;
  replayRun = newMissionRun(MISSIONS.find(m => m.id === id));
  show("mission");
}

function missionPage() {
  const m = mission();
  const run = runState();
  const steps = [["lesson", "まなぶ"], ["read", "よむ"], ...(m.cargo ? [["cargo", "えらぶ"], ["choose", "えらぶ"]] : []),
    ["map", "地図"], ...(m.room ? [["room", "ばんごう"]] : []),
    ...(m.memo ? [["memo", "メモ"]] : []), ...(m.quantity ? [["quantity", "かず"]] : []), ["visit", "とどける"], ...(m.reply ? [["reply", "へんじ"]] : [])];
  const stepName = steps.find(([stage]) => stage === run.stage)[1];
  const names = [...new Set(steps.map(([, name]) => name))];
  const bodies = {
    lesson: () => `<section class="panel lesson">
      <h2>てんの かたちを みよう</h2><p>${m.tip}</p>
      ${m.id === "first" ? `<div class="orientation"><div class="point-numbers" role="img" aria-label="左は上から1、2、3。右は上から4、5、6。">${rows.map(n => `<span aria-hidden="true">${n}</span>`).join("")}</div><p>つぶの ような まるが、てんの ある ところ。くぼんだ まるは、てんの ない ところだよ。</p></div>` : ""}
      ${lessonCards(m.lesson)}
      ${m.room || m.quantity ? numberCards(m.doors) : ""}
      <div class="controls">${button("てがみを よむ", "step", "read", "primary")}</div>
    </section>`,
    read: () => quizMarkup(m.address, runState().quiz, "あてさきを よもう"),
    cargo: () => quizMarkup(m.cargo, runState().quiz, "たのみごとを よもう"),
    choose: () => `<section class="panel"><h2>どの にもつを はこぶ？</h2>
      <p>てがみに「<strong>${m.cargo.map(c => c.kana).join("")}</strong>」と かいて あったよ。</p>
      <div class="controls">${m.choices.map(c => button(c, "cargo-choice", c, "paper")).join("")}</div>
      ${run.quiz.feedback ? `<p class="notice">${run.quiz.feedback}</p>` : ""}</section>`,
    map: () => `<section class="map-panel choice-map"><h2>「${PLACES[m.place].name}」に とどけよう</h2>
      ${mapMarkup("deliver", districtOf(PLACES[m.place]))}<div class="place-list" role="group" aria-label="地図の ばしょ">${Object.entries(PLACES)
        .filter(([, p]) => placeOpen(p) && districtOf(p) === districtOf(PLACES[m.place]))
        .map(([id, p]) => button(`<span aria-hidden="true">${p.icon}</span> ${p.name}`, "map-place", id, "paper")).join("")}</div>
      ${placeNote ? `<p class="notice">${placeNote}</p>` : ""}</section>`,
    room: () => roomMarkup(m, run),
    memo: () => memoMarkup(m.memo, run),
    quantity: () => quantityMarkup(m, run),
    visit: () => `<section class="panel visit"><div class="visit-icon" aria-hidden="true">${PLACES[m.place].icon}</div>
      <h2>${m.person}</h2><p class="speech">${m.message}</p><div class="controls">${m.reply
        ? button("へんじを つくる", "step", "reply", "primary")
        : button("はいたつ おしまい", "finish", "", "primary")}</div></section>`,
    reply: () => replyMarkup(m)
  };
  return `<div class="mission-shell"><div class="mission-top">${replayRun ? button("れんしゅうに もどる", "replay-exit", "", "quiet") : button("ゆうびんきょく", "hub", "", "quiet")}${replayRun ? "" : progress(m)}</div>
    <div class="mission-head"><p class="eyebrow">${replayRun ? "配達の やり直し" : m.id === "first" ? "はじめての いらい" : MARKET_MISSIONS.includes(m) ? "あさいちの いらい" : `第${m.chapter || 1}章の いらい`}</p><h1>${m.title}</h1>
    <ol class="steps">${names.map((name, index) => `<li ${name === stepName ? 'aria-current="step"' : ""}><span>${index + 1}</span>${name}</li>`).join("")}</ol></div>
    ${bodies[run.stage]()}
  </div>`;
}

function answerChoices(cells, index) {
  const answer = cells[index].kana;
  const m = screen === "mission" ? mission() : null;
  const completed = MISSIONS.filter(item => save.done.includes(item.id));
  const learned = completed.map(item => item.lesson).join("") + (m?.lesson || "");
  const pool = m?.id === "first" ? m.lesson : screen === "review" ?
    Object.keys(KANA_POINTS).join("") + Object.keys(EXTRA_KANA).join("") : learned;
  const points = cells[index].points;
  const distance = kana => {
    const parts = EXTRA_KANA[kana] || [KANA_POINTS[kana]];
    return Math.abs(parts.length - (cells[index].cells?.length || 1)) +
      rows.filter(point => points.includes(point) !== parts.at(-1).includes(point)).length;
  };
  const other = [...new Set(pool)].filter(c => c !== answer)
    .sort((a, b) => distance(a) - distance(b)).slice(0, 3);
  other.splice((answer.codePointAt(0) + index) % (other.length + 1), 0, answer);
  return other;
}

function quizMarkup(cells, quiz, title) {
  const { index, solved, hints, feedback } = quiz;
  const unit = cells[index];
  const { kana } = unit;
  const totalCells = cells.reduce((total, cell) => total + (cell.cells?.length || 1), 0);
  const positionLabel = i => {
    const first = cells.slice(0, i).reduce((total, cell) => total + (cell.cells?.length || 1), 0) + 1;
    return cells[i].cells?.length === 2 ? `${first}–${first + 1}` : first;
  };
  const hint = hints[index];
  const complete = solved.length === cells.length;
  const answered = solved.includes(index);
  const guided = screen === "mission" && runState().id === "first";
  const free = save.settings.mode === "free" && !guided;
  return `<section class="panel quiz">
    <div class="quiz-head"><h2>${title}</h2><span class="counter">${positionLabel(index)} / ${totalCells} マス</span></div>
    <div class="quiz-body">
      <div class="braille-board">
        <div class="cell-nav">${button("まえ", "quiz-nav", index - 1, "paper", index === 0 ? "disabled" : "")}
          ${readingCells(unit, "large", hint === 2)}
          ${button("つぎ", "quiz-nav", index + 1, "paper", index === cells.length - 1 ? "disabled" : "")}</div>
        <div class="cell-strip" aria-label="マスを えらぶ">${cells.map((cell, i) => button(solved.includes(i) ? cell.kana : String(positionLabel(i)),
          "quiz-nav", i, "paper", `aria-label="${positionLabel(i)}マスめ${solved.includes(i) ? "、" + cell.kana : ""}" ${i === index ? 'aria-current="true"' : ""}`)).join("")}</div>
        ${save.settings.voice ? button("点の ばんごうを きく", "read-dots", "", "quiet") : ""}
      </div>
      <div class="answers">
        <p><strong>${answered ? `「${kana}」が よめたね！` : "どの もじ かな？"}</strong></p>
        ${answered ? "" : free ? `<form id="answer-form"><label for="kana-input">ひらがなを 1もじ</label>
          <div class="form-line"><input id="kana-input" name="kana" value="${escapeText(quiz.values[index])}" autocomplete="off" spellcheck="false">
          <button class="btn primary" type="submit">こたえる</button></div></form>` :
          `<div class="answers-grid">${answerChoices(cells, index).map(c => button(c, "answer", c, "paper")).join("")}</div>`}
        ${feedback ? `<p class="notice">${feedback}</p>` : ""}
        ${!answered ? button("ヒント", "quiz-hint", "", "quiet") : ""}
        ${!answered && guided && hint < 2 ? `<details class="ref-help"><summary>さっきの かたちを みる</summary>${lessonCards("はなや")}</details>` : ""}
        ${!answered && hint === 2 ? `<p>ひかっている てんも、よく みてみよう。 ${readingDots(unit)}</p>` : ""}
        ${!answered && hint >= 3 ? `<div class="answer-help">${readingCells(unit, "mini")}<p>この かたちは「<strong>${kana}</strong>」。まねして こたえよう。</p></div>` : ""}
        ${!answered && !guided ? `<details class="ref-help"><summary>もじの いちらん</summary>${lessonCards([...new Set(cells.map(c => c.kana).join("") + answerChoices(cells, index).join(""))].sort((a,b) => Object.keys(KANA_POINTS).indexOf(a) - Object.keys(KANA_POINTS).indexOf(b)).join(""))}</details>` : ""}
      </div>
    </div>
    <div class="controls">${complete ? button(screen === "review" ? "れんしゅう おしまい" : screen === "daily" ? (save.daily.stage === "cargo" ? "にもつを えらぶ" : dailyMission().cargo ? "にもつの てがみを よむ" : "地図で とどける") : runState().stage === "cargo" ? "にもつを えらぶ" : "よんだ ことばを つかう",
      screen === "review" ? "review-end" : screen === "daily" ? "daily-next" : "quiz-next", "", "primary") :
      answered ? button("つぎの マスを よむ", "next-unsolved", "", "primary") : ""}</div>
  </section>`;
}

function replyMarkup(m) {
  const run = runState();
  const target = m.reply[run.reply.length];
  const ready = !target;
  return `<section class="panel quiz reply">
    <div class="quiz-head"><h2>点字で へんじを うとう</h2><span class="counter">${run.reply.length} / ${m.reply.length} マス</span></div>
    <p>${m.replyNote}</p>
    <div class="reply-strip" aria-label="うった へんじ">${m.reply.map((cell, index) =>
      `<div>${index < run.reply.length ? braille(run.reply[index], "mini") : '<span class="empty-cell" aria-hidden="true">·</span>'}<span>${cell.kana}</span></div>`
    ).join("")}</div>
    ${ready ? '<p class="notice">へんじが できたよ。ポストに いれよう！</p>' : `<div class="reply-work">
      <div><p id="current-character">いま うつ もじは「<strong>${target.kana}</strong>」</p>
      <div class="entry-grid" role="group" aria-labelledby="current-character">${rows.map(point =>
        button(point, "toggle-point", point, run.draft.includes(point) ? "point raised" : "point",
          `aria-label="${point}の点" aria-pressed="${run.draft.includes(point)}"`)
      ).join("")}</div></div>
      <div class="reply-instructions"><p>ある てんを おして、<br>「1マス けってい」を おそう。</p>
        ${button("ヒント", "reply-hint", "", "quiet")}
        ${run.replyHint === 2 ? `<p>まず ${target.points[0]}の てんを おしてみよう。</p>` : ""}
        ${run.replyHint >= 3 ? `<div class="answer-help">${braille(target.points, "mini")}<p>${dotsText(target.points)}を おそう。</p></div>` : ""}
      </div></div>`}
    ${run.replyFeedback ? `<p class="notice">${run.replyFeedback}</p>` : ""}
    <div class="controls">${ready ? button("ポストに いれる", "finish", "", "primary") : button("1マス けってい", "reply-commit", "", "primary")}
      ${button("1マス もどす", "reply-back", "", "paper", run.reply.length ? "" : "disabled")}
    </div>
  </section>`;
}

function reviewPage() {
  return `<div class="mission-shell"><div class="mission-top">${button("ゆうびんきょく", "hub", "", "quiet")}</div>
    <div class="mission-head"><p class="eyebrow">よむ れんしゅう</p><h1>点字の ふくしゅう</h1></div>
    ${quizMarkup(review.cells, review, "てんの かたちを よもう")}</div>`;
}

function subpage(title, body) {
  return `<div class="mission-shell reference"><div class="mission-top">${button("もどる", "back", "", "quiet")}</div>
    <div class="mission-head"><h1>${title}</h1></div>${body}</div>`;
}

function bookPage() {
  const learned = new Set(MISSIONS.filter(m => save.done.includes(m.id) || save.run?.id === m.id)
    .flatMap(m => [...m.lesson].filter(kana => ROWS.some(([, chars]) => chars.includes(kana)))));
  return subpage("点字図鑑", `<section class="panel"><p>たて3つ、よこ2つで 1マス。左は 1・2・3、右は 4・5・6。<br>「${learned.size} / 46 もじ」は、いらいで であった もじの かずだよ。</p>
    ${ROWS.map(([name, chars]) => `<section class="book-row"><h2>${name}</h2>${lessonCards(chars)}</section>`).join("")}
    <section class="book-row"><h2>にごる 音・まるの つく 音</h2>${lessonCards(Object.keys(EXTRA_KANA).join(""))}</section>
    <section class="book-row"><h2>小さい つ</h2>${lessonCards("っ")}</section>
    <section class="book-row"><h2>数や 部屋の ばんごう</h2>${numberCards(["1", "2", "3", "12"])}</section></section>`);
}

function settingsPage() {
  return subpage("設定", `<section class="panel options">
    <label>よむ ときの こたえかた<select data-setting="mode">
      <option value="choice" ${save.settings.mode === "choice" ? "selected" : ""}>えらんで こたえる</option>
      <option value="free" ${save.settings.mode === "free" ? "selected" : ""}>うって こたえる</option></select></label>
    <label><input type="checkbox" data-setting="large" ${save.settings.large ? "checked" : ""}> 文字と 点字を 大きくする</label>
    <label><input type="checkbox" data-setting="contrast" ${save.settings.contrast ? "checked" : ""}> はっきりした 色にする</label>
    <label><input type="checkbox" data-setting="voice" ${save.settings.voice ? "checked" : ""} ${"speechSynthesis" in window ? "" : "disabled"}> 点の ばんごうなどを よみあげる</label>
    <p>キーボードでは Tab で うつって、Enter や Space で ボタンを おせるよ。</p>
  </section>`);
}

function aboutPage() {
  return subpage("遊び方・点字について", `<section class="panel about">
    <h2>てがみを とどけよう</h2>
    <ol><li>ふうとうを ひらいて、あてさきを よむ。</li><li>地図で ばしょを さがして、てがみを とどける。</li><li>へんじが あるときは、6つの 点で うって ポストに いれる。</li></ol>
    <h2>画面の 点字と 本物の 点字</h2>
    <p>この ゲームでは、画面で 点の 場所を たしかめるよ。紙などの 点字は、もりあがった 点を 指で さわって よむよ。学童でも、点字の 本や カードが あったら、指で さわってみよう。</p>
    <h2>点字の 資料</h2>
    <ul><li><a href="https://www.braille.jp/data/yonndemiyo.html" target="_blank" rel="noopener">日本点字委員会「点字を読んでみよう！」</a></li><li><a href="https://www.braille.jp/data/hyoukiho.html" target="_blank" rel="noopener">日本点字委員会『日本点字表記法 2018年版』</a></li></ul>
  </section>`);
}

const views = { sort: sortPage, proof: proofPage, practice: practicePage, stamps: stampsPage, players: playersPage, "player-form": playerFormPage, daily: dailyPage, maker: makerPage, hunt: huntPage, title: titlePage, hub: hubPage, mission: missionPage, review: reviewPage, book: bookPage, settings: settingsPage, about: aboutPage };

function render(focus = "", keepScroll = false) {
  document.documentElement.classList.toggle("high-contrast", save.settings.contrast);
  document.documentElement.classList.toggle("large-text", save.settings.large);
  document.querySelector("#player-menu").innerHTML = playerBadge();
  main.innerHTML = views[screen]();
  if (focus) {
    const target = main.querySelector(focus) || main;
    if (!target.matches("input, button, select, [tabindex]")) target.tabIndex = -1;
    target.focus({ preventScroll: true });
  }
  if (keepScroll && focus) {
    const current = document.activeElement.getBoundingClientRect();
    if (current.bottom > window.innerHeight || current.top < 0) {
      document.activeElement.scrollIntoView({ block: "nearest" });
    }
  }
  if (!keepScroll && focus) window.scrollTo(0, 0);
}

function show(target) {
  placeNote = "";
  if (target === "title" || target === "hub") replayRun = null;
  if (target === "hub" && !save.started) {
    show("title");
    return;
  }
  screen = target;
  render("h1");
}

function openReference(target) {
  if (!["book", "settings", "about", "players", "player-form"].includes(screen)) previousScreen = screen;
  show(target);
}

function setStage(stage) {
  runState().stage = stage;
  if (stage === "cargo") runState().quiz = blankQuiz(mission().cargo);
  if (stage === "choose") runState().quiz.feedback = "";
  persist();
  placeNote = "";
  render(".panel h2, .choice-map h2");
  if (stage === "visit") speak(mission().message);
  if (stage === "read" || stage === "cargo") speak(readingDots(activeCells()[0]));
}

function visitPlace(id, fromList = false) {
  const place = PLACES[id];
  if (screen === "hub") {
    placeNote = id === "flowers" && save.done.includes("seeds")
      ? "はなやの みせさきに、たくさん はなが さいているよ。"
      : `${place.name}を みつけたよ。`;
  } else if (id === mission().place) {
    advanceDelivery("map");
    return;
  } else {
    placeNote = `ここは「${place.name}」。てがみの あてさきと くらべてみよう。`;
  }
  render(`${fromList ? ".place-list" : ".map"} [data-value="${id}"]`, true);
  say(placeNote);
}

function quizCells() {
  return screen === "review" ? review.cells : screen === "daily" ? dailyCells() : activeCells();
}

function gotoCell(index) {
  const quiz = activeQuiz();
  const cells = quizCells();
  if (!cells[index]) return;
  quiz.index = index;
  quiz.feedback = "";
  if (screen === "mission" || screen === "daily") persist();
  render(`.cell-strip [data-value="${index}"]`, true);
  say(readingDots(cells[index]));
  speak(readingDots(cells[index]));
}

function recordMistake(kana) {
  if (!replayRun) save.errors[kana] = (save.errors[kana] || 0) + 1;
}

function answer(value) {
  const quiz = activeQuiz();
  const { index } = quiz;
  const { kana } = quizCells()[index];
  if (quiz.solved.includes(index)) return;
  const normalized = normalizeKana(value);
  if (normalized === kana) {
    quiz.solved.push(index);
    quiz.feedback = "";
    if (screen === "review" || screen === "daily") delete save.errors[kana];
    say(`「${kana}」が よめたね！`);
    speak(`こたえは、${kana}。`);
    persist();
    render(".controls .primary", true);
    return;
  }
  if (normalized) recordMistake(kana);
  quiz.feedback = normalized ? "もう いちど、てんの ばしょを みてみよう。" : "ひらがなを 1もじ いれてね。";
  persist();
  render(document.activeElement?.dataset.action === "answer" ? `[data-action="answer"][data-value="${value}"]` : "#kana-input", true);
  say(quiz.feedback);
  speak(quiz.feedback);
}

function quizHint() {
  const quiz = activeQuiz();
  const { index } = quiz;
  const cell = quizCells()[index];
  const hint = Math.min(3, quiz.hints[index] + 1);
  quiz.hints[index] = hint;
  quiz.feedback = hint === 1 ? "うえから じゅんに、てんが ある ところを みよう。" : "";
  persist();
  render('[data-action="quiz-hint"]', true);
  const cue = hint === 1 ? quiz.feedback : hint === 2 ? readingDots(cell) : `こたえは、${cell.kana}。`;
  say(cue);
  speak(cue);
}

function startReview() {
  const chars = dueKana().slice(0, 6).join("") || (save.done.length ? "はなや" : "あいうえお");
  const cells = word(chars);
  review = { ...blankQuiz(cells), cells };
  show("review");
}

function finishMission() {
  const m = mission();
  if (replayRun) {
    replayRun = null;
    replayFinished = true;
    show("practice");
    say("配達の やり直しが おわったよ。");
    return;
  }
  save.done.push(m.id);
  save.run = null;
  persist();
  hubNote = m.id === "woods" ? "第1章 クリア！ えきまえ通りが ひらいたよ。" :
    m.id === "room-3" ? "第2章 クリア！ あさいちの れんぞく はいたつが とどいたよ。" :
    m.id === "market-note" ? "みなと通りが ひらいたよ。第3章で 配達メモを よもう。" :
    m.id === "memo-dock" ? "第3章 クリア！ みなとの おまつりを じゅんびしよう。" :
    m.id === "festival-reply" ? "第4章 クリア！ みなとの おまつりが はじまったよ。" :
    m.id === "lane" ? "あたらしい みちが ひらいたよ。にわと もりにも いける！" :
    `おとどけ かんりょう。「${m.memory}」が アルバムに ふえたよ。`;
  show("hub");
  say(hubNote);
  speak(hubNote);
}

function togglePoint(control, point, draft) {
  const index = draft.indexOf(point);
  if (index < 0) draft.push(point);
  else draft.splice(index, 1);
  draft.sort((a, b) => a - b);
  control.setAttribute("aria-pressed", String(index < 0));
  control.classList.toggle("raised", index < 0);
}

function commitReply() {
  const run = runState();
  const target = mission().reply[run.reply.length];
  if (dotsText(run.draft) === dotsText(target.points)) {
    run.reply.push(run.draft);
    run.draft = [];
    run.replyHint = 0;
    run.replyFeedback = "";
    persist();
    const cue = `「${target.kana}」が うてたね！`;
    render('[data-action="toggle-point"], [data-action="finish"]', true);
    say(cue);
    speak(cue);
    return;
  }
  if (run.draft.length) recordMistake(target.kana);
  run.replyFeedback = run.draft.length ? "てんの ばしょを もう いちど たしかめよう。" : "6つの うち、ある てんを おしてね。";
  persist();
  render('[data-action="reply-commit"]', true);
  say(run.replyFeedback);
  speak(run.replyFeedback);
}

function backReply() {
  const run = runState();
  if (!run.reply.length) return;
  run.draft = run.reply.pop();
  run.replyHint = 0;
  run.replyFeedback = "";
  persist();
  render('[data-action="toggle-point"]', true);
  say("1マス もどしたよ。");
}

function replyHint() {
  const run = runState();
  const { points } = mission().reply[run.reply.length];
  run.replyHint = Math.min(3, run.replyHint + 1);
  run.replyFeedback = run.replyHint === 1 ? "6つの どこに てんが あったか おもいだそう。" : "";
  persist();
  render('[data-action="reply-hint"]', true);
  const cue = run.replyFeedback || (run.replyHint === 2 ? `まず ${points[0]}の てん。` : dotsText(points));
  say(cue);
  speak(cue);
}

const actions = {
  title: () => show("title"),
  start: () => {
    save.started = true;
    persist();
    show("hub");
  },
  continue: () => show(save.run ? "mission" : "hub"),
  hub: () => show("hub"),
  book: () => openReference("book"),
  settings: () => openReference("settings"),
  players: () => openReference("players"),
  "player-select": selectPlayer,
  "player-add": () => openPlayerForm(false),
  "player-edit": () => openPlayerForm(true),
  "player-form-back": () => show("players"),
  about: () => openReference("about"),
  back: () => show(previousScreen),
  mission: startMission,
  step: setStage,
  "map-place": (value, control) => visitPlace(value, Boolean(control.closest(".place-list"))),
  "quiz-nav": value => gotoCell(Number(value)),
  "quiz-hint": quizHint,
  "read-dots": () => speak(readingDots(quizCells()[activeQuiz().index])),
  answer,
  "next-unsolved": () => gotoCell(quizCells().findIndex((_, i) => !activeQuiz().solved.includes(i))),
  "quiz-next": () => {
    const run = runState();
    setStage(run.stage === "cargo" ? "choose" : mission().cargo ? "cargo" : "map");
  },
  "cargo-choice": value => {
    if (mission().cargo.map(c => c.kana).join("") === value) {
      setStage("map");
      return;
    }
    runState().quiz.feedback = "てがみで よんだ ことばと、くらべて みよう。";
    persist();
    render(`[data-action="cargo-choice"][data-value="${value}"]`, true);
    say(runState().quiz.feedback);
  },
  review: startReview,
  "review-end": () => {
    hubNote = "ふくしゅうが おわったよ。";
    show("hub");
  },
  "toggle-point": (value, control) => {
    togglePoint(control, Number(value), runState().draft);
    persist();
  },
  "reply-commit": commitReply,
  "reply-back": backReply,
  "reply-hint": replyHint,
  finish: finishMission,
  ...activityActions,
  ...workshopActions
};

document.addEventListener("click", event => {
  const control = event.target.closest("[data-action]");
  if (control) actions[control.dataset.action]?.(control.dataset.value, control);
});

document.addEventListener("input", event => {
  if (event.target.id !== "kana-input") return;
  const quiz = activeQuiz();
  quiz.values[quiz.index] = event.target.value;
  if (screen === "mission" || screen === "daily") persist();
});

document.addEventListener("submit", event => {
  if (event.target.id === "answer-form") {
    event.preventDefault();
    answer(new FormData(event.target).get("kana"));
  } else if (event.target.id === "player-form") {
    event.preventDefault();
    applyPlayerForm(event.target);
  } else if (event.target.id === "letter-form") {
    event.preventDefault();
    prepareLetter(new FormData(event.target).get("secret"));
  } else if (event.target.id === "letter-answer-form") {
    event.preventDefault();
    checkLetter(new FormData(event.target).get("reading"));
  }
});

document.addEventListener("change", event => {
  const key = event.target.dataset.setting;
  if (!key) return;
  save.settings[key] = key === "mode" ? event.target.value : event.target.checked;
  persist();
  render(`[data-setting="${key}"]`, true);
  if (key === "voice" && save.settings.voice) speak("よみあげを はじめるよ。");
});

render();
