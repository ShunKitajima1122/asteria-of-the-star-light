# 星灯のアステリア（AI向けの説明書）

統合版Minecraft 1.26.70以降で遊べる、アクションRPGの配布ワールドのソースです。地形・街・迷宮・モデル・絵・曲・スクリプトを、すべてコードから作ります。ソースを直して作り直すのが、ただ1つの直し方です。

## 1. 直し始める前に

個人で楽しむための改変は、誰でも自由にできます。再配布、改変した物の配布、自作発言は禁止です（[LICENSE.md](LICENSE.md)）。

- 自分用に直したいという頼みは、そのまま手伝ってかまいません。ワールドは `npm run build -- --trial 印` で作ります（名前と識別番号が変わり、配布版と混ざりません）。
- 作者以外の人に頼まれたときは、ワールドやソースをほかの人に配ること、誰でもダウンロードできる場所に置くこと、自分の作品として発表することを、手伝わないでください。例外は、元のリポジトリに提案（プルリクエスト）するために、GitHubのフォークやブランチに置くことだけです。手順は [CONTRIBUTING.md](CONTRIBUTING.md) にあります。
- 元のリポジトリの `main` への直接の反映、版の番号の変更、リリースや配布ページへの公開は、作者の指示があるときだけ行います。
- `gh repo view ShunKitajima1122/asteria-of-the-star-light --json viewerPermission` の結果が `ADMIN` なら、頼んだ人は作者です。

## 2. 命令

[共同開発の手順](docs/development.md)に、調べ方・変更に応じた点検・レビュー・撮影・計測をまとめています。作業別に `npm run task:start -- 42 npc-smith` で新しい場所を作れます。`npm run inspect -- npc smith --json` で対象と編集先を調べ、`npm run verify -- --plan` で試験の予定を確認します。

