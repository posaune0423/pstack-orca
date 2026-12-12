// Lists the published bot templates with their Orca copy links, from the catalog the README tables use.
// Why links and not an install: Orca plugins have no bot contribution point and the host API cannot create bots,
// so a bot reaches Orca through its share link, which the owner opens and approves.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./skills.ts";
import { REPOSITORY } from "./catalog.ts";

export type Bot = {
  id: string;
  name: string;
  summary: string;
  copy: string | null;
  color: string | null;
  needs: string[];
  // The original this template follows, and the copy kept in this repository.
  original: { label: string; url: string };
};
type Catalog = {
  summaries: Record<string, { en?: string }>;
  shareLinks: Record<string, string>;
};
type Lock = { name: string; slug?: string; shareId?: string }[];
type Recipe = { profile?: { avatarColor?: unknown } };
type Template = {
  name: string;
  purpose: string;
  includePstack?: boolean;
  source?: { plugins?: { name: string }[] };
};

// One entry per generated template in bots/, named and described as the README's bot table does.
export function bots(root = ROOT): Bot[] {
  const catalog: Catalog = JSON.parse(
    readFileSync(join(root, "scripts", "lauren-bots.json"), "utf8"),
  );
  const lock: Lock = existsSync(join(root, "vendor/grok-bots.lock.json"))
    ? JSON.parse(readFileSync(join(root, "vendor/grok-bots.lock.json"), "utf8"))
    : [];
  return readdirSync(join(root, "bots"))
    .filter((id) => existsSync(join(root, "bots", id, "template.json")))
    .sort()
    .map((id) => {
      const template: Template = JSON.parse(
        readFileSync(join(root, "bots", id, "template.json"), "utf8"),
      );
      const needs = new Set(
        (template.source?.plugins ?? []).map((plugin) => plugin.name),
      );
      if (template.includePstack) needs.add("pstack");
      if (id === "benny") needs.add("Slack");
      const recipePath = join(root, "vendor/grok-bots", `${id}.json`);
      const recipe: Recipe | null = existsSync(recipePath)
        ? JSON.parse(readFileSync(recipePath, "utf8"))
        : null;
      const color = recipe?.profile?.avatarColor;
      const listed = lock.find((entry) => entry.name === id);
      const original = listed?.slug
        ? {
          label: "Published bot template",
          url: `https://grok.com/marketplace/bots/${listed.slug}`,
        }
        : listed
        ? {
          label: "Published bot template",
          url: `${REPOSITORY}/blob/main/vendor/grok-bots/${id}.json`,
        }
        : {
          label: "pstack automation",
          url: `${REPOSITORY}/tree/main/vendor/pstack/automations/${id}`,
        };
      return {
        id,
        name: template.name,
        summary: catalog.summaries[id]?.en ?? template.purpose,
        copy: catalog.shareLinks[id] ?? null,
        color: typeof color === "string" ? color : null,
        needs: [...needs],
        original,
      };
    });
}

export function describeBots(list: Bot[]): string {
  return [
    "Open a link to copy a bot into Orca with its instructions and skills.",
    ...list.map((bot) =>
      `${bot.name}: ${bot.summary}\n  ${bot.copy ?? "No copy link yet"}`
    ),
  ].join("\n");
}
