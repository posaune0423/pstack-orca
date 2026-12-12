<div align="center">

# pstack-orca

**Lauren Tan の pstack の非公式移植版です。開発スキルと Orca 用の bot テンプレートを収録しています。**

このプロジェクトは Lauren Tan、Cursor のいずれとも提携しておらず、どちらからも公認を受けていません。

<img src="assets/hero.svg" width="800" alt="海図の束から飛び出すシャチ" />

[![CI](https://github.com/posaune0423/pstack-orca/actions/workflows/validate.yml/badge.svg)](https://github.com/posaune0423/pstack-orca/actions/workflows/validate.yml)
[![パッケージのライセンス: MIT](https://img.shields.io/badge/license-MIT-1a1b1e.svg?labelColor=141517)](../LICENSE)

[インストール](#インストール) · [スキル](#スキル) · [Bot テンプレート](#bot-テンプレート) · [English](../README.md)

<img src="assets/orca/cover.png" width="620" alt="Unofficial pstack for Orca と Bots タブ" />

</div>

## クイックスタート

次の文をエージェントに貼り付けてください。

```text
https://raw.githubusercontent.com/posaune0423/pstack-orca/main/docs/setup.md を読み、
手順に沿って pstack-orca をセットアップしてください。
インストールを始める前に、使いたいスキルと bot テンプレートを私に確認してください。
```

## 対応環境

- **スキル**は Claude Code、Codex、Gemini CLI、Antigravity で使えます。
- **Bot テンプレート**は [Orca](https://github.com/stablyai/orca) 用です。テンプレートをコピーすると、指示とスキルを備えた bot が作成されます。

<a name="install"></a>

## インストール

### Orca プラグイン

1. Orca のプラグインディレクトリで [**Unofficial pstack for Orca**](https://orca.dev/plugins/posaune0423/pstack-orca) を開きます。
2. **Open in Orca** を選びます。
3. Orca で要求された権限を確認し、インストールを承認します。
4. Orca の右サイドバーで **pstack-orca** パネルを開きます。`orca plugin open posaune0423.pstack-orca` でも開けます。
5. **Skills** タブで **Install skills** を選びます。プラグインは Claude Code、Codex、Gemini CLI 用のスキルをインストールします。対応する設定フォルダーがあれば、Antigravity 用のスキルのリンクも作成し、Claude Code 用のサブエージェントもインストールします。
6. Bot テンプレートを追加する場合は、**Bots** タブに切り替えます。
7. 使いたい bot テンプレートの **Copy** を選びます。
8. Orca でコピーを承認します。

手順 1〜3 は CLI でも行えます。`orca plugin install posaune0423.pstack-orca` を実行し、続けて表示された承認用コマンドを実行します。

プラグインの自動更新が有効なら、Orca はプラグインディレクトリの新しいリリースを初めて検知してから 12 時間後に、その更新を自動で適用できるようになります。その後、プラグインは、自身がインストールしたスキルを更新します。`orca plugin install posaune0423/pstack-orca` で Git から入れた場合は、パネルに新しいリリースが表示されたら `orca plugin update posaune0423.pstack-orca` を実行します。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/orca/skills.png" />
  <img src="assets/orca/skills-light.png" width="640" alt="pstack-orca パネルの Skills タブに表示された Install skills ボタンと Subagents の一覧" />
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/orca/bots.png" />
  <img src="assets/orca/bots-light.png" width="640" alt="Orca の Bots タブに並ぶ bot テンプレートと Copy ボタン" />
</picture>

### Skills CLI

プロジェクトのディレクトリで次のコマンドを実行し、使うエージェントとスキルを選びます。

```sh
npx skills add posaune0423/pstack-orca
```

Gemini CLI を使う場合は `--agent gemini-cli`、Antigravity を使う場合は `--agent antigravity` を付けます。

### Claude Code プラグインマーケットプレイス

Claude Code 内で次のコマンドを実行します。

```text
/plugin marketplace add posaune0423/pstack-orca
/plugin install pstack-orca@pstack-orca
```

### Bot テンプレートの共有リンク

以下の [bot テンプレート](#bot-テンプレート)の **Orca でコピー** を選び、Orca でコピーを承認します。共有リンクはプラグインを入れていなくても使えます。

## 使い方

Claude Code と Antigravity では `/poteto-mode`、Codex では `$poteto-mode` を実行します。Gemini CLI ではエージェントに `poteto-mode` を呼び出すよう頼みます。Claude Code のプラグインマーケットプレイス経由で入れた場合は `/pstack-orca:poteto-mode` を実行します。

たとえば、エージェントに「poteto-mode を使ってこの PR をレビューして」と頼めます。

Bot テンプレートを使う場合は、[セットアップガイド](setup.md)に従うようエージェントに頼みます。エージェントが導入済みの bot を確認し、必要なコピー用リンクを送り、承認したコピーを設定します。

## 機能

### スキル

Lauren Tan の [pstack ワークフロー](https://github.com/cursor/plugins/tree/main/pstack)は、変更の計画、実装案の比較、PR レビューなどに使えます。ほかのスキル集や、bot テンプレートに付属するスキルも収録しています。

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

### Bot テンプレート

Lauren Tan が公開した bot テンプレートや、pstack の不具合調査ワークフローを Orca 向けに移植した Benny をコピーできます。**必要なもの**の列には、各テンプレートに必要な追加スキルやサービスを記載しています。

<!-- generated:bots -->

| Bot テンプレート | できること | 必要なもの | 導入 |
| --- | --- | --- | --- |
| [benny](../bots/benny/) | Slack の不具合報告を仕分けし、確認できた不具合の修正をドラフト PR として作成する。 | pstack, Slack | [Orca でコピー](https://share.orca.dev/bots/share/03b503a21cd344f6930caaca5799adf5) |
| [bond](../bots/bond/) | 機密性のある仕事を一件こなし、結果の受け渡し先を記録する。 | なし | [Orca でコピー](https://share.orca.dev/bots/share/587ba80cdb9a48f2826cbbfb4cd1d097) |
| [den](../bots/den/) | 保護者の依頼を家族の bot に取り次ぐ。 | なし | [Orca でコピー](https://share.orca.dev/bots/share/d8e0ebc608894ebe80b559f930efacd7) |
| [dr eggbot](../bots/dr-eggbot/) | 任せたい仕事を聞き、専用の Orca bot を設計して作成を提案する。 | pstack | [Orca でコピー](https://share.orca.dev/bots/share/51741787032147d38f9a5d030fb1557e) |
| [Engineering Lead](../bots/engineering-lead/) | 開発作業を分担し、CI やレビューで止まっているタスクを追う。 | なし | [Orca でコピー](https://share.orca.dev/bots/share/38f4ad337b404064a5ea295b9880d841) |
| [foreman](../bots/foreman/) | 建設業で滞っている業務について、次に何をするか決める。 | なし | [Orca でコピー](https://share.orca.dev/bots/share/8af282e0abe645b8b2173829c54cf282) |
| [jobs](../bots/jobs/) | 製品に加えたい機能と、削ってよい機能を提案する。 | なし | [Orca でコピー](https://share.orca.dev/bots/share/fa68f9208f5a4210835b985dfe952307) |
| [koala](../bots/koala/) | kody.codes の公開に向けて、開発者に届ける方法を考える。 | なし | [Orca でコピー](https://share.orca.dev/bots/share/574da44fd4bc41d8baacb3d453f318bf) |
| [loom](../bots/loom/) | 関連する Gmail スレッドを読み、返信を下書きする。 | Gmail | [Orca でコピー](https://share.orca.dev/bots/share/d71813e8b7534dffbd7ae1dc77c0089d) |
| [porshe](../bots/porshe/) | Gmail から未払いの請求書や、ほかに回収できる収入を探す。 | Gmail | [Orca でコピー](https://share.orca.dev/bots/share/1178c17b36b643ab99240753c21ac567) |
| [samwise](../bots/samwise/) | 繰り返すコードの問題を見つけ、再発を検出するチェックを加える。 | pstack | [Orca でコピー](https://share.orca.dev/bots/share/41e4c69494c64ff3a8e024e7388fa2aa) |
| [stank](../bots/stank/) | シャワーの時間を知らせる短いメッセージを、指定の時刻に送る。 | なし | [Orca でコピー](https://share.orca.dev/bots/share/fec1fe9d7d884e3580d477987efce447) |
| [tinkabot](../bots/tinkabot/) | API をエージェント用プラグインにまとめ、ローカルで動作を確かめる。 | pstack | [Orca でコピー](https://share.orca.dev/bots/share/c3f195ebb93e4e118d532478d8aa4fd9) |
| [떡이](../bots/tteoki/) | X アカウントの投稿を見直し、次の投稿を下書きする。 | なし | [Orca でコピー](https://share.orca.dev/bots/share/237e644ac53e4a0fb39923f624d45335) |
| [wing](../bots/wing/) | 本人の口調に合わせて、マッチングアプリの自己紹介や返信を下書きする。 | なし | [Orca でコピー](https://share.orca.dev/bots/share/ab288dcba6504ab3a7bae3ec337fd2fc) |

<!-- /generated:bots -->

### オートメーション

一部の bot テンプレートにはオートメーションが付属します。[セットアップガイド](setup.md)では、トリガーを設定し、インポートしたオートメーションを有効にするまで停止状態にしておく手順を説明しています。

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

- [セットアップガイド](setup.md)
- [スキル一覧](INVENTORY.md)
- [pstack ユーザーガイド](guide/README.md)
- [Orca の bot テンプレートガイド](bots.md)

## 開発

リポジトリの構成、ビルド、リリースの手順は[コントリビューションガイド](CONTRIBUTING.md)を参照してください。

## スター履歴

<a href="https://www.star-history.com/?repos=posaune0423%2Fpstack-orca&amp;type=date&amp;legend=top-left">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/chart?repos=posaune0423%2Fpstack-orca&amp;type=date&amp;theme=dark&amp;legend=top-left" />
    <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/chart?repos=posaune0423%2Fpstack-orca&amp;type=date&amp;legend=top-left" />
    <img src="https://api.star-history.com/chart?repos=posaune0423%2Fpstack-orca&amp;type=date&amp;legend=top-left" alt="pstack-orca の GitHub スター履歴" />
  </picture>
</a>

## ライセンス

このパッケージは [MIT ライセンス](../LICENSE)で配布しています。同梱物については[クレジットと上流のライセンス](NOTICE.md)を参照してください。
