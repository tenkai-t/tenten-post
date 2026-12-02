"use strict";

// 各セルは読む面から見た点番号。日本点字委員会「点字を読んでみよう！」の一覧表に準拠。
const KANA_POINTS = {
  あ: [1], い: [1, 2], う: [1, 4], え: [1, 2, 4], お: [2, 4],
  か: [1, 6], き: [1, 2, 6], く: [1, 4, 6], け: [1, 2, 4, 6], こ: [2, 4, 6],
  さ: [1, 5, 6], し: [1, 2, 5, 6], す: [1, 4, 5, 6], せ: [1, 2, 4, 5, 6], そ: [2, 4, 5, 6],
  た: [1, 3, 5], ち: [1, 2, 3, 5], つ: [1, 3, 4, 5], て: [1, 2, 3, 4, 5], と: [2, 3, 4, 5],
  な: [1, 3], に: [1, 2, 3], ぬ: [1, 3, 4], ね: [1, 2, 3, 4], の: [2, 3, 4],
  は: [1, 3, 6], ひ: [1, 2, 3, 6], ふ: [1, 3, 4, 6], へ: [1, 2, 3, 4, 6], ほ: [2, 3, 4, 6],
  ま: [1, 3, 5, 6], み: [1, 2, 3, 5, 6], む: [1, 3, 4, 5, 6], め: [1, 2, 3, 4, 5, 6], も: [2, 3, 4, 5, 6],
  や: [3, 4], ゆ: [3, 4, 6], よ: [3, 4, 5],
  ら: [1, 5], り: [1, 2, 5], る: [1, 4, 5], れ: [1, 2, 4, 5], ろ: [2, 4, 5],
  わ: [3], を: [3, 5], ん: [3, 5, 6], っ: [2]
};

const ROWS = [
  ["あ行", "あいうえお"], ["か行", "かきくけこ"], ["さ行", "さしすせそ"],
  ["た行", "たちつてと"], ["な行", "なにぬねの"], ["は行", "はひふへほ"],
  ["ま行", "まみむめも"], ["や行", "やゆよ"], ["ら行", "らりるれろ"], ["わ行・ん", "わをん"]
];

const PLACES = {
  post: { name: "ゆうびんきょく", icon: "✉", art: "house red", x: 18, y: 73 },
  flowers: { name: "はなや", icon: "🌷", art: "house pink", x: 48, y: 57 },
  pond: { name: "いけ", icon: "🦆", art: "pond", x: 19, y: 30 },
  chairs: { name: "いすや", icon: "🪑", art: "house yellow", x: 77, y: 65 },
  lane: { name: "こみち", icon: "🍃", art: "lane", x: 45, y: 24 },
  garden: { name: "にわ", icon: "🌼", art: "garden", x: 73, y: 38, north: true },
  woods: { name: "もり", icon: "🌳", art: "woods", x: 91, y: 20, north: true }
};

// 二マスで表す濁音・半濁音。数字は数符を先頭に置く。
const EXTRA_KANA = { ぱ: [[6], KANA_POINTS.は], ぶ: [[5], KANA_POINTS.ふ],
  ば: [[5], KANA_POINTS.は], ぎ: [[5], KANA_POINTS.き], び: [[5], KANA_POINTS.ひ], ど: [[5], KANA_POINTS.と] };
const NUMBER_SIGN = [3, 4, 5, 6];
const NUMBER_POINTS = { 1: [1], 2: [1, 2], 3: [1, 4] };

// reading と cells を分ければ、後の章で複数マスの文字や表記符号にも対応できる。
function word(reading) {
  return [...reading].map(kana => {
    const cells = EXTRA_KANA[kana] || [KANA_POINTS[kana]];
    return { kana, points: cells.at(-1), cells };
  });
}

