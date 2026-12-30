# 星灯のアステリア

『<ruby>星灯<rt>ほしあかり</rt></ruby>のアステリア』は、統合版Minecraft（1.26.70以降）で遊べる、アクションRPGの配布ワールドです。
このリポジトリには、ワールドを作るためのソース一式を置いています。地形・街・迷宮・モデル・絵・曲・スクリプトのすべてを、コードから作ります。

> [!WARNING]
> 物語の結末や謎解きの答えが、そのまま書いてあります。まだ遊んでいない方は、先に遊ぶことをおすすめします。

## 利用について

- 個人で楽しむための利用と改変は自由です。AIに手伝わせてもかまいません。
- 再配布、改変した物の配布、自作発言は禁止です。くわしくは[利用条件](LICENSE.md)をご覧ください。
- 不具合の報告とアイデアは[Issue](https://github.com/ShunKitajima1122/asteria-of-the-star-light/issues/new/choose)に、自分で直した内容の提案はプルリクエストにお願いします。どなたでも参加できます。手順は[参加の手引き](CONTRIBUTING.md)にあります。

## 遊びたい方へ

できあがったワールドは、クラフターズコロニーで配布します。このリポジトリのファイルは、そのままではMinecraftで開けません。

これまでの冒険を引き継ぐには、遊んでいたワールドを書き出し、[最新版に更新する](https://shunkitajima1122.github.io/asteria-of-the-star-light/update/)を開いてください。初回の1.0.0からすべての配布版に対応しています。更新はブラウザの中で行われます。1.2系以前では地形が新しくなるため、自分で建てたものは引き継げません。元のワールドは、続きから遊べることを確かめるまで残してください。

## 作り直す

[Git](https://git-scm.com/)と[Node.js](https://nodejs.org/) 22以降を入れてから、次の順に実行します。WindowsでもLinuxでも同じです。

```
git clone https://github.com/ShunKitajima1122/asteria-of-the-star-light.git
cd asteria-of-the-star-light
npm run setup
npm run build
npm run check
```

`npm run build` が終わると、`dist` フォルダーに、開くだけで遊べるワールドと遊び方ガイドができます。
自分用に直したワールドは、`npm run build -- --trial 好きな印` で作ってください（印は半角の英数字）。名前と識別番号が変わるので、配布版と混ざりません。

| 命令 | すること | かかる時間 |
| --- | --- | --- |
| `npm run dev` | 保存したら試遊ワールドと仕様書を更新 | 変更による |
| `npm run verify` | 変更に合わせて点検と試験を選ぶ | 変更による |
| `npm run trial` | 自動で印を付けた試遊ワールドを作る | 約1分 |
| `npm run review` | 画像、地形、会話などを比較する | 変更による |
| `npm run build` | 世界・パック・ガイドをすべて作り直す | 30秒 |
| `npm run build -- --trial 印` | 自分用や確認用のワールドを作る（名前に印が付き、配布版と混ざりません。手帳に[デバッグ機能](docs/testing.md#デバッグ機能)が付きます） | 30秒 |
| `npm run check` | 書式、存在しない命令や音の名前、画面に出せない文字などを調べる | 20秒 |
| `npm test` | 公式サーバーの中で、自動プレイの試験をすべて行う（[準備が必要です](docs/testing.md#npm-test)） | 5〜20分 |
| `npm run preview -- models` | モデル・アイコン・地形を、ゲームを開かずに絵にする | 数秒 |
| `npm run compare -- 前の版のフォルダー` | 前の版と違うブロックやファイルを一覧にする | 2秒 |
| `npm run docs` | [仕様書](https://shunkitajima1122.github.io/asteria-of-the-star-light/spec.html)を、いまのコードから作り直す | 4秒 |
| `npm run format` | コードの書式をそろえる | 2秒 |
| `npm run package` | 配布ページにのせる物（ワールド・説明文・画像）を、1つのフォルダーにまとめる（作者向け） | 3秒 |

（かかる時間は目安で、パソコンによって変わります）

## 変えたいものと場所

いまの内容（台詞、日課、敵の能力、宝箱の中身など）は、[仕様書](https://shunkitajima1122.github.io/asteria-of-the-star-light/)で一覧にしています。物語の結末や謎解きの答えまで書いてあるので、先に遊ぶことをおすすめします。手もとでは `npm run build` と `npm run docs` のあと、`docs/spec.html` をブラウザーで開いても読めます。

| 変えたいもの | 場所 |
| --- | --- |
| 本編・報酬、個々の頼みごと | `src/scripts/data/quests.js`、`quests/` |
| 住人の台詞と日課、立ち話 | `src/scripts/data/npcs/`、`src/scripts/data/chats/` |
| 住人の日課 | `src/scripts/data/life.js`（[決まり](docs/architecture.md#住人の暮らし)） |
| 敵やボスの強さ | `src/scripts/data/enemies.js` |
| 職業・スキル | `src/scripts/data/classes.js` |
| 装備・道具・値段 | `src/scripts/data/items.js` |
| 迷宮の敵の組み合わせ・宝箱 | `src/scripts/data/world.js` |
| ボスの技 | `src/scripts/bosses/`（ボスごとに1つのファイル） |
| 地形・街・迷宮・城 | `generator/` の `terrain.mjs`・`homes.mjs`（街の建物）・`yards.mjs`（家の外まわり）・`squares.mjs`（広場など）・`dungeons.mjs`・`castle.mjs` など |
| モデル・アイコン・動き・粒子 | `generator/art/` |
| 曲 | `generator/music.mjs` |
| 配布ページの説明文・画像 | `tools/release/page/`（[書き方の決まり](docs/release.md#配布ページの説明文と画像を直す)） |

## 文書

| 文書 | 内容 |
| --- | --- |
| [共同開発の進め方](docs/development.md) | 作業場所を分ける、関連する表を調べる、ひな形を作る、試験・画像比較・撮影・戦闘計測を行う |
| [参加の手引き](CONTRIBUTING.md) | 不具合の知らせ方と、直してから提案するまでの手順 |
| [利用条件](LICENSE.md) | 自由にできることと、禁止されていること |
| [AGENTS.md](AGENTS.md) | AI向けの説明書（Claude CodeやCodexなどが自動で読みます） |
| [仕様書](https://shunkitajima1122.github.io/asteria-of-the-star-light/) | 物語・住人・台詞・敵とボス・迷宮・職業と装備の、細かい仕様（元は `docs/spec.html`） |
| [しくみ](docs/architecture.md) | 作る流れ、スクリプトの組み立て、変えると影響が大きいもの |
| [統合版の落とし穴](docs/bedrock-notes.md) | 実際に測って分かった、公式の説明にない挙動 |
| [試験と確かめ方](docs/testing.md) | 点検・自動プレイ・絵での確認・実際のゲームでの確認 |
| [配布の手順](docs/release.md) | 提案の取り込み方と、新しい版の出し方（作者向け） |
| [変更の記録](CHANGELOG.md) | 版ごとの変更点 |

---

NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT.
