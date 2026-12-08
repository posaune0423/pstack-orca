# pstack-orca

Lauren Tan の pstack を **Cursor・Claude Code・Codex・Gemini CLI・Orca** で使うための移植版です。共通ワークフローを維持し、ツール・モデル・配置先・Bot 操作の差分をアダプターで吸収します。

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