const MISSIONS = [
  { id: "first", title: "はじめての はいたつ", place: "flowers", address: word("はなや"),
    lesson: "はなや", tip: "たてに3つ、よこに2つ。6つの いちの うち、どこに てんが あるか みよう。",
    person: "はなやの すみれさん", message: "とどけて くれて ありがとう。おれいに、はじめての はいたつの しるしを どうぞ！",
    memory: "はじめての チューリップ", icon: "🌷" },
  { id: "pond", title: "みずべの おてがみ", place: "pond", address: word("いけ"),
    lesson: "あいうえおかきくけこ", tip: "あいうえおは、1・2・4の てんの くみあわせ。かきくけこは、それぞれに 6の てんを たすよ。",
    person: "いけの みまもりやさん", message: "きょう、かもの ひなが うまれたんだ。しずかに のぞいて みてね。",
    memory: "かもの おやこ", icon: "🦆" },
  { id: "chairs", title: "きの においが する てがみ", place: "chairs", address: word("いすや"),
    lesson: "さしすせそ", tip: "さしすせそは、あいうえおに 5と6の てんを たした かたちだよ。",
    person: "いすやの まきさん", message: "ちょうど いすが できたところ。すわって ひとやすみ してね。",
    memory: "できたての きの いす", icon: "🪑" },
  { id: "lane", title: "かぜに ゆれる ふうとう", place: "lane", address: word("こみち"),
    lesson: "たちつてとみ", tip: "たちつてとは、あいうえおに 3と5の てんを たすよ。「み」の かたちも みてみよう。",
    person: "こみちの ふうさん", message: "まちの おくに つづく こみちを あけて おいたよ。こんどは にわにも いってみてね。",
    memory: "こみちの かざぐるま", icon: "🍃" },
  { id: "garden", title: "あたらしい みちの さきへ", place: "garden", address: word("にわ"),
    lesson: "なにぬねのわ", tip: "なにぬねのは、あいうえおに 3の てんを たすよ。「わ」は 3の てん ひとつだよ。",
    person: "にわの みどりさん", message: "この てがみ、まって いたよ。にわの はなが さいたら、また みにきてね。",
    memory: "にわの たんぽぽ", icon: "🌼" },
  { id: "seeds", title: "なにを はこぶの？", place: "flowers", address: word("はなや"), cargo: word("たね"),
    choices: ["たね", "はさみ", "うえきばち"], reply: word("はい"),
    lesson: "はひふへほ", tip: "はひふへほは、あいうえおに 3と6の てんを たすよ。",
    person: "はなやの すみれさん", message: "たねを ありがとう！ また たのみたいときは、てがみを だしても いいかな？",
    replyNote: "いいよ、と つたえよう。「はい」と うって、へんじを だそう。",
    memory: "はなやに さいた はな", icon: "🌺" },
  { id: "woods", title: "さいごの はいたつ", place: "woods", address: word("もり"), reply: word("またね"),
    lesson: "まみむめもらりるれろ", tip: "ま行は あいうえおに 3・5・6を、ら行は 5を たした かたちだよ。",
    person: "もりの このはさん", message: "まちじゅうの てがみを とどけて くれたんだね。あしたも あそびに きてね。",
    replyNote: "「またね」と うって へんじを だそう。",
    memory: "もりの ゆうびんきょく しるし", icon: "🍂" }
];

Object.assign(PLACES, {
  bakery: { name: "ぱんや", icon: "🥖", art: "house yellow", x: 27, y: 48, district: "station" },
  station: { name: "えき", icon: "🚉", art: "house red", x: 67, y: 26, district: "station" },
  flats: { name: "いえ", label: "いえ（アパート）", icon: "🏘️", art: "house pink", x: 73, y: 67, district: "station" },
  market: { name: "いちば", icon: "🧺", art: "market", x: 47, y: 75, district: "station" }
});

const CHAPTER_ONE = MISSIONS.slice(1);
const STATION_MISSIONS = [
  { id: "bakery", chapter: 2, title: "ぱんやへの てがみ", place: "bakery", address: word("ぱんや"),
    lesson: "はぱんや", tip: "「ぱ」は ふたマス。6の てんだけの マスを、「は」の まえに おくよ。",
    person: "ぱんやの こむぎさん", message: "ありがとう。こんど、やきたての ぱんを たべに きてね！",
    memory: "ぱんやの かんばん", icon: "🥖" },
  { id: "station", chapter: 2, title: "えきの わすれもの", place: "station", address: word("えき"), cargo: word("ぶくろ"),
    choices: ["かさ", "ぶくろ", "ほん"], lesson: "ふぶえきくろ",
    tip: "「ぶ」は ふたマス。5の てんだけの マスを、「ふ」の まえに おくよ。",
    person: "えきの しおりさん", message: "あっ、さがしていた ぶくろだ！ これで おきゃくさんに かえせるよ。",
    memory: "えきの きっぷ", icon: "🚉" },
  { id: "room-2", chapter: 2, title: "アパートの とびら", place: "flats", address: word("いえ"), room: "2",
    lesson: "いえ", tip: "ばんごうの まえには、「ここから すうじ」の しるし（数符）が つくよ。",
    person: "2ごうしつの ゆきさん", message: "この てがみを まっていたよ。とびらまで きてくれて ありがとう。",
    memory: "あおい とびら", icon: "🔑" },
  { id: "room-3", chapter: 2, title: "となりの とびらへ", place: "flats", address: word("いえ"), room: "3",
    lesson: "いえ", tip: "数符の あとの てんを くらべて、1・2・3を よみわけよう。",
    person: "3ごうしつの まどかさん", message: "これで あしたの あさいちの したくが できるよ！",
    memory: "あさいちの おしらせ", icon: "📮" }
];

