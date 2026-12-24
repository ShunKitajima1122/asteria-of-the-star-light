# 配布の手順（作者向け）

提案の取り込み方と、新しい版の出し方をまとめます。

## 参加を許可する

参加の申し出が届いたら、次のどちらかで許可します。

- Issueに「許可します」と返事をする。相手は、リポジトリをフォークして提案を出します
- 共同編集者に招待する（リポジトリの Settings → Collaborators → Add people）。相手は、このリポジトリにブランチを作って提案を出せます

## main を守る

共同編集者は、そのままでは `main` を直接変えられます。はじめて招待する前に、リポジトリの Settings → Rules → Rulesets で、次の内容のルールを作ってください。

- 対象は、既定のブランチ（Default branch）
- 変更には、プルリクエストを必須にする（Require a pull request before merging）。必要な承認は1つにし、Code Ownersの確認も必須にする
- 点検の合格を必須にする（Require status checks to pass）。選ぶ点検は「結果」
- 枝の削除と、履歴の書きかえ（Force push）を禁止する
- 作者自身（Repository admin）は、例外（Bypass list）に入れる。自分の提案は自分で承認できないため、入れないと取り込めなくなります

共同編集者がいない間は、作者のほかに `main` を変えられる人はいません。

## 提案を確かめて取り込む

1. プルリクエストを開きます。はじめて参加する人の提案は、点検の開始を承認するボタン（Approve で始まる名前）を押すまで、自動の点検が動きません。押す前に「Files changed」で、`.github` と `tools` と `package.json` に不審な変更がないかを見てください（点検のプログラムそのものを変えられる場所です）。
2. 点検の結果を見ます。「作り直しと点検」を開き、左の「Summary」を選ぶと、次の物があります。
   - 前の版と違うブロック・配置・ファイルの一覧
   - 「Artifacts」に、その提案の内容で遊べるワールド（14日で消えます）
3. 自動プレイの試験を[GitHubで動かしていない](#githubで自動プレイの試験を動かす)間は、提案の中身を手もとに取り出して試験します。提案のプログラムが自分のパソコンで動くことになるので、先に `package.json`・`generator`・`tools` の変更を読み、不審な物（関係のないファイルを消す、外部と通信するなど）がないかを確かめてください。

   ```
   gh pr checkout 提案の番号
   npm ci
   npm run build
   npm test
   ```

4. ワールドを開いて、変わった所を遊びます。
5. よければ「Squash and merge」で取り込みます。直してほしい所があれば、「Files changed」の行に書きこみます。

## 新しい版を出す

1. [変更の記録](../CHANGELOG.md)の「次の版」を、版の番号の見出しに変えます。
2. `generator/packs.mjs` の `VERSION` を上げます（例:`[1, 0, 1]`）。`UUID` は変えません。
3. 作り直して、点検と試験を通します。

   ```
   npm ci
   npm run build
   npm run check
   npm test
   ```

4. 配布ページ用のファイルをまとめます。`dist/Asteria_v版/` に、mcworld・zip・あそびかた.htmlができます。

   ```
   npm run package
   ```

5. できたmcworldを実際のゲームで開いて、遊べることを確かめます。
6. 配布ページのファイルを入れかえ、対応バージョンと更新履歴を書き足します。
7. 版の番号のタグを付けて送ります。

   ```
   git tag v1.0.1
   git push origin v1.0.1
   ```

更新した版は、新しいワールドとして取り込まれます。前の版の進みは引き継がれません。

## 遊び方ガイドの地図を新しくする

地形を大きく変えたときは、ガイドの地図（`generator/data/map.webp` と `town.webp`）も新しくします。`npm run preview -- map` と `npm run preview -- town` で、同じ範囲の絵ができます。WebP形式に変えて、置きかえてください。
色はブロックの平均なので、今の地図とは少し違って見えます。

## 新しいMinecraftに合わせる

1. 公式サーバーの新しい版の番号を、`tools/server/files.mjs` の `SERVER_VERSION` に書き、`npm run server` で用意し直します。
2. まず、何も変えずに `npm test` を動かします。すべて合格すれば、そのまま遊べる見込みです。
3. 新しい命令を使うときは、`package.json` の `@minecraft/server` などの版と、`generator/packs.mjs` の `dependencies` の版をそろえて上げます（ずれていると、点検で見つかります）。対応するゲームの版 `ENGINE` と、READMEや配布ページの「対応バージョン」も直します。
4. 画面の文字とアイコンの位置は、実際のゲームで見ます。測り方が変わっていたら、[統合版の落とし穴](bedrock-notes.md)も直します。
5. ダメージや読み込みの挙動を測る試験 `npm test -- measure` の記録を、前の版と比べます。

## GitHubで自動プレイの試験を動かす

作り直しと点検は、提案のたびにGitHubが自動で行います。43本の自動プレイは、公式サーバーをGitHubのパソコンにダウンロードして動かすため、作者の同意が必要です。

[Minecraftの利用規約](https://www.minecraft.net/eula)と[プライバシーポリシー](https://go.microsoft.com/fwlink/?LinkId=521839)に同意できる場合は、`.github/minecraft-eula.txt` の `eula=false` を `eula=true` に変えてください。次の提案から、43本が自動で動きます。
同意しない間は、試験は飛ばされます。手もとの `npm test` は、この設定に関わらず使えます。
