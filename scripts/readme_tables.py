"""Fill the generated tables in README.md, docs/README.ja.md and docs/INVENTORY.md.

A table sits between `<!-- generated:<name> -->` and `<!-- /generated:<name> -->`. build.py rewrites what is between
the markers, and build.py --check fails when a document differs. Everything outside the markers is hand-written.
The tables are made from what the build generates and from the lock files, so adding a bot or syncing upstream
updates them.
"""

from __future__ import annotations

from dataclasses import dataclass
import json
import os
from pathlib import Path
import re
from urllib.parse import urlparse

from package import AUTHORED, FLAG, ROOT, SOURCE, BotTemplate, load_sources, metadata, read_json, split_frontmatter

# Document -> its language and the tables it must hold.
DOCUMENTS = {
    "README.md": ("en", ("contents", "skills", "bots", "automations", "upstream")),
    "docs/README.ja.md": ("ja", ("contents", "skills", "bots", "automations", "upstream")),
    "docs/INVENTORY.md": ("en", ("all-skills",)),
}
MARKED = re.compile(r"(<!-- generated:([a-z-]+) -->\n).*?(<!-- /generated:\2 -->)", re.DOTALL)


@dataclass(frozen=True)
class Group:
    """A row of the skills table: skills that come from one place and are used the same way."""

    key: str
    label: dict  # language -> name of the group
    source: dict  # language -> where its skills come from
    examples: tuple  # shown first in the README; the rest follow in name order


GROUPS = (
    Group("pstack", {"en": "pstack workflows", "ja": "pstack のワークフロー"}, {"en": "pstack", "ja": "pstack"}, ("poteto-mode", "arena", "interrogate", "swarm")),
    Group("principle", {"en": "pstack principles", "ja": "pstack の原則"}, {"en": "pstack", "ja": "pstack"}, ("principle-subtract-before-you-add", "principle-test-behavior-not-implementation")),
    Group("benny", {"en": "Benny's workflows", "ja": "Benny のワークフロー"}, {"en": "pstack (Benny)", "ja": "pstack（Benny）"}, ()),
    Group("how", {"en": "How, standalone", "ja": "How（単独版）"}, {"en": "how", "ja": "how"}, ()),
    Group("brainmaxxing", {"en": "Brainmaxxing", "ja": "Brainmaxxing"}, {"en": "brainmaxxing", "ja": "brainmaxxing"}, ("brainmaxxing-reflect", "brainmaxxing-meditate")),
    Group("noodle", {"en": "Noodle", "ja": "Noodle"}, {"en": "noodle", "ja": "noodle"}, ("noodle-plan", "noodle-review")),
    Group("orca", {"en": "Bot design and upkeep", "ja": "bot の設計と点検"}, {"en": "written for Orca", "ja": "Orca 用"}, ("design-orca-bot",)),
    Group("bot", {"en": "Skills of the bot templates", "ja": "bot テンプレートの skill"}, {"en": "written for Orca", "ja": "Orca 用"}, ("samwise-garden", "engineering-lead-decompose")),
)
TEXT = {
    "en": {
        "contents": ("What", "Count", "Where"), "skills-row": "Skills", "bots-row": "Bot templates", "automations-row": "Automations the templates declare", "agents-row": "Subagent definitions", "sources-row": "Upstream sources, pinned",
        "skills": ("Group", "Skills", "Started by", "Source", "For example"), "total": "Total",
        "person": "a person, with `/name`", "own": "a bot or the model, on its own", "mixed": "{flagged} by a person with `/name`, {own} by a bot or the model",
        "bots": ("Bot", "What it does", "Skills it gets", "Automations", "Based on"), "plus-pstack": "; names pstack's `poteto-mode` for code work", "listing": "public listing", "upstream-source": "upstream sources",
        "automations": ("Automation", "Bot", "Started by", "Registered as"), "schedule": "schedule `{value}`", "event": "event `{value}`", "choice": "what the owner chooses, such as {examples}", "disabled": "disabled",
        "upstream": ("Source", "Repository", "Pinned commit", "Files", "License", "Kept in"),
        "all-skills": ("Skill", "Group", "Started by", "What it is for"), "short-person": "`/name`", "short-own": "on its own", "none": "none", "join": ", ", "or": " or ",
    },
    "ja": {
        "contents": ("種類", "数", "場所"), "skills-row": "skill", "bots-row": "bot テンプレート", "automations-row": "テンプレートが定義する automation", "agents-row": "サブエージェント定義", "sources-row": "固定している上流",
        "skills": ("分類", "数", "呼ばれ方", "出典", "例"), "total": "合計",
        "person": "人が `/名前` で呼ぶ", "own": "bot やモデルが自分で使う", "mixed": "{flagged} 個は人が `/名前` で呼ぶ、{own} 個は bot やモデルが自分で使う",
        "bots": ("Bot", "何をする", "入る skill", "Automation", "もとにしたもの"), "plus-pstack": "。コード作業には pstack の `poteto-mode` を使う", "listing": "公開ページ", "upstream-source": "上流のソース",
        "automations": ("Automation", "Bot", "起動", "登録時の状態"), "schedule": "スケジュール `{value}`", "event": "イベント `{value}`", "choice": "オーナーが選ぶ（例: {examples}）", "disabled": "停止中",
        "upstream": ("上流", "リポジトリ", "固定しているコミット", "ファイル数", "ライセンス", "置き場所"),
        "none": "なし", "join": "、", "or": "、",
    },
}