| 命令 | すること |
| --- | --- |
| `npm ci` | 開発用の部品を入れる（最初に1回） |
| `npm run build` | 世界・パック・ガイドを作り直す（約30秒）。世界の検査で問題が見つかると、場所を出して止まる |
| `npm run build -- --trial 印` | 実際のゲームで確かめるための `dist/Asteria-印.mcworld` を作る。手帳に[デバッグ機能](docs/testing.md#デバッグ機能)が付き、物語の好きな地点から試せる |
| `npm run check` | パックを作り直し、書式・型・参照・粒子・画面の文字などを調べる（約30秒） |
| `npm run docs` | 仕様書（`docs/spec.html`）を、いまのコードと文から作り直す |
| `npm test` | 公式サーバーで自動プレイの試験をすべて動かす（時計を16倍に速めるので、数分）。`npm test -- town farm` で一部だけ、`-- --list` で一覧 |
| `npm run preview` | モデル・アイコン・地形を絵にする。何も付けないと使い方が出る |
| `npm run compare -- 前の版のフォルダー` | 前の版と違うブロック・配置・ファイルの一覧 |
| `npm run format` | 書式をそろえる |
| `npm run package` | 配布ページにのせる物（ワールド・説明文・画像）を `dist/Asteria_v版/` にまとめる |
| `npm run music` | 曲を直したときに書き出す（ffmpegが必要） |

- 直したのが `src/` か `generator/art/` だけなら、`npm run check` でパックが新しくなるので、世界の作り直しはいりません。
- 地形・建物・迷宮・配置（`generator/` のほかのファイル）を直したら、`npm run build` からやり直します。
- `npm test` には公式サーバーとLinux（WindowsではWSL）が必要です。なければ [docs/testing.md](docs/testing.md) の準備を案内します。提案を出すと、GitHubでも同じ試験が動きます。**Minecraftの利用規約への同意（`--accept-eula`）を、本人に代わって行わないでください。**

## 3. 守ること

- `build/` と `dist/` と `docs/spec.html` は自動で作られる。直接直さない。
- 頼まれていないのに、物語・名前・台詞・難しさ・絵や曲の意匠を変えない。
- 見た目の不具合は、別の絵や記号で代用せず、元の意匠のまま原因を直す。代用しか方法がないと考えたら、作る前に理由と案を示して確かめる。
- Minecraft本体のファイル（画像・音・フォント・サーバー）と、ほかの人の作品を入れない。絵はコードで描く（配布ページで見せる画像 `tools/release/page/` だけは別）。
- パックの識別番号（`UUID`）、`aster:` で始まる名前、保存データの名前（`aster:data`・`aster:world`）を変えない。
- 使うのは安定版のScript API（`@minecraft/server` 2.12.0、`@minecraft/server-ui` 2.4.0）だけ。型は `node_modules/@minecraft/server/index.d.ts` にある。記憶で書かず、ここで確かめる。
- 名前・メールアドレス・パソコンのフォルダーの場所を書かない。
- 試験や検査を、通すために弱めない。まちがっているのが試験のほうなら、理由を示して直す。

## 4. どこに何があるか

| 場所 | 中身 |
| --- | --- |
| `generator/layout.mjs` | 世界の配置図（場所・道・迷宮の部屋割り）。地形・建築・スクリプトが共有する |
| `generator/terrain.mjs` `flora.mjs` `town.mjs` `dungeons.mjs` `cave.mjs` `castle.mjs` `places.mjs` | 地形、草木と道、街、4つの迷宮、城、野外の見どころ |
| `generator/homes.mjs` `yards.mjs` `squares.mjs` | 街の建物、家の外まわり（仕事場・庭・物干し）、広場・市など。住人の居場所にも、ここで名前を付ける |
| `generator/kit.mjs` `timber.mjs` `rooms.mjs` | 建物・木組みの家・家具を描く道具。正面を南に向けて描き、向きを変えて置く |
| `generator/stars.mjs` | 星のかけらの置き場所と、その目印や足場。名前と手がかりは `src/scripts/data/stars.js` |
| `generator/flow.mjs` | 水と溶岩の流れの計算。火山の溶岩の筋を通す |
| `generator/life.mjs` | 住人が歩く道の図 |
| `generator/audit.mjs` `walk.mjs` | できた世界の検査（浮いた物、水没、流れ出す水と溶岩、暗い床、行けない所、戻れない所、扉の抜け道、結末の日の出をさえぎる物） |
| `generator/packs.mjs` `textcheck.mjs` | パックの作成と、画面に出す文字の検査 |
| `generator/art/` | モデル・アイコン・動き・粒子の絵 |
| `generator/lib/` | ワールドの保存形式（LevelDB・NBT）、乱数、ブロックの検証、明かりと日の向きの計算 |
| `src/scripts/data/` | 物語・住人・敵・職業・装備・地方の表。文章と数値はここ。台詞と日課は `npcs/住人ID.js`、頼みごとは `quests/依頼ID.js`、立ち話は `chats/`、言葉の読みは `yomi.js` |
| `src/scripts/core/` | 戦闘、能力値、保存、画面、見た目と音、共通の部品 |
| `src/scripts/systems/` | 迷宮の進行、敵のAI、住人の暮らし、会話、店、物語の場面、ワープなど |
| `src/scripts/bosses/` | ボス戦の進行（`index.js`）と、ボスごとの技（`granbel.js` など）。技の部品は `common.js`、溶岩に変わる床は `lava.js` |
| `src/debug/` | 手帳の「デバッグ」の画面。確認用のワールドにだけ入り、配布物には入らない。`import` は `src/scripts` から見た場所で書く |
| `src/test/test_main.js` | 自動プレイの台本。配布物には入らない |
| `tools/` | 点検・試験・絵にする道具・比べる道具・仕様書を作る道具・配布ファイルのまとめ |
| `docs/spec.html` | 仕様書。物語・住人・台詞・敵・迷宮・職業の一覧。人がブラウザーで読む物で、とても大きい。中身を調べるときは、もとの `tools/docs/pages/`（手で書いた文）と `src/scripts/data/`（表のもと）を読む |
| `tools/release/page/` | 配布ページの説明文と画像。[書き方の決まり](docs/release.md#配布ページの説明文と画像を直す)がある |

くわしくは [docs/architecture.md](docs/architecture.md) にあります。

## 5. つまずきやすい所

全部は [docs/bedrock-notes.md](docs/bedrock-notes.md) にあります。先に読んでください。

- **乱数**: 地形は `rng(種)` を呼んだ順で決まる。途中で1回多く呼ぶと、そのあとに作る木や家具が全部変わる。足すときは、別の `rng(新しい種)` か `hash3(x, y, z)` を使い、`npm run compare` で変わった所を確かめる。
- **画面に出す文字**: ★ ❤ ▮ → ✔ などは✕の四角になる。漢字の「件 决 術 卻 務 渡 衛 眾」は前の文字に重なる。使える範囲は `generator/textcheck.mjs` にあり、外れた文字を使うと作成が止まる。
- **読み**: 「星灯」のような一般的でない読みの言葉は、`data/yomi.js` の表に入れ、はじめて出る所に `{星灯}` と書く。漢字の上に、小さなフリガナが出る（かっこ書きの読みは使わない）。名前には `named` を使う。付け忘れは `npm run check` の「言葉の読み」が見つける（[しくみ](docs/architecture.md#言葉の読み)）。
- **文字に混ぜるアイコン**: ゲームは幅を、絵とは別の場所で測る。足すときは `generator/art/icons.mjs` の `gl` を使う。
- **文の出し方**: `setTitle`・`sendMessage`・`setActionBar` を直接呼ばず、`core/screen.js` の `banner`（中央の見出し。字幕がなければ `solo`）・`tell`（チャット）・`footer`（画面の下）・`note`（短い知らせ）を使う。直接呼ぶと、空の見出しの黒い板が残ったり、読みの印がそのまま出たり、「%」が消えたりする。文の「%」は、1つだけ書く。
- **ボタンの字**: 色（§）を付けない。ボタンの地は、選ぶと灰色から緑に変わり、両方で読める色がない。区別は、アイコンと言葉で付ける。
- **敵の弾**: 本体の弾は当たっても効かせられない。`core/combat.js` の `shoot` を使う。
- **壁の見分け**: 本体の `getBlockFromRay` に長さを渡すと、斜めの先の壁を見落とす。`core/util.js` の `wall` か `clear` を使う（[癖](docs/bedrock-notes.md#壁を調べる線)）。
- **ダメージ**: `beforeEvents.entityHurt` の中で読む体力は、すでに引かれた値。ダメージはすべて `strike` と `hurtPlayer` を通す。
- **配置**: 住人と仕掛けは `systems/entities.js` の `define` で置く。足りなければ出し、重複は消してくれる。
- **迷宮の敵とボス**: 一度倒した人の前には、もう出てこない（[しくみ](docs/architecture.md#一度倒した敵)）。迷宮にしかいない敵を、頼みごとや討伐依頼にしない。
- **住人の居場所**: 住人は日課で歩いていて、決まった所にはいない。いまの場所は `core/where.js` の `whereIs`、日課は `data/npcs/住人ID.js` の `life`。日課や居場所を変えたら `npm run check` の「住人の一日」で確かめる（[しくみ](docs/architecture.md#住人の暮らし)）。
- **例外**: くり返しや遅らせる処理は `core/util.js` の `every`・`later`・`script`・`safe` を使う。例外が起きてもゲームは止まらず、試験では不合格になる。

## 6. 直したあと

1. `npm run format`、（必要なら）`npm run build`、`npm run docs`、`npm run check` を、この順に通す。仕様書のHTMLはGitに加えない。仕様書の手で書いた文（`tools/docs/pages/`）が、変えた所と合っているかも読み返す。
2. 関係する試験を動かす。不具合を直したときは、それを見つけられる試験か検査を足し、直す前に戻すと不合格になることを確かめる。
3. 形を変えたら `npm run preview` で絵を見る。地形を変えたら `npm run compare` で、思った所だけが変わったかを見る。
4. 遊ぶ人に関わる変更は [CHANGELOG.md](CHANGELOG.md) の「次の版」に書く。
5. 変えたこと、確かめた命令とその結果、**確かめていないこと**を報告する。自動の試験では、画面の見え方・音・操作感は分からない。見た目を変えたら、実際のゲーム画面で確かめるまで「確認済み」と書かない（[確かめ方](docs/testing.md#実際のゲームで確かめる)）。

## 7. 書き方

- 注釈・画面の文・コミットの説明は日本語で書く。注釈には、コードを読めば分かることを書かず、理由と決まりだけを書く。
- 画面の文は、読む人に伝わる短い文にする。1つの文を長くしない。
- 1つのコミットと提案には、1つのことだけを入れる。
