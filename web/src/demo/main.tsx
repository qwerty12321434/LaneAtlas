import React, { useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Layers3,
  Scan,
  Plus,
  Minus,
  Focus,
  ArrowRight,
  MousePointer2,
  GitFork,
  Info,
} from "lucide-react";
type Point = [number, number];
type Lane = {
  id: string;
  points: Point[];
  score: number;
  observations: number;
};
type Edge = {
  from: string;
  to: string;
  score?: number;
  gap: number;
  observations: number;
  shared?: number;
  review: boolean;
};
type Graph = { lanes: Lane[]; edges: Edge[] };
type Stats = {
  wrong?: string[][];
  targets?: Record<string, number>;
  matched?: number;
  incorrect?: number;
  junctionChamfer?: number;
  coverage: number;
  edgeF1: number;
  correct: number;
  lanes: number;
  edges: number;
};
declare global {
  interface Window {
    demo: {
      old: Graph;
      next: Graph;
      gt: Point[][];
      stats: {
        gained?: string[];
        lost?: string[];
        gtLanes: number;
        gtEdges: number;
        baseline: Stats;
        consensus: Stats;
      };
    };
  }
}
const { old, next, gt, stats } = window.demo;
const refined = !!stats.gained;
const map = (p: Point) => [p[0], -p[1]] as Point;
const coords = (points: Point[]) =>
  points.map((p) => map(p).join(",")).join(" ");
const lines = [...old.lanes, ...next.lanes];
const cache = new Map(lines.map((l) => [l, coords(l.points)]));
const all = lines.flatMap((l) => l.points.map(map));
const bounds = [0, 1].map((d) => [
  Math.min(...all.map((p) => p[d])),
  Math.max(...all.map((p) => p[d])),
]);
const home = {
  x: (bounds[0][0] + bounds[0][1]) / 2,
  y: (bounds[1][0] + bounds[1][1]) / 2,
  w:
    Math.max(
      bounds[0][1] - bounds[0][0],
      (bounds[1][1] - bounds[1][0]) * 1.55,
    ) + 9,
};
const fmt = (x: number) =>
  x.toLocaleString("vi-VN", {
    maximumFractionDigits: 1,
    minimumFractionDigits: 1,
  });
