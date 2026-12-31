import { createServer } from "./server.mjs";
import { spawn } from "node:child_process";
import { resolve } from "node:path";
const server = createServer();
server.listen(0, "127.0.0.1");
await new Promise((resolve) => server.once("listening", resolve));
try {
  for (const test of [
    "smoke",
    "test-inspect",
    "test-route",
    "test-points",
    "test-dense",
  ]) {
    const p = spawn(process.execPath, ["../" + test + ".cjs"], {
      stdio: "inherit",
      env: {
        ...process.env,
        NODE_PATH: resolve("node_modules"),
        ATLAS_URL: "http://127.0.0.1:" + server.address().port + "/",
      },
    });
    if ((await new Promise((resolve) => p.once("exit", resolve))) !== 0)
      throw Error(test);
  }
} finally {
  server.close();
}
