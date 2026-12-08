# pstack-orca

Lauren Tan の pstack を **Cursor・Claude Code・Codex・Gemini CLI・Orca** で使うための移植版です。共通ワークフローを維持し、ツール・モデル・配置先・Bot 操作の差分をアダプターで吸収します。

**130スキル入口・15 Botテンプレート**を収録しています。[全件一覧と出典・再現度](docs/INVENTORY.md)から、原文を保持したものと独立実装を区別できます。pstack/Benny・単独版How・Brainmaxxing・Noodleの106ワークフローは原文を収録し、24のOrca向けワークフローを追加しています。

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

Dr. Eggbot は、元の recipe 全文を取得できていないため、公開された機能説明に基づく **独立した Orca 実装**として収録しています。原作の全文コピーや忠実な export としては扱いません。手元の元 recipe をそのまま保持して変換する importer もあります。Benny の上流ソースと Orca 向け導入手順も収録しています。

Bot 作成は Orca の提案カード経由、定期実行は停止状態で登録します。既存メモリは維持し、SOUL の置換は明示指定とバックアップを必須にしています。clone・build・スキル導入だけで Bot や automation は起動しません。

詳しい導入・検証方法は [README.md](README.md)、変更範囲・ライセンス・出典は [NOTICE.md](NOTICE.md) を参照してください。

```sh
python3 scripts/pstack.py list --kind bots
python3 scripts/pstack.py list --kind skills
python3 scripts/pstack.py offer-bot --template samwise --agent codex
```

Samwise、Engineering Lead、Tinkabot、Loom、Bond、Den、Wing、Jobs、Koala、Porshe、Stank、떡이、Foreman（作者帰属は暫定）、Benny を追加しています。元のGrok recipeを取得できないBotは、公開仕様に基づく独立実装として扱います。非公開の全作品まで網羅したとは主張しません。