const start = next.lanes.find((l) => l.id === "L016") || next.lanes[0];
const middle = (l: Lane) => map(l.points[Math.floor(l.points.length / 2)]);
function distance(l: Lane) {
  return l.points
    .slice(1)
    .reduce(
      (s, p, i) => s + Math.hypot(p[0] - l.points[i][0], p[1] - l.points[i][1]),
      0,
    );
}
document.addEventListener(
  "wheel",
  (e) => {
    if ((e.target as Element)?.closest(".plot")) e.preventDefault();
  },
  { passive: false },
);
function App() {
  const [view, move] = useState(home);
  const [pinned, pin] = useState<Lane | undefined>(start);
  const [hover, over] = useState<Lane>();
  const [truth, ground] = useState(false);
  const [errors, mark] = useState(false);
  const [links, toggle] = useState(true);
  const [arrows, direct] = useState(true);
  const [single, expand] = useState(false);
  const [detail, explain] = useState(false);
  const drag = useRef<{
    x: number;
    y: number;
    view: typeof home;
    scale: number;
    active: boolean;
  } | null>(null);
  const active = hover || pinned;
  const graph = active && old.lanes.includes(active) ? old : next;
  const incoming = graph.edges.filter((e) => e.to === active?.id);
  const outgoing = graph.edges.filter((e) => e.from === active?.id);
  const focus = (l: Lane) => {
    const [x, y] = middle(l);
    move({ x, y, w: 65 });
    pin(l);
  };
  const target =
    active &&
    (graph === next ? stats.consensus : stats.baseline).targets?.[active.id];
  function review(ids: string[], g: Graph, label: string) {
    const index =
      pinned && g.lanes.includes(pinned) ? ids.indexOf(pinned.id) : -1;
    return (
      <button
        onClick={() => {
          expand(false);
          ground(true);
          focus(g.lanes.find((l) => l.id === ids[(index + 1) % ids.length])!);
        }}
      >
        {label} · {index >= 0 ? index + 1 + "/" : ""}
        {ids.length}
      </button>
    );
  }
  const zoom = (n: number) =>
    move((v) => ({ ...v, w: Math.min(home.w * 1.5, Math.max(18, v.w * n)) }));
  function panel(g: Graph, s: Stats) {
    const after = g === next;
    const id = after ? "new" : "old";
    const inspecting = active && g === graph;
    const color = (l: Lane) =>
      inspecting && active === l
        ? "#ffcb64"
        : inspecting && incoming.some((e) => e.from === l.id)
          ? "#53b7ff"
          : inspecting && outgoing.some((e) => e.to === l.id)
            ? "#a2f78c"
            : null;
    return (
      <article key={id}>
        <div className="line title">
          <span className={"dot " + id} />
          <b>
            {refined
              ? after
                ? "V3 · Hiệu chỉnh nút giao"
                : "V2 · Ghép đa khung"
              : after
                ? "Sau khi ghép đa khung"
                : "Bản ghép ban đầu"}
          </b>
          <small>
            {g.lanes.length} đoạn · {g.edges.length} cạnh
          </small>
        </div>
        <div className="plot">
          <svg
            data-map={id}
            viewBox={[
              view.x - view.w / 2,
              view.y - view.w / 3,
              view.w,
              (view.w * 2) / 3,
            ].join(" ")}
            onWheel={(e) => zoom(e.deltaY > 0 ? 1.17 : 0.85)}
            onPointerDown={(e) => {
              drag.current = {
                x: e.clientX,
                y: e.clientY,
                scale: e.currentTarget.getScreenCTM()!.a,
                view,
                active: false,
              };
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              const d = drag.current;
              if (!d) return;
              const dx = e.clientX - d.x,
                dy = e.clientY - d.y;
              if (Math.hypot(dx, dy) > 3) {
                d.active = true;
                over(undefined);
                move({
                  ...d.view,
                  x: d.view.x - dx / d.scale,
                  y: d.view.y - dy / d.scale,
                });
              }
            }}
            onPointerUp={(e) => {
              const d = drag.current;
              drag.current = null;
              if (d && !d.active) {
                const target = document
                  .elementFromPoint(e.clientX, e.clientY)
                  ?.getAttribute("data-id");
                pin(g.lanes.find((l) => l.id === target));
                over(undefined);
              }
            }}
            onPointerCancel={() => (drag.current = null)}
            onPointerLeave={() => over(undefined)}
          >
            <defs>
              <pattern
                id={id + "grid"}
                patternUnits="userSpaceOnUse"
                width="10"
                height="10"
              >
                <path
                  d="M10 0H0V10"
                  stroke="#233442"
                  fill="none"
                  strokeWidth=".13"
                />
              </pattern>
            </defs>
            <rect
              x="400"
              y="-2000"
              width="1000"
              height="700"
              fill={"url(#" + id + "grid)"}
            />
            {truth &&
              gt.map((p, i) => (
                <polyline
                  key={i}
                  points={coords(p)}
                  stroke="#ee91ff"
                  opacity={target === undefined ? 1 : 0.32}
                  strokeWidth=".55"
                  strokeDasharray="1.3 .8"
                />
              ))}
            {[...g.lanes]
              .sort((a, b) => Number(!!color(a)) - Number(!!color(b)))
              .map((l) => {
                const c = color(l),
                  pts = cache.get(l),
                  m = Math.floor(l.points.length / 2),
                  [x, y] = middle(l),
                  [a, b] = map(l.points[m - 1]);
                return (
                  <g key={l.id} opacity={c ? 1 : inspecting ? 0.53 : 0.88}>
                    <polyline
                      points={pts}
                      stroke={c || (after ? "#53e0c4" : "#96afce")}
                      strokeWidth={c ? 1.04 : after ? 0.45 : 0.34}
                    />
                    {arrows && (
                      <path
                        d="M1.25 0L-.85 -.68V.68Z"
                        transform={
                          "translate(" +
                          x +
                          " " +
                          y +
                          ") rotate(" +
                          (Math.atan2(y - b, x - a) * 180) / Math.PI +
                          ")"
                        }
                        fill={c || "#e0f3ff"}
                      />
                    )}
                  </g>
                );
              })}
            {truth && target !== undefined && (
              <polyline
                data-target={target}
                points={coords(gt[target])}
                stroke="#ff8ffa"
                strokeWidth=".44"
                strokeDasharray="1 .65"
              />
            )}
            {links &&
              g.edges.map((e) => {
                const a = g.lanes.find((l) => l.id === e.from)!,
                  b = g.lanes.find((l) => l.id === e.to)!,
                  p = map(a.points.at(-1)!),
                  q = map(b.points[0]),
                  wrong =
                    errors &&
                    s.wrong?.some(([u, v]) => u === e.from && v === e.to),
                  c = wrong ? "#ff6477" : e.review ? "#fca280" : "#98c9fb";
                return (
                  <g
                    key={e.from + "-" + e.to}
                    opacity={
                      !wrong && inspecting && a !== active && b !== active
                        ? 0.36
                        : 1
                    }
                  >
                    <line
                      x1={p[0]}
                      y1={p[1]}
                      x2={q[0]}
                      y2={q[1]}
                      stroke={c}
                      strokeWidth=".44"
                      strokeDasharray=".5 .45"
                    />
                    {wrong && (
                      <circle
                        className="mismatch"
                        cx={(p[0] + q[0]) / 2}
                        cy={(p[1] + q[1]) / 2}
                        r="1.12"
                        stroke={c}
                        strokeWidth=".34"
                      />
                    )}
                    <circle cx={p[0]} cy={p[1]} r=".52" fill={c} />
                  </g>
                );
              })}
            {g.lanes.map((l) => (
              <polyline
                key={l.id}
                data-id={l.id}
                points={cache.get(l)}
                stroke="transparent"
                strokeWidth="9"
                vectorEffect="non-scaling-stroke"
                onPointerEnter={() => {
                  if (!drag.current) over(l);
                }}
                onPointerLeave={() => {
                  if (!drag.current) over(undefined);
                }}
              />
            ))}
            <g
              pointerEvents="none"
              transform={
                "translate(" +
                (view.x - view.w * 0.47) +
                " " +
                (view.y + view.w * 0.31) +
                ")"
              }
            >
              <path
                stroke="#a6baca"
                strokeWidth={view.w * 0.002}
                d={"M0 0h" + (view.w < 80 ? 5 : 10)}
              />
              <text
                fill="#a6baca"
                x={(view.w < 80 ? 5 : 10) + view.w * 0.01}
                y={view.w * 0.005}
                fontSize={view.w * 0.02}
              >
                {view.w < 80 ? 5 : 10} m
              </text>
            </g>
          </svg>
        </div>
        <div className="metrics">
          {[
            ...(refined
              ? [
                  ["Làn khớp", s.matched + " / " + stats.gtLanes],
                  ["Cạnh lệch GT", s.incorrect],
                  [
                    "Chamfer nút",
                    s.junctionChamfer?.toFixed(3).replace(".", ",") + " m",
                  ],
                ]
              : []),
            ["Cạnh khớp", s.correct + " / " + stats.gtEdges],
            ["F1 kết nối", fmt(s.edgeF1) + "%"],
            ["Độ phủ ≤ 1 m", fmt(s.coverage) + "%"],
          ].map(([k, v]) => (
            <div key={k}>
              {k}
              <strong>{v}</strong>
            </div>
          ))}
        </div>
      </article>
    );
  }
  function relations(title: string, edges: Edge[], before: boolean) {
    return (
      <section>
        <small>
          {title} · {edges.length}
        </small>
        <div className="line chips">
          {edges.map((e) => {
            const l = graph.lanes.find(
              (l) => l.id === (before ? e.from : e.to),
            )!;
            return (
              <button
                className={before ? "in" : "out"}
                key={l.id}
                title={
                  "Khoảng hở " +
                  fmt(e.gap) +
                  " m · " +
                  e.observations +
                  " khung ủng hộ" +
                  (e.review ? " · Cần kiểm tra" : "")
                }
                onClick={() => focus(l)}
              >
                {l.id} <ArrowRight size={13} />
              </button>
            );
          })}
          {!edges.length && "—"}
        </div>
      </section>
    );
  }
  return (
    <>
      <header>
        <div className="line shell">
          <Layers3 color="#58e1c4" size={29} />
          <b>LaneAtlas</b>
          <span> / </span>OpenLane-V2 <em>Subset B</em>
          <small>11005　·　40 khung　·　6 camera</small>
        </div>
      </header>
      <main className={refined ? "shell v3" : "shell"}>
        <div className="line intro">
          <div>
            <h1>Ghép làn và kết nối</h1>
            <p>
              {refined
                ? "TopoNet · 40 khung · Đường tím đứt nét là nhãn GT, màu vàng là làn đang chọn"
                : "TopoNet · Bản đồ toàn chuỗi · Mỗi đoạn được quan sát từ 3 khung trở lên"}
            </p>
          </div>
          <button
            className="primary"
            onClick={() => {
              pin(start);
              move({ x: 892, y: -1635, w: 75 });
            }}
          >
            <Focus size={17} />
            Xem nút giao
          </button>
        </div>
        <div className="line tools">
          <div className="line options">
            {[
              ["Hướng đi", arrows, direct],
              [
                "Kết nối",
                links,
                (b: boolean) => {
                  toggle(b);
                  if (!b) mark(false);
                },
              ],
              ["Nhãn GT", truth, ground],
              ...(refined
                ? [
                    [
                      "Cạnh lệch GT",
                      errors,
                      (b: boolean) => {
                        mark(b);
                        if (b) toggle(true);
                      },
                    ],
                  ]
                : []),
            ].map(([name, checked, action]) => (
              <label key={String(name)}>
                <input
                  type="checkbox"
                  checked={Boolean(checked)}
                  onChange={(e) =>
                    (action as (b: boolean) => void)(e.target.checked)
                  }
                />
                {String(name)}
              </label>
            ))}
          </div>
          {stats.gained && review(stats.gained, next, "Khớp thêm")}
          {stats.lost && review(stats.lost, old, "Mất khớp")}
          <button
            onClick={() => {
              expand(!single);
              pin(start);
            }}
          >
            {single ? "So sánh hai bản" : "Chỉ xem bản mới"}
          </button>
          <button aria-label="Thu nhỏ" onClick={() => zoom(1.22)}>
            <Minus size={16} />
          </button>
          <button aria-label="Phóng to" onClick={() => zoom(0.8)}>
            <Plus size={16} />
          </button>
          <button
            title="Vừa khung"
            onClick={() => {
              move(home);
              pin(undefined);
            }}
          >
            <Scan size={16} />
          </button>
        </div>
        <div className={"maps " + (single ? "wide" : "")}>
          {!single && panel(old, stats.baseline)}
          {panel(next, stats.consensus)}
        </div>
        <div className="info">
          {active ? (
            <>
              <section>
                <small>
                  <GitFork size={14} /> ĐOẠN ĐANG XEM{" "}
                  {refined && (graph === next ? "· V3" : "· V2")}
                </small>
                <div className="line">
                  <b>{active.id}</b>
                  {fmt(distance(active))} m · {active.observations} khung
                </div>
              </section>
              {relations("LÀN ĐI VÀO", incoming, true)}
              {relations("LÀN ĐI RA", outgoing, false)}
            </>
          ) : (
            <span>Trỏ vào một đoạn để xem làn đi vào và đi ra.</span>
          )}
        </div>
        <div className="line guide">
          <MousePointer2 size={14} /> Bấm để ghim · Kéo để dịch · Cuộn để zoom{" "}
          <button onClick={() => explain(!detail)}>
            <Info size={15} />
            Cách đọc kết quả
          </button>
        </div>
        {detail && (
          <aside>
            Hai bản cùng dùng dự đoán của 40 khung. Bản mới gom các quan sát
            cùng hướng, lấy trung vị theo phương ngang và xét các phiếu liên kết
            qua nhiều khung. Nét đứt nối hai đầu mút, chấm cam cần rà soát.
            Đường tím là nhãn tham chiếu. Mỗi ID GT dùng đoạn dài nhất đủ 0,75
            m. Ghép một–một theo khoảng cách 1 m và hướng tiếp tuyến. Cạnh khớp
            phải đúng cả hai ID sau ghép và đúng chiều.{" "}
            {refined
              ? "Vòng đỏ đánh dấu cạnh không khớp, kể cả khi một làn chưa ghép được với GT. Chamfer nút đo khoảng cách hai chiều trong bán kính 30 m. ID làn là riêng cho từng bản. Khi bật GT, đường tím sáng trên cả hai bản là nhãn khớp với làn đang chọn."
              : "Độ phủ giảm cho thấy một số vùng đã bị loại."}{" "}
            Đây là phép đo thử riêng trên 11005, không phải điểm devkit.
          </aside>
        )}
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
