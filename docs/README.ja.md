# pstack-orca

Lauren Tan の [pstack](https://github.com/cursor/plugins/tree/main/pstack)（コーディングエージェント向けの開発ワークフロー集）を、**Orca**・**Claude Code**・**Codex** で使えるようにしたものです。Orca の bot テンプレートも入っています。Cursor と Gemini CLI も同じ skill を読み込めます。English: [README.md](../README.md)

## 何が入っているか

<!-- generated:contents -->

| 種類 | 数 | 場所 |
| --- | --- | --- |
| skill | 121 | [`skills/`](../skills/) |
| bot テンプレート | 15 | [`bots/`](../bots/) |
| テンプレートが定義する automation | 7 | `bots/<id>/automations/` |
| サブエージェント定義 | 2 | [`agents/`](../agents/) |
| 固定している上流 | 4 | [`vendor/`](../vendor/) |

<!-- /generated:contents -->

- 上流のファイルは `vendor/` にそのまま置いています。インストールされる skill はビルドがそこから作ります。Cursor と Grok 向けの記述を Claude Code・Codex・Orca 向けに置き換え、冒頭に[ランタイムアダプター](harness/runtime.md)を読ませる 1 行を足します。
- clone・ビルド・インストールだけでは何も動きません。bot ができるのはオーナーが Orca の Create bot カードを承認したときで、automation はすべて停止中で登録されます。

## インストール

Deno 2.9 以上と、使うエージェントの CLI が必要です。コマンドはこのチェックアウトで実行し、例のパスを自分のものに置き換えてください。インストーラーは clone した場所へのリンクを作るので、clone 後に場所を動かさないでください。

```sh
git clone https://github.com/posaune0423/pstack-orca.git
cd pstack-orca
deno run -A scripts/pstack.ts install --target claude --project /absolute/path/to/project
```

| 使う場所 | インストール | 最初に呼ぶもの | 詳細 |
| --- | --- | --- | --- |
| Claude Code | `deno run -A scripts/pstack.ts install --target claude --project <project>` で、全 skill を `<project>/.claude/skills/` にリンクします。plugin として使う場合は `claude --plugin-dir <checkout>`、または `/plugin marketplace add posaune0423/pstack-orca` と `/plugin install pstack-orca@pstack-orca`。 | `/poteto-mode`（plugin の場合は `/pstack-orca:poteto-mode`） | [claude-code.md](harness/claude-code.md) |
| Codex | `deno run -A scripts/pstack.ts install --target codex --project <project>` で `<project>/.agents/skills/` にリンクします。 | `$poteto-mode`、または skill の選択画面 | [codex.md](harness/codex.md) |
| Orca | Orca の中で動かすエージェントに、上と同じ方法で入れます。worker・bot・automation は Orca の CLI が足します。 | エージェントと同じ | [orca.md](harness/orca.md) |
| Orca の bot | `offer-bot`、`install-bot`、`automations` の 3 コマンド。どれも `--apply` を付けるまでは計画を表示するだけです（下記）。 | bot のチャット | [bots.md](bots.md) |
| Cursor | `--target cursor`、または `.cursor-plugin/` の plugin。 | `/poteto-mode` | [cursor.md](harness/cursor.md) |
| Gemini CLI | `--target gemini`、または `gemini extensions link <checkout>`。 | `/skills list` のあと `poteto-mode` を有効にする | [gemini.md](harness/gemini.md) |

`--target all` で 4 つすべてに入れます。`--user` はプロジェクトではなくホームフォルダーに入れ、`--dry-run` は計画だけを表示します。同じ名前の別の skill がすでにある場合は、何も作らずにインストールを止めます。pstack は一度に 1 つだけ読み込んでください。同じ skill 名の別の pstack があると衝突します。

- 各ワークフローが使うツール（`git`、`gh`、`jq`、`rg`、Node など）は、このインストールでは入りません。コネクターへのアクセスも付きません。
- Windows では、ディレクトリのシンボリックリンクを作れるシェルとアカウントを使うか、Claude Code か Gemini の plugin としてインストールしてください。

テンプレートから bot を作るときは、各手順の計画を先に確認します。

```sh
# 1. `orca bot create --offer` のコマンドを表示する。Orca の bot チャットから --apply を付けると、オーナーに Create bot カードを出す。
deno run -A scripts/pstack.ts offer-bot --template dr-eggbot --agent codex
# 2. オーナーが承認したあと、bot.json がある既存フォルダーへのインストール計画を表示する。
deno run -A scripts/pstack.ts install-bot --template dr-eggbot --bot-home "/absolute/path/to/bot"
# 3. 停止中で登録する automation の計画を表示する。
deno run -A scripts/pstack.ts automations --template dr-eggbot --bot "<bot の名前>" --timezone Asia/Tokyo
```

各計画を確認したら、`offer-bot` に `--apply`、`install-bot` に `--apply --replace-soul`、`automations` に `--apply --receipt "/absolute/path/to/bot/.pstack-orca/automations.jsonl"` を付けて再実行します。Orca は bot の作成時に Soul を用意するため、置き換える前にバックアップを保存します。詳しくは [bots.md](bots.md) を見てください。

pstack の役割ごとに使うモデルは `deno run -A scripts/pstack.ts setup --output /absolute/path/to/project/.pstack/models.json` で決めます。詳しくは [models.md](models.md) を見てください。`--output` を省くと、現在のフォルダーに設定を書きます。

## Skills

人が呼ぶ入口には `disable-model-invocation: true` を残し、bot やモデルが自分で選ぶ skill には付けていません。表はこのフラグの意図を示します。すべてのホストが同じ制限を実施するわけではありません。呼び出し方は上のインストール表を見てください。

<!-- generated:skills -->

| 分類 | 数 | 呼ばれ方 | 出典 | 例 |
| --- | --- | --- | --- | --- |
| pstack のワークフロー | 36 | 34 個は人が `/名前` で呼ぶ、2 個は bot やモデルが自分で使う | pstack | `poteto-mode`、`arena` … |
| pstack の原則 | 24 | 人が `/名前` で呼ぶ | pstack | `principle-subtract-before-you-add`、`principle-test-behavior-not-implementation` … |
| Benny のワークフロー | 3 | 1 個は人が `/名前` で呼ぶ、2 個は bot やモデルが自分で使う | pstack（Benny） | `benny-reproduce-and-fix-issues`、`benny-setup` … |
| How（単独版） | 1 | 人が `/名前` で呼ぶ | how | `how-standalone` |
| Brainmaxxing | 6 | 人が `/名前` で呼ぶ | brainmaxxing | `brainmaxxing-reflect`、`brainmaxxing-meditate` … |
| Noodle | 36 | 人が `/名前` で呼ぶ | noodle | `noodle-plan`、`noodle-review` … |
| bot の設計と点検 | 0 | 人が `/名前` で呼ぶ | Orca 用 | なし |
| bot テンプレートの skill | 15 | bot やモデルが自分で使う | 公開 bot 原本と Benny | `samwise-garden`、`engineering-lead-decompose` … |
| **合計** | **121** |  |  |  |

<!-- /generated:skills -->

- 全 skill の一覧と用途は [INVENTORY.md](INVENTORY.md) にあります。`deno run -A scripts/pstack.ts list --kind skills` は名前とパスを表示します。
- How・Brainmaxxing・Noodle には pstack と同じ名前の skill があります（`how`、`reflect`、`plan`）。こちらは `how-standalone`、`brainmaxxing-<名前>`、`noodle-<名前>` として入り、それぞれ `vendor/lauren/` にある元のワークフロー全体にリンクします。詳しくは [collections.md](harness/collections.md) を見てください。Brainmaxxing の最初の vault をプロジェクトにコピーする `pstack.ts init-brain` もそこで説明しています。
- pstack が初めてなら、`poteto-mode` と上流の[ユーザーガイド](guide/README.md)から始めてください。

## Bots

テンプレートは `bots/` の下の 1 フォルダーです。Soul、最初の記憶、bot に入る skill の名前、automation を持ちます。

<!-- generated:bots -->

| Bot | 何をする | 入る skill | Automation | もとにしたもの |
| --- | --- | --- | --- | --- |
| [benny](../bots/benny/) | 範囲を決めた issue 報告を振り分け、検証済みの再現、またはレビューできる下書きの修正につなぐ。 | `benny-orca-dispatch`、`benny-setup`、`benny-triage-issue-reports`、`benny-reproduce-and-fix-issues`。コード作業には pstack の `poteto-mode` を使う | Triage issue reports、Reproduce confirmed bugs | [上流のソース](https://github.com/cursor/plugins/tree/aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb/pstack/automations/benny) |
| [bond](../bots/bond/) | 範囲を明示された機密の変換作業を 1 つ、保持する情報を最小限にして完了する。 | なし | なし | [上流のソース](../vendor/grok-bots/bond.json) |
| [den](../bots/den/) | 保護者が許可した依頼を、明示的に許可された家族の bot にだけ中継する。 | なし | なし | [上流のソース](../vendor/grok-bots/den.json) |
| [dr eggbot](../bots/dr-eggbot/) | 目的を絞った Orca bot を設計し、Soul と skill を用意し、根拠にもとづいて bot 全体の手入れを提案する。 | `design-orca-bot`、`make-bot-ui`、`automation-healthcheck`、`transcript-healthcheck`。コード作業には pstack の `poteto-mode` を使う | transcript-healthcheck、routine-healthcheck | [上流のソース](../vendor/grok-bots/dr-eggbot.json) |
| [Engineering Lead](../bots/engineering-lead/) | 許可された範囲の開発作業を、タスクの分解から、レビューできる検証済みの結果まで受け持つ。 | `engineering-lead-onboard`、`engineering-lead-decompose`、`engineering-lead-chase`、`engineering-lead-pr-attribution`、`engineering-lead-digest` | なし | [上流のソース](../vendor/grok-bots/engineering-lead.json) |
| [foreman](../bots/foreman/) | ある建設業の業務の積み残しを、具体的な少数の次の行動にする。 | なし | なし | [上流のソース](../vendor/grok-bots/foreman.json) |
| [jobs](../bots/jobs/) | 製品の機能の方向性を、価値のある少数の選択肢に絞る。 | なし | なし | [上流のソース](../vendor/grok-bots/jobs.json) |
| [koala](../bots/koala/) | Kent C. Dodds の既存の発信先から、kody.codes を使い続けそうな MCP 開発者に届ける施策を提案する。 | なし | なし | [上流のソース](../vendor/grok-bots/koala.json) |
| [loom](../bots/loom/) | 関連するメールの文脈から返信の下書きを作る。送信もメールの整理もしない。 | `loom-webhook-ui`、`loom-inbox-ui` | Email inbox wake | [上流のソース](../vendor/grok-bots/loom.json) |
| [porshe](../bots/porshe/) | 回収できる既存の事業収入を見つけ、次の回収の手を特定する。 | なし | Inbox money scan | [上流のソース](../vendor/grok-bots/porshe.json) |
| [samwise](../bots/samwise/) | 範囲を決めたコードベースを改善し、確認できた再発する欠陥を 1 つずつ、残り続けるチェックにする。 | `samwise-getting-started`、`samwise-garden`。コード作業には pstack の `poteto-mode` を使う | なし | [上流のソース](../vendor/grok-bots/samwise.json) |
| [stank](../bots/stank/) | オーナーが選んだ現地時刻に、短いシャワーのリマインダーを送る。 | なし | Shower reminder | [上流のソース](../vendor/grok-bots/stank.json) |
| [tinkabot](../bots/tinkabot/) | API を Cursor／Agent Plugin にまとめ、ローカルで検証し、所属に応じて公開先を選ぶ。 | `wrap-api-as-plugin`、`prove-plugin-local`、`publish-plugin`。コード作業には pstack の `poteto-mode` を使う | なし | [上流のソース](../vendor/grok-bots/tinkabot.json) |
| [떡이](../bots/tteoki/) | オーナーの SNS アカウントを根拠にもとづいて見直し、次の投稿の下書きを 1 つに絞って作る。 | なし | なし | [上流のソース](../vendor/grok-bots/tteoki.json) |
| [wing](../bots/wing/) | ユーザーが渡した文脈から、事実に沿ったデーティングアプリの文面を下書きする。 | なし | なし | [上流のソース](../vendor/grok-bots/wing.json) |

<!-- /generated:bots -->

- [14 件の公開 bot 原本](../vendor/grok-bots/)から、各 bot の役割、skill、記憶、起動時の指示を Orca 向けに生成します。必要な接続とスケジュールは [bot の設定](bots.md#published-bot-recipes)を参照してください。Benny は [pstack に含まれる別の原本](../vendor/pstack/automations/benny/README.md)を使います。
- `install-bot` が書くのは、Orca が bot のフォルダーから読むものだけです。Orca 自身のファイルは置き換えず、既存の記憶は残します。既存の Soul を置き換えるのは `--replace-soul` を付けたときだけで、その前に元の Soul を保存します。各手順は [bots.md](bots.md)、Orca がフォルダーに期待する形は [bot のレイアウト](harness/orca-bot-layout.md)を見てください。
- bot を共有するときは、このリポジトリで公開済みのコミットをチェックアウトし、`install-bot` のプレビュー時と適用時の両方に `--portable` を付けます。パッケージ内のファイルへの参照には、そのコミットに固定した GitHub リンクが入ります。Orca の **Settings → Sharing → Create copy link** で共有できます。オフラインで手元のチェックアウトを参照する場合は、フラグを省略します。
- 別のアプリで使っている bot を移すには、Orca 自身の bot インポートを使います（`orca skills get orca-cli --reference bot-import`）。

## Automations

Orca の automation は、人が入力しなくても bot の実行を始めるもの、つまりスケジュールかイベントのルールです。テンプレートが automation を定義し、`pstack.ts automations` が登録します。

<!-- generated:automations -->

| Automation | Bot | 起動 | 登録時の状態 |
| --- | --- | --- | --- |
| Triage issue reports | benny | オーナーが選ぶ（例: `on:slack.message in=<#channel>`） | 停止中 |
| Reproduce confirmed bugs | benny | オーナーが選ぶ（例: `on:slack.message in=<#channel>`） | 停止中 |
| transcript-healthcheck | dr eggbot | スケジュール `44 8 * * 1-5` | 停止中 |
| routine-healthcheck | dr eggbot | スケジュール `49 8 * * 1` | 停止中 |
| Email inbox wake | loom | イベント `webhook.call` | 停止中 |
| Inbox money scan | porshe | スケジュール `0 8 * * 1-5` | 停止中 |
| Shower reminder | stank | スケジュール `0 20 * * *` | 停止中 |

<!-- /generated:automations -->

- スケジュールには `--timezone <IANA のタイムゾーン>` が必要です。タイムゾーンは推測しません。
- 起動をオーナーが選ぶものは、`--choose "<automation>=trigger:<cron>"` か `--choose "<automation>=on:<source>.<event> …"` を渡すまで何も作りません。イベントの場合、`--apply` はまず bot にそのコネクターがあるかを Orca に確認します。
- `--apply --receipt <file>` で作成し、ID を記録します。receipt にある名前は二重に作りません。動かしたいものだけを Orca で有効にしてください。

## 上流との関係

<!-- generated:upstream -->

| 上流 | リポジトリ | 固定しているコミット | ファイル数 | ライセンス | 置き場所 |
| --- | --- | --- | --- | --- | --- |
| pstack 0.15.51 | [cursor/plugins](https://github.com/cursor/plugins)、`pstack/` | [`aa9d1df`](https://github.com/cursor/plugins/commit/aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb) | 642 | MIT | [`vendor/pstack/`](../vendor/pstack/) |
| how | [poteto/how](https://github.com/poteto/how) | [`b1ef429`](https://github.com/poteto/how/commit/b1ef42969ea7a2bb50aa26c2480274828a0385e7) | 9 | MIT | [`vendor/lauren/how/`](../vendor/lauren/how/) |
| brainmaxxing | [poteto/brainmaxxing](https://github.com/poteto/brainmaxxing) | [`ec4d8e4`](https://github.com/poteto/brainmaxxing/commit/ec4d8e43dee639d6f5d94aed3ca16af7b298ecfc) | 35 | MIT | [`vendor/lauren/brainmaxxing/`](../vendor/lauren/brainmaxxing/) |
| noodle | [poteto/noodle](https://github.com/poteto/noodle) | [`82d2921`](https://github.com/poteto/noodle/commit/82d2921c52370f23f29086de81ccfb600939c037) | 145 | MIT | [`vendor/lauren/noodle/`](../vendor/lauren/noodle/) |

<!-- /generated:upstream -->

`vendor/` にはこれらのファイルをそのまま置き、中の 2 つの lock ファイルが各ファイルの Git blob ハッシュを記録しています。上流の変更は、`vendor/` や lock を手で編集せず、同期スクリプトで取り込みます。

```sh
deno run -A scripts/sync_upstream.ts --source all                # すべての上流を最新のコミットにする
deno run -A scripts/sync_upstream.ts --source pstack --ref "<sha>"  # 1 つの上流を指定のコミットに固定する
```

スクリプトは vendor のファイルを置き換え、lock を書き直し、ビルドとテストを実行して、結果を 1 つの JSON で出力します。終了コードで、次にすることがわかります。

| 終了コード | 意味 | すること |
| --- | --- | --- |
| 0 | 取り込み、ビルド、検証が完了 | 差分を確認してコミットする |
| 1 | 取り込み自体が失敗。引数の誤りや取得の失敗では何も変更しない。置き換え済みの上流があれば JSON の `applied` に出る | コマンドかネットワークを直して、もう一度実行する |
| 3 | ビルドが新しい上流を受け付けなかった（Orca 版がある上流ファイルが変わった場合など）。`vendor/` と lock は更新済み | `mismatches` に出た箇所を直して、もう一度実行する |
| 4 | ビルドは通り、テストが失敗 | `checks` に出た失敗を直す |

ビルドが上流をどう変えるか、チェックが何を見ていないかは [maintaining.md](maintaining.md) にあります。リンク先の文書は英語です。

## リポジトリの構成

| パス | 中身 | 変更のしかた |
| --- | --- | --- |
| `vendor/` | Git 上の原本、公開 bot 14 件の JSON 原本、各 lock と出典 | Git は `scripts/sync_upstream.ts`、bot 原本は `scripts/sync_grok_bots.ts` で更新 |
| `skills/`、`agents/`、`bots/`、`docs/guide/` | 生成物と、`HAND_WRITTEN` に記載された Orca 用アダプター | `scripts/build.ts` で生成。手書き部分は直接編集 |
| `docs/` | このパッケージの文書。`docs/harness/` はホストごとのアダプターと bot のレイアウト資料 | 手で編集する（生成物の `docs/guide/` と `generated` マーカーの間の表を除く） |
| `scripts/` | ビルド、bot 原本の変換（Deno 2 の `published_bots.ts`）、README の表、ホスト別の対応表、同期・インストール用コマンド | 手で編集する |
| `tests/`、`.github/` | テストと、テストと `build.ts --check` を実行する CI | 手で編集する |
| `.claude-plugin/plugin.json` | パッケージ名・バージョン・説明・作者 | 手で編集する |
| `.claude-plugin/marketplace.json`、`.cursor-plugin/plugin.json`、`gemini-extension.json` | `.claude-plugin/plugin.json` から作るホスト用マニフェスト | `scripts/build.ts` が生成 |
| `GEMINI.md` | Gemini 拡張が読み込む指示 | 手で編集する |

手書きの skill や bot、スクリプト、その入力、ホストの対応表を変更したら、ビルドとチェックを実行します。3 つのコマンドは [maintaining.md](maintaining.md) の冒頭にあります。

`build.ts` が `scripts/readme_tables.ts` を呼び、`<!-- generated:… -->` マーカーに挟まれた表を書きます。そのスクリプトか入力を変更して再ビルドしてください。それ以外の文章と表は直接編集します。このリポジトリで作業するときの規則は [AGENTS.md](../AGENTS.md) にあります。

## ライセンス

MIT。上流の pstack・How・Brainmaxxing・Noodle は Lauren Tan のもので、それぞれの MIT ライセンスに従います。作者と出典は [NOTICE.md](NOTICE.md) を見てください。
