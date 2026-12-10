import { help } from "./cli.ts";
import { extract } from "./extract_conversations.ts";
import { fail } from "../package.ts";
if (import.meta.main) {
  help(
    "brainmaxxing_extract.ts PROJECT_DIR OUTPUT_DIR [--batches N] [--from DATE] [--to DATE] [--min-size BYTES]",
  );
  try {
    extract(Deno.args, true);
  } catch (e) {
    fail(e, 2);
  }
}
