// Lists the published bot templates with their Orca copy links, from the catalog the README tables use.
// Why links and not an install: Orca plugins have no bot contribution point and the host API cannot create bots,
// so a bot reaches Orca through its share link, which the owner opens and approves.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./skills.ts";

export type Bot = {
  id: string;
  name: string;
  summary: string;
  copy: string | null;
  color: string | null;
  needs: string[];
  original: { label: "Grok" | "pstack"; url: string };
};
type Catalog = {
  summaries: Record<string, { en?: string }>;
  shareLinks: Record<string, string>;
};
type Template = {
  name: string;
  purpose: string;
  includePstack?: boolean;
  source: { url: string; avatarColor?: string; plugins?: { name: string }[] };
};

// One entry per generated template in bots/, named and described as the README's bot table does.
export function bots(root = ROOT): Bot[] {
  const catalog: Catalog = JSON.parse(
    readFileSync(join(root, "scripts", "lauren-bots.json"), "utf8"),
  );
  return readdirSync(join(root, "bots"))
    .filter((id) => existsSync(join(root, "bots", id, "template.json")))
    .sort()
    .map((id) => {
      const template: Template = JSON.parse(
        readFileSync(join(root, "bots", id, "template.json"), "utf8"),
      );
      const { source } = template;
      const needs = new Set(
        (source.plugins ?? []).map((plugin) => plugin.name),
      );
      if (template.includePstack) needs.add("pstack");
      if (id === "benny") needs.add("Slack");
      return {
        id,
        name: template.name,
        summary: catalog.summaries[id]?.en ?? template.purpose,
        copy: catalog.shareLinks[id] ?? null,
        color: source.avatarColor ?? null,
        needs: [...needs],
        original: {
          label: id === "benny" ? "pstack" : "Grok",
          url: source.url,
        },
      };
    });
}

export function describeBots(list: Bot[]): string {
  return [
    "Open a link to add a bot to Orca with its instructions and skills.",
    ...list.map((bot) =>
      `${bot.name}: ${bot.summary}\n  ${bot.copy ?? "No copy link yet"}`
    ),
  ].join("\n");
}
