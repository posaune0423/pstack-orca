import { extract } from "./extract_conversations.ts";
import { fail } from "../package.ts";
if (import.meta.main) {
  try {
    extract(Deno.args, true);
  } catch (e) {
    fail(e, 2);
  }
}
