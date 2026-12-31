// 遊び方ガイド: node generator/guide.mjs → dist/あそびかた.html
// 数値・素材・場所はゲーム本体のデータから取り出すので、調整したら作り直すだけでそろう
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { CLASSES, FRAIL, SKILLS, skillsOf } from '../src/scripts/data/classes.js';
import { TIERS, MATS, ITEMS, ACCS } from '../src/scripts/data/items.js';
import { SUBS, STAR_REWARDS } from '../src/scripts/data/quests.js';
import { LIGHTS, DUNGEONS } from '../src/scripts/data/world.js';
import { BOSSES } from '../src/scripts/data/enemies.js';
import { NPCS } from '../src/scripts/data/npcs.js';
import { STARS } from '../src/scripts/data/stars.js';
import { PHASES } from '../src/scripts/data/life.js';
import { MAPS } from './layout.mjs';
import { ruby } from './yomi.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
  MD = JSON.parse(fs.readFileSync(path.join(ROOT, 'build/mapdata.json'), 'utf8'));
const img = (f, t) =>
  `data:image/${t};base64,${fs.readFileSync(path.join(ROOT, 'generator/data', f)).toString('base64')}`;
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// ---- 地図の印 ----
const { world: M, town: T } = MAPS;
const pos = (b, p) =>
  `left:${(((p.x - b.x0) / b.w) * 100).toFixed(2)}%;top:${(((p.z - b.z0) / b.h) * 100).toFixed(2)}%`;
const ORDER = ['forest', 'desert', 'snow', 'volcano', 'castle'];
const place = {
  forest: 'エルダの森',
  desert: 'サフラ砂漠',
  snow: '白銀山脈',
  volcano: 'ヴォルガ火山',
  castle: '常夜の城',
};
const bossOf = {
  forest: 'boss_granbel',
  desert: 'boss_anubir',
  snow: 'boss_fenris',
  volcano: 'boss_volga',
  castle: 'boss_zephyr',
};
const areaNames = [
  ['エルダの森', -150, -178],
  ['サフラ砂漠', -170, 60],
  ['白銀山脈', 128, -178],
  ['ヴォルガ火山', 158, 186],
  ['ルーメン平原', 62, 172],
  ['灯の街ルーメン', 0, -34],
  ['常夜の城', 0, -270],
  ['星わたりの岬', 44, -222],
  ['はじまりの祠', -44, 214],
];
const worldPins = [
  ...areaNames.map(([t, x, z]) => `<span class="area" style="${pos(M, { x, z })}">${t}</span>`),
  ...Object.entries(MD.warps).map(
    ([, w]) => `<span class="gate" style="${pos(M, w.crystal ?? w)}" title="星門: ${esc(w.name)}"></span>`,
  ),
  ...ORDER.map(
    (k, i) =>
      `<span class="pin c-${k}" style="${pos(M, MD.dungeons[k].entry)}" title="${DUNGEONS[k].name}">${i + 1}</span>`,
  ),
  ...MD.stars.map(
    (s, i) => `<span class="star" style="${pos(M, s)}" title="${i + 1} ${STARS[i].name}">${i + 1}</span>`,
  ),
].join('\n');
/** 街の場所。[持ち場の住人, 名前, できること, 位置(省くと、その人の持ち場)] */
const TOWN = [
  ['elder', '長老の館', '物語を進める'],
  ['guild', '冒険者ギルド', '討伐依頼・ランク・追憶の戦い'],
  ['inn', '灯火亭(宿屋)', '全回復と復帰地点。飯どきには街の人が集まる'],
  ['smith', '鍛冶屋', '武器を作る・強化する'],
  ['armorer', '防具屋', '防具を作る・強化する'],
  ['item', '道具屋', '薬・エーテル・帰還の羽'],
  ['class', '導きの神殿', '能力とスキルのふり直し・転職'],
  ['astro', '星読みの塔', '星のかけらのお礼と、手がかり'],
  ['library', '図書館', '魔物図鑑の頼みごと'],
  ['marta', '朝のかまど(パン屋)', '頼みごと'],
  ['farmer', '畑', '頼みごと'],
  ['kid', '広場', '頼みごと'],
  ['oldman', '広場の長いす', '頼みごと'],
  ['guard_s', '南門', '頼みごと'],
  [null, '灯守の家', 'あなたの家。ベッドで休むと、全回復して街の時が進む', MD.home.door],
];
const townPins =
  TOWN.map(([k, , , l], i) => `<span class="pin c-town" style="${pos(T, l ?? MD.npcs[k])}">${i + 1}</span>`).join('') +
  `<span class="gate" style="${pos(T, MD.warps.town.crystal)}"></span>`;

