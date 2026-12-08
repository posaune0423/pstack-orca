#!/usr/bin/env python3
"""Replace vendored upstream sources with a pinned commit, rewrite the locks, rebuild and report as JSON.

Exit codes: 0 synced and verified, 1 the sync itself failed (bad arguments or a failed fetch change
nothing; the report's "applied" lists any source already replaced), 3 build.py or its check rejected the new upstream (its adaptations no longer fit), 4 the tests failed.
"""

import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
EXIT_OK, EXIT_ERROR, EXIT_MISMATCH, EXIT_TESTS_FAILED = 0, 1, 3, 4
STATUS = {EXIT_MISMATCH: "upstream-mismatch", EXIT_TESTS_FAILED: "tests-failed"}
OUTPUT_TAIL = 4000


class SyncError(Exception):
    def __init__(self, message, applied=()):
        super().__init__(message)
        self.applied = list(applied)


def git(*arguments, cwd=None, data=None):
    # Drop inherited repository variables so cwd decides the repository, even when run from a git hook.
    environment = {key: value for key, value in os.environ.items() if key not in {"GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE", "GIT_OBJECT_DIRECTORY", "GIT_COMMON_DIR", "GIT_PREFIX"}}
    environment["GIT_TERMINAL_PROMPT"] = "0"
    done = subprocess.run(["git", *arguments], cwd=cwd, input=data, capture_output=True, env=environment)
    if done.returncode:
        raise SyncError(f"git {' '.join(arguments)} failed: {done.stderr.decode(errors='replace').strip()}")
    return done.stdout


def lock_path(root, name):
    return root / "vendor" / name


def load_locks(root):
    """Return the two lock documents and every source entry keyed by its --source name."""
    upstream = json.loads(lock_path(root, "upstream.lock.json").read_text(encoding="utf-8"))
    collections = json.loads(lock_path(root, "collections.lock.json").read_text(encoding="utf-8"))
    entries = {"pstack": (upstream, Path("vendor/pstack"))}
    for collection in collections["sources"]:
        entries[collection["id"]] = (collection, Path("vendor/lauren") / collection["id"])
    return upstream, collections, entries


def write_json(path, document):
    text = json.dumps(document, indent=2, ensure_ascii=False) + "\n"
    if not path.is_file() or path.read_text(encoding="utf-8") != text:
        path.write_text(text, encoding="utf-8")


def omitted_rules(entry):
    return [item["path"] if isinstance(item, dict) else item for item in entry.get("omitted", [])]


def rule_rank(path, rules):
    """Position of the first rule covering path: a trailing slash is a folder, otherwise an exact file."""
    for index, rule in enumerate(rules):
        if path == rule or (rule.endswith("/") and path.startswith(rule)):
            return index
    return None


def blob_sha(data):
    return hashlib.sha1(b"blob " + str(len(data)).encode() + b"\0" + data).hexdigest()


def resolve_commit(entry, ref, history):
    """Fetch commits and trees only, and return the commit to pin."""
    url, subdirectory = entry["repository"], entry.get("subdirectory")
    git("remote", "add", "origin", url, cwd=history)
    git("fetch", "--quiet", "--filter=blob:none", "origin", ref or "HEAD", cwd=history)
    if ref or not subdirectory:
        return git("rev-parse", "FETCH_HEAD^{commit}", cwd=history).decode().strip()
    commit = git("log", "-1", "--format=%H", "FETCH_HEAD", "--", subdirectory, cwd=history).decode().strip()
    if not commit:
        raise SyncError(f"No upstream commit touches {subdirectory}/ in {url}")
    return commit


def upstream_commits(entry, old, new, history):
    """Commits in old..new that touch the tracked subdirectory, oldest first; None when old is not an ancestor."""
    if old == new:
        return []
    try:
        git("merge-base", "--is-ancestor", old, new, cwd=history)
    except SyncError:
        return None
    arguments = ["log", "--reverse", "--format=%H%x09%cI%x09%s", f"{old}..{new}"]
    if entry.get("subdirectory"):
        arguments += ["--", entry["subdirectory"]]
    commits = []
    for line in git(*arguments, cwd=history).decode().splitlines():
        sha, date, subject = line.split("\t", 2)
        commits.append({"sha": sha, "date": date, "subject": subject})
    return commits


