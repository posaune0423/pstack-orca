// The pstack-orca sidebar panel. Orca strips the types and compiles the JSX when it loads, with no build step.
import {
  atom,
  Badge,
  Button,
  Heading,
  List,
  ListItem,
  plugin,
  read,
  Row,
  Separator,
  set,
  shell,
  Stack,
  Text,
} from "orca";
import type { Bot } from "./bots.ts";
import type { Status } from "./skills.ts";

type State = { status: Status; bots: Bot[]; summary?: string };

const state = atom<State | null>(null);
const busy = atom(false);
const message = atom<string | null>(null);

async function run(name: "state" | "install" | "uninstall") {
  set(busy, true);
  try {
    const next = await plugin.request(name) as State;
    set(state, next);
    if (next.summary) set(message, next.summary);
  } catch (error) {
    set(message, (error as Error).message);
  } finally {
    set(busy, false);
  }
}

export function setup() {
  void run("state");
}

function Skills({ status }: { status: Status }) {
  const count = status.installed.length;
  const stale = status.installed.some((s) => s.version !== status.version) ||
    (status.libraryVersion !== null &&
      status.libraryVersion !== status.version);
  const working = read(busy);
  return (
    <Stack gap="sm">
      <Row justify="between">
        <Heading level={2}>Skills</Heading>
        <Badge tone={count ? (stale ? "warning" : "success") : "neutral"}>
          {count ? `${count} installed` : "Not installed"}
        </Badge>
      </Row>
      <Text muted size="sm">
        Copies the pstack skills to{" "}
        {status.shared}, links them for Antigravity and Grok, and adds the
        poteto-agent subagent to Claude Code.
      </Text>
      <Row gap="xs">
        <Button
          icon="download"
          disabled={working}
          onPress={() => run("install")}
        >
          {count ? "Update skills" : "Install skills"}
        </Button>
        {count
          ? (
            <Button
              icon="delete"
              variant="ghost"
              tone="danger"
              disabled={working}
              onPress={() => run("uninstall")}
            >
              Remove
            </Button>
          )
          : null}
      </Row>
    </Stack>
  );
}

function Bots({ bots }: { bots: Bot[] }) {
  return (
    <Stack gap="sm">
      <Heading level={2}>Bots</Heading>
      <Text muted size="sm">
        Open a bot to copy it into Orca with its instructions and skills.
      </Text>
      <List label="Bot templates">
        {bots.filter((bot) => bot.copy).map((bot) => (
          <ListItem
            title={bot.name}
            description={bot.summary}
            icon="bot"
            onPress={() => shell.openExternal(bot.copy!)}
          />
        ))}
      </List>
    </Stack>
  );
}

export default function Panel() {
  const current = read(state);
  const note = read(message);
  return (
    <Stack gap="md">
      <Heading>pstack-orca {current ? current.status.version : ""}</Heading>
      {current
        ? <Skills status={current.status} />
        : <Text muted>Loading</Text>}
      {note ? <Text size="sm">{note}</Text> : null}
      <Separator />
      {current ? <Bots bots={current.bots} /> : null}
    </Stack>
  );
}
