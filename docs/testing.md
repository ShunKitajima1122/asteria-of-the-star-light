# 試験と確かめ方

## どれを使うか

| 直した所 | 確かめ方 |
| --- | --- |
| セリフ・説明文 | `npm run check`。長さや改行は、実際のゲームで見る |
| 数値（強さ・値段・報酬） | `npm run check`、関係する試験、実際に遊ぶ |
| スクリプト | `npm run check`、関係する試験 |
| 敵やボスの技 | `npm test -- enemies boss`、実際に遊ぶ |
| 地形・建物・迷宮 | `npm run build`（検査を含む）、`npm run compare`、`npm run preview`、`npm test -- walk dungeon` |
| 住人の居場所・日課・立ち話 | `npm run build`、`npm run check`、`npm test -- life town` |
| 頼みごと・街の変化 | `npm run check`、`npm test -- asks home morning` |
| モデル・アイコン・粒子 | `npm run check`、`npm run preview`、**実際のゲームの画面** |
| 画面の表示 | `npm run check`、`npm test -- texts tags`、**実際のゲームの画面** |
| 曲 | `npm run music`、`npm run check`、実際に聞く |

## npm run check

先に `npm run build` を1回行ってください。パックを今のコードで作り直してから、次のことを調べます。

- 世界が、今のコードから作った物か
- 画面に出せない文字、アイコンの位置、空の見出し
- 書式（直すには `npm run format`）
- 型。存在しない命令や、引数のまちがい
- パックの中の参照。音・絵・モデル・動き・粒子などの名前が、本当にあるか
- 粒子の書き方と、粒子に渡す変数
- 住人の一日。同じ居場所に2人が来ないか、次の区切りまでに着けるか、立ち話をする機会があるか、居場所ごとの言葉がそろっているか
- スクリプトを最後まで読み込めるか
- リポジトリに入れてはいけない物（本体のファイル、個人情報）、文書のリンク切れ、曲の書き出し忘れ
- 配布ページの説明文と画像。更新履歴の書き忘れや、サムネイルの大きさ