// ---- 星のかけらの見つけ方 ----
const MARK = {
  街の広場: MD.townCenter ?? { x: 0, z: 0 },
  はじまりの祠: MD.warps.shrine,
  星わたりの岬: MD.cape,
  森の隠者の庵: MD.warps.forest,
  砂漠のオアシス: MD.warps.desert,
  雪山の山小屋: MD.warps.snow,
  火山の観測所: MD.warps.volcano,
};
const DIR = ['北', '北東', '東', '南東', '南', '南西', '西', '北西'],
  dir = (a, b) => DIR[Math.round((((Math.atan2(b.x - a.x, -(b.z - a.z)) * 180) / Math.PI + 360) % 360) / 45) % 8];
/** 名前と、いちばん近い目印からの向き・距離 */
const starText = (s, i) => {
  const { name, sub } = STARS[i],
    [n, p] = Object.entries(MARK).sort(
      (a, b) => Math.hypot(a[1].x - s.x, a[1].z - s.z) - Math.hypot(b[1].x - s.x, b[1].z - s.z),
    )[0];
  return `<b>${name}</b><br>${n}から${dir(p, s)}へ 約${Math.round(Math.hypot(p.x - s.x, p.z - s.z) / 5) * 5}マス${
    sub ? `。頼まれごと「${SUBS[sub].name}」を終えると現れます` : ''
  }`;
};

// ---- 表の部品 ----
const rewardText = r =>
  [
    r.gold && `${r.gold}G`,
    r.exp && `経験値${r.exp}`,
    r.sp && `スキル点${r.sp}`,
    r.ap && `能力点${r.ap}`,
    ...(r.items ?? []).map(([k, n]) => `${ITEMS[k].name}×${n}`),
    r.acc && `<b>${ACCS[r.acc].name}</b>(${ACCS[r.acc].desc})`,
    r.flag === 'freeInn' && '<b>宿代がずっと無料</b>',
  ]
    .filter(Boolean)
    .join('、');
const need = {
  toto: '草原',
  rob: '草原',
  hanna: '森',
  balt: 'どこでも(名前に★の付いた敵)',
  gand: '森',
  hermit: '森',
  gen: '草原・森',
  popo: '砂漠',
  salim: '砂漠',
  noel: 'いろいろな地方',
  yuki: '雪山',
  igna: '火山',
  marta: '街',
  lunch: 'はじまりの祠のそばの桟橋',
  mei: '街',
  johan: '砂漠',
};
/** 頼みごとですること */
const task = s =>
  ({
    mat: () => `${MATS[s.mat].name}を${s.n}個わたす`,
    book: () => `${s.n}種類の魔物をたおす`,
    elite: () => `★の魔物を${s.n}体たおす`,
    kill: () => `対象の魔物を${s.n}体たおす`,
    visit: () => `${s.who.map(id => NPCS[id].name).join('、')}を訪ねる`,
  })[s.type]();
for (const k in SUBS) if (!need[k]) throw new Error(`ガイドの need に、頼みごと「${SUBS[k].name}」の場所がありません`);
const subRows = Object.entries(SUBS)
  .map(
    ([k, s]) =>
      `<tr><td><b>${s.name}</b><br><small>${NPCS[s.npc].name}</small></td><td>${need[k]}</td><td>${task(s)}</td><td>${rewardText(s.reward)}</td></tr>`,
  )
  .join('');
const tierRows = TIERS.map((t, i) =>
  t && t.mats
    ? `<tr><td class="num">${i}</td><td>${t.w.sword.replace(/の剣$/, '')}の武器<br><small>${t.a}</small></td><td>${Object.entries(
        t.mats,
      )
        .map(([m, n]) => `${MATS[m].name}×${n}`)
        .join(
          '、',
        )}<br><small>${[...new Set(Object.keys(t.mats).map(m => MATS[m].from))].join(' / ')}</small></td><td class="num">${t.gold.toLocaleString()}G</td></tr>`
    : '',
).join('');
const classCards = Object.entries(CLASSES)
  .map(
    ([k, c]) =>
      `<article class="card"><h3>${c.name}</h3><p>${c.desc}</p><p class="how">${c.how.replaceAll('\n', '<br>')}</p><ul>${skillsOf(
        k,
      )
        .map(s => `<li><b>${SKILLS[s].name}</b><small>Lv${SKILLS[s].lv}</small><br>${SKILLS[s].desc}</li>`)
        .join('')}</ul></article>`,
  )
  .join('');
