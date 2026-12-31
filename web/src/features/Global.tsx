import { useState, useEffect } from "react";
import type { Lane } from "@/data/run";
type Segment = Lane & { observations: number; frames: string[] };
type Graph = {
  scene: string;
  axes: string;
  source: string;
  lanes: Segment[];
  edges: { from: string; to: string; review: boolean }[];
};
type Version = "global" | "consensus" | "refined";
export function Global(props: {
  scene: string;
  run: string;
  position: number[];
}) {
  const demo = props.scene === "11005" && props.run === "toponet";
  const [version, change] = useState<Version>("consensus");
  const mode = demo ? version : "global";
  return (
    <>
      {demo && (
        <div className="actions">
          <button
            className={mode === "refined" ? "mint" : ""}
            onClick={() => change("refined")}
          >
            Nút giao V3
          </button>
          <button
            className={mode === "consensus" ? "mint" : ""}
            onClick={() => change("consensus")}
          >
            Ghép đa khung V2
          </button>
          <button
            className={mode === "global" ? "mint" : ""}
            onClick={() => change("global")}
          >
            Bản ban đầu
          </button>
          <a href="/demo-fusion-v3.html" target="_blank" rel="noreferrer">
            So sánh V2 ↔ V3 ↗
          </a>
          <a href="/demo-fusion.html" target="_blank" rel="noreferrer">
            So sánh song song V1 ↔ V2 ↗
          </a>
        </div>
      )}
      <GraphView
        {...props}
        key={props.scene + props.run + mode}
        version={mode}
      />
    </>
  );
}
function GraphView({
  scene,
  run,
  position,
  version,
}: {
  version: Version;
  scene: string;
  run: string;
  position: number[];
}) {
  const newer = version !== "global";
  const [graph, set] = useState<Graph>();
  const [msg, error] = useState("");
  const [minimum, limit] = useState(newer || scene === "11005" ? 3 : 2);
  const [selected, hover] = useState<Segment>();
  const url = "/runs/" + run + "/" + scene + "/" + version + ".json";
  useEffect(() => {
    const ac = new AbortController();
    set(undefined);
    error("");
    hover(undefined);
    if (!/^[\w-]+$/.test(run)) return error("Tên lần chạy không hợp lệ");
    fetch(url, { signal: ac.signal })
      .then(async (r) => {
        if (!r.ok) throw Error("Chưa có bản đồ ghép cho chuỗi này.");
        const g: Graph = await r.json();
        if (
          g.axes !== "scene_xyz_m" ||
          g.source !== run ||
          g.scene !== scene ||
          !Array.isArray(g.edges) ||
          !Array.isArray(g.lanes) ||
          !g.lanes.every(
            (l) =>
              Number.isInteger(l.observations) &&
              Array.isArray(l.points) &&
              l.points.length > 1 &&
              l.points.every(
                (p) =>
                  Array.isArray(p) &&
                  p.length === 3 &&
                  p.every(Number.isFinite),
              ),
          )
        )
          throw Error("Bản đồ ghép không hợp lệ.");
        if (!ac.signal.aborted) set(g);
      })
      .catch((e) => {
        if (!ac.signal.aborted) error(e.message);
      });
    return () => ac.abort();
  }, [scene, run, url]);
  if (!graph) return <p>{msg || "Đang đọc đồ thị…"}</p>;
  const lines = graph.lanes.filter((l) => l.observations >= minimum);
  const bounds = graph.lanes.reduce(
    (b, l) =>
      l.points.reduce(
        ([a, c, d, e], [x, y]) => [
          Math.min(a, x),
          Math.min(c, -y),
          Math.max(d, x),
          Math.max(e, -y),
        ],
        b,
      ),
    [Infinity, Infinity, -Infinity, -Infinity],
  );
  const [x, y, right, bottom] = bounds;
  const ids = new Set(lines.map((l) => l.id));
  const edges = graph.edges.filter((e) => ids.has(e.from) && ids.has(e.to));
  const incoming = edges
    .filter((e) => e.to === selected?.id)
    .map((e) => e.from);
  const outgoing = edges
    .filter((e) => e.from === selected?.id)
    .map((e) => e.to);
  return (
    <>
      <div className="actions">
        <label>
          Quan sát ≥ {minimum}
          <input
            type="range"
            min={newer ? 3 : 1}
            max={Math.max(2, ...graph.lanes.map((l) => l.observations))}
            value={minimum}
            onChange={(e) => {
              limit(+e.target.value);
              hover(undefined);
            }}
          />
        </label>
        {lines.length} / {graph.lanes.length} đoạn · {edges.length} kết nối · Hệ
        tọa độ chuỗi (m)
        <a href={url} download>
          Tải đồ thị đầy đủ
        </a>
      </div>
      {lines.length ? (
        <svg
          style={{
            width: "100%",
            height: "46vh",
            borderRadius: 12,
            background: "#0b131e",
          }}
          aria-label="Đồ thị toàn chuỗi"
          viewBox={[x - 4, y - 4, right - x + 8, bottom - y + 8].join(" ")}
          onPointerLeave={() => hover(undefined)}
        >
          {lines.map((l) => (
            <polyline
              key={l.id}
              fill="none"
              points={l.points.map(([a, b]) => a + "," + -b).join(" ")}
              strokeWidth={selected === l ? 1.4 : 0.65}
              stroke={
                selected === l
                  ? "#ffc367"
                  : incoming.includes(l.id)
                    ? "#55b7ff"
                    : outgoing.includes(l.id)
                      ? "#66ff82"
                      : "#56e6d0"
              }
              opacity={
                selected &&
                selected !== l &&
                !incoming.includes(l.id) &&
                !outgoing.includes(l.id)
                  ? 0.24
                  : 0.85
              }
              onPointerEnter={() => hover(l)}
            />
          ))}
          <circle
            cx={position[0]}
            cy={-position[1]}
            r="2"
            fill="#ff6889"
            stroke="white"
            strokeWidth=".5"
            pointerEvents="none"
          />
        </svg>
      ) : (
        <p>Không có đoạn nào đạt ngưỡng.</p>
      )}
      <p>
        {selected
          ? selected.id +
            " · " +
            selected.observations +
            " quan sát · " +
            incoming.length +
            " vào · " +
            outgoing.length +
            " ra"
          : "Chấm hồng là xe tại khung đang xem. Trỏ vào một đoạn để xem làn đi vào màu xanh dương và đi ra màu xanh lá."}
      </p>
    </>
  );
}
