# pstack-orca

Lauren Tan の [pstack](https://github.com/cursor/plugins/tree/main/pstack)（コーディングエージェント向けの開発ワークフロー集）を、**Orca**・**Claude Code**・**Codex** で使えるようにしたものです。Orca の bot テンプレートも入っています。Cursor と Gemini CLI も同じ skill を読み込めます。English: [README.md](../README.md)

## 何が入っているか

<!-- generated:contents -->

| 種類 | 数 | 場所 |
| --- | --- | --- |
| skill | 130 | [`skills/`](../skills/) |
| bot テンプレート | 15 | [`bots/`](../bots/) |
| テンプレートが定義する automation | 9 | `bots/<id>/automations/` |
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
| bot の設計と点検 | 3 | bot やモデルが自分で使う | Orca 用 | `design-orca-bot`、`automation-healthcheck` … |
| bot テンプレートの skill | 21 | bot やモデルが自分で使う | Orca 用 | `samwise-garden`、`engineering-lead-decompose` … |
| **合計** | **130** |  |  |  |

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
| [bond](../bots/bond/) | 範囲を明示された機密の変換作業を 1 つ、保持する情報を最小限にして完了する。 | `bond-mission` | なし | [公開ページ](https://x.ai/bot/iZvo8_lHfF0csZ-YmcZpv) |
| [den](../bots/den/) | 保護者が許可した依頼を、明示的に許可された家族の bot にだけ中継する。 | `den-relay` | なし | [公開ページ](https://x.ai/bot/0aEcF7mtG_zsDWXEUeOGx) |
| [Dr. EggBot](../bots/dr-eggbot/) | 目的を絞った Orca bot を設計し、Soul と skill を用意し、根拠にもとづいて bot 全体の手入れを提案する。 | `design-orca-bot`、`make-bot-ui`、`automation-healthcheck`、`transcript-healthcheck` | Transcript healthcheck、Automation healthcheck | [公開ページ](https://grok.com/marketplace/bots/dr-eggbot-v2) |
| [Engineering Lead](../bots/engineering-lead/) | 許可された範囲の開発作業を、タスクの分解から、レビューできる検証済みの結果まで受け持つ。 | `engineering-lead-onboard`、`engineering-lead-decompose`、`engineering-lead-chase`、`engineering-lead-pr-attribution`、`engineering-lead-digest`。コード作業には pstack の `poteto-mode` を使う | Chase tracked work | [公開ページ](https://grok.com/marketplace/bots/engineering-lead) |
| [foreman](../bots/foreman/) | ある建設業の業務の積み残しを、具体的な少数の次の行動にする。 | `foreman-ops` | なし | [公開ページ](https://x.ai/bot/cArvDM6FaDzcOxPn6BLfS) |
| [jobs](../bots/jobs/) | 製品の機能の方向性を、価値のある少数の選択肢に絞る。 | `jobs-feature-edit` | なし | [公開ページ](https://x.ai/bot/LqFDQ8zlNLQqlFP_vvzs_) |
| [koala](../bots/koala/) | オーナーがすでに持っている配信手段を使って、開発者向け製品の絞ったローンチを計画する。 | `koala-launch` | なし | [公開ページ](https://x.ai/bot/55VuCAFXxFDHyaGPU3Bxt) |
| [loom](../bots/loom/) | 関連するメールの文脈から返信の下書きを作る。送信もメールの整理もしない。 | `loom-context-draft`、`loom-inbox-ui` | Loom inbox | [公開ページ](https://x.ai/bot/cElGnAaR55iPHK2DGdPdu) |
| [porshe](../bots/porshe/) | 回収できる既存の事業収入を見つけ、次の回収の手を特定する。 | `porshe-collectibles` | Weekday collectibles scan | [公開ページ](https://x.ai/bot/BXDRX1jaURkI4Tx70zLg6) |
| [samwise](../bots/samwise/) | 範囲を決めたコードベースを改善し、確認できた再発する欠陥を 1 つずつ、残り続けるチェックにする。 | `samwise-garden`。コード作業には pstack の `poteto-mode` を使う | Garden the codebase | [公開ページ](https://x.ai/bot/XVhPCRTLUKviN4Lr4-AlP) |
| [stank](../bots/stank/) | オーナーが選んだ現地時刻に、短いシャワーのリマインダーを送る。 | `stank-reminder` | Evening shower reminder | [公開ページ](https://x.ai/bot/FuUabKAg1U5Hyi39TvpTi) |
| [tinkabot](../bots/tinkabot/) | 選んだ API を、使うホスト向けの、検証済みの最小のエージェント用 plugin にまとめる。 | `wrap-api-as-plugin`、`prove-plugin-local`、`publish-plugin`。コード作業には pstack の `poteto-mode` を使う | なし | [公開ページ](https://grok.com/marketplace/bots/tinkabot) |
| [떡이](../bots/tteoki/) | オーナーの SNS アカウントを根拠にもとづいて見直し、次の投稿の下書きを 1 つに絞って作る。 | `tteoki-account-edit` | なし | [公開ページ](https://x.ai/bot/WWh_DzFT09A2-d12tUvj1) |
| [wing](../bots/wing/) | ユーザーが渡した文脈から、事実に沿ったデーティングアプリの文面を下書きする。 | `wing-draft` | なし | [公開ページ](https://x.ai/bot/7tQzGIL3WcHG8_Nt7CVwv) |

<!-- /generated:bots -->

- 公開ページをもとにしたテンプレートは、原本の bot ではなく要約です。Lauren Tan の Grok bot の名前・説明・うたっている動作をもとに Orca 用に書いたもので、原本の Soul・skill・prompt は取得していません。Benny だけは上流のソースが [`vendor/pstack/automations/benny/`](../vendor/pstack/automations/benny/README.md) にそのまま置いてあり、設定の対応は [Benny on Orca](benny-orca.md) にまとめています。
- `install-bot` が書くのは、Orca が bot のフォルダーから読むものだけです。Orca 自身のファイルは置き換えず、既存の記憶は残します。既存の Soul を置き換えるのは `--replace-soul` を付けたときだけで、その前に元の Soul を保存します。各手順は [bots.md](bots.md)、Orca がフォルダーに期待する形は [bot のレイアウト](harness/orca-bot-layout.md)を見てください。
- 別のアプリで使っている bot を移すには、Orca 自身の bot インポートを使います（`orca skills get orca-cli --reference bot-import`）。

## Automations

Orca の automation は、人が入力しなくても bot の実行を始めるもの、つまりスケジュールかイベントのルールです。テンプレートが automation を定義し、`pstack.ts automations` が登録します。

<!-- generated:automations -->

| Automation | Bot | 起動 | 登録時の状態 |
| --- | --- | --- | --- |
| Triage issue reports | benny | オーナーが選ぶ（例: `on:slack.message in=<#channel>`） | 停止中 |
| Reproduce confirmed bugs | benny | オーナーが選ぶ（例: `on:slack.message in=<#channel>`） | 停止中 |
| Transcript healthcheck | Dr. EggBot | スケジュール `44 8 * * 1-5` | 停止中 |
| Automation healthcheck | Dr. EggBot | スケジュール `49 8 * * 1` | 停止中 |
| Chase tracked work | Engineering Lead | オーナーが選ぶ（例: `trigger:0 10 * * 1-5`） | 停止中 |
| Loom inbox | loom | オーナーが選ぶ（例: `on:gmail.new_email`） | 停止中 |
| Weekday collectibles scan | porshe | スケジュール `0 8 * * 1-5` | 停止中 |
| Garden the codebase | samwise | オーナーが選ぶ（例: `on:github.pr_merged in=<owner/repo>`、`trigger:0 9 * * 1`） | 停止中 |
| Evening shower reminder | stank | スケジュール `0 20 * * *` | 停止中 |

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
| `vendor/` | 上流の原本（Benny は `pstack/automations/benny/`）、2 つの lock ファイル、出典の調査記録 `research.json` | `scripts/sync_upstream.ts` で更新（`research.json` は手で編集） |
| `skills/`、`agents/`、`bots/`、`docs/guide/` | 生成物。ただし `scripts/build.ts` の `HAND_WRITTEN` に載っている Orca 用の skill と Dr. EggBot は手書き。インストールされるのは `skills/` | `scripts/build.ts` が生成（手書きのファイルは手で編集） |
| `docs/` | このパッケージの文書。`docs/harness/` はホストごとのアダプターと bot のレイアウト資料 | 手で編集する（生成物の `docs/guide/` と `generated` マーカーの間の表を除く） |
| `scripts/` | `build.ts` と `readme_tables.ts` とその入力（用語の置き換え表 `host-terms.json`、bot の要約 `lauren-bots.json`）、`sync_upstream.ts`、インストーラーの `pstack.ts`、`snapshot.ts` | 手で編集する |
| `tests/`、`.github/` | テストと、テストと `build.ts --check` を実行する CI | 手で編集する |
| `.claude-plugin/plugin.json` | パッケージ名・バージョン・説明・作者 | 手で編集する |
| `.claude-plugin/marketplace.json`、`.cursor-plugin/plugin.json`、`gemini-extension.json` | `.claude-plugin/plugin.json` から作るホスト用マニフェスト | `scripts/build.ts` が生成 |
| `GEMINI.md` | Gemini 拡張が読み込む指示 | 手で編集する |

手書きの skill や bot、スクリプト、その入力、ホストの対応表を変更したら、ビルドとチェックを実行します。3 つのコマンドは [maintaining.md](maintaining.md) の冒頭にあります。

`build.ts` が `scripts/readme_tables.ts` を呼び、`<!-- generated:… -->` マーカーに挟まれた表を書きます。そのスクリプトか入力を変更して再ビルドしてください。それ以外の文章と表は直接編集します。このリポジトリで作業するときの規則は [AGENTS.md](../AGENTS.md) にあります。

## ライセンス

MIT。上流の pstack・How・Brainmaxxing・Noodle は Lauren Tan のもので、それぞれの MIT ライセンスに従います。作者と出典は [NOTICE.md](NOTICE.md) を見てください。
