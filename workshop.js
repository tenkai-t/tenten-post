"use strict";

const SORT_ROUNDS = {
  2: [["はなや", "ぱんや"], ["いけ", "にわ"], ["かいかん", "いちば"]],
  3: [["いえ", "えき", "いけ"], ["はなや", "ぱんや", "いすや"], ["もり", "くら", "こみち"]],
  5: [["はなや", "ぱんや", "にわ", "もり", "いけ"], ["いえ", "えき", "いすや", "くら", "いちば"]]
};
const PROOF_CARDS = [
  { text: "はなや", index: 0, point: 6 },
  { text: "いけ", index: 1, point: 2 },
  { text: "ぱんや", index: 0, point: 5 },
  { text: "きって", index: 1, point: 5 }
];
const STAMPS = [
  { id: "first", icon: "🌷", name: "はじめての 配達", earned: () => save.done.includes("first") },
  { id: "door", icon: "🔑", name: "部屋番号を 読んだ", earned: () => save.done.includes("room-2") },
  { id: "reply", icon: "✉️", name: "点字で 返信した", earned: () => save.done.includes("seeds") },
  { id: "festival", icon: "🏮", name: "みなとの おまつり", earned: () => save.done.includes("festival-reply") },
  { id: "sort", icon: "📮", name: "仕分けを 1回 おえた", earned: () => save.workshop.sort > 0 },
  { id: "proof", icon: "🔍", name: "点字を 1回 なおした", earned: () => save.workshop.proof > 0 },
  { id: "practice", icon: "⭐", name: "自由練習を 1回 おえた", earned: () => save.workshop.practice > 0 }
];
const PRACTICE_LABELS = { number: "部屋番号だけ", memo: "短い メモだけ", write: "点字を 打つだけ" };
const PRACTICE_WORDS = ["ねこ", "はな", "ぱん", "きって"];

let sorting = null;
let proof = null;
let practice = null;
let replayRun = null;
let replayFinished = false;

function resetWorkshop() {
  sorting = null;
  proof = null;
  practice = null;
  replayRun = null;
  replayFinished = false;
}

function workshopMenu() {
  const items = [
    ["sort", "📮", "仕分けセンター", "封筒を 配達袋に 入れる"],
    ["proof", "🔍", "点字の 校正係", "まちがった 点を 打ちなおす"],
    ["practice", "✏️", "配達の やり直し・自由練習", "すきな れんしゅうを えらぶ"],
    ["stamps", "🏷️", "切手コレクション", "あつめた 切手を みる"]
  ];
  return `<section class="panel activity-panel"><h2>ゆうびんきょくの おしごと</h2><div class="activity-grid workshop-grid">${items.map(([id, icon, name, caption]) =>
    button(`<span aria-hidden="true">${icon}</span><strong>${name}</strong><small>${caption}</small>`, id, "", "paper activity")
  ).join("")}</div></section>`;
}

function wordMarkup(text, variant = "mini") {
  return `<span class="workshop-word">${word(text).map(unit => readingCells(unit, variant)).join("")}</span>`;
}

function pointsPanel(draft, action, label) {
  return `<div class="entry-grid" role="group" aria-label="${label}">${rows.map(point =>
    button(point, action, point, draft.includes(point) ? "point raised" : "point",
      `aria-label="${point}の点" aria-pressed="${draft.includes(point)}"`)
  ).join("")}</div>`;
}

function notice(text) {
  return text ? `<p class="notice">${text}</p>` : "";
}

function startSorting(value) {
  const rounds = SORT_ROUNDS[value];
  const round = rounds[save.workshop.sort % rounds.length];
  const bags = [...round.slice(1), round[0]];
  sorting = { size: value, targets: round, bags, assigned: [], selected: null, zoom: false, feedback: "", done: false };
  show("sort");
}