@dataclass(frozen=True)
class Skill:
    name: str
    description: str
    flagged: bool  # only a person starts it, by typing /name
    group: str  # a Group key


def skills(outputs, collection_skills):
    """Every generated skill, with the group it belongs to. `collection_skills` maps a wrapper's name to its collection."""
    upstream = {path.parent.name for path in (SOURCE / "skills").glob("*/SKILL.md")}
    bots = read_json(AUTHORED / "lauren-bots.json")["bots"]
    wrapped = {skill["name"] for bot in bots for skill in bot.get("upstreamSkills", [])}
    written_for_a_bot = {skill["name"] for bot in bots for skill in bot["skills"]}

    def group(name):
        if name in upstream:
            return "principle" if name.startswith("principle-") else "pstack"
        if name in wrapped:
            return "benny"
        if name in written_for_a_bot:
            return "bot"
        return collection_skills.get(name, "orca")

    found = []
    for path, data in sorted(outputs.items()):
        if path.parts[0] == "skills" and len(path.parts) == 3 and path.name == "SKILL.md":
            text = data.decode()
            found.append(Skill(path.parts[1], metadata(text, "description", ""), FLAG in (split_frontmatter(text)[0] or ""), group(path.parts[1])))
    unknown = sorted({skill.group for skill in found} - {group.key for group in GROUPS})
    if unknown:
        raise ValueError(f"scripts/readme_tables.py has no row in GROUPS for: {', '.join(unknown)}")
    return found


def templates(outputs):
    return [BotTemplate.from_json(path.parts[1], json.loads(data)) for path, data in sorted(outputs.items()) if path.parts[0] == "bots" and path.name == "template.json"]


def table(header, rows):
    lines = ["| " + " | ".join(header) + " |", "| " + " | ".join("---" for _ in header) + " |"]
    return "\n".join(lines + ["| " + " | ".join(str(cell).replace("\n", " ").replace("|", "\\|") for cell in row) + " |" for row in rows]) + "\n"


def code(names, text):
    return text["join"].join(f"`{name}`" for name in names) if names else text["none"]


def started_by(group_skills, text):
    flagged = sum(skill.flagged for skill in group_skills)
    if flagged == len(group_skills):
        return text["person"]
    return text["own"] if not flagged else text["mixed"].format(flagged=flagged, own=len(group_skills) - flagged)


def start_of(automation, text):
    if automation.start:
        kind, value = automation.start
        return text["schedule" if kind == "trigger" else "event"].format(value=value)
    return text["choice"].format(examples=text["or"].join(f"`{example}`" for example in automation.suggest))


def contents_table(text, link, all_skills, bots, outputs):
    return table(text["contents"], [
        (text["skills-row"], len(all_skills), f"[`skills/`]({link('skills/')})"),
        (text["bots-row"], len(bots), f"[`bots/`]({link('bots/')})"),
        (text["automations-row"], sum(len(bot.automations) for bot in bots), "`bots/<id>/automations/`"),
        (text["agents-row"], sum(path.parts[0] == "agents" for path in outputs), f"[`agents/`]({link('agents/')})"),
        (text["sources-row"], len(load_sources()), f"[`vendor/`]({link('vendor/')})"),
    ])


