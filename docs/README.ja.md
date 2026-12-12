<div align="center">

# pstack-orca

**Lauren Tan の pstack を Orca に移植した非公式版です。開発スキルと、仕事をひとつずつ任せられる bot が使えます。**

このプロジェクトは Lauren Tan、Cursor のいずれとも提携しておらず、どちらからも公認を受けていません。

<img src="assets/hero.svg" width="800" alt="海図の束から飛び出すシャチ" />

[![CI](https://github.com/posaune0423/pstack-orca/actions/workflows/validate.yml/badge.svg)](https://github.com/posaune0423/pstack-orca/actions/workflows/validate.yml)
[![パッケージのライセンス: MIT](https://img.shields.io/badge/license-MIT-1a1b1e.svg?labelColor=141517)](../LICENSE)

[スキル](#スキル) · [Bot](#bot) · [English](../README.md)

</div>

## クイックスタート

次の文をエージェントに貼り付けてください。

```text
https://raw.githubusercontent.com/posaune0423/pstack-orca/main/docs/setup.md を読み、
手順に沿って pstack-orca をセットアップしてください。
インストールを始める前に、使いたいスキルと bot を私に確認してください。
```

## pstack-orca でできること

普段のコーディングエージェントに PR レビューなどの手順を教えたいときは、Lauren Tan のスキル集 [pstack](https://github.com/cursor/plugins/tree/main/pstack) を使えます。スキルだけで動きます。ひとつの仕事を専任のエージェントに任せたいときは、Lauren が公開した bot を [Orca](https://github.com/stablyai/orca) にコピーできます。pstack の不具合調査ワークフローを移植した Benny も含まれています。

## スキル

<!-- generated:skills -->

| 分類 | 数 | できること | スキルの例 |
| --- | --- | --- | --- |
| pstack のワークフロー | 36 | 変更を計画し、実装案を比較し、PR をレビューする。 | [`poteto-mode`](../skills/poteto-mode/SKILL.md), [`arena`](../skills/arena/SKILL.md) |
| pstack の開発原則 | 24 | 設計の判断や、変更の検証方法を決める。 | [`principle-prove-it-works`](../skills/principle-prove-it-works/SKILL.md) |
| Benny のワークフロー | 3 | 不具合報告を分類し、再現を試みる。 | [`benny-triage-issue-reports`](../skills/benny-triage-issue-reports/SKILL.md) |
| How 単独版 | 1 | コードをたどり、機能の仕組みを説明する。 | [`how-standalone`](../skills/how-standalone/SKILL.md) |
| Brainmaxxing | 6 | 作業記録を振り返り、次回に使えるノートにまとめる。 | [`brainmaxxing-reflect`](../skills/brainmaxxing-reflect/SKILL.md) |
| Noodle | 36 | Noodle の手順で作業を計画し、成果をレビューする。 | [`noodle-plan`](../skills/noodle-plan/SKILL.md) |
| bot 用スキル | 15 | 各 bot に含まれる個別の仕事を実行する。 | [`samwise-garden`](../skills/samwise-garden/SKILL.md) |
| **合計** | **121** |  |  |

<!-- /generated:skills -->

[全スキルの一覧](INVENTORY.md)と [pstack のユーザーガイド](guide/README.md)も参照できます。

### インストール

プロジェクトで次のコマンドを実行し、`poteto-mode` と Orca で使うエージェントを選びます。

```sh
npx skills add posaune0423/pstack-orca
```

| 環境 | インストール方法 | 最初に呼び出すスキル |
| --- | --- | --- |
| Claude Code または Codex | 上のコマンドを実行します。 | Claude Code は `/poteto-mode`、Codex は `$poteto-mode` |
| Claude Code プラグイン | 初回に `/plugin marketplace add posaune0423/pstack-orca` を実行し、続けて `/plugin install pstack-orca@pstack-orca` を実行します。 | `/pstack-orca:poteto-mode` |
| Orca プラグイン | Orca のコミュニティカタログで **Unofficial pstack for Orca** を探すか、`orca plugin install posaune0423.pstack-orca` を実行して承認し、**pstack-orca** パネルで **Install skills** を選びます。Claude Code、Codex、Gemini CLI、Antigravity 用のスキルと、Claude Code 用のサブエージェントが入ります。カタログから入れたプラグインは、プラグインの自動更新が有効なら、Orca が新しいリリースを最初に見てから 12 時間後に自動で更新し、そのあとプラグインが入れたスキルも更新します。`orca plugin install posaune0423/pstack-orca` は Git から入れる方法で、Orca は自動では更新しません。新しいリリースが出るとパネルに表示されます。 | Claude Code では `/poteto-mode`、Codex では `$poteto-mode` |
| Google Antigravity | `npx skills add posaune0423/pstack-orca --agent antigravity` を実行し、`poteto-mode` を選びます。 | `/poteto-mode` |
| Gemini CLI | `npx skills add posaune0423/pstack-orca --agent gemini-cli` を実行します。 | Gemini に `poteto-mode` を呼び出すよう頼みます。 |

たとえば、エージェントに「`poteto-mode` を使ってこの PR をレビューして」と頼めます。

## Bot

使いたい bot の「**Orca でコピー**」を開くと、その bot の指示とスキルをまとめて導入できます。Orca プラグインを入れている場合は、**pstack-orca** パネルにも同じリンクが並びます。「必要なもの」には、元の bot テンプレートで使う追加ツールを示しています。

<!-- generated:bots -->

| Bot | できること | 必要なもの | 導入 |
| --- | --- | --- | --- |
| [benny](../bots/benny/) | Slack の不具合報告を調べ、再現できたものは修正のドラフト PR にまとめる。 | pstack, Slack | [Orca でコピー](https://share.orca.dev/bots/share/03b503a21cd344f6930caaca5799adf5) |
| [bond](../bots/bond/) | 機密資料の転記や抽出を引き受け、結果の受け渡し先を記録する。 | なし | [Orca でコピー](https://share.orca.dev/bots/share/587ba80cdb9a48f2826cbbfb4cd1d097) |
| [den](../bots/den/) | 保護者の依頼を家族の bot に取り次ぐ。 | なし | [Orca でコピー](https://share.orca.dev/bots/share/d8e0ebc608894ebe80b559f930efacd7) |
| [dr eggbot](../bots/dr-eggbot/) | 任せたい仕事を聞き、専用の Orca bot を設計して作成を提案する。 | pstack | [Orca でコピー](https://share.orca.dev/bots/share/51741787032147d38f9a5d030fb1557e) |
| [Engineering Lead](../bots/engineering-lead/) | 開発作業を分担し、CI やレビューで止まっているタスクを追う。 | なし | [Orca でコピー](https://share.orca.dev/bots/share/38f4ad337b404064a5ea295b9880d841) |
| [foreman](../bots/foreman/) | 建設業の見積もりや経費処理など、滞った業務の優先順位を決める。 | なし | [Orca でコピー](https://share.orca.dev/bots/share/8af282e0abe645b8b2173829c54cf282) |
| [jobs](../bots/jobs/) | 製品に加えたい機能と、削ってよい機能を提案する。 | なし | [Orca でコピー](https://share.orca.dev/bots/share/fa68f9208f5a4210835b985dfe952307) |
| [koala](../bots/koala/) | kody.codes の公開に向けて、開発者に届ける方法を考える。 | なし | [Orca でコピー](https://share.orca.dev/bots/share/574da44fd4bc41d8baacb3d453f318bf) |
| [loom](../bots/loom/) | 関連する Gmail スレッドを読み、返信を下書きする。 | Gmail | [Orca でコピー](https://share.orca.dev/bots/share/d71813e8b7534dffbd7ae1dc77c0089d) |
| [porshe](../bots/porshe/) | Gmail から未払いの請求などを見つけ、回収の手順を提案する。 | Gmail | [Orca でコピー](https://share.orca.dev/bots/share/1178c17b36b643ab99240753c21ac567) |
| [samwise](../bots/samwise/) | 繰り返すコードの問題を見つけ、再発を検出するチェックを加える。 | pstack | [Orca でコピー](https://share.orca.dev/bots/share/41e4c69494c64ff3a8e024e7388fa2aa) |
| [stank](../bots/stank/) | 決めた時刻にシャワーを促す。 | なし | [Orca でコピー](https://share.orca.dev/bots/share/fec1fe9d7d884e3580d477987efce447) |
| [tinkabot](../bots/tinkabot/) | API をエージェント用プラグインにまとめ、ローカルで動作を確かめる。 | pstack | [Orca でコピー](https://share.orca.dev/bots/share/c3f195ebb93e4e118d532478d8aa4fd9) |
| [떡이](../bots/tteoki/) | X アカウントの投稿を見直し、次の投稿を下書きする。 | なし | [Orca でコピー](https://share.orca.dev/bots/share/237e644ac53e4a0fb39923f624d45335) |
| [wing](../bots/wing/) | 本人の口調に合わせて、マッチングアプリの自己紹介や返信を下書きする。 | なし | [Orca でコピー](https://share.orca.dev/bots/share/ab288dcba6504ab3a7bae3ec337fd2fc) |

<!-- /generated:bots -->

エージェントに「**[docs/setup.md](setup.md) に従って設定して**」と頼むと、希望した bot のうち未導入のものだけコピー用リンクが届きます。Orca でコピーを承認すると、エージェントが設定を進めます。

[メンテナーガイド](CONTRIBUTING.md) · [クレジットとライセンス](NOTICE.md)
