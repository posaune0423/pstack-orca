# pstack-orca

**Orca**で使う開発ワークフローとBotテンプレートです。Bot設計、実装、レビュー、定期実行の管理を行うスキルを、**Cursor・Claude Code・Codex・Gemini CLI**から利用できます。

**130スキル入口・15 Botテンプレート**を収録しています。[全件一覧](INVENTORY.md)から各スキルとBotを確認できます。pstack/Benny・単独版How・Brainmaxxing・Noodleの106ワークフローに、24のOrca向けワークフローを追加しています。

```sh
python3 scripts/pstack.py install --target all --project /absolute/path/to/project
python3 scripts/pstack.py setup --budget large
```

上流 0.15.51 の 642 ファイルを原本として保持し、Git blob SHA で検証します。変更は起動時のアダプター参照と、ホスト固有のメタデータに限定しています。上流の原則・手順・実行リソースを短縮していません。

| 対象 | 対応 |
| --- | --- |
| Cursor | ネイティブ plugin / `.cursor/skills` |
| Claude Code | ネイティブ plugin / `.claude/skills` |
| Codex | `.agents/skills` |
| Gemini CLI | extension / `.gemini/skills` |
| Orca | 各ホストのスキル＋Bot・automation・複数プロバイダーの worker |

モデルのデフォルトは親モデル継承です。明示的に指定する場合は、利用可能と確認できたモデル ID を使います。複数ベンダーによるレビューは、対応するプロバイダーを実際に起動できる環境で実施します。

Dr. EggBotは、Bot設計・UI作成・定期実行と会話の点検を行います。recipeの読み込みツールと、Bennyの導入手順も収録しています。

Bot 作成は Orca の提案カード経由、定期実行は停止状態で登録します。既存メモリは維持し、SOUL の置換は明示指定とバックアップを必須にしています。clone・build・スキル導入だけで Bot や automation は起動しません。

## 上流の取り込み

上流の変更は `vendor/` や lock を手で編集せず、スクリプトで取り込みます。

```sh
python3 scripts/sync_upstream.py --source all                # すべての上流を最新にする
python3 scripts/sync_upstream.py --source pstack --ref <sha>  # 1つの上流を指定コミットに固定する
```

`--source` には `pstack`・`how`・`brainmaxxing`・`noodle`・`all` を指定します。`--ref` を省くと上流の最新コミットを使います（`pstack` は `cursor/plugins` で `pstack/` を変更した最新コミット）。スクリプトは `vendor/` と2つの lock を取得したツリーから書き直し、`build.py`、`build.py --check`、テストを順に実行して、結果を JSON で出力します。同じコミットで再実行しても差分は出ません。

| 終了コード | 意味 | 直すもの |
| --- | --- | --- |
| 0 | 取り込みと検証が完了 | なし。差分を確認してコミットする |
| 1 | 取り込み自体の失敗。引数の誤りや取得の失敗では何も変更しない。置き換え済みの上流があれば JSON の `applied` に出る | コマンドかネットワーク。直してから再実行する |
| 3 | `build.py` かその検証が新しい上流を受け付けなかった（`authored/skills/` に Orca 版がある上流ファイルが変わった場合など）。`vendor/` と lock は更新済み | JSON の `mismatches` に出た箇所。直してから再実行する |
| 4 | build は通り、テストが失敗 | JSON の `checks` に出た失敗 |

JSON の `staleReferences` には、置き換え前のコミットやバージョンが残っている文書の行が出ます。

詳しい導入・検証方法と上流からの変更範囲は [README.md](../README.md)、ライセンス・出典は [NOTICE.md](NOTICE.md) を参照してください。

```sh
python3 scripts/pstack.py list --kind bots
python3 scripts/pstack.py list --kind skills
python3 scripts/pstack.py offer-bot --template samwise --agent codex
```

Samwise、Engineering Lead、Tinkabot、Loom、Bond、Den、Wing、Jobs、Koala、Porshe、Stank、떡이、Foreman、Bennyを収録しています。各Botの用途と出典は[全件一覧](INVENTORY.md)にまとめています。

Samwise から Foreman までの 13 体は、原本の bot ではなく要約です。Lauren Tan の Grok bot の公開ページ（名前、説明、うたっている動作）をもとに、Orca 用に書きました（Foreman の作者は暫定です）。原本の Soul・skill・記憶・automation の prompt は取得しておらず、含めていません。そのため、各テンプレートの skill と Soul は、その仕事をこのパッケージの言葉で書いたものです。もとにしたページは各 `template.json` の `source.url` にあります。Dr. EggBot のテンプレートも同じく Orca 用に書いたものです。Benny だけは上流の原稿を `vendor/pstack/automations/benny/` にそのまま持ち、`benny/` はそこからビルドが作るコピーです。
