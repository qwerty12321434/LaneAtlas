import { createServer } from "./server.mjs";
import { spawn, execFileSync } from "node:child_process";
import { readdirSync, statSync } from "node:fs";
function newest(path) {
  const entry = statSync(path, { throwIfNoEntry: false });
  if (!entry) return 0;
  if (!entry.isDirectory()) return entry.mtimeMs;
  return Math.max(
    entry.mtimeMs,
    ...readdirSync(path).map((name) => newest(path + "/" + name)),
  );
}
if (
  ["src", "public", "index.html", "vite.config.ts", "pnpm-lock.yaml"].some(
    (path) => newest(path) > newest("dist/index.html"),
  )
) {
  console.log("Đang build LaneAtlas…");
  for (const args of [
    ["node_modules/typescript/bin/tsc", "--noEmit"],
    ["node_modules/vite/bin/vite.js", "build"],
  ]) {
    execFileSync(process.execPath, args, { stdio: "inherit" });
  }
}
const server = createServer();
server.listen(0, "127.0.0.1", async () => {
  const url = "http://127.0.0.1:" + server.address().port + "/";
  console.log("LaneAtlas · " + url + " · Ctrl+C để dừng");
  if (process.argv.includes("--check")) {
    try {
      for (const file of [
        "",
        "style.css",
        "bridge.js",
        "data/index.js",
        "runs/index.json",
      ]) {
        const response = await fetch(url + file);
        if (!response.ok) throw Error(file + " HTTP " + response.status);
        await response.text();
      }
      console.log("Local viewer OK");
    } finally {
      server.close();
    }
    return;
  }
  if (process.platform === "win32" && !process.argv.includes("--no-open"))
    spawn("rundll32", ["url.dll,FileProtocolHandler", url], {
      windowsHide: true,
    });
});
