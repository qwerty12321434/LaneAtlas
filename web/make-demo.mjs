import { build } from "vite";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL(".", import.meta.url)));
const json = (name) =>
  JSON.parse(readFileSync("../runs/toponet/11005/" + name + ".json", "utf8"));
const pack = (graph) => {
  const lanes = graph.lanes
    .filter((l) => l.observations >= 3)
    .map(({ points, id, score, observations }) => ({
      id,
      score,
      observations,
      points: points.map(([x, y]) => [+x.toFixed(2), +y.toFixed(2)]),
    }));
  const ids = new Set(lanes.map((l) => l.id));
  return {
    lanes,
    edges: graph.edges.filter((e) => ids.has(e.from) && ids.has(e.to)),
  };
};
const refined = process.argv.includes("--refined");
const { preview, ...stats } = json(refined ? "comparison-v3" : "diagnostic");
const payload = {
  old: pack(json(refined ? "consensus" : "global")),
  next: pack(json(refined ? "refined" : "consensus")),
  gt: preview ?? json("reference-preview"),
  stats,
};
for (const [graph, stats] of [
  [payload.old, payload.stats.baseline],
  [payload.next, payload.stats.consensus],
]) {
  if (stats.lanes !== graph.lanes.length || stats.edges !== graph.edges.length)
    throw Error(
      refined ? "Re-run check_refined.py" : "Re-run check_consensus.py",
    );
}
const built = await build({
  configFile: false,
  define: { "process.env.NODE_ENV": '"production"' },
  build: {
    write: false,
    lib: { entry: "src/demo/main.tsx", name: "FusionDemo", formats: ["iife"] },
  },
});
const script = built[0].output.find((x) => x.type === "chunk").code;
const style = readFileSync("src/demo/style.css", "utf8");
writeFileSync(
  refined ? "../demo-fusion-v3.html" : "../demo-fusion.html",
  '<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>LaneAtlas · Ghép làn 11005</title><style>' +
    style +
    '</style></head><body><div id="root"></div><script>window.demo=' +
    JSON.stringify(payload).replaceAll("<", "\\u003c") +
    ";<\/script><script>" +
    script.replace(/<\\?\/script/gi, "<\\/script") +
    "<\/script></body></html>",
);
