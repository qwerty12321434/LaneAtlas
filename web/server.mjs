import http from "node:http";
import { createReadStream, statSync, readdirSync } from "node:fs";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../", import.meta.url));
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".json": "application/json",
};
function fileFor(path) {
  const file = path.replace(/^\/legacy\//, "/").slice(1);
  if (!/^[a-zA-Z0-9_./-]*$/.test(file) || file.includes("..")) return;
  if (path === "/legacy/index.html") return join(root, "index.html");
  if (path === "/demo-fusion-v3.html") return join(root, "demo-fusion-v3.html");
  if (path === "/demo-fusion.html") return join(root, "demo-fusion.html");
  if (
    /^(style\.css|(app|pipeline|base|points|dense|routes|journey|inspect)\.js|((data|points|roads)\/(index|\d+)|dense\/\d+\/\d+)\.js)$/.test(
      file,
    )
  )
    return join(root, file);
  if (
    /^OpenLane-V2\/subset_B\/val\/\d+\/image\/CAM_\w+\/[\w.-]+\.jpg$/.test(file)
  )
    return join(root, "..", file);
  if (
    /^runs\/(?!references\/|sensors\/)[\w-]+\/(manifest|\d+\/(local\/\d+|global|consensus|refined)|evaluation\/\d+\/(report|devkit|failure_cases))\.json$/i.test(
      file,
    )
  )
    return join(root, file);
}
export function dataset(req, res, next) {
  if (req.url === "/runs/index.json") {
    const dir = join(root, "runs");
    const dirs = statSync(dir, { throwIfNoEntry: false })?.isDirectory()
      ? readdirSync(dir, { withFileTypes: true })
      : [];
    const names = dirs
      .filter(
        (d) =>
          d.isDirectory() &&
          /^[\w-]+$/.test(d.name) &&
          statSync(join(dir, d.name, "manifest.json"), {
            throwIfNoEntry: false,
          })?.isFile(),
      )
      .map((d) => d.name);
    res.writeHead(200, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    res.end(JSON.stringify(names));
    return;
  }
  const file = fileFor(req.url.split("?")[0]);
  if (!file) return next();
  serve(file, res);
}
function serve(file, res) {
  if (!file || !statSync(file, { throwIfNoEntry: false })?.isFile()) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.writeHead(200, {
    "Content-Type": types[extname(file)] || "application/octet-stream",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "no-cache",
  });
  createReadStream(file)
    .on("error", () => res.destroy())
    .pipe(res);
}
export function createServer() {
  return http.createServer((req, res) => {
    if (!/^127\.0\.0\.1:\d+$/.test(req.headers.host || "")) {
      res.writeHead(403);
      res.end();
      return;
    }
    const path = req.url.split("?")[0];
    dataset(req, res, () =>
      serve(
        path === "/bridge.js"
          ? join(root, "web/dist/bridge.js")
          : path === "/"
            ? join(root, "web/dist/index.html")
            : /^\/assets\/[\w-]+\.(js|css)$/.test(path)
              ? join(root, "web/dist", path)
              : null,
        res,
      ),
    );
  });
}