function sortPage() {
  const data = sorting;
  const sizes = `<div class="controls" role="group" aria-label="手紙の 数">${Object.keys(SORT_ROUNDS).map(n =>
    button(`${n}通モード`, "sort-start", n, "paper", `aria-pressed="${n === data?.size}"`)).join("")}</div>`;
  const body = !data ? '<p>手紙を 見て、どの 袋に 入れるか えらぼう。</p>' : data.done ?
    `<h2>${data.targets.length}通の 仕分けが できたよ！</h2><div class="controls">${button("つぎの 仕分け", "sort-start", data.size, "primary")}</div>` :
    `<p>封筒を えらんでから、あてさきの 袋を おそう。${data.assigned.length} / ${data.targets.length}通</p>
    <div class="workshop-grid envelope-grid" role="group" aria-label="封筒">${data.targets.map((target, i) =>
      button(`<span>封筒 ${i + 1}${data.assigned.includes(i) ? " · 仕分けずみ" : ""}</span>${wordMarkup(target)}`,
        "sort-select", i, "paper envelope-card", data.assigned.includes(i) ? "disabled" : `aria-pressed="${data.selected === i}"`)
    ).join("")}</div>
    ${data.selected !== null ? `<div class="controls">${button(data.zoom ? "拡大を とじる" : "点字を 大きく 見る", "sort-zoom", "", "quiet")}</div>` : ""}
    ${data.zoom && data.selected !== null ? `<div class="word-cells">${wordMarkup(data.targets[data.selected], "large")}</div>` : ""}
    <div class="controls" role="group" aria-label="配達袋">${data.bags.map(target =>
      button(`${target} の 袋`, "sort-bag", target, "paper")).join("")}</div>
    ${notice(data.feedback)}
    <details class="ref-help"><summary>袋の 点字の 見本</summary><div class="workshop-grid">${data.targets.map(target =>
      `<div class="kana-card"><strong>${target}</strong>${wordMarkup(target)}</div>`).join("")}</div></details>`;
  return activityShell("仕分けセンター", `<section class="panel">${sizes}<div class="workshop-body">${body}</div></section>`);
}

function assignEnvelope(target) {
  const data = sorting;
  if (data.selected === null) {
    data.feedback = "まず 封筒を えらんでね。";
  } else if (data.targets[data.selected] !== target) {
    data.feedback = "ちがう 袋だよ。封筒の 点を もういちど 見てみよう。";
  } else {
    data.assigned.push(data.selected);
    data.selected = null;
    data.zoom = false;
    if (data.assigned.length === data.targets.length) {
      data.done = true;
      creditWorkshop("sort");
      render(".workshop-body h2", true);
      say("ぜんぶの 封筒を 仕分けできたよ！");
      return;
    }
    data.feedback = "正しい 袋に 入ったよ。つぎの 封筒を えらぼう。";
    render('[data-action="sort-select"]:not(:disabled)', true);
    say(data.feedback);
    return;
  }
  render(`[data-action="sort-bag"][data-value="${target}"]`, true);
  say(data.feedback);
}

function proofCard() {
  return PROOF_CARDS[proof.round];
}

function proofExpected() {
  return word(proofCard().text).flatMap(unit => unit.cells);
}

function proofPage() {
  const card = proofCard();
  const expected = proofExpected();
  const submitted = proof.done ? expected : expected.map((points, i) => i === card.index ?
    rows.filter(point => points.includes(point) !== (point === card.point)).sort((a, b) => a - b) : points);
  return activityShell("点字の 校正係", `<section class="panel"><h2>${proof.done ? "正しい あてさきに なおせたよ！" : "ちがう マスを さがそう"}</h2>
    <p>あてさきの 控えと 封筒を くらべて、ちがう マスを 1つ えらぼう。</p>
    <h3>あてさきの 控え「${card.text}」</h3>
    <div class="proof-row">${expected.map((points, i) => `<div class="kana-card"><small>${i + 1}</small>${braille(points, "mini")}</div>`).join("")}</div>
    <h3>封筒の 点字</h3>
    <div class="proof-row">${submitted.map((points, i) =>
      proof.done ? `<div class="kana-card"><small>${i + 1}</small>${braille(points, "mini")}</div>` :
      button(`<small>${i + 1}</small>${braille(points, "mini")}`, "proof-select", i, "paper proof-cell",
        `aria-label="${i + 1}マスめ、${dotsText(points)}" aria-pressed="${proof.selected === i}"`)
    ).join("")}</div>
    ${proof.selected !== null && !proof.done ? `<h3>${proof.selected + 1}マスめを 正しく 打とう</h3>
      ${pointsPanel(proof.draft, "proof-point", "打ちなおす 点")}
      <div class="controls">${button("うちなおす", "proof-commit", "", "primary")}</div>` : ""}
    ${notice(proof.feedback)}
    ${proof.done ? `<div class="controls">${button("つぎの 封筒", "proof", "", "primary")}</div>` : ""}
  </section>`);
}