/** 街の一日。区切りごとの、街の様子 */
const DAY = {
  wake: 'かまどや炉に火が入り、店の支度が始まる。門では、夜の番が、けいこを終えた昼の番に代わる。',
  work: '店が開き、広場には野菜や布の市が立つ。畑や洗い場、薬草園でも、みんなが働いている。',
  meal: '灯火亭に街の人が集まって、同じ鍋を囲む。そのあいだ、門は夜の番が守る。',
  rest: '家に帰って、くつろいだり、早めに眠ったりする。点灯夫だけは、最後まで街灯を見て回る。',
};
const dayRows = PHASES.map(
  p => `<tr><td><b>${p.name}</b></td><td class="num">約${p.sec / 60}分</td><td>${DAY[p.id]}</td></tr>`,
).join('');
const route = {
  forest: '街の西門を出て、分かれ道を北へ。隠者の庵の先、いちばん大きな木の根もとに入口。',
  desert: '街の西門を出て、分かれ道を南へ。オアシスの先、大きなピラミッドの北側から中へ。',
  snow: '街の東門を出て、分かれ道を北へ。山小屋の先、山腹の洞窟。',
  volcano: '街の東門を出て、分かれ道を南へ。観測所の先、ふもとの洞窟から火口へ登る。',
  castle: '四つの星灯をそろえて長老に報告し、北の岬へ。光の橋がかかる。',
};
const stepRows = ORDER.map(
  (k, i) =>
    `<tr><td><span class="pin c-${k} inline">${i + 1}</span></td><td><b>${place[k]}</b><br><small>${DUNGEONS[k].name}</small></td><td class="num">Lv${DUNGEONS[k].lv}</td><td>${route[k]}</td><td>${BOSSES[bossOf[k]].name}${k === 'castle' ? `<br>${BOSSES.boss_nox.name}` : ''}</td></tr>`,
).join('');

