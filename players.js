"use strict";

const PLAYER_INDEX_KEY = "tenten-post.players.v1";
const LEGACY_SAVE_KEY = "tenten-post.v1";
const DEFAULT_PLAYER_ID = "first";
const PLAYER_ICONS = ["✉️", "🌷", "🦆", "🥖", "🍀", "⭐", "🌙", "🐿️"];
const sessionData = new Map();
const unsavedKeys = new Set();

function readStorage(key) {
  if (unsavedKeys.has(key)) return sessionData.get(key) ?? null;
  try {
    return JSON.parse(localStorage.getItem(key)) ?? sessionData.get(key) ?? null;
  } catch {
    return sessionData.get(key) ?? null;
  }
}

function writeStorage(key, value) {
  sessionData.set(key, value);
  try {
    localStorage.setItem(key, JSON.stringify(value));
    unsavedKeys.delete(key);
    return true;
  } catch {
    unsavedKeys.add(key);
    return false;
  }
}

function playerIndex() {
  const saved = readStorage(PLAYER_INDEX_KEY);
  if (saved?.players?.length) return saved;
  return { selected: DEFAULT_PLAYER_ID, players: [
    { id: DEFAULT_PLAYER_ID, name: "プレイヤー1", icon: PLAYER_ICONS[0] }
  ] };
}

function playerSaveKey(id) {
  return `tenten-post.player.${id}.v1`;
}

function playerSave(id) {
  return readStorage(playerSaveKey(id)) ?? (id === DEFAULT_PLAYER_ID ? readStorage(LEGACY_SAVE_KEY) : null);
}

function currentPlayer() {
  return playerIndex().players.find(player => player.id === playerId);
}

function playersPage() {
  const { players } = playerIndex();
  const player = currentPlayer();
  const cards = players.map(item => {
    const data = item.id === playerId ? save : playerSave(item.id);
    const status = !data?.started ? "まだ あそんでいない" : `配達 ${data.done?.length || 0}件`;
    return button(`<span class="player-icon" aria-hidden="true">${item.icon}</span>
      <span><strong>${escapeText(item.name)}</strong><small>${item.id === playerId ? "いまの プレイヤー・" : ""}${status}</small></span>`,
      "player-select", item.id, "paper player-card", `aria-pressed="${item.id === playerId}"`);
  }).join("");
  return subpage("プレイヤーを えらぶ", `<section class="panel">
    <p>自分の 名前や マークを えらぶと、この 端末で つづきから あそべるよ。</p>
    <div class="player-grid">${cards}</div>
    <div class="controls">${button("プレイヤーを ふやす", "player-add", "", "primary")}
      ${button(`${escapeText(player.name)}を へんこう`, "player-edit", "", "paper")}</div>
    ${storageAvailable ? "" : '<p class="notice">この ブラウザでは、画面を とじると きろくが のこりません。</p>'}
  </section>`);
}

let playerEditing = false;
let playerFormFeedback = "";
let playerFormDraft = null;

function playerFormPage() {
  const player = playerFormDraft || (playerEditing ? currentPlayer() : { name: "", icon: PLAYER_ICONS[0] });
  return `<div class="mission-shell"><div class="mission-head"><h1>${playerEditing ? "プレイヤーを へんこう" : "プレイヤーを ふやす"}</h1></div><section class="panel">
    <p>ニックネームと マークを えらぼう。</p>
    <form id="player-form">
      <label for="player-name">ニックネーム</label>
      <input class="player-name" id="player-name" name="name" value="${escapeText(player.name)}" maxlength="16" autocomplete="off" required>
      <fieldset class="player-icons"><legend>マーク</legend>${PLAYER_ICONS.map((icon, index) =>
        `<label><input type="radio" name="icon" value="${index}" ${icon === player.icon ? "checked" : ""}><span>${icon}</span></label>`).join("")}</fieldset>
      ${playerFormFeedback ? `<p class="notice">${playerFormFeedback}</p>` : ""}
      <div class="controls"><button type="submit" class="btn primary">きめる</button>${button("もどる", "player-form-back", "", "paper")}</div>
    </form>
  </section></div>`;
}

function selectPlayer(id) {
  if (!playerIndex().players.some(player => player.id === id)) return;
  if (id !== playerId) {
    const index = playerIndex();
    storageAvailable = writeStorage(PLAYER_INDEX_KEY, { ...index, selected: id });
    playerId = id;
    save = load();
    review = null;
    resetWorkshop();
    letter = blankLetter();
    huntArea = "village";
    huntSpot = "";
    huntFeedback = "";
    huntHint = false;
    district = "village";
    hubNote = "";
    if ("speechSynthesis" in window) speechSynthesis.cancel();
  }
  previousScreen = "title";
  show("title");
  say(`${currentPlayer().name}で あそぶよ。`);
}

function openPlayerForm(editing) {
  playerEditing = editing;
  playerFormDraft = null;
  playerFormFeedback = "";
  show("player-form");
}

function applyPlayerForm(form) {
  const values = new FormData(form);
  const name = String(values.get("name") || "").trim();
  const icon = PLAYER_ICONS[Number(values.get("icon"))] || PLAYER_ICONS[0];
  const index = playerIndex();
  const comparison = name.normalize("NFKC").toLowerCase();
  if (!name || index.players.some(item =>
    !(playerEditing && item.id === playerId) && item.name.normalize("NFKC").toLowerCase() === comparison)) {
    playerFormDraft = { name, icon };
    playerFormFeedback = name ? "おなじ ニックネームが あるよ。べつの 名前を つかってね。" : "ニックネームを いれてね。";
    render("#player-name", true);
    say(playerFormFeedback);
    return;
  }
  if (playerEditing) {
    const players = index.players.map(item => item.id === playerId ? { ...item, name, icon } : item);
    storageAvailable = writeStorage(PLAYER_INDEX_KEY, { ...index, players });
    show("players");
    return;
  }
  const id = globalThis.crypto?.randomUUID?.() ?? `player-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  storageAvailable = writeStorage(PLAYER_INDEX_KEY, { ...index, players: [...index.players, { id, name, icon }] });
  selectPlayer(id);
}