def list_tree(entry, commit, content):
    """Lock entries for the pinned tree, minus omitted paths and anything outside the include rules."""
    treeish = f"{commit}:{entry['subdirectory']}" if entry.get("subdirectory") else commit
    omitted, include = omitted_rules(entry), entry.get("include")
    files, used = [], set()
    for record in git("ls-tree", "-r", "-z", "-l", treeish, cwd=content).split(b"\0"):
        if not record:
            continue
        meta, path = record.split(b"\t", 1)
        mode, kind, sha, size = meta.decode().split()
        path = path.decode()
        skipped = rule_rank(path, omitted)
        if skipped is not None:
            used.add(omitted[skipped])
            continue
        if include is not None and rule_rank(path, include) is None:
            continue
        if kind != "blob":
            raise SyncError(f"Unsupported {kind} entry in upstream tree: {path}")
        files.append({"path": path, "sha": sha, "mode": mode, "size": int(size)})
    files.sort(key=lambda item: (rule_rank(item["path"], include) if include is not None else 0, item["path"].encode()))
    return files, [rule for rule in omitted if rule not in used]


def read_blobs(files, content):
    """Return {sha: bytes} for every listed blob through one cat-file process."""
    wanted = sorted({item["sha"] for item in files})
    output = git("cat-file", "--batch", cwd=content, data="".join(sha + "\n" for sha in wanted).encode())
    blobs, offset = {}, 0
    for sha in wanted:
        end = output.index(b"\n", offset)
        name, kind, size = output[offset:end].decode().split()
        if name != sha or kind != "blob":
            raise SyncError(f"Unexpected object for {sha}: {kind}")
        blobs[sha] = output[end + 1:end + 1 + int(size)]
        offset = end + 1 + int(size) + 1
    return blobs


def stage_tree(files, blobs, target):
    for item in files:
        data, path = blobs[item["sha"]], target / item["path"]
        if blob_sha(data) != item["sha"]:
            raise SyncError(f"Fetched blob does not match its tree entry: {item['path']}")
        path.parent.mkdir(parents=True, exist_ok=True)
        if item["mode"] == "120000":
            os.symlink(data.decode(), path)
        else:
            path.write_bytes(data)
            path.chmod(0o755 if item["mode"] == "100755" else 0o644)


def vendored_state(directory):
    """{path: (blob sha, git mode)} for what is on disk now, so the report shows what the swap really changes."""
    state = {}
    for path in directory.rglob("*") if directory.is_dir() else []:
        if path.is_symlink():
            state[str(path.relative_to(directory))] = (blob_sha(os.readlink(path).encode()), "120000")
        elif path.is_file():
            state[str(path.relative_to(directory))] = (blob_sha(path.read_bytes()), "100755" if os.access(path, os.X_OK) else "100644")
    return state


def prepare(name, entry, vendor, ref, work):
    """Fetch one source into a staging folder without touching the repository."""
    history, content, staged = work / f"{name}-history", work / f"{name}-content", work / f"{name}-tree"
    for repository in (history, content):
        git("init", "--quiet", "--bare", str(repository))
    old_commit = entry["commit"]
    commit = resolve_commit(entry, ref, history)
    git("fetch", "--quiet", "--depth=1", entry["repository"], commit, cwd=content)
    files, omitted_missing = list_tree(entry, commit, content)
    staged.mkdir()
    stage_tree(files, read_blobs(files, content), staged)
    old_files = vendored_state(vendor)
    new_files = {item["path"]: (item["sha"], item["mode"]) for item in files}
    changes = {
        "added": sorted(set(new_files) - set(old_files)),
        "removed": sorted(set(old_files) - set(new_files)),
        "modified": sorted(path for path in set(old_files) & set(new_files) if old_files[path] != new_files[path]),
    }
    report = {
        "source": name,
        "repository": entry["repository"],
        "from": {"commit": old_commit},
        "to": {"commit": commit},
        "changed": commit != old_commit or entry["files"] != files or any(changes.values()),
        "commits": upstream_commits(entry, old_commit, commit, history),
        "files": changes,
        "omittedMissingUpstream": omitted_missing,
    }
    if entry.get("subdirectory"):
        report["subdirectory"] = entry["subdirectory"]
    if "version" in entry:
        manifest = staged / ".cursor-plugin/plugin.json"
        version = json.loads(manifest.read_text(encoding="utf-8"))["version"] if manifest.is_file() else entry["version"]
        report["from"]["version"], report["to"]["version"] = entry["version"], version
    return {"entry": entry, "vendor": vendor, "staged": staged, "files": files, "report": report}


def apply(prepared):
    """Swap the staged tree into vendor/ and update the lock entry in memory."""
    vendor = prepared["vendor"]
    if vendor.exists():
        shutil.rmtree(vendor)
    vendor.parent.mkdir(parents=True, exist_ok=True)
    os.replace(prepared["staged"], vendor)
    entry, report = prepared["entry"], prepared["report"]
    entry["commit"] = report["to"]["commit"]
    if "version" in entry:
        entry["version"] = report["to"]["version"]
    entry["files"] = prepared["files"]


