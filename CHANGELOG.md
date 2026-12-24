# Changelog

The release workflow writes one section per `vX.Y.Z` tag, newest first, from the commits since the previous tag.

## [0.1.6](https://github.com/posaune0423/pstack-orca/releases/tag/v0.1.6) - 2026-12-22

### What changed

#### Skills

- Updated: `make-bot-ui`, `poteto-mode`

#### Bots

- No changes.

#### Orca plugin

- No changes to `orca/` or `orca-plugin.json`.

### Commits

#### Features

- feat(skills): share project installs across harnesses (#59) (e351687)

#### Fixes

- fix(orca): 自動化コマンド例をシングルクォートにそろえる (#61) (f4c7c7a)
- fix(release): push the CHANGELOG commit with a deploy key (#58) (c43215d)

#### Documentation

- docs(orca): update references for Orca 1.4.314 (#62) (67c4b54)
- docs(pstack): tighten repository instructions (dcb02ae)

#### Maintenance

- chore: default to Claude Opus 5.6 (#63) (53486f9)

## [0.1.5](https://github.com/posaune0423/pstack-orca/releases/tag/v0.1.5) - 2026-12-14

### What changed

#### Skills

- No changes.

#### Bots

- No changes.

#### Orca plugin

- `orca/` or `orca-plugin.json` changed in these commits:
  - fix(orca): clarify bot installation and link to original templates (#56) (8ae536c)

### Commits

#### Fixes

- fix(orca): clarify bot installation and link to original templates (#56) (8ae536c)

## [0.1.4](https://github.com/posaune0423/pstack-orca/releases/tag/v0.1.4) - 2026-12-13

### What changed

#### Skills

- No changes.

#### Bots

- No changes.

#### Orca plugin

- `orca/` or `orca-plugin.json` changed in these commits:
  - fix(orca): rename the plugin and simplify the README (#55) (1522d57)

### Commits

#### Fixes

- fix(orca): rename the plugin and simplify the README (#55) (1522d57)

## [0.1.3](https://github.com/posaune0423/pstack-orca/releases/tag/v0.1.3) - 2026-12-12

### What changed

#### Skills

- No changes.

#### Bots

- No changes.

#### Orca plugin

- No changes to `orca/` or `orca-plugin.json`.

### Commits

#### Documentation

- docs(readme): restructure setup and prepare v0.1.3 (#54) (d96cd59)

## [0.1.2](https://github.com/posaune0423/pstack-orca/releases/tag/v0.1.2) - 2026-12-12

### What changed

#### Skills

- No changes.

#### Bots

- No changes.

#### Orca plugin

- `orca/` or `orca-plugin.json` changed in these commits:
  - feat(orca): add plugin directory cover and screenshots (#53) (f705380)
  - fix(orca): address plugin directory review (#52) (57be25c)

### Commits

#### Features

- feat(orca): add plugin directory cover and screenshots (#53) (f705380)

#### Fixes

- fix(orca): address plugin directory review (#52) (57be25c)

## [0.1.0](https://github.com/posaune0423/pstack-orca/releases/tag/v0.1.0) - 2026-12-12

### What changed

#### Skills

- First release with 121 skills.

#### Bots

- First release with 15 bot templates: [`benny`](https://share.orca.dev/bots/share/03b503a21cd344f6930caaca5799adf5), [`bond`](https://share.orca.dev/bots/share/587ba80cdb9a48f2826cbbfb4cd1d097), [`den`](https://share.orca.dev/bots/share/d8e0ebc608894ebe80b559f930efacd7), [`dr-eggbot`](https://share.orca.dev/bots/share/51741787032147d38f9a5d030fb1557e), [`engineering-lead`](https://share.orca.dev/bots/share/38f4ad337b404064a5ea295b9880d841), [`foreman`](https://share.orca.dev/bots/share/8af282e0abe645b8b2173829c54cf282), [`jobs`](https://share.orca.dev/bots/share/fa68f9208f5a4210835b985dfe952307), [`koala`](https://share.orca.dev/bots/share/574da44fd4bc41d8baacb3d453f318bf), [`loom`](https://share.orca.dev/bots/share/d71813e8b7534dffbd7ae1dc77c0089d), [`porshe`](https://share.orca.dev/bots/share/1178c17b36b643ab99240753c21ac567), [`samwise`](https://share.orca.dev/bots/share/41e4c69494c64ff3a8e024e7388fa2aa), [`stank`](https://share.orca.dev/bots/share/fec1fe9d7d884e3580d477987efce447), [`tinkabot`](https://share.orca.dev/bots/share/c3f195ebb93e4e118d532478d8aa4fd9), [`tteoki`](https://share.orca.dev/bots/share/237e644ac53e4a0fb39923f624d45335), [`wing`](https://share.orca.dev/bots/share/ab288dcba6504ab3a7bae3ec337fd2fc).

#### Orca plugin

- First release of the Orca plugin, built in these commits:
  - fix(orca): 自動更新の条件を正しく書き、lint の失敗を直す (dd59c30)
  - feat(orca): GitHub に新しいリリースが出たら知らせ、カタログ経由で自動更新する流れを整える (2adedc1)
  - fix(orca): 他の実行がロックを外した瞬間に自分のロックが残らないようにする (0c7539c)
  - fix(orca): 終了したプロセスのロックを 2 つの実行が同時に引き継げないようにする (cbb105e)
  - fix(orca): 持ち主のファイルを消さないよう、所有の確認・復旧・ロックを厳しくする (de8513d)
  - fix(orca): ボタンのアイコンを文字の大文字の高さの中央にそろえ、ずれを CI で検出する (74b8256)
  - fix(orca): 中断と同時実行に強いインストーラーにし、パネルの崩れを CI で防ぐ (1ac4784)
  - feat(orca): パネルを作り直し、Grok のアバターと原本への追従を示す、タグでリリースする (4ed3b9e)
  - feat(orca): リポジトリを Orca プラグインとして配布する (dafef9f)

### Commits

#### Features

- feat(orca): GitHub に新しいリリースが出たら知らせ、カタログ経由で自動更新する流れを整える (2adedc1)
- feat(orca): パネルを作り直し、Grok のアバターと原本への追従を示す、タグでリリースする (4ed3b9e)
- feat(orca): リポジトリを Orca プラグインとして配布する (dafef9f)
- feat(bots): 公開済みの共有パッケージを原本と照合する (#44) (e39996c)
- feat(install): document one-command skills and marketplace installs (#40) (5c32446)
- feat(bots): Orca 共有用のポータブルインストールに対応 (#41) (d0a37ba)
- feat(bots): 公開原本から Orca の bot と skill を生成する (#35) (7a3c57e)
- feat(vendor): Lauren Tan の Grok Bot テンプレート原本を保存 (#34) (657c002)
- feat(setup): start model configuration from upstream's defaults, read from vendor at build time (#15) (3e909ee)
- feat(templates): Souls in Orca's shape and seed memory merged in Orca's format (#13) (ce5eea6)
- feat(automations): register owner-chosen schedules and event rules after checking the bot's connectors (#12) (d93134a)
- feat(install-bot): install a bot's skills as real folders and name skill paths in Souls and prompts (#11) (4d4bc04)
- feat(scripts): sync vendored upstreams with a deterministic script (#6) (0139860)
- feat: include Lauren bot catalog and full supplemental skill collections (674a42f)
- feat: port pstack to Orca and multiple agent hosts (c112314)

#### Fixes

- fix(poteto-mode): resolve configured models before delegation (#48) (d70755d)
- fix(shares): accept URLs in generated bot files (#49) (08225ba)
- fix(orca): 自動更新の条件を正しく書き、lint の失敗を直す (dd59c30)
- fix(orca): 他の実行がロックを外した瞬間に自分のロックが残らないようにする (0c7539c)
- fix(orca): 終了したプロセスのロックを 2 つの実行が同時に引き継げないようにする (cbb105e)
- fix(package): align distributed wording with Orca hosts (#47) (8647c7b)
- fix(orca): 持ち主のファイルを消さないよう、所有の確認・復旧・ロックを厳しくする (de8513d)
- fix(orca): ボタンのアイコンを文字の大文字の高さの中央にそろえ、ずれを CI で検出する (74b8256)
- fix(orca): 中断と同時実行に強いインストーラーにし、パネルの崩れを CI で防ぐ (1ac4784)
- fix(bots): Orca の共有リンクに原本の記憶とスキルの全文を含める (#43) (df524d4)
- fix(package): ignore local dependency directories (#38) (1755fd5)

#### Refactoring

- refactor(dev): clarify the contributor guide and Deno checks (#37) (a01e152)
- refactor(scripts): run package and collection tooling on Deno (#36) (9227061)
- refactor(prompts): Orca が配布する指示との重複を削る (#33) (bc3c16a)
- refactor(sources): derive Benny provenance from the upstream lock (#29) (d7f5a9f)
- refactor(docs): keep each repeated passage once and drop schemaVersion from templates (#28) (de2decd)
- refactor(layout): remove authored/ and benny/ from the root (#23) (e1871ac)
- refactor(scripts): remove the Grok recipe importer (#26) (198c14b)
- refactor(build): write the other host manifests from the Claude Code manifest (#25) (413f4c6)
- refactor: remove output keys nobody reads and stale ignore entries (#24) (26573f3)
- refactor(pstack): one file per larger subcommand (#21) (646e66f)
- refactor(scripts): share one package module and list the build's steps in a table (#20) (678b558)
- refactor(build): reword upstream's Cursor and Grok text from a term table and drop patches.json (#10) (a471459)
- refactor(repo): gather hand-written input in authored/, move the locks into vendor/, drop catalog/ (#9) (9a8c311)

#### Documentation

- docs(setup): 未導入の bot をまとめて案内し、コピー後の設定を確認する (#46) (6e006ea)
- docs(readme): スキルと bot の用途・導入手順を英日で整理する (#45) (a15aa2a)
- docs(bots): 英日 README から共有リンクで bot を導入できるようにする (#42) (026dd67)
- docs(readme): clarify Japanese editing guidance and bot import (#31) (f230446)
- docs(readme): align setup and layout with the current package (#30) (86ee6ef)
- docs(notice): link to the generated upstream table instead of repeating its numbers (#27) (7ad4ade)
- docs(readme): rebuild both READMEs around tables the build generates (#22) (695f398)
- docs: remove finished-work notes and duplicates, finish rewording the guide (#18) (c47d06f)
- docs: say the 13 Grok-derived bot templates are summaries, not the originals (#17) (41ba102)
- docs(benny): map each upstream Benny setting to Orca in a table (#16) (24e0b58)
- docs(harness): map waits, PR watching, chat history, bot mail, items, tools, connectors and memory removal to orca commands (#14) (227b9c7)
- docs: initialize pstack-orca project (392b55e)

#### Maintenance

- ci(orca): プラグインのサイズを Orca の上限と照らして計測する (c317594)
- chore(github): PRテンプレートを追加 (#39) (cb5273e)
- test: remove tests that restate the build or pin counts (#19) (f51e1fc)

#### Other

- Add `pullfrog.yml` workflow (a36b807)
- Rename the bot template to Dr. EggBot (bc84bfb)
- Describe bots and workflows as Orca features (0d79688)
- Remove adaptation disclaimers from bot instructions and introductions (3bbd460)