function selectProofCell(value) {
  if (Number(value) !== proofCard().index) {
    proof.selected = null;
    proof.feedback = "その マスは 控えと おなじだよ。ほかの マスも 見くらべよう。";
    render(`[data-action="proof-select"][data-value="${value}"]`, true);
    say(proof.feedback);
    return;
  }
  proof.selected = Number(value);
  proof.draft = [];
  proof.feedback = "まちがった マスを みつけたね。控えと おなじ 点を 打とう。";
  render('[data-action="proof-point"]', true);
  say(proof.feedback);
}

function commitProof() {
  if (dotsText(proof.draft) !== dotsText(proofExpected()[proof.selected])) {
    proof.feedback = "控えの マスと くらべて、点を えらびなおそう。";
    render('[data-action="proof-commit"]', true);
    say(proof.feedback);
    return;
  }
  proof.done = true;
  proof.feedback = "";
  creditWorkshop("proof");
  render(".panel h2", true);
  say("正しい あてさきに なおせたよ！");
}

function practicePage() {
  const completed = MISSIONS.filter(m => save.done.includes(m.id));
  const chooser = `<section class="panel"><h2>ひとつずつ れんしゅう</h2>
    <div class="controls">${Object.entries(PRACTICE_LABELS).map(([id, label]) => button(label, "practice-start", id, "paper")).join("")}</div></section>`;
  if (!practice) return activityShell("配達の やり直し・自由練習", `${chooser}<section class="panel activity-panel"><h2>おわった 配達を やり直す</h2>
    ${replayFinished ? '<p class="notice">配達の やり直しが おわったよ。</p>' : ""}
    ${completed.length ? `<ul class="replay-list">${completed.map(m => `<li>${button(m.title, "replay-start", m.id, "paper")}</li>`).join("")}</ul>` :
      '<p>はじめての 配達を おえると、その いらいを やり直せるよ。</p>'}</section>`);
  const { type, done, feedback, draft, index, item } = practice;
  const choiceBody = done ? "" : type === "number" ? numberPractice(item) :
    type === "memo" ? memoPractice(item) : writePractice(item, index, draft);
  return activityShell("自由練習", `<section class="panel"><h2>${PRACTICE_LABELS[type]}</h2>
    ${done ? `<p class="notice">できたね！ れんしゅう おしまい。</p><div class="controls">${button("つぎの れんしゅう", "practice-start", type, "primary")}</div>` : choiceBody}
    ${notice(feedback)}<div class="controls">${button("れんしゅうを えらびなおす", "practice", "", "quiet")}</div></section>`);
}

function numberPractice(answer) {
  return `<p>点字を 読んで、ばんごうを えらぼう。</p><div class="number-envelope">${readingCells(numberUnit(answer), "large")}</div>
    <div class="controls">${["1", "2", "3", "12"].map(n => button(`${n}ごうしつ`, "practice-answer", n, "paper")).join("")}</div>
    <details class="ref-help"><summary>ばんごうの 見本</summary>${numberCards(["1", "2", "3", "12"])}</details>`;
}

function memoPractice(item) {
  return `<p>点字の メモを 読んで、あう ばしょを えらぼう。</p>
    <div class="memo-paper">${item.text.split(" ").map((part, i) => `${i ? '<span class="memo-space" role="img" aria-label="空白1マス"></span>' : ""}
      <span class="memo-word">${wordMarkup(part, "large")}</span>`).join("")}</div>
    <div class="controls">${item.choices.map(choice => button(choice, "practice-answer", choice, "paper")).join("")}</div>
    <details class="ref-help"><summary>はじめの ことばの ヒント</summary><p>${item.text.split(" ")[0]}</p></details>`;
}

function writePractice(item, index, draft) {
  return `<p>「${item.text}」を 打とう。${index + 1} / ${item.cells.length}マス</p>
    ${pointsPanel(draft, "practice-point", "点字を 打つ")}
    <div class="controls">${button("1マス けってい", "practice-write", "", "primary")}</div>
    <details class="ref-help"><summary>いまの マスの 見本</summary>${braille(item.cells[index], "mini")}</details>`;
}

function startPractice(type) {
  const count = save.workshop.practice;
  const text = PRACTICE_WORDS[count % PRACTICE_WORDS.length];
  const item = type === "number" ? ["2", "3", "12", "1"][count % 4] :
    type === "memo" ? MEMO_MISSIONS[count % MEMO_MISSIONS.length].memo :
    { text, cells: word(text).flatMap(unit => unit.cells) };
  practice = { type, item, index: 0, draft: [], feedback: "", done: false };
  show("practice");
}

