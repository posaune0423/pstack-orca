"""Archive original Grok Bot recipes. Set CURSOR_ACCESS_TOKEN or use a macOS Cursor CLI login."""
import hashlib
import json
import os
import subprocess
import sys
import tempfile
from datetime import datetime, timezone
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import unquote, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

from package import ROOT, SLUG, json_text, read_json

API = "https://api2.cursor.sh/aiserver.v1.GrokBotService/"
LISTING = "GetPublicGrokBotMarketplaceListing"
IMPORT = "GetGrokBotTemplateImportDetails"


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def cursor_token():
    token = os.environ.get("CURSOR_ACCESS_TOKEN")
    if token or sys.platform != "darwin":
        return token
    result = subprocess.run(
        ["/usr/bin/security", "find-generic-password", "-s", "cursor-access-token",
         "-a", "cursor-user", "-w"], capture_output=True, text=True,
    )
    return result.stdout.strip() if result.returncode == 0 else None


def fetch(source, token):
    marketplace = "slug" in source
    method = LISTING if marketplace else IMPORT
    key = "slug" if marketplace else "shareId"
    entry = {**source, "sourceMethod": method}
    if not marketplace and not token:
        return {**entry, "unavailable": "Cursor login unavailable"}, None

    request = Request(API + method, json.dumps({key: source[key]}).encode(),
                      {"Content-Type": "application/json"})
    if not marketplace:
        request.add_header("Authorization", "Bearer " + token)
    opener = build_opener(NoRedirect)
    try:
        with opener.open(request, timeout=30) as response:
            details = json.load(response)
    except HTTPError as error:
        if error.code == 404 or (not marketplace and error.code == 401):
            return {**entry, "unavailable": f"{method} returned HTTP {error.code}"}, None
        raise

    if marketplace:
        listing = details["listing"]
        if listing["slug"] != source[key]:
            raise ValueError("listing slug mismatch")
        creator = listing.get("creator", {})
        name = creator.get("name")
        handle = creator.get("handles", {}).get("x")
        url = details["templateGetUrl"]
    else:
        template = details["template"]
        if template["shareId"] != source[key]:
            raise ValueError("template share ID mismatch")
        name = details.get("creatorDisplayName")
        handle = None
        if "activeVersion" in template:
            entry["activeVersion"] = template["activeVersion"]
        url = details["blobGetUrl"]
    if name or handle:
        entry["creator"] = {k: v for k, v in (("name", name), ("x", handle)) if v}
        # The reviewed share links use Lauren's earlier display name as well.
        names = {"Lauren Tan"} if marketplace else {"Lauren Tan", "lauren 🎀"}
        if (name and name not in names) or (handle and handle.lstrip("@").casefold() != "poteto"):
            return {**entry, "unavailable": "creator mismatch"}, None

    parts = urlsplit(url)
    if parts.scheme != "https" or not parts.hostname or not parts.hostname.endswith(".amazonaws.com"):
        raise ValueError("expected an HTTPS S3 download")
    entry["storageKey"] = unquote(parts.path.lstrip("/"))
    try:
        with opener.open(url, timeout=60) as response:
            raw = response.read()
    except HTTPError as error:
        if error.code in (403, 404):
            return {**entry, "unavailable": f"template download returned HTTP {error.code}"}, None
        raise
    recipe = json.loads(raw)
    if not isinstance(recipe, dict) or not isinstance(recipe.get("profile"), dict):
        raise ValueError("download has no template profile")
    entry["sha256"] = hashlib.sha256(raw).hexdigest()
    return entry, raw


def sync(root=ROOT):
    sources = read_json(root / "scripts/grok-bot-sources.json")
    vendor = root / "vendor"
    lock = vendor / "grok-bots.lock.json"
    previous = {row["name"]: row for row in read_json(lock)} if lock.exists() else {}
    entries = []
    token = cursor_token()
    if token and (not token.isascii() or not token.isprintable() or " " in token):
        raise ValueError("invalid Cursor access token format")
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    folder = vendor / "grok-bots"
    with tempfile.TemporaryDirectory(dir=vendor) as tmp:
        stage = Path(tmp)
        snapshots = stage / "snapshots"
        snapshots.mkdir()
        for source in sources:
            name = source["name"]
            if not SLUG.fullmatch(name):
                raise ValueError("invalid source name")
            target = folder / (name + ".json")
            old = previous.get(name, {})
            try:
                entry, raw = fetch(source, token)
            except HTTPError as error:
                raise ValueError(f"{name}: HTTP {error.code}") from None
            if raw is None:
                print(f"{name}: {entry['unavailable']}", entry.get("creator", ""))
                if old.get("sha256"):
                    if any(old.get(k) != v for k, v in source.items()) or (
                        hashlib.sha256(target.read_bytes()).hexdigest() != old["sha256"]
                    ):
                        raise ValueError(f"{name}: cannot verify the previous snapshot")
                    print(f"{name}: retaining the previous verified snapshot")
                    os.link(target, snapshots / target.name)
                    entry = old
            else:
                entry["fetchedAt"] = old["fetchedAt"] if old.get("sha256") == entry["sha256"] else now
                (snapshots / target.name).write_bytes(raw)
                print(f"{name}: {entry['sha256']}")
            entries.append(entry)

        staged_lock = stage / lock.name
        staged_lock.write_text(json_text(entries), encoding="utf-8")
        backup = stage / "previous"
        if folder.exists():
            folder.replace(backup)
        try:
            snapshots.replace(folder)
            staged_lock.replace(lock)
        except OSError:
            if folder.exists():
                folder.replace(snapshots)
            if backup.exists():
                backup.replace(folder)
            raise


if __name__ == "__main__":
    try:
        sync()
    except (KeyError, ValueError, OSError, URLError) as error:
        sys.exit(f"Grok Bot sync failed: {error}")
