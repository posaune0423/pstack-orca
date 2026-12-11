# pstack-orca

Lauren Tan の [pstack](https://github.com/cursor/plugins/tree/main/pstack)（コーディングエージェント向けの開発ワークフロー集）を、**Orca**・**Claude Code**・**Codex** で使えるようにしたものです。Orca の bot テンプレートも入っています。Gemini CLI では[拡張機能](harness/gemini.md)としても利用できます。English: [README.md](../README.md)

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
- clone・ビルド・インストールだけでは何も動きません。CLI で導入する場合は、オーナーが Orca の Create bot カードを承認すると bot が作成され、automation はすべて停止中で登録されます。

## インストール

skill を使いたいプロジェクトで、次のコマンドを実行します。

```sh
npx skills add posaune0423/pstack-orca
```

インストーラーで skill とエージェントを選びます。`--list` を付けると、選べる skill 名が表示されます。skill とエージェントを直接指定することもできます。

```sh
npx skills add posaune0423/pstack-orca --skill poteto-mode --agent codex
```

Codex では `$poteto-mode` で呼び出します。Claude Code の場合は `--agent claude-code` でインストールし、`/poteto-mode` で呼び出します。Orca では、そのワークスペースで使うエージェントを選びます。

Skills CLI がコピーするのは、選んだ各 skill のフォルダーです。ランタイムアダプター、各コレクションの元のワークフロー、リポジトリのスクリプトなどの共有ファイルは、プロジェクトの `skills-lock.json` に記録されたバージョンを参照します。読み込むには GitHub へのアクセスか、同じバージョンのチェックアウトが必要です。

### Google Antigravity

Antigravity のワークスペースで次のコマンドを実行します。

```sh
npx skills add posaune0423/pstack-orca --agent antigravity
```

Antigravity はワークスペースの `.agents/skills/` を読み込みます。インストール時に `poteto-mode` を選ぶと、`/poteto-mode` で呼び出せます。[Antigravity の skill の配置と呼び出し方](https://antigravity.google/docs/skills/)

### Claude Code プラグイン

すべての skill、2 つのエージェント定義、共有ファイルをまとめて入れる場合は、Claude Code の中で次の 2 行を実行します。

```text
/plugin marketplace add posaune0423/pstack-orca
/plugin install pstack-orca@pstack-orca
```

プラグインの読み込み後は `/pstack-orca:poteto-mode` で呼び出せます。[Claude Code プラグインの使い方](harness/claude-code.md)

### Orca の bot と automation

公開済みの bot は、[bot 一覧](#bots)の「Orca でコピー」から導入できます。

チェックアウトから導入する場合は、このリポジトリを clone し、Deno 2.9 以降を使います。次のコマンドで Create bot の提案内容を確認できます。

```sh
deno run -A scripts/pstack.ts offer-bot --template dr-eggbot --agent codex
```

オーナーが提案を承認したら、`install-bot` でテンプレートを適用し、`automations` でスケジュールを停止状態で登録します。[bot のセットアップと各手順のプレビュー](bots.md)

## Skills

人が呼ぶ入口には `disable-model-invocation: true` を残し、bot やモデルが自分で選ぶ skill には付けていません。表はこのフラグの意図を示します。すべてのホストが同じ制限を実施するわけではありません。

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

共有リンクを Orca で開くと、チャットやシークレットを共有せずに、bot の Soul、選択した skill、スケジュール済みの automation をコピーできます。コピー後、Loom を使う場合は [Webhook の設定](../bots/loom/skills/loom-webhook-ui/SKILL.md)、Benny を使う場合は [Slack チャンネルの選択](benny-orca.md)が必要です。

<!-- generated:bots -->

| Bot | 導入 | 何をする | 入る skill | Automation | もとにしたもの |
| --- | --- | --- | --- | --- | --- |
| [benny](../bots/benny/) | [Orca でコピー](https://share.orca.dev/bots/share/03b503a21cd344f6930caaca5799adf5) | 範囲を決めた issue 報告を振り分け、検証済みの再現、またはレビューできる下書きの修正につなぐ。 | `benny-orca-dispatch`、`benny-setup`、`benny-triage-issue-reports`、`benny-reproduce-and-fix-issues`。コード作業には pstack の `poteto-mode` を使う | Triage issue reports、Reproduce confirmed bugs | [上流のソース](https://github.com/cursor/plugins/tree/aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb/pstack/automations/benny) |
| [bond](../bots/bond/) | [Orca でコピー](https://share.orca.dev/bots/share/587ba80cdb9a48f2826cbbfb4cd1d097) | 範囲を明示された機密の変換作業を 1 つ、保持する情報を最小限にして完了する。 | なし | なし | [上流のソース](../vendor/grok-bots/bond.json) |
| [den](../bots/den/) | [Orca でコピー](https://share.orca.dev/bots/share/d8e0ebc608894ebe80b559f930efacd7) | 保護者が許可した依頼を、明示的に許可された家族の bot にだけ中継する。 | なし | なし | [上流のソース](../vendor/grok-bots/den.json) |
| [dr eggbot](../bots/dr-eggbot/) | [Orca でコピー](https://share.orca.dev/bots/share/51741787032147d38f9a5d030fb1557e) | 目的を絞った Orca bot を設計し、Soul と skill を用意し、根拠にもとづいて bot 全体の手入れを提案する。 | `design-orca-bot`、`make-bot-ui`、`automation-healthcheck`、`transcript-healthcheck`。コード作業には pstack の `poteto-mode` を使う | transcript-healthcheck、routine-healthcheck | [上流のソース](../vendor/grok-bots/dr-eggbot.json) |
| [Engineering Lead](../bots/engineering-lead/) | [Orca でコピー](https://share.orca.dev/bots/share/38f4ad337b404064a5ea295b9880d841) | 許可された範囲の開発作業を、タスクの分解から、レビューできる検証済みの結果まで受け持つ。 | `engineering-lead-onboard`、`engineering-lead-decompose`、`engineering-lead-chase`、`engineering-lead-pr-attribution`、`engineering-lead-digest` | なし | [上流のソース](../vendor/grok-bots/engineering-lead.json) |
| [foreman](../bots/foreman/) | [Orca でコピー](https://share.orca.dev/bots/share/8af282e0abe645b8b2173829c54cf282) | ある建設業の業務の積み残しを、具体的な少数の次の行動にする。 | なし | なし | [上流のソース](../vendor/grok-bots/foreman.json) |
| [jobs](../bots/jobs/) | [Orca でコピー](https://share.orca.dev/bots/share/fa68f9208f5a4210835b985dfe952307) | 製品の機能の方向性を、価値のある少数の選択肢に絞る。 | なし | なし | [上流のソース](../vendor/grok-bots/jobs.json) |
| [koala](../bots/koala/) | [Orca でコピー](https://share.orca.dev/bots/share/574da44fd4bc41d8baacb3d453f318bf) | Kent C. Dodds の既存の発信先から、kody.codes を使い続けそうな MCP 開発者に届ける施策を提案する。 | なし | なし | [上流のソース](../vendor/grok-bots/koala.json) |
| [loom](../bots/loom/) | [Orca でコピー](https://share.orca.dev/bots/share/d71813e8b7534dffbd7ae1dc77c0089d) | 関連するメールの文脈から返信の下書きを作る。送信もメールの整理もしない。 | `loom-webhook-ui`、`loom-inbox-ui` | Email inbox wake | [上流のソース](../vendor/grok-bots/loom.json) |
| [porshe](../bots/porshe/) | [Orca でコピー](https://share.orca.dev/bots/share/1178c17b36b643ab99240753c21ac567) | 回収できる既存の事業収入を見つけ、次の回収の手を特定する。 | なし | Inbox money scan | [上流のソース](../vendor/grok-bots/porshe.json) |
| [samwise](../bots/samwise/) | [Orca でコピー](https://share.orca.dev/bots/share/41e4c69494c64ff3a8e024e7388fa2aa) | 範囲を決めたコードベースを改善し、確認できた再発する欠陥を 1 つずつ、残り続けるチェックにする。 | `samwise-getting-started`、`samwise-garden`。コード作業には pstack の `poteto-mode` を使う | なし | [上流のソース](../vendor/grok-bots/samwise.json) |
| [stank](../bots/stank/) | [Orca でコピー](https://share.orca.dev/bots/share/fec1fe9d7d884e3580d477987efce447) | オーナーが選んだ現地時刻に、短いシャワーのリマインダーを送る。 | なし | Shower reminder | [上流のソース](../vendor/grok-bots/stank.json) |
| [tinkabot](../bots/tinkabot/) | [Orca でコピー](https://share.orca.dev/bots/share/c3f195ebb93e4e118d532478d8aa4fd9) | API を Cursor／Agent Plugin にまとめ、ローカルで検証し、所属に応じて公開先を選ぶ。 | `wrap-api-as-plugin`、`prove-plugin-local`、`publish-plugin`。コード作業には pstack の `poteto-mode` を使う | なし | [上流のソース](../vendor/grok-bots/tinkabot.json) |
| [떡이](../bots/tteoki/) | [Orca でコピー](https://share.orca.dev/bots/share/237e644ac53e4a0fb39923f624d45335) | オーナーの SNS アカウントを根拠にもとづいて見直し、次の投稿の下書きを 1 つに絞って作る。 | なし | なし | [上流のソース](../vendor/grok-bots/tteoki.json) |
| [wing](../bots/wing/) | [Orca でコピー](https://share.orca.dev/bots/share/ab288dcba6504ab3a7bae3ec337fd2fc) | ユーザーが渡した文脈から、事実に沿ったデーティングアプリの文面を下書きする。 | なし | なし | [上流のソース](../vendor/grok-bots/wing.json) |

<!-- /generated:bots -->

- [14 件の公開 bot 原本](../vendor/grok-bots/)から、各 bot の役割、skill、記憶、起動時の指示を Orca 向けに生成します。必要な接続とスケジュールは [bot の設定](bots.md#published-bot-recipes)を参照してください。Benny は [pstack に含まれる別の原本](../vendor/pstack/automations/benny/README.md)を使います。
- `install-bot` が書くのは、Orca が bot のフォルダーから読むものだけです。Orca 自身のファイルは置き換えず、既存の記憶は残します。既存の Soul を置き換えるのは `--replace-soul` を付けたときだけで、その前に元の Soul を保存します。各手順は [bots.md](bots.md)、Orca がフォルダーに期待する形は [bot のレイアウト](harness/orca-bot-layout.md)を見てください。
- bot を共有するときは、このリポジトリで公開済みのコミットをチェックアウトし、`install-bot` のプレビュー時と適用時の両方に `--portable` を付けます。パッケージ内のファイルへの参照には、そのコミットに固定した GitHub リンクが入ります。Orca の **Settings → Sharing → Create copy link** で、原本に記憶がある場合は **Include memory** から `memory/<template>.md` を選んで共有します。オフラインで手元のチェックアウトを参照する場合は、フラグを省略します。
- vendor または bot テンプレートの変更をマージしたら、更新後の `main` から `install-bot --portable` で公開用の bot に再インストールします。公開用の定時実行ではタイムゾーンを UTC または未設定にします。bot の **Settings → Sharing → Manage sharing → Update link** を開き、テンプレートに記憶がある場合は **Include memory** で `memory/<template>.md` だけを選んで更新します。`deno task check-shares` で公開済みの各 bot が一致することを確認してください。CI でも `main` への push 時と毎日検査します。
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
| `.claude-plugin/marketplace.json`、`gemini-extension.json` | `.claude-plugin/plugin.json` から作るホスト用マニフェスト | `scripts/build.ts` が生成 |
| `GEMINI.md` | Gemini 拡張が読み込む指示 | 手で編集する |

手書きの skill や bot、スクリプト、その入力、ホストの対応表を変更したら、ビルドとチェックを実行します。3 つのコマンドは [maintaining.md](maintaining.md) の冒頭にあります。

`build.ts` が `scripts/readme_tables.ts` を呼び、`<!-- generated:… -->` マーカーに挟まれた表を書きます。そのスクリプトか入力を変更して再ビルドしてください。それ以外の文章と表は直接編集します。このリポジトリで作業するときの規則は [AGENTS.md](../AGENTS.md) にあります。

## ライセンス

MIT。上流の pstack・How・Brainmaxxing・Noodle は Lauren Tan のもので、それぞれの MIT ライセンスに従います。作者と出典は [NOTICE.md](NOTICE.md) を見てください。
