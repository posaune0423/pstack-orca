import { spawnSync } from "node:child_process";
import { decode, ROOT } from "../scripts/package.ts";
export { default as assert } from "node:assert/strict";
export function temp(test: (dir: string) => void) {
  const d = Deno.realPathSync(Deno.makeTempDirSync());
  try {
    test(d);
  } finally {
    Deno.removeSync(d, { recursive: true });
  }
}
export const command = (
  cmd: string,
  args: string[],
  cwd = ROOT,
  env: Record<string, string> = {},
) => {
  const r = spawnSync(cmd, args, {
    cwd,
    env: { ...Deno.env.toObject(), ...env },
    maxBuffer: 32 * 1024 * 1024,
  });
  if (r.error) throw r.error;
  return { status: r.status, out: decode(r.stdout), err: decode(r.stderr) };
};
export function cli(args: string[]) {
  const r = command(Deno.execPath(), [
    "run",
    "-A",
    "scripts/pstack.ts",
    ...args,
  ]);
  if (r.status !== 0) throw Error(r.err);
  return JSON.parse(r.out);
}