def stale_references(root, reports):
    """Tracked text outside vendor/ that still names a commit or version this run replaced."""
    needles = {}
    for report in reports:
        for key in ("commit", "version"):
            old = report["from"].get(key)
            if old and old != report["to"].get(key):
                needles[old] = {"source": report["source"], "kind": key}
    if not needles:
        return []
    arguments = ["git", "grep", "-nIFz"]
    for needle in needles:
        arguments += ["-e", needle]
    arguments += ["--", ".", ":!vendor"]
    done = subprocess.run(arguments, cwd=root, capture_output=True, encoding="utf-8", errors="replace")
    found = []
    for line in done.stdout.splitlines() if done.returncode == 0 else []:
        path, number, text = line.split("\0", 2)
        for needle, origin in needles.items():
            if needle in text:
                found.append({"path": path, "line": int(number), "value": needle, **origin})
    return found


def default_checks():
    """(name, command, exit code when it fails). build.py owns every rule about how upstream is adapted."""
    return [
        ("build", [sys.executable, "scripts/build.py"], EXIT_MISMATCH),
        ("build-check", [sys.executable, "scripts/build.py", "--check"], EXIT_MISMATCH),
        ("tests", [sys.executable, "-m", "unittest", "discover", "-s", "tests"], EXIT_TESTS_FAILED),
    ]


def run_checks(root, checks):
    """Run checks in order, stop at the first failure, and return (results, mismatch lines, exit code)."""
    results, mismatches, code = [], [], EXIT_OK
    for name, command, failure in checks:
        if code:
            results.append({"name": name, "command": command, "status": "skipped"})
            continue
        done = subprocess.run(command, cwd=root, capture_output=True, encoding="utf-8", errors="replace")
        output = done.stdout + done.stderr
        results.append({"name": name, "command": command, "status": "failed" if done.returncode else "passed", "exitCode": done.returncode, "output": output[-OUTPUT_TAIL:]})
        if done.returncode:
            code = failure
            if failure == EXIT_MISMATCH:
                mismatches = [{"check": name, "message": line} for line in output.splitlines() if line.strip()]
    return results, mismatches, code


def sync(root, sources, ref=None, checks=None):
    """Run the whole sync and return (report, exit code)."""
    upstream, collections, entries = load_locks(root)
    names = list(entries) if "all" in sources else list(dict.fromkeys(sources))
    unknown = [name for name in names if name not in entries]
    if unknown:
        raise SyncError(f"Unknown source: {', '.join(unknown)}. Known: {', '.join(entries)}, all")
    if ref and len(names) != 1:
        raise SyncError("--ref pins one repository; pass a single --source with it")
    with tempfile.TemporaryDirectory(prefix=".sync-upstream-", dir=root) as directory:
        prepared = [prepare(name, entries[name][0], root / entries[name][1], ref, Path(directory)) for name in names]
        applied = []
        try:
            for item in prepared:
                applied.append(item["report"]["source"])
                apply(item)
                write_json(lock_path(root, "upstream.lock.json"), upstream)
                write_json(lock_path(root, "collections.lock.json"), collections)
            return verify(root, [item["report"] for item in prepared], checks)
        except Exception as error:
            raise SyncError(f"Failed after replacing vendored sources: {error!r}", applied) from error


def verify(root, reports, checks):
    results, mismatches, code = run_checks(root, default_checks() if checks is None else checks)
    result = {
        "status": STATUS.get(code, "ok"),
        "exitCode": code,
        "changed": any(report["changed"] for report in reports),
        "sources": reports,
        "staleReferences": stale_references(root, reports),
        "mismatches": mismatches,
        "checks": results,
    }
    return result, code


class Parser(argparse.ArgumentParser):
    def error(self, message):
        raise SyncError(message)


def main(arguments=None):
    parser = Parser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--source", action="append", required=True, help="pstack, how, brainmaxxing, noodle or all; repeatable")
    parser.add_argument("--ref", help="upstream commit to pin; defaults to the latest (for pstack, the latest commit touching pstack/)")
    try:
        args = parser.parse_args(arguments)
        result, code = sync(ROOT, args.source, args.ref)
    except (SyncError, OSError, ValueError, KeyError) as error:
        result, code = {"status": "error", "exitCode": EXIT_ERROR, "error": str(error), "applied": getattr(error, "applied", [])}, EXIT_ERROR
    print(json.dumps(result, indent=2, ensure_ascii=False))
    return code


if __name__ == "__main__":
    sys.exit(main())
