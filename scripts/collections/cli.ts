import { spawn } from "node:child_process";
export function help(usage: string) {
  if (Deno.args.includes("--help") || Deno.args.includes("-h")) {
    console.log("Usage: " + usage);
    Deno.exit(0);
  }
}
export function openReport(target: string) {
  const [command, args] = Deno.build.os === "darwin"
    ? ["open", [target]] as const
    : Deno.build.os === "windows"
    ? ["rundll32", ["url.dll,FileProtocolHandler", target]] as const
    : ["xdg-open", [target]] as const;
  const child = spawn(command, [...args], { stdio: "ignore", detached: true });
  child.on("error", () => {});
  child.unref();
}
