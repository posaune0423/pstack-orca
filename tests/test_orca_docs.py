import re
import shutil
import subprocess
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]
DOCUMENTS = ["docs/harness/orca.md", "docs/harness/orca-bot-layout.md"]
COMMAND = re.compile(r"`orca ([^`]+)`")
WORD = re.compile(r"[a-z][a-z-]*\Z")


def documented_commands():
    """Subcommand paths of every `orca ...` written in the documents, e.g. ("bot", "tools", "add")."""
    found = {}
    for document in DOCUMENTS:
        for match in COMMAND.finditer((ROOT / document).read_text()):
            path = []
            for token in match.group(1).split():
                if not WORD.match(token):
                    break
                path.append(token)
            if path:
                found.setdefault(tuple(path), document)
    return found


class OrcaDocsTests(unittest.TestCase):
    def test_documents_name_subcommands(self):
        commands = documented_commands()
        for expected in [("bot", "create"), ("bot", "memory", "forget"), ("automations", "create"), ("skills", "get", "orca-cli")]:
            self.assertIn(expected, commands)

    @unittest.skipUnless(shutil.which("orca"), "orca is not installed")
    def test_documented_orca_subcommands_exist(self):
        for path, document in sorted(documented_commands().items()):
            with self.subTest(command="orca " + " ".join(path), document=document):
                reply = subprocess.run(["orca", *path, "--help"], capture_output=True, text=True, timeout=60)
                lines = (reply.stdout + reply.stderr).strip().splitlines()
                first = lines[0] if lines else ""
                self.assertFalse(first.startswith("Unknown command"), first)
                # Help opens with the command it matched; a trailing word may be an argument (`skills get <topic>`).
                self.assertTrue(first.startswith("orca "), first)
                matched = tuple(first.split()[1:])
                self.assertGreaterEqual(len(matched), min(2, len(path)), first)
                self.assertEqual(matched, path[:len(matched)], first)


if __name__ == "__main__":
    unittest.main()