const html = `<!DOCTYPE html>
<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>星灯のアステリア あそびかた</title>
<style>
:root{--bg:#f6f1e6;--panel:#fffdf7;--ink:#20263f;--sub:#626780;--line:#ddd3bd;--lamp:#b86b0e;--lampbg:#fbeccb;--gate:#1391b8;--forest:#2f7d3b;--desert:#a9780f;--snow:#2f7fae;--volcano:#b9402a;--castle:#6a469c;--town:#8a5418;--head:"Yu Mincho","YuMincho","Hiragino Mincho ProN","Noto Serif JP",serif;--body:"Yu Gothic UI","Hiragino Sans","Noto Sans JP","Meiryo",sans-serif}
@media (prefers-color-scheme:dark){:root{--bg:#10142a;--panel:#191f3b;--ink:#eee8da;--sub:#a9adc4;--line:#333b60;--lamp:#f4b954;--lampbg:#3a2f1c;--gate:#5fd0ee;--forest:#5fbf6c;--desert:#e0b04a;--snow:#7cc4ee;--volcano:#f07f66;--castle:#b795ea;--town:#e0a561}}
*{box-sizing:border-box}html{scroll-behavior:smooth;-webkit-text-size-adjust:100%}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.85 var(--body)}
main{max-width:860px;margin:0 auto;padding:0 20px 80px}h1,h2,h3{font-family:var(--head);line-height:1.4;text-wrap:balance}h2{font-size:1.6rem;margin:64px 0 12px;padding-bottom:8px;border-bottom:2px solid var(--lamp)}h3{font-size:1.15rem;margin:28px 0 6px}p{margin:.6em 0;max-width:42em}small{color:var(--sub);font-size:.84em}a{color:var(--lamp)}
header{max-width:860px;margin:0 auto;padding:28px 20px 0}header img{display:block;width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:10px}header h1{font-size:clamp(1.7rem,6vw,2.6rem);margin:34px 0 4px}header p{color:var(--sub);margin:0 0 8px}
nav{display:flex;flex-wrap:wrap;gap:6px 18px;padding:14px 0;border-block:1px solid var(--line);margin-top:18px;font-size:.94rem}nav a{text-decoration:none}nav a:hover{text-decoration:underline}
ol.steps{padding-left:1.4em}ol.steps li{margin:.5em 0;max-width:40em}
.scroll{overflow-x:auto;margin:14px 0}table{border-collapse:collapse;width:100%;min-width:560px;font-size:.93rem;line-height:1.6}th,td{text-align:left;vertical-align:top;padding:9px 10px;border-bottom:1px solid var(--line)}th{color:var(--sub);font-weight:600;white-space:nowrap}.num{font-variant-numeric:tabular-nums;white-space:nowrap}
td b{white-space:nowrap}table.keys td b{white-space:normal}table.keys{min-width:0}table.keys td:first-child{white-space:nowrap;font-weight:600}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:14px;margin:16px 0}.card{background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:14px 18px}.card h3{margin:0 0 4px;font-size:1.3rem}.card p{font-size:.93rem;margin:.3em 0}.card .how{background:var(--lampbg);border-radius:6px;padding:6px 10px;font-size:.86rem}.card ul{list-style:none;padding:0;margin:10px 0 0;font-size:.89rem;line-height:1.6}.card li{padding:7px 0;border-top:1px solid var(--line)}.card li small{margin-left:.5em}
figure{margin:16px 0}.map{position:relative;border-radius:10px;overflow:hidden;background:#4f74ad;user-select:none}.map img{display:block;width:100%;height:auto}.map>span{position:absolute;transform:translate(-50%,-50%)}
.area{font:700 clamp(.66rem,2.3vw,1.05rem)/1 var(--head);color:#fff;white-space:nowrap;text-shadow:1px 1px 0 #0b1026,-1px -1px 0 #0b1026,1px -1px 0 #0b1026,-1px 1px 0 #0b1026,0 0 5px #0b1026,0 0 8px #0b1026}
.pin{display:inline-grid;place-items:center;width:1.75em;height:1.75em;border-radius:50%;font:700 clamp(.66rem,2vw,.9rem)/1 var(--body);color:#fff;border:2px solid #fff;box-shadow:0 1px 4px #0008}.pin.inline{font-size:.9rem;border-color:transparent;box-shadow:none}
.c-forest{background:#2f7d3b}.c-desert{background:#a9780f}.c-snow{background:#2f7fae}.c-volcano{background:#b9402a}.c-castle{background:#6a469c}.c-town{background:#8a5418}
.gate{width:clamp(9px,1.9vw,14px);aspect-ratio:1;background:#6fe3ff;border:2px solid #06303f;rotate:45deg;translate:0 0}.gate.inline{display:inline-block;width:12px;vertical-align:-1px;margin-right:7px}
.star{display:none;place-items:center;width:1.7em;height:1.7em;font:700 clamp(.58rem,1.7vw,.78rem)/1 var(--body);background:#ffe27a;color:#3b2a00;border-radius:4px;box-shadow:0 1px 4px #000a}#showstar:checked~.map .star{display:grid}
.toggle{display:inline-flex;align-items:center;gap:8px;cursor:pointer;padding:6px 0}input[type=checkbox]{width:18px;height:18px;accent-color:var(--lamp)}figcaption{font-size:.9rem;color:var(--sub);margin-top:8px}
details{background:var(--panel);border:1px solid var(--line);border-radius:10px;margin:10px 0;padding:0 18px}summary{cursor:pointer;padding:12px 0;font-weight:700}details[open]{padding-bottom:12px}summary:focus-visible,a:focus-visible,input:focus-visible{outline:3px solid var(--gate);outline-offset:3px;border-radius:4px}
details ul,main>ul{padding-left:1.3em;margin:.4em 0}li{margin:.3em 0}.stars{columns:2 250px;padding-left:1.8em;font-size:.93rem}.stars li{break-inside:avoid}
ol.town{columns:2 260px;padding-left:1.8em;font-size:.95rem}ol.town li{break-inside:avoid}.note{background:var(--lampbg);border-radius:10px;padding:12px 18px;margin:16px 0}.note p{margin:.2em 0}footer{border-top:1px solid var(--line);margin-top:64px;padding-top:18px;font-size:.86rem;color:var(--sub)}
rt{font:400 max(.5em,9px)/1.1 var(--body)}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
</style></head><body>
<header><img src="${img('world_icon.jpeg', 'jpeg')}" alt="灯の街ルーメンと、空に浮かぶ常夜の城">
<h1>星灯のアステリア あそびかた</h1><p>星喰いノクスに奪われた四つの星灯を取りもどし、夜のままの大陸に朝を呼ぶ、統合版Minecraft用のアクションRPGです。</p>
<nav><a href="#start">はじめかた</a><a href="#keys">操作</a><a href="#map">地図</a><a href="#town">街</a><a href="#class">職業</a><a href="#story">物語の順番</a><a href="#grow">強くなる</a><a href="#hint">攻略のヒント</a><a href="#sub">頼まれごと</a><a href="#help">困ったとき</a></nav></header>
<main>
<h2 id="start">はじめかた</h2>
<ol class="steps"><li><b>星灯のアステリア.mcworld</b> をダブルクリックします。スマートフォンやタブレットではタップして、Minecraftで開きます。</li><li>読み込みが終わると、ワールド一覧に「星灯のアステリア」が増えます。</li><li>選んで「プレイ」を押します。設定はそのままで遊べます。</li></ol>
<table class="keys"><tr><td>必要なもの</td><td>Minecraft 統合版(Bedrock Edition)バージョン 1.26.70 以降</td></tr><tr><td>機種</td><td>Windows、iPhone・iPad、Android。家庭用ゲーム機はファイルを直接読み込めないので、上の機種で開いたワールドに友だちとして参加してください。</td></tr><tr><td>人数</td><td>1人から。友だちは途中からでも参加でき、記録は一人ひとり別に残ります。</td></tr><tr><td>難しさ</td><td>1人でもクリアできる強さです。迷宮の推奨レベルを目安にしてください。</td></tr></table>
<h2 id="keys">操作</h2>
<table class="keys"><tr><td>ホットバー 1</td><td>武器。剣士は「攻撃」で敵を斬ります。弓使いは「使う」を押し続けて弓を引き、離すと矢を放ちます。いっぱいまで引いた矢は、敵を貫いて押し返します。魔導士は「攻撃」か「使う」で星弾を放ち、1発ごとにMPを少し使います。</td></tr><tr><td>ホットバー 2〜5</td><td>スキル。持って「使う」で発動し、MPを使います。レベルが上がると増えます。</td></tr><tr><td>ホットバー 6〜8</td><td>回復薬など。持って「使う」で使います。</td></tr><tr><td>ホットバー 9</td><td><b>灯守の手帳</b>。能力・装備・クエスト・地図・図鑑・設定をまとめて開けます。</td></tr><tr><td>人や装置</td><td>「使う」か「攻撃」で、話しかけたり動かしたりできます。</td></tr></table>
<p>画面の下に、次の目的地の方向と距離がいつも出ています。迷ったら矢印のほうへ進んでください(上向きが正面です)。スキルを選ぶだけで発動する「クイック発動」は、手帳の「設定」で切りかえられます。</p>
<div class="note"><p><b>戦いのこつ</b></p><p>敵の大技は、地面の光る印で予告されます。印の外へ出れば当たりません。床を広がる波は、ジャンプでかわせます。弓や魔法を使う敵は、光を集めてから弾を撃ちます。横へ動くか、物かげに入ってよけます。</p><p>MPは、少しずつしか戻りません。スキルは、使いどころを選びましょう。剣士は、斬るたびにMPとHPが少し戻ります。</p></div>
<h2 id="map">世界の地図</h2>
<figure><input type="checkbox" id="showstar"> <label class="toggle" for="showstar">星のかけら${MD.stars.length}個の場所も表示する(ネタバレ)</label>
<div class="map"><img src="${img('map.webp', 'webp')}" alt="アステリア大陸の全体図。中央に街、北西に森、南西に砂漠、北東に雪山、南東に火山、北の海の上に城がある">
${worldPins}</div>
<figcaption>上が北です。数字の印は迷宮の入口、<span class="gate inline"></span>は星門です。星門に触れて記録すると、ほかの星門からいつでも飛べます。</figcaption></figure>
<h2 id="town">灯の街ルーメン</h2>
<figure><div class="map"><img src="${img('town.webp', 'webp')}" alt="灯の街ルーメンを真上から見た図">${townPins}</div></figure>
<ol class="town">${TOWN.map(([k, n, d]) => `<li><b>${n}</b>${k ? ` <small>${NPCS[k].name}</small>` : ''}<br>${d}</li>`).join('')}</ol>
<h3>街の一日</h3><p>街の一日は、およそ20分です。街の人は、それぞれの家と仕事場を持ち、時の区切りごとに居場所を変えます。区切りが変わると、点灯夫テオの拍子木が鳴ります。</p>
<div class="scroll"><table><tr><th>区切り</th><th>長さ</th><th>街の様子</th></tr>${dayRows}</table></div>
<ul><li>だれがどこで何をしているかは、手帳の「街の人」で見られます。「この人をさがす」を選ぶと、矢印が案内します。</li><li>店の人が留守でも、台の上の呼び鈴を鳴らせば、買い物や製作ができます。</li><li>眠っている人も、起こせば話せます。</li><li>街の時を進めたいときは、灯守の家か灯火亭で休みます。友だちと遊んでいるときは、全員が街にいる間だけ進みます。</li><li>灯火亭の飯どきには、街の人の話がたくさん聞けます。星灯が戻るたびに、街の様子も話も変わります。</li></ul>
<h2 id="class">職業</h2><p>最初に、光る精霊トモリに話しかけて選びます。街の神殿で、いつでも転職できます。</p>
<div class="cards">${classCards}</div>
<h3>灯火モード</h3><p>腕だめしをしたい人のための遊び方です。職業を選んだあと、トモリにもう一度話しかけると選べます。</p>
<ul>${FRAIL.map(t => `<li>${t.slice(1)}</li>`).join('')}<li>降りるときは、跳ばずに歩いて降りましょう。3段までの高さなら、傷つきません。</li><li>自分だけの設定です。いっしょに遊ぶ友だちには、かかわりません。</li></ul>
<h2 id="story">物語の順番</h2><p>はじまりの祠から街へ向かい、長老・導師・ギルド・灯火亭の順に話すと、四つの星灯をめざす旅が始まります。星灯はどれから取りに行ってもかまいませんが、次の順がおすすめです。森の星灯を取りもどしたら、街の鍛冶屋へ。ガンドがお金と素材をくれて、武器と防具の作り方を教えてくれます。</p>
<div class="scroll"><table><tr><th></th><th>場所</th><th>推奨</th><th>行き方</th><th>待ち受ける者</th></tr>${stepRows}</table></div>
<p>迷宮の奥には「灯の泉」があります。触れると全回復し、その迷宮で倒れたときに戻る場所になります。ボスの前にかならず触れておきましょう。四つの迷宮では、泉のそばの「外への光」に触れると、いつでも外へ出られます。</p>
<p>迷宮で一度倒した敵やボスは、もう出てきません。まだ倒していない友だちといっしょに入ると、また出てきます。</p>
<p>同じボスに何度も敗れたら、ボスの間へ続く通路の入口や、扉、光のゲートのそばを見回してみましょう。あなたのほかにも、この先へ進みたかった旅人がいるかもしれません。</p>
<h2 id="grow">強くなる</h2>
<ul><li>レベルが上がると、能力点3とスキル点1がもらえます。手帳の「能力・スキル」で使います。迷ったら「おまかせ」で大丈夫です。レベルは99まで、スキルは10段階まで上げられます。</li><li>武器と防具は、街の鍛冶屋と防具屋で作ります。新しい地方へ行ったら、そこの素材で次の装備を作るのが近道です。</li><li>同じ装備も、素材とお金で +10 まで強化できます。</li><li>レベルが足りないときは、ギルドの討伐依頼がおすすめです。何度でも受けられます。</li><li>宝箱は全部で${MD.chests.length}個。迷宮の小部屋の宝箱には、強い装飾品が入っていることがあります。装飾品は手帳の「装備・持ち物」で2つまで付けられます。</li></ul>
<div class="scroll"><table><tr><th>段階</th><th>武器と防具</th><th>1つ作るのに必要な素材</th><th>費用</th></tr>${tierRows}</table></div>
<h2 id="hint">攻略のヒント(ネタバレ)</h2><p>つまったときだけ開いてください。</p>
<details><summary>謎解きの答え</summary><ul>
<li><b>大樹の根(森)</b> 石板に触れると、4つの水晶が順番に光ります。同じ順に触れます。2回分、3回分、4回分と長くなり、3問で道が開きます。まちがえても、石板でもう一度見られます。</li>
<li><b>砂皇の墓(砂漠)</b> 火鉢を、東→南→西→北の順にともします。部屋へ入ってきた側が西なので、<b>正面→右→入ってきた側→左</b>です。まちがえると全部消えます。</li>
<li><b>氷晶洞(雪山)</b> 灯籠に触れると、その灯籠と両どなりの3つが切りかわります。まず石板に触れて最初の形にもどし、<b>ともっている2つと、そのあいだにある1つ</b>の、合わせて3つに1回ずつ触れます。順番は自由です。</li>
<li><b>灼熱洞(火山)</b> 最初の弁を回してから20秒以内に、残り3つも回します。敵が出ますが、たおさなくてもかまいません。先に4つの場所を見ておきましょう。</li>
<li><b>常夜の城</b> 中庭と大広間の敵をたおし、東と西の「闇の結晶」を両方こわすと、玉座の間が開きます。</li></ul></details>
<details><summary>樹王グランベル(森)</summary><ul><li>床と壁から生える根で攻めてきます。光った所から根が突き出るので、光と光のすき間に立ちましょう。</li><li>足もとに出る根は、3回以上つづきます。止まらずに歩きつづけてください。</li><li>根の輪に囲まれたら、輪が消えたあと、すぐ外へ出ます。輪の中は、あとから破裂します。</li><li>床にまかれた種は、しばらくしてから一度に突き出ます。種のそばで戦わないようにします。</li><li>体力が6割と3割になると、壁から壁へ、根の格子が走ります。線と線のあいだでよけたら、ひざをつくので攻めどきです。</li></ul></details>
<details><summary>砂皇アヌビル(砂漠)</summary><ul><li>突きはまっすぐ飛んできます。横へ1歩ずれれば当たりません。何回かつづきます。</li><li>足もとから立つ石柱は、しばらく残ります。そこから十字に光が走るので、線と線のあいだへ。体力が6割を切ると、次は斜めに来ます。おわりに石柱が倒れてくるので、横へよけます。</li><li>流砂に引きこまれたら、外へ走りつづけます。まん中にいると、噴き上げられます。</li><li>砂の兵は、列になって走りぬけます。列と列のあいだに立ちましょう。</li><li>砂にもぐったら、足もとを追いかけてきます。走りつづけて、大きな円が出たら外へ出ます。</li><li>石のひつぎが出たら、ミイラ兵の群れが来ます。1体ずつは弱いので、囲まれる前にへらしましょう。残った兵は、いっせいに破裂することがあります。足を止めた兵からは、はなれます。</li><li>体力が6割を切ると、ほかの攻撃の間にも、砂の中からミイラ兵が起き上がります。戦いながら、こまめにへらしましょう。</li></ul></details>
<details><summary>氷狼フェンリス(雪山)</summary><ul><li>突進は横へよけます。自分とフェンリスのあいだに氷の柱があると、ぶつかってひるみます。いちばんの攻めどきです。</li><li>氷の柱は、足もとに落ちてくるつららが残った物です。どこに立たせるか、考えて動きましょう。</li><li>遠吠えは2種類。円が出たら外へ、輪が出たらフェンリスのそばへ。体力が6割を切ると、つづけて逆の形が来ます。</li><li>体力が3割になると、吹雪が来ます。4本の氷の柱のうち、近い柱の<b>外がわ</b>へ回りこんでください。金色の印が目じるしです。</li><li>氷の息を受けると足がにぶります。正面に立たないようにします。</li><li>雪オオカミの群れを呼びます。1頭ずつは弱いので、囲まれる前にへらします。</li><li>吹雪にまぎれて姿を消したら、床の帯にそって何度も駆けぬけます。体力がへると両わきにも帯が出るので、帯と帯のあいだへ入ります。</li><li>氷のとげは、6つの向きへ走ります。次は、そのすき間へ走るので、走り終わった所へ移ります。</li><li>体力が6割を切ると、ほかの攻撃の間にも、群れの幻が1頭ずつ走りぬけます。床の帯が見えたら、横へ出ます。</li></ul></details>
<details><summary>炎竜ヴォルガ(火山)</summary><ul><li>床を広がる波は、ジャンプで跳び越えます。体力がへるほど、回数がふえます。</li><li>飛び上がったら、いちばん遠い人をねらってきます。大きな円が出たら外まで走り、太い帯が出たら横へよけます。落ちてきたあとは、少しのあいだ動けないので攻めどきです。</li><li>炎のあとに残る燃える床は、踏むと少しずつHPがへります。</li><li>体力が6割と3割を切ると、舞台のふちが溶岩に変わります。輪の光が出たら、まん中へ走ります。足場は、もとに戻りません。</li><li>床のところどころも、しばらく溶岩に変わります。踏んでしまっても、すぐに出れば傷つきません。</li><li>噴石は、戦いの間ずっと降ります。落ちる所に円が出ます。走っていく先にも落ちるので、円を見て向きを変えましょう。体力がへるほど激しくなります。</li><li>羽ばたきで押されたら、まん中へ走りつづけます。ふちは、あとで燃え上がります。</li><li>床がひび割れたら、1つおきに噴き上がります。噴き上がったばかりの所へ移ると、次は安全です。</li><li>舞台から落ちても、灯の力で引きもどされます。</li></ul></details>
<details><summary>常夜の騎士ゼフィル(城)</summary><ul><li>どの技も、広い所まで届きます。光が見えたら、すぐに走りだしましょう。</li><li>剣を立てて構えている間は、手を出してはいけません。背後へ回りこまれて、斬り返されます。待っていれば構えがくずれ、攻めどきになります。</li><li>三段斬りは、最後の叩きつけのあとが攻めどきです。体力が6割を切ると、最後の一撃をためることがあります。光が消えるまで、近づかないようにします。</li><li>はなれていると、舞台の端まで駆けぬけてきます。帯の外まで、横へ走ります。体力が6割を切ると、残影が同じ線をもう一度斬るので、もとの場所へもどらないようにします。</li><li>5本の剣が落ちたら、剣と剣のあいだに光の線が走ります。線の通らない所へ入りましょう。星のまん中は、あとからはじけるので、すぐに外へ出ます。</li><li>頭上から落ちてきたら、着地のあとの波をジャンプでかわします。</li><li>黒騎士に囲まれたら、いっせいに突いてきます。先に倒した騎士は突いてこないので、1か所を切りひらいて抜けましょう。残った騎士は、近くの相手を大きく払い、はなれた相手へは長く突きぬけます。</li><li>投げた剣は、壁に刺さったあと、反対の側へ移ったゼフィルの手もとへ戻ってきます。投げ終わっても、気をぬかないようにします。</li><li>まわりに浮かんだ剣は、1本ずつ飛んできます。横へ走りつづければ当たりません。</li><li>体力が6割を切ると、ほかの攻撃の間にも残影が斬りかかります。1か所に立ちどまらないようにします。</li><li>体力が3割になると姿を消し、残影が次々に斬りぬけます。止まらずに走りつづけてください。</li></ul></details>
<details><summary>星喰いノクス(城の上空)</summary><ul><li>この旅でいちばんの強敵です。武器と防具を鍛え、薬をそろえて挑みましょう。</li><li>攻撃が当たるたびに、灯を喰らって体力を取りもどします。力おしでは、なかなか倒せません。薬を使うと、匂いをかぎつけて喰らいついてきます。使ったら、すぐに走りましょう。続けて使うほど、大きな口が開きます。大技の間なら、使っても喰らいつかれません。</li><li>技の間も、足もとに口が開き、影の波が広がります。走りながら、波を跳び越えましょう。</li><li>床の光が見えてすぐに走りださないと、間に合いません。立ち止まっている所も、走っていく先もねらわれます。光を見て、向きを変えましょう。</li><li><b>赤い光は大技です。当たると、HPがいくつ残っていても倒れます。</b>受け流しても、防げません。だれかの力を借りていれば、一度だけ立ち上がれます。声と見出しが出たら、攻めるのをやめて、逃げることだけを考えましょう。よけきると、ひざをつくので攻めどきです。</li><li><b>星喰い</b> 床に大きな口が開き、吸いこまれます。逆らって、口の外まで走り続けましょう。続けて、喰らった物を吐きだします。こんどはノクスのそばだけが安全なので、押しのけられながら、すぐに引き返しましょう。</li><li><b>第一形態</b> 目の前へ現れては斬りつけ、去った所の影もあとから破裂します。輪に囲まれたら、輪が消えるまで中で弾をかわし、消えたらすぐ外へ走ります。檻ごと、にぎりつぶされます。舞台の片側が赤く光ったら、光の外まで走ります。床から巨大な牙が突き出ます。半円が光ったら、反対の側へ回りこみます。次は、左右が入れかわります。体力が7割と3.5割になると、四すみの灯籠が消え、攻撃がほとんど効かなくなります。<b>30秒のうちに、4つともともし直してください。</b>間に合わないと夜が満ちて、全員が倒れます。ともしきると守りがくずれ、しばらく大きなダメージが入ります。</li><li><b>真体</b> 歩きませんが、床へ沈んで、いちばん遠い人の足もとから突き出てきます。離れた所から攻撃すると、追いかけてくる弾を撃ち返します。立ち止まらずに、横へ動いてかわしましょう。体力が減るほど、技が続けざまに来て、足もとの口や弾も重なります。体力が7.5割・5割・2.5割のとき、すべてを呑む闇をためはじめます。近くの灯籠をともし、<b>そのすぐそば</b>に立ってください。はなれていると、かならず倒れます。1度めは7.5秒ですが、だんだん短くなり、3度めは5.5秒しかありません。そのあと、しばらく攻撃のチャンスです。大きな星を落としてきたら、赤い円の外まで走ります。</li><li>広がる波は、ジャンプでかわします。床をなぎ払う光は、来るほうへ走りながら跳び越えましょう。</li><li>まわりへ伸びる線と、間をあけて光る輪は、毎回ねらい直してきます。光るたびに、光っていない所へ走りましょう。</li></ul></details>
<details><summary>星のかけら ${MD.stars.length}個の場所</summary><p>ルナに話しかけると、まだ見つけていない星の手がかりを1つずつ聞けます。ここには、場所をそのまま書いてあります。</p><p>見つけたら、街の星読みルナにわたすとお礼がもらえます。${STAR_REWARDS.map(r => `${r.n}個で ${rewardText(r.reward)}`).join('。')}。番号は、地図の印と同じです。</p><ol class="stars">${MD.stars.map((s, i) => `<li>${starText(s, i)}</li>`).join('')}</ol></details>
<h2 id="sub">頼まれごと</h2><p>街や旅先の人から受けられます。装飾品がもらえるものから進めると、戦いが楽になります。</p>
<div class="scroll"><table><tr><th>頼みごと</th><th>場所</th><th>内容</th><th>お礼</th></tr>${subRows}</table></div>
<h2 id="help">困ったとき</h2>
<h3>HPや目的地の表示が消えた</h3><p>手帳の「設定」→「画面の表示を直す」を選んでください。</p>
<h3>会いたい人や店の人がいない</h3><p>街の人は、時の区切りごとに居場所を変えます。手帳の「街の人」で、いまいる所が分かります。店の用は、台の上の呼び鈴を鳴らせばすませられます。</p>
<h3>動けない場所に入ってしまった</h3><p>手帳の「設定」→「動けなくなったとき」を選んでください。迷宮の中なら入口の外へ、迷宮の外なら最後に休んだ所へもどれます。失うものはありません。</p>
<h3>迷宮から出たい</h3><p>奥の「灯の泉」のそばにある「外への光」に触れてください。ボスを倒したあとは、ボスの間にも出ます。常夜の城は、中庭から正門を通って歩いて出られます。</p>
<h3>ボスに勝てない</h3><p>まず、装備をその地方の素材で作り直しましょう。ギルドの討伐依頼でレベルを2つ上げるだけでも、ずいぶん楽になります。道具屋の回復薬は高いので、ここぞというボス戦のために、お金をためて買いましょう。</p>
<h3>もう一度はじめから遊びたい</h3><p>手帳で「設定」→「はじめからやり直す」を選ぶと、自分の記録が消えます。今この世界にいるのが自分だけなら、星灯・光の橋・夜明けも最初の状態に戻ります。ワールドごと新しくするなら、もう一度 .mcworld ファイルを開いてください。</p>
<h3>倒れるとどうなる?</h3><p>所持金の5%を失います（最大2000G）。最後に触れた「灯の泉」が今いる迷宮のものなら、そこで目を覚まします。それ以外は、最後に休んだ宿や宿営地などへ戻ります。経験値や装備はなくなりません。</p>
<h3>ボスの間の扉が閉まった</h3><p>戦いのあいだ、扉は内側からは開きません。外から近づけば、途中からでも中へ入れます。遅れて来た友だちも、倒れてもどった人も参加できます。中にいた全員が倒れるか離れると、扉が開き、ボスは最初からやり直しになります。</p>
<footer><p>このワールドは個人が作成した非公式のコンテンツです。NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT.</p></footer>
</main></body></html>`;
// ゲームの文の改行をそのまま入れると、ガイドでは消えて、前後の文がつながる
const raw = html.match(/<(p|td|li)\b[^>]*>[^<]*\n[^<]*/);
if (raw) throw new Error('ガイドの文に改行が残っています(<br>にしてください): ' + raw[0]);
const out = path.join(ROOT, 'dist', 'あそびかた.html'),
  page = ruby(html);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, page);
console.log(`${path.relative(ROOT, out)}  ${(page.length / 1048576).toFixed(1)}MB`);