**Minecraft本体にある名前を新しく使うとき**は、`tools/check/vanilla-names.json` に書き足します。この一覧は、このワールドが使っている本体の名前だけを控えた物です（本体のファイルは配布できないため）。名前のつづりは、[公式の見本](https://github.com/Mojang/bedrock-samples)で確かめてください。見本やゲームが手もとにあれば、実物と照らし合わせて一覧を更新できます。

```
npm run check -- --vanilla "本体のリソースパックのフォルダー"
```

## npm test

公式サーバー（Bedrock Dedicated Server）の中で、シミュレートプレイヤーに実際に遊ばせます。物語の始まりから結末、すべての職業とボス、街から迷宮の奥までの徒歩の往復、3人でのプレイ、開き直しなど、53本あります。

### 準備（最初に1回）

1. **Linux**ならそのまま使えます。**Windows**ではWSLを使います。なければ、管理者のPowerShellで `wsl --install` を実行して、再起動してください。Macでは動きません（提案を出すと、GitHubが行います）。
2. 公式サーバーを用意します。サーバー本体は規約で再配布できないため、リポジトリには入っていません。`npm run server` を実行すると、方法が2つ出ます。どちらかを選んでください。
   - [公式サイト](https://www.minecraft.net/download/server/bedrock)からUbuntu版を自分でダウンロードし、`npm run server -- ダウンロードしたzipの場所`
   - [Minecraftの利用規約](https://www.minecraft.net/eula)と[プライバシーポリシー](https://go.microsoft.com/fwlink/?LinkId=521839)に同意したうえで、`npm run server -- --download --accept-eula`

### 使い方

| 命令 | すること |
| --- | --- |
| `npm test` | すべて |
| `npm test -- town farm` | 名前を選んで動かす。`boss-` のように、始まりだけでもよい |
| `npm test -- --list` | 名前と内容の一覧 |
| `npm test -- --jobs 4` | 同時に動かす数。1つにつき、メモリを500MBほど使う |
| `npm test -- farm --repeat 6` | 同じ試験を何本も流し、合格の割合を見る |

- 使うのは、最後に `npm run build` した世界と、今の `src/` のスクリプトです。
- 不合格になった物は、すいた状態でもう一度だけ動かします（戦いは運に左右されるため）。「2回目で合格」と出た物は、`--repeat` で割合を確かめてください。
- くわしい記録は `build/test/logs` に残ります。`[T]` で始まる行が、試験の記録です。
- ゲームのスクリプトの中で例外が起きたときも、不合格になります。

### 試験を足す

1. `src/test/test_main.js` の `T` に、`async 名前(引数, …) { … }` を足します。
2. `tools/server/scenarios.json` に、試験の名前・呼び方（`名前:引数:引数`）・かかる秒数・内容を書き足します。
3. 直す前のコードに戻すと不合格になることを確かめます。

よく使う部品は次のとおりです。

| 部品 | すること |
| --- | --- |
| `ok(条件, '説明', 詳細)` | 合否を記録する |
| `area(名前, x0, z0, x1, z1)` | 地形を読み込む。これがないと、プレイヤーは動けない |
| `join('名前')` `begin(p)` | プレイヤーを参加させる、始まりの演出を飛ばす |
| `setup(p, 職業, レベル, …)` | 能力と装備をそろえる |
| `tp(p, 場所)` `visit(p)('住人')` | 移動する、住人に話しかける |
| `until(条件, 最大のティック)` | 条件がそろうまで待つ |
| `pf(/文字/, …)` | 選ぶ画面で、どのボタンを押すかを決めておく |

## npm run preview

ゲームを開かずに、形を絵で確かめます。絵は `build/preview` にできます。

```
npm run preview -- models wolf
npm run preview -- people smith
npm run preview -- icons
npm run preview -- map
npm run preview -- room forest 2
npm run preview -- look 30,90,60 0,72,0 --night
```

地形の色は、ブロックの面ごとの平均の色です。形・位置・抜けを見るための物で、実際の画面の見え方とは違います。

## npm run compare

前の版（たとえば `main`）と、今の版の違いを一覧にします。別のフォルダーに前の版を取り出して作り直してから、その場所を渡します。

```
git worktree add ../asteria-main main
cd ../asteria-main
npm ci
npm run build
cd -
npm run compare -- ../asteria-main
```

地形は乱数で作っているので、1か所を直しただけで、離れた所の木などが変わることがあります。思った所だけが変わったかを、ここで確かめてください。

## 実際のゲームで確かめる

文字やアイコンの見え方、音、操作感は、自動の試験では分かりません。見た目を変えたら、必ず実際のゲームで確かめてください。

1. `npm run build -- --trial 印` で、確認用のワールドを作ります（印は `icon-fix` のような半角の英数字）。
2. `dist/Asteria-印.mcworld` を開きます。ワールドの一覧に「星灯のアステリア（確認用 印）」が出ます。
3. 直した所を見ます。画面の表示を直したときは、HPとMPが減ったとき、手帳、店、会話、お知らせも見てください。
4. 直す前と後の画面を、同じ場所で撮ります。**画像に、自分やフレンドのプレイヤー名が写っていないか**を確かめてから、提案に付けてください。

確かめ終わったら、確認用のワールドは消してかまいません。

## 確かめてある範囲

版 1.0.0の時点で、次のことは確かめてあります。

- 公式サーバー 1.26.71.1での自動プレイ43本
- Windows版 1.26.71（GUIの倍率2）での、画面の文字とアイコンの位置

次のことは、まだ確かめていません。分かったことがあれば、Issueで教えてください。

- iPhone・iPad・Android、ゲーム機からの参加
- ほかのGUIの倍率での見え方
- 操作感、曲の聞こえ方、最初から最後までの遊ぶ時間