const MARKET_MISSIONS = [
  { id: "market-flour", title: "あさいち① こむぎこを とどける", place: "bakery", address: word("ぱんや"), cargo: word("こむぎこ"),
    choices: ["こむぎこ", "たね", "かさ"], lesson: "こむきぎ", tip: "「ぎ」は、5の てんだけの マスと「き」の ふたマスだよ。",
    person: "ぱんやの こむぎさん", message: "こむぎこが とどいたよ！ ぱんを やいて、あさいちへ はこぼう。",
    memory: "こむぎこの ふくろ", icon: "🌾" },
  { id: "market-bread", title: "あさいち② やきたてを はこぶ", place: "market", address: word("いちば"), cargo: word("ぱん"),
    choices: ["ぱん", "はな", "たね"], lesson: "いちはばぱん", tip: "「ば」は 5の てんを、「ぱ」は 6の てんを、「は」の まえに おくよ。",
    person: "あさいちの まどかさん", message: "いい におい！ この ぱんで、あさいちが はじめられるね。",
    memory: "やきたての ぱん", icon: "🍞" },
  { id: "market-note", title: "あさいち③ おれいの てがみ", place: "bakery", address: word("ぱんや"), reply: word("またね"),
    lesson: "ぱんやまたね", tip: "あさいちからの おれいを とどけて、また あえるように へんじを だそう。",
    person: "ぱんやの こむぎさん", message: "みんなが よろこんで くれて よかった。つぎの あさいちでも あおうね！",
    replyNote: "「またね」と うって ポストに いれよう。",
    memory: "あさいちの おもいで", icon: "🧺" }
];

Object.assign(PLACES, {
  hall: { name: "かいかん", icon: "🏠", art: "house yellow", x: 29, y: 48, district: "harbor" },
  dock: { name: "ふなつきば", icon: "⛵", art: "dock", x: 68, y: 29, district: "harbor" },
  storehouse: { name: "くら", icon: "📦", art: "house red", x: 72, y: 68, district: "harbor" }
});

const MEMO_MISSIONS = [
  { id: "memo-bakery", chapter: 3, title: "ぱんやの うらぐち", place: "bakery", address: word("ぱんや"),
    lesson: "ぱうら", tip: "こんどの 手紙には、どこへ とどけるかを しめす メモも あるよ。ことばの あいだの 空いた マスを みつけよう。",
    memo: { text: "みせの うら", choices: ["おもてぐち", "うらぐち", "よこの まど"], answer: "うらぐち" },
    person: "ぱんやの こむぎさん", message: "うらぐちまで ありがとう。みせの まえは、きょうは ぱんを ならべるので いっぱいだったんだ。",
    memory: "うらぐちの ふうとう", icon: "✉️" },
  { id: "memo-pond", chapter: 3, title: "はしの どちらがわ？", place: "pond", address: word("いけ"),
    lesson: "はしてまえ", tip: "メモの ことばを つなげて よむと、はしの どちらがわへ いけばよいか わかるよ。",
    memo: { text: "はしの てまえ", choices: ["はしを わたる", "はしの まんなか", "はしを わたる まえ"], answer: "はしを わたる まえ" },
    person: "いけの みまもりやさん", message: "まっていたよ。みなとの おまつりの あんないだね。きみにも とどけて ほしい 手紙が あるそうだよ。",
    memory: "はしの まえの おしらせ", icon: "🌉" },
  { id: "memo-hall", chapter: 3, title: "まどべの うけとりば", place: "hall", address: word("かいかん"),
    lesson: "まどそば", tip: "「ど」と「ば」には、まえに 5の てんだけの マスが つくよ。",
    memo: { text: "まどの そば", choices: ["いりぐちの つくえ", "まどの そばの かご", "まんなかの いす"], answer: "まどの そばの かご" },
    person: "かいかんの しずくさん", message: "ありがとう！ まどの そばの かごは、おまつりの 手紙を あつめる ところだよ。",
    memory: "まどべの かご", icon: "🧺" },
  { id: "memo-dock", chapter: 3, title: "ふねを まつ ひとへ", place: "dock", address: word("ふなつきば"),
    lesson: "ふねばした", tip: "メモに かいてある ばしょを、ふなつきばで みつけよう。",
    memo: { text: "ふねの そば", choices: ["まちあいしつ", "はしの した", "ふねの となり"], answer: "ふねの となり" },
    person: "ふねの なぎさん", message: "おまつりの 手紙が そろったよ。じゅんびの にもつも、いっしょに おねがいできるかな？",
    memory: "ふねの はた", icon: "⛵" }
];