function completePractice() {
  practice.done = true;
  practice.feedback = "";
  creditWorkshop("practice");
  render(".panel h2", true);
  say("できたね！ れんしゅう おしまい。");
}

function checkPractice(value) {
  const target = practice.type === "memo" ? practice.item.answer : practice.item;
  if (value === target) {
    completePractice();
  } else {
    practice.feedback = "点字を もういちど 見てみよう。";
    render(`[data-action="practice-answer"][data-value="${value}"]`, true);
    say(practice.feedback);
  }
}

function commitPractice() {
  if (dotsText(practice.draft) !== dotsText(practice.item.cells[practice.index])) {
    practice.feedback = "もういちど 点の ばしょを たしかめよう。";
    render('[data-action="practice-write"]', true);
    say(practice.feedback);
    return;
  }
  practice.index += 1;
  practice.draft = [];
  practice.feedback = "";
  if (practice.index === practice.item.cells.length) {
    completePractice();
  } else {
    render('[data-action="practice-point"]', true);
    say(`つぎは ${practice.index + 1}マスめ。`);
  }
}

function creditWorkshop(key) {
  save.workshop[key] += 1;
  persist();
}

function stampsPage() {
  const earned = STAMPS.filter(stamp => stamp.earned()).length;
  return activityShell("切手コレクション", `<section class="panel"><h2>あつめた 切手 ${earned} / ${STAMPS.length}枚</h2>
    <ul class="stamp-grid">${STAMPS.map(stamp => `<li><span class="postage-stamp" aria-hidden="true">${stamp.earned() ? stamp.icon : "？"}</span>
      <strong>${stamp.name}</strong><small>${stamp.earned() ? "もっている" : "これから"}</small></li>`).join("")}</ul>
    <p>あつめた 切手は、手紙メーカーで 封筒に はれるよ。</p>
    <div class="controls">${button("手紙メーカーへ", "maker", "", "paper")}</div></section>`);
}

function letterStampPicker() {
  const stamps = STAMPS.filter(stamp => stamp.earned());
  if (!stamps.length) return "";
  return `<h3>ふうとうに はる 切手</h3><div class="controls" role="group" aria-label="ふうとうに はる 切手">
    ${button("切手なし", "letter-stamp", "", "paper", `aria-pressed="${!letter.stamp}"`)}
    ${stamps.map(stamp => button(`${stamp.icon} ${stamp.name}`, "letter-stamp", stamp.id, "paper", `aria-pressed="${stamp.id === letter.stamp}"`)).join("")}</div>`;
}

function letterStamp() {
  const stamp = STAMPS.find(item => item.id === letter.stamp && item.earned());
  return stamp ? `<div class="letter-postage"><span class="postage-stamp" role="img" aria-label="${stamp.name}の 切手">${stamp.icon}</span></div>` : "";
}

const workshopActions = {
  sort: () => { sorting = null; show("sort"); },
  "sort-start": startSorting,
  "sort-select": value => {
    sorting.selected = Number(value);
    sorting.feedback = "";
    render(`[data-action="sort-select"][data-value="${value}"]`, true);
  },
  "sort-zoom": () => { sorting.zoom = !sorting.zoom; render('[data-action="sort-zoom"]', true); },
  "sort-bag": assignEnvelope,
  proof: () => {
    proof = { round: save.workshop.proof % PROOF_CARDS.length, selected: null, draft: [], feedback: "", done: false };
    show("proof");
  },
  "proof-select": selectProofCell,
  "proof-point": (value, control) => togglePoint(control, Number(value), proof.draft),
  "proof-commit": commitProof,
  practice: () => { practice = null; replayFinished = false; show("practice"); },
  "practice-start": startPractice,
  "practice-answer": checkPractice,
  "practice-point": (value, control) => togglePoint(control, Number(value), practice.draft),
  "practice-write": commitPractice,
  "replay-start": id => startReplay(id),
  "replay-exit": () => { replayRun = null; show("practice"); },
  stamps: () => show("stamps"),
  "letter-stamp": value => {
    letter.stamp = value;
    render('[data-action="letter-stamp"][aria-pressed="true"]', true);
  }
};