def skills_table(text, language, all_skills):
    rows = []
    for group in GROUPS:
        members = [skill for skill in all_skills if skill.group == group.key]
        names = [skill.name for skill in members]
        missing = [name for name in group.examples if name not in names]
        if missing:
            raise ValueError(f"scripts/readme_tables.py names examples that the group {group.key!r} does not have: {', '.join(missing)}")
        shown = list(group.examples) + [name for name in names if name not in group.examples]
        rows.append((group.label[language], len(members), started_by(members, text), group.source[language], code(shown[:2], text) + (" …" if len(shown) > 2 else "")))
    return table(text["skills"], rows + [(f"**{text['total']}**", f"**{len(all_skills)}**", "", "", "")])


def bots_table(text, language, link, bots):
    summaries = japanese_summaries() if language == "ja" else {bot.id: bot.purpose for bot in bots}
    missing = [bot.id for bot in bots if bot.id not in summaries]
    if missing:
        raise ValueError(f"authored/bots-ja.json has no Japanese summary for: {', '.join(missing)}")
    rows = []
    for bot in bots:
        url = bot.source["url"]
        based_on = f"[{text['upstream-source' if urlparse(url).netloc == 'github.com' else 'listing']}]({url})"
        rows.append((f"[{bot.name}]({link('bots/' + bot.id + '/')})", summaries[bot.id], code(bot.skills, text) + (text["plus-pstack"] if bot.include_pstack else ""),
                     text["join"].join(automation.name for automation in bot.automations) or text["none"], based_on))
    return table(text["bots"], rows)


def upstream_table(text, link):
    rows = []
    for source in load_sources():
        entry = source.entry
        name = f"pstack {entry['version']}" if "version" in entry else source.name
        repository = f"[{urlparse(entry['repository']).path.strip('/')}]({entry['repository']})" + (f"{text['join']}`{entry['subdirectory']}/`" if entry.get("subdirectory") else "")
        rows.append((name, repository, f"[`{entry['commit'][:7]}`]({entry['repository']}/commit/{entry['commit']})", len(entry["files"]), entry["license"], f"[`{source.folder.as_posix()}/`]({link(source.folder.as_posix() + '/')})"))
    return table(text["upstream"], rows)


def tables(outputs, collection_skills, language, link):
    """{table name: function that returns its Markdown} in one language. `link` turns a path from the package root into one the document can use."""
    text, all_skills, bots = TEXT[language], skills(outputs, collection_skills), templates(outputs)
    labels = {group.key: group.label[language] for group in GROUPS}
    return {
        "contents": lambda: contents_table(text, link, all_skills, bots, outputs),
        "skills": lambda: skills_table(text, language, all_skills),
        "bots": lambda: bots_table(text, language, link, bots),
        "automations": lambda: table(text["automations"], [(automation.name, bot.name, start_of(automation, text), text["disabled"]) for bot in bots for automation in bot.automations]),
        "upstream": lambda: upstream_table(text, link),
        "all-skills": lambda: table(text["all-skills"], [(f"[`{skill.name}`]({link('skills/' + skill.name + '/SKILL.md')})", labels[skill.group], text["short-person" if skill.flagged else "short-own"], " ".join(skill.description.split())) for skill in all_skills]),
    }


def japanese_summaries():
    """What each bot does, in Japanese: a translation of the template's English purpose, kept in one authored file."""
    return read_json(AUTHORED / "bots-ja.json")


def documents(outputs, collection_skills):
    """{document path: bytes} with every marked table regenerated from the build's outputs."""
    result = {}
    for document, (language, required) in DOCUMENTS.items():
        path = Path(document)
        current = (ROOT / path).read_text(encoding="utf-8")
        made = tables(outputs, collection_skills, language, lambda target: Path(os.path.relpath(ROOT / target, (ROOT / path).parent)).as_posix() + ("/" if target.endswith("/") else ""))
        marked = [match.group(2) for match in MARKED.finditer(current)]
        if sorted(marked) != sorted(required):
            raise ValueError(f"{document} must hold one marked table each for {', '.join(required)}; it holds {', '.join(marked) or 'none'}. A table is marked <!-- generated:<name> --> … <!-- /generated:<name> -->")
        result[path] = MARKED.sub(lambda match: match.group(1) + "\n" + made[match.group(2)]() + "\n" + match.group(3), current).encode()
    return result