const FESTIVAL_MISSIONS = [
  { id: "festival-stamps", chapter: 4, title: "きってを そろえよう", place: "hall", address: word("かいかん"),
    cargo: word("きって"), choices: ["きて", "きって", "きのこ"], quantity: "2",
    lesson: "きてっ", tip: "ちいさい「っ」は 2の てん ひとつ。にもつの 名前と かずを よんで、そろえよう。",
    person: "かいかんの しずくさん", message: "きってが 2まい そろったよ。おまつりの 手紙に はれるね！",
    memory: "おまつりの きって", icon: "🎟️" },
  { id: "festival-room", chapter: 4, title: "ふたけたの とびら", place: "storehouse", address: word("くら"),
    room: "12", doors: ["1", "2", "12"], memo: { text: "はこの なか", choices: ["はこの となり", "はこの なか", "はこの うえ"], answer: "はこの なか" },
    lesson: "くらはこ", tip: "12は、数符の あとに 1、2と ならべるよ。くらの とびらと、手紙を おく ばしょを さがそう。",
    person: "くらの みなとさん", message: "12の へやに とどいたよ。はこの なかに いれてくれて ありがとう。",
    memory: "12の とびら", icon: "🔑" },
  { id: "festival-lanterns", chapter: 4, title: "あかい はこに いれよう", place: "dock", address: word("ふなつきば"),
    cargo: word("あかり"), choices: ["あかり", "はな", "きって"], quantity: "3",
    memo: { text: "あかい はこ", choices: ["きいろの はこ", "あかい はこ", "あおい はこ"], answer: "あかい はこ" },
    lesson: "あかりいはこ", tip: "点字の メモと かずを たよりに、あかりを 入れる はこを えらぼう。",
    person: "ふねの なぎさん", message: "あかりが 3つ そろったよ。みなとに あかりを つけられるね。",
    memory: "みなとの あかり", icon: "🏮" },
  { id: "festival-reply", chapter: 4, title: "おまつり さいごの 手紙", place: "hall", address: word("かいかん"),
    memo: { text: "みんなの まえ", choices: ["うらの へや", "みんなの まえの つくえ", "そとの かご"], answer: "みんなの まえの つくえ" },
    reply: word("まってる"), replyNote: "「まってる」と 点字で へんじを うとう。ちいさい「っ」の 点も わすれずに。",
    lesson: "まってる", tip: "メモで おきばを たしかめて、さいごに 点字で へんじを かこう。",
    person: "かいかんの しずくさん", message: "みなとの おまつりの したくは おしまい！ あしたも みんなが あそびに くるよ。",
    memory: "おまつりの ごしょうたい", icon: "🎉" }
];

const CAMPAIGN_CHAPTERS = [CHAPTER_ONE, STATION_MISSIONS, MEMO_MISSIONS, FESTIVAL_MISSIONS];
const CHAPTER_TITLES = ["はいたつに いこう", "駅前通りの 配達", "配達メモの なぞ", "みなとの おまつり"];
MISSIONS.push(...STATION_MISSIONS, ...MARKET_MISSIONS, ...MEMO_MISSIONS, ...FESTIVAL_MISSIONS);

const FIND_SPOTS = {
  post: { word: "ゆうびん", options: ["ゆうびん", "こむぎこ", "はなや"], note: "ゆうびんきょくの ポストに ついていたよ。" },
  pond: { word: "いけ", options: ["にわ", "いけ", "もり"], note: "いけの いりぐちの あんないだよ。" },
  flowers: { word: "はな", options: ["はな", "たね", "くさ"], note: "はなやの みせさきに あったよ。" },
  station: { word: "えき", options: ["いえ", "えき", "いす"], note: "えきの いりぐちに ついていたよ。" },
  chairs: { word: "すわる", options: ["すわる", "まわる", "とまる"], note: "いすやの ひとやすみ コーナーで みつけたよ。" },
  lane: { word: "みち", options: ["いち", "みち", "まち"], note: "こみちの わかれみちに あったよ。" },
  woods: { word: "きのみ", options: ["きのこ", "このは", "きのみ"], note: "もりに ある てんじの かんさつカードだよ。" },
  bakery: { word: "ぱん", options: ["ほん", "ぱん", "はな"], note: "ぱんやの かごの そばに あったよ。" }
};
