<div align="center">

# <img src="assets/hero.svg" width="480" alt="pstack for Orca" />

[Lauren Tan](https://github.com/poteto) の [pstack](https://github.com/cursor/plugins/tree/main/pstack) を Orca 向けに移植 · [English](../README.md)

[![CI](https://github.com/posaune0423/pstack-orca/actions/workflows/validate.yml/badge.svg)](https://github.com/posaune0423/pstack-orca/actions/workflows/validate.yml)
[![パッケージのライセンス: MIT](https://img.shields.io/badge/license-MIT-1a1b1e.svg?labelColor=141517)](../LICENSE)

[スキル](#スキル) · [Bot テンプレート](#bot-テンプレート) · [オートメーション](#オートメーション)

</div>

<a name="install"></a>
<a name="クイックスタート"></a>

## インストール

### プロジェクトでスキルを共有する

Node.js 22.20 以降で、プロジェクトのルートから [Skills CLI](https://github.com/vercel-labs/skills/blob/v1.11.0/docs/commands.md) を実行します。`--skill` の後に必要なスキル名を並べます。poteto-mode を使う場合は選択に含めます。

```sh
npx skills@1.11.0 add posaune0423/pstack-orca --project --skill poteto-mode principle-prove-it-works --agent universal claude-code --symlink --yes
```

更新も同じプロジェクトのルートで一度実行します。

```sh
npx skills@1.11.0 update --project --source posaune0423/pstack-orca --yes
```

Codex、Antigravity、OpenCode など、プロジェクトの `.agents/skills/` を探索するホストは同じスキル本体を読み込みます。Claude Code は `.claude/skills/` からその本体へのシンボリックリンクをたどります。`skills-lock.json` には、選んだスキルと参照するコミットが記録されます。[パッケージ内のファイル](harness/runtime.md#skills-cli-installs)もそのコミットで確認できます。

スキルフォルダ外のファイルだけが変わった場合、`update` では記録済みのコミットが変わらないことがあります。参照先を更新するには、`npx skills@1.11.0 check --project --source posaune0423/pstack-orca` でローカルの編集を確認し、見つかった編集はバックアップします。上の `add` を同じスキル名で再実行し、`skills-lock.json` の `commit` を確認します。

すでにこの配置で Skills CLI を使っている場合は、更新コマンドを実行します。ホストごとの導入から切り替える場合は、先に `npx skills@1.11.0 list` と `npx skills@1.11.0 list --global` を実行し、有効なプラグインやリンクも確認します。編集したファイルはバックアップし、競合する項目は元のインストーラーで整理するか、探索対象外へ移します。試すだけなら、既存スキルのないプロジェクトから始められます。同じパスを管理するインストーラーは一つにします。

### オプションのプラグイン

**Claude Code マーケットプレイス**のプラグインには、スキル、名前付きサブエージェント、パッケージ内の補助ファイルが含まれます。

```text
/plugin marketplace add posaune0423/pstack-orca
/plugin install pstack-orca@pstack-orca
```

**[Orca プラグイン](https://orca.dev/plugins/posaune0423/pstack-orca)** でスキルや bot を追加できます。Linux の外部ターミナルでは `orca` を `orca-ide` に置き換えます。

```sh
orca plugin install posaune0423.pstack-orca
```

権限を確認し、承認する場合は表示された `--approve` 付きのコマンドを実行します。スキルを使うにはサイドバーで **Install skills** を選びます。

<a name="使い方"></a>

## スキル

[Codex](https://learn.chatgpt.com/docs/build-skills) は `$poteto-mode`、[Claude Code](https://code.claude.com/docs/en/skills) と [Antigravity](https://antigravity.google/docs/skills/) は `/poteto-mode`、[OpenCode v2](https://opencode.ai/docs/skills/) は `@poteto-mode` で起動します。ほかのインターフェースでは、共有フォルダにある `poteto-mode/SKILL.md` を読むよう依頼します。Claude Code マーケットプレイスから導入した場合は `/pstack-orca:poteto-mode` を使います。

<!-- generated:skills -->

| 分類 | 数 | できること | スキルの例 |
| --- | --- | --- | --- |
| pstack のワークフロー | 36 | 変更を計画し、実装案を比較し、PR をレビューする。 | [`poteto-mode`](../skills/poteto-mode/SKILL.md), [`arena`](../skills/arena/SKILL.md) |
| pstack の開発原則 | 24 | 設計を選んだり、変更の検証に必要な根拠を決めたりする。 | [`principle-prove-it-works`](../skills/principle-prove-it-works/SKILL.md) |
| Benny のワークフロー | 3 | 不具合報告を分類し、再現を試みる。 | [`benny-triage-issue-reports`](../skills/benny-triage-issue-reports/SKILL.md) |
| How 単独版 | 1 | コードをたどり、機能の仕組みを説明する。 | [`how-standalone`](../skills/how-standalone/SKILL.md) |
| Brainmaxxing | 6 | 作業記録を振り返り、次回に使えるノートにまとめる。 | [`brainmaxxing-reflect`](../skills/brainmaxxing-reflect/SKILL.md) |
| Noodle | 36 | Noodle の手順で作業を計画し、成果をレビューする。 | [`noodle-plan`](../skills/noodle-plan/SKILL.md) |
| bot テンプレートのスキル | 15 | bot テンプレートに付属するスキルを個別に使う。 | [`samwise-garden`](../skills/samwise-garden/SKILL.md) |
| **合計** | **121** |  |  |

<!-- /generated:skills -->

<a name="bot"></a>

## Bot テンプレート

**Add to Orca** を選び、Orca で追加を承認します。プラグインは不要です。

<!-- generated:bots -->

| Bot テンプレート | できること | 必要なもの | 導入 |
| --- | --- | --- | --- |
| [benny](../bots/benny/) | Slack の不具合報告を仕分けし、確認できた不具合の修正をドラフト PR として作成する。 | pstack, Slack | [Add to Orca](https://share.orca.dev/bots/share/03b503a21cd344f6930caaca5799adf5) |
| [bond](../bots/bond/) | 機密性のある仕事を一件こなし、結果の受け渡し先を記録する。 | なし | [Add to Orca](https://share.orca.dev/bots/share/587ba80cdb9a48f2826cbbfb4cd1d097) |
| [den](../bots/den/) | 保護者の依頼を家族の bot に取り次ぐ。 | なし | [Add to Orca](https://share.orca.dev/bots/share/d8e0ebc608894ebe80b559f930efacd7) |
| [dr eggbot](../bots/dr-eggbot/) | 任せたい仕事を聞き、専用の Orca bot を設計して作成を提案する。 | pstack | [Add to Orca](https://share.orca.dev/bots/share/51741787032147d38f9a5d030fb1557e) |
| [Engineering Lead](../bots/engineering-lead/) | 開発作業を分担し、CI やレビューで止まっているタスクを追う。 | なし | [Add to Orca](https://share.orca.dev/bots/share/38f4ad337b404064a5ea295b9880d841) |
| [foreman](../bots/foreman/) | 建設業で滞っている業務について、次に何をするか決める。 | なし | [Add to Orca](https://share.orca.dev/bots/share/8af282e0abe645b8b2173829c54cf282) |
| [jobs](../bots/jobs/) | 製品に加えたい機能と、削ってよい機能を提案する。 | なし | [Add to Orca](https://share.orca.dev/bots/share/fa68f9208f5a4210835b985dfe952307) |
| [koala](../bots/koala/) | kody.codes の公開に向けて、開発者に届ける方法を考える。 | なし | [Add to Orca](https://share.orca.dev/bots/share/574da44fd4bc41d8baacb3d453f318bf) |
| [loom](../bots/loom/) | 関連する Gmail スレッドを読み、返信を下書きする。 | Gmail | [Add to Orca](https://share.orca.dev/bots/share/d71813e8b7534dffbd7ae1dc77c0089d) |
| [porshe](../bots/porshe/) | Gmail から未払いの請求書や、ほかに回収できる収入を探す。 | Gmail | [Add to Orca](https://share.orca.dev/bots/share/1178c17b36b643ab99240753c21ac567) |
| [samwise](../bots/samwise/) | 繰り返すコードの問題を見つけ、再発を検出するチェックを加える。 | pstack | [Add to Orca](https://share.orca.dev/bots/share/41e4c69494c64ff3a8e024e7388fa2aa) |
| [stank](../bots/stank/) | シャワーの時間を知らせる短いメッセージを、指定の時刻に送る。 | なし | [Add to Orca](https://share.orca.dev/bots/share/fec1fe9d7d884e3580d477987efce447) |
| [tinkabot](../bots/tinkabot/) | API をエージェント用プラグインにまとめ、ローカルで動作を確かめる。 | pstack | [Add to Orca](https://share.orca.dev/bots/share/c3f195ebb93e4e118d532478d8aa4fd9) |
| [떡이](../bots/tteoki/) | X アカウントの投稿を見直し、次の投稿を下書きする。 | なし | [Add to Orca](https://share.orca.dev/bots/share/237e644ac53e4a0fb39923f624d45335) |
| [wing](../bots/wing/) | 本人の口調に合わせて、マッチングアプリの自己紹介や返信を下書きする。 | なし | [Add to Orca](https://share.orca.dev/bots/share/ab288dcba6504ab3a7bae3ec337fd2fc) |

<!-- /generated:bots -->

## オートメーション

一部の bot は[実行条件を設定](setup.md#3-reconcile-the-automations)すると、指定時刻や Slack への投稿時に動きます。

<!-- generated:automations -->

| オートメーション | Bot テンプレート | トリガー |
| --- | --- | --- |
| Triage issue reports | benny | オーナーが Slack チャンネルを指定 |
| Reproduce confirmed bugs | benny | オーナーが Slack チャンネルを指定 |
| transcript-healthcheck | dr eggbot | `44 8 * * 1-5` （現地時刻） |
| routine-healthcheck | dr eggbot | `49 8 * * 1` （現地時刻） |
| Email inbox wake | loom | `webhook.call` |
| Inbox money scan | porshe | `0 8 * * 1-5` （現地時刻） |
| Shower reminder | stank | `0 20 * * *` （現地時刻） |

<!-- /generated:automations -->

## ドキュメント

[セットアップ](setup.md) · [スキル一覧](INVENTORY.md) · [pstack ガイド](guide/README.md) · [Bot テンプレートガイド](bots.md) · [コントリビューション](CONTRIBUTING.md)

[MIT ライセンス](../LICENSE) · [クレジット](NOTICE.md) · [スター履歴](https://www.star-history.com/?repos=posaune0423%2Fpstack-orca&type=date)
